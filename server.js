/* =========================================================================
   Servidor estático ZERO-dependência (apenas módulos nativos do Node).
   Serve os arquivos da Pokédex em http://localhost:5501
   Uso:  node server.js
   ========================================================================= */

"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = 5501;
const ROOT = __dirname; // serve a partir da pasta deste arquivo

/* Mapa de Content-Type por extensão de arquivo */
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

/* Resolve a URL para um caminho de arquivo seguro (impede path traversal) */
function resolveSafePath(reqUrl) {
  // remove query string e decodifica %20 etc.
  const urlPath = decodeURIComponent(reqUrl.split("?")[0]);
  // "/" -> index.html
  const relative = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  // normaliza e garante que continua dentro de ROOT
  const filePath = path.normalize(path.join(ROOT, relative));
  if (!filePath.startsWith(ROOT)) return null; // tentativa de escapar da raiz
  return filePath;
}

/* Envia uma resposta 404 simples */
function send404(res) {
  res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
  res.end(
    "<h1>404 - Arquivo nao encontrado</h1><p>Volte para <a href='/'>a Pokedex</a>.</p>"
  );
}

const server = http.createServer((req, res) => {
  const filePath = resolveSafePath(req.url);

  if (!filePath) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("403 - Acesso negado");
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      send404(res);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME[ext] || "application/octet-stream";

    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": "no-cache",
    });

    // stream do arquivo (eficiente p/ qualquer tamanho)
    const stream = fs.createReadStream(filePath);
    stream.on("error", () => send404(res));
    stream.pipe(res);
  });
});

server.listen(PORT, () => {
  console.log("\n  Pokedex (Equipe Caio) rodando!");
  console.log("  -> http://localhost:" + PORT + "\n");
  console.log("  Pressione Ctrl+C para parar.\n");
});
