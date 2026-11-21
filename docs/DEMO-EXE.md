# Demo zum Verschicken (eine Datei pro System)

`npm run demo:exe` baut aus der Website eine einzelne ausführbare Datei für Windows, Linux und Mac (Apple-Chip und Intel). Sie enthält die Seite und einen kleinen Webserver, startet den Browser und braucht keine Installation. Der Ordner mit den Dateien steht neben dem Projekt: `../DBG-Webpage-Demo/`.

- Technik: Node „Single Executable“ (`scripts/demo-exe.mjs`). Beim Bauen werden die offiziellen Node-Programme von nodejs.org geladen (Cache in `~/.cache/dbg-demo-exe/`) und mit `postject` die Seite eingebettet. Gebaut wird mit der Node-Version, mit der das Skript läuft.
- Nur ein Ziel bauen: `node scripts/demo-exe.mjs --ziele win-x64` (weitere: linux-x64, mac-arm64, mac-x64).
- **Nicht enthalten:** Admin, Doku, Tests, Skripte, Styleguide, Beispiel-Demo, Markdown-Dateien. Die Revisionszeile im Footer fehlt (kommt sonst aus Git).
- **Vor dem Bauen:** `npm run demos`, damit Pacman und LiDAR-Simulation im Repo liegen (sie sind nicht eingecheckt), und `npm run uebersetzen:pruefen`.
- **Windows** zeigt bei der unsignierten Datei die SmartScreen-Warnung („Weitere Informationen“ > „Trotzdem ausführen“). **Mac** braucht `xattr -cr`, `chmod +x` und `codesign --force --sign -` (steht im LIES-MICH der Zips). Ein Signieren mit Zertifikat wäre nur für eine öffentliche Verteilung sinnvoll.
- Die Demo ist ein Stand zum Anschauen. Nach Änderungen an der Seite neu bauen.
