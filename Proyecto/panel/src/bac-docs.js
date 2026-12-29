/* ---------- Crédito BAC (MotoBAC) ----------
   1) Solicitud BAC: el PDF escaneado de 6 hojas con los datos escritos encima, en el mismo lugar donde Daniel los llena.
   2) Cotizador para MotoBAC: carta con la foto de la moto, especificaciones, precio, prima, cuota y monto a financiar.
   3) Características de entrega (cuando el crédito está aprobado): Word o PDF con los datos de la captura de SAP. */
const BAC_ASSETS=/*BAC_ASSETS*/null;
const BAC_TEXT=['creditId','clientId','name','dui','nit','birth','duiExp','phone','phoneWork','phoneHome','email','profession','nationality','birthCountry','duiMunicipio','duiDepartamento','civil','spouse',
 'address','casa','ciudad','municipio','departamento','incomeType','companyType','company','activity','area','jobStart','jobTime','officeAddress','oCasa','oCiudad','oMunicipio','oDepartamento',
 'salary','iva','remesas','autocert','model','year','months','mantis','solicitudDate','asesor','asesorTel','distribuidora','sucursal','nota',
 'ejecutivoBac','quoteTel','tipo','cilindrada','motorSpec','combustible','rendimiento','arranque','transmision','frenoD','frenoT','entrega','incluye','garantia',
 'deliveryDate','motoType','motor','chasis','color','poliza','polizaDate','capacidad'];
const BAC_NUMBERS=['price','down','payment','contado'];
const BAC_REFS=3;// 2 personales y 1 familiar, como en la hoja 3 de la solicitud
const BAC_SPECS=['tipo','cilindrada','motorSpec','combustible','rendimiento','arranque','transmision','frenoD','frenoT','entrega'];
// Especificaciones de la cotización del Excel de MotoBAC; las demás motos se recuerdan del último crédito con ese modelo.
const BAC_SPEC_SEED={'APACHE 160 2V':{tipo:'MOTOCICLETA',cilindrada:'160CC',motorSpec:'4 TIEMPOS',combustible:'GASOLINA',rendimiento:'110 KM/G APROXIMADAMENTE',arranque:'ELECTRICO',transmision:'5 VELOCIDADES',frenoD:'DISCO',frenoT:'TAMBOR'}};
const BAC_SPEC_DEFAULT={tipo:'MOTOCICLETA',motorSpec:'4 TIEMPOS',combustible:'GASOLINA',transmision:'5 VELOCIDADES',entrega:'INMEDIATA'};
const BAC_LABELS={name:'nombre',dui:'DUI',phone:'teléfono celular',model:'moto',year:'año',price:'precio de contado',down:'prima',months:'plazo',payment:'cuota',mantis:'n.º de solicitud Mantis',deliveryDate:'fecha de entrega',motor:'motor',chasis:'chasis',color:'color',poliza:'póliza',polizaDate:'fecha de la póliza'};
const BAC_REQUIRED={solicitud:['name','dui'],cotizador:['model','price','down','months','payment'],caracteristicas:['name','mantis','deliveryDate','model','year','motor','chasis','color','poliza','polizaDate']};
let bacDraft=null,bacDupChoice='',bacTrigger=null;

const bacKey=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/\b(TVS|RTR)\b/g,'').replace(/[^A-Z0-9]/g,'');
function bacBlankRefs(){return Array.from({length:BAC_REFS},()=>({name:'',home:'',cell:'',office:''}));}
function bacLast(){return [...(db.bacForms||[])].sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)))[0];}
function emptyBac(){
 const last=bacLast();
 return {id:'',creditId:'',clientId:'',name:'',dui:'',nit:'',birth:'',duiExp:'',phone:'',phoneWork:'',phoneHome:'',email:'',profession:'EMPLEADO',nationality:'SALVADOREÑO',birthCountry:'EL SALVADOR',duiMunicipio:'',duiDepartamento:'',civil:'',spouse:'',
  address:'',casa:'',ciudad:'',municipio:'',departamento:'',incomeType:'salario',companyType:'',company:'',activity:'',area:'',jobStart:'',jobTime:'',officeAddress:'',oCasa:'',oCiudad:'',oMunicipio:'',oDepartamento:'',
  salary:'',iva:'',remesas:'',autocert:'no',model:'',year:'',months:'36',mantis:'',solicitudDate:today(),
  asesor:last?.asesor||String(db.settings.advisor||'Daniel Campos'),asesorTel:last?.asesorTel||db.settings.phone||'',distribuidora:last?.distribuidora||'TVS MOTOPREMIUM',sucursal:last?.sucursal||'TVS ROOSEVELT',nota:last?.nota??'SE DESPACHARA EN AGENCIA TVS ROOSEVELT SAN MIGUEL',
  ejecutivoBac:last?.ejecutivoBac||'',quoteTel:last?.quoteTel||db.settings.phone||'',...BAC_SPEC_DEFAULT,cilindrada:'',rendimiento:'',arranque:'',frenoD:'',frenoT:'',
  incluye:last?.incluye||'TRAMITE DE PLACAS, TARJETA DE CIRCULACION Y CASCO CERTIFICADO',garantia:last?.garantia||'15 MESES ó 10,000 Kilometros.',
  deliveryDate:'',motoType:'',motor:'',chasis:'',color:'',poliza:'',polizaDate:'',capacidad:'UN ASIENTO PARA DOS PERSONAS',
  price:null,down:null,payment:null,contado:null,refs:bacBlankRefs(),createdAt:'',updatedAt:''};
}
function bacCalc(f){const p=Number(f.price)||0,d=Number(f.down)||0;return {price:p||null,down:f.down===null||f.down===''||f.down===undefined?null:d,finance:p?Math.round((p-d)*100)/100:null};}
// Especificaciones guardadas para el modelo: del último crédito BAC con esa moto, o las del Excel
function bacSpecsFor(model,exceptId=''){
 const k=bacKey(model);if(!k)return null;
 const prev=[...(db.bacForms||[])].filter(f=>f.id!==exceptId&&bacKey(f.model)===k&&f.cilindrada).sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)))[0];
 if(prev)return Object.fromEntries(BAC_SPECS.map(s=>[s,prev[s]||'']));
 const seed=Object.entries(BAC_SPEC_SEED).find(([m])=>k.includes(bacKey(m)));
 return seed?{...BAC_SPEC_DEFAULT,...seed[1]}:null;
}
function validateBacForms(v){
 if(v.bacForms===undefined)return;
 if(!Array.isArray(v.bacForms)||v.bacForms.length>25000)throw new Error('La colección de créditos BAC no es válida.');
 const ids=new Set(),str=(s,max)=>typeof s==='string'&&s.length<=max,num=n=>n===null||n===undefined||(typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e10);
 for(const f of v.bacForms){
  if(!f||typeof f.id!=='string'||!/^[\w-]{1,100}$/.test(f.id)||ids.has(f.id))throw new Error('Hay un crédito BAC sin identificador válido o repetido.');ids.add(f.id);
  if(BAC_TEXT.some(k=>f[k]!==undefined&&!str(f[k],300))||BAC_NUMBERS.some(k=>!num(f[k])))throw new Error('Hay un crédito BAC con datos inválidos.');
  if(f.refs!==undefined&&(!Array.isArray(f.refs)||f.refs.length>BAC_REFS||f.refs.some(r=>!r||['name','home','cell','office'].some(k=>!str(r[k]??'',150)))))throw new Error('Hay un crédito BAC con referencias inválidas.');
 }
}
validateCreditForms=(base=>v=>{base(v);validateBacForms(v);})(validateCreditForms);

/* ---------- Panel: pestañas Solicitud, Cotizador y Características ---------- */
const BAC_PARTS=[
 {id:'solicitud',label:'Solicitud',title:'Solicitud BAC',text:'Datos del cliente, trabajo y referencias. Sale la solicitud de 6 hojas lista para firmar.',add:'+ Nueva solicitud'},
 {id:'cotizador',label:'Cotizador',title:'Cotizador para MotoBAC',text:'La carta que se envía junto con la solicitud: moto, especificaciones, precio, prima y cuota.',add:'+ Nuevo cotizador'},
 {id:'caracteristicas',label:'Características',title:'Características de entrega',text:'Cuando el crédito está aprobado: pegá la captura de SAP y sale el documento en PDF o Word.',add:'+ Nuevas características'}];
