/** Exibe os benefícios da sessão e encaminha somente o código escolhido. */
import { normalizarCodigo } from './regras-cupons.js';
import { protegerPaginaPessoal } from './acesso-pessoal.js';
import { mountNavigation } from '../components/navegacao.js';
import { solicitarAuth, observarSessao } from './sessao.js';
import { dinheiro } from './mensagem-pedido.js';
mountNavigation(document.querySelector('[data-navigation]'));
/** @param {string} s Seletor local.
 * @returns {?Element} Controle encontrado.
 */
const $=s=>document.querySelector(s);
const form=$('.cupons-resgate form');
let geracao=0, consulta=0, ocupado=false;
/** @param {string} t Aviso público.
 * @returns {void}
 */
const mensagem=t=>{$('[data-cupom-mensagem]').textContent=t;};
// A sessão e cada consulta têm versões próprias: uma resposta antiga nunca
// repõe cupons após sair da conta ou iniciar outra consulta.
/** Descarta a lista da sessão anterior.
 * @returns {void}
 */
function limpar() {
  geracao++; consulta++; ocupado=false;form.querySelector('button').disabled=false; $('[data-cupons-lista]').replaceChildren();
  $('[data-cupons-lista]').hidden=true; $('[data-cupons-vazio]').hidden=true;
  $('[data-cupons-tentar]').hidden=true; mensagem('');
}
/** @returns {Promise<void>} Atualiza somente a lista da sessão vigente. */
async function carregar() {
  const atual=geracao, numero=++consulta;
  /** @returns {boolean} Se a resposta ainda pertence à consulta atual. */
  const vigente=()=>atual===geracao && numero===consulta;
  $('[data-cupons-carregando]').hidden=false; $('[data-cupons-vazio]').hidden=true;
  $('[data-cupons-tentar]').hidden=true; $('[data-cupons-lista]').replaceChildren();
  try {
    const {resultado}=await solicitarAuth('cupons',{acao:'listar'});
    if(!vigente()) return;
    if(!Array.isArray(resultado) || resultado.some(c => !normalizarCodigo(c?.codigo))) throw new Error('Resposta de cupons inválida.');
    for(const c of resultado) {
      const li=document.createElement('li'), titulo=document.createElement('h3'), p=document.createElement('p');
      const codigo=normalizarCodigo(c.codigo);
      titulo.textContent=codigo;
      p.textContent=`${c.tipo==='fixo'?dinheiro(c.valor):`${c.valor/100}%`} de desconto; mínimo ${dinheiro(c.minimo)} em produtos; teto ${dinheiro(c.teto)}. Validade: ${new Date(c.expiraEm).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}. ${c.usado?'Já utilizado.':c.expirado?'Expirado.':'Disponível, sujeito às condições e limite da campanha.'}`;
      if(c.suspenso && !c.usado && !c.expirado)p.textContent=p.textContent.replace('Disponível, sujeito às condições e limite da campanha.','Campanha suspensa.');
      li.append(titulo,p);
      if(c.suspenso && !c.usado) {const aviso=document.createElement('p');aviso.textContent='Campanha suspensa. Este cupom não pode ser aplicado enquanto a suspensão estiver ativa.';li.append(aviso);}
      if(!c.usado && !c.expirado && !c.suspenso) {
        const a=document.createElement('a'); a.href=`carrinho.html?cupom=${encodeURIComponent(codigo)}`; a.textContent='Usar no carrinho';li.append(a);
      }
      $('[data-cupons-lista]').append(li);
    }
    $('[data-cupons-lista]').hidden=!resultado.length;
    $('[data-cupons-vazio]').hidden=!!resultado.length;
  } catch(e) { if(vigente()) {mensagem(e.message);$('[data-cupons-tentar]').hidden=false;} }
  finally {if(vigente()) $('[data-cupons-carregando]').hidden=true;}
}
form.addEventListener('submit',async e=>{
  e.preventDefault();if(ocupado)return;
  const atual=geracao;ocupado=true;form.querySelector('button').disabled=true;
  mensagem('Adicionando cupom.');
  try {
    const enviado=$('#codigo-cupom').value;
    await solicitarAuth('cupons',{acao:'receber',codigo:enviado});
    if(atual!==geracao)return;
    // O recebimento confirmado não consome o benefício. Isso só ocorre no pedido.
    if ($('#codigo-cupom').value === enviado) form.reset();
    mensagem('Cupom adicionado à conta. Escolha usar na finalização.');await carregar();
  } catch(e) {if(atual===geracao) mensagem(e.message);}
  finally {if(atual===geracao){ocupado=false;form.querySelector('button').disabled=false;}}
});
$('[data-cupons-tentar]').addEventListener('click',()=>void carregar());
protegerPaginaPessoal({preservarFormulario:true});
observarSessao(estado=>{limpar();if(['visitante','pendente'].includes(estado.tipo))form.reset();if(estado.tipo==='autenticado')void carregar();});
window.addEventListener('pagehide',()=>{limpar();form.reset();});
