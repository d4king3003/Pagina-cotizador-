// Lector de texto (Tesseract) que corre dentro de la extensión, sin internet.
let worker = null;
async function getWorker() {
  if (worker) return worker;
  const base = chrome.runtime.getURL('ocr');
  worker = await Tesseract.createWorker(['spa', 'eng'], 1, {
    workerPath: base + '/worker.min.js', workerBlobURL: false,
    corePath: base + '/tesseract-core-simd-lstm.wasm.js',
    langPath: base, gzip: true, cacheMethod: 'none'
  });
  await worker.setParameters({ preserve_interword_spaces: '1' });
  return worker;
}
function tidy(text) {
  return text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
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
      const w = await getWorker();
      const { data } = await w.recognize(msg.image);
      const text = tidy(data.text || '');
      reply({ text, copied: text ? copy(text) : false });
    } catch (err) {
      worker = null;
      reply({ text: '', copied: false, error: String(err?.message || err) });
    }
  })();
  return true;
});
