# Demos (Konvention)
- Jede Demo liegt in `demos/<name>/` und ist in sich geschlossen (HTML, CSS, JS, keine schweren Bibliotheken). Sie ist auch direkt aufrufbar und hat einen Link „← Zur Seite“.
- Sie lädt `/src/css/tokens.css` und liest das Theme aus `localStorage` (siehe `demos/beispiel/index.html`), damit sie zum hellen oder dunklen Modus der Seite passt.
- Touch, Tastatur und Maus gleichwertig; auf Handys `touch-action` setzen, damit die Seite nicht mitscrollt.
- Eintrag in `demos/demos.json` (`items`): `id`, `visible`, `title`, `description`, `type` (`game` oder `simulation`), `difficulty` (`easy`, `medium`, `hard`), `image` (`src`, `alt`, `caption`), `path` (z. B. `/demos/<name>/`), `controls` (Steuerungshinweis). Im Admin unter „Ausprobieren“ pflegbar.
- Level als `levels.json` im Demo-Ordner; pro Demo eine kurze README (Idee, Steuerung, Level hinzufügen).
- `demos/beispiel/` ist nur zum Testen des Rahmens und steht nicht in `demos.json`.
