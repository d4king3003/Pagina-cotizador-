/* ---------- Autorización para consultar en sistemas financieros ----------
   Prepara el mensaje con el nombre del cliente y abre su WhatsApp. La captura es la respuesta real del cliente:
   se pega aquí (Ctrl+V) para descargarla o copiarla. El panel no dibuja chats ni respuestas. */
let authShot=null;
function authShortName(full){
 const w=String(full||'').trim().split(/\s+/).filter(Boolean).map(x=>x.charAt(0).toLocaleUpperCase()+x.slice(1).toLocaleLowerCase());
 if(w.length<=2)return w.join(' ');if(w.length===3)return w[0]+' '+w[2];return w[0]+' '+w[w.length-2];
}
function authText(name,brand){return `Buen día ${name} como ${brand} solicitamos de su permiso para poder verificar sus datos en sistemas financieros.\n\nNos autoriza?`;}
function openCreditAuth(kind,id){
 const f=(kind==='flexi'?db.flexiForms:db.creditForms||[])?.find(x=>x.id===id);if(!f)return;
 const brand=kind==='flexi'?'flexi cuotas':'crediopciones',name=authShortName(f.name),phone=whatsappNumber(f.phone||creditClientOf(f)?.phone||'');
 authShot=null;
 openModal('Autorización del cliente',`<p class="subtext" style="margin:0 0 14px">1. Mandale este mensaje a <strong>${esc(f.name)}</strong>. 2. Cuando responda, tomá la captura del chat y pegala abajo para guardarla o copiarla.</p>
 <div class="field full"><label for="auth-text">Mensaje (podés corregir el nombre)</label><textarea id="auth-text" rows="5" maxlength="1000">${esc(authText(name,brand))}</textarea></div>
 <div class="row-actions" style="margin:12px 0 4px"><button type="button" class="btn" data-auth="copy-text">Copiar mensaje</button><button type="button" class="btn btn-whatsapp" data-auth="whatsapp" data-phone="${esc(phone)}"${phone?'':' disabled title="Sin teléfono guardado"'}>${WA_ICON}Abrir WhatsApp con el mensaje</button></div>
 <p class="section-label">Captura de la respuesta</p>
 <div class="auth-drop" id="auth-drop" tabindex="0" data-name="${esc(f.name)}"><p><strong>Pegá aquí la captura con Ctrl+V</strong><br><span class="subtext">En Windows: Win + Shift + S, marcá el chat (tu mensaje y la respuesta) y pegala aquí. También podés elegir la imagen.</span></p><input type="file" id="auth-file" accept="image/*"></div>
 <div class="row-actions" style="margin-top:12px"><button type="button" class="btn btn-primary" data-auth="download" disabled>Descargar imagen</button><button type="button" class="btn" data-auth="copy-img" disabled>Copiar imagen</button></div>`,'',640);
 setTimeout(()=>$('auth-drop')?.focus(),50);
}
function authSetImage(blob){
 const drop=$('auth-drop');if(!drop||!blob||!/^image\//.test(blob.type))return;
 authShot=blob;const url=URL.createObjectURL(blob);
 drop.classList.add('has-image');drop.querySelector('img')?.remove();drop.insertAdjacentHTML('afterbegin',`<img src="${url}" alt="Captura de la autorización">`);
 document.querySelectorAll('[data-auth=download],[data-auth=copy-img]').forEach(b=>b.disabled=false);
}
async function authPng(){
 if(authShot.type==='image/png')return authShot;
 const img=await createImageBitmap(authShot),c=document.createElement('canvas');c.width=img.width;c.height=img.height;c.getContext('2d').drawImage(img,0,0);
 return await new Promise(r=>c.toBlob(r,'image/png'));
}
document.addEventListener('paste',e=>{
 if(!$('auth-drop')||!$('modal')?.open)return;
 const item=[...(e.clipboardData?.items||[])].find(i=>i.type.startsWith('image/'));
 if(item){e.preventDefault();authSetImage(item.getAsFile());}
});
document.addEventListener('change',e=>{if(e.target.id==='auth-file'&&e.target.files[0])authSetImage(e.target.files[0]);});
document.addEventListener('click',async e=>{
 const open=e.target.closest('[data-action=credit-auth]');
 if(open){openCreditAuth(open.dataset.kind,open.dataset.id);return;}
 const b=e.target.closest('[data-auth]');if(!b)return;
 const text=$('auth-text')?.value||'';
 if(b.dataset.auth==='copy-text'){try{await navigator.clipboard.writeText(text);toast('Mensaje copiado. Pegalo en el chat del cliente.');}catch{toast('No se pudo copiar. Seleccioná el texto y copialo con Ctrl+C.',true);}}
 else if(b.dataset.auth==='whatsapp'){try{await navigator.clipboard.writeText(text);}catch{}
  const w=window.open('https://web.whatsapp.com/send?phone='+b.dataset.phone+'&text='+encodeURIComponent(text),'tvs-whatsapp');
  if(w){try{w.focus();}catch{}toast('Se abrió el chat con el mensaje. Si no aparece escrito, pegalo con Ctrl+V.');}else toast('El navegador bloqueó la ventana. Permití las ventanas emergentes para este archivo.',true);}
 else if(b.dataset.auth==='download'&&authShot){
  const png=await authPng(),name=String($('auth-drop')?.dataset.name||'cliente').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w]+/g,'-').replace(/^-|-$/g,'');
  const a=document.createElement('a');a.href=URL.createObjectURL(png);a.download=`Autorizacion-${name}-${today()}.png`;document.body.append(a);a.click();a.remove();toast('Imagen descargada.');}
 else if(b.dataset.auth==='copy-img'&&authShot){
  try{await navigator.clipboard.write([new ClipboardItem({'image/png':authPng()})]);toast('Imagen copiada. Pegala con Ctrl+V donde la vas a mandar.');}catch{toast('No se pudo copiar la imagen. Usá Descargar imagen.',true);}}
});

