/* CineNova Studio v6 licensed-source HTML5 player. Browser-only; no app installation. */
(() => {
  'use strict';
  const logic = window.CineNovaPlayback;
  const detail = document.getElementById('details-dialog');
  const watch = document.getElementById('studio-watch');
  if (!logic || !detail || !watch) return;
  const $ = id => document.getElementById(id);
  const preferenceKey = 'cinenova_studio_captions';
  let entries = Object.create(null);
  let activeKey = '';
  let currentSource = 0;
  let controller = null;
  let urlsToRevoke = [];
  const readPreference = () => {
    try { const value = localStorage.getItem(preferenceKey); return value === 'off' || value === 'en' || value === 'es' ? value : 'auto'; }
    catch { return 'auto'; }
  };
  const setPreference = value => { try { localStorage.setItem(preferenceKey, value); } catch { /* optional */ } };

  const openButton = document.createElement('button');
  openButton.type = 'button';
  openButton.id = 'studio-player-open';
  openButton.className = 'button primary studio-player-open';
  openButton.textContent = '▶ Reproducir en CineNova';
  openButton.hidden = true;
  const availabilityNote = document.createElement('p');
  availabilityNote.id = 'studio-caption-note';
  availabilityNote.className = 'studio-watch-disclaimer';
  availabilityNote.textContent = 'Subtítulos en español e inglés: cuando una fuente compatible los proporciona. El reproductor externo original puede tener otras opciones.';
  watch.append(openButton, availabilityNote);

  const dialog = document.createElement('dialog');
  dialog.id = 'studio-player-dialog';
  dialog.className = 'studio-player-dialog';
  dialog.setAttribute('aria-labelledby', 'studio-player-title');
  dialog.innerHTML = `<div class="studio-player-shell">
    <header class="studio-player-top"><div><p class="studio-kicker">REPRODUCTOR WEB · SIN INSTALACIONES</p><h2 id="studio-player-title">Reproducir en CineNova</h2></div><button class="studio-close" type="button" id="studio-player-close" aria-label="Cerrar reproductor">✕</button></header>
    <video id="studio-video" class="studio-video" controls playsinline preload="metadata" controlslist="nodownload" aria-label="Reproductor de video"></video>
    <p role="status" aria-live="polite" id="studio-video-status" class="studio-video-status">Selecciona una fuente disponible.</p>
    <div class="studio-player-controls">
      <label id="studio-episode-row" hidden>Episodio<select id="studio-player-episode"></select></label>
      <label>Fuente<select id="studio-player-source"></select></label>
      <label>Subtítulos<select id="studio-player-captions"><option value="auto">Automáticos (español primero)</option><option value="es">Español</option><option value="en">English</option><option value="off">Desactivados</option></select></label>
    </div>
    <p class="studio-video-legal">Únicamente videos autorizados configurados por el administrador. Subtítulos WebVTT o SRT; su carga puede depender de permisos CORS. Algunos formatos, como HLS, dependen del navegador.</p>
  </div>`;
  document.body.append(dialog);

  function contentKey() {
    const match = /^#(movie|tv)-(\d+)$/.exec(location.hash);
    return detail.open && match ? { type:match[1], id:match[2], key:`${match[1]}:${match[2]}` } : null;
  }
  function stopAndClear() {
    controller?.abort(); controller = null;
    const video = $('studio-video');
    video.pause();
    video.removeAttribute('src');
    while (video.firstChild) video.removeChild(video.firstChild);
    video.load();
    for (const url of urlsToRevoke) URL.revokeObjectURL(url);
    urlsToRevoke = [];
  }
  function refreshAvailability() {
    const item = contentKey();
    const keys = item?.type === 'tv' ? logic.availableEpisodes(entries, item.id) : [];
    const key = item?.type === 'movie' ? item.key : keys[0]?.key;
    activeKey = key || '';
    openButton.hidden = !key || !entries[key]?.length;
    if (!openButton.hidden) {
      const hasCaptions = entries[key].some(source => source.captions.length);
      availabilityNote.textContent = hasCaptions
        ? 'Reproducción directa disponible: selecciona el idioma de subtítulos dentro del reproductor.'
        : 'Reproducción directa disponible, pero no se han configurado subtítulos para esta fuente.';
    } else {
      availabilityNote.textContent = 'La reproducción y los subtítulos dependen de las fuentes disponibles. Se conserva el reproductor externo anterior; esta ficha no tiene una fuente HTML5 autorizada configurada.';
    }
  }
  function applyCaptionLanguage() {
    const video = $('studio-video');
    const option = $('studio-player-captions').value;
    const current = entries[activeKey]?.[currentSource]?.captions || [];
    const selected = logic.preferredCaption(current, option);
    for (const track of video.textTracks) track.mode = track.language === selected && option !== 'off' ? 'showing' : 'disabled';
  }
  async function prepareCaptions(captions, signal) {
    const video = $('studio-video');
    for (const caption of captions) {
      if (signal.aborted) return;
      let src = caption.url;
      if (caption.format === 'srt') {
        try {
          const response = await fetch(src, { signal, headers:{ Accept:'text/plain' } });
          if (!response.ok) throw new Error('Subtítulos no disponibles');
          const length = Number(response.headers.get('content-length') || 0);
          if (length > 1000000) throw new Error('Archivo de subtítulos excesivo');
          const content = await response.text();
          if (signal.aborted) return;
          const blob = new Blob([logic.srtToVtt(content)], { type:'text/vtt' });
          src = URL.createObjectURL(blob);
          urlsToRevoke.push(src);
        } catch (error) {
          if (!signal.aborted) $('studio-video-status').textContent = `No se pudieron cargar subtítulos ${caption.label}. Puedes probar otro idioma.`;
          continue;
        }
      }
      const track = document.createElement('track');
      track.kind = 'subtitles'; track.label = caption.label; track.srclang = caption.lang; track.src = src;
      if (caption.lang === logic.preferredCaption(captions, readPreference())) track.default = true;
      video.append(track);
    }
    if (!signal.aborted) applyCaptionLanguage();
  }
  async function loadSource() {
    stopAndClear();
    const source = entries[activeKey]?.[currentSource];
    if (!source) { $('studio-video-status').textContent = 'No hay fuente disponible.'; return; }
    controller = new AbortController();
    const signal = controller.signal;
    const video = $('studio-video');
    const node = document.createElement('source');
    node.src = source.url; node.type = source.type;
    video.append(node);
    video.load();
    $('studio-video-status').textContent = `Fuente: ${source.label}. Pulsa reproducir para comenzar.`;
    await prepareCaptions(source.captions, signal);
  }
  function updateSourceOptions() {
    const sources = entries[activeKey] || [];
    const select = $('studio-player-source');
    select.replaceChildren();
    sources.forEach((source, index) => {
      const option = document.createElement('option');
      option.value = String(index); option.textContent = source.label; select.append(option);
    });
    currentSource = 0;
    select.value = '0';
    loadSource();
  }
  function openPlayer() {
    const item = contentKey();
    if (!item || openButton.hidden) return;
    const episodes = item.type === 'tv' ? logic.availableEpisodes(entries, item.id) : [];
    const episodeSelect = $('studio-player-episode');
    episodeSelect.replaceChildren();
    for (const ep of episodes) {
      const option = document.createElement('option');
      option.value = ep.key; option.textContent = `Temporada ${ep.season} · Episodio ${ep.episode}`;
      episodeSelect.append(option);
    }
    $('studio-episode-row').hidden = item.type !== 'tv';
    activeKey = item.type === 'tv' ? episodes[0]?.key : item.key;
    episodeSelect.value = activeKey || '';
    $('studio-player-captions').value = readPreference();
    $('studio-player-title').textContent = item.type === 'tv' ? 'Serie · reproducción web' : 'Película · reproducción web';
    dialog.showModal();
    updateSourceOptions();
  }
  openButton.addEventListener('click', openPlayer);
  $('studio-player-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', stopAndClear);
  $('studio-player-episode').addEventListener('change', event => { activeKey = event.target.value; updateSourceOptions(); });
  $('studio-player-source').addEventListener('change', event => { currentSource = Number(event.target.value) || 0; loadSource(); });
  $('studio-player-captions').addEventListener('change', event => { setPreference(event.target.value); applyCaptionLanguage(); });
  $('studio-video').addEventListener('loadedmetadata', applyCaptionLanguage);
  $('studio-video').addEventListener('error', () => { $('studio-video-status').textContent = 'La fuente no se pudo reproducir en este navegador. Prueba otra fuente o el reproductor original.'; });
  window.addEventListener('hashchange', refreshAvailability);
  new MutationObserver(refreshAvailability).observe(detail, { attributes:true, attributeFilter:['open'] });

  fetch('./media-sources.json', { cache:'no-cache' })
    .then(response => response.ok ? response.json() : Promise.reject(new Error('Manifiesto no disponible')))
    .then(json => { entries = logic.normalizeManifest(json); refreshAvailability(); })
    .catch(() => { availabilityNote.textContent = 'Las fuentes directas aún no están configuradas. El reproductor original permanece disponible.'; });
  refreshAvailability();
})();
