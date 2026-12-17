import { createHmac } from "node:crypto";
import { obterBanco } from "./banco.js";

// Chaves de limite são hashes com segredo; não gravamos e-mail, IP ou senha
// nessa tabela. O contador atômico funciona entre instâncias da Vercel.
export async function limitarTentativa(config, categoria, identificador, limite, segundos) {
  const chave = createHmac("sha256", config.segredo).update(categoria + ":" + identificador).digest("hex");
  const sql = await obterBanco();
  const resultado = await sql`SELECT osb.consume_signup_limit(${chave}, ${limite}, ${segundos}) AS permitido`;
  return resultado[0]?.permitido === true;
}

export async function conferirMigracao() {
  const sql = await obterBanco();
  const linhas = await sql`SELECT to_regprocedure('osb.complete_signup(text,text,boolean,timestamp with time zone)') IS NOT NULL
    AND to_regprocedure('osb.consume_signup_limit(text,integer,integer)') IS NOT NULL AS pronta`;
  if (linhas[0]?.pronta !== true) throw new Error("SIGNUP_MIGRATION_REQUIRED");
}

export async function concluirPerfil(usuario, rascunho) {
  const sql = await obterBanco();
  // O identificador vem da sessão validada, nunca do formulário. O contexto
  // existe somente durante esta transação, sem escapar para o pool de conexões.
  const [, linhas] = await sql.transaction([
    sql`SELECT set_config('osb.user_id', ${usuario.id}, true)`,
    sql`SELECT osb.complete_signup(${rascunho.nome}, ${rascunho.telefone}, ${rascunho.ofertas}, ${rascunho.aceitoEm}::timestamptz) AS id`,
  ], { fetchOptions: { signal: AbortSignal.timeout(10000) } });
  if (linhas[0]?.id !== usuario.id) throw new Error("PROFILE_NOT_CONFIRMED");
}

// Retorna somente existência; a API nunca recebe identidade ou dados da conta.
export async function emailCadastrado(email) {
  const sql = await obterBanco();
  const linhas = await sql`SELECT osb.signup_email_exists(${email}) AS existe`;
  if (typeof linhas[0]?.existe !== "boolean") throw new Error("EMAIL_CHECK_FAILED");
  return linhas[0].existe;
}
