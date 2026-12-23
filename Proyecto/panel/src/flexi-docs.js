/* ---------- Crédito Flexi Cuotas ----------
   La Adenda (autorización de compartir información) con su formato original y la imagen del
   precalificador de la hoja EVALUACION del Excel de Flexi Cuotas, que se envía a la financiera. */
const FLEXI_ASSETS=/*FLEXI_ASSETS*/null;
// Solicitud electrónica ADQ SV de Grupo Monge (Microsoft Forms): preguntas y listas del formulario
const MONGE=/*MONGE_FORM*/null;
const MONGE_BOOKMARKLET=/*MONGE_BOOKMARKLET*/'';
const FLEXI_TEXT=['creditId','name','dui','authorize','adendaDate','distribuidor','asesor','correo','model','year','months','notes',
 'phone','phoneHome','phoneWork','email','departamento','municipio','colonia','address','cargo','company','sucursal','vendorDui'];
const FLEXI_REF_COUNT=4;
const FLEXI_DEFAULTS={distribuidor:'TVS SAN MIGUEL',correo:'oscar.campos@tvs.com.sv',notes:'PRECALIFICACION',sucursal:'TVS SAN MIGUEL'};
let flexiDraft=null,flexiDupChoice='',flexiTrigger=null;

function flexiBlankRefs(){return Array.from({length:FLEXI_REF_COUNT},()=>({name:'',rel:'',phone:''}));}
function emptyFlexi(){
 const last=[...(db.flexiForms||[])].sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)))[0];
 return {id:'',creditId:'',name:'',dui:'',authorize:'si',adendaDate:today(),distribuidor:last?.distribuidor||FLEXI_DEFAULTS.distribuidor,asesor:last?.asesor||String(db.settings.advisor||'DANIEL CAMPOS').toUpperCase(),correo:last?.correo||FLEXI_DEFAULTS.correo,model:'',year:'',price:null,down:null,months:'36',notes:FLEXI_DEFAULTS.notes,
  phone:'',phoneHome:'',phoneWork:'',email:'',departamento:'',municipio:'',colonia:'',address:'',cargo:'',company:'',sucursal:last?.sucursal||FLEXI_DEFAULTS.sucursal,vendorDui:last?.vendorDui||'',refs:flexiBlankRefs(),createdAt:'',updatedAt:''};
}
function flexiNum(v){return v===null||v===undefined||v===''?null:Number(v);}
function flexiCalc(f){
 const price=flexiNum(f.price),down=flexiNum(f.down);
 const ok=price>0&&down!==null&&down>=0;
 return {price,down,pct:ok?down/price:null,finance:price>0?Math.round((price-(down||0))*100)/100:null};
}
function validateFlexiForms(v){
 if(v.flexiForms===undefined)return;
 if(!Array.isArray(v.flexiForms)||v.flexiForms.length>25000)throw new Error('La colección de créditos Flexi Cuotas no es válida.');
 const ids=new Set(),str=(s,max)=>typeof s==='string'&&s.length<=max,num=n=>n===null||(typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e10);
 for(const f of v.flexiForms){
  if(!f||typeof f.id!=='string'||!/^[\w-]{1,100}$/.test(f.id)||ids.has(f.id))throw new Error('Hay un crédito Flexi Cuotas sin identificador válido o repetido.');ids.add(f.id);
  if(FLEXI_TEXT.some(k=>f[k]!==undefined&&!str(f[k],300))||(f.clientId!==undefined&&!str(f.clientId,100))||!num(f.price)||!num(f.down))throw new Error('Hay un crédito Flexi Cuotas con datos inválidos.');
  if(f.refs!==undefined&&(!Array.isArray(f.refs)||f.refs.length>FLEXI_REF_COUNT||f.refs.some(r=>!r||!str(r.name,150)||!str(r.rel,60)||!str(r.phone,50))))throw new Error('Hay un crédito Flexi Cuotas con referencias inválidas.');
 }
}
validateCreditForms=(base=>v=>{base(v);validateFlexiForms(v);})(validateCreditForms);

/* ---------- Panel ---------- */
function flexiPanel(){
 const list=[...(db.flexiForms||[])].filter(creditInMonth).sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)));
 const rows=list.map(f=>{const c=flexiCalc(f);return `<tr><td><strong>${esc(f.name||'Sin nombre')}</strong><small>DUI ${esc(f.dui||'—')} · ${esc(fmtDate(String(f.updatedAt).slice(0,10)))}</small>${typeof docsPill==='function'?docsPill(f,'flexi'):''}</td><td>${f.model?esc(f.model):'<span class="subtext">Sin moto</span>'}<small>${c.price?'$'+creditMoney(c.price)+' · prima $'+creditMoney(c.down||0):'Sin precio'}</small></td><td>${c.finance!==null?'$'+creditMoney(c.finance)+'<small>'+esc(f.months||'—')+' meses</small>':'—'}</td>${creditStatusCell(f,'flexi')}<td><div class="table-actions credit-pdf-actions"><button class="btn" data-action="flexi-edit" data-id="${esc(f.id)}">Editar</button><button class="btn flexi-to-credit-btn" data-action="flexi-to-credit" data-id="${esc(f.id)}" title="Abre Ingresar crédito de Crediopciones con estos datos">Pasar a Crediopciones</button>${rowMenu(`<button class="btn" data-action="client-messages" data-kind="flexi" data-id="${esc(f.id)}">Mensajes al cliente</button><button class="btn" data-action="doc-checks" data-kind="flexi" data-id="${esc(f.id)}">Consultar DUI y esquelas</button><button class="btn" data-action="flexi-adenda" data-id="${esc(f.id)}">Adenda (PDF)</button><button class="btn" data-action="flexi-copy" data-id="${esc(f.id)}">Copiar imagen del precalificador</button><button class="btn" data-action="flexi-png" data-id="${esc(f.id)}">Descargar imagen del precalificador</button><button class="btn" data-action="flexi-monge" data-id="${esc(f.id)}">Formulario de Monge</button>`)}</div></td></tr>`;}).join('');
 return `<section class="card credit-panel flexi-panel" aria-labelledby="flexi-panel-title"><div class="card-head"><div><h2 id="flexi-panel-title">Ingresar crédito · Flexi Cuotas</h2><p class="subtext">Monge · Adenda, precalificador y formulario de Monge.</p></div><button class="btn btn-primary" data-action="flexi-new">+ Crédito Flexi Cuotas</button></div>${list.length?`<div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Moto</th><th>A financiar</th><th>Estado</th><th><span class="sr-only">Documentos y acciones</span></th></tr></thead><tbody>${rows}</tbody></table></div>`:`${creditMonth&&(db.flexiForms||[]).length?`<div class="empty compact">${icon('document')}<h3>No hay créditos Flexi Cuotas en ${esc(monthLabel(creditMonth))}</h3><p>Cambiá el mes arriba o tocá «Todos los meses».</p></div>`:`<div class="empty compact">${icon('document')}<h3>Todavía no hay créditos Flexi Cuotas</h3><p>Pegá el DUI del cliente, poné la moto, el precio y la prima, y listo.</p></div>`}`}</section>`;
}
renderRequests=(base=>function(){base();const view=$('view-financieras'),credit=view.querySelector('.credit-panel:not(.delivery-panel)');if(credit)credit.insertAdjacentHTML('afterend',flexiPanel());else view.insertAdjacentHTML('beforeend',flexiPanel());})(renderRequests);

