/**
 * minha-conta.js
 * Lógica da página Minha Conta do Open Source Burger.
 *
 * Responsabilidades:
 *  - Verificar autenticação e redirecionar para login se necessário
 *  - Popular o nome do usuário na faixa superior via API autenticada
 *  - Realizar logout via Auth.logout()
 *  - Acionar fluxo de exclusão de conta (placeholder até implementação)
 *
 * Dependências (ordem de carregamento no HTML):
 *  supabase.js → config.js → auth.js → lucide → common.js → minha-conta.js
 *
 * Expõe: nada (IIFE sem namespace público necessário nesta página)
 */

import { getProfile } from "../services/account-service.ts";
import { ApiError } from "../types/api.ts";

(() => {
  "use strict";

  // ══════════════════════════════════════════════════════════
  // SELETORES
  // ══════════════════════════════════════════════════════════

  const accountName     = document.getElementById("account-name");
  const accountFeedback = document.getElementById("account-feedback");
  const btnLogout       = document.getElementById("btn-logout");
  const btnDeleteAccount = document.getElementById("btn-delete-account");

  // ══════════════════════════════════════════════════════════
  // USUÁRIO
  // ══════════════════════════════════════════════════════════

  /**
   * Popula o nome do usuário na faixa superior.
   * O nome vem do perfil retornado pela API autenticada.
   */
  async function renderUserBanner() {
    const session = Auth.getSession();
    if (!session?.id) return;
    try {
      const profile = await getProfile(await Auth.getAccessToken());
      if (!profile) throw new Error("Perfil não encontrado.");
      accountName.textContent = profile.name.toUpperCase();
    } catch (error) {
      accountFeedback.textContent = error instanceof ApiError
        ? error.message
        : "Não foi possível carregar os dados da sua conta. Tente novamente.";
    }
  }

  // ══════════════════════════════════════════════════════════
  // LOGOUT
  // ══════════════════════════════════════════════════════════

  /**
   * Encerra a sessão no Supabase, limpa o sessionStorage
   * e redireciona para a home. Tudo tratado pelo Auth.logout().
   */
  function initLogout() {
    btnLogout.addEventListener("click", () => {
      Auth.logout();
    });
  }

  // ══════════════════════════════════════════════════════════
  // EXCLUIR CONTA
  // ══════════════════════════════════════════════════════════

  /**
   * Aciona o fluxo de exclusão de conta.
   *
   * A exclusão de um usuário no Supabase Auth requer a service_role key,
   * que nunca deve ser exposta no frontend. O fluxo correto é:
   *  1. Exibir modal de confirmação acessível
   *  2. Chamar uma Edge Function autenticada que usa a service_role
   *     para executar auth.admin.deleteUser() no servidor
   *
   * TODO: implementar modal de confirmação acessível
   * TODO: criar Edge Function para exclusão segura da conta
   */
  function initDeleteAccount() {
    btnDeleteAccount.addEventListener("click", () => {
      // TODO: substituir pelo modal de confirmação
      alert("Funcionalidade em desenvolvimento.");
    });
  }

  // ══════════════════════════════════════════════════════════
  // INIT
  // ══════════════════════════════════════════════════════════

  function init() {
    // Valida sessão — redireciona para login se não autenticado.
    // Usa o cache do sessionStorage (síncrono): não bloqueia o render.
    Auth.requireAuth();

    void renderUserBanner();
    initLogout();
    initDeleteAccount();
  }

  document.addEventListener("DOMContentLoaded", init);
})();