/* ---------- Mensajes rápidos al cliente ----------
   Plantillas con el nombre y la moto ya puestos. Se corrigen antes de mandar; el panel solo abre el chat. */
const MSG_TEMPLATES=[
 ['seguimiento','Seguimiento',(n,m,a)=>`Buen día ${n}, le saluda ${a} de TVS Roosevelt San Miguel. ¿Pudo revisar la cotización${m?' de la '+m:''}? Quedo atento a cualquier duda.`],
 ['documentos','Faltan documentos',(n)=>`Buen día ${n}, para continuar con su crédito nos hace falta:\n- \n\n¿Me lo puede enviar por este medio cuando pueda?`],
 ['aprobado','Crédito aprobado',(n,m)=>`¡Buenas noticias, ${n}! Su crédito fue aprobado. ¿Cuándo puede pasar a la agencia para firmar y coordinar la entrega${m?' de su '+m:''}?`],
 ['entrega','Moto lista para entrega',(n,m)=>`Buen día ${n}, su ${m||'moto'} ya está lista para entrega. ¿A qué hora le queda bien pasar por la agencia?`],
];
let msgTarget=null;
function openClientMessages(clientId,credit){
 const c=clientId?client(clientId):null,name=c?.namePending?'':(c?.name||credit?.name||''),model=stock(c?.stockId)?.label||credit?.model||'';
 msgTarget={name:authShortName(name)||'',model:model?model.replace(/^TVS\s+/i,'TVS '):'' ,phone:whatsappNumber(c?.phone||credit?.phone||'')};
 const advisor=String(db.settings.advisor||'').split(' ')[0]||'su asesor';msgTarget.advisor=advisor;
 const first=MSG_TEMPLATES[0];
 openModal('Mensaje para '+(name||'el cliente'),`<div class="msg-tabs" role="tablist">${MSG_TEMPLATES.map(([k,l],i)=>`<button type="button" class="btn btn-small" role="tab" aria-selected="${i===0}" data-msg-template="${k}">${esc(l)}</button>`).join('')}</div>
 <div class="field full" style="margin-top:14px"><label for="msg-text">Mensaje (podés corregirlo antes de mandarlo)</label><textarea id="msg-text" rows="6" maxlength="2000">${esc(first[2](msgTarget.name,msgTarget.model,advisor))}</textarea></div>
 <div class="row-actions" style="margin-top:12px"><button type="button" class="btn" data-msg="copy">Copiar mensaje</button><button type="button" class="btn btn-whatsapp" data-msg="whatsapp"${msgTarget.phone?'':' disabled title="Sin teléfono guardado"'}>${WA_ICON}Abrir WhatsApp con el mensaje</button></div>`,'',620);
}
document.addEventListener('click',async e=>{
 const open=e.target.closest('[data-action=client-messages]');
 if(open){const kind=open.dataset.kind,id=open.dataset.id;
  if(kind==='credit'||kind==='flexi'){const f=(kind==='flexi'?db.flexiForms:db.creditForms||[])?.find(x=>x.id===id);if(f)openClientMessages(creditClientOf(f)?.id,f);}
  else openClientMessages(id);return;}
 const t=e.target.closest('[data-msg-template]');
 if(t&&msgTarget){const tpl=MSG_TEMPLATES.find(x=>x[0]===t.dataset.msgTemplate);$('msg-text').value=tpl[2](msgTarget.name,msgTarget.model,msgTarget.advisor);document.querySelectorAll('[data-msg-template]').forEach(b=>b.setAttribute('aria-selected',b===t));return;}
 const b=e.target.closest('[data-msg]');if(!b)return;const text=$('msg-text')?.value||'';
 try{await navigator.clipboard.writeText(text);}catch{}
 if(b.dataset.msg==='copy')toast('Mensaje copiado. Pegalo en el chat del cliente.');
 else{const w=window.open('https://web.whatsapp.com/send?phone='+msgTarget.phone+'&text='+encodeURIComponent(text),'tvs-whatsapp');if(w){try{w.focus();}catch{}toast('Se abrió el chat con el mensaje. Si no aparece escrito, pegalo con Ctrl+V.');}else toast('El navegador bloqueó la ventana. Permití las ventanas emergentes para este archivo.',true);}
});