let bacPart='solicitud';
function bacDocCell(f,part){
 const miss=bacMissing(part,f);
 return `<td>${miss.length?`<span class="bac-doc is-missing">Faltan ${miss.length}</span><small>${esc(miss.map(k=>BAC_LABELS[k]||k).slice(0,4).join(', '))}${miss.length>4?'…':''}</small>`:`<span class="bac-doc is-ok">${icon('check')}Listo</span>`}</td>`;
}
function bacRows(part,list){
 return list.map(f=>{const c=bacCalc(f),id=esc(f.id),who=`<td><strong>${esc(f.name||'Sin nombre')}</strong><small>${f.dui?'DUI '+esc(f.dui):'Sin DUI'} · ${esc(fmtDate(String(f.updatedAt).slice(0,10)))}${f.mantis?' · Mantis '+esc(f.mantis):''}</small></td>`;
  const moto=`<td>${f.model?esc(f.model):'<span class="subtext">Sin moto</span>'}<small>${f.year?esc(f.year)+' · ':''}${c.price?'$'+creditMoney(c.price):'Sin precio'}</small></td>`;
  const edit=`<button class="btn" data-action="bac-edit" data-part="${part}" data-id="${id}">Editar</button>`;
  if(part==='solicitud')return `<tr>${who}${moto}<td>${c.finance!==null?'$'+creditMoney(c.finance)+`<small>${esc(f.months||'—')} meses${f.payment?' · $'+creditMoney(f.payment):''}</small>`:'—'}</td>${bacDocCell(f,part)}${creditStatusCell(f,'bac')}<td><div class="table-actions credit-pdf-actions">${edit}<button class="btn btn-primary" data-action="bac-solicitud" data-id="${id}">Solicitud</button></div></td></tr>`;
  if(part==='cotizador')return `<tr>${who}${moto}<td>${c.price?'Prima $'+creditMoney(c.down||0):'—'}<small>${f.months?esc(f.months)+' meses':''}${f.payment?' · $'+creditMoney(f.payment):''}</small></td>${bacDocCell(f,part)}<td><div class="table-actions credit-pdf-actions">${edit}<button class="btn btn-primary" data-action="bac-cotizador" data-id="${id}">Cotizador</button></div></td></tr>`;
  return `<tr>${who}<td>${f.model?esc(f.model):'<span class="subtext">Sin moto</span>'}<small>${f.chasis?'Chasis '+esc(f.chasis):'Sin datos de SAP'}</small></td><td>${f.deliveryDate?esc(fmtDate(f.deliveryDate)):'—'}</td>${bacDocCell(f,part)}<td><div class="table-actions credit-pdf-actions">${edit}<button class="btn btn-primary" data-action="bac-car-pdf" data-id="${id}">PDF</button><button class="btn" data-action="bac-car-word" data-id="${id}">${icon('download')}Word</button></div></td></tr>`;
 }).join('');
}
function bacSubPanel(t,list){
 const head={solicitud:'<th>Cliente</th><th>Moto</th><th>A financiar</th><th>Documento</th><th>Estado</th>',cotizador:'<th>Cliente</th><th>Moto</th><th>Crédito</th><th>Documento</th>',caracteristicas:'<th>Cliente</th><th>Moto</th><th>Entrega</th><th>Documento</th>'}[t.id];
 const empty=creditMonth&&(db.bacForms||[]).length?`<div class="empty compact">${icon('document')}<h3>No hay créditos BAC en ${esc(monthLabel(creditMonth))}</h3><p>Cambiá el mes arriba o tocá «Todos los meses».</p></div>`:`<div class="empty compact">${icon('document')}<h3>Todavía no hay ${t.id==='cotizador'?'cotizadores':t.id==='caracteristicas'?'características':'solicitudes'} BAC</h3><p>${esc(t.text)}</p></div>`;
 return `<div class="bac-subpanel" role="tabpanel" id="bacpanel-${t.id}" aria-labelledby="bactab-${t.id}" data-part="${t.id}"${t.id===bacPart?'':' hidden'}><div class="bac-subhead"><div><h3>${esc(t.title)}</h3><p class="subtext">${esc(t.text)}</p></div><button class="btn btn-primary" data-action="bac-new" data-part="${t.id}">${esc(t.add)}</button></div>${list.length?`<div class="table-wrap"><table><thead><tr>${head}<th><span class="sr-only">Acciones</span></th></tr></thead><tbody>${bacRows(t.id,list)}</tbody></table></div>`:empty}</div>`;
}
function bacPanel(){
 const list=[...(db.bacForms||[])].filter(f=>typeof creditInMonth!=='function'||creditInMonth(f)).sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)));
 const tabs=`<div class="ctabs bac-subtabs-wrap"><div class="ctabs-list bac-subtabs" role="tablist" aria-label="Documentos del crédito BAC"><span class="ctabs-ind" aria-hidden="true"></span>${BAC_PARTS.map(t=>`<button type="button" role="tab" id="bactab-${t.id}" data-bac-part="${t.id}" aria-controls="bacpanel-${t.id}" aria-selected="${t.id===bacPart}" tabindex="${t.id===bacPart?0:-1}" class="${t.id===bacPart?'is-active':''}">${esc(t.label)}</button>`).join('')}</div></div>`;
 return `<section class="card credit-panel bac-panel" aria-labelledby="bac-panel-title"><div class="card-head"><div><h2 id="bac-panel-title">Crédito BAC</h2><p class="subtext">MotoBAC · Primero la solicitud y el cotizador; cuando aprueben, las características.</p></div></div>${tabs}${BAC_PARTS.map(t=>bacSubPanel(t,list)).join('')}</section>`;
}
function bacSubShow(part,dir=0){
 const sec=document.querySelector('#view-financieras .bac-panel');if(!sec)return;
 const list=sec.querySelector('.bac-subtabs'),motion=dir&&!(typeof reduceMotion==='function'&&reduceMotion());
 bacPart=part;
 for(const b of list.querySelectorAll('[role="tab"]')){const on=b.dataset.bacPart===part;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;b.classList.toggle('is-active',on);}
 for(const p of sec.querySelectorAll('.bac-subpanel')){const on=p.dataset.part===part;p.hidden=!on;if(on&&motion){p.classList.remove('ctab-enter');p.style.setProperty('--ctab-from',dir>0?'14px':'-14px');void p.offsetWidth;p.classList.add('ctab-enter');}}
 if(typeof creditTabsPlace==='function')creditTabsPlace(list,!!motion);
}
function bacSubGo(part){const order=BAC_PARTS.map(t=>t.id),from=order.indexOf(bacPart),to=order.indexOf(part);if(to<0||part===bacPart)return;bacSubShow(part,to>from?1:-1);}
renderRequests=(base=>function(){base();const view=$('view-financieras');if(!view)return;const del=view.querySelector('.delivery-panel');del?del.insertAdjacentHTML('beforebegin',bacPanel()):view.insertAdjacentHTML('beforeend',bacPanel());
 const list=view.querySelector('.bac-subtabs');if(!list)return;
 // El fondo se ubica cuando la pestaña BAC se ve (escondida mide 0)
 if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(typeof creditTabsPlace==='function')creditTabsPlace(list,false);}).observe(list);
})(renderRequests);
document.addEventListener('click',e=>{const b=e.target.closest?.('.bac-subtabs [role="tab"]');if(b)bacSubGo(b.dataset.bacPart);});
document.addEventListener('keydown',e=>{
 const b=e.target.closest?.('.bac-subtabs [role="tab"]');if(!b)return;
 const all=[...b.parentElement.querySelectorAll('[role="tab"]')],i=all.indexOf(b);
 const j={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:all.length-1}[e.key];if(j===undefined)return;
 e.preventDefault();const t=all[(j+all.length)%all.length];bacSubGo(t.dataset.bacPart);t.focus();
});