/* ---------- Formulario ---------- */
function fIn(label,name,value,opts={}){const {type='text',full=false,hint='',list='',max=200,upper=false,mode=''}=opts;return `<div class="field${full?' full':''}"><label for="ff-${name}">${esc(label)}</label><input id="ff-${name}" name="${name}" type="${type}" value="${esc(value??'')}" maxlength="${max}"${type==='number'?' min="0" step="0.01" inputmode="decimal"':''}${list?` list="${list}"`:''}${mode?` inputmode="${mode}"`:''}${upper?' class="delivery-upper" autocapitalize="characters"':''}>${hint?`<small>${hint}</small>`:''}</div>`;}
function flexiFromCredit(c){
 const refs=flexiBlankRefs();
 (c.famRefs||[]).slice(0,2).forEach((r,i)=>{refs[i]={name:r.name||'',rel:'',phone:r.phone||''};});
 (c.friendRefs||[]).slice(0,2).forEach((r,i)=>{refs[2+i]={name:r.name||'',rel:r.name?'Amigo':'',phone:r.phone||''};});
 return {creditId:c.id,name:c.name||'',dui:c.dui||'',model:c.model||'',year:String(c.year||''),price:c.price??null,down:c.down??null,months:c.months?String(c.months):'',phone:c.phone||'',address:c.address||'',company:c.company||'',refs};
}
// Aviso que pasa de «cargando» a «listo» o «error», abajo a la derecha y encima de las ventanas.
function promiseToast(title,text){
 let box=document.getElementById('ptoast-stack');
 if(!box){box=document.createElement('div');box.id='ptoast-stack';box.className='ptoast-stack';box.setAttribute('popover','manual');document.body.append(box);}
 const el=document.createElement('div');el.className='ptoast is-loading';el.setAttribute('role','status');el.setAttribute('aria-live','polite');
 const paint=(state,t,x)=>{el.className='ptoast is-'+state;el.innerHTML=`<span class="ptoast-icon" aria-hidden="true">${state==='loading'?'<span class="ptoast-spin"></span>':state==='ok'?icon('check'):'!'}</span><div class="ptoast-text"><strong>${esc(t)}</strong><span>${esc(x)}</span></div><button type="button" class="ptoast-close" aria-label="Cerrar aviso">×</button><span class="ptoast-bar" aria-hidden="true"></span>`;const xb=el.querySelector?.('.ptoast-close');if(xb)xb.onclick=close;};
 let timer=0;const close=()=>{clearTimeout(timer);el.classList.add('is-leaving');setTimeout(()=>{try{el.remove();if(!box.children.length&&box.matches(':popover-open'))box.hidePopover();}catch{}},180);};
 // Se vuelve a mostrar para quedar encima de la ventana que se acaba de abrir.
 // Con una ventana abierta, lo de afuera no se puede tocar: el aviso se pone dentro de esa ventana.
 const raise=()=>{try{const m=$('modal'),host=m?.open?m:document.body;if(box.matches(':popover-open'))box.hidePopover();if(box.parentElement!==host)host.append(box);box.showPopover();}catch{}};
 paint('loading',title,text);box.append(el);raise();
 const end=(state,t,x)=>{paint(state,t,x);raise();timer=setTimeout(close,state==='ok'?6000:9000);};
 return {done:(t,x)=>end('ok',t,x),fail:(t,x)=>end('error',t,x),close};
}
// Monge → Crediopciones: los datos del crédito Flexi Cuotas pasan al formulario de Crediopciones.
const FLEXI_FAMILY=['Padres','Hermano/a','Abuelo/a','Tío/a','Primo/a','Sobrino/a','Nieto/a','Cónyuge','Cuñado/a'];
function creditFromFlexi(f){
 const refs=(f.refs||[]).filter(r=>r.name),fam=refs.filter(r=>FLEXI_FAMILY.includes(r.rel)),friend=refs.filter(r=>!FLEXI_FAMILY.includes(r.rel));
 // Si faltan familiares o conocidos, se completa con los que sobran del otro grupo.
 while(fam.length<2&&friend.length>2)fam.push(friend.pop());
 while(friend.length<2&&fam.length>2)friend.push(fam.pop());
 const addr=[f.colonia,f.address,f.municipio,f.departamento].map(v=>String(v||'').trim()).filter(Boolean);
 return {clientId:f.clientId||'',name:f.name||'',dui:f.dui||'',phone:f.phone||'',model:f.model||'',year:f.year||'',price:f.price,down:f.down,months:f.months,
  address:[...new Set(addr)].join(', ').toUpperCase(),company:f.company||'',position:String(f.cargo||'').toUpperCase(),workPhone:f.phoneWork||'',fam:fam.slice(0,2),friend:friend.slice(0,2)};
}
function flexiToCredit(f){
 const data=creditFromFlexi(f),nm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/\s+/g,' ').trim(),list=db.creditForms||[],
  same=list.find(c=>data.dui&&c.dui===data.dui)||list.find(c=>nm(data.name)&&nm(c.name)===nm(data.name));
 openCreditForm(same?.id||'',same?'':data.clientId);
 const form=$('credit-form');if(!form)throw Error('No se pudo abrir Ingresar crédito.');
 let n=0;
 const put=(k,v)=>{const el=form.elements[k];if(!el||v===null||v===undefined||v==='')return;if(String(el.value).trim()&&k!=='clientId')return;
  if(el.tagName==='SELECT'&&![...el.options].some(o=>o.value===String(v)))return;el.value=v;if(k!=='clientId')n++;};
 for(const k of ['clientId','name','dui','phone','model','year','price','down','address','company','position','workPhone'])put(k,data[k]);
 if(data.months&&[...form.months.options].some(o=>o.value===String(data.months))&&!same)form.months.value=String(data.months);
 for(const [kind,list] of [['fam',data.fam],['friend',data.friend]])list.forEach((r,i)=>{put(`${kind}-${i}-name`,r.name);put(`${kind}-${i}-phone`,r.phone);});
 form.dispatchEvent(new Event('input',{bubbles:true}));if(typeof updateCreditPreview==='function')updateCreditPreview();
 return {n,same:!!same,name:same?.name||data.name};
}
function fSel(label,name,value,list,opts={}){const {full=false,hint='',empty='Elegí una opción'}=opts;return `<div class="field${full?' full':''}"><label for="ff-${name}">${esc(label)}</label><select id="ff-${name}" name="${name}"><option value="">${esc(empty)}</option>${list.map(v=>`<option value="${esc(v)}"${v===value?' selected':''}>${esc(v)}</option>`).join('')}</select>${hint?`<small>${hint}</small>`:''}</div>`;}
function flexiMunicipios(dep){return MONGE?.departamentos?.[dep]?.[1]||[];}
function flexiRefRows(refs){return `<div class="field full"><span class="field-label">Referencias (las 4 son obligatorias en el formulario de Monge)</span><div class="credit-refs flexi-refs">${refs.map((r,i)=>`<div class="credit-ref"><span class="credit-ref-n">${i+1}.</span><input name="ref-${i}-name" aria-label="Referencia ${i+1}: nombre completo" placeholder="Nombre completo" maxlength="150" value="${esc(r.name)}"><select name="ref-${i}-rel" aria-label="Referencia ${i+1}: parentesco"><option value="">Parentesco</option>${(MONGE?.parentescos||[]).map(p=>`<option value="${esc(p)}"${p===r.rel?' selected':''}>${esc(p)}</option>`).join('')}</select><input name="ref-${i}-phone" aria-label="Referencia ${i+1}: teléfono" placeholder="Teléfono" type="tel" inputmode="tel" maxlength="50" value="${esc(r.phone)}"></div>`).join('')}</div></div>`;}
function openFlexiForm(id=''){
 const f=id?{...emptyFlexi(),...(db.flexiForms||[]).find(x=>x.id===id)}:emptyFlexi();
 const refs=flexiBlankRefs().map((r,i)=>({...r,...(f.refs||[])[i]}));
 flexiDraft={id:f.id};
 const credits=[...(db.creditForms||[])].sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)));
 const creditOpts=`<option value="">Sin elegir (escribir a mano)</option>`+credits.map(c=>`<option value="${esc(c.id)}"${c.id===f.creditId?' selected':''}>${esc(c.name)} · ${esc(c.model||'sin moto')}</option>`).join('');
 const deps=Object.keys(MONGE?.departamentos||{});
 const body=`<form id="flexi-form" class="credit-form delivery-form flexi-form" novalidate><p class="form-error" id="flexi-error" hidden></p>
 ${credits.length?`<div class="form-grid"><div class="field full"><label for="ff-creditId">Copiar de un crédito de Crediopciones · opcional</label><select id="ff-creditId" name="creditId">${creditOpts}</select><small>Se copian nombre, DUI, celular, dirección, empresa, referencias, moto, precio, prima y plazo.</small></div></div>`:'<input type="hidden" name="creditId" value="">'}
 <h3 class="section-label">Cliente</h3>
 <div class="form-grid">${fIn('Nombre completo según DUI','name',f.name,{full:true,upper:true,max:150})}${fIn('DUI','dui',f.dui,{max:40,hint:'9 dígitos; el guion se pone solo'})}${fIn('Correo personal del cliente','email',f.email,{type:'email'})}
  ${fIn('Teléfono celular','phone',f.phone,{type:'tel',max:50})}${fIn('Teléfono del trabajo','phoneWork',f.phoneWork,{type:'tel',max:50})}${fIn('Teléfono de casa · opcional','phoneHome',f.phoneHome,{type:'tel',max:50})}
  ${fSel('Departamento','departamento',f.departamento,deps)}${fSel('Municipio','municipio',f.municipio,flexiMunicipios(f.departamento),{hint:'La lista del formulario de Monge (municipios de antes de 2024).',empty:f.departamento?'Elegí el municipio':'Elegí primero el departamento'})}
  ${fIn('Colonia','colonia',f.colonia,{upper:true})}${fIn('Dirección completa','address',f.address,{full:true,upper:true,max:300})}</div>
 <h3 class="section-label">Trabajo y referencias</h3>
 <div class="form-grid">${fSel('Cargo laboral','cargo',f.cargo,MONGE?.cargos||['Empleado','Negocio propio','Otros'])}${fIn('Empresa o negocio del cliente','company',f.company,{upper:true})}${flexiRefRows(refs)}</div>
 <h3 class="section-label">Adenda</h3>
 <div class="form-grid">${fIn('Fecha de la Adenda','adendaDate',f.adendaDate||today(),{type:'date',hint:'Sale en números: «San Salvador, <span id="flexi-date-preview">'+esc(flexiDateParts(f.adendaDate||today()).join(' / '))+'</span>».'})}
  <div class="field"><span class="field-label">¿Autoriza compartir su información? (apartado VI)</span><div class="delivery-sale" role="radiogroup"><label><input type="radio" name="authorize" value="si"${f.authorize!=='no'?' checked':''}> SÍ autorizo</label><label><input type="radio" name="authorize" value="no"${f.authorize==='no'?' checked':''}> NO autorizo</label></div></div></div>
 <h3 class="section-label">Moto y precalificador</h3>
 <div class="form-grid">${fIn('Vehículo','model',f.model,{list:'flexi-models',upper:true,hint:'Elegí la moto del inventario y se ponen el precio y el año.'})}${fIn('Año modelo','year',f.year,{max:10,mode:'numeric'})}
  ${fIn('Precio de lista $','price',f.price,{type:'number'})}${fIn('Prima inicial $','down',f.down,{type:'number'})}
  ${fIn('Plazo en meses','months',f.months,{max:10,mode:'numeric'})}${fIn('Observaciones','notes',f.notes,{upper:true})}
  <p class="field full flexi-calc" id="flexi-calc" aria-live="polite"></p></div>
 <div class="flexi-preview"><canvas id="flexi-canvas" aria-label="Vista previa del precalificador"></canvas></div>
 <h3 class="section-label">Tus datos de asesor</h3>
 <div class="form-grid">${fIn('Nombre del asesor','asesor',f.asesor,{upper:true})}${fIn('DUI del asesor','vendorDui',f.vendorDui,{max:40,hint:'Lo pide el formulario de Monge.'})}${fIn('Correo del asesor','correo',f.correo,{type:'email'})}${fIn('Distribuidor','distribuidor',f.distribuidor,{upper:true})}${fIn('Sucursal','sucursal',f.sucursal,{upper:true,full:true,hint:'Se guardan para el siguiente crédito.'})}</div>
 <datalist id="flexi-models">${db.stock.filter(s=>s.active!==false).map(s=>`<option value="${esc(s.label)}"></option>`).join('')}</datalist>
 </form>`;
 const actions=`${id?`<button class="btn btn-quiet modal-delete" data-action="flexi-delete" data-id="${esc(id)}">Borrar crédito</button>`:''}${id?`<button class="btn" data-action="flexi-to-credit" data-id="${esc(id)}">Pasar a Crediopciones</button>`:''}<button class="btn" data-close>Cancelar</button><button class="btn" data-action="flexi-save-adenda">Adenda</button><button class="btn" data-action="flexi-save-copy">Copiar imagen</button><button class="btn" data-action="flexi-save-png">${icon('download')}Imagen</button><button class="btn" data-action="flexi-save-monge" title="Abre el formulario de Monge; ahí tocá el botón Llenar Monge de tus favoritos">Formulario Monge</button><button class="btn btn-primary" type="submit" form="flexi-form">Guardar</button>`;
 openModal(id?'Editar crédito Flexi Cuotas':'Crédito Flexi Cuotas',body,actions,860);
 flexiRefresh();
}
function flexiFillMunicipios(form,keep=''){
 const sel=form.municipio,list=flexiMunicipios(form.departamento.value),cur=keep||sel.value;
 sel.innerHTML=`<option value="">${form.departamento.value?'Elegí el municipio':'Elegí primero el departamento'}</option>`+list.map(m=>`<option value="${esc(m)}"${m===cur?' selected':''}>${esc(m)}</option>`).join('');
}
function flexiDateParts(iso){const [y,m,d]=String(iso||'').slice(0,10).split('-');return y&&m&&d?[d,m,y]:['','',''];}
function readFlexiForm(form){
 const fd=new FormData(form),text=k=>String(fd.get(k)??'').trim().replace(/\s+/g,' ');
 const r={};for(const k of FLEXI_TEXT)r[k]=text(k);
 r.authorize=r.authorize==='no'?'no':'si';
 for(const k of ['name','distribuidor','asesor','model','notes','colonia','address','company','sucursal'])r[k]=r[k].toUpperCase();
 r.email=r.email.toLowerCase();r.correo=r.correo.toLowerCase();
 if(r.municipio&&!flexiMunicipios(r.departamento).includes(r.municipio))r.municipio='';
 r.refs=flexiBlankRefs().map((x,i)=>({name:text(`ref-${i}-name`).toUpperCase(),rel:text(`ref-${i}-rel`),phone:text(`ref-${i}-phone`)}));
 for(const k of ['price','down']){const raw=text(k);r[k]=raw===''?null:Math.round(Number(raw)*100)/100;if(r[k]!==null&&(!Number.isFinite(r[k])||r[k]<0))throw Error(k==='price'?'Revisá el precio de lista.':'Revisá la prima inicial.');}
 if(r.price!==null&&r.down!==null&&r.down>r.price)throw Error('La prima no puede ser mayor que el precio de lista.');
 if(r.dui)r.dui=normalizeDUI(r.dui);
 return r;
}
// Igual que en Crediopciones: el crédito crea o actualiza la ficha en Clientes (busca por ficha unida, teléfono o nombre).
function flexiSyncClient(next,rec,isNew,choice=''){
 if(!String(rec.name||'').trim())return null;
 // choice 'link': la ficha que coincide; 'new': otra ficha aunque se repita el nombre o el número
 if(choice==='link'){const m=clientDupMatch(rec,next);if(m)rec.clientId=m.client.id;}
 const r=creditSyncClient(next,rec,isNew,choice==='new'?'new':'','Credito ingresado');
 if(typeof eventFor==='function')eventFor(r.client,isNew?'Crédito Flexi Cuotas ingresado.':'Datos de crédito Flexi Cuotas actualizados.');
 return r;
}
function flexiError(msg){const el=$('flexi-error');if(el){el.textContent=msg;el.hidden=!msg;if(msg)el.scrollIntoView({block:'nearest'});}else if(msg)toast(msg,true);}
function saveFlexiForm(){
 const form=$('flexi-form');if(!form)return null;
 let rec;try{rec=readFlexiForm(form);if(!rec.name&&!rec.dui)throw Error('Escribí el nombre o el DUI del cliente.');}catch(err){flexiError(err.message);return null;}
 const next=clone(db);next.flexiForms??=[];const now=new Date().toISOString();
 const old=next.flexiForms.find(f=>f.id===flexiDraft?.id);
 if(old){Object.assign(old,rec,{updatedAt:now});rec=old;}
 else{rec=Object.assign({id:uid(),createdAt:now,updatedAt:now},rec);next.flexiForms.push(rec);flexiDraft={id:rec.id};}
 const linked=rec.clientId&&next.clients.some(c=>c.id===rec.clientId);
 if(!linked&&rec.name){const m=flexiDupChoice?null:clientDupMatch(rec,next);if(m){flexiError('');clientDupConfirm(m,'flexi');return null;}}
 flexiSyncClient(next,rec,!old,linked?'':flexiDupChoice);flexiDupChoice='';
 if(!commit(next,old?'Crédito Flexi Cuotas actualizado.':'Crédito Flexi Cuotas guardado.'))return null;
 flexiError('');
 return (db.flexiForms||[]).find(f=>f.id===rec.id)||rec;
}
// Datos del formulario sin guardar, para la vista previa
function flexiLive(){const form=$('flexi-form');if(!form)return null;try{return readFlexiForm(form);}catch{const fd=new FormData(form),o={};for(const k of [...FLEXI_TEXT,'price','down'])o[k]=String(fd.get(k)??'').trim();o.price=Number(o.price)||null;o.down=o.down===''?null:Number(o.down)||0;return o;}}
let flexiPreviewRev=0;
function flexiRefresh(){
 const f=flexiLive();if(!f)return;
 const c=flexiCalc(f),calc=$('flexi-calc');
 if(calc)calc.textContent=c.price?`% prima: ${c.pct!==null?Math.round(c.pct*100)+'%':'—'} · Valor a financiar: $${creditMoney(c.finance)}`:'Poné el precio de lista y la prima: el % de prima y el valor a financiar se calculan solos.';
 const prev=$('flexi-date-preview');if(prev)prev.textContent=flexiDateParts(f.adendaDate).join(' / ');
 const rev=++flexiPreviewRev;
 flexiCanvas(f).then(src=>{const cv=$('flexi-canvas');if(rev!==flexiPreviewRev||!cv)return;cv.width=src.width;cv.height=src.height;cv.getContext('2d').drawImage(src,0,0);}).catch(()=>{});
}

