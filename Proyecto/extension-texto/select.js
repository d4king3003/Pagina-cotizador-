// Marco para elegir la parte de la pantalla y tarjeta con el texto leído.
(() => {
  if (window.__copiarTexto) { window.__copiarTexto.start(); return; }
  let layer = null, box = null, card = null, x0 = 0, y0 = 0;

  function start() {
    closeCard(); if (layer) return;
    layer = document.createElement('div'); layer.className = 'ctp-layer';
    layer.innerHTML = '<div class="ctp-hint">Arrastrá para marcar el texto · Esc para cancelar</div>';
    box = document.createElement('div'); box.className = 'ctp-box'; layer.append(box);
    document.documentElement.append(layer);
    layer.addEventListener('mousedown', down);
    document.addEventListener('keydown', esc, true);
  }
  function stop() { layer?.remove(); layer = box = null; document.removeEventListener('keydown', esc, true); }
  function esc(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stop(); closeCard(); } }
  function down(e) {
    if (e.button !== 0) return; e.preventDefault();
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
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => chrome.runtime.sendMessage({ type: 'region', rect: r, viewW: window.innerWidth }), 30)));
  }

  function closeCard() { card?.remove(); card = null; }
  function showCard(html) {
    if (!card) { card = document.createElement('div'); card.className = 'ctp-card'; document.documentElement.append(card); }
    card.innerHTML = html;
    card.querySelector('[data-close]')?.addEventListener('click', closeCard);
    return card;
  }
  const head = t => `<div class="ctp-head"><strong>${t}</strong><button type="button" data-close aria-label="Cerrar">×</button></div>`;

  chrome.runtime.onMessage.addListener(msg => {
    if (msg.type === 'reading') showCard(head('Leyendo texto…') + '<div class="ctp-bar"><span></span></div>');
    if (msg.type !== 'result') return;
    if (msg.error) { showCard(head('No se pudo leer') + `<p class="ctp-note"></p>`).querySelector('.ctp-note').textContent = msg.error; return; }
    if (!msg.text) { showCard(head('No encontré texto') + '<p class="ctp-note">Probá marcando un área más grande o con letras más claras.</p>'); return; }
    const c = showCard(head(msg.copied ? 'Texto copiado' : 'Texto leído') + '<textarea spellcheck="false"></textarea><div class="ctp-actions"><span class="ctp-note"></span><button type="button" data-copy>Copiar</button><button type="button" data-again>Marcar otra</button></div><button type="button" class="ctp-link" data-history>Ver historial</button>');
    const ta = c.querySelector('textarea'); ta.value = msg.text;
    c.querySelector('.ctp-note').textContent = msg.copied ? 'Pegalo con Ctrl+V. Podés corregirlo aquí.' : 'Revisalo y tocá Copiar.';
    c.querySelector('[data-copy]').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(ta.value); } catch { ta.select(); document.execCommand('copy'); }
      if (msg.id) chrome.runtime.sendMessage({ type: 'history-update', id: msg.id, text: ta.value });
      c.querySelector('.ctp-note').textContent = 'Copiado.';
    });
    c.querySelector('[data-again]').addEventListener('click', start);
    c.querySelector('[data-history]').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'open-history' }));
  });

  window.__copiarTexto = { start };
  start();
})();
