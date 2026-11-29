# Demos (Konvention)
- Jede Demo liegt in `demos/<name>/` und ist in sich geschlossen (HTML, CSS, JS, keine schweren Bibliotheken). Sie ist auch direkt aufrufbar und hat einen Link „← Zur Seite“.
- Sie lädt `/src/css/tokens.css` und liest das Theme aus `localStorage` (siehe `demos/beispiel/index.html`), damit sie zum hellen oder dunklen Modus der Seite passt.
- Touch, Tastatur und Maus gleichwertig; auf Handys `touch-action` setzen, damit die Seite nicht mitscrollt.
- Eintrag in `demos/demos.json` (`items`): `id`, `visible`, `title`, `description`, `type` (`game` oder `simulation`), `difficulty` (`easy`, `medium`, `hard`), `image` (`src`, `alt`, `caption`), `path` (z. B. `/demos/<name>/`), `controls` (Steuerungshinweis). Im Admin unter „Ausprobieren“ pflegbar.
- Level als `levels.json` im Demo-Ordner; pro Demo eine kurze README (Idee, Steuerung, Level hinzufügen).
- `demos/beispiel/` ist nur zum Testen des Rahmens und steht nicht in `demos.json`.

## Demos aus dem Minigames-Repo (automatisch)
- Der CPU Playground kommt aus dem öffentlichen Repo `Merlin2LmmL/Verilog` (Ordner `CPU/ui`, eigene Angabe `repo` in `quellen.json`). Die Beispiele „Video“ (Bad Apple) und „Platformer“ (Grafiken aus fremden Sprite-Sheets) werden wegen der Bildrechte nicht übernommen (`ohneBeispiele`). Benennt das Quell-Repo ein Beispiel um, bricht `npm run demos` ab.
- Pac-Man und die LiDAR Sim kommen aus dem Repo `Robotics-Minigames`. Woher genau, steht in `demos/quellen.json` (Repo, Branch, Ordner, Ausschlüsse).
- `npm run demos` holt den **committeten** Stand des Branches nach `demos/<id>/`. Halbfertige lokale Änderungen kommen nie mit. Für ein lokales Repo: `MINIGAMES_REPO=/pfad/zum/repo npm run demos`.
- Die Ordner `demos/pacman/` und `demos/lidar-sim/` stehen in `.gitignore`: Der Code liegt nur im Minigames-Repo, der Upload auf den Schulserver holt ihn jedes Mal frisch. So kommen neue Commits automatisch mit.
- Empfehlung: im Minigames-Repo einen Branch `live` anlegen und in `quellen.json` eintragen. Dann geht nur online, was bewusst nach `live` übernommen wird.
- Neue Demo: in `quellen.json` eintragen. `npm run demos` legt sie in `demos.json` **versteckt** an; sichtbar wird sie erst, wenn im Admin Texte stehen und „Sichtbar“ angehakt ist.
