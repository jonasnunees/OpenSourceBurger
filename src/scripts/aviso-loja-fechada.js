// A hora vem do servidor. O aviso não impede consultar o catálogo nem concede autorização para pedir.
export async function avisarLojaFechada() {
  if(document.querySelector('[data-loja-fechada]')) return;
  try {
    const r=await fetch('/api/atendimento',{cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!r.ok) return;
    const d=await r.json();
    if(d.aberta!==false) return;
    const dia=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(d.agora))+':'+d.versao;
    let visto=false;
    try {visto=sessionStorage.getItem('osb:aviso-fechado')===dia;}catch { /* O modal continua funcionando sem armazenamento. */ }
    if(visto) return;
    const dialogo=document.createElement('dialog'); dialogo.className='loja-fechada'; dialogo.dataset.lojaFechada='';
    dialogo.setAttribute('aria-labelledby','titulo-loja-fechada');
    const titulo=document.createElement('h2'); titulo.id='titulo-loja-fechada'; titulo.textContent='Estamos fechados';
    const texto=document.createElement('p'); texto.textContent='Nosso delivery está descansando agora, mas você já pode explorar o cardápio! Os novos pedidos estarão disponíveis quando abrirmos. 🍔';
    const horarios=document.createElement('p'); horarios.className='loja-fechada-horarios';
    horarios.textContent=d.aceitando===false?'Novos pedidos estão temporariamente pausados. Os pedidos já registrados continuam em atendimento.':'Consulte os horários atualizados na página inicial. Horário de Brasília.';
    const botao=document.createElement('button'); botao.type='button'; botao.textContent='OK, vou dar uma olhada!';
    const foco=document.activeElement;
    botao.addEventListener('click',()=>dialogo.close());
    dialogo.addEventListener('close',()=>{try{sessionStorage.setItem('osb:aviso-fechado',dia);}catch{} if(foco?.isConnected) foco.focus();});
    dialogo.append(titulo,texto,horarios,botao); document.body.append(dialogo);
    if(!document.querySelector('dialog[open]')) dialogo.showModal();
  } catch { /* Falha do aviso não bloqueia navegação. O checkout valida no servidor. */ }
}
