# DBG-Robots Website

Website des Robotik-Wahlfachs am Dietrich-Bonhoeffer-Gymnasium. Reines HTML/CSS/JavaScript, **kein Build-Schritt**.
Alle Regeln und Entscheidungen stehen in `CLAUDE.md`, der Arbeitsstand in `PROGRESS.md`.

## Starten
```
npm install
PLAYWRIGHT_BROWSERS_PATH=0 npx playwright install chromium webkit   # einmalig, Browser liegen im Projekt
npm run serve        # http://localhost:8080/
npm test             # Smoke-Tests, Chromium + WebKit, 375/768/1280 px
```
Unter Linux braucht WebKit Systempakete: `sudo npx playwright install-deps webkit`.

Einzige Abhängigkeit: `@playwright/test` (nur zum Testen und für Screenshots in Chromium und WebKit, gehört nicht zur Seite).

## Aufbau
| Pfad | Inhalt |
|---|---|
| `site-config.json` | Teamname, Navigation, Footer-Links, Kontakt, Kennzahlen, Schalter |
| `src/i18n/de.json` | Alle UI-Texte (später `en.json`) |
| `src/css/` | `tokens.css` (Farben), `base.css` (Grundlagen) |
| `src/js/` | `data.js` (JSON laden), `layout.js` (Header/Footer als Web Components) |
| `content/de/` | Inhalte (Blog, Projekte, Team, Sponsoren) |
| `demos/` | `demos.json` und ein Ordner pro Demo |
| `docs/` | Entscheidungen, Notfall-Anleitung; `docs/referenz/` ist lokal und nicht im Repo |
| `scripts/serve.mjs` | Lokaler Server (`/route/` liefert `/route/index.html`, sonst `404.html`) |

## Grundregel: Daten zuerst
Nichts Änderbares steht fest im HTML oder JS. Texte, Links, Farben, Navigation kommen aus den JSON-Dateien,
damit der Admin später andocken kann. Nur `<title>`, Beschreibung und Open-Graph-Tags stehen pro Seite im HTML.

## Seiten und URLs
Ein Ordner pro Route mit `index.html` (`/team/` = `team/index.html`), das läuft auf jedem statischen Hoster.
Pfade in den Seiten sind absolut (`/src/...`), die Seite muss also im Wurzelverzeichnis der (Sub-)Domain liegen.
Inhalte mit vielen Einträgen (Projekt, Blogbeitrag) bekommen eine feste Seite mit Parameter, z. B. `/projekte/projekt/?id=...`.

## Commit-Hook
`git config core.hooksPath .githooks` blockiert `.env*` und `docs/referenz/` (ist in diesem Klon schon gesetzt).
