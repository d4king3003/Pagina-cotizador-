const $ = id => document.getElementById(id);
let items = [];
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function when(iso) {
  const d = new Date(iso), now = new Date(), day = 864e5;
  const time = d.toLocaleTimeString('es-SV', { hour: 'numeric', minute: '2-digit' });
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (d.getTime() >= start) return 'Hoy ' + time;
  if (d.getTime() >= start - day) return 'Ayer ' + time;
  return d.toLocaleDateString('es-SV', { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' }) + ' ' + time;
}
function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 2200); }
function render() {
  const q = norm($('q').value.trim()), list = q ? items.filter(h => norm(h.text + ' ' + h.host).includes(q)) : items;
  $('list').replaceChildren(...list.map(h => {
    const li = document.createElement('li');
    li.innerHTML = '<pre></pre><div class="row"><span class="meta"></span><button type="button" class="btn" data-tr>Traducir</button><button type="button" class="btn btn-primary" data-copy>Copiar</button><button type="button" class="btn" data-del>Borrar</button></div>';
    li.querySelector('pre').textContent = h.text;
    li.querySelector('.meta').textContent = when(h.at) + (h.host ? ' · ' + h.host : '');
    li.querySelector('[data-copy]').onclick = async () => { await navigator.clipboard.writeText(h.text); toast('Copiado. Pegalo con Ctrl+V.'); };
    li.querySelector('[data-tr]').onclick = () => chrome.runtime.sendMessage({ type: 'open-reader', id: h.id, text: h.text, translate: true });
    li.querySelector('[data-del]').onclick = () => save(items.filter(x => x.id !== h.id));
    return li;
  }));
  $('empty').hidden = list.length > 0;
  $('empty').textContent = items.length ? 'Nada coincide con la búsqueda.' : 'Todavía no hay textos. Usá el ícono de la extensión o Alt+Shift+T para copiar uno.';
  $('clear').disabled = !items.length;
}
async function load() { ({ history: items = [] } = await chrome.storage.local.get('history')); render(); }
function save(next) { return chrome.storage.local.set({ history: next }); }
$('q').addEventListener('input', render);
$('clear').addEventListener('click', () => { if (confirm('¿Borrar todo el historial? No se puede deshacer.')) save([]); });
chrome.storage.onChanged.addListener(ch => { if (ch.history) { items = ch.history.newValue || []; render(); } });
load();
