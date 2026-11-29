# Änderungen an der Website selbst anfordern (für alle im Roboterkurs)

Die Website liegt auf GitHub: **https://github.com/DBG-Robots/Webpage**. Alle aus dem Kurs sind in der GitHub-Organisation DBG-Robots. Geschrieben wird aber nicht direkt in die Hauptversion, sondern über einen **Pull Request (PR)**: Du machst deine Änderung in einer eigenen Kopie, stellst sie vor, die Redaktion schaut drüber und übernimmt sie. So kann nichts aus Versehen kaputtgehen, und jede Änderung ist nachvollziehbar und rückgängig zu machen.

Diese Anleitung ist die lange Fassung. Die kurze steht in der Nachricht an den Kurs.

## Überblick in einem Bild

1. Repo **forken** (eigene Kopie auf GitHub)
2. Fork **lokal klonen**
3. **Neuen Branch** anlegen
4. Ändern, entweder im **Admin** (empfohlen) oder direkt in den Dateien
5. **Übersetzung** prüfen
6. **Committen und pushen**
7. **Pull Request** stellen
8. Rückmeldungen einarbeiten, bis die Redaktion übernimmt

Wenn du nur eine kleine Textänderung willst und dir das alles zu viel ist: Schreib sie einfach Merlin oder Clemens. Du musst nichts von dem hier machen, um etwas anzufragen.

## Wer darf was ändern?

| Stufe | Wer | Darf ändern |
|---|---|---|
| Maintainer | Merlin, Herr Roth | alles |
| Redaktion | Clemens | Inhalte (`content/`), Bilder (`assets/img/`), `site-config.json`, `src/i18n/de.json`, `demos/demos.json` |
| Projekte | Boris | zusätzlich Projekte und Roboter (`content/de/projekte.json`, `content/en/projekte.json`, `assets/img/projekte/`) |
| Blog | Boris | zusätzlich Blogbeiträge und Termine (`content/de/blog.json`, `content/en/blog.json`) und Blog-Bilder (`assets/img/blog/`) |
| Mitglieder | alle anderen aus dem Kurs | den **eigenen Steckbrief** (`content/de/team/<deinname>.json`, englisch `content/en/team/<deinname>.json`) und eigene Fotos |

Dazu gibt es eine automatische Prüfung am PR („Steckbrief-Prüfung“). Sie wird rot, wenn dein PR etwas ändert, das du nicht ändern darfst. Das ist kein Fehler von dir, sondern der Hinweis, dass die Änderung über jemand anderen laufen muss. Die genauen Regeln stehen in `docs/TEAM-PRS.md`.

**Blogbeitrag schreiben (mit Blog-Rechten):** Der Ablauf ist derselbe wie unten (Fork, Branch, Pull Request). Im Admin: **Blog und Termine** → Beiträge → Hinzufügen (die Felder erklärt `docs/ANLEITUNG-REDAKTION.md`). Bilder gehören nach `assets/img/blog/<beitrag-id>/`, die englische Fassung nach `content/en/blog.json` (Schritt 5).

Nicht erlaubt für Mitglieder: Bereich, Einverständnis und Sichtbarkeit im eigenen Steckbrief, fremde Steckbriefe, Dateien anlegen, löschen oder umbenennen (Ausnahmen: eigene Fotos und die eigene englische Datei). Bereich, Einverständnis und Sichtbarkeit gehören auch nicht in die englische Datei.

`content/en/_stand.json` darfst du nur als Maintainer oder Redaktion mitschicken. Ändert `npm run uebersetzen` oder `npm run uebersetzen:bestaetigt` diese Datei, lass sie aus dem Commit und sag Merlin oder Clemens Bescheid.

## Einmal vorbereiten

