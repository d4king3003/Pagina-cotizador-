// Se activa solo al tocar el ícono o con Alt+Shift+T (permiso activeTab): no lee ninguna página por su cuenta.
chrome.action.onClicked.addListener(async tab => {
  try {
    await chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: ['select.css'] });
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['select.js'] });
  } catch {
    // Páginas internas de Chrome y la tienda de extensiones no dejan entrar a ninguna extensión.
    chrome.action.setBadgeText({ tabId: tab.id, text: '✕' });
    chrome.action.setTitle({ tabId: tab.id, title: 'Chrome no deja leer esta página. Probá en otra.' });
    setTimeout(() => chrome.action.setBadgeText({ tabId: tab.id, text: '' }), 2500);
  }
});

let creating = null;
async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument()) return;
  creating ??= chrome.offscreen.createDocument({ url: 'offscreen.html', reasons: ['WORKERS', 'CLIPBOARD'], justification: 'Leer el texto de la captura y copiarlo.' });
  try { await creating; } finally { creating = null; }
}

function blobToDataUrl(blob) {
  return new Promise((ok, bad) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = bad; r.readAsDataURL(blob); });
}

async function crop(dataUrl, rect, viewW) {
  const bmp = await createImageBitmap(await (await fetch(dataUrl)).blob());
  const k = bmp.width / viewW;
  const sx = Math.max(0, Math.round(rect.x * k)), sy = Math.max(0, Math.round(rect.y * k));
  const sw = Math.min(bmp.width - sx, Math.round(rect.w * k)), sh = Math.min(bmp.height - sy, Math.round(rect.h * k));
  // Las letras chicas se leen mejor agrandadas.
  const up = Math.max(1, Math.min(3, 1400 / Math.max(sw, 1)));
  const c = new OffscreenCanvas(Math.round(sw * up), Math.round(sh * up)), g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return blobToDataUrl(await c.convertToBlob({ type: 'image/png' }));
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg.type !== 'region' || !sender.tab) return;
  const tabId = sender.tab.id;
  (async () => {
    try {
      const shot = await chrome.tabs.captureVisibleTab(sender.tab.windowId, { format: 'png' });
      chrome.tabs.sendMessage(tabId, { type: 'reading' });
      const image = await crop(shot, msg.rect, msg.viewW);
      await ensureOffscreen();
      const res = await chrome.runtime.sendMessage({ target: 'offscreen', type: 'ocr', image });
      chrome.tabs.sendMessage(tabId, { type: 'result', text: res?.text || '', copied: !!res?.copied, error: res?.error || '' });
    } catch (err) {
      chrome.tabs.sendMessage(tabId, { type: 'result', text: '', copied: false, error: String(err?.message || err) });
    }
  })();
});
