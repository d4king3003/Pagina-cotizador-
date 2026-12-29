/* ---------- Mejoras: respaldo automático, cumpleaños, documentos del crédito y expediente ---------- */

/* ===== 1. Respaldo automático en una carpeta de la compu =====
   Chrome deja elegir una carpeta (por ejemplo una de OneDrive) y guardar ahí sin preguntar cada vez.
   Se guarda un archivo por día (se reemplaza con cada cambio) y se conservan los últimos 30. */
const AUTO_BACKUP_KEEP=30,AUTO_BACKUP_PREFIX='Respaldo-Panel-TVS-';
let autoBackupDir=null,autoBackupState='off',autoBackupTimer=0,autoBackupLast='',autoBackupError='';
function autoBackupIdb(){return new Promise((ok,bad)=>{const r=indexedDB.open('tvs-panel-respaldo',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error);});}
async function autoBackupKV(mode,fn){const d=await autoBackupIdb();return new Promise((ok,bad)=>{const t=d.transaction('kv',mode),q=fn(t.objectStore('kv'));t.oncomplete=()=>ok(q?.result);t.onerror=()=>bad(t.error);});}
const autoBackupSupported=()=>typeof window.showDirectoryPicker==='function';
async function autoBackupInit(){
 if(demo)return;
 try{
  autoBackupDir=await autoBackupKV('readonly',s=>s.get('dir'))||null;
  autoBackupLast=await autoBackupKV('readonly',s=>s.get('last'))||'';
 }catch{autoBackupDir=null;}
 if(!autoBackupDir){autoBackupState='off';return autoBackupPaint();}
 const perm=await autoBackupDir.queryPermission?.({mode:'readwrite'}).catch(()=>'prompt')||'granted';
 autoBackupState=perm==='granted'?'on':'needs-permission';
 autoBackupPaint();
 if(autoBackupState==='on')autoBackupSchedule(0);
}
function autoBackupSchedule(delay=4000){clearTimeout(autoBackupTimer);if(autoBackupState==='on')autoBackupTimer=setTimeout(autoBackupWrite,delay);}
async function autoBackupWrite(){
 if(!autoBackupDir||demo)return false;
 try{
  const name=AUTO_BACKUP_PREFIX+today()+'.json';
  const file=await autoBackupDir.getFileHandle(name,{create:true}),w=await file.createWritable();
  await w.write(JSON.stringify({...db,exportedAt:new Date().toISOString()},null,1));await w.close();
  // Se borran los respaldos más viejos (solo los que hizo el panel)
  const names=[];for await(const [n,h] of autoBackupDir.entries())if(h.kind==='file'&&n.startsWith(AUTO_BACKUP_PREFIX)&&n.endsWith('.json'))names.push(n);
  names.sort().reverse();for(const old of names.slice(AUTO_BACKUP_KEEP))await autoBackupDir.removeEntry(old).catch(()=>{});
  autoBackupLast=new Date().toISOString();autoBackupError='';await autoBackupKV('readwrite',s=>s.put(autoBackupLast,'last'));
  autoBackupState='on';autoBackupPaint();return true;
 }catch(err){
  autoBackupError=err?.name==='NotAllowedError'?'':String(err?.message||err);
  autoBackupState=err?.name==='NotAllowedError'?'needs-permission':'error';autoBackupPaint();return false;
 }
}
async function autoBackupChoose(){
 if(!autoBackupSupported()){toast('Este navegador no deja elegir carpetas. Usá Chrome o Edge actualizado.',true);return;}
 let dir;try{dir=await window.showDirectoryPicker({id:'tvs-respaldo',mode:'readwrite',startIn:'documents'});}catch(err){if(err?.name!=='AbortError')toast('No se pudo usar esa carpeta: '+(err?.message||err),true);return;}
 autoBackupDir=dir;await autoBackupKV('readwrite',s=>s.put(dir,'dir'));autoBackupState='on';
 if(await autoBackupWrite())toast('Listo: el panel guarda tu respaldo solo en la carpeta «'+dir.name+'».');
}
async function autoBackupAllow(){
 if(!autoBackupDir)return autoBackupChoose();
 const perm=await autoBackupDir.requestPermission({mode:'readwrite'}).catch(()=>'denied');
 if(perm==='granted'){autoBackupState='on';if(await autoBackupWrite())toast('Respaldo de hoy guardado.');}
 else toast('Chrome no dio permiso para la carpeta. Tocá otra vez y elegí «Permitir».',true);
}
async function autoBackupStop(){autoBackupDir=null;autoBackupState='off';try{await autoBackupKV('readwrite',s=>{s.delete('dir');return s.delete('last');});}catch{}autoBackupPaint();toast('Respaldo automático apagado. Los archivos que ya se guardaron siguen en la carpeta.');}
function autoBackupWhen(){if(!autoBackupLast)return 'todavía ninguno';const d=new Date(autoBackupLast),t=d.toLocaleTimeString('es-SV',{hour:'numeric',minute:'2-digit'});return (autoBackupLast.slice(0,10)===new Date().toISOString().slice(0,10)?'hoy ':fmtDate(autoBackupLast)+' ')+t;}
function autoBackupCard(){
 const s=autoBackupState,name=autoBackupDir?.name||'';
 const body=!autoBackupSupported()?'<p class="subtext">Este navegador no deja guardar en una carpeta. Abrí el panel en Chrome o Edge actualizado.</p>'
  :s==='off'?'<p class="subtext">Elegí una carpeta y el panel guarda ahí una copia de tus registros cada día, sola, cada vez que hacés un cambio. Si la carpeta es de OneDrive o Google Drive, la copia también queda en la nube. Se guardan los últimos 30 días.</p><div class="row-actions" style="margin-top:16px"><button class="btn btn-primary" data-action="autobackup-choose">Elegir carpeta</button></div>'
  :`<div class="autobackup-status ${s==='on'?'is-on':'is-warn'}"><strong>${s==='on'?'Activado':s==='error'?'No se pudo guardar':'Falta dar permiso'}</strong><span>Carpeta «${esc(name)}» · último respaldo: ${esc(autoBackupWhen())}</span>${autoBackupError?`<span>${esc(autoBackupError)}</span>`:''}</div>
   ${s==='needs-permission'?'<p class="subtext">Chrome pide permiso otra vez para escribir en la carpeta. Tocá «Dar permiso» y elegí «Permitir en cada visita» para que no vuelva a preguntar.</p>':''}
   <div class="row-actions" style="margin-top:14px">${s==='on'?'<button class="btn" data-action="autobackup-now">Guardar ahora</button>':'<button class="btn btn-primary" data-action="autobackup-allow">Dar permiso</button>'}<button class="btn" data-action="autobackup-choose">Cambiar carpeta</button><button class="btn btn-quiet" data-action="autobackup-stop">Apagar</button></div>`;
 return `<div class="card autobackup-card" id="autobackup-card" style="margin-top:22px"><div class="card-head"><h2>Respaldo automático</h2>${icon('download')}</div><div class="card-body">${body}<p class="subtext" style="margin-top:12px">Las fotos de los DUI no van en el respaldo: quedan guardadas en este Chrome.</p></div></div>`;
}
// Aviso en Resumen cuando Chrome pide el permiso de nuevo
function autoBackupBanner(){return autoBackupState==='needs-permission'?`<div class="callout autobackup-banner"><div><strong>Respaldo automático en pausa</strong><p class="subtext">Chrome necesita tu permiso para seguir guardando en la carpeta «${esc(autoBackupDir?.name||'')}».</p></div><button class="btn btn-primary" data-action="autobackup-allow">Dar permiso</button></div>`:'';}
function autoBackupPaint(){
 const card=$('autobackup-card');if(card)card.outerHTML=autoBackupCard();
 if(typeof renderBackupBanner==='function')renderBackupBanner();
 const banner=document.querySelector('#view-resumen .autobackup-banner');
 if(autoBackupState!=='needs-permission')banner?.remove();
 else if(!banner)document.querySelector('#view-resumen .metrics')?.insertAdjacentHTML('beforebegin',autoBackupBanner());
}
// Con el respaldo automático activado ya no hace falta el aviso de descargar respaldo
backupStatus=(base=>function(){return autoBackupState==='on'?null:base();})(backupStatus);
// Cada cambio guardado programa el respaldo del día
commit=(base=>function(...args){const ok=base.apply(this,args);if(ok)autoBackupSchedule();return ok;})(commit);
renderSettings=(base=>function(){base();const cards=document.querySelectorAll('#view-ajustes .two-col>div>.card');(cards[0]||document.querySelector('#view-ajustes .two-col>div'))?.insertAdjacentHTML('afterend',autoBackupCard());})(renderSettings);

