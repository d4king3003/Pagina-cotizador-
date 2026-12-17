/* ---------- Consultas de DUI (Hacienda) y esquelas (Sertracen) ----------
   Esas páginas no se dejan mostrar dentro de otra página y piden captcha, así que se abren
   en su propia ventana con el DUI ya copiado. Las capturas se pegan aquí y salen en una hoja para imprimir. */
const CHK_SITES=[
 ['dgii','Hacienda · DUI como NIT','https://portaldgii.mh.gob.sv/ssc/serviciosinclave/consulta/duinit/'],
 ['esquelas','Sertracen · Esquelas pendientes','https://www.sertracen.com.sv/index.php/esquelas']
];
let chk={name:'',dui:'',clientId:'',active:'dgii',shots:{}};
function openDocChecks(kind,id){
 const f=(kind==='flexi'?db.flexiForms:db.creditForms||[])?.find(x=>x.id===id);if(!f)return;
 chk={name:f.name||'',dui:f.dui||'',clientId:creditClientOf(f)?.id||'',active:'dgii',shots:{}};
 const canCapture=!!navigator.mediaDevices?.getDisplayMedia;
 openModal('Consultas de DUI y esquelas',`<div class="chk-client"><div><strong>${esc(chk.name||'Sin nombre')}</strong><small>DUI ${esc(chk.dui||'—')}</small></div><button type="button" class="btn btn-small" data-chk="copy-dui"${chk.dui?'':' disabled'}>Copiar DUI</button></div>
 <p class="subtext" style="margin:0 0 16px">Tocá <strong>Abrir consulta</strong>: el DUI queda copiado para pegarlo con Ctrl+V. Resolvé el captcha y, con el resultado en pantalla, tomá la captura (Win + Shift + S) y pegala en el cuadro de esa consulta.</p>
 <div class="chk-grid">${CHK_SITES.map(([k,label])=>`<section class="chk-slot${k===chk.active?' is-active':''}" data-chk-slot="${k}" tabindex="0" aria-label="Captura de ${esc(label)}">
  <div class="chk-slot-head"><h3>${esc(label)}</h3><button type="button" class="btn btn-small" data-chk="open" data-site="${k}">Abrir consulta</button></div>
  <div class="chk-drop"><p><strong>Pegá aquí la captura</strong><br><span class="subtext">Tocá este cuadro y pegá con Ctrl+V.</span></p></div>
  <div class="row-actions">${canCapture?`<button type="button" class="btn btn-small" data-chk="capture" data-site="${k}">Capturar ventana</button>`:''}<label class="btn btn-small">Elegir imagen<input type="file" accept="image/*" data-chk-file="${k}" hidden></label><button type="button" class="btn btn-small btn-quiet" data-chk="clear" data-site="${k}" hidden>Quitar</button></div>
 </section>`).join('')}</div>`,
 `<button type="button" class="btn" data-chk="pdf" disabled>Imprimir o descargar PDF</button>`,820);
}
function chkSetActive(k){chk.active=k;document.querySelectorAll('[data-chk-slot]').forEach(s=>s.classList.toggle('is-active',s.dataset.chkSlot===k));}
function chkSet(k,blob){
 const slot=document.querySelector(`[data-chk-slot="${k}"]`);if(!slot||!blob||!/^image\//.test(blob.type))return;
 chk.shots[k]=blob;const drop=slot.querySelector('.chk-drop');
 drop.querySelector('img')?.remove();drop.classList.add('has-image');drop.insertAdjacentHTML('afterbegin',`<img src="${URL.createObjectURL(blob)}" alt="Captura">`);
 slot.querySelector('[data-chk=clear]').hidden=false;chkUpdate();
 const next=CHK_SITES.map(s=>s[0]).find(x=>!chk.shots[x]);if(next)chkSetActive(next);
}
function chkUpdate(){const b=document.querySelector('[data-chk=pdf]');if(b)b.disabled=!Object.keys(chk.shots).length;}
async function chkCapture(k){
 let stream;
 try{stream=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'window'},audio:false});}catch{return;}
 try{
  const v=document.createElement('video');v.muted=true;v.srcObject=stream;await v.play();await new Promise(r=>setTimeout(r,400));
  const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);
  chkSet(k,await new Promise(r=>c.toBlob(r,'image/png')));toast('Captura lista.');
 }catch{toast('No se pudo tomar la captura. Usá Win + Shift + S y pegala.',true);}
 finally{stream.getTracks().forEach(t=>t.stop());}
}
function chkDataUrl(blob){return new Promise((ok,bad)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=bad;r.readAsDataURL(blob);});}
function chkSize(url){return new Promise((ok,bad)=>{const i=new Image();i.onload=()=>ok([i.naturalWidth,i.naturalHeight]);i.onerror=bad;i.src=url;});}
async function chkPdf(){
 const doc=needPDF(),W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight(),M=15;
 doc.setFont('helvetica','bold');doc.setFontSize(14);doc.text('Consultas de documentos',M,M+4);
 doc.setFont('helvetica','normal');doc.setFontSize(10);
 doc.text(`Cliente: ${chk.name||'—'}    DUI: ${chk.dui||'—'}    Fecha: ${fmtDate(today())}`,M,M+11);
 doc.setDrawColor(200);doc.line(M,M+15,W-M,M+15);
 const list=CHK_SITES.filter(([k])=>chk.shots[k]),top=M+21,room=(H-top-M)/list.length;
 let y=top;
 for(const [k,label] of list){
  const url=await chkDataUrl(chk.shots[k]),[iw,ih]=await chkSize(url);
  doc.setFont('helvetica','bold');doc.setFontSize(11);doc.text(label,M,y+4);
  const maxW=W-2*M,maxH=room-12,s=Math.min(maxW/iw,maxH/ih),w=iw*s,h=ih*s;
  doc.addImage(url,/png/.test(chk.shots[k].type)?'PNG':'JPEG',M+(maxW-w)/2,y+7,w,h);
  y+=room;
 }
 const safe=String(chk.name||'cliente').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w]+/g,' ').trim();
 openPdfViewer('Consultas de '+(chk.name||'cliente'),doc.output('blob'),`Consultas DUI y esquelas - ${safe}.pdf`);
 if(chk.clientId){const next=clone(db),c=next.clients.find(x=>x.id===chk.clientId);if(c){eventFor(c,'Consultas de DUI y esquelas listas para imprimir.');commit(next,'');}}
}
document.addEventListener('paste',e=>{
 if(!document.querySelector('[data-chk-slot]')||!$('modal')?.open)return;
 const item=[...(e.clipboardData?.items||[])].find(i=>i.type.startsWith('image/'));
 if(item){e.preventDefault();chkSet(chk.active,item.getAsFile());}
});
document.addEventListener('change',e=>{const k=e.target.dataset?.chkFile;if(k&&e.target.files[0]){chkSet(k,e.target.files[0]);e.target.value='';}});
document.addEventListener('click',async e=>{
 const open=e.target.closest('[data-action=doc-checks]');
 if(open){open.closest('details')?.removeAttribute('open');openDocChecks(open.dataset.kind,open.dataset.id);return;}
 const slot=e.target.closest('[data-chk-slot]');if(slot)chkSetActive(slot.dataset.chkSlot);
 const b=e.target.closest('[data-chk]');if(!b)return;
 const act=b.dataset.chk,k=b.dataset.site;
 if(act==='copy-dui'){try{await navigator.clipboard.writeText(chk.dui);toast('DUI copiado.');}catch{toast('No se pudo copiar el DUI.',true);}}
 else if(act==='open'){
  try{await navigator.clipboard.writeText(chk.dui);}catch{}
  const url=CHK_SITES.find(s=>s[0]===k)[2],w=window.open(url,'tvs-consulta-'+k,'width=1100,height=820');
  if(w){try{w.focus();}catch{}toast('DUI copiado. Pegalo en la consulta con Ctrl+V.');}else toast('El navegador bloqueó la ventana. Permití las ventanas emergentes para este archivo.',true);}
 else if(act==='capture')chkCapture(k);
 else if(act==='clear'){delete chk.shots[k];const s=document.querySelector(`[data-chk-slot="${k}"]`);s.querySelector('.chk-drop img')?.remove();s.querySelector('.chk-drop').classList.remove('has-image');b.hidden=true;chkUpdate();chkSetActive(k);}
 else if(act==='pdf'){try{await chkPdf();}catch(err){toast(err.message||'No se pudo armar el PDF.',true);}}
});