1. **GitHub-Konto:** Du bist schon in der Organisation. Prüfe unter https://github.com/DBG-Robots, dass du dich dort siehst.
2. **Git installieren:** https://git-scm.com/downloads. Danach im Terminal einmal `git --version` testen.
3. **Node.js installieren** (Version 18 oder neuer): https://nodejs.org/. Prüfen mit `node --version`.
4. **Git kennt dich:** `git config --global user.name "Dein Name"` und `git config --global user.email "deine-github-mail"`.
5. **Anmeldung bei GitHub vom Rechner aus:** am einfachsten mit der GitHub-Desktop-App (https://desktop.github.com/) oder mit `gh auth login` (GitHub CLI, https://cli.github.com/).

## Schritt 1: Repo forken

1. Öffne https://github.com/DBG-Robots/Webpage.
2. Oben rechts auf **Fork** klicken, Besitzer ist dein eigenes Konto, **Create fork**.
3. Du hast jetzt `https://github.com/<dein-name>/Webpage`. Das ist deine Kopie. Hier darfst du alles.

## Schritt 2: Lokal klonen

```
git clone https://github.com/<dein-name>/Webpage.git
cd Webpage
npm install
```

`npm install` richtet auch den Push-Hook ein (siehe Schritt 5). Danach als Zusatz die Verbindung zum Original merken, damit du später aktuell bleibst:

```
git remote add upstream https://github.com/DBG-Robots/Webpage.git
```

Vor jeder neuen Änderung den Stand holen:

```
git checkout main
git pull upstream main
```

## Schritt 3: Neuen Branch anlegen

Nie direkt auf `main` arbeiten. Für jede Änderung ein eigener Branch mit sprechendem Namen:

```
git checkout -b steckbrief-felix-foto
```

Pro Anliegen ein Branch und ein PR. Das macht das Prüfen für alle leichter.

## Schritt 4: Ändern

### Variante A: im Admin-Bereich (empfohlen, keine Dateien suchen)

1. Im Projektordner `npm run serve` starten. Die Seite läuft unter http://localhost:8080/.
2. Im **Chrome, Chromium oder Edge** (Firefox und Safari gehen nicht) http://localhost:8080/admin/ öffnen.
3. Zwei Wege zum Anmelden:
   - **Mit GitHub anmelden:** Es öffnet sich ein GitHub-Fenster, dort bestätigen. Der Admin arbeitet dann direkt gegen GitHub, und Änderungen landen als PR. **Achtung:** Ob das auch für Konten ohne Schreibrechte im Original-Repo funktioniert (also für Mitglieder), ist noch nicht getestet. Klappt das Speichern nicht, nimm den Weg darunter.
   - **Work with Local Repository:** Den geklonten Projektordner auswählen. Änderungen werden dann direkt in die Dateien deines Klons geschrieben (committet wird noch nichts). Dieser Weg funktioniert immer.
4. Im Admin die Stelle suchen (Mitglieder: **Steckbriefe** → eigene Datei), ändern, speichern.
5. Seite im Browser neu laden und ansehen.

Der Admin bearbeitet nur die deutschen Texte. Englisch kommt in Schritt 5.

### Variante B: direkt in den Dateien

Die Inhalte sind JSON-Dateien in `content/de/`. Dein Steckbrief: `content/de/team/<deinname>.json`. Bilder gehören nach `assets/img/`, Fotos von dir nach `assets/img/team/` und beginnen mit deiner Kennung, z. B. `felix-1.webp` (JPG, PNG oder WebP, möglichst unter 1,5 MB). Für Dateien reicht ein Texteditor, besser ist VS Code. Achte auf Anführungszeichen, Kommas und geschweifte Klammern, sonst ist die Datei kaputt. Im Zweifel den Admin nehmen.

Mit `npm run serve` siehst du das Ergebnis unter http://localhost:8080/.

## Schritt 5: Englisch (muss vor dem Push stimmen)

Die Seite ist zweisprachig. Zu jedem deutschen Text gehört eine englische Fassung in `content/en/` (bzw. `src/i18n/en.json`). Fehlt sie, passiert Folgendes:

- Der Test `tests/uebersetzung-vollstaendig.spec.js` wird rot.
- Der Git-Hook bricht deinen `git push` ab und zeigt eine Anleitung.
- Der Upload auf den Schulserver startet nicht, bevor alles grün ist.

Das ist Absicht, damit nie eine halb übersetzte Seite live geht. Du siehst jederzeit, was fehlt:

```
npm run uebersetzen:pruefen
```

Was du dann tust, vom einfachsten zum aufwendigsten Weg:

1. **Automatisch durch die Action (nach dem Merge):** Sobald dein PR in `main` ist, legt die GitHub Action „Englisch übersetzen“ von selbst einen PR „Englische Übersetzung (Entwurf)“ an. Er übersetzt mit Gemini und listet Deutsch/Englisch zum Gegenlesen. Ein Maintainer liest ihn durch, korrigiert bei Bedarf und führt ihn zusammen. Wenn du das nicht selbst abwarten willst: Merlin oder Clemens sagen, dass die Übersetzung nach dem Merge laufen soll. Der Hook auf deinem Rechner blockiert deinen Push dann trotzdem, deshalb brauchst du für den PR einen der Wege 2 bis 4.
2. **Lokal mit Schlüssel:** Wer einen Gemini-Schlüssel hat: `GEMINI_API_KEY=dein-schluessel npm run uebersetzen` (Windows: vorher `set GEMINI_API_KEY=dein-schluessel`). Danach mit `git diff content/en src/i18n/en.json` gegenlesen. **Den Schlüssel nie committen und nie in eine Datei schreiben.** Der Schlüssel des Teams liegt nur als GitHub-Secret, du bekommst ihn nicht.
3. **Von Hand:** Wenn du gut genug Englisch kannst, ist das der beste Weg. Die englische Datei hat denselben Pfad wie die deutsche: `content/de/x.json` → `content/en/x.json`, `src/i18n/de.json` → `src/i18n/en.json`, `site-config.json` → `content/en/site-config.json`. Dieselben Schlüssel verwenden, nur den Text ersetzen. Listen mit `id` (Projekte, Beiträge, Menü) brauchen in der englischen Datei dieselbe `id`. Listen ohne `id` werden über die Position verbunden. Links, `{n}`-Platzhalter und Absätze unverändert lassen. Namen und Begriffe, die in beiden Sprachen gleich sind, trotzdem eintragen.
4. **Ausnahme, nur nach Rücksprache:** Wenn du gar nicht übersetzen kannst und der PR nur für die Redaktion zum Anschauen gedacht ist, kannst du einmalig `git push --no-verify` nutzen und im PR schreiben, dass die Übersetzung fehlt. Das ist nur sinnvoll nach Absprache mit Merlin oder Clemens, weil dein PR dann zwar vorgestellt werden kann, aber nicht live geht, bis die Übersetzung da ist. Der Test auf GitHub und die Upload-Sperre bleiben rot.

Danach nochmal prüfen:

```
npm run uebersetzen:pruefen
```

Es muss „Alles übersetzt.“ erscheinen.

### Meldung „Deutsch wurde geändert“

Du hast einen deutschen Text geändert, zu dem es eine von Hand geschriebene englische Fassung gibt. Englisch anpassen (oder prüfen, dass es noch stimmt) und dann `npm run uebersetzen:bestaetigt` ausführen, sonst bleibt der Hinweis stehen. Maschinell übersetzte Felder übersetzt die Action selbst neu.

### Wenn die Übersetzung schlecht ist

- In der englischen Datei direkt ändern. Von Hand geänderte Felder bleiben, auch wenn die Action später wieder läuft.
- Feste Begriffe, die falsch übersetzt werden (Teamnamen, Fachwörter), kommen in `docs/glossar-de-en.json`.
- Texte, die nie übersetzt werden sollen: Rücksprache mit Merlin.

### Bitte nicht

- Den Test löschen, überspringen oder abschwächen (verboten ohne Rücksprache mit dem Team).
- Das Deutsche leeren oder deutschen Text als Englisch eintragen, nur damit der Test grün wird.
- Am Hook vorbeigehen, außer wie in Weg 4 beschrieben.

Mehr dazu: `docs/SPRACHEN.md`.

## Schritt 6: Committen und pushen

Prüfen, was sich geändert hat:

```
git status
git diff
```

Es sollten nur die Dateien auftauchen, die du bewusst angefasst hast. Taucht etwas anderes auf (z. B. `site-config.json`, obwohl du nur deinen Steckbrief wolltest), nicht committen und nachfragen.

Dann:

```
git add content/de/team/felix.json content/en/team/felix.json assets/img/team/felix-1.webp
git commit -m "Steckbrief Felix: neues Foto und Text zum Rover"
git push -u origin steckbrief-felix-foto
```

Der Commit-Text sagt in einem Satz, was sich ändert. Beim Push läuft der Hook. Klappt er nicht, steht in der Ausgabe warum (meist fehlt eine Übersetzung, siehe Schritt 5).

Tests laufen lassen ist für Textänderungen nicht nötig, wer Code anfasst, startet vorher einmal `npx playwright install chromium webkit` und `npm test`.

## Schritt 7: Pull Request stellen

1. Nach dem Push zeigt GitHub auf deinem Fork einen Knopf **Compare & pull request**. Alternativ: https://github.com/DBG-Robots/Webpage/pulls → **New pull request** → **compare across forks**.
2. Ziel (**base**) ist `DBG-Robots/Webpage`, Branch `main`. Quelle (**head**) ist dein Fork und dein Branch.
3. Titel und Beschreibung: Was hast du geändert, und warum? Bei Bildern kurz sagen, was darauf zu sehen ist (für den Alt-Text), und ob die Einwilligung vorliegt, wenn Personen drauf sind.
4. **Create pull request**.
5. Die **Steckbrief-Prüfung** läuft automatisch. Grün heißt: du hast nur Erlaubtes geändert. Rot: die Meldung lesen, ändern und wieder pushen, der PR aktualisiert sich selbst.

Auf der Seite erscheint ein Steckbrief erst, wenn die Redaktion „Einverständnis liegt vor“ gesetzt hat (bei Minderjährigen mit Einverständnis der Eltern).

## Schritt 8: Rückmeldungen und Abschluss

- Die Redaktion kommentiert im PR. Änderungen am gleichen Branch weiter pushen, der PR wächst mit.
- Wird der PR zusammengeführt (**Merged**), ist er in `main`. Auf dem Schulserver ist die Seite erst nach dem nächsten Upload sichtbar.
- Danach aufräumen:

```
git checkout main
git pull upstream main
git branch -d steckbrief-felix-foto
```

## Mögliche Probleme

| Problem | Was tun |
|---|---|
| `git push` bricht mit „Übersetzung fehlt“ ab | Schritt 5. Zuerst `npm run uebersetzen:pruefen` ansehen. |
| Steckbrief-Prüfung rot | Meldung lesen: Du hast eine Datei oder ein Feld geändert, das nur die Redaktion ändern darf. Änderung zurücknehmen oder Clemens/Merlin bitten. |
| Admin zeigt nach dem Anmelden nichts / Speichern geht nicht | Nur Chrome, Chromium oder Edge. Sonst „Work with Local Repository“ nutzen. Mit GitHub-Login speichert der Admin nur, wenn das Konto Schreibrechte hat. |
| `npm run serve` meldet Port belegt | Anderes Programm nutzt 8080. Das Terminal mit dem alten Server schließen oder den Hinweis in der Ausgabe beachten. |
| Seite zeigt altes Bild / alten Text | Seite hart neu laden (Strg+Shift+R) und prüfen, ob der Server noch läuft. |
| Bild erscheint nicht | Dateiname, Ordner und Endung prüfen (`.webp`, `.jpg`, `.png`). Dateinamen in Kleinbuchstaben ohne Leerzeichen. |
| Datei „kaputt“, Seite leer | Meist ein fehlendes Komma oder eine fehlende Klammer in der JSON-Datei. Mit `git diff` die letzte Änderung ansehen oder mit `git checkout -- datei` zurückholen. |
| Merge-Konflikt im PR | Original holen (`git fetch upstream`, `git merge upstream/main`) und den Konflikt lösen, oder Merlin um Hilfe bitten. |
| Kein Zugriff auf das Original-Repo | In der Organisation DBG-Robots nachsehen, ob die Einladung angenommen ist. Sonst Merlin fragen. |

## Merke

- Pro Änderung ein Branch, ein PR.
- Nie Zugangsdaten, Schlüssel oder private Fotos committen.
- Fotos von Personen nur mit Einverständnis (bei Minderjährigen der Eltern).
- Erst deutsch, dann englisch, dann pushen.
- Nicht sicher? Fragen kostet weniger als reparieren.

Weiterführend: `docs/TEAM-PRS.md` (Rechte und Prüfung), `docs/SPRACHEN.md` (Übersetzung), `docs/ANLEITUNG-REDAKTION.md` (Admin für die Redaktion), `README.md` (Technik).
