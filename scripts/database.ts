/**
 * Executa a tarefa de banco escolhida na linha de comando: migrar, preencher ou verificar.
 * Este programa é uma ferramenta de manutenção, não uma tela da aplicação.
 */
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { Pool, neonConfig } from '@neondatabase/serverless';
import { databaseUrl } from '../server/env.ts';
import { applyMigrations, seedDatabase } from '../server/migrations.ts';

neonConfig.webSocketConstructor = WebSocket;
const command = process.argv[2];
if (!['migrate', 'seed', 'verify'].includes(command ?? ''))
  throw new Error('Use migrate, seed ou verify.');
let pool: Pool | undefined;
try {
  pool = new Pool({
    connectionString: databaseUrl(command === 'verify' ? 'DATABASE_URL' : 'DATABASE_ADMIN_URL'),
    connectionTimeoutMillis: 10000,
  });
  const client = await pool.connect();
  try {
    if (command === 'migrate') {
      const files = (await readdir('database')).filter((name) => /^\d+-.*\.sql$/.test(name)).sort();
      const migrations = await Promise.all(
        files.map(async (name) => {
          const sql = await readFile(`database/${name}`, 'utf8');
          return { name, sql, checksum: createHash('sha256').update(sql).digest('hex') };
        }),
      );
      await applyMigrations(client, migrations);
      console.log('Migrações aplicadas.');
    } else if (command === 'seed') {
      await seedDatabase(client, JSON.parse(await readFile('database/seed.json', 'utf8')));
      console.log('Catálogo e configurações carregados. Registros existentes preservados.');
    } else {
      const result = await client.query(
        'SELECT current_user AS role,rolbypassrls AS bypass,rolsuper AS super FROM pg_roles WHERE rolname=current_user',
      );
      if (result.rows[0]?.role !== 'osb_api' || result.rows[0]?.bypass || result.rows[0]?.super)
        throw new Error('Papel incorreto.');
      await client.query('BEGIN');
      await client.query("SELECT set_config('osb.user_id','',true)");
      for (const table of ['profiles', 'addresses', 'orders', 'loyalty_ledger', 'reviews']) {
        const check = await client.query(`SELECT count(*)::integer AS count FROM osb.${table}`);
        if (check.rows[0].count !== 0) throw new Error('Isolamento sem sessão falhou.');
      }
      await client.query('SELECT id FROM osb.products LIMIT 1');
      const grants = await client.query(
        "SELECT has_table_privilege(current_user,'osb.orders','INSERT') AS writable",
      );
      if (grants.rows[0].writable) throw new Error('Escrita direta não deve ser permitida.');
      await client.query('ROLLBACK');
      console.log('Conexão, catálogo, papel restrito e isolamento sem sessão verificados.');
    }
  } finally {
    client.release();
  }
} catch {
  console.error(
    'Operação do banco falhou. Confira a conexão, as permissões e o estado das migrações. Credenciais não foram registradas.',
  );
  process.exitCode = 1;
} finally {
  await pool?.end();
}