/* ===== 3. Cumpleaños ===== */
function birthdayNext(birth){
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(birth||'');if(!m)return null;
 const t=today(),y=Number(t.slice(0,4)),base=Date.parse(t+'T12:00:00Z');
 for(const year of [y,y+1]){
  let mo=Number(m[2]),d=Number(m[3]);
  if(mo===2&&d===29&&!(year%4===0&&(year%100!==0||year%400===0)))d=28;
  const at=Date.UTC(year,mo-1,d,12),days=Math.round((at-base)/864e5);
  if(days>=0)return {days,age:year-Number(m[1]),date:new Date(at).toISOString().slice(0,10)};
 }
 return null;
}
function upcomingBirthdays(within=7){
 return db.clients.filter(c=>!c.archived).map(c=>({c,next:birthdayNext(clientBirth(c))})).filter(x=>x.next&&x.next.days<=within&&x.next.age>0&&x.next.age<120).sort((a,b)=>a.next.days-b.next.days);
}
const localDay=iso=>new Date(iso).toLocaleDateString('en-CA',{timeZone:'America/El_Salvador'});
const birthdayGreeted=c=>(c.history||[]).some(h=>h.text==='Felicitación de cumpleaños enviada.'&&localDay(h.at)===today());
function birthdayWhen(n){if(n.days===0)return `Hoy cumple ${n.age} años`;if(n.days===1)return `Mañana cumple ${n.age}`;return new Intl.DateTimeFormat('es-SV',{weekday:'long',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(n.date+'T12:00:00Z'))+` · cumple ${n.age}`;}
function birthdayCard(){
 const list=upcomingBirthdays();if(!list.length)return '';
 const rows=list.map(({c,next})=>{const done=next.days===0&&birthdayGreeted(c);return `<div class="task bday-row${next.days===0?' is-today':''}"><span class="avatar">${esc(initials(c.name))}</span><div class="task-main"><span class="task-name">${esc(c.name)}</span><span class="task-detail">${esc(birthdayWhen(next))}${c.phone?'':' · sin teléfono'}</span></div>${done?'<span class="bday-done">Felicitado</span>':`<button class="btn btn-whatsapp btn-small" data-action="bday-wa" data-id="${esc(c.id)}">${WA_ICON}Felicitar</button>`}</div>`;}).join('');
 return `<div class="card bday-card"><div class="card-head"><h2>Cumpleaños</h2><span class="subtext">Próximos 7 días</span></div><div class="task-list">${rows}</div></div>`;
}
function birthdayText(c){const first=String(c.name||'').trim().split(/\s+/)[0]||'';const nice=first.charAt(0).toUpperCase()+first.slice(1).toLowerCase();return `¡Feliz cumpleaños, ${nice}! 🎂 Te saluda ${db.settings.advisor||''} de ${db.settings.agency||'TVS'}. Te deseo un excelente día junto a los tuyos. Cualquier cosa que necesités de tu moto, aquí estoy para ayudarte.`;}
renderHome=(base=>function(){
 base();
 const first=document.querySelector('#view-resumen .dashboard-grid>div:first-child');
 const html=birthdayCard();if(first&&html)(first.firstElementChild||first).insertAdjacentHTML(first.firstElementChild?'afterend':'afterbegin',html);
 const banner=autoBackupBanner();if(banner)document.querySelector('#view-resumen .metrics')?.insertAdjacentHTML('beforebegin',banner);
})(renderHome);

/* ===== 5. Documentos que entregó el cliente (por crédito) ===== */
const DOC_LISTS={
 credit:['DUI (frente y reverso)','Recibo de luz o agua','Comprobante de ingresos','Buró firmado','Solicitud firmada','Cotizador firmado'],
 flexi:['DUI (frente y reverso)','Recibo de luz o agua','Comprobante de ingresos','Adenda firmada']
};
const docsFormsOf=kind=>kind==='flexi'?db.flexiForms||[]:db.creditForms||[];
function docsCount(f,kind){const list=DOC_LISTS[kind],got=(f.docsChecked||[]).filter(d=>list.includes(d)).length;return {got,total:list.length};}
function docsPill(f,kind){const {got,total}=docsCount(f,kind),ok=got===total;return `<button type="button" class="docs-pill ${ok?'is-ok':'is-missing'}" data-action="docs-check" data-kind="${kind}" data-id="${esc(f.id)}" title="Documentos que entregó el cliente">${ok?icon('check'):''}Documentos ${got}/${total}</button>`;}
// La pastilla de documentos va debajo del nombre y el DUI (la pone la fila de cada lista).
function openDocsCheck(kind,id){
 const f=docsFormsOf(kind).find(x=>x.id===id);if(!f)return;
 const have=new Set(f.docsChecked||[]);
 openModal('Documentos · '+(f.name||f.dui||'cliente'),`<p class="subtext" style="margin-top:0">Marcá lo que ya te entregó. ${kind==='flexi'?'Crédito Flexi Cuotas.':'Crédito Crediopciones.'}</p><div class="docs-list">${DOC_LISTS[kind].map((d,i)=>`<label class="check docs-item"><input type="checkbox" name="doc" value="${esc(d)}"${have.has(d)?' checked':''}><span>${esc(d)}</span></label>`).join('')}</div>`,
  `<button class="btn" data-close>Cancelar</button><button class="btn btn-primary" data-action="docs-save" data-kind="${kind}" data-id="${esc(id)}">Guardar</button>`,460);
}
function saveDocsCheck(kind,id){
 const checked=[...document.querySelectorAll('#modal input[name="doc"]:checked')].map(i=>i.value);
 const next=clone(db),list=kind==='flexi'?next.flexiForms:next.creditForms,f=(list||[]).find(x=>x.id===id);if(!f)return;
 f.docsChecked=checked;f.updatedAt=new Date().toISOString();
 const c=next.clients.find(x=>x.id===f.clientId),total=DOC_LISTS[kind].length;
 if(c)eventFor(c,`Documentos del crédito: ${checked.length} de ${total}${checked.length===total?' (completos)':''}.`);
 if(commit(next,checked.length===total?'Documentos completos.':`Faltan ${total-checked.length} ${total-checked.length===1?'documento':'documentos'}.`))$('modal').close();
}

/* ===== 7. Expediente del cliente en un solo PDF ===== */
function dossierRecords(c){
 const dk=duiKey(c.dui),same=f=>f.clientId===c.id||(dk&&duiKey(f.dui)===dk);
 const credits=(db.creditForms||[]).filter(same),flexis=(db.flexiForms||[]).filter(same);
 const ids=new Set(credits.map(f=>f.id));
 const deliveries=(db.deliveryForms||[]).filter(f=>same(f)||(f.creditId&&ids.has(f.creditId)));
 return {credits,flexis,deliveries};
}
async function clientDossier(id){
 const c=client(id);if(!c)return;
 const J=globalThis.jspdf?.jsPDF;if(!J){toast('No se pudo cargar el generador de PDF.',true);return;}
 toast('Armando el expediente…');
 const {credits,flexis,deliveries}=dossierRecords(c),done=[],skipped=[];
 const doc=new J({unit:'pt',format:'letter',orientation:'portrait',compress:true});creditFonts(doc);
 const pageOf=()=>doc.getNumberOfPages()+1;
 // Fotos del DUI
 const dk=duiKey(c.dui)||duiKey(credits[0]?.dui)||duiKey(flexis[0]?.dui)||duiKey(deliveries[0]?.dui);
 const photos=dk?await duiLoad(dk):null;
 if(photos?.front||photos?.back){const p=pageOf();try{await duiPDF(photos.front,photos.back,c.name,doc);done.push(['DUI (frente y reverso)',p]);}catch{skipped.push('Fotos del DUI');}}
 for(const f of credits)for(const k of ['buro','cotizador','solicitud']){
  const label=({buro:'Buró',cotizador:'Cotizador',solicitud:'Solicitud de crédito'})[k];
  if(creditMissing(k,f).length){skipped.push(label+' (faltan datos)');continue;}
  const p=pageOf();try{creditOriginalPDF(k,f,doc);done.push([label,p]);}catch{skipped.push(label);}
 }
 for(const f of flexis){
  if(f.name&&f.dui){const p=pageOf();try{flexiAdendaPDF(f,doc);done.push(['Adenda Flexi Cuotas',p]);}catch{skipped.push('Adenda Flexi Cuotas');}}
  try{
   const blob=await flexiPNG(f),bmp=await createImageBitmap(blob),s=Math.min(540/bmp.width,720/bmp.height),w=bmp.width*s,h=bmp.height*s;bmp.close?.();
   const p=pageOf();doc.addPage('letter','portrait');doc.addImage(new Uint8Array(await blob.arrayBuffer()),'PNG',(612-w)/2,36,w,h,undefined,'FAST');done.push(['Precalificador Flexi Cuotas',p]);
  }catch{skipped.push('Precalificador Flexi Cuotas');}
 }
 for(const f of deliveries)for(const k of deliveryKindsFor(f)){
  const label=DELIVERY_KINDS[k].label;
  if(deliveryMissing(k,f).length){skipped.push(label+' (faltan datos)');continue;}
  const p=pageOf();try{deliveryPDF(k,f,doc);done.push([label,p]);}catch{skipped.push(label);}
 }
 if(!done.length){toast('Todavía no hay documentos de este cliente para el expediente.',true);return;}
 // Portada con el índice
 doc.setPage(1);doc.setTextColor(22,36,59);doc.setFont('helvetica','bold');doc.setFontSize(22);doc.text('Expediente del cliente',56,80);
 doc.setFontSize(15);doc.text(String(c.name||''),56,110);
 doc.setFont('helvetica','normal');doc.setFontSize(11);doc.setTextColor(90,100,115);
 const info=[c.dui?'DUI '+c.dui:'',c.phone?'Tel. '+c.phone:'',stock(c.stockId)?.label||'',c.stage].filter(Boolean).join('  ·  ');
 doc.text(info,56,130);doc.text(`${db.settings.advisor||''} · ${db.settings.agency||''} · ${fmtDate(today())}`,56,148);
 doc.setDrawColor(221,227,236);doc.line(56,166,556,166);
 doc.setTextColor(22,36,59);doc.setFont('helvetica','bold');doc.setFontSize(12);doc.text('Contenido',56,192);
 doc.setFont('helvetica','normal');doc.setFontSize(11);let y=214;
 for(const [label,p] of done){doc.text(label,56,y);doc.text('página '+p,556,y,{align:'right'});y+=19;}
 if(skipped.length){y+=14;doc.setTextColor(150,105,30);doc.setFont('helvetica','bold');doc.text('No incluidos',56,y);doc.setFont('helvetica','normal');y+=19;for(const s of [...new Set(skipped)]){doc.text('• '+s,56,y);y+=17;}}
 const title='Expediente - '+String(c.name).replace(/\s+/g,' ').trim();
 doc.setProperties({title});doc.viewerPreferences({DisplayDocTitle:true});
 openPdfViewer('Expediente · '+c.name,doc.output('blob'),title.replace(/[\\/:*?"<>|]+/g,' ').slice(0,90)+' - '+today()+'.pdf');
}
viewClient=(base=>function(id){base(id);const row=document.querySelector('#modal .row-actions');if(row&&client(id))row.insertAdjacentHTML('beforeend',`<button class="btn" data-action="client-dossier" data-id="${esc(id)}">${icon('document')}Expediente PDF</button>`);})(viewClient);

document.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-action]');if(!b)return;const a=b.dataset.action,id=b.dataset.id||'';
 if(a==='autobackup-choose')autoBackupChoose();
 else if(a==='autobackup-allow')autoBackupAllow();
 else if(a==='autobackup-now')autoBackupWrite().then(ok=>ok&&toast('Respaldo guardado en «'+(autoBackupDir?.name||'')+'».'));
 else if(a==='autobackup-stop')autoBackupStop();
 else if(a==='bday-wa'){const c=client(id);if(!c)return;openWhatsApp(c,birthdayText(c));if(c.phone){const next=clone(db),nc=next.clients.find(x=>x.id===id);eventFor(nc,'Felicitación de cumpleaños enviada.');commit(next,'Felicitación registrada.');}}
 else if(a==='docs-check')openDocsCheck(b.dataset.kind,id);
 else if(a==='docs-save')saveDocsCheck(b.dataset.kind,id);
 else if(a==='client-dossier')clientDossier(id);
});
setTimeout(autoBackupInit,0);

/* ===== Avances del crédito (Crediopciones y Monge) ===== */
// Botón al lado del estado: abre una ventana para anotar cómo va el proceso. Al pasar el mouse se ve el último avance.
PATHS.progress='M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h5';
const progressFormsOf=kind=>kind==='flexi'?db.flexiForms||[]:db.creditForms||[];
const progressAgo=at=>{const d=Math.max(0,Math.round((Date.parse(today()+'T12:00:00Z')-Date.parse(localDay(at)+'T12:00:00Z'))/864e5));return d===0?'hoy':d===1?'ayer':`hace ${d} días`;};
function progressButton(f,kind){
 const last=(f.progress||[])[0],c=creditClientOf(f),closed=c&&['Vendido','No continuó'].includes(c.stage);
 const idle=!closed&&(creditIdleDays(f,c)??0)>=1;
 const tip=(last?`${last.text}\n— ${progressAgo(last.at)}`:'Sin avances anotados. Tocá para escribir cómo va el proceso.')+(f.nextStep?`\n\nPróximo paso: ${fmtDate(f.nextStep.date)} · ${f.nextStep.text}`:'');
 return `<button type="button" class="progress-btn${last?' has-note':''}${idle?' is-due':''}" data-action="progress-open" data-kind="${kind}" data-id="${esc(f.id)}" data-tip="${esc(tip)}" aria-label="Avances del proceso de ${esc(f.name||'cliente')}">${icon('progress')}${idle?'<span class="progress-dot" aria-hidden="true"></span>':''}</button>`;
}
creditStatusCell=(base=>function(f,kind){
 const html=base(f,kind),k=kind==='flexi'?'flexi':'credit';
 if(!html.startsWith('<td class="credit-status">'))return html;
 const st=f.nextStep&&!creditClosed(f)?nextStepWhen(f.nextStep.date):null;
 const line=st?`<small class="credit-next is-${st.tone}">${icon('clock')}${esc(st.label)} · ${esc(f.nextStep.text)}</small>`:'';
 return html.replace('<td class="credit-status">',`<td class="credit-status"><div class="progress-line">${progressButton(f,k)}`).replace('</select>','</select></div>').replace(/<\/td>$/,line+'</td>');
})(creditStatusCell);
function openProgress(kind,id){
 const f=progressFormsOf(kind).find(x=>x.id===id);if(!f)return;
 const c=creditClientOf(f),n=creditIdleDays(f,c),list=f.progress||[];
 const idle=n>=1?`<p class="notice progress-warn">Lleva <strong>${n===1?'1 día':n+' días'}</strong> sin actualizar. Anotá cómo va, aunque sea un avance pequeño.</p>`:'';
 const hist=list.length?`<h3 class="progress-h">Avances anteriores</h3><ol class="progress-list">${list.map(p=>`<li><span class="progress-when">${esc(fmtDate(localDay(p.at)))} · ${esc(progressAgo(p.at))}</span><span>${esc(p.text)}</span></li>`).join('')}</ol>`:'<p class="subtext">Todavía no hay avances anotados.</p>';
 openModal('Avance del proceso · '+(f.name||f.dui||'cliente'),`${idle}<p class="subtext" style="margin-top:0">${kind==='flexi'?'Crédito Flexi Cuotas (Monge)':'Crédito Crediopciones'}${c?' · estado: <strong>'+esc(c.stage)+'</strong>':''}</p>
 <div class="field full"><label for="progress-text">¿Cómo va el proceso?</label><textarea id="progress-text" rows="3" maxlength="500" placeholder="Ej.: La financiera pidió constancia de sueldo; el cliente la trae mañana."></textarea><small>Se guarda con la fecha de hoy y cuenta como actualizado.</small></div>
 <div class="form-grid progress-next"><div class="field"><label for="progress-next-date">Próximo paso · fecha</label><input type="date" id="progress-next-date" value="${esc(f.nextStep?.date||'')}" min="${today()}"></div><div class="field"><label for="progress-next-text">¿Qué hay que hacer ese día?</label><input id="progress-next-text" maxlength="200" value="${esc(f.nextStep?.text||'')}" placeholder="Ej.: Llamar para ver si ya tiene la constancia"></div></div>
 <p class="subtext progress-next-note">Ese día te aparece en el Resumen. Dejá la fecha vacía si no hay próximo paso.</p>${hist}`,
 `<button class="btn" data-close>Cancelar</button><button class="btn btn-primary" data-action="progress-save" data-kind="${kind}" data-id="${esc(id)}">Guardar</button>`,560);
 setTimeout(()=>$('progress-text')?.focus(),30);
}
function saveProgress(kind,id){
 const text=String($('progress-text')?.value||'').replace(/\s+/g,' ').trim();
 const date=String($('progress-next-date')?.value||''),what=String($('progress-next-text')?.value||'').replace(/\s+/g,' ').trim();
 const next=clone(db),list=kind==='flexi'?next.flexiForms:next.creditForms,f=(list||[]).find(x=>x.id===id);if(!f)return;
 const step=date?{date,text:(what||'Dar seguimiento').slice(0,200)}:null,stepChanged=JSON.stringify(step)!==JSON.stringify(f.nextStep||null);
 if(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date)){toast('Revisá la fecha del próximo paso.',true);return;}
 if(!text&&!stepChanged){toast('Escribí cómo va el proceso o poné un próximo paso.',true);$('progress-text')?.focus();return;}
 const now=new Date().toISOString();
 if(text)f.progress=[{at:now,text:text.slice(0,500)},...(f.progress||[])].slice(0,60);
 if(step)f.nextStep=step;else delete f.nextStep;
 f.updatedAt=now;
 const c=next.clients.find(x=>x.id===f.clientId);
 if(c&&text)eventFor(c,'Avance del crédito: '+text.slice(0,300));
 if(c&&step&&stepChanged)eventFor(c,`Próximo paso del crédito (${fmtDate(step.date)}): ${step.text}`);
 if(commit(next,text?'Avance guardado.':'Próximo paso guardado.'))$('modal').close();
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-action="progress-open"],[data-action="progress-save"]');if(!b)return;
 progressTipHide();
 if(b.dataset.action==='progress-open')openProgress(b.dataset.kind,b.dataset.id);else saveProgress(b.dataset.kind,b.dataset.id);});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&e.target.id==='progress-text'){e.preventDefault();document.querySelector('#modal [data-action="progress-save"]')?.click();}});
