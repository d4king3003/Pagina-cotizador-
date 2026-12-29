// Créditos y entregas por pestañas: Crediopciones, Flexi Cuotas (Monge) y Entregas de moto en la misma pantalla.
// El fondo translúcido se desliza hasta la pestaña elegida y el contenido entra desde el lado hacia el que te moviste.
// Para sumar otra pestaña basta con agregarla a CREDIT_TABS con el selector de su sección.
// Flexiplan todavía no tiene documentos: muestran una sección «próximamente» (CREDIT_SOON).
const CREDIT_TABS=[
 {id:'crediopciones',label:'Crediopciones',sel:'.credit-panel:not(.flexi-panel):not(.delivery-panel)',count:()=>(db.creditForms||[]).filter(f=>typeof creditInMonth!=='function'||creditInMonth(f)).length,credits:true},
 {id:'flexi',label:'Flexi Cuotas',sub:'Monge',sel:'.flexi-panel',count:()=>(db.flexiForms||[]).filter(f=>typeof creditInMonth!=='function'||creditInMonth(f)).length,credits:true},
 {id:'flexiplan',label:'Flexiplan',sel:'.soon-panel[data-soon="flexiplan"]',count:()=>null},
 {id:'bac',label:'BAC',sel:'.bac-panel',count:()=>(db.bacForms||[]).filter(f=>typeof creditInMonth!=='function'||creditInMonth(f)).length,credits:true,nofilters:true},
 {id:'entregas',label:'Entregas de moto',short:'Entregas',sel:'.delivery-panel',count:()=>(db.deliveryForms||[]).length}
];
let creditTab='crediopciones';
const CREDIT_SOON=[
 {id:'flexiplan',title:'Ingresar crédito · Flexiplan',text:'Todavía no tenemos los documentos de Flexiplan. Cuando los tengas, aquí vas a ingresar el crédito y preparar sus documentos, igual que en Crediopciones.'}
];
function soonPanels(view){
 if(!view.querySelector('.credit-panel'))return;
 const html=CREDIT_SOON.map(t=>`<section class="card credit-panel soon-panel" data-soon="${t.id}" aria-labelledby="soon-${t.id}-title"><div class="card-head"><div><h2 id="soon-${t.id}-title">${esc(t.title)}</h2><p class="subtext">Próximamente</p></div><button class="btn btn-primary" type="button" disabled>+ Crédito ${esc(t.id==='bac'?'BAC':'Flexiplan')}</button></div><div class="empty compact">${icon('document')}<h3>Todavía sin documentos</h3><p>${esc(t.text)}</p></div></section>`).join('');
 const del=view.querySelector('.delivery-panel');del?del.insertAdjacentHTML('beforebegin',html):view.insertAdjacentHTML('beforeend',html);
}
const reduceMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

