// Meta del mes (barra de avance con proyección) y gráficas de Ventas y comisiones.
// HTML y CSS, sin librerías: funciona sin internet. Un solo tono (azul TVS): el mes elegido
// en el tono fuerte y el resto en el tono claro del mismo color.

const chartCount=n=>new Intl.NumberFormat('es-SV').format(n);
const chartMoney=cents=>money(cents/100);
const shortMonth=p=>new Intl.DateTimeFormat('es-SV',{month:'short',timeZone:'UTC'}).format(new Date(p+'-01T12:00:00Z')).replace('.','');
function shiftMonth(period,delta){const [y,m]=period.split('-').map(Number),d=new Date(Date.UTC(y,m-1+delta,1));return d.toISOString().slice(0,7);}
function daysInMonth(period){const [y,m]=period.split('-').map(Number);return new Date(Date.UTC(y,m,0)).getUTCDate();}

/* ---------- 5. Meta del mes ---------- */
function goalData(period){
 const t=monthlyTotals(db,period),target=Math.max(1,t.plan.targetUnits||15),units=t.units;
 let projection=null;
 if(period===month()){const day=Number(today().slice(8,10)),dim=daysInMonth(period);projection=day>0?Math.round(units/day*dim):units;}
 return {units,target,projection,period};
}
// Comisión del mes con tantas motos (mismo esquema: % sobre la base por moto + bono del tramo)
function commissionForUnits(plan,units){
 const top=plan.tiers.reduce((a,t)=>!a||t.units>a.units?t:a,null),tier=plan.tiers.find(t=>t.units===units)||(top&&units>top.units?top:null);
 return tier?Math.round(cents(plan.unitBase)*units*Math.round(tier.rate*100)/10000)+cents(tier.bonus):null;
}
function goalMoney(period,g){
 const plan=payrollPlan(db,period),now=commissionForUnits(plan,g.units),next=commissionForUnits(plan,g.units+1),atGoal=commissionForUnits(plan,g.target);
 if(now===null)return '';
 const parts=[`<div><span>Comisión hasta hoy</span><strong>${chartMoney(now)}</strong></div>`];
 if(next!==null&&next>now)parts.push(`<div><span>Con 1 moto más</span><strong>${chartMoney(next)}</strong><small>+${chartMoney(next-now)}</small></div>`);
 else{
  // Si una moto más no cambia la comisión, se muestra desde cuántas motos sube
  for(let u=g.units+2;u<=g.units+20;u++){const c=commissionForUnits(plan,u);if(c!==null&&c>now){if(u!==g.target)parts.push(`<div><span>Con ${u} motos</span><strong>${chartMoney(c)}</strong><small>empieza el siguiente tramo</small></div>`);break;}}
 }
 if(g.units<g.target&&atGoal!==null)parts.push(`<div><span>Si llegás a ${g.target}</span><strong>${chartMoney(atGoal)}</strong></div>`);
 return `<div class="goal-money">${parts.join('')}</div>`;
}
function goalCard(period,compact=false){
 const g=goalData(period),scale=Math.max(g.target,g.units,g.projection||0),pct=v=>Math.min(100,v/scale*100);
 const done=g.units>=g.target,share=Math.round(g.units/g.target*100);
 const status=done?`<span class="goal-status good">${icon('check')}Meta cumplida</span>`:`<span class="goal-status">Faltan ${g.target-g.units} ${g.target-g.units===1?'moto':'motos'}</span>`;
 const projText=g.projection===null?'':g.projection>g.units?`A este ritmo cerrarás <strong>${g.projection}</strong> motos este mes.`:`Proyección del mes: <strong>${g.projection}</strong> motos.`;
 const label=`Meta de ${monthLabel(period)}: ${g.units} de ${g.target} motos vendidas (${share}%).${g.projection!==null?' Proyección: '+g.projection+' motos.':''}`;
 return `<section class="card goal-card${compact?' compact':''}" aria-label="${esc(label)}">
  <div class="goal-head"><div><p class="goal-title">Meta de ${esc(monthLabel(period))}</p><p class="goal-figure"><strong>${g.units}</strong><span>de ${g.target} motos · ${share}%</span></p></div>${status}</div>
  <div class="goal-meter" role="img" aria-label="${esc(label)}">
   <div class="goal-track"></div>
   ${g.projection!==null&&g.projection>g.units?`<div class="goal-projection" style="left:${pct(g.units)}%;width:${pct(g.projection)-pct(g.units)}%"></div>`:''}
   <div class="goal-fill" style="width:${pct(g.units)}%"></div>
   <div class="goal-target" style="left:${pct(g.target)}%"><span>Meta ${g.target}</span></div>
  </div>
  ${projText?`<p class="goal-note">${projText}</p>`:''}
  ${goalMoney(period,g)}
  <button type="button" class="text-button goal-edit" data-action="edit-payroll" data-id="${esc(period)}">Cambiar meta</button>
 </section>`;
}