// Tooltip propio (las tablas recortan los tooltips hechos solo con CSS).
let progressTip=null;
function progressTipHide(){if(progressTip)progressTip.hidden=true;}
function progressTipShow(btn){
 if(!progressTip){progressTip=document.createElement('div');progressTip.className='progress-tip';progressTip.setAttribute('role','tooltip');progressTip.id='progress-tip';document.body.append(progressTip);}
 progressTip.textContent=btn.dataset.tip;progressTip.hidden=false;btn.setAttribute('aria-describedby','progress-tip');
 const r=btn.getBoundingClientRect(),w=progressTip.offsetWidth,h=progressTip.offsetHeight;
 let x=Math.min(Math.max(8,r.left+r.width/2-w/2),innerWidth-w-8),y=r.top-h-8;if(y<8)y=r.bottom+8;
 progressTip.style.left=x+'px';progressTip.style.top=y+'px';
}
for(const [ev,fn] of [['mouseover',t=>progressTipShow(t)],['focusin',t=>progressTipShow(t)]])document.addEventListener(ev,e=>{const b=e.target.closest?.('.progress-btn');if(b)fn(b);});
for(const ev of ['mouseout','focusout'])document.addEventListener(ev,e=>{if(e.target.closest?.('.progress-btn'))progressTipHide();});
window.addEventListener('scroll',progressTipHide,true);

