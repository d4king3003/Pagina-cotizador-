/* ---------- Listas de sugerencias (modelo, departamento, municipio…) ----------
   Reemplaza la lista nativa del navegador (datalist), que a veces no se despliega dentro de las ventanas.
   Se abre al tocar el campo, filtra mientras escribís (sin importar tildes) y se elige con clic, flechas y Enter. */
const comboNorm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
let comboBox=null,comboInput=null,comboIndex=-1;
function comboOptions(input){const dl=document.getElementById(input.dataset.combo);return dl?[...dl.options].filter(o=>o.value).map(o=>({v:o.value,l:o.getAttribute('label')||''})):[];}
function comboClose(){comboBox?.remove();comboBox=null;comboInput=null;comboIndex=-1;}
function comboOpen(input,all=false){
 const q=comboNorm(input.value),opts=comboOptions(input);
 let list=all||!q?opts:opts.filter(o=>comboNorm(o.v+' '+o.l).includes(q));
 if(q&&!all){const st=o=>comboNorm(o.v).startsWith(q);list.sort((a,b)=>st(a)===st(b)?0:st(a)?-1:1);}
 list=list.slice(0,80);
 if(!list.length||(list.length===1&&list[0].v===input.value)){comboClose();return;}
 if(!comboBox||comboInput!==input){comboClose();comboBox=document.createElement('div');comboBox.className='combo-list';comboBox.setAttribute('role','listbox');input.closest('.field,label,div')?.append(comboBox);comboInput=input;}
 comboIndex=-1;
 comboBox.innerHTML=list.map(o=>`<button type="button" role="option" data-combo-value="${esc(o.v)}" tabindex="-1">${esc(o.v)}${o.l?`<small>${esc(o.l)}</small>`:''}</button>`).join('');
 const r=input.getBoundingClientRect(),host=comboBox.parentElement.getBoundingClientRect();
 comboBox.style.left=(r.left-host.left)+'px';comboBox.style.top=(r.bottom-host.top+4)+'px';comboBox.style.width=r.width+'px';
}
function comboPick(value){const input=comboInput;if(!input)return;input.value=value;comboClose();input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));input.focus();}
function comboPrepare(input){if(input.dataset.combo||!input.getAttribute('list'))return;input.dataset.combo=input.getAttribute('list');input.removeAttribute('list');input.setAttribute('autocomplete','off');}
document.addEventListener('focusin',e=>{const i=e.target;if(i?.tagName==='INPUT'&&(i.getAttribute('list')||i.dataset.combo)){comboPrepare(i);comboOpen(i,true);}});
document.addEventListener('mousedown',e=>{const b=e.target.closest?.('[data-combo-value]');if(b){e.preventDefault();comboPick(b.dataset.comboValue);return;}
 const i=e.target;if(i?.tagName==='INPUT'&&i.dataset.combo&&document.activeElement===i&&!comboBox)comboOpen(i,true);
 else if(comboBox&&!e.target.closest('.combo-list')&&e.target!==comboInput)comboClose();});
document.addEventListener('input',e=>{const i=e.target;if(i?.dataset?.combo&&e.isTrusted)comboOpen(i);});
document.addEventListener('focusout',e=>{if(e.target===comboInput)setTimeout(()=>{if(document.activeElement!==comboInput)comboClose();},120);});
document.addEventListener('keydown',e=>{
 if(!comboBox||e.target!==comboInput)return;const items=[...comboBox.querySelectorAll('[data-combo-value]')];
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();comboIndex=(comboIndex+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;items.forEach((b,i)=>b.classList.toggle('active',i===comboIndex));items[comboIndex]?.scrollIntoView({block:'nearest'});}
 else if(e.key==='Enter'&&comboIndex>=0){e.preventDefault();comboPick(items[comboIndex].dataset.comboValue);}
 else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();comboClose();}
 else if(e.key==='Tab')comboClose();
},true);
