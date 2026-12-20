/** @file Operações administrativas e transições de pedidos. */
import { validarAtendimento } from "./regras-atendimento.js";
import { validarArea } from "./regras-entrega.js";
import { validarGrupoOpcoes } from "./regras-opcoes.js";
import { validarCadastroProduto } from "./regras-produtos.js";
import { validarPromocao } from "./regras-promocoes.js";
import { validarPremio } from "./regras-premios.js";
import { MAX_ID_PRODUTO, CODIGO_CUPOM } from "../config/limites-comerciais.js";
import { lerCentavos, versaoValida, precoValido } from "./validacoes-comerciais.js";

const MAX_VERSAO_CUPOM = 999_999_999;
const MAX_ID_AREA = 200;
const MAX_ID_CONTA = 200;
const MAX_REFERENCIA_PRECO = 200;
const MAX_INTERVALO_DIAS = 366;
const MS_POR_DIA = 86_400_000;
export const MAX_PAGINA = 10_000;
const MIN_MOTIVO = 3;
const MAX_MOTIVO = 300;
// A interface usa a mesma sequência do servidor. O banco repete a validação
// dentro da transação, pois o navegador nunca concede uma permissão.
const UUID_TENTATIVA = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const CAMPOS_POR_ACAO = {
  sessao: [],
  pedidos: ["inicio", "fim", "situacao", "pagina"],
  resumo: ["inicio", "fim"],
  detalhes: ["numero"],
  produtos: [],
  equipe: [],
  auditoria: ["pagina"],
  situacao: ["numero", "versao", "situacao", "motivo", "chave"],
  disponibilidade: ["id", "anterior", "disponivel", "chave"],
  preco: ["id", "versao", "grupo", "opcao", "anterior", "preco", "chave"],
  atendimento: [],
  salvar_atendimento: ["versao", "aceitando", "horarios", "chave"],
  areas_entrega: [],
  salvar_area: ["id", "versao", "bairro", "cidade", "uf", "taxa", "disponivel", "chave"],
  opcoes: [],
  salvar_opcoes: ["id", "versao", "grupo", "chave"],
  cadastro_produtos: [],
  salvar_produto: [
    "id",
    "versao",
    "nome",
    "descricao",
    "categoria",
    "imagem",
    "preco",
    "arquivado",
    "chave",
  ],
  promocoes: [],
  salvar_promocao: [
    "id",
    "versao",
    "titulo",
    "descricao",
    "imagem",
    "preco",
    "disponivel",
    "modalidades",
    "chave",
  ],
  suspender_cupom: ["codigo", "versao", "suspensa", "chave"],
  premios: [],
  salvar_premio: ["id", "versao", "ativo", "nome", "quantidade", "produtos", "opcao", "chave"],
  permissao: ["conta", "anterior", "permissao", "chave"],
};
/**
 * Valida a data civil sem aceitar ajustes automáticos como 31 de fevereiro.
 * @param {unknown} valor Data no formato AAAA-MM-DD.
 * @returns {boolean} Indica data existente.
 */
function dataValida(valor) {
  return (
    typeof valor === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(valor) &&
    Number.isFinite(Date.parse(valor)) &&
    new Date(valor).toISOString().slice(0, 10) === valor
  );
}
/**
 * Rejeita operações inconsistentes antes da execução.
 * @returns {never} Interrompe a operação.
 * @throws {Error} Requisição inválida.
 */
function erro() {
  throw Object.assign(new Error("Confira os dados da operação."), {
    status: 400,
  });
}
export const situacoesPedido = Object.freeze({
  registrado: "Aguardando confirmação",
  confirmado: "Confirmado",
  em_preparo: "Em preparo",
  saiu_entrega: "Saiu para entrega",
  pronto_retirada: "Pronto para retirada",
  concluido: "Concluído",
  cancelado: "Cancelado",
});
/**
 * Determina avanços e cancelamento conforme a modalidade.
 * @param {string} situacao Estado atual.
 * @param {string} modalidade Entrega ou retirada.
 * @returns {string[]} Transições disponíveis.
 */
export function proximasSituacoes(situacao, modalidade) {
  const proxima = {
    registrado: "confirmado",
    confirmado: "em_preparo",
    em_preparo: modalidade === "entrega" ? "saiu_entrega" : "pronto_retirada",
    saiu_entrega: "concluido",
    pronto_retirada: "concluido",
  }[situacao];
  return proxima ? [proxima, "cancelado"] : [];
}
/**
 * Confere campos permitidos, versões e condições da ação.
 * @param {Object} corpo Requisição administrativa.
 * @returns {Object} Requisição original.
 * @throws {Error} Operação ou cadastro inválido.
 */