/* ---------- Formulario ---------- */
function bIn(label,name,value,opts={}){const {type='text',full=false,hint='',list='',max=200,upper=false,mode='',half=false}=opts;return `<div class="field${full?' full':''}"><label for="bf-${name}">${esc(label)}</label><input id="bf-${name}" name="${name}" type="${type}" value="${esc(value??'')}" maxlength="${max}"${type==='number'?' min="0" step="0.01" inputmode="decimal"':''}${list?` list="${list}"`:''}${mode?` inputmode="${mode}"`:''}${upper?' class="delivery-upper" autocapitalize="characters"':''}>${hint?`<small>${hint}</small>`:''}</div>`;}
function bRadio(label,name,value,opts,full=false){return `<div class="field${full?' full':''}"><span class="field-label">${esc(label)}</span><div class="delivery-sale" role="radiogroup">${opts.map(([v,l])=>`<label><input type="radio" name="${name}" value="${v}"${value===v?' checked':''}> ${esc(l)}</label>`).join('')}</div></div>`;}
function bacRefRows(refs){
 const row=(r,i)=>`<div class="bac-ref"><span class="bac-ref-kind">${i<2?'Personal '+(i+1):'Familiar'}</span><input name="ref-${i}-name" value="${esc(r.name)}" placeholder="Nombre completo" aria-label="Referencia ${i<2?'personal '+(i+1):'familiar'}: nombre" maxlength="150"><input name="ref-${i}-cell" value="${esc(r.cell)}" placeholder="Celular" aria-label="Celular" inputmode="tel" maxlength="40"><input name="ref-${i}-home" value="${esc(r.home)}" placeholder="Tel. casa" aria-label="Teléfono de casa" inputmode="tel" maxlength="40"><input name="ref-${i}-office" value="${esc(r.office)}" placeholder="Tel. oficina" aria-label="Teléfono de oficina" inputmode="tel" maxlength="40"></div>`;
 return `<div class="field full"><span class="field-label">Referencias (todas obligatorias en la solicitud)</span><div class="bac-refs">${refs.map(row).join('')}</div></div>`;
}
function openBacForm(id='',part=bacPart){
 if(!BAC_PARTS.some(t=>t.id===part))part='solicitud';
 const f=id?{...emptyBac(),...(db.bacForms||[]).find(x=>x.id===id)}:emptyBac();
 if(part==='cotizador'&&f.model&&!f.cilindrada){const sp=bacSpecsFor(f.model,f.id);if(sp)for(const k of BAC_SPECS)if(sp[k])f[k]=sp[k];}
 const refs=bacBlankRefs().map((r,i)=>({...r,...(f.refs||[])[i]}));
 bacDraft={id:f.id,part};
 const deps=typeof SV_DEPARTAMENTOS!=='undefined'?SV_DEPARTAMENTOS.map(d=>d.toUpperCase()):[];
 const pick=id&&part!=='solicitud'?'':bacSourcePicker(f,part);
 const who=`<div class="form-grid">${bIn('Nombre del cliente','name',f.name,{full:true,upper:true,max:150})}</div>`;
 const sections={
  solicitud:`${pick}<input type="hidden" name="creditId" value="${esc(f.creditId||'')}">
 <h3 class="section-label">Moto y crédito</h3>
 <div class="form-grid">${bIn('Moto','model',f.model,{list:'bac-models',upper:true,hint:'Elegí la moto del inventario y se ponen el precio y el año.'})}${bIn('Año','year',f.year,{max:10,mode:'numeric'})}
  ${bIn('Precio de contado $','price',f.price,{type:'number'})}${bIn('Prima $','down',f.down,{type:'number'})}
  ${bIn('Plazo en meses','months',f.months,{max:10,mode:'numeric'})}${bIn('Cuota $','payment',f.payment,{type:'number',hint:'La que te da MotoBAC.'})}
  <p class="field full flexi-calc" id="bac-calc" aria-live="polite"></p>
  ${bIn('N.º de solicitud Mantis','mantis',f.mantis,{max:40,hint:'Cuando BAC te lo dé. Sale en la solicitud y en las características.'})}${bIn('Fecha de la solicitud','solicitudDate',f.solicitudDate||today(),{type:'date'})}</div>
 <h3 class="section-label">Cliente</h3>
 <div class="form-grid">${bIn('Nombre completo según DUI','name',f.name,{full:true,upper:true,max:150})}${bIn('DUI','dui',f.dui,{max:40,hint:'9 dígitos; el guion se pone solo'})}${bIn('NIT','nit',f.nit,{max:40,hint:'Vacío = el mismo DUI'})}
  ${bIn('Fecha de nacimiento','birth',f.birth,{type:'date'})}${bIn('Vencimiento del DUI','duiExp',f.duiExp,{type:'date'})}
  ${bIn('Teléfono celular','phone',f.phone,{type:'tel',max:40})}${bIn('Teléfono de oficina','phoneWork',f.phoneWork,{type:'tel',max:40})}${bIn('Teléfono fijo · opcional','phoneHome',f.phoneHome,{type:'tel',max:40})}${bIn('Correo','email',f.email,{type:'email'})}
  ${bIn('Profesión según DUI','profession',f.profession,{upper:true})}${bIn('Nacionalidad','nationality',f.nationality,{upper:true})}${bIn('País de nacimiento','birthCountry',f.birthCountry,{upper:true})}
  ${bIn('Municipio según DUI','duiMunicipio',f.duiMunicipio,{upper:true})}${bIn('Departamento según DUI','duiDepartamento',f.duiDepartamento,{upper:true,list:'bac-deps'})}${bIn('Estado civil','civil',f.civil,{upper:true,list:'bac-civil'})}${bIn('Nombre completo del cónyuge · opcional','spouse',f.spouse,{upper:true,max:150})}</div>
 <h3 class="section-label">Dirección de residencia</h3>
 <div class="form-grid">${bIn('Dirección (barrio o colonia, calle, pasaje…)','address',f.address,{full:true,upper:true,max:300})}${bIn('N.º de casa · opcional','casa',f.casa,{upper:true,max:40})}${bIn('Ciudad o cantón · opcional','ciudad',f.ciudad,{upper:true})}
  ${bIn('Municipio','municipio',f.municipio,{upper:true,hint:'Vacío = el del DUI'})}${bIn('Departamento','departamento',f.departamento,{upper:true,list:'bac-deps',hint:'Vacío = el del DUI'})}</div>
 <h3 class="section-label">Trabajo e ingresos</h3>
 <div class="form-grid">${bRadio('Ingresos percibidos por','incomeType',f.incomeType,[['salario','Salario'],['empresario','Empresario'],['remesas','Remesas']],true)}
  ${bRadio('Tipo de empresa donde labora · opcional','companyType',f.companyType,[['','Sin marcar'],['gobierno','Gobierno'],['planillera','Planillera BAC'],['particular','Particular']],true)}
  ${bIn('Empresa donde labora','company',f.company,{full:true,upper:true,max:200})}${bIn('Actividad económica (según IVAS) · opcional','activity',f.activity,{upper:true})}${bIn('Área o departamento','area',f.area,{upper:true})}
  ${bIn('Fecha de ingreso','jobStart',f.jobStart,{type:'date'})}${bIn('Tiempo laboral','jobTime',f.jobTime,{upper:true,hint:'Ej.: AÑO Y MEDIO'})}
  ${bIn('Dirección de la oficina','officeAddress',f.officeAddress,{full:true,max:300})}${bIn('N.º de casa · opcional','oCasa',f.oCasa,{upper:true,max:40})}${bIn('Ciudad o cantón · opcional','oCiudad',f.oCiudad,{upper:true})}${bIn('Municipio de la oficina','oMunicipio',f.oMunicipio,{upper:true})}${bIn('Departamento de la oficina','oDepartamento',f.oDepartamento,{upper:true,list:'bac-deps'})}
  ${bIn('Salario mensual $','salary',f.salary,{max:20,mode:'decimal'})}${bIn('Declaraciones de IVA $ · opcional','iva',f.iva,{max:20,mode:'decimal'})}${bIn('Remesas $ · opcional','remesas',f.remesas,{max:20,mode:'decimal'})}</div>
 <h3 class="section-label">Referencias</h3>
 <div class="form-grid">${bacRefRows(refs)}${bRadio('¿Contribuye impuesto de renta en otro país? (autocertificación)','autocert',f.autocert,[['no','NO'],['si','SÍ']],true)}</div>
 <h3 class="section-label">Tus datos (solicitud)</h3>
 <div class="form-grid">${bIn('Ejecutivo / vendedor','asesor',f.asesor,{})}${bIn('Teléfono del ejecutivo','asesorTel',f.asesorTel,{type:'tel',max:60})}${bIn('Distribuidora','distribuidora',f.distribuidora,{upper:true})}${bIn('Sucursal','sucursal',f.sucursal,{upper:true})}${bIn('Nota al final de la solicitud','nota',f.nota,{full:true,upper:true,max:200,hint:'Se guardan para el siguiente crédito.'})}</div>
`,
  cotizador:`${pick}<h3 class="section-label">Cliente y moto</h3>${who}<div class="form-grid">${bIn('Fecha de la carta','solicitudDate',f.solicitudDate||today(),{type:'date'})}</div>
 <div class="form-grid">${bIn('Moto','model',f.model,{list:'bac-models',upper:true,hint:'Elegí la moto del inventario y se ponen el precio y el año.'})}${bIn('Año','year',f.year,{max:10,mode:'numeric'})}
  ${bIn('Precio de contado $','price',f.price,{type:'number'})}${bIn('Prima $','down',f.down,{type:'number'})}
  ${bIn('Plazo en meses','months',f.months,{max:10,mode:'numeric'})}${bIn('Cuota $','payment',f.payment,{type:'number',hint:'La que te da MotoBAC.'})}
  <p class="field full flexi-calc" id="bac-calc" aria-live="polite"></p>
</div> <h3 class="section-label">Cotizador para MotoBAC</h3>
 <div class="form-grid">${bIn('Ejecutivo de MotoBAC (a quién va la carta)','ejecutivoBac',f.ejecutivoBac,{upper:true,max:150})}${bIn('Contado especial $ · opcional','contado',f.contado,{type:'number',hint:'Vacío = el precio de contado'})}${bIn('Teléfonos en la firma','quoteTel',f.quoteTel,{max:120,hint:'Ej.: Tel. 2222-2222 ext. 123 ; Móvil 7777-7777'})}
  ${bIn('Tipo','tipo',f.tipo,{upper:true})}${bIn('Cilindrada','cilindrada',f.cilindrada,{upper:true})}${bIn('Motor','motorSpec',f.motorSpec,{upper:true})}${bIn('Combustible','combustible',f.combustible,{upper:true})}${bIn('Rendimiento','rendimiento',f.rendimiento,{upper:true})}${bIn('Arranque','arranque',f.arranque,{upper:true})}${bIn('Transmisión','transmision',f.transmision,{upper:true})}${bIn('Freno delantero','frenoD',f.frenoD,{upper:true})}${bIn('Freno trasero','frenoT',f.frenoT,{upper:true})}${bIn('Entrega (en el cotizador)','entrega',f.entrega,{upper:true})}
  ${bIn('Incluye','incluye',f.incluye,{full:true,upper:true,max:200})}${bIn('Garantía','garantia',f.garantia,{full:true,max:120,hint:'Las especificaciones se recuerdan para el siguiente crédito con la misma moto.'})}</div>
`,
  caracteristicas:`${pick}<h3 class="section-label">Cliente</h3><div class="form-grid">${bIn('Nombre del cliente','name',f.name,{full:true,upper:true,max:150})}${bIn('N.º de solicitud Mantis','mantis',f.mantis,{max:40})}${bIn('Moto','model',f.model,{list:'bac-models',upper:true})}${bIn('Año','year',f.year,{max:10,mode:'numeric'})}</div> <h3 class="section-label">Datos de SAP</h3>
 <div class="delivery-sap" id="bac-sap" tabindex="0" role="button" aria-describedby="bac-sap-help">${icon('document')}<div><strong>Pegá aquí la captura de SAP (Ctrl+V)</strong><span id="bac-sap-help">Se leen motor, chasis, color, año y póliza. También podés tocar para elegir la imagen.</span></div><input type="file" id="bac-sap-file" accept="image/*" hidden></div>
 <p class="delivery-sap-status" id="bac-sap-status" role="status" aria-live="polite" hidden></p>
 <div class="form-grid">${bIn('Fecha de entrega','deliveryDate',f.deliveryDate,{type:'date'})}${bIn('Tipo de moto','motoType',f.motoType,{upper:true,list:'moto-types',hint:'Vacío: DEPORTIVO para Apache y Ronin, TURISMO para las demás.'})}
  ${bIn('Motor','motor',f.motor,{upper:true,max:40})}${bIn('Chasis','chasis',f.chasis,{upper:true,max:40})}${bIn('Color','color',f.color,{upper:true})}${bIn('Póliza','poliza',f.poliza,{max:40})}${bIn('Fecha de la póliza','polizaDate',f.polizaDate,{type:'date'})}${bIn('Capacidad','capacidad',f.capacidad,{upper:true})}</div>
`};
 const body=`<form id="bac-form" class="credit-form delivery-form bac-form" data-part="${part}" novalidate><p class="form-error" id="bac-error" hidden></p>
 ${sections[part]}
 <datalist id="bac-models">${db.stock.filter(s=>s.active!==false).map(s=>`<option value="${esc(s.label)}"></option>`).join('')}</datalist>
 <datalist id="bac-deps">${deps.map(d=>`<option value="${esc(d)}"></option>`).join('')}</datalist>
 <datalist id="bac-civil"><option value="SOLTERO"></option><option value="SOLTERA"></option><option value="CASADO"></option><option value="CASADA"></option><option value="ACOMPAÑADO"></option><option value="ACOMPAÑADA"></option><option value="DIVORCIADO"></option><option value="VIUDO"></option></datalist>
 <datalist id="moto-types"><option value="TURISMO"></option><option value="DEPORTIVO"></option></datalist>
 </form>`;
 const docBtn={solicitud:'<button class="btn" data-action="bac-save-solicitud">Guardar y ver solicitud</button>',cotizador:'<button class="btn" data-action="bac-save-cotizador">Guardar y ver cotizador</button>',caracteristicas:`<button class="btn" data-action="bac-save-car-pdf">Guardar y ver PDF</button><button class="btn" data-action="bac-save-car-word">${icon('download')}Word</button>`}[part];
 const actions=`${id?`<button class="btn btn-quiet modal-delete" data-action="bac-delete" data-id="${esc(id)}">Borrar crédito</button>`:''}<button class="btn" data-close>Cancelar</button>${docBtn}<button class="btn btn-primary" type="submit" form="bac-form">Guardar</button>`;
 const title=BAC_PARTS.find(t=>t.id===part).title;
 openModal((id?'Editar · ':'')+title,body,actions,860);
 bacRefresh();
}
function readBacForm(form){
 const fd=new FormData(form),text=k=>String(fd.get(k)??'').trim().replace(/\s+/g,' ');
 // Solo los campos de este formulario (solicitud, cotizador o características): lo demás del crédito no se toca
 const has=k=>!!form.elements[k];
 const r={};for(const k of BAC_TEXT)if(k!=='clientId'&&has(k))r[k]=text(k);
 for(const k of ['name','model','profession','nationality','birthCountry','duiMunicipio','duiDepartamento','civil','spouse','address','casa','ciudad','municipio','departamento','company','activity','area','jobTime','oCasa','oCiudad','oMunicipio','oDepartamento','distribuidora','sucursal','nota','ejecutivoBac','motoType','motor','chasis','color','capacidad',...BAC_SPECS,'incluye'])if(k in r)r[k]=r[k].toUpperCase();
 if('email' in r)r.email=r.email.toLowerCase();
 if('incomeType' in r&&!['salario','empresario','remesas'].includes(r.incomeType))r.incomeType='';
 if('companyType' in r&&!['gobierno','planillera','particular'].includes(r.companyType))r.companyType='';
 if('autocert' in r)r.autocert=r.autocert==='si'?'si':'no';
 if(has('ref-0-name'))r.refs=bacBlankRefs().map((x,i)=>({name:text(`ref-${i}-name`),home:text(`ref-${i}-home`),cell:text(`ref-${i}-cell`),office:text(`ref-${i}-office`)}));
 for(const k of BAC_NUMBERS.filter(has)){const raw=text(k);r[k]=raw===''?null:Math.round(Number(raw)*100)/100;if(r[k]!==null&&(!Number.isFinite(r[k])||r[k]<0))throw Error({price:'Revisá el precio de contado.',down:'Revisá la prima.',payment:'Revisá la cuota.',contado:'Revisá el contado especial.'}[k]);}
 if(r.price!=null&&r.down!=null&&r.down>r.price)throw Error('La prima no puede ser mayor que el precio.');
 if(r.dui)r.dui=normalizeDUI(r.dui);
 if(r.nit&&/^\d{9}$/.test(r.nit.replace(/\D/g,''))&&!r.nit.includes('-'))r.nit=normalizeDUI(r.nit);
 return r;
}
function bacError(msg){const el=$('bac-error');if(el){el.textContent=msg;el.hidden=!msg;if(msg)el.scrollIntoView({block:'nearest'});}else if(msg)toast(msg,true);}
function bacSyncClient(next,rec,isNew,choice=''){
 if(!String(rec.name||'').trim())return null;
 if(choice==='link'){const m=clientDupMatch(rec,next);if(m)rec.clientId=m.client.id;}
 const r=creditSyncClient(next,rec,isNew,choice==='new'?'new':'','Credito ingresado');
 if(typeof eventFor==='function')eventFor(r.client,isNew?'Crédito BAC ingresado.':'Datos de crédito BAC actualizados.');
 return r;
}
function saveBacForm(){
 const form=$('bac-form');if(!form)return null;
 let rec;try{rec=readBacForm(form);if(!rec.name&&!rec.dui&&!rec.model)throw Error('Escribí el nombre del cliente.');}catch(err){bacError(err.message);return null;}
 const next=clone(db);next.bacForms??=[];const now=new Date().toISOString();
 const old=next.bacForms.find(f=>f.id===bacDraft?.id);
 if(old){Object.assign(old,rec,{updatedAt:now});rec=old;}
 else{const base=emptyBac();delete base.id;rec=Object.assign(base,{id:uid(),createdAt:now,updatedAt:now},rec);next.bacForms.push(rec);bacDraft={...bacDraft,id:rec.id};}
 if(!rec.clientId&&bacDraft?.clientId)rec.clientId=bacDraft.clientId;
 const linked=rec.clientId&&next.clients.some(c=>c.id===rec.clientId);
 if(!linked&&rec.name){const m=bacDupChoice?null:clientDupMatch(rec,next);if(m){bacError('');clientDupConfirm(m,'bac');return null;}}
 bacSyncClient(next,rec,!old,linked?'':bacDupChoice);bacDupChoice='';
 if(!commit(next,old?'Crédito BAC actualizado.':'Crédito BAC guardado.'))return null;
 bacError('');
 return (db.bacForms||[]).find(f=>f.id===rec.id)||rec;
}
function bacRefresh(){
 const form=$('bac-form');if(!form)return;
 const calc=$('bac-calc');if(!calc||!form.price)return;const p=Number(form.price.value)||0,d=Number(form.down?.value)||0;
 if(calc)calc.textContent=p?`Monto a financiar: $${creditMoney(Math.max(0,p-d))}${p?` · prima ${Math.round(d/p*100)}%`:''}`:'Poné el precio y la prima: el monto a financiar se calcula solo.';
}
const bacByDate=l=>[...(l||[])].sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));
function bacSourcePicker(f,part){
 const opt=(v,label,sub)=>`<option value="${v}">${esc(label||'Sin nombre')} · ${esc(sub||'sin moto')}</option>`;
 const bac=bacByDate(db.bacForms).filter(x=>x.id!==f.id),cred=bacByDate(db.creditForms),flexi=bacByDate(db.flexiForms),deliv=bacByDate(db.deliveryForms);
 const linked=new Set([...cred,...flexi,...deliv,...(db.bacForms||[])].map(x=>x.clientId).filter(Boolean));
 const clients=[...(db.clients||[])].filter(c=>!c.archived).sort((a,b)=>String(a.name).localeCompare(String(b.name)));
 const stockLabel=c=>db.stock.find(s=>s.id===c.stockId)?.label||'';
 const groups=[
  bac.length&&`<optgroup label="Crédito BAC ya ingresado (${part==='solicitud'?'abre esa solicitud':'trae todo lo de la solicitud'})">${bac.map(x=>opt('bac:'+esc(x.id),x.name,x.model)).join('')}</optgroup>`,
  cred.length&&`<optgroup label="Crediopciones">${cred.map(x=>opt('credit:'+esc(x.id),x.name,x.model)).join('')}</optgroup>`,
  flexi.length&&`<optgroup label="Monge · Flexi Cuotas">${flexi.map(x=>opt('flexi:'+esc(x.id),x.name,x.model)).join('')}</optgroup>`,
  deliv.length&&`<optgroup label="Entregas de moto">${deliv.map(x=>opt('delivery:'+esc(x.id),x.name,[x.model,x.chasis&&'chasis '+x.chasis].filter(Boolean).join(' · '))).join('')}</optgroup>`,
  clients.length&&`<optgroup label="Clientes registrados">${clients.map(c=>opt('client:'+esc(c.id),c.name,(stockLabel(c)||c.phone||'')+(linked.has(c.id)?' · con crédito':''))).join('')}</optgroup>`].filter(Boolean);
 if(!groups.length)return '';
 const hint=part==='solicitud'?'Se copian los datos que ya tenga: nombre, DUI, teléfonos, dirección, trabajo, referencias, moto, precio, prima y plazo (de una entrega: también motor, chasis, color y póliza).':'Elegí la solicitud BAC del cliente y se traen sus datos; o copiá de otro crédito o cliente.';
 return `<div class="form-grid"><div class="field full"><label for="bf-source">Copiar datos de un cliente · opcional</label><select id="bf-source" data-bac-source="${part}"><option value="">Escribir a mano</option>${groups.join('')}</select><small>${hint} Solo se llenan los campos vacíos.</small></div></div>`;
}
function bacFromFlexi(c){
 const refs=bacBlankRefs(),list=(c.refs||[]).filter(r=>r&&r.name),fam=list.filter(r=>/famil|herman|padre|madre|hij|tí|tio|prim|espos|abuel|cuñad/i.test(r.rel||'')),fr=list.filter(r=>!fam.includes(r));
 [...fr,...fam].slice(0,2).forEach((r,i)=>{refs[i]={name:r.name,home:'',cell:r.phone||'',office:''};});
 if(fam[0])refs[2]={name:fam[0].name,home:'',cell:fam[0].phone||'',office:''};
 const address=[c.colonia,c.address].filter(Boolean).join(', ');
 return {name:c.name||'',dui:c.dui||'',phone:c.phone||'',phoneHome:c.phoneHome||'',phoneWork:c.phoneWork||'',email:c.email||'',address,municipio:c.municipio||'',departamento:c.departamento||'',company:c.company||'',area:c.cargo||'',model:c.model||'',year:String(c.year||''),price:c.price??null,down:c.down??null,months:c.months?String(c.months):'',refs};
}
function bacFromDelivery(d){
 const num=v=>{const n=Number(String(v??'').replace(/[$,\s]/g,''));return v!==''&&v!==null&&v!==undefined&&Number.isFinite(n)?n:null;};
 return {name:d.name||'',dui:d.dui||'',profession:d.occupation||'',duiMunicipio:d.municipio||'',duiDepartamento:d.departamento||'',model:d.model||'',year:String(d.year||''),color:d.color||'',motor:d.motor||'',chasis:d.chasis||'',poliza:d.poliza||'',deliveryDate:d.deliveryDate||'',motoType:d.motoType||'',price:num(d.price),down:num(d.prima),payment:num(d.payment),months:d.months?String(d.months):'',creditId:d.creditId||''};
}
function bacFromClient(c){
 const own=l=>bacByDate(l).find(x=>x.clientId===c.id);
 const merged={},put=d=>{for(const [k,v] of Object.entries(d||{}))if(k==='refs'){merged.refs??=bacBlankRefs();v.forEach((r,i)=>{for(const f of ['name','home','cell','office'])if(r[f]&&!merged.refs[i][f])merged.refs[i][f]=r[f];});}else if(v!==null&&v!==''&&(merged[k]===undefined||merged[k]===''||merged[k]===null))merged[k]=v;};
 const b=own(db.bacForms);if(b){const {id,createdAt,updatedAt,clientId,...rest}=b;put(rest);}
 const cr=own(db.creditForms);if(cr){put(bacFromCredit(cr));merged.creditId??=cr.id;}
 const fl=own(db.flexiForms);if(fl)put(bacFromFlexi(fl));
 const dv=own(db.deliveryForms);if(dv)put(bacFromDelivery(dv));
 const st=db.stock.find(s=>s.id===c.stockId);
 put({name:c.name||'',dui:c.dui||'',phone:c.phone||'',email:c.email||'',model:st?.label||'',year:st?.year||'',price:st?.price??null});
 merged.clientId=c.id;return merged;
}
function bacSourceData(v){
 const [type,id]=String(v).split(/:(.*)/s);
 if(type==='credit'){const c=(db.creditForms||[]).find(x=>x.id===id);return c?{...bacFromCredit(c),creditId:c.id,clientId:c.clientId||''}:null;}
 if(type==='flexi'){const c=(db.flexiForms||[]).find(x=>x.id===id);return c?{...bacFromFlexi(c),clientId:c.clientId||''}:null;}
 if(type==='delivery'){const d=(db.deliveryForms||[]).find(x=>x.id===id);return d?{...bacFromDelivery(d),clientId:d.clientId||''}:null;}
 if(type==='client'){const c=(db.clients||[]).find(x=>x.id===id);return c?bacFromClient(c):null;}
 return null;
}
function bacFillForm(form,data){
 let n=0;const defs=emptyBac(); // lo que trae el formulario por defecto (plazo 36, etc.) sí se reemplaza
 for(const [k,v] of Object.entries(data)){const el=form.elements[k];if(k==='refs'||k==='clientId'||k==='id'||!el||el instanceof RadioNodeList||v===null||v===undefined||v===''||typeof v==='object'||(el.value&&el.value!==String(defs[k]??'')))continue;el.value=String(v);n++;}
 if(data.creditId&&form.elements.creditId&&!form.elements.creditId.value)form.elements.creditId.value=data.creditId;
 (data.refs||[]).forEach((r,i)=>{for(const k of ['name','home','cell','office']){const el=form.elements[`ref-${i}-${k}`];if(el&&r[k]&&!el.value){el.value=r[k];n++;}}});
 if(data.clientId&&bacDraft)bacDraft.clientId=data.clientId;
 form.elements.model?.dispatchEvent(new Event('change',{bubbles:true}));
 return n;
}
function bacFromCredit(c){
 const refs=bacBlankRefs(),fam=(c.famRefs||[]).filter(r=>r.name),fr=(c.friendRefs||[]).filter(r=>r.name);
 [...fr,...fam].slice(0,2).forEach((r,i)=>{refs[i]={name:r.name,home:'',cell:r.phone||'',office:''};});
 if(fam[0])refs[2]={name:fam[0].name,home:'',cell:fam[0].phone||'',office:''};
 return {name:c.name||'',dui:c.dui||'',birth:c.birth||'',phone:c.phone||'',phoneWork:c.workPhone||'',address:c.address||'',company:c.company||'',area:c.position||'',jobStart:c.startDate||'',officeAddress:c.workAddress||'',salary:c.income?String(c.income):'',model:c.model||'',year:String(c.year||''),price:c.price??null,down:c.down??null,months:c.months?String(c.months):'',refs};
}

