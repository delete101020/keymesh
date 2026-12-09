// KM-015 FR05 FR08: what is read back from the device's stored appearance choice, and how a mode resolves.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/public/js/appearance-boot.js';
import { MODE_CHOICES, cleanAppearance, resolveMode } from '../src/public/js/appearance.js';
import { cleanSettings } from '../src/public/js/settings.js';

const KNOWN = ['galaxy'];

test('KM-015 FR05 the default is Ngân hà following the system', () => {
  assert.deepEqual(cleanAppearance(null, KNOWN), { theme: 'galaxy', mode: 'system' });
  assert.deepEqual(MODE_CHOICES.map((c) => c.id), ['system', 'dark', 'light']);
  assert.deepEqual(MODE_CHOICES.map((c) => c.label), ['Hệ thống', 'Tối', 'Sáng']);
});

test('KM-015 FR05 System follows the OS; Dark and Light ignore it', () => {
  assert.equal(resolveMode('system', true), 'dark');
  assert.equal(resolveMode('system', false), 'light');
  for (const os of [true, false]) {
    assert.equal(resolveMode('dark', os), 'dark');
    assert.equal(resolveMode('light', os), 'light');
  }
});

test('KM-015 AC09 FR08 a theme that is gone falls back to Ngân hà and keeps the mode', () => {
  assert.deepEqual(cleanAppearance({ theme: 'gone', mode: 'light' }, KNOWN), { theme: 'galaxy', mode: 'light' });
  assert.deepEqual(cleanAppearance({ theme: 'trial', mode: 'dark' }, ['galaxy', 'trial']), { theme: 'trial', mode: 'dark' });
});

test('KM-015 AC09 FR08 a damaged value gives Ngân hà and System', () => {
  for (const raw of [undefined, 'x', 7, [], true, {}, { theme: 3, mode: 'dim' }, { mode: null }, { theme: '', mode: 'SYSTEM' }]) {
    const out = cleanAppearance(raw, KNOWN);
    assert.equal(out.theme, 'galaxy', JSON.stringify(raw));
    assert.equal(out.mode, 'system', JSON.stringify(raw));
  }
});

test('KM-015 NFR08 only a theme id and a mode survive; nothing else is kept', () => {
  assert.deepEqual(Object.keys(cleanAppearance({ theme: 'galaxy', mode: 'dark', user: 'a', vault: 'x' }, KNOWN)).sort(), ['mode', 'theme']);
});

test('KM-015 FR06 NFR08 the appearance choice is not part of the device settings kept with the vault', () => {
  const s = cleanSettings({ idleMs: 60000, theme: 'galaxy', mode: 'light', appearance: { theme: 'galaxy' } });
  assert.deepEqual(Object.keys(s).sort(), ['backgroundMs', 'idleMs', 'recents']);
});
