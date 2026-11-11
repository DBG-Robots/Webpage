# Admin-Login einrichten (GitHub und Cloudflare)

**Wozu:** Damit man sich unter `/admin/` mit seinem GitHub-Konto anmelden kann, braucht das CMS einen kleinen Helfer, der den Login weiterreicht. Er läuft kostenlos bei Cloudflare als „Worker“ und speichert keine Inhalte. Die Seite selbst liegt weiter auf dem Schulserver.

**Wer macht das:** Eine Person mit Eigner-Rechten für das GitHub-Repo `DBG-Robots/Webpage` (Merlin) und ein Cloudflare-Konto. Dauer: etwa 20 Minuten. Stand der Vorlage: Anleitung des Projekts *sveltia-cms-auth* (github.com/sveltia/sveltia-cms-auth), vor dem Einrichten bitte kurz mit deren aktueller Anleitung vergleichen.

## Vorher klären
- Die Adresse, unter der der Admin später läuft (die Schul-Subdomain), z. B. `robotik.schule-beispiel.de`. Zum Testen reicht `localhost`.
- Die Schule sollte wissen, dass beim Anmelden im Admin ein externer Dienst (Cloudflare) beteiligt ist. Besucher der Seite merken davon nichts. Das gehört in die Datenschutzerklärung (CLAUDE.md, Abschnitt 9).

## Schritt 1: Worker bei Cloudflare einrichten
1. Konto bei cloudflare.com anlegen oder anmelden.
2. Im Repo `sveltia/sveltia-cms-auth` auf den Knopf **Deploy to Cloudflare Workers** klicken und den Anweisungen folgen. (Alternativ das Repo klonen und `wrangler deploy` ausführen.)
3. Nach dem Einrichten im Cloudflare-Dashboard die Adresse des Workers notieren. Sie sieht so aus: `https://sveltia-cms-auth.<DEIN-NAME>.workers.dev`. Diese Adresse heißt unten **Worker-Adresse**.

## Schritt 2: OAuth-App auf GitHub anlegen
1. Auf github.com öffnen: https://github.com/settings/applications/new (oder in den Einstellungen der Organisation `DBG-Robots` unter *Developer settings* → *OAuth Apps*, dann gehört die App dem Team statt einer Person).
2. Ausfüllen:
   - Application name: `DBG-Robots CMS Login`
   - Homepage URL: die Adresse der Website (oder die Worker-Adresse)
   - Authorization callback URL: **Worker-Adresse + `/callback`**, also `https://sveltia-cms-auth.<DEIN-NAME>.workers.dev/callback`
3. Auf **Register application** klicken, dann **Generate a new client secret**. **Client ID** und **Client Secret** kopieren. Das Secret wird nur einmal angezeigt.
4. Falls die Organisation fremde Apps einschränkt, muss ein Eigner die neue App unter *Settings → Third-party access* freigeben.

## Schritt 3: Geheimnisse im Worker eintragen
Im Cloudflare-Dashboard: Workers → `sveltia-cms-auth` → **Settings** → **Variables** und folgende Einträge anlegen, dann speichern und neu bereitstellen:

| Name | Wert |
|---|---|
| `GITHUB_CLIENT_ID` | die Client ID aus Schritt 2 |
| `GITHUB_CLIENT_SECRET` | das Client Secret, auf **Encrypt** klicken |
| `ALLOWED_DOMAINS` | die Adressen, von denen aus man sich anmelden darf, durch Komma getrennt, z. B. `robotik.schule-beispiel.de, localhost` |

`ALLOWED_DOMAINS` unbedingt setzen. Sonst könnte jede fremde Seite den Worker benutzen. `localhost` nur eintragen, solange ihr lokal testet, danach entfernen.

## Schritt 4: Adresse im Projekt eintragen
In `admin/config.yml` steht schon:

```yaml
backend:
  name: github
  repo: DBG-Robots/Webpage
  branch: main
  base_url: https://sveltia-cms-auth.TODO.workers.dev
```

Die Zeile `base_url` durch die echte **Worker-Adresse** ersetzen (ohne `/callback`, ohne Schrägstrich am Ende). Per PR einreichen und mergen wie alles andere.