/* ---------- Imagen del precalificador (hoja EVALUACION) ---------- */
let flexiLogoImg=null;
function flexiLogo(){
 if(!flexiLogoImg)flexiLogoImg=new Promise(res=>{const im=new Image();im.onload=()=>res(im);im.onerror=()=>res(null);im.src=FLEXI_ASSETS?.logo||'';});
 return flexiLogoImg;
}
const FX_COLS=[29,82,66,66,66,169,82,66,66,66];// A..J en píxeles de Excel
const FX_ROWS=[32,20,20,30,56,21,20,20,20,20,20,20,20,20,20,20,20,20,20,20,20,20,20,20,20,20];// filas 1..26
async function flexiCanvas(f){
 const S=2,X0=29,Y0=32,W=758-X0,H=579-Y0,PAD=10;
 const cx=[0];for(const w of FX_COLS)cx.push(cx[cx.length-1]+w);
 const ry=[0,0];for(const h of FX_ROWS)ry.push(ry[ry.length-1]+h);
 const col=l=>'ABCDEFGHIJK'.indexOf(l),x=l=>cx[col(l)]-X0+PAD,xr=l=>cx[col(l)+1]-X0+PAD,y=r=>ry[r]-Y0+PAD,yb=r=>ry[r+1]-Y0+PAD;
 const cv=document.createElement('canvas');cv.width=(W+PAD*2)*S;cv.height=(H+PAD*2)*S;
 const g=cv.getContext('2d');g.scale(S,S);
 g.fillStyle='#fff';g.fillRect(0,0,W+PAD*2,H+PAD*2);
 // Líneas de la cuadrícula de Excel
 g.strokeStyle='#e3e3e3';g.lineWidth=1;g.beginPath();
 for(let i=2;i<=10;i++){const xx=cx[i]-X0+PAD+.5;g.moveTo(xx,y(2));g.lineTo(xx,yb(26));}
 for(let r=3;r<=26;r++){const yy=y(r)+.5;g.moveTo(x('B'),yy);g.lineTo(xr('J'),yy);}
 g.stroke();
 const VER='Verdana, "DejaVu Sans", Geneva, Arial, sans-serif',CAL='Calibri, Carlito, "Segoe UI", Arial, sans-serif';
 const fill=(l1,r1,l2,r2,color)=>{g.fillStyle=color;g.fillRect(x(l1),y(r1),xr(l2)-x(l1),yb(r2)-y(r1));};
 const text=(t,l1,l2,r,{size=12,bold=false,font=VER,align='left',color='#000',pad=3}={})=>{
  t=String(t??'');if(!t)return;g.font=`${bold?'bold ':''}${size}px ${font}`;g.fillStyle=color;g.textBaseline='alphabetic';
  const left=x(l1),right=xr(l2),maxW=right-left-pad*2;let s=size;while(s>7&&g.measureText(t).width>maxW){s-=.5;g.font=`${bold?'bold ':''}${s}px ${font}`;}
  const base=yb(r)-Math.max(4,(yb(r)-y(r)-s)/2)-1;g.textAlign=align;g.fillText(t,align==='left'?left+pad:align==='right'?right-pad:(left+right)/2,base);g.textAlign='left';};
 const line=(l1,l2,yy,{dash=[5,2],width=1.5}={})=>{g.save();g.strokeStyle='#000';g.lineWidth=width;g.setLineDash(dash);g.beginPath();g.moveTo(x(l1),yy);g.lineTo(xr(l2),yy);g.stroke();g.restore();};
 const money=(v,l1,l2,r,{bold=false,color='#000'}={})=>{if(v===null||v===undefined||v==='')return;g.font=`${bold?'bold ':''}14.5px ${CAL}`;g.fillStyle=color;const base=yb(r)-4;g.fillText('$',x(l1)+4,base);g.textAlign='right';g.fillText(creditMoney(v)+' ',xr(l2)-4,base);g.textAlign='left';};
 const GREEN='#92D050',PURPLE='#4A206A',VIOLET='#7030A0';
 // Logo y MARCA
 const logo=await flexiLogo();if(logo)g.drawImage(logo,cx[1]+39.5-X0+PAD,ry[2]+6.9-Y0+PAD,188,103.4);
 text('MARCA','G','I',4,{size:24,bold:true,align:'center'});
 // Encabezados morados
 fill('C',6,'I',6,PURPLE);text('Precalificador ventas Flexi Cuotas El Salvador','C','I',6,{size:14.5,bold:true,align:'center',color:'#fff'});
 fill('C',14,'I',14,PURPLE);text('Información del vehículo','C','I',14,{size:14.5,bold:true,align:'center',color:'#fff'});
 const c=flexiCalc(f);
 // Datos del cliente y del vendedor
 text('DUI del cliente','C','D',8);fill('E',8,'I',8,GREEN);text(f.dui,'E','I',8);line('E','I',yb(8));
 text('Nombre del Distribuidor:','C','D',10);fill('E',10,'I',10,GREEN);text(f.distribuidor,'E','I',10,{align:'center'});line('E','I',yb(10));
 text('Nombre del asesor','C','D',11);fill('E',11,'I',11,GREEN);text(f.asesor,'F','F',11,{align:'center'});line('E','I',yb(11));
 text('Correo del vendedor:','C','D',12);fill('E',12,'I',12,GREEN);text(f.correo,'E','I',12,{size:14.5,font:CAL,align:'center'});line('E','I',yb(12));
 // Vehículo
 text('Vehículo:','C','C',15,{size:13.3});fill('D',15,'E',15,GREEN);text(f.model,'D','E',15,{align:'center'});line('D','E',yb(15));
 text('Año modelo:','F','F',15,{size:13.3,align:'center'});fill('G',15,'I',15,GREEN);text(f.year,'G','I',15,{align:'center'});line('G','I',yb(15));
 text('Precio de Lista','F','F',17,{align:'right'});fill('G',17,'I',17,GREEN);money(c.price,'G','I',17);line('G','I',yb(17));
 text('Prima Inicial','F','F',18,{align:'right'});fill('G',18,'I',18,GREEN);money(c.down,'G','I',18);line('G','I',y(18));line('G','I',yb(18));
 text('% Prima','F','F',19,{align:'right'});if(c.pct!==null)text(Math.round(c.pct*100)+'%','G','G',19,{align:'right'});
 text('Valor a financiar','F','F',20,{bold:true,align:'right'});fill('G',20,'I',20,VIOLET);money(c.finance,'G','I',20,{bold:true,color:'#fff'});line('G','I',yb(20),{dash:[],width:2});
 text('Plazo en meses:','F','F',23,{size:13.3});fill('G',23,'I',23,GREEN);text(f.months,'G','I',23,{bold:true,align:'center'});line('G','I',yb(23));
 text('Observaciones:','C','C',25,{size:13.3,bold:true,font:CAL,align:'center',pad:1});fill('D',25,'I',25,GREEN);
 g.save();g.strokeStyle='#000';g.lineWidth=1;g.setLineDash([3,2]);g.strokeRect(x('D')+.5,y(25)+.5,xr('I')-x('D')-1,yb(25)-y(25)-1);g.restore();
 text(f.notes,'D','I',25,{size:13.3,bold:true,font:CAL,align:'center'});
 // Borde exterior
 g.strokeStyle='#000';g.lineWidth=2;g.setLineDash([]);g.strokeRect(x('B')+1,y(2)+1,xr('J')-x('B')-2,yb(26)-y(2)-2);
 return cv;
}
function flexiPNG(f){return flexiCanvas(f).then(cv=>new Promise((res,rej)=>cv.toBlob(b=>b?res(b):rej(Error('No se pudo crear la imagen.')),'image/png')));}
function flexiFileName(kind,f,ext){return `${kind} - ${String(f.name||f.dui||'cliente').replace(/[\\/:*?"<>|]+/g,' ').replace(/\s+/g,' ').trim().slice(0,80)} - ${creditDate().replace(/\//g,'-')}.${ext}`;}
async function flexiExportImage(f,kind){
 try{
  if(kind==='copy'&&navigator.clipboard?.write&&typeof ClipboardItem!=='undefined'){
   try{await navigator.clipboard.write([new ClipboardItem({'image/png':flexiPNG(f)})]);toast('Precalificador copiado. Pegalo con Ctrl+V.');return;}catch{}
  }
  const blob=await flexiPNG(f);
  if(kind==='copy'){flexiManualImage(blob,f);return;}
  download(flexiFileName('Precalificador Flexi Cuotas',f,'png'),blob,'image/png');toast('Imagen del precalificador descargada.');
 }catch(err){toast('No se pudo preparar la imagen. '+err.message,true);}
}
function flexiManualImage(blob,f){
 const url=URL.createObjectURL(blob),box=document.createElement('div');
 box.className='pdf-viewer';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
 box.innerHTML=`<div class="pdf-viewer-card"><div class="pdf-viewer-head"><h3>Precalificador Flexi Cuotas</h3><button type="button" class="pdf-viewer-x" data-pdf-close aria-label="Cerrar">×</button></div><div class="pdf-viewer-body flexi-manual"><img src="${url}" alt="Precalificador Flexi Cuotas"></div><div class="pdf-viewer-actions"><span class="subtext">Clic derecho en la imagen → Copiar imagen.</span><button type="button" class="btn" data-pdf-close>Cerrar</button><button type="button" class="btn btn-primary" data-pdf-download>${icon('download')}Descargar</button></div></div>`;
 box._url=url;box._name=flexiFileName('Precalificador Flexi Cuotas',f,'png');
 ($('modal').open?$('modal'):document.body).append(box);
}

