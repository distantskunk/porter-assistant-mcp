// Mimics Vercel's Node runtime: parses the JSON body into req.body, then calls the handler.
import http from "node:http";
import handler from "../api/mcp.js";
const port = Number(process.argv[2] || 3939);
http.createServer((req, res) => {
  let data = "";
  req.on("data", c => (data += c));
  req.on("end", async () => {
    try { req.body = data ? JSON.parse(data) : undefined; } catch { req.body = undefined; }
    if (req.url !== "/mcp" && req.url !== "/api/mcp") { res.statusCode = 404; return res.end("not found"); }
    await handler(req, res);
  });
}).listen(port, () => console.log("listening", port));
