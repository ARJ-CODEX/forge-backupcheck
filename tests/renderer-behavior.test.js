'use strict';
const test = require('node:test'); const assert = require('node:assert');
const fs = require('fs'); const path = require('path'); const vm = require('vm');
const C = require('../src/core.js');
const H = 'a'.repeat(64);

function makeEl() {
  return { textContent: '', innerHTML: '', value: '30', disabled: false, hidden: false,
    dataset: {}, handlers: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    setAttribute() {}, appendChild() {}, remove() {}, focus() {}, select() {},
    querySelector() { return makeEl(); },
    addEventListener(ev, fn) { this.handlers[ev] = fn; } };
}

function loadRenderer(appApi) {
  const els = {};
  const el = (sel) => (els[sel] = els[sel] || makeEl());
  let domReady = null;
  const document = {
    querySelector: el,
    querySelectorAll: () => [],
    createElement: () => makeEl(),
    body: makeEl(),
    addEventListener(ev, fn) { if (ev === 'DOMContentLoaded') domReady = fn; },
  };
  const window = { BackupCheckCore: C, appApi };
  const ctx = vm.createContext({ window, document, console,
    setTimeout: () => 1, clearTimeout: () => {} });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer.js'), 'utf8'), ctx);
  domReady();
  return els;
}

const entry = { path: 'a.txt', size: 1, mtime: Date.now(), sha256: H };
const scanResult = (root, extra) => Object.assign({ ok: true, root,
  scannedAt: '2026-12-30T00:00:00.000Z', entries: [entry], skipped: [],
  skippedTotal: 0, capped: false }, extra || {});

test('regression B1: new scan clears previous comparison verdict immediately; B2: partial/unknown manifest warnings + exported marker', async () => {
  let manifestText = JSON.stringify({ app: 'forge-backupcheck', version: 1,
    partial: true, complete: false, completeness: 'partial', entries: [entry] });
  let verifyResult = scanResult('/old-backup',
    { compare: { ok: 1, missing: [], changed: [], added: [] } });
  let scanImpl = async () => scanResult('/new-backup');
  let saved = null;
  const els = loadRenderer({
    openText: async () => ({ ok: true, text: manifestText }),
    verifyBackup: async () => verifyResult,
    scanBackup: () => scanImpl(),
    saveText: async (p) => { saved = p; return { ok: true, path: '/tmp/m.json' }; },
  });

  // Verify against a partial manifest: verdict shown WITH partial warning.
  await els['#verifyBtn'].handlers.click();
  assert.match(els['#compare'].innerHTML, /\/old-backup/);
  assert.match(els['#compare'].innerHTML, /partial scan/);
  assert.match(els['#compare'].innerHTML, /intact 1/);

  // Start a new scan that stays pending: verdict must be gone synchronously,
  // before the scan resolves, and export of the old scan must be disabled.
  let resolveScan;
  scanImpl = () => new Promise((res) => { resolveScan = res; });
  const pending = els['#scanBtn'].handlers.click();
  assert.doesNotMatch(els['#compare'].innerHTML, /old-backup|intact/);
  assert.match(els['#compare'].innerHTML, /Comparison cleared/);
  assert.strictEqual(els['#exportManifest'].disabled, true);
  resolveScan(scanResult('/new-backup'));
  await pending;
  assert.doesNotMatch(els['#compare'].innerHTML, /old-backup|intact/);
  assert.match(els['#findings'].innerHTML, /\/new-backup/);
  assert.strictEqual(els['#exportManifest'].disabled, false);

  // Exported artifact for the clean new scan carries an explicit complete marker.
  await els['#exportManifest'].handlers.click();
  const exported = JSON.parse(saved.text);
  assert.strictEqual(exported.partial, false);
  assert.strictEqual(exported.complete, true);
  assert.strictEqual(exported.completeness, 'complete');
  assert.strictEqual(exported.root, '/new-backup');

  // Legacy unmarked manifest: completeness unknown warning in the verdict.
  manifestText = JSON.stringify({ app: 'forge-backupcheck', version: 1, entries: [entry] });
  verifyResult = scanResult('/legacy-backup',
    { compare: { ok: 1, missing: [], changed: [], added: [] } });
  await els['#verifyBtn'].handlers.click();
  assert.match(els['#compare'].innerHTML, /no partial\/complete marker/);

  // Cancelled scan after a verdict: verdict stays cleared, status says the
  // findings still shown are the previous scan (no false attribution).
  scanImpl = async () => ({ ok: false, canceled: true });
  await els['#scanBtn'].handlers.click();
  assert.doesNotMatch(els['#compare'].innerHTML, /legacy-backup|intact/);
  assert.match(els['#status'].textContent, /previous scan of \/legacy-backup/);
});