/* ---------- 6. Gráficas ---------- */
function monthsChart(period){
 const periods=Array.from({length:6},(_,i)=>shiftMonth(period,i-5)),rows=periods.map(p=>{const t=monthlyTotals(db,p);return {p,units:t.units,cents:t.revenueCents};});
 const max=Math.max(1,...rows.map(r=>r.units));
 return `<div class="chart-card card"><div class="card-head"><h2>Ventas por mes</h2><span class="subtext">Motos vendidas · últimos 6 meses</span></div>
  <div class="col-chart" role="list">${rows.map(r=>`<div class="col-item${r.p===period?' current':''}" role="listitem" tabindex="0" aria-label="${esc(monthLabel(r.p))}: ${r.units} ${r.units===1?'moto':'motos'}, ${esc(chartMoney(r.cents))}">
   <span class="col-value">${r.units}</span><span class="col-bar" style="height:${r.units?Math.max(3,r.units/max*100):0}%"></span>
   <span class="col-label">${esc(shortMonth(r.p))}</span>
   <span class="chart-tip"><strong>${esc(monthLabel(r.p))}</strong>${r.units} ${r.units===1?'moto':'motos'} · ${esc(chartMoney(r.cents))}</span></div>`).join('')}</div></div>`;
}
function rankedRows(items,emptyText){
 if(!items.length)return `<p class="subtext chart-empty">${esc(emptyText)}</p>`;
 const max=Math.max(1,...items.map(i=>i.value));
 return `<div class="rank-chart" role="list">${items.map(i=>`<div class="rank-row" role="listitem" tabindex="0" aria-label="${esc(i.name)}: ${esc(i.tip)}"><span class="rank-name">${esc(i.name)}</span><span class="rank-track"><span class="rank-bar" style="--v:${(i.value/max).toFixed(4)}"></span><span class="rank-value">${esc(i.label)}</span></span><span class="chart-tip"><strong>${esc(i.name)}</strong>${esc(i.tip)}</span></div>`).join('')}</div>`;
}
function modelsChart(period){
 const t=monthlyTotals(db,period),by=new Map();
 for(const s of t.sales){const k=stock(s.stockId)?.label||'Sin modelo';const r=by.get(k)||{n:0,c:0};r.n++;r.c+=cents(s.amount);by.set(k,r);}
 let items=[...by].sort((a,b)=>b[1].n-a[1].n||b[1].c-a[1].c).map(([name,r])=>({name,value:r.n,label:String(r.n),tip:`${r.n} ${r.n===1?'venta':'ventas'} · ${chartMoney(r.c)}`}));
 if(items.length>6){const rest=items.slice(5),n=rest.reduce((a,i)=>a+i.value,0);items=[...items.slice(0,5),{name:'Otros modelos',value:n,label:String(n),tip:`${n} ventas en ${rest.length} modelos`}];}
 return `<div class="chart-card card"><div class="card-head"><h2>Modelos más vendidos</h2><span class="subtext">${esc(monthLabel(period))}</span></div>${rankedRows(items,'Todavía no hay ventas registradas este mes.')}</div>`;
}
function sourcesChart(period){
 const list=db.clients.filter(c=>!c.archived&&recordDate(c).slice(0,7)===period),by=new Map();
 for(const c of list){const r=by.get(c.source)||{n:0,sold:0};r.n++;if(c.stage==='Vendido')r.sold++;by.set(c.source,r);}
 const items=[...by].sort((a,b)=>b[1].n-a[1].n).map(([name,r])=>({name,value:r.n,label:`${r.n}${r.sold?' · '+r.sold+' '+(r.sold===1?'vendido':'vendidos'):''}`,tip:`${r.n} ${r.n===1?'cliente':'clientes'} · ${r.sold} ${r.sold===1?'vendido':'vendidos'} (${Math.round(r.sold/r.n*100)}%)`}));
 return `<div class="chart-card card"><div class="card-head"><h2>¿De dónde vienen tus clientes?</h2><span class="subtext">${esc(monthLabel(period))}</span></div>${rankedRows(items,'Todavía no hay clientes registrados este mes.')}</div>`;
}

