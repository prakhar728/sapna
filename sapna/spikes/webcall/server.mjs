// Spike 2: minimal web-call page for testing Bolna on iPhone Safari.
// node spikes/webcall/server.mjs   -> http://localhost:8787  (expose with: ngrok http 8787)
import http from "node:http";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const env = Object.fromEntries(
  readFileSync(join(root, ".env"), "utf8").split("\n").filter((l) => l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()]),
);
const agents = JSON.parse(readFileSync(join(here, "..", "agents.json"), "utf8"));
const PORT = 8787;

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    return res.end(readFileSync(join(here, "index.html")));
  }
  if (req.method === "POST" && url.pathname === "/api/bolna-session") {
    const which = url.searchParams.get("agent") || "sarvam";
    const agent_id = agents[which];
    if (!agent_id) { res.writeHead(400); return res.end(`{"error":"unknown agent ${which}"}`); }
    let body = "";
    for await (const chunk of req) body += chunk;
    let user_data;
    try { user_data = JSON.parse(body || "{}").user_data; } catch {}
    const r = await fetch("https://api.bolna.ai/web-call/session", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.BOLNA_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ agent_id, ...(user_data ? { user_data } : {}) }),
    });
    const text = await r.text();
    console.log(`${new Date().toISOString()} session ${which} -> HTTP ${r.status}${r.ok ? "" : " " + text.slice(0, 300)}`);
    res.writeHead(r.status, { "Content-Type": "application/json" });
    return res.end(text);
  }
  res.writeHead(404); res.end("not found");
}).listen(PORT, () => console.log(`webcall test page on http://localhost:${PORT}`));
