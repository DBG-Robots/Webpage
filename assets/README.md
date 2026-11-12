# Ablage für Bilder und Dateien

Feste Pfade, damit Redaktion und Admin immer wissen, wohin etwas gehört. In den JSON-Dateien steht der Pfad ab `/assets/...`. Dateinamen: Kleinbuchstaben, Ziffern und Bindestriche, keine Umlaute, keine Leerzeichen.

| Was | Ordner | Beispiel |
|---|---|---|
| Logo, Hero, Link-Vorschaubild, 404-Bild, Favicon | `assets/img/site/` | `hero.webp`, `404.webp`, `og.webp`, `logo-hell.svg`, `logo-dunkel.svg` |
| Projektbilder | `assets/img/projekte/<projekt-id>/` | `titel.webp`, `01.webp`, `02.webp` |
| Teamfotos (nur mit Einverständnis) | `assets/img/team/` | `vorname-nachname.webp` |
| Sponsorenlogos (nur mit Erlaubnis) | `assets/img/sponsoren/` | `firmenname.svg` |
| Blogbilder | `assets/img/blog/<beitrag-id>/` | `titel.webp` |
| Baudokumentation (CAD, Schaltplan, Stückliste als Datei) | `assets/docs/projekte/<projekt-id>/` | `schaltplan.pdf` |
| Schriften | `assets/fonts/` | nicht anfassen |

`<projekt-id>` ist die `id` aus `content/de/projekte.json`, `<beitrag-id>` die `id` aus `content/de/blog.json`.

**Automatische Verkleinerung:** Bilder, die im Admin hochgeladen werden, wandelt der Admin selbst in WebP um (höchstens 1600 px breit). Als Absicherung räumt nach jedem Push auf `main` die GitHub Action „Bilder aufräumen“ (`.github/workflows/bilder.yml`, Skript `scripts/bilder.py`) auf: JPG/PNG werden zu WebP, zu breite Bilder werden verkleinert, Dateinamen bereinigt (Kleinbuchstaben, keine Umlaute oder Leerzeichen) und die Pfade in den Inhalten angepasst. EXIF-Daten wie GPS fallen dabei weg. Lokal: `python3 scripts/bilder.py` (oder `--check` zum Nachsehen).

**Formate:** Fotos als WebP (Breite höchstens 1600 px, Ziel unter 300 KB), Logos als SVG, sonst PNG. Dokumente als PDF. Kein Schullogo und keine Rohbilder ablegen (siehe `.gitignore` und Pre-Commit-Hook).
**Alt-Text** gehört zu jedem Bild in die JSON (`alt`), Beschriftung in `caption`.