/* ---------- Adenda (formato original, carta) ---------- */
// into: hoja nueva en un PDF en puntos (expediente del cliente)
function flexiAdendaPDF(f,into=null){
 const doc=into||needPDF(),pt=into?v=>v:v=>v*25.4/72;
 if(into)doc.addPage('letter','portrait');
 doc.addImage(FLEXI_ASSETS.adenda,'JPEG',0,0,pt(612),pt(792),undefined,'FAST');
 doc.setTextColor(0,0,0);
 const put=(t,x,y,maxW,{size=10,align='left',bold=false}={})=>{t=String(t||'');if(!t)return;doc.setFont('helvetica',bold?'bold':'normal');pdfFit(doc,t,pt(maxW),size);doc.text(t,pt(x),pt(y),{align});};
 put(f.name,66,113.6,334);
 put(f.dui,216,125.6,164);
 put('X',f.authorize==='no'?451.85:424.4,451.6,10,{size:11,align:'center',bold:true});
 const [d,m,y]=flexiDateParts(f.adendaDate||today());
 put(d,140,644.6,78,{size:11,align:'center'});put(m,268,644.6,78,{size:11,align:'center'});put(y,362,644.6,78,{size:11,align:'center'});
 return into?doc:doc.output('blob');
}
function flexiOpenAdenda(f){
 if(!f.name||!f.dui){toast('Para la Adenda faltan '+[!f.name&&'el nombre',!f.dui&&'el DUI'].filter(Boolean).join(' y ')+'.',true);if(!$('flexi-form'))openFlexiForm(f.id);flexiError('Para la Adenda escribí el nombre y el DUI del cliente.');return;}
 try{openPdfViewer('Adenda Flexi Cuotas · '+f.name,flexiAdendaPDF(f),flexiFileName('Adenda Flexi Cuotas',f,'pdf'));}
 catch(err){toast('No se pudo crear la Adenda. '+err.message,true);}
}