/* ---------- Ayudas de PDF ---------- */
const bacDMY=(iso,sep='/')=>{const [y,m,d]=String(iso||'').slice(0,10).split('-');return y&&m&&d?[d,m,y].join(sep):'';};
// Montos como en la solicitud: $550, $2,124, $1,924.50
const bacMoney=v=>{if(v===null||v===undefined||v==='')return '';const n=Number(String(v).replace(/[$,\s]/g,''));if(!Number.isFinite(n))return String(v);return '$'+new Intl.NumberFormat('en-US',{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2}).format(n);};
const bacUp=s=>String(s||'').toUpperCase();
function bacMissing(kind,f){return BAC_REQUIRED[kind].filter(k=>f[k]===null||f[k]===undefined||String(f[k]).trim()==='');}
function bacCheck(kind,f,label){
 const miss=bacMissing(kind,f);if(!miss.length)return true;
 const part=kind==='caracteristicas'?'caracteristicas':kind;
 if(!($('modal').open&&$('bac-form')?.dataset.part===part)&&f.id)openBacForm(f.id,part);
 bacError(`Para ${label} faltan: ${miss.map(k=>BAC_LABELS[k]||k).join(', ')}.`);
 const form=$('bac-form');if(form){form.querySelectorAll('.credit-missing').forEach(el=>el.classList.remove('credit-missing'));for(const k of miss)form.elements[k]?.classList.add('credit-missing');form.elements[miss[0]]?.focus({preventScroll:true});}
 toast(`Faltan ${miss.length} ${miss.length===1?'dato':'datos'} para ${label}.`,true);return false;
}
function bacFileName(kind,f,ext){return `${kind} - ${String(f.name||f.dui||'cliente').replace(/[\\/:*?"<>|]+/g,' ').replace(/\s+/g,' ').trim().slice(0,80)} - ${creditDate().replace(/\//g,'-')}.${ext}`;}
function bacJsPDF(format){const J=globalThis.jspdf?.jsPDF;if(!J)throw Error('No se pudo cargar el generador de PDF.');return new J({unit:'pt',format,orientation:'portrait',compress:true});}
function bacImage(src,{jpeg=true,bg='#fff'}={}){
 return new Promise((res,rej)=>{if(!src)return res(null);const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const g=c.getContext('2d');if(bg){g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);}g.drawImage(im,0,0);res({data:c.toDataURL(jpeg?'image/jpeg':'image/png',.92),w:c.width,h:c.height});};im.onerror=()=>rej(Error('No se pudo cargar una imagen.'));im.src=src;});
}