/* ===== Mejoras de Créditos: próximo paso, filtros, pedir documentos, plan B y entrega ===== */
const creditClosed=f=>{const c=creditClientOf(f);return !!c&&['Vendido','No continuó'].includes(c.stage);};
function nextStepWhen(date){
 const d=Math.round((Date.parse(date+'T12:00:00Z')-Date.parse(today()+'T12:00:00Z'))/864e5);
 if(d<0)return {days:d,tone:'late',label:d===-1?'Era ayer':`Venció hace ${-d} días`};
 if(d===0)return {days:d,tone:'today',label:'Hoy'};
 if(d===1)return {days:d,tone:'soon',label:'Mañana'};
 return {days:d,tone:'later',label:fmtDate(date)};
}
// 1) Tarjeta en el Resumen con los próximos pasos (vencidos, hoy y los próximos 3 días)
function nextStepsCard(){
 const all=[...(db.creditForms||[]).map(f=>({f,kind:'credit'})),...(db.flexiForms||[]).map(f=>({f,kind:'flexi'}))]
  .filter(({f})=>f.nextStep?.date&&!creditClosed(f)).map(x=>({...x,w:nextStepWhen(x.f.nextStep.date)})).filter(x=>x.w.days<=3).sort((a,b)=>a.w.days-b.w.days);
 if(!all.length)return '';
 const rows=all.map(({f,kind,w})=>`<div class="task next-row is-${w.tone}"><span class="next-when">${esc(w.label)}</span><div class="task-main"><span class="task-name">${esc(f.name||f.dui||'Cliente')}</span><span class="task-detail">${esc(f.nextStep.text)} · ${kind==='flexi'?'Monge':'Crediopciones'}</span></div><div class="next-actions"><button class="btn btn-small" data-action="progress-open" data-kind="${kind}" data-id="${esc(f.id)}">Anotar</button><button class="btn btn-small btn-primary" data-action="next-done" data-kind="${kind}" data-id="${esc(f.id)}">Hecho</button></div></div>`).join('');
 const late=all.filter(x=>x.w.days<0).length;
 return `<div class="card next-card"><div class="card-head"><h2>Seguimiento de créditos</h2><span class="subtext">${late?`${late} ${late===1?'vencido':'vencidos'} · `:''}${all.length} ${all.length===1?'pendiente':'pendientes'}</span></div><div class="task-list">${rows}</div></div>`;
}
function nextStepDone(kind,id){
 const next=clone(db),list=kind==='flexi'?next.flexiForms:next.creditForms,f=(list||[]).find(x=>x.id===id);if(!f?.nextStep)return;
 const now=new Date().toISOString(),txt='Hecho: '+f.nextStep.text;
 f.progress=[{at:now,text:txt},...(f.progress||[])].slice(0,60);delete f.nextStep;f.updatedAt=now;
 const c=next.clients.find(x=>x.id===f.clientId);if(c)eventFor(c,'Crédito · '+txt);
 commit(next,'Listo. ¿Hay otro paso? Anotalo con el botón de avances.');
}
renderHome=(base=>function(){
 base();
 const html=nextStepsCard();if(!html)return;
 const first=document.querySelector('#view-resumen .dashboard-grid>div:first-child');if(!first)return;
 first.insertAdjacentHTML('afterbegin',html);
})(renderHome);

