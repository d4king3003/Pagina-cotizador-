// Lector de texto (Tesseract) que corre dentro de la extensión, sin internet.
let worker = null;
const CODE_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-/.: ';
async function getWorker() {
  if (worker) return worker;
  const base = chrome.runtime.getURL('ocr');
  worker = await Tesseract.createWorker(['spa', 'eng'], 1, {
    workerPath: base + '/worker.min.js', workerBlobURL: false,
    corePath: base + '/tesseract-core-simd-lstm.wasm.js',
    langPath: base, gzip: true, cacheMethod: 'none'
  });
  return worker;
}
function tidy(text) {
  return text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
// Modo números: en las piezas que son casi todo números, las letras que se confunden pasan a número.
function tidyCodes(text) {
  const fix = { O: '0', Q: '0', D: '0', I: '1', L: '1', Z: '2', S: '5', B: '8', G: '6' };
  return tidy(text).split('\n').map(line => line.replace(/\s{2,}/g, ' ').replace(/[A-Z0-9-]{4,}/g, tok => {
    const digits = (tok.match(/\d/g) || []).length, letters = (tok.match(/[A-Z]/g) || []).length;
    return digits >= 4 && letters <= Math.max(1, Math.floor(digits / 4)) ? tok.replace(/[OQDILZSBG]/g, c => fix[c]) : tok;
  })).join('\n');
}
// Qué tan bien se leyó: letras y números de las palabras que el lector da por seguras
function quality(data) {
  return (data.words || []).filter(w => w.confidence >= 60 && /[A-Za-z0-9ÁÉÍÓÚÑáéíóúñ]{2,}/.test(w.text))
    .reduce((n, w) => n + w.text.replace(/[^A-Za-z0-9ÁÉÍÓÚÑáéíóúñ]/g, '').length, 0);
}
// En la página oculta de la extensión una <img> no termina de cargar: se abre como bitmap
async function loadBitmap(dataUrl) { return createImageBitmap(await (await fetch(dataUrl)).blob()); }
async function rotate(dataUrl, deg) {
  const img = await loadBitmap(dataUrl);
  const c = document.createElement('canvas'), turn = deg % 180 !== 0;
  c.width = turn ? img.height : img.width; c.height = turn ? img.width : img.height;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.translate(c.width / 2, c.height / 2); g.rotate(deg * Math.PI / 180); g.drawImage(img, -img.width / 2, -img.height / 2);
  return { url: c.toDataURL('image/png'), tall: c.height > c.width };
}
// Si el texto viene de lado o de cabeza (fotos de DUI por WhatsApp), se prueba girando y se queda la mejor lectura.
// Devuelve la lectura y la imagen ya derecha.
async function readBestSide(w, image) {
  let best = { data: (await w.recognize(image)).data, url: image }, bestScore = quality(best.data);
  const total = (best.data.text || '').replace(/[^A-Za-z0-9]/g, '').length;
  if (best.data.confidence >= 75 && bestScore >= Math.max(4, total * 0.6)) return best;
  const img = await loadBitmap(image);
  const order = img.height > img.width * 1.15 ? [90, 270, 180] : [180, 90, 270];
  for (const deg of order) {
    const url = (await rotate(image, deg)).url, { data } = await w.recognize(url);
    const score = quality(data);
    if (score > bestScore) { best = { data, url }; bestScore = score; }
    if (data.confidence >= 80 && score >= 8) break;
  }
  return best;
}
function copy(text) {
  const t = document.getElementById('clip');
  t.value = text; t.select();
  return document.execCommand('copy');
}
chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.target !== 'offscreen' || msg.type !== 'ocr') return;
  (async () => {
    try {
      const w = await getWorker(), codes = msg.mode === 'numbers';
      // El giro se elige con lectura normal; el modo números se aplica después, sobre la imagen ya derecha
      await w.setParameters({ tessedit_char_whitelist: '', preserve_interword_spaces: '1' });
      let { data, url } = await readBestSide(w, msg.image);
      if (codes) { await w.setParameters({ tessedit_char_whitelist: CODE_CHARS }); data = (await w.recognize(url)).data; }
      const text = codes ? tidyCodes(data.text || '') : tidy(data.text || '');
      reply({ text, copied: text ? copy(text) : false });
    } catch (err) {
      worker = null;
      reply({ text: '', copied: false, error: String(err?.message || err) });
    }
  })();
  return true;
});
