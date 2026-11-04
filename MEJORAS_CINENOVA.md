# CineNova Studio v6 — actualización integral incremental

Se diseñó sobre la estructura pública observada de `SVN11X/cinenova` (rama `main`, 4 de noviembre de 2026). **No sustituye** el motor de perfiles `cinenova_library_v2` ni borra favoritos, historial o progreso. No hay compilación ni dependencias npm de ejecución.

## Funciones incorporadas

- **Rediseño visual premium**: diseño más cinematográfico, nueva paleta, cabecera y botones mejorados, tarjetas elevables, cartelera inmersiva, rejillas adaptables, diálogos y modo alto contraste. Respeta `prefers-reduced-motion`.
- **Explorador Pro**: filtros por película/serie, género, años, valoración, idioma original y orden; resultados paginados; persistencia opcional de filtros.
- **Sugerencias personalizadas locales**: descubre un género predominante de los favoritos del perfil activo y propone nuevos títulos, sin IA remota ni carga de datos personales en un servidor propio.
- **Radar de estrenos**: bloque de próximos estrenos de cine por región vía TMDB, con indicación de que las fechas están sujetas a cambios.
- **Dónde verla**: muestra proveedores de suscripción/gratuitos/alquiler/compra por país desde TMDB/JustWatch; enlace a ficha de disponibilidad de TMDB; tráiler disponible en YouTube. No inventa enlaces directos ni garantiza disponibilidad.
- **Portabilidad**: exporta la biblioteca local `cinenova_library_v2` en JSON; importa con validación, deduplicación y confirmación de reemplazo. Límites: seis perfiles, 5000 títulos por lista, 5 MB por archivo.
- **Backend opcional**: Worker de Cloudflare con token TMDB privado, endpoints permitidos y caching de metadatos.
- **Reproductor HTML5 opcional**: selecciona fuentes autorizadas de MP4, WebM, Ogg o HLS cuando el navegador lo soporta; controla selección de episodio, calidad/fuente, pausa y volumen mediante controles HTML5. No instala extensiones ni reproductores en los equipos visitantes. El reproductor externo original se preserva.
- **Subtítulos integrados a fuentes compatibles**: pistas WebVTT directas o subtítulos SRT convertidos a WebVTT en el navegador, selección de español/inglés, priorización automática de español y opción de desactivar. Solo funciona donde existan pistas proporcionadas por una fuente compatible.
- **Calidad**: diez pruebas unitarias sin dependencias y workflow de GitHub Actions.

## Instalación mediante parche

Desde la carpeta del repositorio clonado, con cambios de trabajo guardados:

```powershell
git switch main
git pull --ff-only
git apply --check "$env:USERPROFILE\Downloads\cinenova-studio-v6-completo.patch"
git apply "$env:USERPROFILE\Downloads\cinenova-studio-v6-completo.patch"
npm run check
git add .
git commit -m "feat: CineNova Studio v6 discovery, providers, backup and visual redesign"
git push origin main
```

Si prefieres el ZIP, extrae `cinenova-studio-v6-completo.zip` y ejecuta desde PowerShell:

```powershell
python "RUTA\A\cinenova-studio-v6-completo\install.py" "RUTA\A\cinenova"
cd "RUTA\A\cinenova"
npm run check
```

El instalador hace copia local de los cuatro archivos que modifica en `.git/cinenova-backup-v6/` y copia los archivos nuevos; rechaza archivos ya diferentes al patrón esperado. Los cambios son idempotentes si ya se aplicaron.

## Reproducción y subtítulos sin instalaciones (configuración del administrador)

**El usuario final no instala nada**: abre la página de CineNova en un navegador moderno y, si existe una fuente autorizada compatible, reproduce el video con controles nativos y sus pistas de subtítulos. No se utiliza una aplicación externa, `npm`, extensiones ni complementos. El código se entrega en archivos estáticos y funciona en GitHub Pages.

El archivo `media-sources.json` incluido **comienza vacío intencionalmente** (`"entries": {}`). Para habilitar títulos que administres legalmente, edita este JSON **como operador del sitio**, siguiendo `media-sources.example.json`. Las claves se identifican por el TMDB ID:

- `movie:123` para una película.
- `tv:456:1:1` para una serie, temporada 1, episodio 1.
- Cada clave apunta a un arreglo de fuentes con `label`, `url` HTTPS y `type` (`video/mp4`, `video/webm`, `video/ogg`, `application/vnd.apple.mpegurl`) y una lista `captions` con `lang`, `label`, `url`, `format` (`vtt` o `srt`).

Pistas disponibles de subtítulos: español y/o inglés (o idiomas adicionales si están definidos). Se prioriza español, luego inglés, y finalmente otro idioma. No se generan ni se descargan automáticamente subtítulos de películas cuyos derechos/licencias de acceso no permitan integración. Para subtítulos ubicados en otro dominio es necesario que el servidor externo permita lectura mediante CORS, especialmente con SRT. HLS solo se reproduce de forma nativa en ciertos navegadores; DRM de proveedores comerciales no se puede omitir. Los enlaces del JSON de ejemplo son ficticios y **no reproducen contenido**.

Los videos y pistas solo estarán disponibles cuando se hayan configurado URLs autorizadas y válidas. **No se promete que todas las películas tengan video o subtítulos**, ni se altera la configuración anterior de reproducción externa. No se incorporan proxies para eludir bloqueos ni scrapers de contenido sin autorización.

## Opcional: proteger la credencial de TMDB

**Importante**: `config.js` original contiene una API key pública. El parche no puede revocarla ni sustituirla en TMDB automáticamente. Para dejar de exponerla:

1. Crea un *TMDB API Read Access Token* y despliega el Worker (`worker/index.js`) desde tu cuenta de Cloudflare.
2. Copia `worker/wrangler.toml.example` a `worker/wrangler.toml` y configura `ALLOWED_ORIGINS` con el origen real de la página, por ejemplo `https://svn11x.github.io`. Si usas un dominio personalizado, añade ese origen.
3. Dentro de `worker`, ejecuta `npx wrangler login`, `npx wrangler secret put TMDB_READ_TOKEN` y `npx wrangler deploy`.
4. Copia y adapta `worker/config.worker.example.js` a `config.js`, colocando la URL real de tu Worker en `apiBase`. Debe terminar en `/api`.
5. **Rota o revoca la key v3 ya publicada** en tu cuenta de TMDB. Revisa las condiciones de uso y límites de TMDB. El token no debe subirse a Git.

Este Worker es un gateway público **solo para metadatos permitidos**: no actúa como protección antiabuso absoluta, ni como proxy de reproducción, ni como herramienta para eludir firewalls. Para producción pública con mucho tráfico se recomienda añadir rate limiting y reglas WAF de Cloudflare.

## Seguridad y copyright

No se añadieron proxies de evasión ni scrapers de sitios de streaming que puedan vulnerar derechos de autor. CineNova ahora facilita consultar **opciones legítimas de disponibilidad**. El reproductor anterior sigue teniendo su configuración existente en `config.js` y requiere una revisión independiente de derechos, confiabilidad y compatibilidad. Es recomendable retirar los proveedores no autorizados y configurar solo fuentes propias o autorizadas.

Requisitos de atribución: TMDB y JustWatch. El aviso de TMDB se incorpora al pie. Para uso público, añade también el **logo oficial de TMDB** según sus normas de atribución: <https://www.themoviedb.org/about/logos-attribution>.

## Validación ejecutada / límites

- `node --check` pasó en los nuevos módulos y las **diez** pruebas unitarias de `core/engine.js` y `core/playback.js` pasan en Node.js 22.
- No se ejecutó prueba end-to-end real de la página ni se verificó despliegue en GitHub Pages porque en este entorno no se pudo clonar el repositorio directamente. `git apply --check` se probará con un fixture que contiene los fragmentos públicos inspeccionados. Es obligatorio ejecutar los checks en tu clon y revisar la interfaz.
- El backup migra únicamente el esquema local v2, sin sincronización real entre dispositivos. La sincronización multi-dispositivo requiere un backend de usuarios, consentimiento y seguridad adicionales.

## Próximas etapas recomendadas

Integrar pruebas Playwright sobre la app real, llevar más lógica de `app.js` a módulos con interfaces estables, medir Core Web Vitals, revisar exhaustivamente accesibilidad WCAG, añadir autenticación/sincronización opt-in y permitir proveedores de streaming **solo con autorización**.
