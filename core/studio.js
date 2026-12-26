/* CineNova Studio - additive enhancement; does not overwrite existing profiles. */
(() => {
  'use strict';
  const core = window.CineNovaStudioCore;
  const config = window.CINENOVA_CONFIG || {};
  if (!core || !document.querySelector('.header-inner') || !document.querySelector('#details-dialog')) return;
  const $ = id => document.getElementById(id);
  const esc = core.escapeHTML;
  const regionKey = 'cinenova_studio_region';
  const settingsKey = 'cinenova_studio_filters';
  const libraryKey = 'cinenova_library_v2';
  const cache = new Map();
  let discoveryAbort = null, providerAbort = null, pickAbort = null, radarAbort = null;
  let currentDetailKey = '', page = 1, totalPages = 1, lastFilters = {}, lastSignal = '', pickVersion = 0;
  const yearNow = new Date().getFullYear();
  const regionNames = { CL:'Chile', AR:'Argentina', MX:'México', CO:'Colombia', PE:'Perú', ES:'España', US:'Estados Unidos', VE:'Venezuela' };
  const genresFallback = { movie: [[28,'Acción'], [12,'Aventura'], [16,'Animación'], [35,'Comedia'], [80,'Crimen'], [99,'Documental'], [18,'Drama'], [10751,'Familia'], [14,'Fantasía'], [27,'Terror'], [878,'Ciencia ficción']], tv: [[10759,'Acción y aventura'], [16,'Animación'], [35,'Comedia'], [80,'Crimen'], [99,'Documental'], [18,'Drama'], [10751,'Familia'], [9648,'Misterio'], [10765,'Ciencia ficción y fantasía']] };

  function region() {
    try { return core.REGIONS.includes(localStorage.getItem(regionKey)) ? localStorage.getItem(regionKey) : 'CL'; }
    catch { return 'CL'; }
  }
  function setStored(key, value) { try { localStorage.setItem(key, value); } catch { /* Private mode may reject persistence. */ } }
  function rawStored(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function readStored(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }
  function readStore() { return readStored(libraryKey) || { version:2, profiles:[], currentProfileId:null, libraries:{} }; }
  const notice = text => { const node = $('studio-notice'); if (node) { node.textContent = text; node.hidden = false; } };
  const img = (path, size = 'w342') => core.safePath(path) ? `${config.imageBase || 'https://image.tmdb.org/t/p/'}${size}${path}` : '';
  function imgTag(path, title, className = '') {
    const url = img(path);
    return url ? `<img src="${esc(url)}" alt="${esc(title)}" loading="lazy" decoding="async" class="${esc(className)}">` : `<div class="studio-no-poster" aria-hidden="true">CINE<span>NOVA</span></div>`;
  }
  async function request(path, params = {}, signal) {
    if (!/^\/(?:discover\/(movie|tv)|genre\/(movie|tv)\/list|movie\/upcoming|(movie|tv)\/[1-9]\d*\/(watch\/providers|videos))$/.test(path)) throw new Error('Ruta de catálogo no permitida.');
    if (!config.tmdbApiKey && !config.apiBase) throw new Error('Falta configurar TMDB.');
    const base = (config.apiBase || 'https://api.themoviedb.org/3').replace(/\/$/, '');
    const url = new URL(base + path);
    const options = { ...params, language: config.language || 'es-MX' };
    if (config.tmdbApiKey) options.api_key = config.tmdbApiKey;
    for (const [key, value] of Object.entries(options)) if (value !== '' && value != null) url.searchParams.set(key, String(value));
    const cacheKey = url.href;
    const hit = cache.get(cacheKey);
    if (hit && Date.now() - hit.time < 300000) return hit.value;
    const controller = new AbortController();
    if (signal?.aborted) throw new DOMException('Cancelado', 'AbortError');
    const abort = () => controller.abort();
    signal?.addEventListener('abort', abort, { once: true });
    const timer = setTimeout(() => controller.abort(), 13000);
    try {
      const response = await fetch(url, { signal:controller.signal, headers:{ Accept:'application/json' } });
      if (!response.ok) throw new Error(`TMDB respondió ${response.status}.`);
      const value = await response.json();
      cache.set(cacheKey, { time:Date.now(), value });
      if (cache.size > 80) cache.delete(cache.keys().next().value);
      return value;
    } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
  }
  function makeMarkup() {
    const button = document.createElement('button');
    button.id = 'studio-open';
    button.className = 'button studio-open';
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.innerHTML = '<span aria-hidden="true">✦</span><span>Explorar +</span>';
    document.querySelector('#profile-button').before(button);

    const homeCTA = document.createElement('section');
    homeCTA.className = 'studio-feature page-width';
    homeCTA.id = 'studio-feature';
    homeCTA.innerHTML = `<div><p class="studio-kicker">CINENOVA · DISCOVERY LAB</p><h2>La próxima obsesión <em>no se busca.</em> Se descubre.</h2><p>Explora por época, género, puntuación e idioma. Encuentra películas y series que realmente encajan contigo.</p><button type="button" class="button studio-feature-button" id="studio-feature-open">Entrar al explorador <span aria-hidden="true">↗</span></button></div><div class="studio-feature-art" id="studio-feature-art" aria-hidden="true"></div>`;
    document.querySelector('#discover-bar').after(homeCTA);
    const picks = document.createElement('section');
    picks.id = 'studio-picks'; picks.className = 'page-width section studio-picks'; picks.hidden = true;
    homeCTA.after(picks);
    const radar = document.createElement('section'); radar.id = 'studio-radar'; radar.className = 'page-width section studio-radar'; radar.hidden = true;
    picks.after(radar);

    const modal = document.createElement('dialog'); modal.id = 'studio-dialog'; modal.className = 'studio-dialog';
    modal.setAttribute('aria-labelledby', 'studio-title');
    modal.innerHTML = `<div class="studio-modal-header"><div><p class="studio-kicker">ELIGE TU PRÓXIMA HISTORIA</p><h2 id="studio-title">Explorador <span>Pro</span></h2><p>Más control. Mejores descubrimientos. Sin desplazarte por cientos de títulos.</p></div><button type="button" class="studio-close" id="studio-close" aria-label="Cerrar explorador">✕</button></div>
      <div class="studio-modal-layout"><aside class="studio-sidebar"><form id="studio-form" class="studio-form">
        <label>Qué buscas<select name="type" id="studio-type"><option value="movie">Películas</option><option value="tv">Series</option></select></label>
        <label>Género<select name="genre" id="studio-genre"><option value="">Todos los géneros</option></select></label>
        <div class="studio-form-row"><label>Desde el año<input name="from" type="number" min="1900" max="${yearNow + 3}" step="1" placeholder="1990"></label><label>Hasta el año<input name="to" type="number" min="1900" max="${yearNow + 3}" step="1" placeholder="${yearNow}"></label></div>
        <label>Valoración mínima <strong id="studio-rating-value">0 / 10</strong><input name="rating" id="studio-rating" type="range" min="0" max="9" step="0.5" value="0"></label>
        <label>Idioma original<select name="language"><option value="">Todos los idiomas</option><option value="es">Español</option><option value="en">Inglés</option><option value="ja">Japonés</option><option value="ko">Coreano</option><option value="fr">Francés</option><option value="pt">Portugués</option><option value="hi">Hindi</option><option value="de">Alemán</option><option value="it">Italiano</option></select></label>
        <label>Orden<select name="sort"><option value="popularity.desc">Más populares</option><option value="vote_average.desc">Mejor valoradas</option><option value="primary_release_date.desc">Más recientes</option></select></label>
        <button class="button primary studio-submit" type="submit">Descubrir títulos <span aria-hidden="true">↗</span></button><button type="button" id="studio-reset" class="studio-reset">Limpiar filtros</button>
      </form><div class="studio-sidebar-note">Información del catálogo: TMDB. La disponibilidad para ver cada título depende de tu país.</div></aside>
      <section class="studio-results-area" aria-labelledby="studio-results-title"><div class="studio-results-heading"><h3 id="studio-results-title">Para descubrir</h3><p id="studio-status" role="status" aria-live="polite">Elige tus filtros para comenzar.</p></div><div class="studio-result-grid" id="studio-results"></div><div class="studio-page-bar"><button class="button secondary" id="studio-load-more" type="button" hidden>Ver más resultados</button></div></section></div>`;
    document.body.append(modal);

    const menuLink = document.createElement('button');
    menuLink.type = 'button'; menuLink.id = 'studio-menu-open'; menuLink.className = 'menu-link';
    menuLink.innerHTML = '<span aria-hidden="true">✦</span>Explorador Pro <span class="trailing" aria-hidden="true">›</span>';
    $('menu-continue')?.before(menuLink);
    const exportButton = document.createElement('button');
    exportButton.type = 'button'; exportButton.className = 'menu-link'; exportButton.id = 'studio-export';
    exportButton.innerHTML = '<span aria-hidden="true">↓</span>Exportar perfiles y listas';
    const importButton = document.createElement('button');
    importButton.type = 'button'; importButton.className = 'menu-link'; importButton.id = 'studio-import';
    importButton.innerHTML = '<span aria-hidden="true">↑</span>Restaurar respaldo';
    const contrastButton = document.createElement('button');
    contrastButton.type = 'button'; contrastButton.className = 'menu-link'; contrastButton.id = 'studio-contrast';
    contrastButton.innerHTML = '<span aria-hidden="true">◐</span>Alternar alto contraste';
    const feedback = document.createElement('p'); feedback.id = 'studio-notice'; feedback.hidden = true;
    feedback.setAttribute('role', 'alert'); feedback.className = 'studio-sidebar-note';
    $('menu-dialog').querySelector('.menu-note')?.before(exportButton, importButton, contrastButton, feedback);
    const input = document.createElement('input'); input.type = 'file'; input.accept = '.json,application/json'; input.id = 'studio-file'; input.hidden = true; document.body.append(input);
    const footer = document.querySelector('.footer-info');
    footer?.insertAdjacentHTML('beforeend', `<p>Este producto utiliza la API de TMDB, pero no está respaldado ni certificado por TMDB. Disponibilidad de streaming: <a href="https://www.justwatch.com" target="_blank" rel="noopener noreferrer">JustWatch</a>.</p>`);
    const detail = document.createElement('section'); detail.id = 'studio-watch'; detail.className = 'studio-watch';
    detail.setAttribute('aria-labelledby', 'studio-watch-title');
    detail.innerHTML = `<div class="studio-watch-head"><div><p class="studio-kicker">DISPONIBILIDAD POR PAÍS</p><h3 id="studio-watch-title">Dónde ver este título</h3></div><label for="studio-region">País<select id="studio-region">${core.REGIONS.map(code => `<option value="${code}">${regionNames[code]}</option>`).join('')}</select></label></div><div id="studio-watch-content" role="status" aria-live="polite"><p class="subtle-note">Consultando plataformas…</p></div><div id="studio-trailer"></div><p class="studio-watch-disclaimer">Datos de disponibilidad aportados por JustWatch a través de TMDB. Pueden cambiar sin aviso; confirma el título y las condiciones en la plataforma.</p>`;
    $('detail-status').after(detail);
    const watchButton = document.createElement('button'); watchButton.id = 'studio-watch-button'; watchButton.type = 'button'; watchButton.className = 'button secondary'; watchButton.innerHTML = '<span aria-hidden="true">◉</span> Dónde verla';
    $('detail-favorite').before(watchButton);
  }
  function formatCard(raw) {
    const item = core.cleanItem(raw);
    if (!item) return '';
    const title = item.title || item.name || 'Título sin nombre';
    const year = (item.release_date || item.first_air_date || '').slice(0, 4);
    const rating = item.vote_average ? item.vote_average.toFixed(1) : 'N/D';
    return `<article class="studio-result-card"><a class="studio-result-link" href="#${item._type}-${item.id}" aria-label="Ver ficha de ${esc(title)}"><div class="studio-poster">${imgTag(item.poster_path, title)}<span class="studio-poster-rating">★ ${esc(rating)}</span></div><div class="studio-card-copy"><strong title="${esc(title)}">${esc(title)}</strong><span>${item._type === 'tv' ? 'SERIE' : 'PELÍCULA'}${year ? ` · ${esc(year)}` : ''}</span></div></a></article>`;
  }
  function setStatus(message) { $('studio-status').textContent = message; }
  function setCount(message) { if (window.CineNovaEffects) window.CineNovaEffects.odometer($('studio-status'), message); else setStatus(message); }
  async function loadGenres() {
    const type = $('studio-type').value, select = $('studio-genre');
    const saved = select.value;
    select.innerHTML = '<option value="">Todos los géneros</option>';
    let genres = genresFallback[type].map(([id, name]) => ({ id, name }));
    try {
      const data = await request(`/genre/${type}/list`);
      if ($('studio-type').value !== type) return;
      if (Array.isArray(data.genres) && data.genres.length) genres = data.genres;
    } catch { /* Local fallback remains functional. */ }
    select.innerHTML = '<option value="">Todos los géneros</option>' + genres.filter(g => Number.isSafeInteger(Number(g.id))).map(g => `<option value="${Number(g.id)}">${esc(g.name)}</option>`).join('');
    if ([...select.options].some(o => o.value === saved)) select.value = saved;
  }
  function selectedFilters() {
    const f = new FormData($('studio-form'));
    return Object.fromEntries(['type', 'genre', 'from', 'to', 'rating', 'language', 'sort'].map(key => [key, String(f.get(key) || '')]));
  }
  async function discover(append = false) {
    const filters = append ? lastFilters : selectedFilters();
    if (filters.from && filters.to && Number(filters.from) > Number(filters.to)) { setStatus('El año inicial no puede ser posterior al final.'); return; }
    discoveryAbort?.abort(); discoveryAbort = new AbortController();
    const next = append ? page + 1 : 1;
    const { path, params } = core.discoverParams(filters, next);
    const target = $('studio-results'), button = $('studio-load-more');
    button.disabled = true;
    if (!append) { target.innerHTML = '<div class="studio-loading">Buscando nuevas historias…</div>'; button.hidden = true; }
    setStatus(append ? 'Cargando más títulos…' : 'Explorando el catálogo…');
    try {
      const data = await request(path, Object.fromEntries(params), discoveryAbort.signal);
      if (discoveryAbort.signal.aborted) return;
      lastFilters = filters; page = next; totalPages = Math.min(500, Number(data.total_pages) || 1);
      const cards = (data.results || []).map(item => formatCard({ ...item, _type: filters.type })).filter(Boolean).join('');
      if (!append) target.innerHTML = cards || '<p class="studio-empty">No encontramos resultados. Prueba con otros filtros.</p>';
      else target.insertAdjacentHTML('beforeend', cards);
      button.hidden = page >= totalPages || !cards;
      setCount(`${Number(data.total_results || 0).toLocaleString('es-CL')} títulos encontrados · página ${page} de ${totalPages}`);
      if (!append) setStored(settingsKey, JSON.stringify(filters));
    } catch (error) {
      if (discoveryAbort.signal.aborted) return;
      if (!append) target.innerHTML = '<p class="studio-empty">No pudimos consultar el catálogo. Comprueba tu conexión o configuración de TMDB.</p>';
      setStatus(error.message || 'No se pudo cargar.');
    } finally { button.disabled = false; }
  }
  async function renderPicks(force = false) {
    const section = $('studio-picks');
    const home = !location.hash || /^#inicio(?:\?|$)/.test(location.hash);
    section.hidden = !home;
    $('studio-feature').hidden = !home;
    if (!home) return;
    const signals = core.favoriteSignals(readStore());
    if (!signals.count) { section.hidden = true; return; }
    const signature = JSON.stringify({ active: readStore().currentProfileId, genres:signals.genres, items:signals.favorites.map(item => core.mediaKey(item)) });
    if (!force && signature === lastSignal) return;
    lastSignal = signature;
    pickAbort?.abort(); pickAbort = new AbortController();
    const generation = ++pickVersion;
    section.hidden = false;
    section.innerHTML = `<div class="studio-section-heading"><div><p class="studio-kicker">PENSADO PARA TU PERFIL</p><h2>Creemos que te van a gustar</h2><p>A partir de tus ${signals.count} títulos favoritos.</p></div><button type="button" class="button secondary" id="studio-picks-explore">Afinar búsqueda ↗</button></div><div class="studio-pick-row" role="status">Preparando sugerencias…</div>`;
    try {
      const { path, params } = core.discoverParams({ type:signals.type, genre:signals.genres[0] || '', sort:'popularity.desc', rating:6 }, 1);
      const data = await request(path, Object.fromEntries(params), pickAbort.signal);
      if (pickAbort.signal.aborted || generation !== pickVersion) return;
      const saved = new Set(signals.favorites.map(item => core.mediaKey(item)));
      const cards = (data.results || []).filter(item => !saved.has(`${signals.type}:${item.id}`)).slice(0, 10).map(item => formatCard({ ...item, _type: signals.type })).join('');
      const row = section.querySelector('.studio-pick-row');
      if (row) { row.removeAttribute('role'); row.innerHTML = cards || '<p>Guarda más títulos para ajustar tus recomendaciones.</p>'; }
    } catch {
      if (!pickAbort.signal.aborted && generation === pickVersion) section.querySelector('.studio-pick-row').textContent = 'No se pudieron cargar sugerencias por ahora.';
    }
  }
  // Decorative side of the split screen. Without a connection the text keeps the whole width.
  async function renderFeatureArt() {
    try {
      const { path, params } = core.discoverParams({ type:'movie', sort:'popularity.desc', rating:7.5 }, 1);
      const data = await request(path, Object.fromEntries(params));
      const posters = (data.results || []).map(item => img(item.poster_path)).filter(Boolean).slice(0, 3);
      if (posters.length < 3) return;
      $('studio-feature-art').innerHTML = posters.map(url => `<img src="${esc(url)}" alt="" loading="lazy" decoding="async" width="342" height="513">`).join('');
      $('studio-feature').classList.add('has-art');
    } catch { /* The section works without images. */ }
  }
  function leadCard(raw) {
    const item = core.cleanItem(raw);
    if (!item) return '';
    const title = item.title || 'Título sin nombre';
    return `<article class="studio-result-card bento-lead"><a class="studio-result-link" href="#movie-${item.id}" aria-label="Ver ficha de ${esc(title)}"><div class="studio-poster"><img src="${esc(img(item.poster_path, 'w780'))}" alt="" loading="lazy" decoding="async"></div><div class="studio-card-copy"><span>${esc(core.releaseLabel(item.release_date))}</span><strong>${esc(title)}</strong>${item.overview ? `<p>${esc(item.overview)}</p>` : ''}</div></a></article>`;
  }
  async function renderRadar() {
    const section = $('studio-radar');
    const home = !location.hash || /^#inicio(?:\?|$)/.test(location.hash);
    section.hidden = !home;
    if (!home) return;
    radarAbort?.abort(); radarAbort = new AbortController();
    const signal = radarAbort.signal;
    section.hidden = false;
    section.innerHTML = `<div class="studio-section-heading"><div><p class="studio-kicker">ESTRENOS QUE SE ACERCAN</p><h2>Próximamente en cines</h2><p>Calendario de estrenos registrado por TMDB para ${esc(regionNames[region()])}; las fechas pueden cambiar.</p></div><button class="button secondary" type="button" id="studio-radar-explore">Explorar estrenos ↗</button></div><div class="studio-pick-row" role="status">Consultando el radar de estrenos…</div>`;
    try {
      const data = await request('/movie/upcoming', { region: region(), page:1 }, signal);
      if (signal.aborted) return;
      const row = section.querySelector('.studio-pick-row');
      const items = (data.results || []).filter(item => item.release_date && core.cleanItem(item)?.poster_path).slice(0, 10);
      const bento = items.length >= core.BENTO_SIZE;
      const cards = (bento ? items.slice(0, core.BENTO_SIZE) : items).map((item, index) => bento && !index ? leadCard({ ...item, _type:'movie' }) : formatCard({ ...item, _type:'movie' })).join('');
      row.removeAttribute('role');
      row.classList.toggle('bento', bento);
      row.innerHTML = cards || '<p>Por ahora no hay estrenos registrados para esta región.</p>';
    } catch {
      if (!signal.aborted) section.querySelector('.studio-pick-row').textContent = 'El calendario no está disponible en este momento.';
    }
  }
  function validProviderLink(entry) {
    return core.safeHttps(entry?.link, ['www.themoviedb.org', 'themoviedb.org']);
  }
  function providerMarkup(groups, link) {
    if (!groups.length) return '<p class="studio-empty">No hay proveedores registrados para este país. Eso no confirma que el título no esté disponible.</p>';
    return groups.map(group => `<div class="studio-provider-group"><h4>${esc(group.title)}</h4><div class="studio-provider-list">${group.providers.map(p => `<span class="studio-provider" title="${esc(p.name)}">${p.logo ? `<img src="${esc(img(p.logo,'w92'))}" alt="" loading="lazy">` : ''}<span>${esc(p.name)}</span></span>`).join('')}</div></div>`).join('') + (link ? `<a class="button secondary studio-provider-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Consultar opciones de visualización ↗</a>` : '');
  }
  async function showProviders() {
    const match = /^#(movie|tv)-(\d+)$/.exec(location.hash);
    if (!$('details-dialog').open || !match) return;
    const key = `${match[1]}:${match[2]}:${region()}`;
    if (key === currentDetailKey) return;
    currentDetailKey = key;
    providerAbort?.abort(); providerAbort = new AbortController();
    const signal = providerAbort.signal;
    $('studio-region').value = region();
    $('studio-watch-content').innerHTML = '<p class="subtle-note">Buscando plataformas disponibles en ' + esc(regionNames[region()]) + '…</p>';
    $('studio-trailer').innerHTML = '';
    const path = `/${match[1]}/${match[2]}`;
    const [providers, videos] = await Promise.allSettled([
      request(`${path}/watch/providers`, {}, signal),
      request(`${path}/videos`, { language:'en-US' }, signal)
    ]);
    if (signal.aborted || currentDetailKey !== key || !$('details-dialog').open) return;
    if (providers.status === 'fulfilled') {
      const record = providers.value?.results?.[region()];
      $('studio-watch-content').innerHTML = providerMarkup(core.watchGroups(record), validProviderLink(record));
    } else $('studio-watch-content').innerHTML = '<p class="studio-empty">No pudimos consultar la disponibilidad. Prueba nuevamente al abrir la ficha.</p>';
    if (videos.status === 'fulfilled') {
      const trailer = (videos.value?.results || []).find(item => item.site === 'YouTube' && item.type === 'Trailer' && /^[a-zA-Z0-9_-]{11}$/.test(item.key));
      if (trailer) $('studio-trailer').innerHTML = `<a class="studio-trailer-link" href="https://www.youtube.com/watch?v=${trailer.key}" target="_blank" rel="noopener noreferrer">▷ Ver tráiler oficial en YouTube</a>`;
    }
  }
  function exportBackup() {
    const data = readStored(libraryKey);
    if (!data || data.version !== 2) { notice('Todavía no existe una biblioteca local para exportar.'); return; }
    const payload = { format:'cinenova-backup', version:1, exportedAt:new Date().toISOString(), data };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type:'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = `cinenova-respaldo-${new Date().toISOString().slice(0,10)}.json`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function importBackup(file) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { notice('El archivo supera el límite de 5 MB.'); return; }
    try {
      const decoded = JSON.parse(await file.text());
      const validated = core.validateBackup(decoded);
      if (!window.confirm('Se reemplazarán los perfiles, favoritos e historial guardados en ESTE navegador. ¿Continuar?')) return;
      const rollback = localStorage.getItem(libraryKey);
      try { localStorage.setItem(libraryKey, JSON.stringify(validated)); }
      catch (e) { if (rollback !== null) localStorage.setItem(libraryKey, rollback); throw e; }
      location.reload();
    } catch (error) { notice(error?.message || 'No se pudo restaurar el archivo.'); }
  }
  function openStudio() {
    const dialog = $('studio-dialog');
    $('menu-dialog')?.close();
    if (!dialog.open) dialog.showModal();
    if (!$('studio-results').children.length) discover();
    $('studio-type').focus();
  }
  function attachEvents() {
    for (const id of ['studio-open', 'studio-feature-open', 'studio-menu-open']) $(id).addEventListener('click', openStudio);
    $('studio-close').addEventListener('click', () => $('studio-dialog').close());
    $('studio-dialog').addEventListener('click', event => { if (event.target === $('studio-dialog')) $('studio-dialog').close(); });
    $('studio-dialog').addEventListener('click', event => {
      if (event.target.closest('.studio-result-link')) $('studio-dialog').close();
    });
    $('studio-picks').addEventListener('click', event => { if (event.target.closest('#studio-picks-explore')) openStudio(); });
    $('studio-radar').addEventListener('click', event => { if (event.target.closest('#studio-radar-explore')) openStudio(); });
    $('studio-form').addEventListener('submit', event => { event.preventDefault(); discover(); });
    $('studio-type').addEventListener('change', () => loadGenres());
    $('studio-rating').addEventListener('input', () => { $('studio-rating-value').textContent = `${$('studio-rating').value} / 10`; });
    $('studio-load-more').addEventListener('click', () => discover(true));
    $('studio-reset').addEventListener('click', () => {
      $('studio-form').reset(); $('studio-rating-value').textContent = '0 / 10'; loadGenres(); discover();
    });
    $('studio-region').addEventListener('change', event => { setStored(regionKey, event.target.value); currentDetailKey = ''; showProviders(); renderRadar(); });
    $('studio-watch-button').addEventListener('click', () => $('studio-watch').scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block:'center' }));
    $('studio-export').addEventListener('click', exportBackup);
    $('studio-import').addEventListener('click', () => $('studio-file').click());
    $('studio-file').addEventListener('change', event => { importBackup(event.target.files?.[0]); event.target.value = ''; });
    $('studio-contrast').addEventListener('click', () => {
      document.documentElement.classList.toggle('studio-high-contrast');
      setStored('cinenova_studio_contrast', document.documentElement.classList.contains('studio-high-contrast') ? '1' : '0');
    });
    const mutation = new MutationObserver(() => { if ($('details-dialog').open) showProviders(); else { currentDetailKey = ''; providerAbort?.abort(); } });
    mutation.observe($('details-dialog'), { attributes:true, attributeFilter:['open'] });
    mutation.observe($('detail-title'), { childList:true, subtree:true, characterData:true });
    const profileObserver = new MutationObserver(() => { lastSignal = ''; renderPicks(); });
    profileObserver.observe($('profile-button'), { childList:true, subtree:true, attributes:true, attributeFilter:['aria-label'] });
    document.addEventListener('click', event => {
      if (event.target.closest('[data-favorite], #detail-favorite')) setTimeout(() => { lastSignal = ''; renderPicks(); }, 0);
    });
    window.addEventListener('hashchange', () => { renderPicks(); renderRadar(); setTimeout(showProviders, 0); });
    window.addEventListener('storage', event => { if (event.key === libraryKey) { lastSignal = ''; renderPicks(); } });
  }
  makeMarkup();
  if (readStored('cinenova_studio_contrast') === 1 || rawStored('cinenova_studio_contrast') === '1') document.documentElement.classList.add('studio-high-contrast');
  const preferences = readStored(settingsKey);
  if (preferences && typeof preferences === 'object') for (const [key,value] of Object.entries(preferences)) {
    const el = $('studio-form').elements.namedItem(key);
    if (el && key !== 'genre' && [...(el.options || [])].some?.(option => option.value === value)) el.value = value;
    if (el && ['from','to','rating'].includes(key)) el.value = value;
  }
  $('studio-rating-value').textContent = `${$('studio-rating').value} / 10`;
  loadGenres().then(() => { if (preferences?.genre) $('studio-genre').value = preferences.genre; });
  attachEvents();
  renderPicks();
  renderRadar();
  renderFeatureArt();
})();
