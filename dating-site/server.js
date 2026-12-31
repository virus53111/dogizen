const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const files = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/index.html", ["index.html", "text/html; charset=utf-8"]],
  ["/max.jpg", ["max.jpg", "image/jpeg"]],
  ["/robots.txt", ["robots.txt", "text/plain; charset=utf-8"]],
  ["/sitemap.xml", ["sitemap.xml", "application/xml"]]
]);

http.createServer((req, res) => {
  const route = req.url.split("?")[0];
  if (route === "/healthz") return res.end("ok");
  const file = files.get(route);
  if (!file) return res.writeHead(404).end("Not found");
  res.writeHead(200, {
    "Content-Type": file[1],
    "Cache-Control": route === "/max.jpg" ? "public, max-age=86400" : "no-cache",
    "X-Content-Type-Options": "nosniff"
  });
  fs.createReadStream(path.join(__dirname, file[0])).on("error", () => res.destroy()).pipe(res);
}).listen(process.env.PORT || 10000);

