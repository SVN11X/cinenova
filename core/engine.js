/* CineNova Studio - business rules shared with Node's built-in test runner. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CineNovaStudioCore = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const MAX_ITEMS = 5000;
  const TYPES = ['movie', 'tv'];
  const SORTS = ['popularity.desc', 'vote_average.desc', 'primary_release_date.desc', 'first_air_date.desc'];
  const LANGUAGES = ['', 'en', 'es', 'fr', 'ja', 'ko', 'hi', 'pt', 'it', 'de'];
  const REGIONS = ['CL', 'AR', 'MX', 'CO', 'PE', 'ES', 'US', 'VE'];
  const colorPalette = ['#b7f568', '#a1b8e0', '#f0b2c4', '#f1bd83', '#c6b7ee', '#99d8ce'];

  const escapeHTML = (value = '') => String(value).replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
  const safeText = (value, limit = 200) => typeof value === 'string' ? value.slice(0, limit) : '';
  const validId = id => Number.isSafeInteger(Number(id)) && Number(id) > 0;
  const mediaType = item => item?._type === 'tv' || item?.media_type === 'tv' ? 'tv' : 'movie';
  const mediaKey = item => `${mediaType(item)}:${Number(item.id)}`;
  const safePath = path => typeof path === 'string' && /^\/[A-Za-z0-9/_.-]+$/.test(path) ? path : '';
  function safeHttps(url, allowedHosts = []) {
    try {
      const candidate = new URL(url);
      return candidate.protocol === 'https:' && allowedHosts.includes(candidate.hostname) ? candidate.href : '';
    } catch { return ''; }
  }
  function safeAvatar(url) {
    try { const parsed = new URL(url); return parsed.protocol === 'https:' && parsed.href.length <= 500 ? parsed.href : ''; }
    catch { return ''; }
  }
  // One double cell and six single ones fill a grid of five columns, and also one of two.
  const BENTO_SIZE = 7;
  function releaseLabel(date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || Number.isNaN(Date.parse(date))) return 'Fecha por confirmar';
    return `Estreno: ${new Intl.DateTimeFormat('es-CL', { day:'numeric', month:'long', year:'numeric', timeZone:'UTC' }).format(new Date(date))}`;
  }
  function cleanItem(item) {
    if (!item || typeof item !== 'object' || !validId(item.id) || item.adult || item.media_type === 'person') return null;
    const result = { id: Number(item.id), _type: mediaType(item) };
    for (const field of ['title', 'name', 'overview', 'release_date', 'first_air_date']) {
      if (typeof item[field] === 'string') result[field] = safeText(item[field], field === 'overview' ? 1200 : 180);
    }
    for (const field of ['poster_path', 'backdrop_path']) {
      if (safePath(item[field])) result[field] = item[field];
    }
    if (Number.isFinite(Number(item.vote_average))) result.vote_average = Math.min(10, Math.max(0, Number(item.vote_average)));
    if (Array.isArray(item.genre_ids)) result.genre_ids = item.genre_ids.filter(validId).map(Number).slice(0, 12);
    if (Number.isFinite(Number(item.popularity))) result.popularity = Math.max(0, Number(item.popularity));
    return result;
  }
  function cleanItems(items) {
    const result = [], seen = new Set();
    for (const raw of Array.isArray(items) ? items.slice(0, MAX_ITEMS) : []) {
      const item = cleanItem(raw);
      if (!item || seen.has(mediaKey(item))) continue;
      result.push(item); seen.add(mediaKey(item));
    }
    return result;
  }
  function cleanProgress(progress) {
    const result = {};
    if (!progress || typeof progress !== 'object' || Array.isArray(progress)) return result;
    for (const [key, value] of Object.entries(progress).slice(0, MAX_ITEMS)) {
      if (!/^(movie|tv):[1-9]\d{0,14}$/.test(key) || !value || typeof value !== 'object') continue;
      const entry = { pct: Math.max(0, Math.min(100, Number(value.pct) || 0)) };
      if (Number.isSafeInteger(Number(value.season)) && Number(value.season) >= 0 && Number(value.season) <= 1000) entry.season = Number(value.season);
      if (Number.isSafeInteger(Number(value.episode)) && Number(value.episode) >= 0 && Number(value.episode) <= 10000) entry.episode = Number(value.episode);
      for (const field of ['currentTime', 'duration', 'ts']) {
        const num = Number(value[field]);
        if (value[field] != null && Number.isFinite(num) && num >= 0) entry[field] = num;
      }
      result[key] = entry;
    }
    return result;
  }
  function cleanLibrary(raw) {
    return { favorites: cleanItems(raw?.favorites), history: cleanItems(raw?.history), progress: cleanProgress(raw?.progress) };
  }
  function validateBackup(payload) {
    if (!payload || payload.format !== 'cinenova-backup' || payload.version !== 1) throw new Error('Archivo de respaldo no compatible.');
    const source = payload.data;
    if (source?.version !== 2 || !Array.isArray(source.profiles) || !source.libraries || typeof source.libraries !== 'object') throw new Error('Estructura de perfiles no válida.');
    const profiles = [], seen = new Set();
    for (const profile of source.profiles.slice(0, 6)) {
      if (typeof profile?.id !== 'string' || !/^([\w-]{1,90})$/.test(profile.id) || seen.has(profile.id)) continue;
      const name = safeText(profile.name, 24).trim();
      if (!name) continue;
      profiles.push({ id: profile.id, name, color: colorPalette.includes(profile.color) ? profile.color : colorPalette[0], avatar: safeAvatar(profile.avatar) });
      seen.add(profile.id);
    }
    const libraries = { __global__: cleanLibrary(source.libraries.__global__) };
    for (const profile of profiles) libraries[profile.id] = cleanLibrary(source.libraries[profile.id]);
    return { version: 2, profiles, currentProfileId: seen.has(source.currentProfileId) ? source.currentProfileId : null, libraries };
  }
  function discoverParams(criteria, page = 1) {
    const type = TYPES.includes(criteria?.type) ? criteria.type : 'movie';
    const params = new URLSearchParams();
    let sort = SORTS.includes(criteria?.sort) ? criteria.sort : 'popularity.desc';
    if (sort === 'primary_release_date.desc' && type === 'tv') sort = 'first_air_date.desc';
    if (sort === 'first_air_date.desc' && type === 'movie') sort = 'primary_release_date.desc';
    params.set('sort_by', sort);
    params.set('page', String(Math.min(500, Math.max(1, Math.trunc(Number(page) || 1)))));
    params.set('include_adult', 'false');
    if (type === 'movie') params.set('include_video', 'false');
    const genre = Number(criteria?.genre);
    if (Number.isSafeInteger(genre) && genre > 0) params.set('with_genres', String(genre));
    const minVotes = sort === 'vote_average.desc' ? 100 : 20;
    params.set('vote_count.gte', String(minVotes));
    const rating = Number(criteria?.rating);
    if (Number.isFinite(rating) && rating > 0 && rating <= 10) params.set('vote_average.gte', String(rating));
    const thisYear = new Date().getUTCFullYear() + 3;
    const from = Number(criteria?.from), to = Number(criteria?.to);
    const yearField = type === 'movie' ? 'primary_release_date' : 'first_air_date';
    if (Number.isInteger(from) && from >= 1900 && from <= thisYear) params.set(`${yearField}.gte`, `${from}-01-01`);
    if (Number.isInteger(to) && to >= 1900 && to <= thisYear && (!from || to >= from)) params.set(`${yearField}.lte`, `${to}-12-31`);
    if (LANGUAGES.includes(criteria?.language) && criteria.language) params.set('with_original_language', criteria.language);
    return { path: `/discover/${type}`, params };
  }
  function favoriteSignals(store) {
    const id = store?.currentProfileId || '__global__';
    const favorites = cleanItems(store?.libraries?.[id]?.favorites);
    const countByType = { movie: 0, tv: 0 }, genreCounts = new Map();
    for (const item of favorites) {
      countByType[item._type]++;
      for (const genre of item.genre_ids || []) genreCounts.set(`${item._type}:${genre}`, (genreCounts.get(`${item._type}:${genre}`) || 0) + 1);
    }
    const type = countByType.tv > countByType.movie ? 'tv' : 'movie';
    const genres = [...genreCounts.entries()].filter(([key]) => key.startsWith(`${type}:`)).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([key]) => Number(key.split(':')[1]));
    return { favorites, type, genres, count: favorites.length };
  }
  function watchGroups(entry) {
    const labels = { flatrate: 'Suscripción', free: 'Gratis', ads: 'Gratis con anuncios', rent: 'Alquiler', buy: 'Compra' };
    return Object.entries(labels).map(([key, title]) => ({ title, providers: (Array.isArray(entry?.[key]) ? entry[key] : []).filter(p => p && validId(p.provider_id) && typeof p.provider_name === 'string').slice(0, 24).map(p => ({ id: Number(p.provider_id), name: safeText(p.provider_name, 90), logo: safePath(p.logo_path) })) })).filter(group => group.providers.length);
  }
  return { escapeHTML, BENTO_SIZE, releaseLabel, cleanItem, cleanLibrary, validateBackup, discoverParams, favoriteSignals, watchGroups, safeHttps, safePath, REGIONS, LANGUAGES, mediaKey };
});
