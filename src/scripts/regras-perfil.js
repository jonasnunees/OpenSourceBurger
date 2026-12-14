// Regras compartilhadas: a API repete a validação feita no formulário.
import { validarCadastro } from "./regras-cadastro.js";
export function validarPerfil(entrada = {}) {
  const { dados, erros } = validarCadastro({ ...entrada, email: "perfil@example.com", aceiteTermos: true });
  if (typeof entrada.telefone !== "string") erros.telefone = "Informe um telefone válido ou deixe em branco.";
  if (typeof entrada.ofertas !== "boolean") erros.ofertas = "Confira a preferência por ofertas.";
  if (Object.keys(entrada).some(chave => !["nome", "telefone", "ofertas"].includes(chave))) erros.formulario = "Envie somente os campos editáveis do perfil.";
  return { dados: { nome: dados.nome, telefone: dados.telefone, ofertas: dados.ofertas }, erros };
}
