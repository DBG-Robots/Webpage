# Sprachen (Deutsch und Englisch)

## So funktioniert es
- Deutsch ist die Hauptsprache. Alle Texte stehen wie bisher in `content/de/`, `src/i18n/de.json` und `site-config.json`.
- Die englische Fassung liegt daneben und enthält **nur die übersetzten Felder**:
  - `content/de/x.json` → `content/en/x.json` (gleicher Name, gleicher Aufbau)
  - `src/i18n/de.json` → `src/i18n/en.json`
  - `site-config.json` → `content/en/site-config.json` (Menü, Footer-Links, Kennzahlen-Beschriftungen)
- Die Seite legt die englische Datei über die deutsche (`merge` in `src/js/data.js`). **Was in der englischen Datei fehlt, leer oder `null` ist, bleibt Deutsch.** Fehlt die ganze Datei, ist die Seite einfach deutsch.
- Listen mit `id` (Projekte, Beiträge, Navigation, Bereiche) werden über die `id` verbunden, alle anderen über die Position. In der englischen Datei steht bei Listen deshalb `null` für „nicht übersetzt“, und Einträge mit `id` behalten ihre `id`.

## Sprachwahl
- Beim ersten Besuch gilt die Browsersprache: Deutsch bleibt Deutsch, jede andere Sprache zeigt Englisch.
- Der Schalter DE | EN im Header speichert die Wahl lokal im Browser (`localStorage`, Schlüssel `lang`, kein Cookie) und lädt die Seite neu.
- Datumsformate folgen der Sprache (`locale` in `src/js/lang.js`).
- Titel und Beschreibung im HTML (Suchmaschinen, Link-Vorschau) bleiben Deutsch. Eigene `/en/`-Adressen wären eine spätere Erweiterung.

## Was schon übersetzt ist (Stand 21.11.2026)
Alle Beschriftungen, Überschriften, Menü, Treppe samt Stufen-Details, Wettbewerbe, Bild-Texte (Alt, Unterschriften), Datenfelder der Projekte und Beiträge, Teasertexte, Mitmachen-Seite mit Fragen, Austausch, Kontakt, Rollen im Team.

**Noch nur Deutsch** (lange Texte, kommen später per Übersetzungs-Action): Beiträge (Fließtext), Projekt-Beschreibungen („Ziel“, „Aufbau“), „Über uns“ (langer Text), Texte auf der Sponsoren-Seite („Warum sponsern“, „Was wir bieten“), Steckbrief-Texte, Textabsatz „Was du bei uns mitnimmst“. Impressum und Datenschutz werden bewusst nicht automatisch übersetzt.

## Automatische Übersetzung (Gemini oder DeepL, kostenlos)
Die Action `.github/workflows/uebersetzen.yml` ruft `scripts/uebersetzen.mjs` auf, sobald sich deutsche Texte auf `main` ändern (oder per Hand unter Actions > „Englisch übersetzen“ > Run workflow).
- Sie übersetzt **nur Felder, die in Englisch fehlen**, und Felder, die sie selbst früher übersetzt hat und deren deutscher Text sich seitdem geändert hat. **Von Hand geschriebenes Englisch überschreibt sie nie**, sie meldet nur „Deutsch geändert“.
- Das Ergebnis kommt als **Pull Request** („Englische Übersetzung (Entwurf)“) mit einer Liste Deutsch/Englisch zum Gegenlesen. Erst nach dem Zusammenführen ist es live (und nach dem Upload auf dem Schulserver).
- **Anbieter:** Gemini (Google AI Studio) hat Vorrang, wenn `GEMINI_API_KEY` gesetzt ist, sonst DeepL (`DEEPL_API_KEY`). Erzwingen: `--anbieter gemini|deepl` oder `UEBERSETZER=…`.
- **Kontext:** Gemini bekommt als Anweisung den Tonfall (Schülerteam, locker, britisches Englisch), das Glossar aus `docs/glossar-de-en.json`, den Dateinamen und für jeden Text den Ort auf der Seite (z. B. `posts.#consumenta-2026.blocks.1.text`). DeepL bekommt Kontexttext und Glossar über seine Schnittstelle.
- **Prüfung jeder Übersetzung:** Platzhalter wie `{n}`, Links, Absätze und Namen aus dem Glossar müssen erhalten sein, sonst wird das Feld nicht übernommen und im Bericht als „Fehlgeschlagen“ gemeldet (es kommt beim nächsten Lauf wieder dran).
- **Nicht übersetzt werden:** Impressum, Datenschutz, Namen, Adressen, IDs, Felder mit `[TODO`.
- **Grenzen:** Pro Lauf höchstens 50.000 Zeichen (`DEEPL_MAX_CHARS` bzw. `--max`). Meldet der Anbieter sein Limit (429, bei DeepL 456), bricht das Skript sauber ab, der Rest kommt beim nächsten Lauf. Die Action bleibt dann grün.
- **Gemini-Modell:** `GEMINI_MODEL` (Repo-Variable oder Umgebung) hat Vorrang. Sonst probiert das Skript `gemini-3.5-flash-lite`, dann `gemini-2.5-flash-lite`. Google ändert Modellnamen und Gratis-Grenzen, im Zweifel in Google AI Studio nachsehen.
- `content/en/_stand.json` merkt sich, welcher deutsche Text zu welcher Übersetzung gehört (Prüfsumme) und ob sie maschinell ist. Nicht löschen.

