/** @file Coordena retirada, confirmação de endereços e consulta de CEP na finalização. */
import { MAX_ENDERECOS } from "../config/limites-comerciais.js";
import { camposEndereco, validarEndereco, mesmoEndereco } from "./regras-enderecos.js";
import { solicitarAuth } from "./sessao.js";
/**
 * Mantém a lista e a confirmação privadas ao formulário desta visita.
 * @param {Object} contexto Acesso aos controles e ao ciclo de vida da página.
 * @param {Function} contexto.$ Busca um elemento.
 * @param {Function} contexto.campo Localiza um controle pelo nome.
 * @param {Function} contexto.identificar Retorna conta ou visitante.
 * @param {Function} contexto.podeSalvar Confere sessão e bloqueio.
 * @param {Function} contexto.bloquear Atualiza o bloqueio do formulário.
 * @param {Function} contexto.invalidar Descarta a revisão anterior.
 * @param {Function} contexto.mensagemPedido Traduz falhas para o cliente.
 * @returns {Object} Operações da entrega usadas pelo coordenador.
 */
export function montarEntrega({ $, campo, identificar, podeSalvar, bloquear, invalidar, mensagemPedido }) {
  let enderecos = [],
    geracao = 0,
    cepGeracao = 0;
  let enderecosCarregados = false,
    cadastrandoEndereco = false,
    enderecoConfirmado;

  /** @returns {void} Impede que uma consulta tardia substitua uma edição ou uma revisão. */
  function cancelarCep() {
    cepGeracao++;
  }
  /**
   * Ajusta os campos à modalidade escolhida.
   * @returns {void}
   */
  function atualizarCampos() {
    const entrega = campo("modalidade").value === "entrega";
    const conta = identificar() === "conta";
    const manual = entrega && (!conta || cadastrandoEndereco);
    $("[data-endereco]").hidden = !entrega;
    $("[data-salvos]").hidden = !entrega || !conta || !enderecos.length || cadastrandoEndereco;
    $("[data-endereco-manual]").hidden = !manual;
    $("[data-endereco-visitante]").hidden = !manual || conta;
    $("[data-salvar-endereco]").hidden = !conta;
    $("[data-cancelar-endereco]").hidden = !enderecos.length;
    $("[data-novo-endereco]").hidden = enderecos.length >= MAX_ENDERECOS;
    $("[data-limite-enderecos]").hidden = enderecos.length < MAX_ENDERECOS;
    $("[data-confirmar-endereco]").disabled = Boolean(enderecoConfirmado);
    $("[data-confirmar-endereco]").textContent = enderecoConfirmado
      ? "Endereço confirmado"
      : "Entregar neste endereço";
    for (const nome of Object.keys(camposEndereco)) {
      campo(nome).disabled = !manual;
      campo(nome).required = manual && !conta && !["complemento", "referencia"].includes(nome);
    }
  }
  /**
   * Sugere o nome do cliente para a entrega.
   * @returns {void}
   */
  function sugerirDestinatario() {
    if (
      identificar() === "visitante" &&
      campo("modalidade").value === "entrega" &&
      !campo("destinatario").value.trim()
    ) {
      campo("destinatario").value = campo("nome").value.trim();
    }
  }
  campo("modalidade").addEventListener("change", sugerirDestinatario);
  campo("nome").addEventListener("change", sugerirDestinatario);

  /**
   * Monta as opções e prioriza a escolha anterior.
   * @param {Object[]} lista Endereços disponíveis.
   * @param {string} [selecionado] Identificador escolhido.
   * @returns {void}
   */
  function mostrarEnderecos(lista, selecionado) {
    enderecos = lista;
    enderecosCarregados = true;
    cadastrandoEndereco = !lista.length;
    enderecoConfirmado = lista.find((e) => e.id === selecionado);
    campo("salvo").replaceChildren(
      ...lista.map(
        (e) =>
          new Option(
            `${e.data.street}, ${e.data.number} · ${e.data.neighborhood}${e.is_primary ? " (padrão)" : ""}`,
            e.id,
          ),
      ),
    );
    campo("salvo").value = selecionado ?? lista.find((e) => e.is_primary)?.id ?? lista[0]?.id ?? "";
    mostrarEnderecoSelecionado();
  }
  /**
   * Apresenta os dados do endereço escolhido.
   * @returns {void}
   */
  function mostrarEnderecoSelecionado() {
    const dados = enderecos.find((e) => e.id === campo("salvo").value)?.data;
    $("[data-endereco-resumo]").textContent = dados
      ? [
          dados.recipient,
          `${dados.street}, ${dados.number}`,
          dados.complement,
          `${dados.neighborhood} · ${dados.city}/${dados.state}`,
          `CEP ${dados.postalCode}`,
          dados.reference && `Referência: ${dados.reference}`,
        ]
          .filter(Boolean)
          .join("\n")
      : "";
    $("[data-endereco-aviso]").textContent =
      enderecosCarregados && !enderecos.length
        ? "Você não possui um endereço cadastrado. Cadastre um endereço para continuar com a entrega."
        : "";
    atualizarCampos();
  }
  /**
   * Coleta os campos do endereço digitado.
   * @returns {Object} Valores informados.
   */
  const lerEnderecoManual = () =>
    Object.fromEntries(Object.keys(camposEndereco).map((nome) => [nome, campo(nome).value]));
  campo("salvo").addEventListener("change", () => {
    enderecoConfirmado = undefined;
    mostrarEnderecoSelecionado();
  });
  campo("modalidade").addEventListener("change", () => {
    if (enderecoConfirmado) $("[data-endereco-aviso]").textContent = "";
    enderecoConfirmado = undefined;
    atualizarCampos();
  });
  $("[data-confirmar-endereco]").addEventListener("click", () => {
    enderecoConfirmado = enderecos.find((e) => e.id === campo("salvo").value);
    $("[data-endereco-aviso]").textContent = "Endereço confirmado para entrega.";
    atualizarCampos();
    campo("forma").focus();
  });
  $("[data-novo-endereco]").addEventListener("click", () => {
    cadastrandoEndereco = true;
    enderecoConfirmado = undefined;
    invalidar();
    $("[data-endereco-aviso]").textContent = "";
    atualizarCampos();
    campo("destinatario").focus();
  });
  $("[data-cancelar-endereco]").addEventListener("click", () => {
    cepGeracao++;
    cadastrandoEndereco = false;
    mostrarEnderecoSelecionado();
    campo("salvo").focus();
  });

  $("[data-salvar-endereco]").addEventListener("click", salvarEndereco);
  /** @returns {Promise<void>} Confirma a gravação pela lista oficial antes de liberar a entrega. */
  async function salvarEndereco() {
    if (!podeSalvar() || !enderecosCarregados || !cadastrandoEndereco) return;
    const dados = { ...lerEnderecoManual(), padrao: !enderecos.length };
    const { dados: normalizados, erros } = validarEndereco(dados);
    const mensagem = $("[data-endereco-aviso]");
    for (const nome of Object.keys(camposEndereco))
      campo(nome).setAttribute("aria-invalid", String(Boolean(erros[nome])));
    const primeiroErro = Object.keys(erros)[0];
    if (primeiroErro) {
      mensagem.textContent = erros[primeiroErro];
      campo(primeiroErro)?.focus();
      return;
    }
    const atual = geracao;
    cepGeracao++;
    bloquear(true);
    mensagem.textContent = "Salvando endereço.";
    try {
      // A consulta inicial também recupera uma gravação cuja resposta se perdeu.
      let { enderecos: lista } = await solicitarAuth("enderecos");
      if (atual !== geracao) return;
      let salvo = lista.find((e) => mesmoEndereco(e.data, normalizados));
      if (!salvo) {
        await solicitarAuth("salvar-endereco", { ...dados, padrao: !lista.length });
        if (atual !== geracao) return;
        ({ enderecos: lista } = await solicitarAuth("enderecos"));
        if (atual !== geracao) return;
        salvo = lista.find((e) => mesmoEndereco(e.data, normalizados));
      }
      if (!salvo) throw new Error("Não foi possível confirmar o endereço salvo. Tente novamente.");
      mostrarEnderecos(lista, salvo.id);
      mensagem.textContent = "Endereço salvo na sua conta e confirmado para entrega.";
      for (const nome of Object.keys(camposEndereco)) campo(nome).value = "";
    } catch (e) {
      if (atual === geracao) mensagem.textContent = mensagemPedido(e);
    } finally {
      if (atual === geracao) {
        bloquear(false);
        if (enderecoConfirmado) campo("forma").focus();
      }
    }
  }
  /**
   * Remove os dados de entrega da conta anterior.
   * @returns {void}
   */
  function limparEnderecos() {
    geracao++;
    cancelarCep();
    enderecos = [];
    enderecosCarregados = cadastrandoEndereco = false;
    enderecoConfirmado = undefined;
    campo("salvo").replaceChildren();
    for (const nome of Object.keys(camposEndereco)) campo(nome).removeAttribute("aria-invalid");
    mostrarEnderecoSelecionado();
  }

  $("[data-cep]").addEventListener("click", consultarCep);
  /** @returns {Promise<void>} Sugere dados postais sem determinar a cobertura da entrega. */
  async function consultarCep() {
    const cep = campo("cep").value,
      atual = ++cepGeracao,
      pagina = geracao;
    const mensagem = $("[data-cep-aviso]");
    if (!/^\d{8}$/.test(cep)) {
      mensagem.textContent = "Informe os 8 números do CEP.";
      return;
    }
    mensagem.textContent = "Consultando CEP. Os campos continuam editáveis.";
    try {
      const resposta = await fetch(`/api/cep?cep=${cep}`, {
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });
      const dados = await resposta.json();
      if (atual !== cepGeracao || pagina !== geracao) return;
      if (!resposta.ok) throw new Error();
      if (dados.erro) {
        mensagem.textContent = "CEP não encontrado. Confira ou preencha manualmente.";
        return;
      }
      for (const [nome, chave] of Object.entries({
        rua: "logradouro",
        bairro: "bairro",
        cidade: "localidade",
        uf: "uf",
      }))
        campo(nome).value = typeof dados[chave] === "string" ? dados[chave] : "";
      invalidar();
      mensagem.textContent = "Confira os dados. Você pode corrigir todos os campos.";
    } catch {
      if (atual === cepGeracao && pagina === geracao)
        mensagem.textContent = "Consulta indisponível. Preencha o endereço manualmente.";
    }
  }
  /** @returns {string} Orientação necessária para liberar a revisão, ou texto vazio. */
  function pendencia() {
    if (campo("modalidade").value !== "entrega" || identificar() !== "conta" || enderecoConfirmado) return "";
    return !enderecosCarregados
      ? "Tente carregar os dados da conta novamente para consultar seus endereços."
      : cadastrandoEndereco
        ? "Salve o endereço de entrega antes de revisar o pedido."
        : "Selecione e confirme o endereço de entrega antes de revisar o pedido.";
  }
  /** @returns {Object} Cópia do endereço a revalidar no servidor, vazia na retirada.
   * @throws {Error} Se a entrega exigir um endereço ainda não confirmado.
   */
  function lerEntrega() {
    if (campo("modalidade").value !== "entrega") return {};
    if (identificar() !== "conta") return { endereco: lerEnderecoManual() };
    if (!enderecoConfirmado) throw new Error("Confirme um endereço cadastrado para a entrega.");
    return {
      enderecoId: enderecoConfirmado.id,
      endereco: Object.fromEntries(
        Object.entries(camposEndereco).map(([nome, [chave]]) => [nome, enderecoConfirmado.data[chave] || ""]),
      ),
    };
  }
  return { atualizarCampos, mostrarEnderecos, limparEnderecos, pendencia, lerEntrega, cancelarCep };
}
