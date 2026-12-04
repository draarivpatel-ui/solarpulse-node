import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)));
const port = Number.parseInt(process.env.PORT || "4173", 10);

const mimeTypes = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".mjs", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".csv", "text/csv; charset=utf-8"],
  [".md", "text/markdown; charset=utf-8"],
  [".ino", "text/plain; charset=utf-8"],
  [".drl", "text/plain; charset=utf-8"],
  [".gtl", "text/plain; charset=utf-8"],
  [".gbl", "text/plain; charset=utf-8"],
  [".gts", "text/plain; charset=utf-8"],
  [".gtb", "text/plain; charset=utf-8"],
  [".gto", "text/plain; charset=utf-8"],
  [".gbo", "text/plain; charset=utf-8"],
  [".gm1", "text/plain; charset=utf-8"],
]);

const csp = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'none'; font-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; manifest-src 'none'; worker-src 'none'";

function resolveRequestPath(url) {
  const rawTarget = typeof url === "string" ? url : "/";
  const rawPath = rawTarget.split(/[?#]/, 1)[0] || "/";
  let pathname;
  try {
    pathname = decodeURIComponent(rawPath);
  } catch (error) {
    return { status: 400, target: null };
  }
  if (pathname === "/") pathname = "/index.html";
  const target = resolve(root, `.${pathname}`);
  if (target !== root && !target.startsWith(root + sep)) return { status: 403, target: null };
  return { status: 0, target };
}

const server = createServer(async (request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { "content-type": "text/plain; charset=utf-8", "content-security-policy": csp });
    response.end("method not allowed\n");
    return;
  }
  const resolved = resolveRequestPath(request.url || "/");
  if (!resolved.target) {
    response.writeHead(resolved.status, { "content-type": "text/plain; charset=utf-8", "content-security-policy": csp });
    response.end(resolved.status === 400 ? "bad request\n" : "forbidden\n");
    return;
  }
  try {
    const body = await readFile(resolved.target);
    response.writeHead(200, {
      "content-type": mimeTypes.get(extname(resolved.target)) || "application/octet-stream",
      "content-security-policy": csp,
      "cross-origin-resource-policy": "same-origin",
      "x-content-type-options": "nosniff",
    });
    if (request.method === "HEAD") response.end();
    else response.end(body);
  } catch (error) {
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8", "content-security-policy": csp });
    response.end("not found\n");
  }
});

server.listen(port, "127.0.0.1", () => {
  const address = server.address();
  console.log(`SolarPulse Node offline workbench: http://127.0.0.1:${address.port}/`);
});
