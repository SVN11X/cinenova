[Read this page in English](README.en.md)

# CineNova

Descubre películas y series, guarda tus listas por perfil y consulta en qué plataformas están.

![Exploras el catálogo, guardas un título en tu lista y consultas en qué plataforma está.](docs/images/find.es.svg)

## La idea en un minuto

Es viernes en la noche y no sabes qué ver. Recuerdas que alguien te recomendó una serie, pero no en qué plataforma está.

Con CineNova lo ordenas en un lugar:

1. **🔎 Explora.** Filtra por género, año, idioma o puntuación.
2. **📌 Guarda.** Agrega el título a la lista de tu perfil.
3. **📺 Consulta.** Mira en qué plataformas figura en tu país.
4. **💾 Respalda.** Exporta tus listas a un archivo para no perderlas.

La disponibilidad puede cambiar, así que confírmala en la plataforma.

## Palabras que vas a encontrar

| Palabra | Qué significa |
| --- | --- |
| TMDB | The Movie Database, un sitio con fichas e imágenes de películas y series. |
| Catálogo | La lista de títulos que puedes explorar. |
| Perfil | Un espacio con tu nombre para tener tus propias listas. |
| Plataforma | Un servicio donde se ve contenido pagando o gratis. |

## Inicio rápido

Necesitas [Git](https://git-scm.com/downloads) y [Python](https://www.python.org/downloads/), que aquí solo sirve las páginas en tu equipo. Escribe esto en una terminal, la ventana donde se dan órdenes con texto:

```bash
git clone https://github.com/SVN11X/cinenova
cd cinenova
python -m http.server 8000
```

Deja la terminal abierta y entra a `http://localhost:8000/` en el navegador. Verás la portada con películas y series. Se necesita internet para cargar el catálogo.

## Un paso más: qué pasa por dentro

![TMDB entrega los datos, la página los muestra y tu navegador guarda tus perfiles y listas.](docs/images/how-it-works.es.svg)

La página pide las fichas y las imágenes a TMDB y las muestra. Tus perfiles, listas y progreso quedan en tu navegador, sin sincronizarse entre equipos. No hay un paso de compilación.

La página también incluye un reproductor que carga video desde un proveedor externo definido en `config.js`. Este proyecto no verifica que ese proveedor tenga derechos para ofrecer el contenido. Para uso legítimo, revisa las plataformas que muestra la ficha o configura solo [fuentes propias o autorizadas](MEJORAS_CINENOVA.md).

## Para profundizar

| Si quieres | Lee |
| --- | --- |
| Conocer las funciones, la configuración y los límites | [Mejoras](MEJORAS_CINENOVA.md) |
| Saber qué se probó | [Validación](VALIDACION.md) |

## Contribuir

No hay una guía de contribución. Antes de proponer un cambio, ejecuta `npm run check` con [Node.js](https://nodejs.org/) 20 o superior.

## Licencia

Todavía no se eligió una licencia, así que los derechos siguen siendo del autor. El catálogo y las imágenes vienen de [TMDB](https://www.themoviedb.org) y conservan sus condiciones.
