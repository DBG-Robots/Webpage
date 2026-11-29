// Prüft einen Pull Request nach drei Stufen (.github/team-owners.json):
//   maintainers  alles
//   editors      Inhalte, Bilder, Einstellungen, UI-Texte (EDITOR_ERLAUBT), keinen Code
//   projectEditors  zusätzlich zu members: Projekte und Roboter (PROJEKT_ERLAUBT)
//   blogEditors  zusätzlich zu members: Blogbeiträge und Termine (BLOG_ERLAUBT)
//   members      nur den eigenen Steckbrief (content/de/team/<kennung>.json, englisch content/en/team/) und eigene Fotos
//                (assets/img/team/<kennung>-….webp); Bereich, Einverständnis, Sichtbarkeit bleiben tabu
// Regeln und Einrichtung: docs/TEAM-PRS.md.
//
// Die Entscheidung steckt in checkPr() (ohne Netzwerk, getestet in tests/team-pr.spec.js).
// Aufruf in der GitHub Action (pull_request_target, liest den PR nur über die API, führt nie PR-Code aus):
//   node scripts/check-team-pr.mjs   mit GITHUB_TOKEN, GITHUB_REPOSITORY, PR_NUMBER, PR_AUTHOR, BASE_SHA, HEAD_SHA
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const PROTECTED = ['area', 'consent', 'visible'];
// Was die Redaktion ändern darf. Alles andere (Code, Skripte, .github, Admin-Setup, Tests, Doku) nicht.
export const EDITOR_ERLAUBT = [/^content\//, /^assets\/img\//, /^site-config\.json$/, /^src\/i18n\/(de|en)\.json$/, /^demos\/demos\.json$/];
// Zusätzlich für projectEditors: die Projekte und ihre Bilder
export const PROJEKT_ERLAUBT = [/^content\/(de|en)\/projekte\.json$/, /^assets\/img\/projekte\/[^/]+\.(webp|jpg|jpeg|png)$/];
// Zusätzlich für blogEditors: Beiträge und Termine (beide in blog.json), die englische Fassung und die Blog-Bilder
export const BLOG_ERLAUBT = [/^content\/(de|en)\/blog\.json$/, /^assets\/img\/blog\/(?:[a-z0-9_-]+\/)*[^/]+\.(webp|jpg|jpeg|png)$/];
// Deutscher Steckbrief und seine englische Fassung (nur die übersetzten Felder)
const PROFILE = /^content\/(de|en)\/team\/([a-z0-9-]+)\.json$/;
const IMAGE = /^assets\/img\/team\/([a-z0-9-]+?)(?:[-.][^/]*)?\.(webp|jpg|jpeg|png)$/;

const idsOf = (owners, login) => {
  const hit = Object.entries(owners.members || {}).find(([k]) => k.toLowerCase() === String(login).toLowerCase());
  return hit ? [].concat(hit[1]) : [];
};
const listed = (list, login) => (list || []).some((m) => m.toLowerCase() === String(login).toLowerCase());
export const isMaintainer = (owners, login) => listed(owners.maintainers, login);
export const isEditor = (owners, login) => listed(owners.editors, login);

// files: [{ filename, status, previous_filename? }]; read(path, 'base' | 'head') liefert Text oder null
export async function checkPr({ author, files, read, owners }) {
  if (isMaintainer(owners, author)) return [];
  if (isEditor(owners, author)) {
    return files.flatMap((f) => [f.filename, f.previous_filename].filter(Boolean))
      .filter((name) => name.includes('..') || !EDITOR_ERLAUBT.some((re) => re.test(name)))
      .map((name) => `${name}: Diese Datei darf nur ein Maintainer ändern (Redaktion darf Inhalte, Bilder, Einstellungen und UI-Texte).`);
  }
  const mine = idsOf(owners, author);
  const extra = [
    ...(listed(owners.projectEditors, author) ? PROJEKT_ERLAUBT : []),
    ...(listed(owners.blogEditors, author) ? BLOG_ERLAUBT : []),
  ];
  if (!mine.length && !extra.length) return [`„${author}“ steht nicht in .github/team-owners.json. Ein Maintainer muss den GitHub-Namen zuerst eintragen.`];
  const problems = [];
  for (const f of files) {
    const name = f.filename;
    if ([f.filename, f.previous_filename].filter(Boolean).every((n) => extra.some((re) => re.test(n)))) continue;
    if (f.previous_filename) { problems.push(`${name}: Umbenennen oder Verschieben ist nicht erlaubt.`); continue; }
    const profile = name.match(PROFILE);
    if (profile) {
      const [, sprache, kennung] = profile;
      if (!mine.includes(kennung)) { problems.push(`${name}: Das ist nicht dein Steckbrief (erlaubt: ${mine.join(', ') || 'keiner'}).`); continue; }
      // Die englische Datei darf man auch selbst anlegen, sie gibt es erst mit der ersten Übersetzung
      const neu = sprache === 'en' && f.status === 'added';
      if (f.status !== 'modified' && !neu) { problems.push(`${name}: Steckbriefe legt nur die Redaktion an oder löscht sie.`); continue; }
      let before, after;
      try { before = neu ? '{}' : await read(name, 'base'); after = await read(name, 'head'); } catch (e) { problems.push(`${name}: Die Datei konnte nicht gelesen werden (${e.message}). Das liegt an der Prüfung, bitte einem Maintainer Bescheid geben.`); continue; }
      try { before = JSON.parse(before); after = JSON.parse(after); } catch { problems.push(`${name}: Die Datei ist kein gültiges JSON.`); continue; }
      // Auch in der englischen Fassung geschützt: Sie wird über die deutsche gelegt (src/js/data.js, merge)
      for (const key of PROTECTED) {
        if (JSON.stringify(before?.[key]) !== JSON.stringify(after?.[key])) problems.push(`${name}: „${key}“ darf nur die Redaktion ändern.`);
      }
      continue;
    }
    const image = name.match(IMAGE);
    if (image) {
      if (!mine.includes(image[1])) problems.push(`${name}: Der Dateiname muss mit deiner Kennung beginnen (${mine.join(' oder ') || 'keine'}), z. B. ${mine[0] || 'name'}-1.webp.`);
      continue;
    }
    problems.push(`${name}: Diese Datei darfst du nicht ändern. Erlaubt sind nur dein Steckbrief und deine Fotos.`);
  }
  return problems;
}

// ---- Aufruf in der Action ----
async function api(path, token, raw = false) {
  const res = await fetch(`https://api.github.com${path}`, { headers: { authorization: `Bearer ${token}`, 'user-agent': 'team-pr-check', accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub-API ${res.status} bei ${path}`);
  return raw ? res.text() : res.json();
}

// Beide Stände kommen aus dem Haupt-Repo: Dort ist auch der Commit eines Fork-PRs abrufbar.
// Den Fork selbst darf das Token der Action nicht lesen, wenn die Repos privat sind.
export function makeReader({ repo, base, head, get }) {
  return async (path, side) => {
    const text = await get(`/repos/${repo}/contents/${encodeURI(path)}?ref=${side === 'base' ? base : head}`);
    if (text == null) throw new Error('nicht gefunden');
    return text;
  };
}

async function main() {
  const { GITHUB_TOKEN: token, GITHUB_REPOSITORY: repo, PR_NUMBER: pr, PR_AUTHOR: author, BASE_SHA: base, HEAD_SHA: head } = process.env;
  if (![token, repo, pr, author, base, head].every(Boolean)) throw new Error('Umgebungsvariablen fehlen.');
  // Die Regeln kommen aus dem Hauptzweig (base), nie aus dem PR
  const owners = JSON.parse(await api(`/repos/${repo}/contents/.github/team-owners.json?ref=${base}`, token, true));
  const files = [];
  for (let page = 1; ; page++) {
    const chunk = await api(`/repos/${repo}/pulls/${pr}/files?per_page=100&page=${page}`, token);
    files.push(...chunk);
    if (chunk.length < 100) break;
  }
  const read = makeReader({ repo, base, head, get: (path) => api(path, token, true) });
  const problems = await checkPr({ author, files, read, owners });
  if (problems.length) {
    console.log(`::error::Dieser PR ändert mehr, als ${author} ändern darf.`);
    for (const p of problems) console.log(`- ${p}`);
    process.exit(1);
  }
  console.log('Alle Änderungen sind erlaubt.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e.message); process.exit(1); });
