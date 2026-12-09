// KM-015 AC03: every string literal in src/public/js/ui/*.js on master and on this branch. Old strings must all
// remain; new ones are listed for review (they belong to FR04, FR05, FR11–FR17 only).
// Usage: node docs/epics/KM-015/evidence/strings-diff.mjs [base=master]
import { execFileSync } from 'node:child_process';

const base = process.argv[2] ?? 'master';
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' });
const files = (ref) => git('ls-tree', '--name-only', ref, 'src/public/js/ui/').split('\n').filter((f) => f.endsWith('.js'));
// Quoted and template literals with at least one letter; template ${…} parts become ….
function strings(src) {
  const out = new Set();
  const re = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;
  for (const m of src.replace(/\/\/[^\n]*/g, '').matchAll(re)) {
    const s = (m[1] ?? m[2] ?? m[3]).replace(/\$\{[^}]*\}/g, '…');
    if (/\p{L}/u.test(s) && /[\p{L}]{2,}/u.test(s) && /[^\x00-\x7f]|\s/.test(s)) out.add(s);
  }
  return out;
}
const collect = (ref) => new Set(files(ref).flatMap((f) => [...strings(git('show', `${ref}:${f}`))]));
const before = collect(base);
const after = collect('HEAD');
const gone = [...before].filter((s) => !after.has(s));
const added = [...after].filter((s) => !before.has(s));
console.log(`base ${base}: ${before.size} strings, HEAD: ${after.size}`);
console.log(`gone (${gone.length}):`);
for (const s of gone) console.log(`  - ${s}`);
console.log(`new (${added.length}):`);
for (const s of added) console.log(`  + ${s}`);
