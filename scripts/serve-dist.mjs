import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";

const host = "127.0.0.1";
const port = 4173;
const dist = resolve(process.cwd(), "dist");
const mimeTypes = Object.freeze({
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
});

if (!existsSync(join(dist, "index.html"))) {
  throw new Error("dist/index.html is missing; run the production build first");
}

const server = createServer((request, response) => {
  const url = new URL(request.url || "/", `http://${host}:${port}`);
  const relativePath = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
  let path = join(dist, relativePath);
  if (!path.startsWith(dist) || !existsSync(path) || statSync(path).isDirectory()) {
    path = join(dist, "index.html");
  }
  response.writeHead(200, {
    "Content-Type": mimeTypes[extname(path)] || "application/octet-stream",
    "Cache-Control": "no-store",
  });
  createReadStream(path).pipe(response);
});

server.listen(port, host, () => {
  console.log(`G03A production preview listening on http://${host}:${port}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