const renderReportsBase=renderReports;

// Calendario del mes: cada día pintado según las motos vendidas ese día (más oscuro = más motos).
const CAL_WEEK=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'],CAL_WEEK_LONG=['lunes','martes','miércoles','jueves','viernes','sábado','domingo'];
function calSalesByDay(period){
 const by=new Map();for(const s of monthSales(db,period)){const d=Number(s.date.slice(8,10));if(!by.has(d))by.set(d,[]);by.get(d).push(s);}return by;
}
function calDayLabel(period,d){const [y,m]=period.split('-').map(Number),wd=(new Date(Date.UTC(y,m-1,d)).getUTCDay()+6)%7;return `${CAL_WEEK_LONG[wd]} ${d} de ${monthLabel(period).split(' ')[0].toLowerCase()}`;}
function calSaleLine(s){const c=client(s.clientId),st=stock(s.stockId);return `${c?.name||'Cliente'}${st?.label?' · '+st.label:''}`;}
function salesCalendar(period){
 const [y,m]=period.split('-').map(Number),days=new Date(Date.UTC(y,m,0)).getUTCDate(),off=(new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7;
 const now=today(),cur=now.slice(0,7)===period,todayN=cur?Number(now.slice(8,10)):0,future=period>now.slice(0,7);
 const by=calSalesByDay(period),total=[...by.values()].reduce((n,l)=>n+l.length,0);
 const weekTot=Array(7).fill(0);for(const [d,l] of by)weekTot[(off+d-1)%7]+=l.length;
 let best=0,bestD=0;for(const [d,l] of by)if(l.length>best){best=l.length;bestD=d;}
 const bestW=Math.max(...weekTot),bestWi=weekTot.indexOf(bestW);
 let cells=CAL_WEEK.map(w=>`<div class="cal-h" aria-hidden="true">${w}</div>`).join('')+'<div class="cal-blank" aria-hidden="true"></div>'.repeat(off);
 for(let d=1;d<=days;d++){
  const list=by.get(d)||[],n=list.length,isFut=future||(cur&&d>todayN),lvl=n?Math.min(n,3):0;
  const cents=list.reduce((a,s)=>a+Math.round((Number(s.amount)||0)*100),0);
  const label=`${calDayLabel(period,d)}: ${n?n+' '+(n===1?'moto':'motos'):'sin ventas'}`;
  const tip=n?`<span class="chart-tip"><strong>${esc(calDayLabel(period,d))} · ${n} ${n===1?'moto':'motos'}</strong>${list.slice(0,5).map(s=>esc(calSaleLine(s))).join('<br>')}${n>5?`<br>y ${n-5} más`:''}<br><span class="cal-tip-money">${esc(chartMoney(cents))}</span></span>`:'';
  cells+=`<${n?'button type="button"':'div'} class="cal-day col-${(off+d-1)%7}${off+d-1<7?' row-0':''} lvl-${lvl}${isFut?' is-future':''}${d===todayN?' is-today':''}"${n?` data-action="cal-day" data-day="${d}"`:''} aria-label="${esc(label)}"><span class="cal-n">${d}</span>${n?`<b class="cal-v">${n}</b>`:''}${tip}</${n?'button':'div'}>`;
 }
 const facts=total?`<div class="cal-facts"><span>Mejor día: <strong>${esc(calDayLabel(period,bestD))} · ${best} ${best===1?'moto':'motos'}</strong></span><span>Día de la semana que más vendés: <strong>${esc(CAL_WEEK_LONG[bestWi])} (${bestW})</strong></span><span>Días con venta: <strong>${by.size}</strong>${cur?` de ${todayN}`:''}</span></div>`:'<p class="subtext cal-empty">Todavía no hay ventas registradas en este mes.</p>';
 return `<div class="card sales-cal"><div class="card-head"><div><h2>Ventas por día</h2><span class="subtext">${esc(monthLabel(period))} · ${total} ${total===1?'moto':'motos'}</span></div><div class="cal-legend" aria-hidden="true">Motos: <i class="lvl-0"></i>0 <i class="lvl-1"></i>1 <i class="lvl-2"></i>2 <i class="lvl-3"></i>3+</div></div>
  <div class="cal-grid" role="group" aria-label="Ventas por día de ${esc(monthLabel(period))}">${cells}</div>${facts}</div>`;
}
function openCalDay(period,d){
 const list=calSalesByDay(period).get(d)||[];if(!list.length)return;
 const cents=list.reduce((a,s)=>a+Math.round((Number(s.amount)||0)*100),0);
 openModal(`Ventas del ${calDayLabel(period,d)}`,`<p class="subtext" style="margin-top:0">${list.length} ${list.length===1?'moto':'motos'} · ${esc(chartMoney(cents))}</p><div class="task-list">${list.map(s=>{const c=client(s.clientId),st=stock(s.stockId);return `<div class="task"><span class="avatar">${esc(initials(c?.name||'?'))}</span><div class="task-main"><span class="task-name">${esc(c?.name||'Cliente')}</span><span class="task-detail">${esc(st?.label||'Moto')} · ${esc(chartMoney(Math.round((Number(s.amount)||0)*100)))}${s.source?' · '+esc(s.source):''}</span></div>${c?`<button class="btn btn-small" data-action="view-client" data-id="${esc(c.id)}">Ver ficha</button>`:''}</div>`;}).join('')}</div>`,'<button class="btn" data-close>Cerrar</button>',520);
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-action="cal-day"]');if(b)openCalDay(ui.reportMonth||month(),Number(b.dataset.day));});
renderReports=function(){
 renderReportsBase();
 const view=$('view-reportes'),period=ui.reportMonth||month(),metrics=view.querySelector('.metrics');
 if(metrics)metrics.insertAdjacentHTML('afterend',goalCard(period)+salesCalendar(period));
 const anchor=view.querySelector('.payroll-grid');
 const charts=`<div class="charts-grid">${monthsChart(period)}${modelsChart(period)}${sourcesChart(period)}</div>`;
 if(anchor)anchor.insertAdjacentHTML('afterend',charts);else view.insertAdjacentHTML('beforeend',charts);
};
const renderHomeBase=renderHome;
renderHome=function(){
 renderHomeBase();
 const side=document.querySelector('#view-resumen .dashboard-grid>div:nth-child(2)');
 if(side)side.insertAdjacentHTML('afterbegin',goalCard(month(),true));
};
