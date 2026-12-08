// Serves the passkey probe under the app's own headers (CSP included) on localhost, and appends what the
// page posts to /log into a JSON file, so a run on a simulator can be read from the Mac.
//   node testkit/passkey-probe/serve.mjs [port=8790] [logFile=passkey-probe.json]
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { headersFor } from '../serve.mjs';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const FILES = { '/': 'index.html', '/index.html': 'index.html', '/probe.js': 'probe.js', '/probe.css': 'probe.css' };
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

export async function startProbe({ port = 8790, logFile = 'passkey-probe.json' } = {}) {
  const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    const headers = { 'cache-control': 'no-store', ...headersFor('/') };
    if (req.method === 'POST' && pathname === '/log') {
      let body = '';
      for await (const chunk of req) body += chunk;
      await writeFile(resolve(logFile), body);
      return res.writeHead(204, headers).end();
    }
    const file = FILES[pathname];
    if (!file) return res.writeHead(404, headers).end();
    res.writeHead(200, { ...headers, 'content-type': MIME[extname(file)] });
    res.end(await readFile(join(ROOT, file)));
  });
  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  return { url: `http://localhost:${server.address().port}/`, close: () => new Promise((r) => { server.closeAllConnections(); server.close(r); }) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { url } = await startProbe({ port: Number(process.argv[2] ?? 8790), logFile: process.argv[3] ?? 'passkey-probe.json' });
  // WebAuthn refuses an IP address as RP ID: open the page on localhost, not 127.0.0.1.
  console.log(`passkey probe: ${url}`);
}