/* ---------- 1) Solicitud BAC ---------- */
// Posiciones medidas en la solicitud que llena Daniel (puntos del PDF). y = línea base del texto.
const BAC_PAGES=[[609.84,790.56],[609.84,791.28],[609.84,792.36],[611.28,789.12],[610.56,790.56],[611.28,791.28]];
function bacSolicitudItems(f){
 const c=bacCalc(f),nit=f.nit||f.dui,mun=f.municipio||f.duiMunicipio,dep=f.departamento||f.duiDepartamento;
 const R=f.refs||[],ref=i=>R[i]||{};
 // [hoja, texto, x, línea base, tamaño, ancho máximo, alineación]
 const T=(p,t,x,y,s=12,w=200,align='left')=>[p,t,x,y,s,w,align];
 const items=[
  T(0,bacDMY(f.solicitudDate||today()),100.1,122.7,14,120),T(0,[ 'TVS',bacUp(f.model).replace(/^TVS\s+/,''),f.year].filter(Boolean).join(' '),335.1,125.4,14,215),
  T(0,bacUp(f.name),183.3,149.2,12,320),T(0,f.dui,75.3,193.3,11,155),T(0,nit,235.6,193.3,11,140),T(0,bacDMY(f.birth),382.3,193.3,11,125),
  T(0,f.phone,120.4,227.6,13,112),T(0,f.phoneWork,282,227.6,13,96),T(0,f.phoneHome,427,227.6,13,80),
  T(0,bacUp(f.company),178.7,303.2,11,330),T(0,bacUp(f.activity),199,331.5,11,310),T(0,bacDMY(f.jobStart),182.6,352.8,12,58),T(0,bacUp(f.jobTime),341,352.8,12,168),
  T(0,bacMoney(f.salary),134.8,411.6,16,95),T(0,bacMoney(f.iva),280,411.6,16,95),T(0,bacMoney(f.remesas),420,411.6,16,85),
  T(0,bacMoney(c.price),121.7,494.1,16,105),T(0,bacMoney(c.down),287.3,494.1,16,90),T(0,c.finance!==null?bacMoney(c.finance):'',382.9,497.5,16,120),
  T(0,bacUp(f.asesor),111.3,721.3,12,205),T(0,bacUp(f.sucursal),340.4,720.6,12,170),
  T(1,f.mantis,172,121.5,11,90),
  T(1,c.finance!==null?bacMoney(c.finance):'',85.1,174.7,12,135),T(1,f.months?`${f.months} meses`:'',225.2,174.7,12,170),T(1,bacMoney(f.payment),402.5,174.7,12,140),
  T(1,bacUp(f.name),191.8,210.9,11,330),
  T(1,nit,84.4,269.6,12,135),T(1,f.dui,224.5,269.6,12,170),T(1,bacDMY(f.duiExp),402.5,269.6,12,140),
  T(1,bacUp(f.profession),84.4,304.3,12,135),T(1,bacUp(f.nationality),224.5,305.6,12,170),T(1,bacUp(f.birthCountry),402.5,305.6,12,140),
  T(1,bacUp(f.duiMunicipio||mun),84.4,342.3,12,135),T(1,bacUp(f.duiDepartamento||dep),225.2,341.6,12,170),T(1,bacUp(f.civil),402.5,341.6,12,140),
  T(1,bacUp(f.spouse),84.4,377.6,12,230),T(1,bacUp(f.email),320.7,377.6,12,222),
  T(1,bacUp(f.address),88,427.4,12,455),
  T(1,bacUp(f.casa),88,464,12,75),T(1,bacUp(f.ciudad),170,464,12,120),T(1,bacUp(mun),294.5,464,12,145),T(1,bacUp(dep),443.8,464,12,100),
  T(1,f.phone,85.1,500,12,135),T(1,f.phoneWork,225.2,500,12,170),T(1,f.phoneHome,402.5,500,12,140),
  T(1,bacUp(f.company),168.2,533.6,11,370),
  T(1,bacUp(f.area),84.4,569.4,12,135),T(1,bacDMY(f.jobStart),270.3,569.1,14,120),T(1,bacUp(f.jobTime),401.9,569.4,12,140),
  T(1,f.officeAddress,88,621.1,12,455),
  T(1,bacUp(f.oCasa),88,656.5,12,75),T(1,bacUp(f.oCiudad),170,656.5,12,120),T(1,bacUp(f.oMunicipio),294.5,656.5,12,145),T(1,bacUp(f.oDepartamento),443.1,656.5,12,100),
  T(2,ref(0).name,85.7,100.1,12,205),T(2,ref(0).home,300,100.1,12,66),T(2,ref(0).cell,369.8,100.1,12,74),T(2,ref(0).office,446,100.1,12,72),
  T(2,ref(1).name,86.4,121.7,12,205),T(2,ref(1).home,300,121.7,12,66),T(2,ref(1).cell,370.5,121.7,12,74),T(2,ref(1).office,446,121.7,12,72),
  T(2,ref(2).name,85.7,155.1,12,205),T(2,ref(2).home,300,155.1,12,66),T(2,ref(2).cell,369.8,155.1,12,74),T(2,ref(2).office,446,155.1,12,72),
  T(2,'X',278.8,f.autocert==='si'?272.5:250.7,12,20),
  T(2,f.asesor,119.8,654.5,12,140),T(2,f.asesorTel,166.9,682.7,12,92),T(2,bacUp(f.distribuidora),344.3,654.5,12,190),T(2,bacUp(f.sucursal),327.9,682.7,12,200),
  T(2,bacUp(f.nota),94.3,730.5,12,430),
  T(3,bacUp(f.name),116.5,126.9,12,315),T(3,nit,96.2,151.8,12,105),T(3,f.dui,300.4,151.8,12,105),
  T(4,bacUp(f.name),136.1,148.4,9,250),T(4,nit,195.1,161.9,10,75),T(4,f.dui,92.9,186.8,10,115),
  T(4,f.mantis,488,70,12,108,'center'),T(5,f.mantis,488,70,12,108,'center')
 ];
 return items.filter(i=>String(i[1]??'').trim());
}
// Cuadros con ✓: ingresos (salario, empresario, remesas) y tipo de empresa (gobierno, planillera, particular)
function bacSolicitudChecks(f){
 const X=[287.3,372.2,448.6],out=[];
 const i=['salario','empresario','remesas'].indexOf(f.incomeType);if(i>=0)out.push([0,X[i],246.2]);
 const j=['gobierno','planillera','particular'].indexOf(f.companyType);if(j>=0)out.push([0,X[j],265.7]);
 return out;
}
function bacSolicitudPDF(f){
 const imgs=BAC_ASSETS?.solicitud;if(!imgs?.length)throw Error('No se encontró la solicitud de BAC.');
 const doc=bacJsPDF(BAC_PAGES[0]),items=bacSolicitudItems(f),checks=bacSolicitudChecks(f);
 BAC_PAGES.forEach(([w,h],p)=>{
  if(p)doc.addPage([w,h],'portrait');
  doc.addImage(imgs[p],'JPEG',0,0,w,h,undefined,'FAST');
  doc.setTextColor(0,0,0);doc.setFont('helvetica','normal');
  for(const [pg,t,x,y,s,maxW,align] of items){if(pg!==p)continue;const txt=String(t);pdfFit(doc,txt,maxW,s,6);doc.text(txt,x,y,{align});}
  doc.setDrawColor(0,0,0);doc.setLineWidth(1.6);doc.setLineCap('round');doc.setLineJoin('round');
  for(const [pg,cx,cy] of checks){if(pg!==p)continue;doc.lines([[4.5,5.5],[10,-13]],cx-6.5,cy+0.5,[1,1],'S',false);}
 });
 return doc.output('blob');
}
function bacOpenSolicitud(f){
 if(!bacCheck('solicitud',f,'la solicitud'))return;
 try{openPdfViewer('Solicitud BAC · '+f.name,bacSolicitudPDF(f),bacFileName('Solicitud BAC',f,'pdf'));}catch(err){toast('No se pudo crear la solicitud. '+err.message,true);}
}

