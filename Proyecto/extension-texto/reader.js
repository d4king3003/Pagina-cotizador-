const $ = id => document.getElementById(id);
let mode = 'text';
function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 2200); }
function paintModes() { document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode))); }
chrome.storage.local.get('mode').then(r => { mode = r.mode || 'text'; paintModes(); });
document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { mode = b.dataset.mode; paintModes(); chrome.storage.local.set({ mode }); }));

// La imagen se pasa a PNG con fondo blanco; las chicas se agrandan y las enormes se achican.
async function prepare(file) {
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { throw new Error('No pude abrir ese archivo como imagen.'); }
  const k = Math.min(3, Math.max(1400 / bmp.width, Math.min(1, 3200 / Math.max(bmp.width, bmp.height))));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}

function card(title, thumb) {
  const li = document.createElement('li');
  li.innerHTML = '<div class="card-top"><img alt="" hidden><div><strong class="name"></strong><div class="meta"></div></div></div><div class="body"><div class="bar"><span></span></div></div>';
  li.querySelector('.name').textContent = title;
  if (thumb) { const im = li.querySelector('img'); im.src = thumb; im.hidden = false; }
  $('results').prepend(li);
  return li;
}
function fill(li, text, id) {
  const found = window.__ctpDetect?.(text) || [];
  const body = li.querySelector('.body');
  body.innerHTML = (found.length ? '<div class="chips"></div>' : '') + '<textarea spellcheck="false" aria-label="Texto leído"></textarea>' +
    `<div class="row"><span class="meta"></span><select aria-label="Traducir a"><option value="es">a español</option><option value="en">a inglés</option></select><button type="button" class="btn" data-tr>Traducir</button><button type="button" class="btn btn-primary" data-copy>Copiar</button></div><div class="tr" hidden></div>`;
  const ta = body.querySelector('textarea'), meta = body.querySelector('.meta'), sel = body.querySelector('select');
  ta.value = text; sel.value = ctpGuessLang(text) === 'es' ? 'en' : 'es';
  for (const f of found) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (f.note ? ' is-warn' : '');
    b.innerHTML = '<small></small><span></span>'; b.querySelector('small').textContent = f.kind + (f.note ? ' · ' + f.note : ''); b.querySelector('span').textContent = f.value;
    b.onclick = async () => { await navigator.clipboard.writeText(f.value); toast(`${f.kind} copiado: ${f.value}`); };
    body.querySelector('.chips').append(b);
  }
  body.querySelector('[data-copy]').onclick = async () => {
    await navigator.clipboard.writeText(ta.value); toast('Copiado. Pegalo con Ctrl+V.');
    if (id) chrome.runtime.sendMessage({ type: 'history-update', id, text: ta.value });
  };
  body.querySelector('[data-tr]').onclick = () => translateInto(body, ta.value, sel.value);
  return body;
}
async function translateInto(body, text, target) {
  const box = body.querySelector('.tr'); box.hidden = false;
  box.innerHTML = '<p>Traduciendo…</p><div class="bar"><span></span></div>';
  // La primera vez Chrome descarga el traductor (necesita internet); después funciona sin conexión
  const slow = setTimeout(() => { const p = box.querySelector('p'); if (p && box.querySelector('.bar')) p.textContent = 'Chrome está preparando el traductor. La primera vez lo descarga de internet: dejá esta pestaña abierta un momento.'; }, 8000);
  try {
    const r = await ctpTranslate(text, target, p => { box.querySelector('p').textContent = `Descargando el traductor de Chrome (solo la primera vez)… ${Math.round(p * 100)} %`; });
    box.innerHTML = `<p></p><textarea spellcheck="false" aria-label="Traducción"></textarea><div class="row"><span class="meta"></span><button type="button" class="btn btn-primary">Copiar traducción</button></div>`;
    box.querySelector('p').textContent = r.same ? `El texto ya está en ${ctpLangs[target]}.` : `Traducido de ${ctpLangs[r.source] || r.source} a ${ctpLangs[target]}. Revisalo: es una traducción automática.`;
    box.querySelector('textarea').value = r.text;
    box.querySelector('button').onclick = async () => { await navigator.clipboard.writeText(box.querySelector('textarea').value); toast('Traducción copiada.'); };
  } catch (err) { box.innerHTML = '<p class="warn"></p>'; box.querySelector('p').textContent = String(err?.message || err); }
  finally { clearTimeout(slow); }
}

async function readFile(file) {
  const li = card(file.name || 'Imagen pegada', URL.createObjectURL(file));
  li.querySelector('.meta').textContent = mode === 'numbers' ? 'Leyendo números y códigos…' : 'Leyendo texto…';
  try {
    const image = await prepare(file);
    const res = await chrome.runtime.sendMessage({ type: 'ocr-file', image, mode, source: 'imagen: ' + (file.name || 'pegada') });
    if (res?.error) throw new Error(res.error);
    if (!res?.text) { li.querySelector('.meta').textContent = 'No encontré texto en esta imagen.'; li.querySelector('.body').remove(); return; }
    li.querySelector('.meta').textContent = 'Listo · guardado en el historial';
    fill(li, res.text, res.id);
  } catch (err) { li.querySelector('.meta').textContent = 'No se pudo leer: ' + (err?.message || err); li.querySelector('.body').remove(); }
}
async function readFiles(files) {
  const list = [...files].filter(f => f.type.startsWith('image/') || /\.bmp$/i.test(f.name));
  if (!list.length) { toast('Eso no es una imagen.'); return; }
  for (const f of list) await readFile(f);
}

$('file').addEventListener('change', e => { readFiles(e.target.files); e.target.value = ''; });
$('drop').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('file').click(); } });
['dragenter', 'dragover'].forEach(t => $('drop').addEventListener(t, e => { e.preventDefault(); $('drop').classList.add('is-over'); }));
['dragleave', 'drop'].forEach(t => $('drop').addEventListener(t, () => $('drop').classList.remove('is-over')));
$('drop').addEventListener('drop', e => { e.preventDefault(); readFiles(e.dataTransfer.files); });
document.addEventListener('paste', e => {
  const files = [...(e.clipboardData?.items || [])].filter(i => i.kind === 'file').map(i => i.getAsFile()).filter(Boolean);
  if (files.length) { e.preventDefault(); readFiles(files); }
});

// Abierto desde «Traducir» en la tarjeta de la página
(async () => {
  const { readerText } = await chrome.storage.session.get('readerText');
  if (!readerText || location.hash !== '#texto') return;
  await chrome.storage.session.remove('readerText');
  const li = card('Texto copiado'); li.querySelector('.meta').textContent = 'Elegí el idioma y tocá Traducir.';
  const body = fill(li, readerText.text, readerText.id);
  if (readerText.translate) {
    // Si Chrome ya tiene el traductor listo, traduce solo; si hay que descargarlo, espera el toque en Traducir
    try {
      const target = body.querySelector('select').value, source = await ctpDetectLang(readerText.text);
      if ('Translator' in self && source !== target && (await Translator.availability({ sourceLanguage: source, targetLanguage: target })) === 'available') translateInto(body, readerText.text, target);
    } catch {}
  }
})();
