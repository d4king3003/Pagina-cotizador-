// Se activa solo al tocar el ícono o con los atajos (permiso activeTab): no lee ninguna página por su cuenta.
async function launch(tab, mode) {
  try {
    await chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: ['select.css'] });
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: m => { window.__ctpMode = m; }, args: [mode || null] });
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['detect.js', 'select.js'] });
  } catch {
    // Páginas internas de Chrome y la tienda de extensiones no dejan entrar a ninguna extensión.
    chrome.action.setBadgeText({ tabId: tab.id, text: '✕' });
    chrome.action.setTitle({ tabId: tab.id, title: 'Chrome no deja leer esta página. Probá en otra.' });
    setTimeout(() => chrome.action.setBadgeText({ tabId: tab.id, text: '' }), 2500);
  }
}
chrome.action.onClicked.addListener(tab => launch(tab));
chrome.commands.onCommand.addListener((cmd, tab) => { if (cmd === 'leer-numeros' && tab) launch(tab, 'numbers'); });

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

// Última área marcada por pestaña, para poder releerla en el otro modo.
const lastImage = new Map();
async function read(tabId, url, image, mode, id) {
  chrome.tabs.sendMessage(tabId, { type: 'reading', mode });
  await ensureOffscreen();
  const res = await chrome.runtime.sendMessage({ target: 'offscreen', type: 'ocr', image, mode });
  const text = res?.text || '';
  if (text) { if (id) await updateHistory(id, text); else id = await addHistory(text, url); }
  chrome.tabs.sendMessage(tabId, { type: 'result', text, id: id || '', mode, copied: !!res?.copied, error: res?.error || '' });
}
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg.type === 'open-history') { openHistory(); return; }
  if (msg.type === 'history-update') { updateHistory(msg.id, msg.text); return; }
  if (!sender.tab) return;
  const tabId = sender.tab.id, fail = err => chrome.tabs.sendMessage(tabId, { type: 'result', text: '', copied: false, error: String(err?.message || err) });
  if (msg.type === 'region') (async () => {
    try {
      const shot = await chrome.tabs.captureVisibleTab(sender.tab.windowId, { format: 'png' });
      const image = await crop(shot, msg.rect, msg.viewW);
      lastImage.set(tabId, image);
      await read(tabId, sender.tab.url, image, msg.mode, '');
    } catch (err) { fail(err); }
  })();
  if (msg.type === 'reread') (async () => {
    const image = lastImage.get(tabId);
    if (!image) { fail(new Error('Ya no tengo esa área guardada. Marcala otra vez.')); return; }
    try { await read(tabId, sender.tab.url, image, msg.mode, msg.id); } catch (err) { fail(err); }
  })();
});
chrome.tabs.onRemoved.addListener(id => lastImage.delete(id));

// ---------- Historial: solo en este Chrome (chrome.storage.local), últimos 100 textos ----------
const HISTORY_MAX = 100;
async function addHistory(text, url) {
  let host = ''; try { host = new URL(url).hostname; } catch {}
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const { history = [] } = await chrome.storage.local.get('history');
  history.unshift({ id, text, at: new Date().toISOString(), host });
  await chrome.storage.local.set({ history: history.slice(0, HISTORY_MAX) });
  return id;
}
async function updateHistory(id, text) {
  const { history = [] } = await chrome.storage.local.get('history');
  const item = history.find(h => h.id === id);
  if (item && text.trim() && item.text !== text) { item.text = text; await chrome.storage.local.set({ history }); }
}
function openHistory() { chrome.tabs.create({ url: chrome.runtime.getURL('history.html') }); }
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: 'history', title: 'Ver historial de textos', contexts: ['action'] });
});
chrome.contextMenus.onClicked.addListener(info => { if (info.menuItemId === 'history') openHistory(); });
