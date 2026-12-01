import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { patchText } from './apply-meta-scope-fix.mjs';

const fx = (f) => fs.readFileSync(new URL(`./fixtures/meta-scope/${f}`, import.meta.url), 'utf8');

for (const p of ['instagram', 'facebook']) {
  test(`${p}: patch(orig) == fișierul live verificat pe Hetzner 2026-12-01`, () => {
    assert.equal(patchText(`${p}.provider.js`, fx(`${p}.orig.js`)), fx(`${p}.live.js`));
  });
  test(`${p}: a doua aplicare refuză (ancoră absentă)`, () => {
    assert.throws(() => patchText(`${p}.provider.js`, fx(`${p}.live.js`)), /meta_scope_fix_anchor/);
  });
}
test('mutant: ancoră cu spațiere diferită refuzată', () => {
  assert.throws(() => patchText('instagram.provider.js', fx('instagram.orig.js').replace("'instagram_manage_insights',", "'instagram_manage_insights' ,")), /anchor/);
});