### Einrichten (Gemini)
1. In Google AI Studio (aistudio.google.com) mit einem Konto anmelden, das dem Team gehört (Team-Postfach, CLAUDE.md 5.4), und unter „API-Schlüssel“ einen Schlüssel für das kostenlose Kontingent erzeugen. Ob dafür ein Zahlungsmittel nötig ist und ob Eingaben im kostenlosen Tarif zur Modellverbesserung genutzt werden, steht in den Nutzungsbedingungen von Google. Das bitte vor der ersten Nutzung nachlesen (unsere Texte sind öffentlich, es gehen aber keine Personendaten hinaus).
2. Im Repo: Settings > Secrets and variables > Actions > New repository secret: Name `GEMINI_API_KEY`.
3. Settings > Actions > General > „Allow GitHub Actions to create and approve pull requests“ einschalten.
Ohne Secret läuft die Action durch und übersetzt nichts. DeepL geht weiter wie bisher mit `DEEPL_API_KEY` (Tarif „DeepL API Free“, benötigt ein Zahlungsmittel zur Prüfung).

### Lokal ausprobieren
```
npm run uebersetzen:dry               # zeigt, was übersetzt würde, kein Schlüssel nötig
GEMINI_API_KEY=… npm run uebersetzen
```

## Test rot oder Push abgelehnt: Übersetzung fehlt
Du hast deutschen Text geschrieben oder geändert, und es gibt dazu noch keine englische Fassung. Dann
- schlägt der Test `tests/uebersetzung-vollstaendig.spec.js` fehl,
- bricht der Git-Hook `.githooks/pre-push` den Push ab (er aktiviert sich bei `npm install`, von Hand: `git config core.hooksPath .githooks`),
- und der Upload auf den Schulserver läuft nicht, weil er nur bei grünen Tests startet (CLAUDE.md 8.3, Nr. 8).

Das ist Absicht: Die Seite soll nie halb übersetzt live gehen. Dieselbe Anleitung zeigt das Skript selbst an (`npm run uebersetzen:pruefen`), mit der Liste der betroffenen Felder.

**Was du tust, drei Wege:**
1. **Automatisch (am einfachsten):** Auf GitHub unter Actions > „Englisch übersetzen“ > Run workflow. Nach etwa zwei Minuten liegt ein Pull Request „Englische Übersetzung (Entwurf)“ da. Durchlesen, wenn nötig direkt im PR korrigieren, zusammenführen, dann lokal `git pull`. Der Test ist grün.
2. **Lokal mit Schlüssel:** `GEMINI_API_KEY=… npm run uebersetzen`, danach mit `git diff content/en src/i18n/en.json` gegenlesen, committen, pushen. Den Schlüssel nie committen.
3. **Von Hand:** Die englische Datei mit demselben Pfad öffnen (`content/de/x.json` → `content/en/x.json`, `src/i18n/de.json` → `src/i18n/en.json`, `site-config.json` → `content/en/site-config.json`), dieselben Schlüssel verwenden und nur den Text ersetzen. Listen mit `id` brauchen dieselbe `id`, Listen ohne `id` werden über die Position verbunden (nicht übersetzte Plätze bleiben `null`). Texte, die in beiden Sprachen gleich sind (Namen, „Software“), trotzdem eintragen. Links, `{n}`-Platzhalter und Absätze unverändert lassen.

Danach prüfen: `npm run uebersetzen:pruefen` oder `npx playwright test tests/uebersetzung-vollstaendig.spec.js`.

**Meldung „Deutsch wurde geändert“:** Zu einem Text gibt es eine von Hand geschriebene englische Fassung, aber der deutsche Text hat sich seitdem geändert. Englisch anpassen (oder prüfen, dass es noch stimmt) und dann `npm run uebersetzen:bestaetigt` ausführen, sonst bleibt der Hinweis stehen. Maschinell übersetzte Felder übersetzt die Action von selbst neu.

**Bitte nicht:** den Test löschen, überspringen oder abschwächen (ohne Rücksprache mit dem Team verboten), das Deutsche leeren, deutschen Text als Englisch eintragen, mit `git push --no-verify` am Hook vorbeigehen (der Test und die Upload-Sperre bleiben trotzdem rot). Im Zweifel einen Maintainer fragen.

## Neue Texte
1. Auf Deutsch im Admin schreiben (wie bisher), nach dem Zusammenführen entsteht der Übersetzungs-PR von selbst.
2. Den PR durchlesen. Wo die Übersetzung nicht passt, die englische Datei in `content/en/` direkt ändern. Von Hand geänderte Felder bleiben, auch wenn die Action später wieder läuft.
3. Feste Begriffe, die DeepL falsch übersetzt: in `docs/glossar-de-en.json` eintragen.

Der Admin bearbeitet bisher nur die deutschen Dateien.
