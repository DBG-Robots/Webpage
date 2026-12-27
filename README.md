# DBG-Robots Website

Die Website des Robotik-Wahlfachs am Dietrich-Bonhoeffer-Gymnasium. Sie zeigt, wer wir sind und woran wir bauen, und sie lädt zum Mitmachen, Unterstützen und Ausprobieren ein.

Die Seite besteht aus fertigen Dateien (HTML, CSS, JavaScript). Es gibt keinen Build-Schritt, keine Datenbank und kein Tracking. Alle Inhalte liegen als JSON-Dateien im Projekt und lassen sich über einen eingebauten Admin-Bereich ohne Programmierkenntnisse bearbeiten.

## Lokal starten

Du brauchst [Node.js](https://nodejs.org/) (Version 18 oder neuer).

```
npm install
npm run demos      # holt die Spiele und Simulationen für „Ausprobieren“
npm run serve      # Seite unter http://localhost:8080/
```

Der Befehl `npm run demos` ist nur nötig, wenn du die Demos sehen willst. Er braucht Zugriff auf das Repo mit den Minigames. Liegt es bei dir schon lokal, geht es so: `MINIGAMES_REPO=/pfad/zum/repo npm run demos`.

### Inhalte bearbeiten
1. `npm run serve` starten und `http://localhost:8080/admin/` öffnen. **Das geht nur in Chrome, Chromium oder Edge.** Firefox und Safari unterstützen den nötigen Dateizugriff nicht.
2. „Work with Local Repository“ wählen und den Projektordner auswählen.
3. Änderungen werden direkt in die Dateien geschrieben. Seite neu laden, fertig. Committet wird nichts automatisch.
4. Seitentitel und Beschreibungen stehen fest im HTML. Nach einer Änderung in `content/de/meta.json` hilft `npm run meta`.

### Tests und Sicherung
```
npx playwright install chromium webkit   # einmalig, Browser für die Tests
npm test                                 # schnell (ca. 1–2 Min.): nur Chromium, 1280 px
npm run test:alle                        # voll: Chromium und WebKit, 375 / 768 / 1280 px (bei Layout-Änderungen und vor dem Upload)
npm run backup                           # alle Inhalte als ZIP sichern
```
Unter Linux braucht WebKit Systempakete: `sudo npx playwright install-deps webkit`.

## Roboterbilder
Die CAD-Bilder und Animationen unter `assets/img/projekte/<id>/cad/` stammen aus den Releases der Roboter-Repos. Beim Veröffentlichen (bei jedem Push und einmal täglich) ersetzt `scripts/roboter-medien.mjs` sie durch die Dateien aus dem neuesten Release. Ein weiteres Bild kommt dazu, indem du es einmal in den Ordner legst und in `content/de/projekte.json` einträgst.

## Die Seiten

| Seite | Was sie tut | Für wen |
|---|---|---|
| **Startseite** `/` | Zeigt auf einen Blick, wer wir sind: den Weg durch die Stufen von LEGO bis zur eigenen Forschung, Projekte, Neuigkeiten und den nächsten Termin. | alle, besonders Eltern und Interessierte |
| **Team** `/team/` | Stellt die Arbeitsbereiche und, mit Einverständnis, die Mitglieder vor. | Eltern, Schule, Presse |
| **Projekte** `/projekte/` | Übersicht der Roboter mit Baustand. Jede Detailseite zeigt Ziel, Aufbau, Stückliste und Baudokumentation. | andere Teams, Sponsoren, Presse |
| **Neuigkeiten** `/blog/` | Berichte und eine Terminleiste mit allen kommenden Terminen. | alle |
| **Ausprobieren** `/ausprobieren/` | Spiele und Simulationen, die spielerisch an Programmieren und Robotik heranführen. Jede läuft in einer eigenen Rahmenseite, mit Vollbild auch auf dem Handy. | Neugierige, Schüler:innen |
| **Sponsoren** `/sponsoren/` | Warum man uns unterstützen kann, woran wir bauen, wie der Kontakt abläuft und wer uns schon unterstützt. | Sponsoren, Förderer |
| **Mitmachen** `/mitmachen/` | Wie der Einstieg klappt, was man lernt, häufige Fragen und der Kontakt zur Anmeldung. | neue Mitglieder, Eltern |
| **Kontakt** `/kontakt/` | E-Mail, Social Media und Links zu den wichtigsten Seiten. | alle |
| **Impressum** und **Datenschutz** | Pflichtseiten, im Footer verlinkt. | alle |
| **Projektdetail** `/projekte/projekt/?id=…` | Eine Seite pro Roboter mit Datenblatt, Baudokumentation und Stückliste. | andere Teams, Sponsoren |
| **Beitrag** `/blog/beitrag/?id=…` | Ein einzelner Blogbeitrag. | alle |
| **Demo-Rahmen** `/ausprobieren/demo/?id=…` | Rahmenseite einer einzelnen Demo mit Zurück-Knopf und Vollbild. | Neugierige |
| **Weitere Textseiten** `/seite/?id=…` | Im Admin neu anlegbar, aus Bausteinen wie Text, Bild, Galerie, Button, Zitat. | je nach Inhalt |
| **Fehlerseite** `/404.html` | Erscheint, wenn eine Adresse nicht existiert. | alle |
| **Admin** `/admin/` | Bearbeitungsbereich für Inhalte, Bilder, Farben und Navigation. Nicht verlinkt, nur für das Team. | Redaktion und Technik |
| **Styleguide** `/styleguide/` | Interne Kontrollseite mit Farben, Schriften und Bausteinen. Nicht verlinkt. | Team |

## Zielgruppen
- **Eltern und neue Mitglieder:** Sie sollen sofort sehen, dass bei uns jede:r einsteigen kann, auch ohne Vorwissen und mit LEGO.
- **Sponsoren:** Sie sollen sehen, dass sich das Team entwickelt und Unterstützung lohnt, ohne dass wir mehr behaupten, als wahr ist.
- **Schule, Presse, Öffentlichkeit:** Sie finden schnell, wer wir sind und woran wir arbeiten.
- **Andere Teams:** Sie finden Baudokumentation und einen Kontaktweg.
- **Neugierige:** Sie finden Spiele und Simulationen zum Ausprobieren.

## Projektaufbau

| Pfad | Inhalt |
|---|---|
| `site-config.json` | Teamname, Navigation, Footer-Links, Kontakt, Kennzahlen, Farbe, Schalter |
| `content/de/` | Alle Inhalte als JSON: Startseite, Projekte, Team, Blog, Sponsoren, Textseiten |
| `src/i18n/de.json` | Alle Beschriftungen und Hinweistexte der Oberfläche |
| `src/css/`, `src/js/` | Gestaltung und Seitenlogik (Web Components für Header und Footer) |
| `assets/` | Bilder und selbst gehostete Schriften |
| `demos/` | Liste der Demos (`demos.json`) und die Quelle der Spiele (`quellen.json`) |
| `admin/` | Admin-Bereich (Sveltia CMS) |
| `scripts/` | Lokaler Server, Meta-Abgleich, Backup, Demo-Sync, Logo-Generator (siehe unten) |
| `tests/` | Playwright-Tests |
| `styleguide/` | Interne Kontrollseite für Farben, Schriften und Bausteine (nicht verlinkt) |

### Logo
Alle Logo-Dateien in `assets/img/site/logo/` (Logo, Signet, Icon, Favicon, jeweils hell, dunkel, einfarbig) werden aus `scripts/logo.py` erzeugt, nicht von Hand bearbeitet. Braucht Python 3 und `fontTools` (für den Schriftzug ROBOTS).
```
python3 scripts/logo.py assets/img/site/logo            # alle Logo-Dateien neu schreiben
python3 scripts/logo-varianten.py /tmp/logo-varianten   # D-Varianten vergleichen, dann vergleich.html öffnen
```
Das D ist ein Roboterarm, seine Form steht in `D_VARIANTS` in `scripts/logo.py` (Gelenkpunkte und Greiferspitze). Neue Form: Eintrag ergänzen, mit `logo-varianten.py` vergleichen, als `"a"` übernehmen, Logo neu erzeugen. Im Admin lässt sich das Logo als fertige SVG-Datei austauschen.

Wichtigste Regel: Nichts Änderbares steht fest im Code. Texte, Links, Farben und Navigation kommen aus den JSON-Dateien. Nur Titel, Beschreibung und Link-Vorschau jeder Seite stehen im HTML.

## Veröffentlichen
Die Seite besteht nur aus statischen Dateien und kann auf jedem Webserver liegen. Pfade sind absolut (`/src/...`), die Seite muss also im Wurzelverzeichnis der (Sub-)Domain liegen. Vor dem Hochladen `npm run demos` ausführen, weil die Demo-Ordner nicht im Repo liegen. Außerdem `node scripts/version.mjs` ausführen (in einer GitHub Action mit `actions/checkout` und `fetch-depth: 0`, sonst fehlt der Verlauf und das Skript bricht ab): Das schreibt `version.json` (Revisionsnummer = Zahl der Commits, Datum des letzten Commits) für die Zeile „Rev. … · Stand …“ im Footer. Die Datei liegt nicht im Repo, der lokale Server (`npm run serve`) liefert sie direkt aus Git. Fehlt sie auf dem Server, bleibt die Zeile einfach leer.

## Lizenzen
Schriften: Archivo, Instrument Sans und JetBrains Mono (SIL Open Font License, Lizenztext in `assets/fonts/`). Das Admin-CMS (Sveltia) liegt in `admin/vendor/`.