function creditTabsPlace(list,animate){
 const ind=list.querySelector('.ctabs-ind'),btn=list.querySelector('[role="tab"][aria-selected="true"]');if(!ind||!btn)return;
 if(!animate)ind.style.transition='none';
 ind.style.width=btn.offsetWidth+'px';ind.style.transform=`translateX(${btn.offsetLeft}px)`;
 if(!animate){void ind.offsetWidth;ind.style.transition='';}
}
// Muestra la pestaña elegida; dir: 1 si te moviste a la derecha, -1 a la izquierda, 0 sin animación (al volver a dibujar)
function creditTabsShow(id,dir=0){
 const view=$('view-financieras'),list=view?.querySelector('.ctabs-list:not(.bac-subtabs)');if(!list)return;
 const tabs=CREDIT_TABS.filter(t=>view.querySelector(t.sel));if(!tabs.some(t=>t.id===id))id=tabs[0]?.id;
 creditTab=id;
 for(const t of tabs){
  const on=t.id===id,btn=list.querySelector(`[data-tab="${t.id}"]`),panel=view.querySelector(t.sel);
  btn.setAttribute('aria-selected',on);btn.tabIndex=on?0:-1;btn.classList.toggle('is-active',on);
  panel.hidden=!on;
  if(on&&dir&&!reduceMotion()){panel.classList.remove('ctab-enter');panel.style.setProperty('--ctab-from',dir>0?'14px':'-14px');void panel.offsetWidth;panel.classList.add('ctab-enter');}
 }
 // El mes y los filtros son de los créditos: en Entregas no aplican
 const credits=!!tabs.find(t=>t.id===id)?.credits;
 const tab=tabs.find(t=>t.id===id);
 view.querySelectorAll('.credit-month-bar').forEach(el=>{el.hidden=!credits;});
 view.querySelectorAll('.credit-filter-bar,.credit-tools').forEach(el=>{el.hidden=!credits||!!tab?.nofilters;});
 creditTabsPlace(list,!!dir&&!reduceMotion());
 // En pantallas chicas la barra se desplaza hasta la pestaña elegida
 const act=list.querySelector('[aria-selected="true"]');if(act&&list.scrollWidth>list.clientWidth)list.scrollTo({left:act.offsetLeft-(list.clientWidth-act.offsetWidth)/2,behavior:dir&&!reduceMotion()?'smooth':'auto'});
}
function creditTabsBar(view){
 const tabs=CREDIT_TABS.filter(t=>view.querySelector(t.sel));if(tabs.length<2)return;
 const bar=`<div class="ctabs"><div class="ctabs-list" role="tablist" aria-label="Créditos y entregas"><span class="ctabs-ind" aria-hidden="true"></span>${tabs.map(t=>`<button type="button" role="tab" id="ctab-${t.id}" data-tab="${t.id}" aria-controls="ctabpanel-${t.id}" aria-selected="false" tabindex="-1">${t.short?`<span class="ctab-full">${esc(t.label)}</span><span class="ctab-short">${esc(t.short)}</span>`:esc(t.label)}${t.sub?`<small>${esc(t.sub)}</small>`:''}${(n=>n==null?'<span class="ctabs-soon">Pronto</span>':`<span class="ctabs-count">${n}</span>`)(t.count())}</button>`).join('')}</div></div>`;
 const head=view.querySelector(':scope > .page-heading');
 head?head.insertAdjacentHTML('afterend',bar):view.insertAdjacentHTML('afterbegin',bar);
 for(const t of tabs){const p=view.querySelector(t.sel);p.id=`ctabpanel-${t.id}`;p.setAttribute('role','tabpanel');p.setAttribute('aria-labelledby',`ctab-${t.id}`);p.tabIndex=-1;}
 creditTabsShow(creditTab,0);
 const list=view.querySelector('.ctabs-list:not(.bac-subtabs)');
 if(typeof ResizeObserver==='function')new ResizeObserver(()=>creditTabsPlace(list,false)).observe(list);
 document.fonts?.ready?.then(()=>creditTabsPlace(list,false));
}
renderRequests=(base=>function(){base();const view=$('view-financieras');if(view){soonPanels(view);creditTabsBar(view);}})(renderRequests);
// Al abrir Créditos y entregas el fondo se ubica cuando la pantalla ya se ve (antes mide 0)
navigate=(base=>route=>{base(route);if(route==='financieras'){const l=document.querySelector('#view-financieras .ctabs-list:not(.bac-subtabs)');if(l)requestAnimationFrame(()=>creditTabsPlace(l,false));}})(navigate);
function creditTabsGo(id){
 const view=$('view-financieras'),order=[...view.querySelectorAll('.ctabs-list:not(.bac-subtabs) [role="tab"]')].map(b=>b.dataset.tab);
 const from=order.indexOf(creditTab),to=order.indexOf(id);if(to<0||id===creditTab)return;
 creditTabsShow(id,to>from?1:-1);
}
document.addEventListener('click',e=>{const b=e.target.closest('.ctabs-list:not(.bac-subtabs) [role="tab"]');if(b)creditTabsGo(b.dataset.tab);});
// Teclado: flechas, Inicio y Fin cambian de pestaña
document.addEventListener('keydown',e=>{
 const b=e.target.closest?.('.ctabs-list:not(.bac-subtabs) [role="tab"]');if(!b)return;
 const all=[...b.parentElement.querySelectorAll('[role="tab"]')],i=all.indexOf(b);
 const j={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:all.length-1}[e.key];if(j===undefined)return;
 e.preventDefault();const t=all[(j+all.length)%all.length];creditTabsGo(t.dataset.tab);t.focus();
});