// 2) Filtros rápidos y buscador para las listas de Crediopciones y Monge
const CREDIT_FILTERS=[['all','Todos'],['idle','Sin actualizar'],['docs','Faltan documentos'],['approved','Aprobados sin vender'],['next','Con próximo paso'],['closed','Cerrados']];
let creditFilter='all',creditSearch='';
const creditNorm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function creditRowMatches(f,kind){
 const c=creditClientOf(f),closed=creditClosed(f);
 if(creditSearch){const q=creditNorm(creditSearch),qd=creditSearch.replace(/\D/g,'');
  const hay=creditNorm([f.name,f.model,f.phone].join(' ')).includes(q)||(qd.length>=3&&(String(f.dui||'').replace(/\D/g,'').includes(qd)||String(f.phone||'').replace(/\D/g,'').includes(qd)));
  if(!hay)return false;}
 if(creditFilter==='idle')return !closed&&(creditIdleDays(f,c)??0)>=1;
 if(creditFilter==='docs'){const {got,total}=docsCount(f,kind);return !closed&&got<total;}
 if(creditFilter==='approved')return c?.stage==='Aprobado'||c?.stage==='Preaprobado';
 if(creditFilter==='next')return !!f.nextStep&&!closed;
 if(creditFilter==='closed')return closed;
 return true;
}
function creditFilterCounts(){
 const all=[...(db.creditForms||[]).filter(creditInMonth).map(f=>[f,'credit']),...(db.flexiForms||[]).filter(f=>typeof creditInMonth!=='function'||creditInMonth(f)).map(f=>[f,'flexi'])];
 const keep=[creditFilter,creditSearch],out={};
 creditSearch='';for(const [k] of CREDIT_FILTERS){creditFilter=k;out[k]=all.filter(([f,kind])=>creditRowMatches(f,kind)).length;}
 [creditFilter,creditSearch]=keep;return out;
}
let creditFiltersOpen=false;
function creditFilterBar(){
 const n=creditFilterCounts();
 return `<div class="credit-filter-bar${creditFiltersOpen?'':' is-collapsed'}" id="credit-filter-chips" role="group" aria-label="Filtrar créditos"${creditFiltersOpen?'':' inert'}><div class="credit-chips">${CREDIT_FILTERS.map(([k,l])=>`<button type="button" class="credit-chip${creditFilter===k?' is-on':''}" data-action="credit-filter" data-filter="${k}" aria-pressed="${creditFilter===k}">${esc(l)}<span>${n[k]}</span></button>`).join('')}</div></div>`;
}
// Flechita para mostrar u ocultar los filtros, y el buscador, en la fila del mes
function creditToolsHTML(){
 const on=CREDIT_FILTERS.find(([k])=>k===creditFilter&&k!=='all');
 return `<span class="credit-tools"><button type="button" class="btn btn-small credit-filter-toggle" data-action="credit-filters-toggle" aria-expanded="${creditFiltersOpen}" aria-controls="credit-filter-chips">Filtros${on?`<em>${esc(on[1])}</em>`:''}<svg class="credit-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><label class="credit-search">${icon('search')}<input type="search" id="credit-search" placeholder="Buscar por nombre, DUI o teléfono" value="${esc(creditSearch)}" aria-label="Buscar crédito"></label></span>`;
}
function creditToolsSync(){
 const b=document.querySelector('.credit-filter-toggle'),bar=$('credit-filter-chips');if(!b||!bar)return;
 b.setAttribute('aria-expanded',creditFiltersOpen);bar.classList.toggle('is-collapsed',!creditFiltersOpen);bar.inert=!creditFiltersOpen;
 const on=CREDIT_FILTERS.find(([k])=>k===creditFilter&&k!=='all');b.querySelector('em')?.remove();if(on)b.querySelector('svg').insertAdjacentHTML('beforebegin',`<em>${esc(on[1])}</em>`);
}
function applyCreditFilter(){
 for(const [sel,kind,forms] of [['.credit-panel:not(.flexi-panel):not(.delivery-panel)','credit',db.creditForms||[]],['.flexi-panel','flexi',db.flexiForms||[]]]){
  const panel=document.querySelector('#view-financieras '+sel);if(!panel)continue;
  const tbody=panel.querySelector('tbody');if(!tbody)continue;let shown=0,total=0;
  for(const tr of tbody.querySelectorAll('tr:not(.credit-filter-empty)')){
   const id=tr.querySelector('.docs-pill')?.dataset.id,f=forms.find(x=>x.id===id);if(!f)continue;total++;
   const ok=creditRowMatches(f,kind);tr.hidden=!ok;if(ok)shown++;
  }
  tbody.querySelector('.credit-filter-empty')?.remove();
  if(total&&!shown)tbody.insertAdjacentHTML('beforeend',`<tr class="credit-filter-empty"><td colspan="9"><span class="subtext">Ningún crédito ${kind==='flexi'?'de Monge':'de Crediopciones'} con este filtro.</span></td></tr>`);
 }
}
renderRequests=(base=>function(){
 base();
 const bar=document.querySelector('#view-financieras .credit-month-bar');
 if(bar){bar.insertAdjacentHTML('beforeend',creditToolsHTML());bar.insertAdjacentHTML('afterend',creditFilterBar());}
 applyCreditFilter();
})(renderRequests);
document.addEventListener('click',e=>{if(e.target.closest('[data-action="credit-filters-toggle"]')){creditFiltersOpen=!creditFiltersOpen;creditToolsSync();}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-action="credit-filter"],[data-action="next-done"]');if(!b)return;
 if(b.dataset.action==='next-done')return nextStepDone(b.dataset.kind,b.dataset.id);
 creditFilter=b.dataset.filter;document.querySelectorAll('.credit-chip').forEach(x=>{const on=x.dataset.filter===creditFilter;x.classList.toggle('is-on',on);x.setAttribute('aria-pressed',on);});creditToolsSync();applyCreditFilter();});
