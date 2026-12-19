// Marco para elegir la parte de la pantalla y tarjeta con el texto leído.
(() => {
  if (window.__copiarTexto) { if (!window.__ctpNoStart) window.__copiarTexto.start(window.__ctpMode); window.__ctpNoStart = false; return; }
  let layer = null, box = null, card = null, x0 = 0, y0 = 0, mode = 'text';
  const MODES = { text: 'Texto', numbers: 'Números y códigos' };

  async function start(forced) {
    closeCard(); if (layer) return;
    if (forced) mode = forced;
    else { try { mode = (await chrome.storage.local.get('mode')).mode || 'text'; } catch { mode = 'text'; } }
    layer = document.createElement('div'); layer.className = 'ctp-layer';
    layer.innerHTML = `<div class="ctp-hint"><span>Arrastrá para marcar</span><span class="ctp-modes" role="group" aria-label="Modo de lectura">${Object.entries(MODES).map(([k, l]) => `<button type="button" data-mode="${k}">${l}</button>`).join('')}</span><span class="ctp-esc">Esc cancela</span></div>`;
    box = document.createElement('div'); box.className = 'ctp-box'; layer.append(box);
    document.documentElement.append(layer);
    paintModes();
    layer.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation(); mode = b.dataset.mode; paintModes();
      try { chrome.storage.local.set({ mode }); } catch {}
    }));
    layer.addEventListener('mousedown', down);
    document.addEventListener('keydown', esc, true);
    window.__ctpMode = null;
  }
  function paintModes() { layer?.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode))); }
  function stop() { layer?.remove(); layer = box = null; document.removeEventListener('keydown', esc, true); }
  function esc(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stop(); closeCard(); } }
  function down(e) {
    if (e.button !== 0 || e.target.closest('.ctp-hint')) return; e.preventDefault();
    x0 = e.clientX; y0 = e.clientY; layer.classList.add('is-drawing');
    draw(e); window.addEventListener('mousemove', draw, true); window.addEventListener('mouseup', up, true);
  }
  function rectOf(e) { return { x: Math.min(x0, e.clientX), y: Math.min(y0, e.clientY), w: Math.abs(e.clientX - x0), h: Math.abs(e.clientY - y0) }; }
  function draw(e) { const r = rectOf(e); Object.assign(box.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); }
  function up(e) {
    window.removeEventListener('mousemove', draw, true); window.removeEventListener('mouseup', up, true);
    const r = rectOf(e); stop();
    if (r.w < 6 || r.h < 6) return;
    // Espera a que el marco desaparezca de la pantalla antes de la captura.
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => chrome.runtime.sendMessage({ type: 'region', rect: r, viewW: window.innerWidth, mode }), 30)));
  }

  function closeCard() { card?.remove(); card = null; }
  function showCard(html) {
    if (!card) { card = document.createElement('div'); card.className = 'ctp-card'; document.documentElement.append(card); }
    card.innerHTML = html;
    card.querySelector('[data-close]')?.addEventListener('click', closeCard);
    return card;
  }
  const head = t => `<div class="ctp-head"><strong>${t}</strong><button type="button" data-close aria-label="Cerrar">×</button></div>`;
  async function copyText(text, ta) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch { const old = ta.value; ta.value = text; ta.select(); const ok = document.execCommand('copy'); ta.value = old; return ok; }
  }

  chrome.runtime.onMessage.addListener(msg => {
    if (msg.type === 'reading') showCard(head(msg.mode === 'numbers' ? 'Leyendo números y códigos…' : 'Leyendo texto…') + '<div class="ctp-bar"><span></span></div>');
    if (msg.type !== 'result') return;
    if (msg.error) { showCard(head('No se pudo leer') + `<p class="ctp-note"></p>`).querySelector('.ctp-note').textContent = msg.error; return; }
    if (!msg.text) { showCard(head('No encontré texto') + '<p class="ctp-note">Probá marcando un área más grande o con letras más claras.</p>'); return; }
    const other = msg.mode === 'numbers' ? 'text' : 'numbers';
    const found = (window.__ctpDetect?.(msg.text) || []);
    const c = showCard(head(msg.copied ? 'Texto copiado' : 'Texto leído') +
      (found.length ? '<p class="ctp-label">Datos encontrados · tocá uno para copiar solo ese dato</p><div class="ctp-chips"></div>' : '') +
      '<textarea spellcheck="false" aria-label="Texto leído"></textarea><div class="ctp-actions"><span class="ctp-note"></span><button type="button" data-copy>Copiar todo</button><button type="button" data-again>Marcar otra</button></div>' +
      `<div class="ctp-links"><button type="button" class="ctp-link" data-reread>Releer como ${MODES[other].toLowerCase()}</button><button type="button" class="ctp-link" data-translate>Traducir</button><button type="button" class="ctp-link" data-history>Ver historial</button></div>`);
    const ta = c.querySelector('textarea'), note = c.querySelector('.ctp-note'); ta.value = msg.text;
    note.textContent = msg.copied ? 'Pegalo con Ctrl+V. Podés corregirlo aquí.' : 'Revisalo y tocá Copiar todo.';
    const chips = c.querySelector('.ctp-chips');
    for (const f of found) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ctp-chip' + (f.note ? ' is-warn' : '');
      b.innerHTML = '<small></small><span></span>'; b.querySelector('small').textContent = f.kind + (f.note ? ' · ' + f.note : ''); b.querySelector('span').textContent = f.value;
      if (f.note === 'posible') b.title = 'Corrección sugerida: cambia un número que el lector suele confundir para que el DUI cuadre. Comparalo con el original.';
      else if (f.note) b.title = 'El dígito verificador no cuadra: puede haber un número mal leído.';
      b.addEventListener('click', async () => { note.textContent = (await copyText(f.value, ta)) ? `${f.kind} copiado: ${f.value}` : 'No se pudo copiar.'; });
      chips.append(b);
    }
    c.querySelector('[data-copy]').addEventListener('click', async () => {
      await copyText(ta.value, ta);
      if (msg.id) chrome.runtime.sendMessage({ type: 'history-update', id: msg.id, text: ta.value });
      note.textContent = 'Copiado.';
    });
    c.querySelector('[data-again]').addEventListener('click', () => start());
    c.querySelector('[data-reread]').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'reread', mode: other, id: msg.id }));
    c.querySelector('[data-history]').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'open-history' }));
    c.querySelector('[data-translate]').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'open-reader', id: msg.id, text: ta.value, translate: true }));
  });

  window.__copiarTexto = { start };
  // Con clic derecho sobre una imagen no hace falta marcar: se lee la imagen entera
  if (!window.__ctpNoStart) start(window.__ctpMode);
  window.__ctpNoStart = false;
})();
