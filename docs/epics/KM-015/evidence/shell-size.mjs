// KM-015 AC30 NFR06: the bytes of the app shell (the SHELL list of sw.js) on master and on this branch,
// with the font apart. Usage: node docs/epics/KM-015/evidence/shell-size.mjs [base=master]
import { execFileSync } from 'node:child_process';

const base = process.argv[2] ?? 'master';
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
function shell(ref) {
  const sw = git('show', `${ref}:src/public/sw.js`);
  const list = JSON.parse(/const SHELL = (\[[^\]]*\])/.exec(sw)[1].replace(/'/g, '"').replace(/,\s*\]/, ']'));
  const files = list.map((u) => (u === './' || u === '/' ? 'index.html' : u.replace(/^\.?\//, '')));
  return Object.fromEntries(files.map((f) => [f, Number(git('cat-file', '-s', `${ref}:src/public/${f}`))]));
}
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const sum = (o, keep = () => true) => Object.entries(o).filter(([f]) => keep(f)).reduce((a, [, n]) => a + n, 0);
const before = shell(base);
const after = shell('HEAD');
const isFont = (f) => f.startsWith('fonts/');
const added = Object.keys(after).filter((f) => !(f in before));
console.log(`${base}: ${Object.keys(before).length} files, ${kb(sum(before))}`);
console.log(`HEAD:   ${Object.keys(after).length} files, ${kb(sum(after))}`);
console.log(`font: ${kb(sum(after, isFont))} (limit 400 KB)`);
const rest = sum(after, (f) => !isFont(f)) - sum(before);
console.log(`rest of the growth: ${kb(rest)} (limit 100 KB)`);
console.log(`new files: ${added.map((f) => `${f} ${kb(after[f])}`).join(', ')}`);
for (const f of Object.keys(after)) if (f in before && after[f] !== before[f]) console.log(`  ${f}: ${kb(before[f])} → ${kb(after[f])}`);