## Schritt 5: Ausprobieren
1. Lokal: `npm run serve`, dann `http://localhost:8080/admin/` öffnen und **Mit GitHub anmelden**. Es öffnet sich ein Fenster von GitHub, nach dem Bestätigen ist man im Admin.
2. Unter **Steckbriefe** die eigene Datei öffnen, etwas ändern, speichern. Auf GitHub muss ein neuer PR mit der Änderung erscheinen.
3. Mit einem Mitglieds-Konto (z. B. Lenny) wiederholen. **Wichtig:** Ob das CMS bei Konten ohne Schreibrechte selbst einen Fork anlegt, ist nicht getestet. Geht es nicht, bleibt der Weg über einen Fork direkt auf GitHub (siehe `docs/TEAM-PRS.md`).
4. Damit der Zugriff beschränkt bleibt: Branch-Schutz auf `main` einstellen, siehe `docs/TEAM-PRS.md`, Abschnitt „Einmalig auf GitHub einrichten“.

## Umzug auf den Schulserver (später)
Der Admin läuft dann unter der Schul-Subdomain statt unter `localhost`. Das ist zu ändern:
1. **`ALLOWED_DOMAINS` im Worker:** Hostname der Schulseite eintragen, z. B. `npx wrangler secret put ALLOWED_DOMAINS --name sveltia-cms-auth` mit dem Wert `robotik.schule-beispiel.de, localhost`. `localhost` danach entfernen. Ohne diesen Eintrag bleibt der Admin nach dem Login leer.
2. **HTTPS:** Der Admin muss über `https://` aufgerufen werden.
3. **Unverändert bleiben:** `base_url` in `admin/config.yml` und die Callback-URL der GitHub-App. Beide zeigen auf den Worker, nicht auf die Schule.
4. **Hochladen:** Den Ordner `admin/` mit `vendor/` und `config.yml` mit auf den Server legen. Die Datei `config.yml` muss abrufbar sein (nicht blockiert, nicht umgeschrieben).
5. **Sicherheitsregeln der Schule:** Setzt der Server eine Content-Security-Policy, müssen `api.github.com`, `github.com`, die Worker-Adresse sowie `fonts.googleapis.com` und `fonts.gstatic.com` erlaubt sein.
6. **Datenschutz:** In die Erklärung gehört, dass beim Anmelden im Admin Cloudflare beteiligt ist und der Admin Schriften von Google Fonts lädt. Besucher der Seite sind nicht betroffen.
7. **Eigentum:** OAuth-App in die Organisation übertragen, im Cloudflare-Konto eine zweite Person eintragen.
8. **Veröffentlichen:** Ein Merge nach `main` ändert nur GitHub. Auf den Schulserver kommt die Seite erst durch einen Upload (SFTP oder GitHub Action, offene Frage an die Schule).

## Wenn etwas nicht klappt
- **Fenster zeigt „redirect_uri mismatch“:** Die Callback-Adresse in der GitHub-App stimmt nicht genau mit der Worker-Adresse plus `/callback` überein.
- **Anmeldung öffnet sich, aber der Admin bleibt leer:** `ALLOWED_DOMAINS` enthält die Adresse nicht, von der aus ihr den Admin aufruft (bei lokalem Test `localhost`).
- **„Repository nicht gefunden“:** Das GitHub-Konto hat keinen Zugriff auf `DBG-Robots/Webpage`, oder `repo` in der Config ist falsch geschrieben.
- **Login klappt, Änderungen speichern nicht:** Das Konto hat keine Schreibrechte. Mitglieder arbeiten über Forks.

## Sicherheit
- Das Client Secret nie ins Repo schreiben, nur bei Cloudflare als verschlüsselte Variable. Es gehört zur OAuth-App, nicht zu einer Person. Wer die App später verwaltet, steht in `docs/NOTFALL-OHNE-QUELLCODE.md` (dort ergänzen).
- Wechsel der Adresse oder des Cloudflare-Kontos: Schritte 1 bis 4 wiederholen, das alte Secret auf GitHub widerrufen.
