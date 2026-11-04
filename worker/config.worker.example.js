// Only after deploying the Worker. Replace your public config.js content with
// a configuration like this, and ROTATE the previously published TMDB API key.
window.CINENOVA_CONFIG = Object.freeze({
  tmdbApiKey: '',
  apiBase: 'https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev/api',
  imageBase: 'https://image.tmdb.org/t/p/',
  language: 'es-MX',
  // Add an embed provider only if you have authorization and it supports your integration.
  movieEmbed: '',
  tvEmbed: '',
  playerHosts: []
});
