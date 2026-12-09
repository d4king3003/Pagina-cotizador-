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
