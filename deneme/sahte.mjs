// Yalnız deneme: sahte 42 (9042) ve sahte model (9000)
import http from "node:http";
http.createServer((q, r) => { const u = new URL(q.url, "http://x");
  if (u.pathname === "/oauth/authorize") { r.writeHead(302, { location: u.searchParams.get("redirect_uri") + "?" + new URLSearchParams(u.searchParams.has("ret") ? { error: "access_denied", state: u.searchParams.get("state") } : { code: u.searchParams.has("baska") ? "k2" : "k1", state: u.searchParams.get("state") }) }); return r.end(); }
  let b = ""; q.on("data", (x) => b += x).on("end", () => { r.setHeader("content-type", "application/json");
    if (u.pathname === "/oauth/token") { const p = new URLSearchParams(b); if (!["k1", "k2"].includes(p.get("code")) || p.get("client_secret") !== "gizli") { r.statusCode = 401; return r.end("{}"); } return r.end(JSON.stringify({ access_token: p.get("code") })); }
    const baska = q.headers.authorization === "Bearer k2"; r.end(JSON.stringify({ login: baska ? "misafir" : "deneme42", image: baska ? null : { link: "https://cdn.intra.42.fr/users/x/deneme42.jpg", versions: { small: "https://cdn.intra.42.fr/users/x/small_deneme42.jpg" } }, campus_users: [{ campus_id: 49, is_primary: !baska }, { campus_id: 1, is_primary: baska }] })); }); }).listen(9042, "127.0.0.1");
http.createServer((q, r) => { let b = ""; q.on("data", (x) => b += x).on("end", () => {
  if (q.headers.authorization !== "Bearer modelanahtari") { r.statusCode = 401; return r.end("{}"); }
  if (q.url.endsWith("/models")) { r.setHeader("content-type", "application/json"); return r.end('{"data":[{"id":"sahte-model"}]}'); }
  const j = JSON.parse(b); if (j.n_cmpl || j.n) { r.statusCode = 500; return r.end("{}"); } r.setHeader("content-type", "text/event-stream"); const y = (o) => r.write("data: " + JSON.stringify({ id: "1", object: "chat.completion.chunk", model: "m", choices: [o] }) + "\n\n");
  y({ index: 0, delta: { role: "assistant", content: "Merhaba, " } }); setTimeout(() => { y({ index: 0, delta: { content: "sınır " + j.max_tokens } }); y({ index: 0, delta: {}, finish_reason: "stop" }); r.end("data: [DONE]\n\n"); }, 400); }); }).listen(9000, "127.0.0.1");
