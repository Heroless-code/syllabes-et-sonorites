import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const port = Number(process.argv[2] || 8767);
const mimeTypes = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg',
  '.txt':'text/plain; charset=utf-8', '.json':'application/json; charset=utf-8'
};

const server = http.createServer((request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    response.writeHead(400).end();
    return;
  }
  const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(root) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    response.writeHead(404).end('Page introuvable.');
    return;
  }
  response.writeHead(200, {
    'Content-Type':mimeTypes[path.extname(file)] || 'application/octet-stream',
    'Cache-Control':'no-store'
  });
  fs.createReadStream(file).pipe(response);
});

server.on('error', error => {
  console.error('Aperçu local indisponible : ' + error.message);
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => console.log('Aperçu local : http://127.0.0.1:' + port + '/'));
