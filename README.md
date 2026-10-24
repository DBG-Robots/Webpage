# DBG-Robots Website

Website des Robotik-Wahlfachs am Dietrich-Bonhoeffer-Gymnasium. Reines HTML/CSS/JavaScript, **kein Build-Schritt**.
Regeln, Entscheidungen und Arbeitsstand liegen bewusst nur lokal beim Team (nicht im Repo, wegen Namen und Freigaben).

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
| `src/js/` | `data.js` (JSON laden), `layout.js` (Header/Footer als Web Components), `theme.js` (Hell/Dunkel, Preset, Verspieltheits-Schalter), `styleguide.js` (nur für `/styleguide/`), `home.js` (Startseite), `sponsoren.js` (Sponsoren-Seite), `dom.js` (DOM-Helfer) |
| `content/de/` | Inhalte (Blog, Projekte, Team, Sponsoren) |
| `demos/` | `demos.json` und ein Ordner pro Demo |
| `docs/` | Entscheidungen, Notfall-Anleitung; `docs/referenz/` ist lokal und nicht im Repo |
| `styleguide/` | Interne Kontrollseite (nicht verlinkt) |
| `tests/` | Playwright-Tests (`smoke.spec.js`, `design.spec.js`) |
| `scripts/serve.mjs` | Lokaler Server (`/route/` liefert `/route/index.html`, sonst `404.html`) |

## Design-Bausteine
- **Farben:** `src/css/tokens.css`. Komponenten benutzen nur die Variablen. Presets (`cyan`, `orange`, `gelb`) und `custom` (eigene Farbe, `customColor` in `site-config.json`, Rest wird abgeleitet) setzt `src/js/theme.js` per `data-preset` am `<html>`.
- **Hell/Dunkel:** folgt der Systemeinstellung. Der Schalter im Menü speichert die Wahl nur lokal (`localStorage`, kein Cookie). Ein Inline-Skript im `<head>` jeder Seite setzt sie vor dem ersten Zeichnen. Neue Seiten müssen dieses Skript übernehmen (Vorlage: `index.html`).
- **Schriften:** `assets/fonts/` (WOFF2 `latin`, Herkunft und Version siehe PROGRESS.md „Schriften: Herkunft“, Lizenztexte in `LICENSE-OFL.txt`), eingebunden in `src/css/fonts.css`. Kein externer Dienst.
- **Bausteine:** `src/css/components.css` (Button, Sticker, Platzhalterbild `.ph`, Karte, Maßlinie `.dim`).
- **`/styleguide/`:** interne Kontrollseite (nicht verlinkt, noindex) mit Farben, gemessenen Kontrasten, Schriften und Bausteinen. Auch ihre Texte liegen in `de.json` (Schlüssel `styleguide`), die Preset-Liste in `site-config.json` (`presets`).

## Startseite (Daten und Ablauf)
`index.html` enthält nur Kopf, Header und Footer. `src/js/home.js` baut die Abschnitte aus Daten, `src/css/home.css` gestaltet sie.
| Was | Wo |
|---|---|
| Reihenfolge und Sichtbarkeit der Abschnitte | `site-config.json` → `homeSections` |
| Link-Muster für Projekt- und Beitragsseiten | `site-config.json` → `routes` (`{id}` wird ersetzt) |
| Kennzahlen | `site-config.json` → `stats` (`null` zeigt `[TODO]`, Zahlen zählen beim Sichtbarwerden hoch) |
| Texte, Buttons, Hero-Bild, Überschriften | `content/de/startseite.json` |
| Projektkarten (erste Karte ist breit) | `content/de/projekte.json` |
| Beiträge (die neuesten 3) und Termine (nur kommende, der nächste) | `content/de/blog.json` |
| Sponsorenlogos (ohne Einträge entfällt nur die Logo-Leiste) | `content/de/sponsoren.json` |
| Leerzustände, UI-Texte | `src/i18n/de.json` |
Bild eintragen: `image.src` setzen, sonst erscheint ein beschrifteter Platzhalter. Neue Abschnitte brauchen eine Funktion in `home.js` und einen Eintrag in `homeSections`.

## Sponsoren-Seite
`sponsoren/index.html` + `src/js/sponsoren.js` + `src/css/sponsoren.css`. Texte: `content/de/sponsoren-seite.json`. Logos: `content/de/sponsoren.json` (gemeinsam mit der Startseite, nur Einträge mit `visible`, Logos nur mit Erlaubnis der Sponsoren). Kontakt: `site-config.json` → `contactEmail` (`null` zeigt `[TODO: Kontakt-E-Mail]` statt eines toten Links). Datenschutzhinweis und Leerzustände: `src/i18n/de.json` unter `sponsorPage`. Keine Pakete, keine Preise. Logos liegen immer auf einer hellen Fläche (`--logo-plate`), damit dunkle Logos im Dunkelmodus lesbar bleiben. Empfohlen: Querformat etwa 3:1 bis 2:1, sehr schmale oder sehr breite Logos werden klein dargestellt.

## Grundregel: Daten zuerst
Nichts Änderbares steht fest im HTML oder JS. Texte, Links, Farben, Navigation kommen aus den JSON-Dateien,
damit der Admin später andocken kann. Nur `<title>`, Beschreibung und Open-Graph-Tags stehen pro Seite im HTML.

