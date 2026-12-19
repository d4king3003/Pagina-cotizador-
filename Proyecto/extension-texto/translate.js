// Traducción con el traductor que trae Chrome (138 o más nuevo): corre dentro de la compu, sin mandar el texto a internet.
const ctpLangs = { es: 'español', en: 'inglés', pt: 'portugués', fr: 'francés', it: 'italiano', de: 'alemán', zh: 'chino', ja: 'japonés', ko: 'coreano' };
function ctpGuessLang(text) {
  const t = ' ' + text.toLowerCase().replace(/[^a-záéíóúñü]+/g, ' ') + ' ';
  const count = words => words.reduce((n, w) => n + (t.split(' ' + w + ' ').length - 1), 0);
  const es = count(['de', 'la', 'el', 'que', 'y', 'en', 'los', 'del', 'las', 'por', 'con', 'para', 'una', 'es', 'su']) + (/[ñáéíóú¿¡]/.test(t) ? 3 : 0);
  const en = count(['the', 'and', 'of', 'to', 'in', 'is', 'for', 'with', 'on', 'this', 'that', 'you', 'are', 'from', 'your']);
  return en > es ? 'en' : 'es';
}
async function ctpDetectLang(text) {
  try {
    if ('LanguageDetector' in self && (await LanguageDetector.availability()) === 'available') {
      const [top] = await (await LanguageDetector.create()).detect(text);
      if (top && top.confidence > 0.5 && top.detectedLanguage !== 'und') return top.detectedLanguage.split('-')[0];
    }
  } catch {}
  return ctpGuessLang(text);
}
async function ctpTranslate(text, target, onProgress) {
  if (!('Translator' in self)) throw new Error('Este Chrome no trae el traductor integrado. Actualizá Chrome a la versión 138 o más nueva.');
  const source = await ctpDetectLang(text);
  if (source === target) return { text, source, same: true };
  const opts = { sourceLanguage: source, targetLanguage: target };
  if ((await Translator.availability(opts)) === 'unavailable') throw new Error(`Chrome no puede traducir de ${ctpLangs[source] || source} a ${ctpLangs[target] || target}.`);
  const tr = await Translator.create({ ...opts, monitor(m) { m.addEventListener('downloadprogress', e => onProgress?.(e.loaded)); } });
  return { text: await tr.translate(text), source };
}
