// Demos aus dem Minigames-Repo: nur committeter Stand, Ausschlüsse, neue Demos versteckt in demos.json.
import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-C', cwd, ...args]);

test('sync-demos: übernimmt committeten Stand, beachtet exclude, legt neue Demo versteckt an', () => {
  const src = mkdtempSync(join(tmpdir(), 'mg-'));
  git(src, 'init', '-q', '-b', 'live');
  mkdirSync(join(src, 'spiel/tools'), { recursive: true });
  writeFileSync(join(src, 'spiel/index.html'), 'committet');
  writeFileSync(join(src, 'spiel/tools/x.py'), 'werkzeug');
  git(src, 'add', '.');
  git(src, 'commit', '-q', '-m', 'init');
  writeFileSync(join(src, 'spiel/index.html'), 'halbfertig, nicht committet');

  const site = mkdtempSync(join(tmpdir(), 'site-'));
  mkdirSync(join(site, 'demos'));
  writeFileSync(join(site, 'demos/demos.json'), JSON.stringify({ items: [] }));
  writeFileSync(join(site, 'demos/quellen.json'), JSON.stringify({ repo: src, branch: 'live', items: [{ id: 'spiel', from: 'spiel', exclude: ['tools'] }] }));

  execFileSync('node', [resolve('scripts/sync-demos.mjs'), site], { env: { ...process.env, MINIGAMES_REPO: '' } });
  expect(readFileSync(join(site, 'demos/spiel/index.html'), 'utf8')).toBe('committet');
  expect(existsSync(join(site, 'demos/spiel/tools'))).toBe(false);
  const list = JSON.parse(readFileSync(join(site, 'demos/demos.json'), 'utf8')).items;
  expect(list).toHaveLength(1);
  expect(list[0]).toMatchObject({ id: 'spiel', visible: false, path: '/demos/spiel/' });
});

test('sync-demos: ungültige Kennung bricht ab', () => {
  const site = mkdtempSync(join(tmpdir(), 'site-'));
  mkdirSync(join(site, 'demos'));
  writeFileSync(join(site, 'demos/demos.json'), JSON.stringify({ items: [] }));
  writeFileSync(join(site, 'demos/quellen.json'), JSON.stringify({ repo: site, branch: 'x', items: [{ id: '../böse', from: 'a' }] }));
  expect(() => execFileSync('node', [resolve('scripts/sync-demos.mjs'), site], { stdio: 'pipe', env: { ...process.env, MINIGAMES_REPO: '' } })).toThrow(/Ungültige Kennung/);
});