document.addEventListener('input',e=>{if(e.target.id==='credit-search'){creditSearch=e.target.value.trim();applyCreditFilter();}});

// 3) Pedir por WhatsApp los documentos que faltan
function docsMissing(f,kind){const have=new Set(f.docsChecked||[]);return DOC_LISTS[kind].filter(d=>!have.has(d));}
function docsWhatsAppText(f,kind,missing){
 const first=String(f.name||'').trim().split(/\s+/)[0]||'';const nice=first.charAt(0).toUpperCase()+first.slice(1).toLowerCase();
 return `Hola ${nice}, te saluda ${db.settings.advisor||''} de ${db.settings.agency||'TVS'}. Para seguir con tu crédito ${kind==='flexi'?'con Monge':'con Crediopciones'} me falta:\n${missing.map(d=>'• '+d).join('\n')}\nMe los podés mandar por aquí en foto. ¡Gracias!`;
}
function docsAskWhatsApp(kind,id){
 const f=docsFormsOf(kind).find(x=>x.id===id);if(!f)return;
 // Lo que está marcado en la ventana (aunque no se haya guardado todavía)
 const boxes=[...document.querySelectorAll('#modal input[name="doc"]')];
 const missing=boxes.length?boxes.filter(b=>!b.checked).map(b=>b.value):docsMissing(f,kind);
 if(!missing.length){toast('No falta ningún documento.');return;}
 const c=creditClientOf(f)||{name:f.name,phone:f.phone};
 openWhatsApp({...c,phone:c.phone||f.phone},docsWhatsAppText(f,kind,missing));
 const cl=f.clientId&&db.clients.find(x=>x.id===f.clientId);
 if(cl){const next=clone(db),nc=next.clients.find(x=>x.id===cl.id);eventFor(nc,`Se pidieron por WhatsApp ${missing.length} ${missing.length===1?'documento':'documentos'}: ${missing.join(', ')}.`);commit(next,'Pedido de documentos registrado.');}
}
openDocsCheck=(base=>function(kind,id){
 base(kind,id);
 const foot=document.querySelector('#modal .modal-actions')||document.querySelector('#modal [data-action="docs-save"]')?.parentElement;
 if(foot)foot.insertAdjacentHTML('afterbegin',`<button class="btn btn-whatsapp docs-ask" data-action="docs-ask" data-kind="${kind}" data-id="${esc(id)}">Pedir lo que falta por WhatsApp</button>`);
})(openDocsCheck);
document.addEventListener('click',e=>{const b=e.target.closest('[data-action="docs-ask"]');if(b)docsAskWhatsApp(b.dataset.kind,b.dataset.id);});

