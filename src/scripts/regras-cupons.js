/** @file Campanhas e códigos de desconto. */
import { emailValido } from "./regras-cadastro.js";
import { CODIGO_CUPOM, PONTOS_BASE_INTEGRAL } from "../config/limites-comerciais.js";

const MAX_VALOR_CAMPANHA = 10_000_000;
const MAX_USOS = 10_000_000;
const MAX_CONVIDADOS = 100;
// Valores monetários em centavos; percentual em pontos-base (100 = 1%).
/**
 * Padroniza a caixa antes de validar o código.
 * @param {unknown} valor Código digitado.
 * @returns {string} Código normalizado ou vazio.
 */
export function normalizarCodigo(valor) {
  if (typeof valor !== "string") return "";
  const codigo = valor.trim().toUpperCase();
  return CODIGO_CUPOM.test(codigo) ? codigo : "";
}
/**
 * Confere valores, datas, limite global e público.
 * @param {Object} campanha Configuração recebida.
 * @returns {Object} Campanha original.
 * @throws {Error} Configuração inválida.
 */
export function validarCampanha(campanha) {
  /**
   * Preserva o erro de validação da API.
   * @returns {never} Interrompe a operação.
   * @throws {Error} Campanha inválida.
   */
  const erro = () => {
    throw Object.assign(new Error("Confira código, valores, datas e público da campanha."), {
      status: 400,
    });
  };
  if (
    !campanha ||
    !normalizarCodigo(campanha.codigo) ||
    !["fixo", "percentual"].includes(campanha.tipo)
  )
    erro();
  for (const nome of ["valor", "minimo", "teto"])
    if (
      !Number.isSafeInteger(campanha[nome]) ||
      campanha[nome] < (nome === "minimo" ? 0 : 1) ||
      campanha[nome] > MAX_VALOR_CAMPANHA
    )
      erro();
  if (campanha.tipo === "percentual" && campanha.valor > PONTOS_BASE_INTEGRAL) erro();
  if (
    campanha.limite !== null &&
    (!Number.isSafeInteger(campanha.limite) || campanha.limite < 1 || campanha.limite > MAX_USOS)
  )
    erro();
  // O uso pode terminar junto com a distribuição, mas o início deve ser anterior.
  if (
    ![campanha.inicio, campanha.distribuicaoFim, campanha.usoFim].every(
      (d) => typeof d === "string" && Number.isFinite(Date.parse(d)),
    ) ||
    Date.parse(campanha.inicio) >= Date.parse(campanha.distribuicaoFim) ||
    Date.parse(campanha.distribuicaoFim) > Date.parse(campanha.usoFim)
  )
    erro();
  if (
    !Array.isArray(campanha.publico) ||
    campanha.publico.length > MAX_CONVIDADOS ||
    campanha.publico.some((email) => !emailValido(email))
  )
    erro();
  return campanha;
}
