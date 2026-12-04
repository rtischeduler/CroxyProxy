import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const out = process.argv[2] || "Probe";
const seed = process.argv[3] || "https://www.raccoongame.com/";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
const FRONT = "https://www.croxyproxy.com";
mkdirSync(out, { recursive: true });
const jars = new Map();
const rows = [];
const absorb = (host, h) => {
  if (!jars.has(host)) jars.set(host, new Map());
  for (const line of h.getSetCookie?.() || []) {
    const p = line.split(";")[0];
    const i = p.indexOf("=");
    if (i > 0) jars.get(host).set(p.slice(0, i).trim(), p.slice(i + 1).trim());
  }
};
const cookieFor = (host) => [...(jars.get(host) || new Map())].map(([k, v]) => `${k}=${v}`).join("; ");
async function go(label, url, init = {}, keepCookie = false) {
  const host = new URL(url).host;
  const headers = { "User-Agent": UA, "Accept": "*/*", "Accept-Language": "en-US,en;q=0.9", ...(init.headers || {}) };
  const own = cookieFor(host);
  if (own) headers.Cookie = keepCookie && headers.Cookie ? own + "; " + headers.Cookie : own;
  const r = await fetch(url, { ...init, headers, redirect: "manual" });
  absorb(host, r.headers);
  const body = await r.text().catch(() => "");
  rows.push({ label, url, method: init.method || "GET", sentHeaders: headers, status: r.status, headers: Object.fromEntries(r.headers), setCookie: r.headers.getSetCookie?.() || [], body: body.slice(0, 4000) });
  return { r, body };
}
const attr = (html, name) => { const m = html.match(new RegExp(name + '="([^"]*)"')); if (!m) return ""; const v = m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&"); try { return JSON.parse(v); } catch { return v; } };
const form = (o) => new URLSearchParams(o).toString();
const post = { "Content-Type": "application/x-www-form-urlencoded" };
try {
  const home = await go("home", FRONT + "/");
  const csrf = (home.body.match(/name="csrf"[^>]*value="([^"]+)"/) || [])[1];
  const srv = await go("servers", FRONT + "/servers", { method: "POST", headers: { ...post, Origin: FRONT, Referer: FRONT + "/" }, body: form({ url: seed, csrf }) });
  const servers = (attr(srv.body, "data-ss") || []).map((s) => JSON.parse(Buffer.from(Buffer.from(s, "base64").toString(), "hex").toString()));
  const server = servers[0];
  const req = await go("requests", FRONT + "/requests?fso=", { method: "POST", headers: { ...post, Origin: FRONT, Referer: FRONT + "/servers" }, body: form({ url: seed, proxyServerId: String(server.id), csrf: attr(srv.body, "data-csrf") || csrf, demo: "0", frontOrigin: attr(srv.body, "data-fo") || FRONT }) });
  const entry = new URL(req.r.headers.get("location"));
  await go("entry", entry.href, { headers: { Referer: FRONT + "/" } });
  const base = entry.origin;
  const via = (target) => { const t = new URL(target); return base + t.pathname + (t.search ? t.search + "&" : "?") + "__cpo=" + Buffer.from(t.origin).toString("base64").replace(/=+$/, ""); };
  const xhr = { Referer: base + "/?__cpo=" + Buffer.from(new URL(seed).origin).toString("base64").replace(/=+$/, ""), Origin: base };
  await go("ip", via("https://api.ipify.org/?format=json"), { headers: xhr });
  await go("seed-root", via(seed), { headers: xhr });
  await go("echo-post-json", via("https://httpbin.org/anything?x=1"), { method: "POST", headers: { ...xhr, "Content-Type": "application/json", "X-Test": "hello", "Authorization": "Bearer abc", "token": "tok123", Cookie: "mine=1" }, body: JSON.stringify({ a: 1, b: "two" }) }, true);
  await go("echo-post-form", via("https://httpbin.org/anything"), { method: "POST", headers: { ...xhr, "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8", "X-Requested-With": "XMLHttpRequest" }, body: "email=a%40b.com&code=123" });
  await go("set-cookie", via("https://httpbin.org/cookies/set?sess=abc123"), { headers: xhr });
  await go("cookies-back", via("https://httpbin.org/cookies"), { headers: xhr });
  await go("binary", via("https://httpbin.org/image/png"), { headers: { ...xhr, Accept: "image/*" } });
  await go("raccoon-api", via("https://www.raccoongame.com/api/user/info"), { headers: { ...xhr, Accept: "application/json, text/javascript, */*; q=0.01", "X-Requested-With": "XMLHttpRequest" } });
  rows.push({ server, base, serversCount: servers.length });
} catch (e) {
  rows.push({ error: String(e?.stack || e) });
}
writeFileSync(join(out, "api.json"), JSON.stringify(rows, null, 2));
console.log(rows.map((r) => [r.label, r.status, r.error || ""].join(" ")).join("\n"));
