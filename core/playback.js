/* CineNova Studio v6: zero-dependency validation of licensed HTML5 streams and subtitles. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CineNovaPlayback = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const types = new Set(['video/mp4', 'video/webm', 'video/ogg', 'application/vnd.apple.mpegurl', 'application/x-mpegURL']);
  const MAX_ENTRIES = 1200;
  const MAX_SOURCES = 8;
  const MAX_CAPTIONS = 12;
  const languages = { es: 'Español', en: 'English', pt: 'Português', fr: 'Français', de: 'Deutsch', it: 'Italiano' };
  function safeUrl(value) {
    if (typeof value !== 'string' || value.length > 2048) return '';
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password && !url.hash ? url.href : '';
    } catch { return ''; }
  }
  function plainText(value, max = 80) { return typeof value === 'string' ? value.trim().replace(/[<>\x00-\x1f]/g, '').slice(0, max) : ''; }
  function validContentKey(key) { return /^(?:movie:[1-9]\d{0,14}|tv:[1-9]\d{0,14}:[1-9]\d{0,3}:[1-9]\d{0,4})$/.test(key); }
  function normalizedCaption(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const url = safeUrl(raw.url);
    const lang = plainText(raw.lang, 10).toLowerCase();
    if (!url || !/^[a-z]{2}(?:-[a-z]{2})?$/.test(lang)) return null;
    const format = String(raw.format || (/\.srt(?:\?|$)/i.test(url) ? 'srt' : 'vtt')).toLowerCase();
    if (!['vtt', 'srt'].includes(format)) return null;
    return { url, lang, label: plainText(raw.label) || languages[lang.slice(0, 2)] || lang, format };
  }
  function normalizedSource(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const url = safeUrl(raw.url);
    const type = String(raw.type || '').toLowerCase();
    if (!url || !types.has(type)) return null;
    const captions = [];
    const uniqueCaptions = new Set();
    for (const rawCaption of (Array.isArray(raw.captions) ? raw.captions : []).slice(0, MAX_CAPTIONS)) {
      const c = normalizedCaption(rawCaption);
      if (!c || uniqueCaptions.has(c.lang)) continue;
      uniqueCaptions.add(c.lang);
      captions.push(c);
    }
    return { url, type, label:plainText(raw.label) || 'Fuente disponible', captions };
  }
  function normalizeManifest(input) {
    const result = Object.create(null);
    if (!input || input.schemaVersion !== 1 || !input.entries || typeof input.entries !== 'object' || Array.isArray(input.entries)) return result;
    for (const [key, value] of Object.entries(input.entries).slice(0, MAX_ENTRIES)) {
      if (!validContentKey(key) || !Array.isArray(value)) continue;
      const sources = value.slice(0, MAX_SOURCES).map(normalizedSource).filter(Boolean);
      if (sources.length) result[key] = sources;
    }
    return result;
  }
  function availableEpisodes(entries, id) {
    const expression = new RegExp(`^tv:${id}:(\\d+):(\\d+)$`);
    return Object.keys(entries).map(key => {
      const match = expression.exec(key);
      return match ? { key, season:Number(match[1]), episode:Number(match[2]) } : null;
    }).filter(Boolean).sort((a,b) => a.season-b.season || a.episode-b.episode);
  }
  function preferredCaption(captions, preference='auto') {
    if (preference === 'off') return '';
    if (preference !== 'auto') {
      const exact = captions.find(item => item.lang === preference || item.lang.startsWith(preference + '-'));
      if (exact) return exact.lang;
    }
    return captions.find(item => item.lang === 'es' || item.lang.startsWith('es-'))?.lang ||
      captions.find(item => item.lang === 'en' || item.lang.startsWith('en-'))?.lang || captions[0]?.lang || '';
  }
  function srtToVtt(content) {
    if (typeof content !== 'string' || content.length > 1_000_000) throw new Error('Archivo SRT demasiado grande o inválido.');
    const normalized = content.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
    const blocks = normalized.split(/\n{2,}/).map(block => {
      const lines = block.split('\n').filter(Boolean);
      if (/^\d+$/.test(lines[0] || '')) lines.shift();
      if (!/^\d{2,}:\d{2}:\d{2}[,.]\d{3}\s+-->\s+\d{2,}:\d{2}:\d{2}[,.]\d{3}/.test(lines[0] || '')) return '';
      lines[0] = lines[0].replace(/(\d{2,}:\d{2}:\d{2}),(\d{3})/g,'$1.$2');
      return lines.join('\n');
    }).filter(Boolean);
    if (!blocks.length) throw new Error('No se encontraron subtítulos SRT válidos.');
    return 'WEBVTT\n\n' + blocks.join('\n\n') + '\n';
  }
  return { safeUrl, validContentKey, normalizeManifest, normalizedSource, preferredCaption, availableEpisodes, srtToVtt };
});
