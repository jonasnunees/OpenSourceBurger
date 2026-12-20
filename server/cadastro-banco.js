/** @file Controla tentativas de cadastro e vincula o perfil à conta confirmada. */
import { createHmac } from "node:crypto";
import { obterBanco } from "./banco.js";

// Chaves de limite são hashes com segredo; não gravamos e-mail, IP ou senha
// nessa tabela. O contador atômico funciona entre instâncias da Vercel.
/**
 * Consome uma tentativa na janela compartilhada pelas instâncias.
 * @param {Object} config Configuração validada do serviço.
 * @param {string} categoria Operação protegida.
 * @param {string} identificador Origem ou conta a limitar.
 * @param {number} limite Tentativas permitidas.
 * @param {number} segundos Duração da janela.
 * @returns {Promise<boolean>} Se a operação pode prosseguir.
 * @throws {Error} Se a consulta ao banco falhar.
 */
export async function limitarTentativa(config, categoria, identificador, limite, segundos) {
  const chave = createHmac("sha256", config.segredo).update(categoria + ":" + identificador).digest("hex");
  const sql = await obterBanco();
  const resultado = await sql`SELECT osb.consume_signup_limit(${chave}, ${limite}, ${segundos}) AS permitido`;
  return resultado[0]?.permitido === true;
}

/**
 * Confere os pré-requisitos antes de iniciar o cadastro.
 * @returns {Promise<void>} Conclui quando as funções SQL estão disponíveis.
 * @throws {Error} Se a verificação falhar ou faltar uma função.
 */
export async function conferirMigracao() {
  const sql = await obterBanco();
  const linhas = await sql`SELECT to_regprocedure('osb.complete_signup(text,text,boolean,timestamp with time zone)') IS NOT NULL
    AND to_regprocedure('osb.consume_signup_limit(text,integer,integer)') IS NOT NULL AS pronta`;
  if (linhas[0]?.pronta !== true) throw new Error("SIGNUP_MIGRATION_REQUIRED");
}

/**
 * Confere se o perfil criado pertence à sessão.
 * @param {Object} usuario Identidade confirmada pelo provedor.
 * @param {Object} rascunho Dados e aceite recuperados do cadastro.
 * @returns {Promise<void>} Conclui após confirmar a identidade.
 * @throws {Error} Se a gravação falhar ou o identificador divergir.
 */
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
/**
 * Distingue ausência de conta de uma resposta inconclusiva.
 * @param {string} email Endereço a consultar.
 * @returns {Promise<boolean>} Existência da conta.
 * @throws {Error} Se não houver resposta booleana válida.
 */
export async function emailCadastrado(email) {
  const sql = await obterBanco();
  const linhas = await sql`SELECT osb.signup_email_exists(${email}) AS existe`;
  if (typeof linhas[0]?.existe !== "boolean") throw new Error("EMAIL_CHECK_FAILED");
  return linhas[0].existe;
}
