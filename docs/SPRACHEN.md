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

## Automatische Übersetzung (DeepL, kostenlos)
Die Action `.github/workflows/uebersetzen.yml` ruft `scripts/uebersetzen.mjs` auf, sobald sich deutsche Texte auf `main` ändern (oder per Hand unter Actions > „Englisch übersetzen“ > Run workflow).
- Sie übersetzt **nur Felder, die in Englisch fehlen**, und Felder, die sie selbst früher übersetzt hat und deren deutscher Text sich seitdem geändert hat. **Von Hand geschriebenes Englisch überschreibt sie nie**, sie meldet nur „Deutsch geändert“.
- Das Ergebnis kommt als **Pull Request** („Englische Übersetzung (DeepL, Entwurf)“) mit einer Liste Deutsch/Englisch zum Gegenlesen. Erst nach dem Zusammenführen ist es live (und nach dem Upload auf dem Schulserver).
- **Kontext:** Jede Anfrage trägt einen Kontexttext (Schülerteam, lockerer Ton, Namen bleiben) und das Glossar aus `docs/glossar-de-en.json`. Der Kontext zählt bei DeepL nicht als Zeichen. Platzhalter wie `{n}` bleiben unangetastet, und geht einer verloren, wird das Feld nicht übernommen.
- **Nicht übersetzt werden:** Impressum, Datenschutz, Namen, Adressen, IDs, Felder mit `[TODO`.
- **Kosten:** DeepL API Free erlaubt 500.000 Zeichen im Monat. Das Skript fragt vorher das Restkontingent ab, übersetzt pro Lauf höchstens 50.000 Zeichen (`DEEPL_MAX_CHARS`) und macht beim nächsten Lauf weiter. Die komplette Seite hat zurzeit etwa 9.000 Zeichen Lücken.
- `content/en/_stand.json` merkt sich, welcher deutsche Text zu welcher Übersetzung gehört (Prüfsumme) und ob sie maschinell ist. Nicht löschen.

### Einrichten
1. Konto bei DeepL anlegen, Tarif „DeepL API Free“ wählen (Registrierung mit Zahlungsmittel zur Prüfung, es wird nichts abgebucht) und unter Konto > API-Schlüssel den Schlüssel kopieren (endet auf `:fx`).
2. Im Repo: Settings > Secrets and variables > Actions > New repository secret: Name `DEEPL_API_KEY`.
3. Settings > Actions > General > „Allow GitHub Actions to create and approve pull requests“ einschalten.
4. Der Schlüssel gehört nicht an eine Einzelperson: Team-Postfach für das DeepL-Konto verwenden (CLAUDE.md 5.4).
Ohne Secret läuft die Action durch und übersetzt nichts.

### Lokal ausprobieren
```
npm run uebersetzen:dry      # zeigt, was übersetzt würde, kein Schlüssel nötig
DEEPL_API_KEY=… npm run uebersetzen
```

## Neue Texte
1. Auf Deutsch im Admin schreiben (wie bisher), nach dem Zusammenführen entsteht der Übersetzungs-PR von selbst.
2. Den PR durchlesen. Wo die Übersetzung nicht passt, die englische Datei in `content/en/` direkt ändern. Von Hand geänderte Felder bleiben, auch wenn die Action später wieder läuft.
3. Feste Begriffe, die DeepL falsch übersetzt: in `docs/glossar-de-en.json` eintragen.

Der Admin bearbeitet bisher nur die deutschen Dateien.
