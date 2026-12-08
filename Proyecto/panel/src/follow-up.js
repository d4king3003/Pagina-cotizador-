/* ---------- Seguimiento a futuro ----------
   Cuando el cliente dice "en un mes" o "en dos meses", el seguimiento se pone el día 1 de ese mes:
   ese día aparece solo en «Para escribir hoy» del Resumen. Mientras tanto se ve en «Vuelven en los próximos meses». */
function fuMonthStart(n){const [y,m]=today().split('-').map(Number);return new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,10);}
function fuAddDays(n){const [y,m,d]=today().split('-').map(Number);return new Date(Date.UTC(y,m-1,d+n)).toISOString().slice(0,10);}
const FU_QUICK=[['Mañana',()=>fuAddDays(1)],['En 1 semana',()=>fuAddDays(7)],['Próximo mes',()=>fuMonthStart(1)],['En 2 meses',()=>fuMonthStart(2)],['En 3 meses',()=>fuMonthStart(3)]];
function fuDays(iso){const a=Date.parse(today()+'T12:00:00Z'),b=Date.parse(iso+'T12:00:00Z');return Math.round((b-a)/864e5);}
const fuOpen=c=>!c.archived&&!['Vendido','No continuó'].includes(c.stage);
function fuMonthName(iso){return monthLabel(String(iso).slice(0,7));}
function fuIsMonthStart(c){return /-01$/.test(c.nextFollow||'');}
// Clientes con seguimiento futuro, agrupados por mes.
function fuUpcoming(){
 const now=today(),groups=new Map();
 db.clients.filter(c=>fuOpen(c)&&c.nextFollow&&c.nextFollow>now).sort((a,b)=>a.nextFollow.localeCompare(b.nextFollow)).forEach(c=>{const k=c.nextFollow.slice(0,7);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(c);});
 return [...groups.entries()];
}
function fuCard(due){
 const now=today(),cur=now.slice(0,7);
 const rows=due.slice(0,6).map(c=>{const late=c.nextFollow<now,start=fuIsMonthStart(c)&&c.nextFollow.slice(0,7)===cur;
  const ago=-fuDays(c.nextFollow);
  const tag=`<span class="fu-urgent">URGENTE<small>${start?'Inicio de mes':late?(ago===1?'Atrasado 1 día':'Atrasado '+ago+' días'):'Escribile hoy'}</small></span>`;
  return `<div class="task"><span class="avatar">${esc(initials(c.name))}</span><div class="task-main"><span class="task-name">${esc(c.name)}</span><span class="task-detail">${esc(stock(c.stockId)?.label||'Modelo por definir')} · ${esc(c.stage)}${late&&!start?' · desde '+esc(fmtDate(c.nextFollow)):''}</span><span class="fu-later">Si te dice que después: <button type="button" class="text-button" data-fu-postpone="1" data-id="${esc(c.id)}">Próximo mes</button><button type="button" class="text-button" data-fu-postpone="2" data-id="${esc(c.id)}">En 2 meses</button></span></div>${tag}${whatsappNumber(c.phone)?`<button class="btn btn-whatsapp btn-wa-icon" data-action="whatsapp-client" data-id="${esc(c.id)}" aria-label="Escribir por WhatsApp a ${esc(c.name)}" title="Escribir por WhatsApp">${WA_ICON}</button>`:`<button class="btn btn-whatsapp btn-wa-icon" disabled aria-label="${esc(c.name)} no tiene teléfono" title="Sin teléfono registrado">${WA_ICON}</button>`}<button class="icon-button" title="Ver cliente" aria-label="Ver ${esc(c.name)}" data-action="view-client" data-id="${c.id}">${icon('arrow')}</button></div>`;}).join('');
 const more=due.length>6?`<p class="subtext fu-more">Y ${due.length-6} más: abrí <a href="#clientes">Clientes</a>.</p>`:'';
 const groups=fuUpcoming().map(([k,list])=>{const thisMonth=k===cur;
  return `<div class="fu-month"><div class="fu-month-head"><strong>${thisMonth?'Más adelante este mes':esc(monthLabel(k).replace(/^./,x=>x.toUpperCase()))}</strong><span class="subtext">${list.length===1?'1 cliente':list.length+' clientes'}</span></div><div class="fu-names">${list.slice(0,8).map(c=>{const n=fuDays(c.nextFollow),soon=n<=3,week=!soon&&n<=7;
  const when=n===1?'Mañana':n<=7?'En '+n+' días':'';
  return `<button type="button" class="fu-name${soon?' fu-soon':week?' fu-week':''}" data-action="view-client" data-id="${esc(c.id)}" title="${esc(c.name)} · ${esc(fmtDate(c.nextFollow))}">${esc(c.name)}${thisMonth||!fuIsMonthStart(c)?` <small>${esc(fmtDate(c.nextFollow))}</small>`:''}${when?`<em>${soon?'Próximo seguimiento · ':''}${when}</em>`:''}</button>`;}).join('')}${list.length>8?`<span class="subtext">y ${list.length-8} más</span>`:''}</div></div>`;}).join('');
 const today_=rows?`<p class="fu-label">Para escribir hoy</p><div class="task-list">${rows}</div>${more}`:`<div class="fu-clear">${icon('check')}<p><strong>Hoy no tenés a nadie pendiente.</strong><br><span class="subtext">Cuando un cliente te diga que compra en uno o dos meses, abrí su ficha y tocá «Próximo mes» o «En 2 meses»: el día 1 de ese mes aparece aquí.</span></p></div>`;
 return `<div class="card fu-card"><div class="card-head"><h2>Tu seguimiento</h2><a href="#clientes" class="text-button">Ver clientes →</a></div>${today_}${groups?`<div class="fu-upcoming"><p class="fu-label">Vuelven en los próximos meses</p>${groups}</div>`:''}</div>`;
}
// Botones rápidos debajo de cualquier campo «Próximo seguimiento / contacto».
function fuDecorate(root){
 root.querySelectorAll('input[name="nextFollow"]').forEach(inp=>{
  if(inp.dataset.fuDone)return;inp.dataset.fuDone='1';
  const box=document.createElement('div');box.className='fu-quick';
  box.innerHTML=FU_QUICK.map(([l],i)=>`<button type="button" class="btn btn-small" data-fu-set="${i}">${esc(l)}</button>`).join('')+`<small class="fu-hint">«Próximo mes» y «En 2 meses» ponen el día 1: ese día te aparece en el Resumen.</small>`;
  inp.insertAdjacentElement('afterend',box);
 });
}
if(typeof MutationObserver==='function'&&document.documentElement)new MutationObserver(()=>fuDecorate(document)).observe(document.documentElement,{childList:true,subtree:true});
document.addEventListener('click',e=>{
 const set=e.target.closest('[data-fu-set]');
 if(set){const inp=set.closest('.field')?.querySelector('input[name="nextFollow"]');if(inp){inp.value=FU_QUICK[Number(set.dataset.fuSet)][1]();inp.dispatchEvent(new Event('input',{bubbles:true}));inp.dispatchEvent(new Event('change',{bubbles:true}));}return;}
 const post=e.target.closest('[data-fu-postpone]');
 if(post){const next=clone(db),c=next.clients.find(x=>x.id===post.dataset.id);if(!c)return;c.nextFollow=fuMonthStart(Number(post.dataset.fuPostpone));
  eventFor(c,'Seguimiento para inicio de '+fuMonthName(c.nextFollow));commit(next,'Le escribís el 1 de '+fuMonthName(c.nextFollow)+'.');}
});