/* ---------- 2) Cotizador para MotoBAC ---------- */
function bacPhotoFor(model){
 const k=bacKey(model).replace(/^TVS/,'');if(!k)return null;
 const list=BAC_ASSETS?.photos||[];
 // La foto del modelo más largo que coincide (APACHE RTR 160 2V REF antes que APACHE RTR 160)
 const norm=s=>bacKey(s).replace(/RTR/g,'');
 const kk=norm(model).replace(/^TVS/,'');
 return list.filter(([label])=>kk.includes(norm(label))||norm(label).includes(kk)).sort((a,b)=>b[0].length-a[0].length)[0]?.[1]||null;
}
function bacQuoteDate(iso){
 const d=new Date(String(iso||today()).slice(0,10)+'T12:00:00');
 const s=new Intl.DateTimeFormat('es-SV',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(d);
 return s.charAt(0).toUpperCase()+s.slice(1);
}
async function bacCotizadorPDF(f){
 const doc=bacJsPDF('letter'),c=bacCalc(f),BLUE=[38,64,122],RED=[221,0,0];
 const [logo,photo]=await Promise.all([bacImage(BAC_ASSETS?.tvsLogo,{jpeg:false,bg:''}).catch(()=>null),bacImage(bacPhotoFor(f.model)).catch(()=>null)]);
 const put=(t,x,y,{size=9,bold=false,color=BLUE,align='left',maxW=0}={})=>{t=String(t??'');if(!t)return;doc.setFont('helvetica',bold?'bold':'normal');doc.setTextColor(...color);if(maxW)pdfFit(doc,t,maxW,size,6);else doc.setFontSize(size);doc.text(t,x,y,{align});};
 put(bacQuoteDate(f.solicitudDate),62,74,{size:8.5});
 if(logo){const w=185,h=w*logo.h/logo.w;doc.addImage(logo.data,'PNG',330,58+Math.max(0,(46-h)/2),w,Math.min(h,46),undefined,'FAST');}
 put('Presente. MOTOBAC',62,126,{size:8.5});
 put(bacUp(f.ejecutivoBac),62,138,{size:10.5,maxW:260});
 put('Deseándole éxitos y bendiciones en sus labores cotidianas.',150,152,{size:8.5});
 put('Por este medio sometemos a su amable consideración, los siguientes precios:',98,164,{size:8.5});
 if(photo){const bw=230,bh=190,s=Math.min(bw/photo.w,bh/photo.h),w=photo.w*s,h=photo.h*s;doc.addImage(photo.data,'JPEG',80+(bw-w)/2,178+(bh-h)/2,w,h,undefined,'FAST');}
 put(bacUp(f.model),352,186,{size:8.5,color:[0,0,0],maxW:190});
 doc.setDrawColor(150,110,190);doc.setLineWidth(.8);doc.roundedRect(354,195,136,22,4,4,'S');
 put('ESPECIFICACIONES',422,210,{size:9.5,color:RED,align:'center'});
 const specs=[['MODELO',bacUp(f.model)],['MARCA','TVS'],['TIPO',f.tipo],['CILINDRADA',f.cilindrada],['AÑO',f.year],['MOTOR',f.motorSpec],['COMBUSTIBLE',f.combustible],['RENDIMIENTO',f.rendimiento],['ARRANQUE',f.arranque],['TRANSMISION',f.transmision],['FRENO DELANTERO',f.frenoD],['FRENO TRASERO',f.frenoT],['FECHA DE ENTREGA',f.entrega]];
 specs.forEach(([l,v],i)=>{const y=232+i*11.8;put(l,352,y,{size:7.6});put(bacUp(v),432,y,{size:7.6,maxW:118});});
 // Precio y crédito
 doc.setDrawColor(240,150,70);doc.setLineWidth(.9);doc.roundedRect(64,386,292,120,14,14,'S');
 put('PRECIO CONTADO',88,397,{size:9});put('$'+creditMoney(c.price||0),97,413,{size:11.5,bold:true,color:[0,0,0]});
 const tx=212,tw=140;doc.setDrawColor(0,0,0);doc.setLineWidth(.6);
 doc.rect(tx,400,tw,16);doc.rect(tx,416,tw*0.57,16);doc.rect(tx+tw*0.57,416,tw*0.43,16);doc.rect(tx,432,tw,16);
 put('PRIMA '+bacMoney(c.down||0),tx+tw/2,411.5,{size:9.5,align:'center'});
 put(String(f.months||''),tx+tw*0.57-3,428,{size:9.5,color:[0,0,0],align:'right'});put(f.payment!==null&&f.payment!==undefined?'$'+creditMoney(f.payment):'',tx+tw-3,428,{size:9.5,color:[0,0,0],align:'right'});
 put('MONTO A FINANCIAR $'+creditMoney(c.finance||0),tx+3,443.5,{size:7.8,maxW:tw-6});
 const contado=f.contado||c.price||0;
 put('CONTADO ESPECIAL',76,444,{size:11,bold:true});put('$'+creditMoney(contado),85,468,{size:17,bold:true,color:RED});
 put('*YA INCLUYE IVA E IMPUESTOS.',76,481,{size:6.5,color:[0,0,0]});
 put('INCLUYE :'+bacUp(f.incluye),86,517,{size:9,maxW:400});put('GARANTIA : '+String(f.garantia||''),159,529,{size:9,maxW:330});
 put(bacUp(f.asesor),293,569,{size:8.5,color:[0,0,0]});put('Asesor de ventas',293,580,{size:7.8,color:[0,0,0]});put('TVS ROOSEVELT SAN MIGUEL',293,591,{size:7.8,color:[0,0,0]});put(f.quoteTel,293,602,{size:7.8,color:[0,0,0],maxW:250});
 return doc.output('blob');
}
async function bacOpenCotizador(f){
 if(!bacCheck('cotizador',f,'el cotizador'))return;
 try{openPdfViewer('Cotizador MotoBAC · '+(f.name||f.model),await bacCotizadorPDF(f),bacFileName('Cotizador MotoBAC',f,'pdf'));}catch(err){toast('No se pudo crear el cotizador. '+err.message,true);}
}

/* ---------- 3) Características de entrega ---------- */
function bacCarValues(f){return {name:bacUp(f.name),solicitud:f.mantis,fecha:bacDMY(f.deliveryDate),model:bacUp(f.model).replace(/^TVS\s+/,''),motoType:typeof deliveryMotoType==='function'?deliveryMotoType(f):bacUp(f.motoType),motor:bacUp(f.motor),chasis:bacUp(f.chasis),color:bacUp(f.color),year:f.year,capacidad:bacUp(f.capacidad||'UN ASIENTO PARA DOS PERSONAS'),poliza:f.poliza,polizaDate:bacDMY(f.polizaDate,'-')};}
function bacCarWord(f){
 const tpl=BAC_ASSETS?.caracteristicas;if(!tpl)throw Error('No se encontró el documento original.');
 const v=bacCarValues(f),dec=new TextDecoder(),enc=new TextEncoder();
 const files=tpl.entries.map(([name,b64,crc,size])=>{if(crc!==undefined)return [name,creditB64(b64),crc,size];let data=creditB64(b64);if(/\.xml$/.test(name)){const t=dec.decode(data);if(t.includes('{{'))data=enc.encode(t.replace(/\{\{(\w+)\}\}/g,(m,k)=>creditXml(v[k]??'')));}return [name,data];});
 return creditZip(files);
}
// Hoja A4 compuesta con la misma distribución del Word (Verdana 13 → Helvetica)
function bacCarPDF(f){
 const doc=bacJsPDF('a4'),v=bacCarValues(f);
 const put=(t,x,y,{size=12.5,bold=false,align='left',maxW=0}={})=>{t=String(t??'');doc.setFont('helvetica',bold?'bold':'normal');doc.setTextColor(0,0,0);if(maxW)pdfFit(doc,t,maxW,size,6);else doc.setFontSize(size);doc.text(t,x,y,{align});};
 if(BAC_ASSETS?.carLogo)doc.addImage(BAC_ASSETS.carLogo,'PNG',0.5,8.9,133.4,61.9,undefined,'FAST');
 put('CARACTERISTICAS DE ENTREGA DE MOTOCICLETA',301,113,{size:17,bold:true,align:'center',maxW:500});
 // Filas DE y FECHA sombreadas, como en el Word
 doc.setFillColor(217,217,217);doc.setDrawColor(0,0,0);doc.setLineWidth(.6);
 doc.rect(30,131.5,440,17,'FD');doc.rect(30,198,440,17,'FD');
 put('DE',35.5,144.6);put(':',106.4,144.6);put('TVS ROOSEVELT SAN MIGUEL',141.8,144.6,{bold:true});
 put('PARA',35.5,162.1);put(':',106.4,162.1);put('MOTO/BAC',141.8,162.1,{bold:true});
 put('CLIENTE',35.5,177.9);put(':',99.5,177.9);put(v.name,116,177.9,{bold:true,maxW:440});
 put('SOLICITUD #',35.5,193.6,{size:9.5,bold:true});put(':',98.4,193.6);put(v.solicitud,115,193.6,{bold:true,maxW:300});
 put('FECHA',35.5,211.1);put(':',106.4,211.1);put(v.fecha,113.7,211.1);
 doc.setFont('helvetica','normal');doc.setFontSize(12.5);
 doc.text(doc.splitTextToSize('En esta fecha estamos entregando una Motocicleta nueva, la cual ha comprado y que tiene las siguientes características:',527),35.5,260.1,{lineHeightFactor:1.26});
 const rows=[['MARCA','TVS'],['MODELO',v.model],['TIPO',v.motoType],['MOTOR',v.motor],['CHASIS',v.chasis],['COLOR',v.color],['COMBUSTIBLE','GASOLINA'],['AÑO',v.year],['CAPACIDAD',v.capacidad],['POLIZA',v.poliza],['FECHA POLIZA',v.polizaDate]];
 rows.forEach(([l,val],i)=>{const y=323.1+i*15.75;put(l,40.95,y,{bold:true});put(':',173.95,y);put(val,189.95,y,{maxW:370});});
 doc.setFont('helvetica','normal');doc.setFontSize(12.5);
 doc.text(doc.splitTextToSize('El cliente acepta la entrega de la dicha unidad ya que se está entregando en perfecto estado y en óptimo funcionamiento',531),35.5,543.6,{lineHeightFactor:1.26});
 [['Casco',212.5],['Kit de herramientas',212.5],['2 llaves',212.5],['Hoja de garantía',177.1]].forEach(([l,x],i)=>{const y=606.6+i*15.75;put(l,35.5,y);put('SI',x,y);});
 put('CENTRAL AMERICANA DE DISTRIBUCION S.A DE C.V',566.9,798,{size:9.5,bold:true,align:'right'});
 put('Boulevard Venezuela Bo. Santa Anita # 1155  San Salvador',566.9,811,{size:8.5,align:'right'});
 put('Telf.: 2271-3779',566.9,823,{size:8.5,align:'right'});
 return doc.output('blob');
}
function bacOpenCar(f,word=false){
 if(!bacCheck('caracteristicas',f,'las características'))return;
 try{
  if(word){download(bacFileName('Caracteristicas BAC',f,'docx'),bacCarWord(f),'application/vnd.openxmlformats-officedocument.wordprocessingml.document');toast('Características descargadas en Word.');}
  else openPdfViewer('Características de entrega · '+f.name,bacCarPDF(f),bacFileName('Caracteristicas BAC',f,'pdf'));
 }catch(err){toast('No se pudieron crear las características. '+err.message,true);}
}

/* ---------- Captura de SAP ---------- */
function bacApplySAP(found,status){
 const form=$('bac-form');if(!form)return;
 const keys=Object.keys(found).filter(k=>form.elements[k]);
 if(!keys.length){status('No encontré motor, chasis ni póliza. Revisá que la captura muestre las Características, o escribilos a mano.',true);return;}
 for(const k of keys){form.elements[k].value=found[k];form.elements[k].classList.add('delivery-filled');}
 const warn=found.chasis&&found.chasis.length!==17?' El chasis no tiene 17 caracteres: revisalo.':'';
 status(`Listo: ${keys.map(k=>BAC_LABELS[k]||k).join(', ')}. Revisá que estén bien.${warn}`,!!warn);
}
async function bacSAPInput(dt){
 const box=$('bac-sap-status'),status=(msg,bad=false)=>{if(box){box.textContent=msg;box.hidden=false;box.classList.toggle('bad',!!bad);}};
 const file=[...(dt?.files||[])].find(f=>f.type.startsWith('image/'))||[...(dt?.items||[])].map(i=>i.kind==='file'&&i.type.startsWith('image/')?i.getAsFile():null).find(Boolean);
 try{
  if(file){bacApplySAP(parseSAP(await deliveryReadImage(file,status)),status);return;}
  const text=dt?.getData?.('text/plain');if(text)bacApplySAP(parseSAP(text),status);
 }catch(err){status('No se pudo leer la captura: '+(err?.message||err)+'. Escribí los datos a mano.',true);}
}

/* ---------- Eventos ---------- */
document.addEventListener('input',e=>{if(e.target.closest?.('#bac-form'))bacRefresh();});
document.addEventListener('change',e=>{
 const form=e.target.closest?.('#bac-form');if(!form)return;
 if(e.target.name==='creditId'&&e.target.value){const c=(db.creditForms||[]).find(x=>x.id===e.target.value);if(c){const data=bacFromCredit(c);for(const [k,v] of Object.entries(data))if(k!=='refs'&&form.elements[k]&&v!==null&&v!==''&&!form.elements[k].value)form.elements[k].value=v;
  data.refs.forEach((r,i)=>{for(const k of ['name','home','cell','office']){const el=form.elements[`ref-${i}-${k}`];if(el&&r[k]&&!el.value)el.value=r[k];}});}}
 if(e.target.matches?.('[data-bac-source]')){const v=e.target.value,part=e.target.dataset.bacSource;if(!v)return;
  if(v.startsWith('bac:'))return openBacForm(v.slice(4),part);
  const data=bacSourceData(v);if(!data)return;const n=bacFillForm(form,data);bacRefresh();toast(n?`Se copiaron ${n} ${n===1?'dato':'datos'}. Revisá y completá lo que falta.`:'Ese cliente no tiene datos nuevos para copiar.');return;}
 if(e.target.name==='dui'&&form.nit&&!form.nit.value&&e.target.value.replace(/\D/g,'').length===9)form.nit.value=normalizeDUI(e.target.value);
 if(e.target.name==='model'){
  const s=db.stock.find(s=>s.label.toUpperCase()===e.target.value.trim().toUpperCase());if(s){if(s.price&&form.price&&!form.price.value)form.price.value=s.price;if(s.year&&form.year&&!form.year.value)form.year.value=s.year;}
  const sp=bacSpecsFor(e.target.value,bacDraft?.id);if(sp)for(const k of BAC_SPECS)if(sp[k]&&form.elements[k]&&!form.elements[k].value)form.elements[k].value=sp[k];
 }
 bacRefresh();
});
document.addEventListener('paste',e=>{if(!$('bac-form'))return;const inSap=e.target.closest?.('#bac-sap');const hasImage=[...(e.clipboardData?.items||[])].some(i=>i.kind==='file'&&i.type.startsWith('image/'));if(hasImage||inSap){e.preventDefault();bacSAPInput(e.clipboardData);}});
document.addEventListener('dragover',e=>{const b=e.target.closest?.('#bac-sap');if(b){e.preventDefault();b.classList.add('drag');}});
document.addEventListener('dragleave',e=>{e.target.closest?.('#bac-sap')?.classList.remove('drag');});
document.addEventListener('drop',e=>{const b=e.target.closest?.('#bac-sap');if(!b)return;e.preventDefault();b.classList.remove('drag');bacSAPInput(e.dataTransfer);});
document.addEventListener('keydown',e=>{if(e.target.id==='bac-sap'&&(e.key==='Enter'||e.key===' ')){e.preventDefault();$('bac-sap-file')?.click();}});
document.addEventListener('click',e=>{if(e.target.closest?.('#bac-sap')&&e.target.id!=='bac-sap-file')$('bac-sap-file')?.click();});
document.addEventListener('change',e=>{if(e.target.id==='bac-sap-file'&&e.target.files?.[0]){bacSAPInput({files:e.target.files});e.target.value='';}});
document.addEventListener('click',e=>{const b=e.target.closest?.('#modal [data-action^="bac-save"],#modal button[form="bac-form"]');if(b)bacTrigger=b;},true);
document.addEventListener('submit',e=>{if(e.target.id!=='bac-form')return;e.preventDefault();if(saveBacForm())$('modal').close();});
document.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-action^="bac-"]');if(!b)return;
 const action=b.dataset.action,id=b.dataset.id,rec=()=>(db.bacForms||[]).find(f=>f.id===id);
 const run=(f,what)=>{if(!f)return;if(what==='solicitud')bacOpenSolicitud(f);else if(what==='cotizador')bacOpenCotizador(f);else if(what==='car-pdf')bacOpenCar(f);else if(what==='car-word')bacOpenCar(f,true);};
 if(action==='bac-new')openBacForm('',b.dataset.part);
 else if(action==='bac-edit')openBacForm(id,b.dataset.part);
 else if(['bac-solicitud','bac-cotizador','bac-car-pdf','bac-car-word'].includes(action))run(rec(),action.slice(4));
 else if(action.startsWith('bac-save-')){const f=saveBacForm();if(f)run(f,action.slice(9));}
 else if(action==='bac-delete'){const f=rec();if(f)openModal('Borrar crédito BAC',`<p>¿Borrar el crédito BAC de <strong>${esc(f.name||f.dui)}</strong>? No se puede deshacer.</p>`,`<button class="btn" data-close>Cancelar</button><button class="btn btn-danger" data-action="bac-delete-confirm" data-id="${esc(f.id)}">Borrar</button>`,460);}
 else if(action==='bac-delete-confirm'){const next=clone(db);next.bacForms=(next.bacForms||[]).filter(f=>f.id!==id);if(commit(next,'Crédito BAC borrado.'))$('modal').close();}
 else if(action==='bac-dup-link'||action==='bac-dup-new'){bacDupChoice=action==='bac-dup-link'?'link':'new';const t=bacTrigger;bacTrigger=null;if(t?.isConnected)t.click();else bacDupChoice='';}
});
globalThis.__bacTest={bacSolicitudPDF,bacCotizadorPDF,bacCarPDF,bacCarWord,bacSolicitudItems,bacPhotoFor};
