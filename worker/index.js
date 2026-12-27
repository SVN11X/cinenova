/* Optional read-only TMDB gateway for Cloudflare Workers. No npm packages needed.
   Deploy with secret TMDB_READ_TOKEN and an explicit ALLOWED_ORIGINS list. */
const allowedPath = path => [
  /^\/trending\/(all|movie|tv)\/(day|week)$/,
  /^\/(movie|tv)\/(popular|top_rated|now_playing|upcoming|airing_today|on_the_air)$/,
  /^\/discover\/(movie|tv)$/,
  /^\/search\/(movie|tv|multi)$/,
  /^\/genre\/(movie|tv)\/list$/,
  /^\/(movie|tv)\/[1-9]\d{0,12}$/,
  /^\/tv\/[1-9]\d{0,12}\/season\/[0-9]{1,3}$/,
  /^\/(movie|tv)\/[1-9]\d{0,12}\/(watch\/providers|videos)$/
].some(pattern => pattern.test(path));
const acceptedParams = new Set([
  'language','page','query','include_adult','include_video','sort_by', 'with_genres',
  'with_original_language','vote_average.gte','vote_count.gte','primary_release_date.gte',
  'primary_release_date.lte','first_air_date.gte','first_air_date.lte','append_to_response',
  'region', 'watch_region'
]);
const json = (value, status, headers = {}) => new Response(JSON.stringify(value), { status, headers: { 'content-type':'application/json; charset=utf-8', 'x-content-type-options':'nosniff', ...headers } });

export default {
  async fetch(request, env, context) {
    if (request.method !== 'GET' && request.method !== 'OPTIONS') return json({ error:'Método no permitido' }, 405, { Allow:'GET, OPTIONS' });
    const origin = request.headers.get('Origin');
    const allowedOrigins = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
    if (!origin || !allowedOrigins.includes(origin)) return json({ error:'Origen no autorizado' }, 403);
    const cors = { 'access-control-allow-origin':origin, 'access-control-allow-methods':'GET, OPTIONS', 'access-control-allow-headers':'Accept, Content-Type', 'vary':'Origin' };
    if (request.method === 'OPTIONS') return new Response(null, { status:204, headers:cors });
    if (!env.TMDB_READ_TOKEN) return json({ error:'Servicio sin configurar' }, 503, cors);
    const incoming = new URL(request.url);
    const path = incoming.pathname.replace(/^\/api/, '');
    if (!incoming.pathname.startsWith('/api/') || !allowedPath(path)) return json({ error:'Ruta no permitida' }, 404, cors);
    const apiUrl = new URL('https://api.themoviedb.org/3' + path);
    for (const [key, value] of incoming.searchParams.entries()) {
      if (!acceptedParams.has(key)) continue;
      if (value.length > (key === 'query' ? 100 : 80)) continue;
      if (key === 'append_to_response' && value !== 'credits,similar,external_ids') continue;
      apiUrl.searchParams.set(key, value);
    }
    if (!apiUrl.searchParams.has('language')) apiUrl.searchParams.set('language', 'es-MX');
    if (apiUrl.searchParams.has('page')) apiUrl.searchParams.set('page', String(Math.max(1, Math.min(500, Number(apiUrl.searchParams.get('page')) || 1))));
    apiUrl.searchParams.delete('api_key');
    // Cache public metadata only; browser cache and edge cache do not expose the API secret.
    const cachedRequest = new Request(new URL(request.url).origin + '/api-cache' + path + '?' + apiUrl.searchParams.toString());
    const cached = await caches.default.match(cachedRequest);
    if (cached) {
      const headers = new Headers(cached.headers);
      for (const [name, value] of Object.entries(cors)) headers.set(name, value);
      return new Response(cached.body, { status:cached.status, headers });
    }
    let upstream;
    try {
      upstream = await fetch(apiUrl, { headers: { Authorization:`Bearer ${env.TMDB_READ_TOKEN.trim()}`, Accept:'application/json' }, redirect:'manual' });
    } catch { return json({ error:'No se pudo conectar al catálogo' }, 502, cors); }
    const headers = { ...cors, 'cache-control':upstream.ok ? 'public, max-age=300' : 'no-store', 'content-type':'application/json; charset=utf-8', 'x-content-type-options':'nosniff' };
    const response = new Response(upstream.body, { status:upstream.status, headers });
    if (upstream.ok) {
      // Cache key does not contain Authorization; metadata is shared, not user-specific.
      const toCache = response.clone();
      context.waitUntil(caches.default.put(cachedRequest, toCache));
    }
    return response;
  }
};
