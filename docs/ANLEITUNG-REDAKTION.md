# Anleitung für die Redaktion (Entwurf)

Stand Phase 6. **Screenshots fehlen noch** [TODO], sie entstehen beim Praxistest, sobald der Login steht. Der Login hängt an der Hosting-Entscheidung (docs/ENTSCHEIDUNGEN.md).

## Admin öffnen
- Live (später): `https://<unsere-adresse>/admin/` und mit GitHub anmelden. Einrichtung des Logins (Cloudflare-Helfer, GitHub-App): `docs/ADMIN-LOGIN-CLOUDFLARE.md`. [TODO: Adresse, Konten]
- Lokal zum Üben: Technik startet die Seite (`npm run serve`), du öffnest `http://localhost:8080/admin/`, klickst **Work with Local Repository** und wählst den Projektordner. Änderungen landen direkt in den Dateien.

**Datenschutz-Hinweis:** Die Oberfläche des Admins lädt Schriften von Google Fonts und fragt den Status von GitHub ab. Das betrifft nur Redakteur:innen beim Bearbeiten, nie Besucher der Seite. Die Datenschutzerklärung der Schule soll es nennen. [TODO: Schule klären]

## Was wo steht (linke Spalte)
| Bereich | Hier änderst du |
|---|---|
| Einstellungen | Teamname, Farbe, Kontakt-E-Mail, Social-Links, Navigation, Footer-Links, Startseiten-Abschnitte, Kennzahlen, Verspieltheits-Schalter |
| Seitentexte | Texte der Startseite, der Sponsoren-, Projekte- und Blog-Seite |
| Beschriftungen und Hinweise | Buttons, Navigation, Wisch-Hinweise, 404-Seite, Hinweise |
| Team | Mitglieder. **Nur mit Haken bei „Einverständnis“ erscheint jemand auf der Seite.** |
| Sponsoren | Logos, Link, Reihenfolge. Logos nur mit Erlaubnis des Sponsors. |
| Projekte | Roboter und Baudokumentation (Teile, Bauschritte, Dateien), Angaben unter dem Namen (Revision, Jahr, Status), Datenblatt, Baustand |
| Blog und Termine | Beiträge und Termine. Vergangene Termine verschwinden von selbst. |
| Textseiten | Mitmachen, Kontakt, Impressum, Datenschutz und neue Seiten |
| Ausprobieren: Demos | Vorhandene Demos ein- und ausblenden, Reihenfolge, Titel, Kurztext, Typ, Schwierigkeit, Vorschaubild, Steuerungshinweis. Der Pfad kommt von der Technik. |
| Titel und Beschreibung | Text in Google und bei Link-Vorschauen (wirkt nach dem Meta-Lauf, siehe unten) |

## Die Aufgaben aus dem Praxistest
1. **Farbe ändern:** Einstellungen → Farbe. Voreinstellung wählen oder `custom` plus freie Farbe. Sehr helle Farben sind als Textfarbe schlecht lesbar. Danach die Vorschau ansehen. **Wie bunt die helle Ansicht ist:** Einstellungen → „Farbkraft im hellen Modus“ (Kräftig, Normal oder Dezent; Dezent ist die graue Ansicht von früher). Die zweite Farbe (Feld „Nächster Termin“, kleine Marken) steht darunter bei „Zweitfarbe“, leer = Standard.
2. **Blogbeitrag schreiben** (außer der Redaktion dürfen das auch Personen mit Blog-Rechten, per Pull Request, siehe `docs/TEAM-PRS.md`): Blog und Termine → Beiträge → Hinzufügen. Kennung (nur Kleinbuchstaben, Zahlen, Bindestrich), Datum, Titel, Kurztext, Bausteine. Unter „Geschrieben von“ eine Person aus den Steckbriefen wählen: Dann steht unter dem Titel „Von Name“ mit Link zum Steckbrief (nur wenn die Person sichtbar ist und ihr Einverständnis vorliegt).
3. **Sponsor hinzufügen:** Sponsoren → Hinzufügen. Name, Logo hochladen, Link.
4. **Navigationspunkt umbenennen:** Einstellungen → Navigation → Beschriftung ändern.
5. **Startseiten-Abschnitt ausblenden:** Einstellungen → Startseiten-Abschnitte → Haken „Sichtbar“ entfernen. Reihenfolge per Ziehen.
6. **Neue Textseite anlegen:** Textseiten → Neue Seite. Die Seite ist danach unter `/seite/?id=<Dateiname>` erreichbar. Für die Navigation einen Punkt mit diesem Ziel anlegen.
7. **Bild austauschen:** Beim Bildfeld ein neues Bild wählen. Immer einen Alt-Text eintragen (Bildbeschreibung). Ablage und Größen: `assets/README.md`.
8. **Änderung rückgängig machen:** Bei Hosting über GitHub steht jede Änderung im Verlauf (Commit). Dort „Revert“ wählen. [TODO: Schritte mit Screenshots, wenn der Live-Betrieb steht]
9. **Backup herunterladen:** Technik führt `npm run backup` aus und erhält eine ZIP-Datei. Zum Wiederherstellen die ZIP im Projektordner entpacken. Das Gesamtrepository bei GitHub ist zusätzlich ein vollständiges Backup.