## Seiten und URLs
Ein Ordner pro Route mit `index.html` (`/team/` = `team/index.html`), das läuft auf jedem statischen Hoster.
Pfade in den Seiten sind absolut (`/src/...`), die Seite muss also im Wurzelverzeichnis der (Sub-)Domain liegen.
Inhalte mit vielen Einträgen (Projekt, Blogbeitrag) bekommen eine feste Seite mit Parameter, z. B. `/projekte/projekt/?id=...`.

## Commit-Hook
`git config core.hooksPath .githooks` blockiert `.env*` und `docs/referenz/` (ist in diesem Klon schon gesetzt).

## Projekte
`projekte/index.html` (Übersicht) und `projekte/projekt/index.html` (Detail, `?id=`), Renderer `src/js/projekte.js`, Stil `src/css/projekte.css`. Projekte stehen in `content/de/projekte.json`: `id`, `visible`, `title`, `teaser`, `image`, `goal`, `build`, `gallery` (Liste aus `src`, `alt`, `caption`), `docs` (`intro`, `parts` aus `name`/`amount`/`note`, `steps` aus `title`/`text`, `files` aus `label`/`href`), `code` (`{ "href": "..." }` oder `null`). Beschriftungen: `content/de/projekte-seite.json`. Ein neues Projekt ist nur ein neuer Eintrag, keine neue HTML-Datei. Leere Felder zeigen `[TODO: ...]`, Galerie und Code-Link erscheinen nur mit Daten. Gemeinsame Bausteine (Bild/Platzhalter, Link-Vorlagen) liegen in `src/js/ui.js`.

## Bilder und Dateien
Feste Ablagepfade, Namensregeln und Formate: `assets/README.md`.

## Textseiten, Team, Blog (Seitenbaukasten)
- Textseiten: `content/de/seiten/<name>.json` = `{ heading, intro, blocks[] }`, gerendert von `src/js/seiten.js`. Fest verlinkt: `mitmachen`, `kontakt`, `impressum`, `datenschutz`. Neue Seite: Datei `content/de/seiten/<name>.json` anlegen (nur Kleinbuchstaben, Ziffern, Bindestrich), aufrufbar unter `/seite/?id=<name>`, Link in `site-config.json` eintragen.
- Bausteine (`type`): `heading`, `text` (Absätze durch Leerzeile), `image`, `gallery`, `button`, `quote`, `divider`, `facts` (`source: "join"` oder `items`), `contact` (E-Mail und Social aus `site-config.json`). `visible: false` blendet einen Baustein aus.
- Team: `content/de/team.json`, Mitglied mit `name`, `role`, `image`, `consent`. Ohne `consent: true` erscheint niemand.
- Blog: `content/de/blog.json` (`posts`: `id`, `date`, `title`, `teaser`, `visible`, `image`, `blocks[]`; `events`: `date`, `title`), Beschriftungen `content/de/blog-seite.json`. Beitrag unter `/blog/beitrag/?id=<id>`.

## Admin (Phase 6)
`admin/index.html` + `admin/config.yml` (Sveltia CMS, lokale Kopie in `admin/vendor/`). Das CMS bearbeitet dieselben JSON-Dateien, die die Seite liest; neue Felder in den Daten brauchen ein Feld in `config.yml` (Test `tests/admin.spec.js` meldet fehlende). Lokal üben: `npm run serve`, `/admin/`, „Work with Local Repository“ (Chromium). Live-Login: `backend.repo` in `config.yml` setzen [TODO: Hosting-Entscheidung]. Titel und Beschreibung: `content/de/meta.json` bearbeiten, dann `npm run meta` (schreibt die HTML-Köpfe, `npm run meta:check` prüft). Die einzige Entwicklungs-Abhängigkeit neben Playwright ist `yaml`: Sie liest `admin/config.yml` nur im Test `tests/admin.spec.js`, damit fehlende Admin-Felder auffallen (kein Laufzeit-Code). Sicherung: `npm run backup` (ZIP). Listen liegen als `{ "items": [...] }` (Sponsoren, Projekte), weil das CMS ein Objekt als Wurzel braucht. Anleitung: `docs/ANLEITUNG-REDAKTION.md`, Notfall: `docs/NOTFALL-OHNE-QUELLCODE.md`.

## Ausprobieren (Phase 7)
`ausprobieren/index.html` (Übersicht, Filter nach Typ) und `ausprobieren/demo/index.html` (Rahmenseite, `?id=`), Renderer `src/js/ausprobieren.js`, Stil `src/css/ausprobieren.css` (nutzt Grundstile aus `projekte.css`). Daten: `demos/demos.json` (`{ items }`, im Admin pflegbar), Beschriftungen `content/de/ausprobieren-seite.json`, Route `routes.demo` in `site-config.json`. Die Demo läuft im `<iframe>`; Vollbild über die Fullscreen-API, auf dem iPhone als CSS-Vollbild mit Schließen-Knopf (Esc schließt ebenfalls). Konvention für neue Demos: `demos/README.md`. `demos/beispiel/` ist nur zum Testen des Rahmens und steht nicht in `demos.json`. Die Demos (Pac-Man, LiDAR Sim) schreibt der Projektleiter im Repo Robotics-Minigames, siehe Phase 8.

## Demos aus dem Minigames-Repo (Phase 8)
`npm run demos` holt Pac-Man und LiDAR Sim (committeter Stand) aus dem Repo, das in `demos/quellen.json` steht, nach `demos/<id>/`. Diese Ordner sind gitignored; der spätere Upload muss vorher `npm run demos` ausführen. Lokales Repo: `MINIGAMES_REPO=/pfad npm run demos`. Details: `demos/README.md`.
