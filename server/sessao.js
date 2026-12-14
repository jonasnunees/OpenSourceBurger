import { sessaoVigente } from "./neon-auth.js";
import { obterBanco } from "./banco.js";

export class ErroSessao extends Error {
  constructor(status, mensagem, confirmacaoPendente = false) {
    super(mensagem);
    this.status = status;
    this.confirmacaoPendente = confirmacaoPendente;
  }
}

// Esta função deve ser usada antes de toda operação pessoal. O provedor é
// consultado novamente; identidade da URL, JWT e cache de tela não autorizam.
export async function exigirSessao(executar) {
  const usuario = sessaoVigente(await executar("get-session"));
  if (!usuario) throw new ErroSessao(401, "Sua sessão terminou. Entre novamente para continuar.");
  if (!usuario.confirmado) throw new ErroSessao(403, "Confirme seu e-mail para acessar sua conta.", true);
  return usuario;
}

// RLS e filtro explícito trabalham juntos. O contexto local à transação não
// fica disponível para outra pessoa que reutilize uma conexão do pool.
export async function lerPerfil(usuario) {
  const sql = await obterBanco();
  const [, linhas] = await sql.transaction([
    sql`SELECT set_config('osb.user_id', ${usuario.id}, true)`,
    sql`SELECT id, name AS nome, phone AS telefone, marketing AS ofertas FROM osb.profiles WHERE id = ${usuario.id}`,
  ], { readOnly: true, fetchOptions: { signal: AbortSignal.timeout(10000) } });
  return linhas[0] ?? null;
}

// A função existente permite editar apenas o próprio perfil. O contexto de
// identidade e a escrita ficam juntos, sem deixar identidade no pool.
export async function atualizarPerfil(usuario, dados) {
  const sql = await obterBanco();
  try {
    const [, linhas] = await sql.transaction([
      sql`SELECT set_config('osb.user_id', ${usuario.id}, true)`,
      sql`SELECT id, name AS nome, phone AS telefone, marketing AS ofertas
          FROM osb.update_profile(${dados.nome}, ${dados.telefone}, ${dados.ofertas})`,
    ], { fetchOptions: { signal: AbortSignal.timeout(10000) } });
    return linhas[0] ?? null;
  } catch (erro) {
    if (erro.code === "P0002") throw new ErroSessao(404, "Perfil indisponível.");
    throw erro;
  }
}