/* ---------- Correo de precalificación (plan 7/3) ----------
   Arma un borrador de Outlook (.eml con X-Unsent: 1) con destinatarios, asunto, cuerpo y adjuntos (Buró y DUI en PDF).
   No se envía: Outlook lo abre como correo nuevo para adjuntar la captura de la autorización y tocar Enviar. */
const PRECAL_TO='precalificacion@crediopciones.com',PRECAL_CC='Xiomara.romero@tvs.com.sv';
// Firma de los correos (imagen PNG en base64): va dentro del correo, al final.
const MAIL_SIGNATURE=/*MAIL_SIGNATURE*/'';
const emlB64=bytes=>{let s='';const b=bytes instanceof Uint8Array?bytes:new TextEncoder().encode(bytes);for(let i=0;i<b.length;i+=0x8000)s+=String.fromCharCode(...b.subarray(i,i+0x8000));return btoa(s).replace(/.{76}/g,'$&\r\n');};
// Asunto con tildes: palabras codificadas de máximo ~45 bytes cada una (lo que piden los correos).
function emlWord(t){if(/^[\x20-\x7e]*$/.test(t))return t;const enc=new TextEncoder(),parts=[];let cur='';
 for(const ch of t){if(enc.encode(cur+ch).length>45){parts.push(cur);cur='';}cur+=ch;}if(cur)parts.push(cur);
 return parts.map(x=>'=?UTF-8?B?'+emlB64(x).replace(/\r\n/g,'')+'?=').join('\r\n ');}
