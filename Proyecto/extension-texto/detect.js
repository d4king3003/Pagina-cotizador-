// Busca datos útiles en el texto leído: DUI, NIT, teléfono, correo, motor, chasis, placa y otros códigos.
(() => {
  if (window.__ctpDetect) return;
  const FIX = { O: '0', o: '0', Q: '0', D: '0', I: '1', l: '1', '|': '1', S: '5', B: '8' };
  const fixDigits = s => s.replace(/[OoQDIl|SB]/g, c => FIX[c]);
  const realDigits = s => (s.match(/\d/g) || []).length;
  function duiOk(d) {
    let sum = 0; for (let i = 0; i < 8; i++) sum += +d[i] * (9 - i);
    return (10 - (sum % 10)) % 10 === +d[8];
  }
  // Números que el lector suele confundir. Si cambiando uno solo el DUI cuadra, y hay una sola forma, se ofrece.
  const LOOKALIKE = { 0: '869', 1: '704', 2: '7', 3: '85', 4: '1', 5: '638', 6: '580', 7: '12', 8: '0369', 9: '80' };
  function duiRepair(d) {
    const found = new Set();
    for (let i = 0; i < 9; i++) for (const alt of LOOKALIKE[d[i]] || '') {
      const t = d.slice(0, i) + alt + d.slice(i + 1); if (duiOk(t)) found.add(t);
    }
    // Los DUI empiezan con 0: entre las opciones, solo esas
    const zero = [...found].filter(t => t[0] === '0');
    return zero.length === 1 ? zero[0] : '';
  }
  function detect(text) {
    const out = [], seen = new Set();
    const add = (kind, value, note = '') => {
      const key = value.replace(/[\s-]/g, '').toUpperCase();
      if (!value || seen.has(key)) return; seen.add(key); out.push({ kind, value, note });
    };
    const up = text.toUpperCase();

    // DUI: 8 números, guion y 1 número. Se revisa el dígito verificador.
    for (const m of text.matchAll(/(?<![\w-])([0-9OoQDIl|SB]{8})\s?[-–]\s?([0-9OoQDIl|SB])(?![\w-])/g)) {
      const raw = m[1] + m[2]; if (realDigits(raw) < 7) continue;
      const d = fixDigits(raw); add('DUI', d.slice(0, 8) + '-' + d[8], duiOk(d) ? '' : 'revisar');
      if (!duiOk(d)) { const fix = duiRepair(d); if (fix) add('DUI', fix.slice(0, 8) + '-' + fix[8], 'posible'); }
    }
    for (const m of text.matchAll(/(?<![\d-])(\d{9})(?![\d-])/g)) if (duiOk(m[1])) add('DUI', m[1].slice(0, 8) + '-' + m[1][8]);

    // NIT antiguo: 0000-000000-000-0
    for (const m of text.matchAll(/(?<!\d)(\d{4})[-\s](\d{6})[-\s](\d{3})[-\s](\d)(?!\d)/g)) add('NIT', `${m[1]}-${m[2]}-${m[3]}-${m[4]}`);

    // Teléfono de El Salvador: 8 números que empiezan con 2, 6 o 7.
    for (const m of text.matchAll(/(?<![\d-])(?:\+?503[\s-]?)?([267]\d{3})[\s-]?(\d{4})(?![\d]|-\d)/g)) add('Teléfono', m[1] + m[2]);

    for (const m of text.matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g)) add('Correo', m[0].toLowerCase());
    // El lector a veces lee la @ como E, © o (a): se arregla en los correos más comunes.
    for (const m of text.matchAll(/([\w.+-]{3,})\s?(?:E|e|©|\(a\)|@)\s?(gmail|hotmail|yahoo|outlook|icloud|live)\s?\.\s?(com|es|com\.sv)\b/gi))
      add('Correo', `${m[1]}@${m[2]}.${m[3]}`.toLowerCase(), m[0].includes('@') ? '' : 'revisar');

    // Motor y chasis cuando el texto los nombra. En tablas (como SAP) el número puede quedar en la línea de abajo.
    const lines = up.split('\n').map(l => l.trim()).filter(Boolean);
    const LABELS = [['Motor', /MOTOR/], ['Chasis', /CHAS[IÍ]S|\bVIN\b|\bSERIE\b/]];
    const codeAt = s => { const m = s.match(/^\W{0,3}(?:N[ºO°.]*\W{0,3})?([A-Z0-9][A-Z0-9-]{5,})/); return m && realDigits(m[1]) >= 3 ? m[1] : ''; };
    lines.forEach((line, n) => {
      for (const [kind, re] of LABELS) {
        const m = line.match(re); if (!m) continue;
        const value = codeAt(line.slice(m.index + m[0].length)) || (n + 1 < lines.length && !LABELS.some(([, r]) => r.test(lines[n + 1])) ? codeAt(lines[n + 1]) : '');
        if (value) add(kind, value);
      }
    });
    // VIN: 17 letras y números sin I, O ni Q.
    for (const m of up.matchAll(/\b[A-HJ-NPR-Z0-9]{17}\b/g)) if (realDigits(m[0]) >= 4 && /[A-Z].*[A-Z]/.test(m[0])) add('Chasis', m[0]);

    for (const m of up.matchAll(/\b(MB|M|P|C|A)\s?-?\s?(\d{3})[-\s]?(\d{3})\b/g)) add('Placa', `${m[1]}${m[2]}-${m[3]}`);

    // Otros códigos con letras y números (por ejemplo de SAP).
    for (const m of up.matchAll(/\b[A-Z0-9][A-Z0-9-]{5,}[A-Z0-9]\b/g)) {
      const t = m[0]; if (realDigits(t) >= 3 && (t.match(/[A-Z]/g) || []).length >= 2) add('Código', t);
    }
    return out.slice(0, 10);
  }
  window.__ctpDetect = detect;
})();
