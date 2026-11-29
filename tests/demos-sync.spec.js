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

// Zweite Quelle je Demo, einzelne Beispiele weglassen (fremdes Material) und Textstellen ersetzen (fremde Adressen)
const bin = (names) => {
  const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };
  const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; };
  return Buffer.concat([Buffer.from('CPUEXAM1'), u32(names.length), ...names.flatMap((n) => [u16(n.length), Buffer.from(n), u32(1), Buffer.from(';'), u32(1), u32(0), u32(7)])]);
};
function cpuQuelle(extra = {}) {
  const src = mkdtempSync(join(tmpdir(), 'cpu-'));
  git(src, 'init', '-q', '-b', 'main');
  mkdirSync(join(src, 'ui'));
  writeFileSync(join(src, 'ui/index.html'), '<p>Siehe <a href="x">ISA</a>.</p>');
  writeFileSync(join(src, 'ui/app.js'), "const E = [\n    {\n      name: 'Fib',\n    },\n    {\n      name: 'Video',\n      speed: '1',\n    },\n  ];\n");
  writeFileSync(join(src, 'ui/examples.bin'), bin(['Pong', 'Platformer', 'Cube']));
  git(src, 'add', '.');
  git(src, 'commit', '-q', '-m', 'init');
  const site = mkdtempSync(join(tmpdir(), 'site-'));
  mkdirSync(join(site, 'demos'));
  writeFileSync(join(site, 'demos/demos.json'), JSON.stringify({ items: [] }));
  const item = { id: 'cpu', repo: src, branch: 'main', from: 'ui', ohneBeispiele: ['Video', 'Platformer'], ersetzen: [{ datei: 'index.html', von: '<a href="x">ISA</a>', zu: 'ISA' }], ...extra };
  writeFileSync(join(site, 'demos/quellen.json'), JSON.stringify({ repo: '/gibt/es/nicht', branch: 'x', items: [item] }));
  return { site, sync: () => execFileSync('node', [resolve('scripts/sync-demos.mjs'), site], { stdio: 'pipe', env: { ...process.env, MINIGAMES_REPO: '' } }) };
}

test('sync-demos: eigene Quelle, Beispiele weglassen, Text ersetzen', () => {
  const { site, sync } = cpuQuelle();
  sync();
  const f = (n) => readFileSync(join(site, 'demos/cpu', n));
  expect(f('index.html').toString()).toBe('<p>Siehe ISA.</p>');
  expect(f('app.js').toString()).toBe("const E = [\n    {\n      name: 'Fib',\n    },\n  ];\n");
  expect(f('examples.bin').equals(bin(['Pong', 'Cube']))).toBe(true);
});

test('sync-demos: bricht ab, wenn ein Beispiel oder eine Textstelle nicht gefunden wird', () => {
  expect(cpuQuelle({ ohneBeispiele: ['Umbenannt'] }).sync).toThrow(/Beispiel nicht gefunden/);
  expect(cpuQuelle({ ersetzen: [{ datei: 'index.html', von: 'fehlt', zu: '' }] }).sync).toThrow(/Textstelle nicht gefunden/);
});

test('sync-demos: ungültige Kennung bricht ab', () => {
  const site = mkdtempSync(join(tmpdir(), 'site-'));
  mkdirSync(join(site, 'demos'));
  writeFileSync(join(site, 'demos/demos.json'), JSON.stringify({ items: [] }));
  writeFileSync(join(site, 'demos/quellen.json'), JSON.stringify({ repo: site, branch: 'x', items: [{ id: '../böse', from: 'a' }] }));
  expect(() => execFileSync('node', [resolve('scripts/sync-demos.mjs'), site], { stdio: 'pipe', env: { ...process.env, MINIGAMES_REPO: '' } })).toThrow(/Ungültige Kennung/);
});

test('sync-demos: Block ausschneiden, fehlende Marke bricht ab', () => {
  const ok = cpuQuelle({ ausschneiden: [{ datei: 'index.html', von: '<a href', bis: '</a>' }], ersetzen: [] });
  ok.sync();
  expect(readFileSync(join(ok.site, 'demos/cpu/index.html'), 'utf8')).toBe('<p>Siehe .</p>');
  const kaputt = cpuQuelle({ ausschneiden: [{ datei: 'index.html', von: '<gibt-es-nicht>', bis: '</a>' }], ersetzen: [] });
  expect(() => kaputt.sync()).toThrow(/Block nicht gefunden/);
});