// 6) Plan B: si Crediopciones no continuó, ofrecer pasarlo a Monge.  7) Si se vendió, ofrecer crear la entrega.
function creditToFlexi(c){
 const nm=creditNorm,list=db.flexiForms||[];
 const same=list.find(x=>c.dui&&x.dui===c.dui)||list.find(x=>nm(x.name)&&nm(x.name)===nm(c.name));
 openFlexiForm(same?.id||'');
 const form=$('flexi-form');if(!form)throw Error('No se pudo abrir el crédito de Monge.');
 const data=flexiFromCredit(c);let n=0;
 for(const [k,v] of Object.entries(data)){if(k==='refs'||k==='creditId'||v===null||v===undefined||v==='')continue;const el=form.elements[k];if(el&&!String(el.value).trim()){el.value=v;n++;}}
 if(form.elements.creditId&&!form.elements.creditId.value&&[...form.elements.creditId.options].some(o=>o.value===c.id))form.elements.creditId.value=c.id;
 data.refs.forEach((r,i)=>{for(const k of ['name','rel','phone']){const el=form.elements[`ref-${i}-${k}`];if(el&&r[k]&&!el.value){el.value=r[k];n++;}}});
 form.dispatchEvent(new Event('input',{bubbles:true}));
 return {n,same:!!same,name:same?.name||c.name};
}
function deliveryFor(f){return (db.deliveryForms||[]).find(d=>(d.creditId&&d.creditId===f.id)||(f.dui&&d.dui===f.dui));}
function openDeliveryFromFlexi(f){
 openDeliveryForm('');
 const form=$('delivery-form');if(!form)throw Error('No se pudo abrir la entrega.');
 const c=flexiCalc(f),set=(k,v)=>{const el=form.elements[k];if(el&&v!==null&&v!==undefined&&v!==''&&!String(el.value).trim())el.value=v;};
 const sale=form.querySelector('input[name="saleType"][value="credito"]');if(sale){sale.checked=true;sale.dispatchEvent(new Event('change',{bubbles:true}));}
 const sel=form.elements.creditId;
 if(sel&&f.clientId){if(![...sel.options].some(o=>o.value==='client:'+f.clientId))sel.insertAdjacentHTML('beforeend',`<option value="client:${esc(f.clientId)}">${esc(f.name)} · Monge</option>`);sel.value='client:'+f.clientId;}
 set('name',f.name);set('dui',f.dui);set('model',f.model);set('year',f.year);set('price',c.price);
 set('prima',c.down!==null?'$'+creditMoney(c.down):'');set('plan','FLEXI CUOTAS · MONGE');set('months',f.months);set('balance',c.finance!==null?'$'+creditMoney(c.finance):'');set('occupation',String(f.cargo||'').toUpperCase());
 form.dispatchEvent(new Event('input',{bubbles:true}));
}
function stageOffer(kind,f,stage){
 if(stage==='No continuó'&&kind==='credit'){
  openModal('¿Intentarlo con Monge?',`<p>Crediopciones no continuó con <strong>${esc(f.name)}</strong>.</p><p>¿Querés pasarlo a <strong>Flexi Cuotas (Monge)</strong>? Se copian nombre, DUI, celular, moto, precio, prima, dirección, trabajo y referencias.</p>`,
   `<button class="btn" data-close>No, gracias</button><button class="btn btn-primary" data-action="offer-flexi" data-id="${esc(f.id)}">Pasar a Monge</button>`,460);
 }else if(stage==='Vendido'&&!deliveryFor(f)){
  openModal('¡Venta cerrada! 🎉',`<p><strong>${esc(f.name)}</strong> quedó como Vendido.</p><p>¿Querés crear ahora la <strong>Entrega de la moto</strong>? Se llenan el nombre, el DUI, la moto${kind==='credit'?', el plan, la prima y la cuota':', la prima y el plazo'}. Solo te falta color, motor, chasis y póliza.</p>`,
   `<button class="btn" data-close>Después</button><button class="btn btn-primary" data-action="offer-delivery" data-kind="${kind}" data-id="${esc(f.id)}">Crear entrega</button>`,460);
 }
}
document.addEventListener('change',e=>{
 const el=e.target;if(!el?.matches?.('select.inline-select[data-lead-field=stage]'))return;
 const tr=el.closest('tr'),pill=tr?.querySelector('.docs-pill');if(!pill||!el.closest('.credit-panel'))return;
 const kind=pill.dataset.kind,f=docsFormsOf(kind).find(x=>x.id===pill.dataset.id),stage=el.value;if(!f)return;
 setTimeout(()=>{const c=creditClientOf(f);if(c?.stage===stage)stageOffer(kind,f,stage);},60);
});
document.addEventListener('click',e=>{const b=e.target.closest('[data-action="offer-flexi"],[data-action="offer-delivery"],[data-action="credit-to-flexi"]');if(!b)return;
 if($('modal').open)$('modal').close();
 if(b.dataset.action==='offer-delivery'){
  const kind=b.dataset.kind,f=docsFormsOf(kind).find(x=>x.id===b.dataset.id);if(!f)return;
  try{if(kind==='credit')openDeliveryForm('',f.id);else openDeliveryFromFlexi(f);toast('Entrega lista: completá color, motor, chasis y póliza.');}catch(err){toast(err.message,true);}
  return;
 }
 const f=(db.creditForms||[]).find(x=>x.id===b.dataset.id);if(!f)return;
 const t=promiseToast('Copiando a Monge',`${f.name||'Cliente'} · de Crediopciones a Flexi Cuotas`);
 setTimeout(()=>{try{const r=creditToFlexi(f);
  t.done('Datos copiados correctamente',r.same?`Ya había un crédito de Monge de ${r.name}. Se llenaron ${r.n} ${r.n===1?'campo vacío':'campos vacíos'}; lo demás no se cambió.`:`${r.n} ${r.n===1?'campo':'campos'} de ${r.name}. Completá lo que pide Monge y guardá.`);
 }catch(err){t.fail('No se pudo copiar',err.message||'Probá otra vez.');}},650);
});

/* ===== Avisos con carga en todo el panel ===== */
// withProgress envuelve una acción: muestra «cargando» y, al terminar, el mensaje que la acción ya daba
// (sus toasts se recogen mientras trabaja) o el de info.result(). Sin cambiar lo que la acción devuelve.
let progressOp=null;
toast=(base=>function(text,error=false){if(progressOp&&!String(text).trim().endsWith('…')){progressOp.last={text:String(text),error:!!error};return;}if(progressOp&&String(text).trim().endsWith('…'))return;return base(text,error);})(toast);
function withProgress(fn,info){
 return function(...a){
  const i=typeof info==='function'?info(...a):info;
  if(!i||progressOp)return fn.apply(this,a);
  const t=promiseToast(i.title,i.text||''),op={last:null},started=Date.now();progressOp=op;
  let ended=false;
  const finish=(v,err)=>{if(ended)return;ended=true;if(progressOp===op)progressOp=null;
   setTimeout(()=>{
    const r=i.result?.(v)||op.last;
    if(err)t.fail(i.fail||'No se pudo completar',err.message||String(err));
    else if(r?.error&&!(i.warnOk&&i.warnOk.test(r.text)))t.fail(i.fail||'No se pudo completar',r.text);
    else if(v===false&&!r)t.close();
    else t.done(i.done||'Listo',r?.text||i.doneText||'');
   },Math.max(0,700-(Date.now()-started)));};
  let v;try{v=fn.apply(this,a);}catch(err){finish(undefined,err);throw err;}
  if(v&&typeof v.then==='function')return v.then(x=>{finish(x);return x;},err=>{finish(undefined,err);throw err;});
  finish(v);return v;
 };
}
window.tvsProgress=(fn,info)=>withProgress(fn,info);
const ptName=f=>f?.name||f?.dui||'Cliente';
const ptBox=id=>()=>{const b=$(id);return b&&!b.hidden&&b.textContent.trim()?{text:b.textContent.trim(),error:b.classList.contains('bad')}:null;};

