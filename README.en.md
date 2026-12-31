[Lee esta página en español](README.md)

# CineNova

Discover movies and series, keep your lists by profile and check which platforms have them.

![You explore the catalog, save a title to your list and check which platform has it.](docs/images/find.en.svg)

## The idea in one minute

It is Friday night and you do not know what to watch. You remember someone recommended a series, but not which platform has it.

With CineNova you sort it out in one place:

1. **🔎 Explore.** Filter by genre, year, language or score.
2. **📌 Save.** Add the title to the list of your profile.
3. **📺 Check.** See which platforms list it in your country.
4. **💾 Back up.** Export your lists to a file so you do not lose them.

Availability can change, so confirm it on the platform. The page is in Spanish.

## Words you will find

| Word | What it means |
| --- | --- |
| TMDB | The Movie Database, a site with facts and images of movies and series. |
| Catalog | The list of titles you can explore. |
| Profile | A space with your name to keep your own lists. |
| Platform | A service where you watch content, paid or free. |

## Quick start

You need [Git](https://git-scm.com/downloads) and [Python](https://www.python.org/downloads/), which here only serves the pages on your computer. Type this in a terminal, the window where you give orders with text:

```bash
git clone https://github.com/SVN11X/cinenova
cd cinenova
python -m http.server 8000
```

Leave the terminal open and go to `http://localhost:8000/` in the browser. You see the home page with movies and series. The catalog needs internet to load.

## One step further: what happens inside

![TMDB provides the data, the page shows it and your browser keeps your profiles and lists.](docs/images/how-it-works.en.svg)

The page asks TMDB for the facts and images and shows them. Your profiles, lists and progress stay in your browser, with no sync between computers. There is no build step.

The page also includes a player that loads video from an external provider set in `config.js`. This project does not verify that the provider has the rights to offer the content. For legitimate use, check the platforms that the title page shows, or set up only [your own or authorized sources](MEJORAS_CINENOVA.md).

## Go deeper

The documents are in Spanish.

| If you want to | Read |
| --- | --- |
| Know the functions, settings and limits | [Improvements](MEJORAS_CINENOVA.md) |
| Know what was tested | [Validation](VALIDACION.md) |

## Contributing

There is no contributing guide. Before you propose a change, run `npm run check` with [Node.js](https://nodejs.org/) 20 or later.

## License

No license was chosen yet, so the rights stay with the author. The catalog and images come from [TMDB](https://www.themoviedb.org) and keep its terms.