export function validarOperacaoAdmin(corpo) {
  if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) erro();
  const campos = CAMPOS_POR_ACAO[corpo.acao];
  if (!campos || Object.keys(corpo).some((c) => c !== "acao" && !campos.includes(c))) erro();
  // Primeiro preservamos os erros específicos de cada cadastro.
  switch (corpo.acao) {
    case "salvar_premio":
      validarPremio(corpo);
      break;
    case "salvar_promocao":
      validarPromocao(corpo);
      break;
    case "salvar_produto":
      validarCadastroProduto(corpo);
      break;
    case "salvar_opcoes":
      validarGrupoOpcoes(corpo.grupo);
      if (
        typeof corpo.id !== "string" ||
        !corpo.id ||
        corpo.id.length > MAX_ID_PRODUTO ||
        !versaoValida(corpo.versao)
      )
        erro();
      break;
    case "salvar_area":
      validarArea(corpo);
      if (typeof corpo.id !== "string" || corpo.id.length > MAX_ID_AREA) erro();
      if (corpo.id === "" ? corpo.versao !== null : !versaoValida(corpo.versao)) erro();
      break;
    case "salvar_atendimento":
      validarAtendimento(corpo);
      if (!versaoValida(corpo.versao)) erro();
      break;
    case "suspender_cupom":
      if (
        typeof corpo.codigo !== "string" ||
        !CODIGO_CUPOM.test(corpo.codigo) ||
        !versaoValida(corpo.versao) ||
        corpo.versao > MAX_VERSAO_CUPOM ||
        typeof corpo.suspensa !== "boolean"
      )
        erro();
      break;
  }
  // Toda escrita declarada com chave exige uma tentativa UUID v4.
  if (Array.isArray(campos) && campos.includes("chave") && !UUID_TENTATIVA.test(corpo.chave ?? ""))
    erro();
  if (["pedidos", "resumo"].includes(corpo.acao)) {
    if (
      !dataValida(corpo.inicio) ||
      !dataValida(corpo.fim) ||
      corpo.fim < corpo.inicio ||
      (Date.parse(corpo.fim) - Date.parse(corpo.inicio)) / MS_POR_DIA > MAX_INTERVALO_DIAS
    )
      erro();
    if (
      corpo.acao === "pedidos" &&
      corpo.situacao !== "" &&
      !Object.hasOwn(situacoesPedido, corpo.situacao)
    )
      erro();
  }
  if (
    ["pedidos", "auditoria"].includes(corpo.acao) &&
    (!Number.isSafeInteger(corpo.pagina) || corpo.pagina < 0 || corpo.pagina > MAX_PAGINA)
  )
    erro();
  if (
    ["detalhes", "situacao"].includes(corpo.acao) &&
    (typeof corpo.numero !== "string" || !/^[1-9]\d{0,17}$/.test(corpo.numero))
  )
    erro();
  if (corpo.acao === "preco") {
    if (
      typeof corpo.id !== "string" ||
      !corpo.id ||
      corpo.id.length > MAX_ID_PRODUTO ||
      !versaoValida(corpo.versao) ||
      ![corpo.grupo, corpo.opcao].every(
        (v) => typeof v === "string" && v.length <= MAX_REFERENCIA_PRECO,
      ) ||
      Boolean(corpo.grupo) !== Boolean(corpo.opcao) ||
      ![corpo.anterior, corpo.preco].every(precoValido) ||
      corpo.anterior === corpo.preco
    )
      erro();
  }
  if (corpo.acao === "situacao") {
    if (
      !versaoValida(corpo.versao) ||
      !Object.hasOwn(situacoesPedido, corpo.situacao) ||
      typeof corpo.motivo !== "string" ||
      corpo.motivo.length > MAX_MOTIVO ||
      (corpo.situacao === "cancelado" && corpo.motivo.trim().length < MIN_MOTIVO) ||
      (corpo.situacao !== "cancelado" && corpo.motivo !== "")
    )
      erro();
  }
  if (
    corpo.acao === "disponibilidade" &&
    (typeof corpo.id !== "string" ||
      !corpo.id ||
      corpo.id.length > MAX_ID_PRODUTO ||
      typeof corpo.anterior !== "boolean" ||
      typeof corpo.disponivel !== "boolean" ||
      corpo.anterior === corpo.disponivel)
  )
    erro();
  if (
    corpo.acao === "permissao" &&
    (typeof corpo.conta !== "string" ||
      !corpo.conta ||
      corpo.conta.length > MAX_ID_CONTA ||
      !["admin", "employee", "remove"].includes(corpo.permissao) ||
      ![null, "admin", "employee"].includes(corpo.anterior))
  )
    erro();
  return corpo;
}

// Converte reais digitados sem arredondar frações nem aceitar notação científica.
/**
 * Exige preço positivo em centavos inteiros.
 * @param {string} valor Preço digitado em reais.
 * @returns {number} Preço em centavos.
 * @throws {Error} Formato ou valor inválido.
 */
export function precoEmCentavos(valor) {
  const total = lerCentavos(valor);
  if (total === null) throw new Error("Informe um preço em reais com até duas casas decimais.");

  if (!precoValido(total))
    throw new Error("Informe um preço maior que zero e de até R$ 21.474.836,47.");
  return total;
}