## Team und Steckbriefe
Jede Person hat eine eigene Datei unter Admin → Steckbriefe und ändert nur diese (per PR). Reihenfolge der Karten: Admin → Team → Mitglieder. Neue Person aufnehmen, Rechte und GitHub-Einstellungen: `docs/TEAM-PRS.md`.

## Treppe, Roboter, Baustand
- **Treppe (Startseite):** Seitentexte → Startseite → „Treppe“. Stufen (Titel, eine Zeile, optional Arbeitsbereiche) und Wettbewerbe (Name, ab Stufe, bis Stufe, Ligen). Nur echte Angaben, keine Erfolge erfinden.
- **Angaben unter dem Roboter-Namen:** Projekte → Roboter → „Angaben unter dem Namen“. Revision, Jahr und Status (Im Bau, In Betrieb, Außer Dienst). Leere Felder erscheinen nicht.
- **Datenblatt:** Projekte → Roboter → „Datenblatt“: beliebige Zeilen aus Bezeichnung und Wert (z. B. Antrieb, Sensoren, Sprache). Der Schalter „Datenblatt als Terminal“ wechselt zwischen dunklem Terminal-Feld und normaler Liste.
- **Baustand:** zwei Listen, „Das geht schon“ und „Das fehlt noch“, dazu das Datum „Zuletzt aktualisiert“. Kurze Punkte reichen. Bitte das Datum bei jeder Änderung mitändern, sonst wirkt der Stand veraltet. Sind beide Listen leer, erscheint nichts.
- **Team:** Feld „Dabei seit (Jahr)“ ist freiwillig.
- **Details zu den Stufen:** Seitentexte → Startseite → Treppe → Stufe → „Details“ (Für wen, Was du machst, Was du lernst). Sie erscheinen beim Klick auf die Stufe. Leere Felder fehlen, ohne Details hat die Stufe keinen Button. Der passende Wettbewerb wird automatisch ergänzt.
- **Neue Bausteine für Textseiten und Blogbeiträge:** „Treppe“ (zeigt die Treppe der Startseite), „Schritte“ (nummerierte Reihenfolge), „Fragen und Antworten“ (zum Aufklappen), „Wegweiser“ (große Link-Kacheln). Kontaktdaten und Fakten erscheinen als ruhige Farbfläche.
- **Link im Text:** Im Baustein „Text“ (und in Antworten bei „Fragen und Antworten“) wird `[Wort](https://adresse)` zu einem Link auf „Wort“. Erlaubt sind Adressen mit https://, http://, mailto: und Pfade der eigenen Seite (z. B. `/mitmachen/`).
- **Seitenkopf:** Bei jeder Textseite (und der Blog-Seite) unter „Seitenkopf“ wählbar: „Schlicht“, „Dunkles Band“ oder „Farbiges Band“. Tipp: Das dunkle Band ist für Startseite und Sponsoren reserviert, damit nicht jede Seite gleich aussieht.
- **Über uns, Kurzfassung:** Seitentexte → Startseite → Über uns → „Kurzfassung für die Startseite“. Ist sie ausgefüllt, zeigt die Startseite nur diese zwei, drei Sätze und den Knopf „Ganze Geschichte lesen“, der den vollen Text aufklappt. Leer lassen = ganzer Text wie früher.
- **Handy: Wischen und Seitenleiste:** Auf dem Handy stehen alle Seiten als Leiste unter dem Logo (kein Menü-Knopf). Treppe und Roboter lassen sich dort waagerecht wischen, mit Hinweis „Wischen →“, Zähler und Pfeil-Knöpfen. Die Texte dazu: Beschriftungen → „Wischbereiche“. Der Link unter den Robotern („Alle Roboter“): Seitentexte → Startseite → Projekte.
- **Gerade auf der Werkbank:** Seitentexte → Startseite → „Gerade auf der Werkbank“. Die Liste unter dem großen Foto zeigt, woran ihr gerade baut. Pro Aufgabe: Text, Projekt (z. B. „SML-Roboter“), optional die Projekt-Kennung für einen Link (z. B. `sml-roboter`) und „Erledigt“ (wird abgehakt und durchgestrichen). Bei jeder Änderung das Datum „Stand“ auf heute setzen. Ist der Stand älter als die eingestellten Tage (Standard 60), verschwindet die Liste von selbst. Ganz ausblenden: Einstellungen → Startseiten-Abschnitte → `workbench`.
- **Footer:** Das große Logo stellst du unter Einstellungen → Marke → „Großes Logo im Footer“ ein. Die Zeile „Rev. … · Stand …“ entsteht automatisch beim Hochladen (Zahl der Änderungen und Datum der letzten), nur ihr Wortlaut steht unter Beschriftungen → „Footer-Zeile Revision“.
- **Stufenplan:** Baustein, der alle Stufen der Treppe senkrecht mit allen Details zeigt (steht auf Mitmachen). Die Treppe selbst gehört auf die Startseite.
- **Team-Bereiche:** Team → „Bereiche“ legt die Gruppen fest, bei jedem Mitglied trägst du unter „Bereich“ die Kennung ein (z. B. `software`). Ohne Mitglieder zeigt die Seite freie Plätze.
- **Termine:** Blog und Termine → Termine. Datum und Titel sind Pflicht, Uhrzeit und Ort freiwillig. Auf der Neuigkeiten-Seite erscheinen alle kommenden Termine als Liste, nach Monaten gruppiert. Vergangene Termine verschwinden von selbst.
- **Beispiel-Beiträge:** Im Blog stehen drei Beiträge und drei Termine mit „[Beispiel]“. Sie zeigen, wie Beiträge aufgebaut sind. **Vor dem Go-live löschen** (Blog und Termine → Eintrag → Löschen).
- **Wichtige Roboter:** Projekte → Roboter → Häkchen „Wichtig“. Nur diese stehen auf der Startseite und der Sponsoren-Seite, höchstens vier. Unter „Projekte“ stehen immer alle.
- **Sponsoren-Seite:** Die Roboter mit Baustand kommen aus „Projekte“. Auf der Sponsoren-Seite änderst du nur Überschriften und Texte, die Schritte des Ablaufs und den Text für den freien Logo-Platz.

## Titel und Beschreibung (Meta-Lauf)
Die Texte für Google und Link-Vorschauen müssen in die Seiten geschrieben werden: `npm run meta` (Technik, bei Hosting über GitHub automatisch (`.github/workflows/meta.yml`, ungetestet bis zum Live-Betrieb)). Bis dahin bleibt der alte Text.

## Was du nicht änderst
Code, Demo-Logik, Sicherheitseinstellungen. Neue Demos kommen über die Technik (Vorschlag, Entscheidung offen).