// 1) Expediente PDF
clientDossier=withProgress(clientDossier,id=>({title:'Armando el expediente',text:(client(id)?.name||'Cliente')+' · DUI, créditos y entrega en un PDF',done:'Expediente listo',doneText:'Se abrió el PDF: revisalo, imprimilo o descargalo.',fail:'No se pudo armar el expediente'}));
// 2) Leer DUI (foto, captura o PDF escaneado)
duiHandleImage=withProgress(duiHandleImage,()=>({title:'Leyendo el DUI',text:'Buscando número, nombre y fechas en la foto…',done:'DUI leído',fail:'No se pudo leer el DUI',result:ptBox('dui-status')}));
duiHandlePdf=withProgress(duiHandlePdf,()=>({title:'Leyendo el PDF del DUI',text:'Sacando las fotos del escaneo…',done:'DUI leído',fail:'No se pudo leer el DUI',result:ptBox('dui-status')}));
// 3) Captura de SAP en Entrega de la moto
handleSAPInput=withProgress(handleSAPInput,dt=>{const has=[...(dt?.files||[])].some(f=>f.type?.startsWith('image/'))||[...(dt?.items||[])].some(i=>i.kind==='file')||!!dt?.getData?.('text/plain');
 return has?{title:'Leyendo la captura de SAP',text:'Motor, chasis, póliza y fechas…',done:'Captura leída',fail:'No se pudo leer la captura',result:ptBox('delivery-sap-status')}:null;});
// 4) Respaldo: descargar y restaurar
exportJSON=withProgress(exportJSON,()=>({title:'Preparando el respaldo',text:`${db.clients.length} clientes · ${(db.creditForms||[]).length+(db.flexiForms||[]).length} créditos`,done:'Respaldo descargado',fail:'No se pudo descargar el respaldo'}));
importPrompt=(base=>function(incoming,source){
 base(incoming,source);const btn=$('confirm-restore');if(!btn||!btn.onclick)return;
 const run=btn.onclick;btn.onclick=withProgress(()=>{run();return !$('modal').open;},()=>({title:'Restaurando respaldo',text:`${incoming.clients.length} clientes · ${incoming.sales.length} ventas`,done:'Respaldo restaurado',fail:'No se pudo restaurar',result:v=>v===false?null:{text:`${incoming.clients.length} clientes, ${incoming.quotes.length} cotizaciones y ${incoming.sales.length} ventas recuperados.`}}));
})(importPrompt);
autoBackupChoose=withProgress(autoBackupChoose,()=>({title:'Activando respaldo automático',text:'Elegí la carpeta donde se guardan los respaldos',done:'Respaldo automático activado',fail:'No se activó el respaldo automático',result:()=>autoBackupState==='on'?{text:'Se guarda solo en la carpeta que elegiste cada vez que hay cambios.'}:{text:'No se eligió ninguna carpeta.',error:true}}));
// 5) Documentos del crédito
const CREDIT_DOC_TITLES={buro:'Buró',cotizador:'Cotizador',solicitud:'Solicitud de crédito',todo:'Documentos de crédito'};
creditPrint=withProgress(creditPrint,(kind,f)=>({title:'Preparando '+(CREDIT_DOC_TITLES[kind]||'el documento'),text:ptName(f)+' · formato original de Crediopciones',done:(CREDIT_DOC_TITLES[kind]||'Documento')+' listo',doneText:'Se abrió para imprimir o descargar.',fail:'No se pudo preparar'}));
downloadCreditPDF=withProgress(downloadCreditPDF,(kind,f)=>({title:'Descargando '+(CREDIT_DOC_TITLES[kind]||'el documento'),text:ptName(f)+' · PDF',done:'PDF descargado',fail:'No se pudo descargar'}));
downloadCreditOffice=withProgress(downloadCreditOffice,(kind,f)=>({title:'Preparando '+(CREDIT_DOC_TITLES[kind]||'el documento')+' para editar',text:ptName(f)+' · '+(kind==='buro'?'Word':'Excel'),done:'Archivo descargado',fail:'No se pudo descargar'}));
flexiOpenAdenda=withProgress(flexiOpenAdenda,f=>({title:'Preparando la Adenda',text:ptName(f)+' · Flexi Cuotas (Monge)',done:'Adenda lista',doneText:'Se abrió para imprimir o descargar.',fail:'No se pudo preparar la Adenda'}));
// 6) Imágenes para WhatsApp
flexiExportImage=withProgress(flexiExportImage,(f,kind)=>({title:kind==='copy'?'Copiando el precalificador':'Descargando el precalificador',text:ptName(f)+' · imagen PNG',done:kind==='copy'?'Imagen copiada':'Imagen descargada',fail:'No se pudo preparar la imagen'}));
copyTechnicalSheet=withProgress(copyTechnicalSheet,id=>({title:'Copiando la ficha técnica',text:'Imagen lista para WhatsApp',done:'Ficha copiada',fail:'No se pudo copiar la ficha'}));
exportCashImage=withProgress(exportCashImage,kind=>cashBusy?null:({title:kind==='copy'?'Copiando la cotización de contado':'Descargando la cotización de contado',text:'Imagen PNG para WhatsApp',done:kind==='copy'?'Cotización copiada':'Cotización descargada',fail:'No se pudo preparar la imagen',result:()=>{const b=$('cash-image-status');return b&&!b.hidden&&b.textContent.trim()?{text:b.textContent.trim(),error:b.classList.contains('error')||b.classList.contains('bad')}:null;}}));
// 7) Correo de precalificación
creditPrecalEmail=withProgress(creditPrecalEmail,id=>{const f=(db.creditForms||[]).find(x=>x.id===id);return f?{title:'Preparando el correo',text:ptName(f)+' · Buró y DUI adjuntos para Outlook',done:'Correo listo',fail:'No se pudo preparar el correo',warnOk:/^Correo descargado/}:null;});
// 8) En el formulario de Monge: «Copiar de un crédito de Crediopciones»
document.addEventListener('change',e=>{
 const el=e.target;if(el?.name!=='creditId'||!el.closest?.('#flexi-form')||!el.value)return;
 const c=(db.creditForms||[]).find(x=>x.id===el.value);if(!c)return;
 const t=promiseToast('Copiando de Crediopciones',ptName(c)+' · a Flexi Cuotas (Monge)');
 setTimeout(()=>t.done('Datos copiados correctamente','Revisá lo que pide Monge y guardá.'),700);
});
