/**
 * Extrai do endereço a credencial de recuperação de senha e a mantém em memória.
 * Remove essa informação do endereço visível antes de a aplicação continuar.
 */
// A credencial de recuperação fica apenas em memória, sem ser salva no navegador ou exibida no HTML.
let recoveryToken = '';
export function captureRecoveryLink(location: Location, history: History) {
  const url = new URL(location.href);
  const hashParams = new URLSearchParams(url.hash.split('?')[1]);
  const legacyParams = new URLSearchParams(url.hash.slice(1));
  const legacyRecovery =
    legacyParams.has('access_token') ||
    legacyParams.has('refresh_token') ||
    hashParams.has('access_token') ||
    hashParams.has('refresh_token') ||
    url.searchParams.has('access_token') ||
    url.searchParams.has('refresh_token');
  const token = hashParams.get('token') ?? url.searchParams.get('token');
  const recoveryError = hashParams.get('error') ?? url.searchParams.get('error');
  if (!token && !recoveryError && !legacyRecovery) return;
  recoveryToken = recoveryError ? '' : (token ?? '');
  url.searchParams.delete('token');
  url.searchParams.delete('error');
  url.searchParams.delete('error_description');
  url.searchParams.delete('access_token');
  url.searchParams.delete('refresh_token');
  hashParams.delete('token');
  hashParams.delete('error');
  hashParams.delete('error_description');
  hashParams.delete('access_token');
  hashParams.delete('refresh_token');
  url.hash = '/redefinir-senha' + (hashParams.size ? '?' + hashParams.toString() : '');
  history.replaceState(null, '', url);
}
export function readRecoveryToken() {
  return recoveryToken;
}
export function clearRecoveryToken() {
  recoveryToken = '';
}
