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
      await w.setParameters({ tessedit_char_whitelist: codes ? CODE_CHARS : '', preserve_interword_spaces: '1' });
      const { data } = await w.recognize(msg.image);
      const text = codes ? tidyCodes(data.text || '') : tidy(data.text || '');
      reply({ text, copied: text ? copy(text) : false });
    } catch (err) {
      worker = null;
      reply({ text: '', copied: false, error: String(err?.message || err) });
    }
  })();
  return true;
});
