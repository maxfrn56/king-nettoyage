// Petit serveur statique sans dépendance, prêt pour Railway (lit la variable PORT).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = process.env.PORT || 3000;
const ROOT = path.join(__dirname, 'public');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function send(res, status, file) {
  const ext = path.extname(file);
  res.writeHead(status, {
    'Content-Type': TYPES[ext] || 'application/octet-stream',
    // HTML/CSS/JS toujours revalidés : chaque mise à jour de la maquette est visible tout de suite.
    'Cache-Control': ['.html', '.css', '.js'].includes(ext) ? 'no-cache' : 'public, max-age=86400',
    'X-Content-Type-Options': 'nosniff',
  });
  fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
}

http
  .createServer((req, res) => {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch {
      res.writeHead(400);
      return res.end('Bad request');
    }
    if (pathname.includes('\0')) {
      res.writeHead(400);
      return res.end('Bad request');
    }
    if (pathname.endsWith('/')) pathname += 'index.html';

    const file = path.normalize(path.join(ROOT, pathname));
    if (!file.startsWith(ROOT + path.sep)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }

    fs.stat(file, (err, stat) => {
      if (!err && stat.isFile()) return send(res, 200, file);
      // Fichier absent : 404 pour un asset, page d'accueil sinon.
      if (path.extname(pathname)) {
        res.writeHead(404);
        return res.end('Not found');
      }
      send(res, 200, path.join(ROOT, 'index.html'));
    });
  })
  .listen(PORT, () => console.log(`Kayeli's King Net → http://localhost:${PORT}`));