/* ---------- Formulario de Monge (Microsoft Forms) ---------- */
const MONGE_LABELS={name:'nombre',dui:'DUI',phone:'teléfono celular',phoneWork:'teléfono del trabajo',email:'correo del cliente',departamento:'departamento',municipio:'municipio',colonia:'colonia',address:'dirección completa',cargo:'cargo laboral',company:'empresa o negocio',model:'vehículo',asesor:'nombre del asesor',vendorDui:'DUI del asesor',correo:'correo del asesor',sucursal:'sucursal'};
function mongeMissing(f){
 const miss=Object.keys(MONGE_LABELS).filter(k=>!String(f[k]??'').trim()).map(k=>MONGE_LABELS[k]);
 flexiBlankRefs().forEach((x,i)=>{const r=(f.refs||[])[i]||{};const m=[!r.name&&'nombre',!r.rel&&'parentesco',!r.phone&&'teléfono'].filter(Boolean);if(m.length)miss.push(`referencia ${i+1} (${m.join(', ')})`);});
 return miss;
}
function mongeTitle(s){const low=['de','del','la','las','los','y','e'];return String(s||'').toLowerCase().split(/\s+/).filter(Boolean).map((w,i)=>i&&low.includes(w)?w:w.charAt(0).toUpperCase()+w.slice(1)).join(' ');}
const mongeDigits=s=>String(s||'').replace(/\D/g,'');
function mongeData(f){
 const Q=MONGE.q,a=[],add=(id,k,v,l)=>{if(id)a.push([id,k,v,l]);};
 add(Q.fecha,'d',today(),'Fecha de ingreso');add(Q.vendorDui,'t',mongeDigits(f.vendorDui),'DUI del asesor');add(Q.asesor,'t',mongeTitle(f.asesor),'Nombre del asesor');add(Q.correo,'t',f.correo,'Correo del asesor');add(Q.sucursal,'t',f.sucursal,'Sucursal');
 add(Q.dui,'t',mongeDigits(f.dui),'DUI del cliente');add(Q.name,'t',mongeTitle(f.name),'Nombre del cliente');add(Q.departamento,'c',f.departamento,'Departamento');
 const muni=MONGE.departamentos[f.departamento];if(muni)add(muni[0],'c',f.municipio,'Municipio');
 add(Q.colonia,'t',f.colonia,'Colonia');add(Q.address,'t',f.address,'Dirección');add(Q.phone,'t',mongeDigits(f.phone),'Teléfono celular');add(Q.phoneHome,'t',mongeDigits(f.phoneHome),'Teléfono de casa');add(Q.phoneWork,'t',mongeDigits(f.phoneWork),'Teléfono del trabajo');
 add(Q.email,'t',f.email,'Correo del cliente');add(Q.cargo,'c',f.cargo,'Cargo laboral');add(Q.company,'t',f.company,'Empresa');
 (f.refs||[]).forEach((r,i)=>{const [n,p,t]=Q.refs[i]||[];add(n,'t',mongeTitle(r.name),`Referencia ${i+1}`);add(p,'c',r.rel,`Parentesco ${i+1}`);add(t,'t',mongeDigits(r.phone),`Teléfono de la referencia ${i+1}`);});
 add(Q.owner,'c','SI','Dueño del DUI');add(Q.articulo,'c','Motocicleta','Artículo');add(Q.model,'t',f.model,'Modelo');
 return {n:mongeTitle(f.name),a};
}
function mongeEncode(obj){const bytes=new TextEncoder().encode(JSON.stringify(obj));let bin='';bytes.forEach(b=>{bin+=String.fromCharCode(b);});return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function flexiOpenMonge(f){
 if(!MONGE){toast('Falta la información del formulario de Monge.',true);return;}
 const miss=mongeMissing(f);
 if(miss.length){if(!$('flexi-form'))openFlexiForm(f.id);flexiError('Para el formulario de Monge faltan: '+miss.join(', ')+'.');toast(`Faltan ${miss.length} ${miss.length===1?'dato':'datos'} para el formulario de Monge.`,true);return;}
 const code='tvs='+mongeEncode(mongeData(f));
 try{navigator.clipboard?.writeText?.(code)?.catch?.(()=>{});}catch{}
 const w=window.open(MONGE.url+'#'+code,'_blank');
 if(!w)toast('Permití las ventanas emergentes para abrir el formulario de Monge.',true);
 else toast('Formulario de Monge abierto: tocá «Llenar Monge» en tu barra de favoritos.');
}
function mongeInstallHelp(){
 if(!MONGE_BOOKMARKLET)return '';
 return `<details class="monge-install"><summary>Botón «Llenar Monge» para el formulario de Monge · instalarlo una sola vez en Chrome</summary><ol>
  <li>Mostrá la barra de favoritos de Chrome con <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>B</kbd>.</li>
  <li>Arrastrá este botón hasta esa barra: <a class="btn btn-small monge-bookmarklet" href="${esc(MONGE_BOOKMARKLET)}" data-monge-bm draggable="true">Llenar Monge</a></li>
  <li>En cada crédito tocá <strong>Monge</strong> (o <strong>Formulario Monge</strong> dentro del crédito): se abre la solicitud de Monge. Ahí tocá <strong>Llenar Monge</strong> en la barra y se llenan todas las páginas solas.</li>
  <li>Revisá los datos y tocá <strong>Enviar</strong>. El botón nunca envía solo.</li></ol>
  <p class="subtext">¿No se puede arrastrar? <button type="button" class="text-button" data-action="monge-copy-bm">Copiar el código</button>, creá un favorito nuevo (clic derecho en la barra → Agregar página), poné de nombre «Llenar Monge» y pegá el código en la URL.</p></details>`;
}

/* ---------- Eventos ---------- */
document.addEventListener('input',e=>{const form=e.target.closest?.('#flexi-form');if(!form)return;if(e.target.name==='departamento')flexiFillMunicipios(form);flexiRefresh();});
document.addEventListener('change',e=>{
 const form=e.target.closest?.('#flexi-form');if(!form)return;
 if(e.target.name==='creditId'&&e.target.value){const c=(db.creditForms||[]).find(x=>x.id===e.target.value);if(c){const data=flexiFromCredit(c);for(const [k,v] of Object.entries(data))if(k!=='refs'&&form.elements[k]&&v!==null&&v!=='')form.elements[k].value=v;
  data.refs.forEach((r,i)=>{for(const f of ['name','rel','phone']){const el=form.elements[`ref-${i}-${f}`];if(el&&r[f]&&!el.value)el.value=r[f];}});}}
 if(e.target.name==='departamento')flexiFillMunicipios(form);
 if(e.target.name==='model'){const s=db.stock.find(s=>s.label.toUpperCase()===e.target.value.trim().toUpperCase());if(s){if(s.price&&!form.price.value)form.price.value=s.price;if(s.year&&!form.year.value)form.year.value=s.year;}}
 flexiRefresh();
});
// Se recuerda qué botón guardó, para seguir con lo mismo después del aviso de cliente repetido
document.addEventListener('click',e=>{const b=e.target.closest?.('#modal [data-action^="flexi-save"],#modal button[form="flexi-form"]');if(b)flexiTrigger=b;},true);
document.addEventListener('submit',e=>{if(e.target.id!=='flexi-form')return;e.preventDefault();if(saveFlexiForm())$('modal').close();});
document.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-action^="flexi-"]');if(!b)return;
 const action=b.dataset.action,id=b.dataset.id,rec=()=>(db.flexiForms||[]).find(f=>f.id===id);
 if(action==='flexi-new')openFlexiForm();
 else if(action==='flexi-edit')openFlexiForm(id);
 else if(action==='flexi-adenda'){const f=rec();if(f)flexiOpenAdenda(f);}
 else if(action==='flexi-to-credit'){const f=rec();if(f){if($('modal').open)$('modal').close();
  const t=promiseToast('Copiando a Crediopciones',`${f.name||'Cliente'} · de Monge a Crediopciones`);
  setTimeout(()=>{try{const r=flexiToCredit(f);
   if(r.same)t.done('Datos copiados correctamente',`Ya había una solicitud de ${r.name}. Se llenaron ${r.n} ${r.n===1?'campo vacío':'campos vacíos'}; lo demás no se cambió.`);
   else t.done('Datos copiados correctamente',`${r.n} ${r.n===1?'campo':'campos'} de ${r.name}. Elegí el plan, completá lo que falte y guardá.`);
  }catch(err){t.fail('No se pudo copiar',err.message||'Probá otra vez.');}},650);}}
 else if(action==='flexi-copy'||action==='flexi-png'){const f=rec();if(f)flexiExportImage(f,action==='flexi-copy'?'copy':'png');}
 else if(action==='flexi-save-adenda'){const f=saveFlexiForm();if(f)flexiOpenAdenda(f);}
 else if(action==='flexi-save-copy'||action==='flexi-save-png'){const f=saveFlexiForm();if(f)flexiExportImage(f,action==='flexi-save-copy'?'copy':'png');}
 else if(action==='flexi-monge'){const f=rec();if(f)flexiOpenMonge(f);}
 else if(action==='flexi-save-monge'){const f=saveFlexiForm();if(f)flexiOpenMonge(f);}
 else if(action==='flexi-delete'){const f=rec();if(f)openModal('Borrar crédito Flexi Cuotas',`<p>¿Borrar el crédito Flexi Cuotas de <strong>${esc(f.name||f.dui)}</strong>? No se puede deshacer.</p>`,`<button class="btn" data-close>Cancelar</button><button class="btn btn-danger" data-action="flexi-delete-confirm" data-id="${esc(f.id)}">Borrar</button>`,460);}
 else if(action==='flexi-make-client'){
  const next=clone(db),f=(next.flexiForms||[]).find(x=>x.id===id);if(!f)return;flexiTrigger=b;
  if(!flexiDupChoice){const m=clientDupMatch(f,next);if(m){clientDupConfirm(m,'flexi');return;}}
  const r=flexiSyncClient(next,f,true,flexiDupChoice);flexiDupChoice='';if(r)commit(next,`Ficha de ${f.name} lista en Clientes.`);}
 else if(action==='flexi-dup-link'||action==='flexi-dup-new'){flexiDupChoice=action==='flexi-dup-link'?'link':'new';const t=flexiTrigger;flexiTrigger=null;if(t?.isConnected)t.click();else flexiDupChoice='';}
 else if(action==='flexi-delete-confirm'){const next=clone(db);next.flexiForms=(next.flexiForms||[]).filter(f=>f.id!==id);if(commit(next,'Crédito Flexi Cuotas borrado.'))$('modal').close();}
});
document.addEventListener('click',e=>{
 if(e.target.closest?.('[data-monge-bm]')){e.preventDefault();toast('Arrastralo a la barra de favoritos de Chrome. Se usa dentro del formulario de Monge.');return;}
 if(e.target.closest?.('[data-action="monge-copy-bm"]'))copyText(MONGE_BOOKMARKLET);
});
globalThis.__flexiTest={flexiCanvas,flexiAdendaPDF,flexiCalc,mongeData,mongeEncode,mongeMissing};
// La instalación del botón «Llenar Monge» se hace una sola vez: vive en Respaldo y ajustes.
renderSettings=(base=>function(){base();const help=mongeInstallHelp();if(help)$('view-ajustes').insertAdjacentHTML('beforeend',`<div class="card monge-settings" style="margin-top:22px"><div class="card-head"><h2>Botón «Llenar Monge»</h2></div><div class="card-body">${help}</div></div>`);})(renderSettings);
