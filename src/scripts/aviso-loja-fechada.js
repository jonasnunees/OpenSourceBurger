// A hora vem do servidor. O aviso não impede consultar o catálogo nem concede autorização para pedir.
export async function avisarLojaFechada() {
  if(document.querySelector('[data-loja-fechada]')) return;
  try {
    const r=await fetch('/api/atendimento',{cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!r.ok) return;
    const d=await r.json();
    if(d.aberta!==false) return;
    const dia=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(d.agora));
    let visto=false;
    try {visto=sessionStorage.getItem('osb:aviso-fechado')===dia;}catch { /* O modal continua funcionando sem armazenamento. */ }
    if(visto) return;
    const dialogo=document.createElement('dialog'); dialogo.className='loja-fechada'; dialogo.dataset.lojaFechada='';
    dialogo.setAttribute('aria-labelledby','titulo-loja-fechada');
    const titulo=document.createElement('h2'); titulo.id='titulo-loja-fechada'; titulo.textContent='A loja está fechada';
    const texto=document.createElement('p'); texto.textContent='O delivery e os novos pedidos estão indisponíveis neste horário. Você pode olhar o catálogo sem problemas! Atendemos de terça a domingo, das 18h às 23h59 (horário de Brasília).';
    const botao=document.createElement('button'); botao.type='button'; botao.textContent='Continuar navegando';
    const foco=document.activeElement;
    botao.addEventListener('click',()=>dialogo.close());
    dialogo.addEventListener('close',()=>{try{sessionStorage.setItem('osb:aviso-fechado',dia);}catch{} if(foco?.isConnected) foco.focus();});
    dialogo.append(titulo,texto,botao); document.body.append(dialogo);
    if(!document.querySelector('dialog[open]')) dialogo.showModal();
  } catch { /* Falha do aviso não bloqueia navegação. O checkout valida no servidor. */ }
}
