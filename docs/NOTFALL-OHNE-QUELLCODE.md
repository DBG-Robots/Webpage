# Notfall: Wir haben keinen Quellcode-Zugriff mehr

- **Was geht über den Admin?** Alle Texte, Bilder, Sponsoren, Team, Projekte, Blog, Termine, Seiten, Navigation, Farbe, Verspieltheit (siehe docs/ANLEITUNG-REDAKTION.md). Nicht: Code und Demos.
- **Wen frage ich?** Technische Ansprechperson: [TODO]. Zweite Eigner:in (Lehrkraft): [TODO]. Team-Postfach: [TODO]
- **Wo liegt das Backup?** `npm run backup` erzeugt eine ZIP mit allen Inhalten. [TODO: Ablageort und Rhythmus, z. B. einmal im Quartal im Team-Laufwerk]. Zusätzlich liegt alles im Repository.
- **Wer hat Zugang zu Repo, Hosting, Domain?** [TODO]
- **Wiederherstellen:** ZIP im Projektordner entpacken, Seite prüfen. Danach `npm run meta`, falls Titel und Beschreibungen geändert wurden.
- **Wenn der Admin nicht mehr geht:** Die Inhalte sind einfache JSON-Dateien (`content/de/`, `site-config.json`, `src/i18n/de.json`) und lassen sich in jedem Texteditor ändern.
