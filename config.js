// El token de TMDB vive en el Worker de Cloudflare (worker/). Este archivo es publico: nunca pongas una clave aqui.
window.CINENOVA_CONFIG = Object.freeze({
  tmdbApiKey: "",
  apiBase: "https://cinenova-tmdb.valde-transfer.workers.dev/api",
  imageBase: "https://image.tmdb.org/t/p/",
  movieEmbed: "https://streamimdb.ru/embed/movie/",
  tvEmbed: "https://streamimdb.ru/embed/tv/",
  playerHosts: ["streamimdb.ru", "playimdb.com"],
  language: "es-MX"
});
