import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const out = process.argv[2] || "Probe";
const target = process.argv[3] || "https://example.com/";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
mkdirSync(out, { recursive: true });
const jar = new Map();
const log = [];
const absorb = (h) => {
  for (const line of h.getSetCookie?.() || []) {
    const p = line.split(";")[0];
    const i = p.indexOf("=");
    if (i > 0) jar.set(p.slice(0, i).trim(), p.slice(i + 1).trim());
  }
};
const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
let n = 0;
async function go(label, url, init = {}) {
  const headers = { "User-Agent": UA, "Accept": "text/html,application/xhtml+xml,*/*;q=0.8", "Accept-Language": "en-US,en;q=0.9", ...(init.headers || {}) };
  if (jar.size) headers.Cookie = cookie();
  const r = await fetch(url, { ...init, headers, redirect: "manual" });
  absorb(r.headers);
  const body = await r.text().catch(() => "");
  const file = `${++n}-${label}.html`;
  writeFileSync(join(out, file), body);
  log.push({ label, url, method: init.method || "GET", sent: init.body ? String(init.body) : "", status: r.status, headers: Object.fromEntries(r.headers), file, cookies: Object.fromEntries(jar) });
  return { r, body };
}
const form = (o) => new URLSearchParams(o).toString();
const post = { "Content-Type": "application/x-www-form-urlencoded" };
try {
  const home = await go("home", "https://www.croxyproxy.com/");
  const csrf = (home.body.match(/name="csrf"[^>]*value="([^"]+)"/) || [])[1] || "";
  const srv = await go("servers", "https://www.croxyproxy.com/servers", { method: "POST", headers: { ...post, Origin: "https://www.croxyproxy.com", Referer: "https://www.croxyproxy.com/" }, body: form({ url: target, csrf }) });
  let page = srv;
  for (let i = 0; i < 4 && page.r.status >= 300 && page.r.status < 400; i++) {
    const loc = new URL(page.r.headers.get("location"), page.r.url || "https://www.croxyproxy.com/").href;
    page = await go("follow" + i, loc);
  }
  const attr = (name) => { const m = page.body.match(new RegExp(name + '="([^"]*)"')); if (!m) return ""; const v = m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&"); try { return JSON.parse(v); } catch { return v; } };
  const csrf2 = attr("data-csrf") || csrf;
  const fo = attr("data-fo") || "https://www.croxyproxy.com";
  const servers = (attr("data-ss") || []).map((s) => { try { return JSON.parse(Buffer.from(Buffer.from(s, "base64").toString(), "hex").toString()); } catch { return null; } }).filter(Boolean);
  writeFileSync(join(out, "servers.json"), JSON.stringify(servers, null, 1));
  for (const server of servers.slice(0, 3)) {
    const req = await go("requests-" + server.id, "https://www.croxyproxy.com/requests?fso=", { method: "POST", headers: { ...post, Origin: "https://www.croxyproxy.com", Referer: "https://www.croxyproxy.com/servers" }, body: form({ url: target, proxyServerId: String(server.id), csrf: csrf2, demo: "0", frontOrigin: fo }) });
    let hop = req;
    for (let i = 0; i < 5 && hop.r.status >= 300 && hop.r.status < 400; i++) {
      const loc = new URL(hop.r.headers.get("location"), hop.r.url || "https://www.croxyproxy.com/").href;
      hop = await go("hop" + server.id + "-" + i, loc);
    }
  }
} catch (e) {
  log.push({ error: String(e?.stack || e) });
}
writeFileSync(join(out, "log.json"), JSON.stringify(log, null, 2));
console.log(JSON.stringify(log.map(({ label, method, url, status, error }) => ({ label, method, url, status, error })), null, 1));
