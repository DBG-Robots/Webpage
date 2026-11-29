# Steckbriefe und Pull Requests

Jede Person im Team hat eine eigene Datei: `content/de/team/<kennung>.json` (z. B. `merlin.json`). Die Person ändert **nur diese Datei** und eigene Fotos. Neben den festen Feldern gibt es beliebig viele eigene Abschnitte („Weitere Abschnitte“, z. B. „W-Seminar“ oder einzelne Roboter, je mit Überschrift, Text und Bild). Alles läuft über Pull Requests (PR), die Redaktion prüft und merged.

## Rechte in Stufen (`.github/team-owners.json`)
| Stufe | Wer (GitHub-Name) | Darf ändern |
|---|---|---|
| `maintainers` | Merlin2LmmL, DBG-ROS (Herr Roth) | alles |
| `editors` (Redaktion) | ClemensKalle | `content/`, `assets/img/`, `site-config.json`, `src/i18n/de.json`, `demos/demos.json`. Kein Code, keine Skripte, kein `.github`, kein Admin-Setup, keine HTML-Dateien |
| `projectEditors` | ez-cyver (Boris) | zusätzlich `content/de/projekte.json`, `content/en/projekte.json` und `assets/img/projekte/` (Projekte und Roboter). Steht auch unter `members`, darf also weiter seinen Steckbrief ändern |
| `blogEditors` | ez-cyver (Boris) | zusätzlich `content/de/blog.json`, `content/en/blog.json` und `assets/img/blog/` (Blogbeiträge **und Termine**, beide stehen in derselben Datei) |
| `members` | leskelennard-ctrl (Lenny), Riverdust621 (Felix), DieBastion (Sebastian), ez-cyver (Boris) | nur den eigenen Steckbrief (deutsch und englisch) und eigene Fotos |

Die Liste der erlaubten Pfade für `editors` steht in `scripts/check-team-pr.mjs` (`EDITOR_ERLAUBT`). Wer mehr braucht, wird dort oder in der Liste eine Stufe höher eingetragen. Das ändert nur ein Maintainer.

## Für Mitglieder
1. Repo forken (oder im Admin unter „Steckbriefe“ die eigene Datei öffnen).
2. Ändern: Name, Rolle, „Dabei seit“, „Über mich“, „Was ich gebaut habe“, weitere Abschnitte, Foto mit Alt-Text.
   Englisch: `content/en/team/<kennung>.json` (nur die übersetzten Texte). Diese Datei darfst du ändern oder selbst anlegen. `area`, `consent` und `visible` gehören dort nicht hinein.
3. Foto: Dateiname beginnt mit der eigenen Kennung, z. B. `merlin-1.webp` (Ordner `assets/img/team/`). JPG/PNG/WebP, möglichst unter 1,5 MB.
4. PR stellen. Eine automatische Prüfung (Steckbrief-Prüfung) sagt sofort, ob der PR nur Erlaubtes ändert.
5. Auf der Seite erscheint der Steckbrief erst, wenn die Redaktion „Einverständnis liegt vor“ gesetzt hat und die Website freigegeben ist.

**Nicht erlaubt für Mitglieder:** Bereich (`area`), Einverständnis (`consent`), Sichtbarkeit (`visible`), auch nicht in der englischen Datei, außerdem fremde Dateien sowie Dateien anlegen, löschen oder umbenennen (Ausnahmen: eigene Fotos und die eigene englische Datei). Der PR wird dann rot.

## Für die Redaktion: neue Person aufnehmen
1. Datei `content/de/team/<kennung>.json` anlegen (Admin: Steckbriefe → Neu). Einverständnis erst ankreuzen, wenn es vorliegt (bei Minderjährigen: Eltern).
2. Kennung in `content/de/team.json` unter `members` eintragen (Admin: Team → Mitglieder). Das bestimmt die Reihenfolge.
3. GitHub-Namen in `.github/team-owners.json` unter `members` eintragen, z. B. `"github-name": "kennung"`. Mehrere Kennungen: `["a", "b"]`. Das ändert nur ein Maintainer.
4. Ohne Texte unter „Über mich“ und „Was ich gebaut habe“ gibt es keine eigene Seite, die Karte auf der Team-Seite bleibt dann ohne Link.

## Einmalig auf GitHub einrichten (Repo-Einstellungen, nur Eigner:in)
Die Prüfung allein verhindert nichts, solange man trotzdem mergen darf. Deshalb:
- Settings → Branches (bzw. Rules → Rulesets) → Regel für `main`:
  - „Require a pull request before merging“
  - „Require status checks to pass“ → **Steckbrief-Prüfung** (`steckbrief`) auswählen. Der Eintrag erscheint erst, nachdem die Prüfung einmal gelaufen ist.
  - Wer direkt auf `main` pushen darf, auf die Redaktion beschränken (sonst umgeht man die Regel).
- Mitglieder bekommen **keine** Schreibrechte, sie arbeiten über Forks.
- Die Datei `.github/team-owners.json` und die Prüfung selbst ändert nur die Redaktion (PR eines Mitglieds, der sie anfasst, wird abgelehnt).

## Wie die Prüfung funktioniert (für Technik)
- `.github/workflows/team-pr-check.yml` läuft mit `pull_request_target`, also mit der Fassung aus `main`. Ein PR kann sie nicht ändern, um sie zu umgehen.
- Es wird nie Code aus dem PR ausgeführt. `scripts/check-team-pr.mjs` liest die geänderten Dateien nur über die GitHub-API.
- Die Stufen stehen oben. `projectEditors` und `blogEditors` sind Zusatzrechte, eine Person kann in beiden Listen stehen. Der Account-Abgleich ignoriert Groß- und Kleinschreibung. Tests: `tests/team-pr.spec.js`.
- Grenzen: Die Prüfung sieht nur Dateinamen und die drei geschützten Felder. Was in „Über mich“ steht, prüft weiterhin die Redaktion beim Review.