const emlFile=n=>String(n).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w .()-]+/g,' ').replace(/\s+/g,' ').trim();
function emlBuild({to,cc,subject,html,files,inline}){
 const bd='----=_TVS_'+Math.random().toString(36).slice(2),rel=bd+'_rel';
 const head=['X-Unsent: 1','To: '+to,'Cc: '+cc,'Subject: '+emlWord(subject),'MIME-Version: 1.0','Content-Type: multipart/mixed; boundary="'+bd+'"','',''].join('\r\n');
 const htmlPart='Content-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n'+emlB64(html)+'\r\n';
 let body='--'+bd+'\r\n';
 if(inline){body+='Content-Type: multipart/related; boundary="'+rel+'"\r\n\r\n--'+rel+'\r\n'+htmlPart+'--'+rel+'\r\nContent-Type: image/png; name="firma.png"\r\nContent-Transfer-Encoding: base64\r\nContent-ID: <'+inline.cid+'>\r\nContent-Disposition: inline; filename="firma.png"\r\n\r\n'+inline.b64.replace(/.{76}/g,'$&\r\n')+'\r\n--'+rel+'--\r\n';}
 else body+=htmlPart;
 for(const f of files){const n=emlFile(f.name);body+='--'+bd+'\r\nContent-Type: application/pdf; name="'+n+'"\r\nContent-Disposition: attachment; filename="'+n+'"\r\nContent-Transfer-Encoding: base64\r\n\r\n'+emlB64(f.bytes)+'\r\n';}
 return head+body+'--'+bd+'--\r\n';
}
async function creditPrecalEmail(id){
 const f=(db.creditForms||[]).find(x=>x.id===id);if(!f)return;
 const name=String(f.name||'').trim().toUpperCase(),files=[],notes=[];
 try{const doc=CREDIT_DOCS.buro[1](f);files.push({name:creditFileName('Buro',f),bytes:new Uint8Array(doc.output('arraybuffer'))});}
 catch(err){notes.push('el Buró ('+(err?.message||'error')+')');}
 let duiOk=false;
 if(typeof duiLoad==='function'){const saved=await duiLoad(duiKey(f.dui));
  if(saved?.front||saved?.back){try{const pdf=await duiPDF(saved.front,saved.back,f.name);files.push({name:duiFileName(f.name),bytes:new Uint8Array(await pdf.arrayBuffer())});duiOk=true;}catch(err){notes.push('el DUI ('+(err?.message||'error')+')');}}}
 if(!duiOk&&!notes.some(n=>n.startsWith('el DUI')))notes.push('el DUI (no hay fotos guardadas: abrí Editar y pegá frente y reverso)');
 const esc2=s=>esc(s);
 const html=`<div style="font-family:Calibri,Arial,sans-serif;font-size:11pt">Buen día estimados, su apoyo con precalificación para plan 7/3.<br><br>Cliente: ${esc2(name)}<br>DUI: ${esc2(f.dui)}<br><br><br>${MAIL_SIGNATURE?'<img src="cid:firma-tvs" width="960" height="211" alt="Daniel Campos · Asesor de ventas · TVS Roosevelt San Miguel" style="display:block;max-width:100%;height:auto">':`Saludos,<br>${esc2(db.settings.advisor||'')}<br>TVS Roosevelt San Miguel`}</div>`;
 const eml=emlBuild({to:PRECAL_TO,cc:PRECAL_CC,subject:`PRECALIFICACION PARA PLAN 7/3 ${name} | TVS ROOSEVELT`,html,files,inline:MAIL_SIGNATURE?{cid:'firma-tvs',b64:MAIL_SIGNATURE}:null});
 download('Precalificacion 7-3 - '+emlFile(name)+'.eml',new Blob([eml],{type:'message/rfc822'}),'message/rfc822');
 if(typeof eventFor==='function'&&f.clientId){const next=clone(db),c=next.clients.find(x=>x.id===f.clientId);if(c){eventFor(c,'Correo de precalificación 7/3 preparado.');commit(next,'');}}
 toast(notes.length?`Correo descargado, pero sin ${notes.join(' ni ')}. Abrilo: se abre en Outlook listo para adjuntar la autorización.`:'Correo listo con el Buró y el DUI. Si no se abrió solo, tocá el archivo descargado: Outlook lo abre como correo nuevo; adjuntá la autorización y tocá Enviar.',!!notes.length);
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-action=credit-precal-email]');if(b)creditPrecalEmail(b.dataset.id);});
