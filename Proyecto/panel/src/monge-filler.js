(async()=>{
/* Llenar Monge: llena la Solicitud electrónica ADQ SV (Microsoft Forms) con los datos del panel.
   Los datos llegan en el enlace (#tvs=…) que abre el panel, o copiados al portapapeles.
   Nunca toca el botón Enviar: al terminar, el vendedor revisa y envía. */
if(!/(^|\.)forms\.(cloud\.microsoft|office\.com)$/.test(location.hostname)){alert('Este botón se usa en la página del formulario de Monge, no aquí.\n\nEn el panel tocá «Monge» en el crédito: se abre el formulario de Monge en otra pestaña. Ahí tocá «Llenar Monge» y se llena solo.');return;}
const K='tvsMonge',sleep=ms=>new Promise(r=>setTimeout(r,ms));
const pick=t=>{const m=String(t||'').match(/tvs=([A-Za-z0-9_-]+)/);return m?m[1]:'';};
let raw=pick(location.hash);
try{if(raw)sessionStorage.setItem(K,raw);else raw=sessionStorage.getItem(K)||'';}catch(e){}
if(!raw){try{raw=pick(await navigator.clipboard.readText());}catch(e){}}
const box=document.getElementById('tvs-monge')||document.body.appendChild(Object.assign(document.createElement('div'),{id:'tvs-monge'}));
box.style.cssText='position:fixed;z-index:99999;left:50%;top:14px;transform:translateX(-50%);max-width:min(560px,92vw);background:#16213e;color:#fff;font:15px/1.4 system-ui,sans-serif;padding:12px 16px;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.3)';
const say=(t,bad)=>{box.style.background=bad?'#9b1c1c':'#16213e';box.textContent=t;};
if(!raw){say('No hay datos del cliente. Abrí este formulario desde el panel con el botón «Monge» del crédito y ahí tocá «Llenar Monge».',true);return;}
let data;try{const b=atob(raw.replace(/-/g,'+').replace(/_/g,'/'));data=JSON.parse(decodeURIComponent(b.split('').map(c=>'%'+c.charCodeAt(0).toString(16).padStart(2,'0')).join('')));}catch(e){say('Los datos del panel no se pudieron leer. Volvé a copiarlos.',true);return;}
const N=s=>String(s??'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]/gi,'').toLowerCase();
const setVal=(el,v,keep)=>{el.focus();const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}));if(!keep)el.blur();};
const fill=async(q,kind,v)=>{
 if(kind==='c'){const radios=[...q.querySelectorAll('input[type=radio],input[type=checkbox]')];const want=N(v);
  const r=radios.find(r=>N(r.value)===want)||radios.find(r=>N(r.value).slice(0,3)===want.slice(0,3)&&want.length>=3);
  if(r){if(!r.checked)r.click();return true;}
  const dd=q.querySelector('[aria-haspopup="listbox"],[role="combobox"],[role="listbox"]');if(!dd)return false;
  const pickOpt=()=>{const opts=[...document.querySelectorAll('[role="option"]')];return opts.find(o=>N(o.innerText)===want)||opts.find(o=>N(o.innerText).slice(0,3)===want.slice(0,3)&&want.length>=3);};
  if(N(dd.innerText)===want)return true;
  dd.click();await sleep(450);const o=pickOpt();if(!o){dd.click();return false;}o.click();await sleep(350);return true;}
 const el=q.querySelector('textarea,input[type=text],input:not([type])');if(!el)return false;
 if(kind==='d'){const [y,m,d]=String(v).split('-').map(Number);const ph=el.getAttribute('placeholder')||'';const t=/M\/d/.test(ph)?`${m}/${d}/${y}`:`${d}/${m}/${y}`;setVal(el,t,true);await sleep(100);el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true}));await sleep(200);el.blur();await sleep(200);return true;}
 setVal(el,String(v));return true;};
const done=new Set(),fails=[];
say('Llenando el formulario de '+(data.n||'cliente')+'…');
for(let page=0;page<20;page++){
 for(let pass=0;pass<3;pass++){
  for(const [id,kind,v] of data.a){if(done.has(id)||v===''||v==null)continue;const q=document.getElementById('QuestionId_'+id)?.closest('[data-automation-id="questionItem"]');if(!q)continue;
   if(await fill(q,kind,v))done.add(id);else if(!fails.includes(id))fails.push(id);await sleep(80);}
  await sleep(400);
 }
 const next=document.querySelector('[data-automation-id="nextButton"]');if(!next)break;
 const mark=[...document.querySelectorAll('[data-automation-id="questionItem"] [id^="QuestionId_"]')].map(e=>e.id).join();
 next.click();await sleep(1500);
 const now=[...document.querySelectorAll('[data-automation-id="questionItem"] [id^="QuestionId_"]')].map(e=>e.id).join();
 if(now===mark){say('Falta algo en esta página (está marcado en rojo). Completalo, tocá Siguiente y volvé a tocar «Llenar Monge».',true);return;}
}
const miss=data.a.filter(([id,k,v])=>v!==''&&v!=null&&!done.has(id)&&!(data.alt||[]).includes(id)).map(a=>a[3]||a[0]);
say(miss.length?'Revisá estos campos, no se pudieron llenar: '+miss.join(', ')+'. Después tocá Enviar.':'Listo. Revisá los datos y tocá Enviar.',miss.length>0);
setTimeout(()=>{if(!miss.length)box.remove();},12000);
})();
