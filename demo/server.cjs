'use strict';
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');

const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']]
]);
const pagePolicy = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'none'; worker-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

function createDemoServer() {
  return http.createServer(async (req, res) => {
    // Only localhost browser origins may access the demo, including after DNS changes.
    const expectedHost = `127.0.0.1:${res.socket.localPort}`;
    if (req.headers.host !== expectedHost) {
      res.writeHead(403).end('Use the printed 127.0.0.1 URL.');
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    let pathname;
    try { pathname = new URL(req.url, `http://${expectedHost}`).pathname; }
    catch { res.writeHead(400).end('Invalid request'); return; }
    const asset = files.get(pathname);
    if (!asset) { res.writeHead(404).end('Not found'); return; }
    try {
      const data = await fs.readFile(path.join(__dirname, asset[0]));
      res.writeHead(200, {
        'Content-Type': asset[1],
        'Content-Length': data.length,
        'Content-Security-Policy': pagePolicy,
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'Cache-Control': 'no-store'
      });
      res.end(req.method === 'HEAD' ? undefined : data);
    } catch {
      res.writeHead(404).end('Not found');
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 8071);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('PORT must be an integer from 0 to 65535.');
  const server = createDemoServer();
  server.on('error', error => {
    console.error(error.code === 'EADDRINUSE' ? `Port ${port} is busy. Set PORT to another port, or PORT=0 to choose a free one.` : error.message);
    process.exitCode = 1;
  });
  server.listen(port, '127.0.0.1', () => console.log(`Demo: http://127.0.0.1:${server.address().port} — Ctrl+C to stop`));
}
module.exports = { createDemoServer };
