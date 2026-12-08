// Talks to the XCUITest command loop in RunnerUITests/Driver.swift: writes cmd.json, waits for res.json.
// Start the loop first (see README.md), then:
//   node testkit/ios-runner/drive.mjs '{"op":"tap","label":"Tạo","type":"button"}'
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

export const DRIVER_DIR = process.env.DRIVER_DIR ?? '/tmp/keymesh-ios-driver';

let seq = 0;
export async function ios(cmd, { dir = DRIVER_DIR, timeoutMs = 60_000 } = {}) {
  const id = `${process.pid}-${++seq}`;
  await rm(join(dir, 'res.json'), { force: true });
  await writeFile(join(dir, 'cmd.json.tmp'), JSON.stringify({ ...cmd, id }));
  await rename(join(dir, 'cmd.json.tmp'), join(dir, 'cmd.json'));
  if (cmd.op === 'quit') return { ok: true };
  for (const end = Date.now() + timeoutMs; Date.now() < end; await sleep(100)) {
    const res = await readFile(join(dir, 'res.json'), 'utf8').catch(() => null);
    if (!res) continue;
    const out = JSON.parse(res);
    if (out.id === id) return out;
  }
  throw new Error(`no answer to ${cmd.op}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = await ios(JSON.parse(process.argv[2]));
  console.log(out.tree ?? JSON.stringify(out));
}
