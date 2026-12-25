// Model sunucusunun giriş kapısı: 42 İstanbul ya da 42 Kocaeli hesabıyla giriş yapanı tanır, modellere yalnız onları geçirir.
// Yazışma saklamaz. Yalnız toplam istek ve farklı kişi sayısını tutar.
// Ayarlar: ADRES, KAPI, SIR (gizli dosyaların klasörü: ft-uid, ft-secret, imza, anahtar), FT_KOK, SOHBET, CEVIRI,
// KAMPUS (kabul edilen ana kampüslerin 42 numaraları, virgülle; 49 = 42 İstanbul, 50 = 42 Kocaeli, 0 = bütün kampüsler)
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";
// BLOK=1: sohbet modeli araç çağrısını düz bloklarla yazar (blok.mjs bu dosyanın yanında durur). Uygulama farkı görmez, güncellemesi gerekmez.
const BLOK = process.env.BLOK === "1" ? await import("./blok.mjs") : null;
const E = process.env, ADRES = E.ADRES || "https://yz.derlem.org", KAPI = +(E.KAPI || 8080), SIR = E.SIR || "/workspace/sir";
const FT = E.FT_KOK || "https://api.intra.42.fr", SOHBET = E.SOHBET || "http://127.0.0.1:8000/v1", CEVIRI = E.CEVIRI || "http://127.0.0.1:8001/v1";
const oku = (a) => fs.readFileSync(path.join(SIR, a), "utf8").trim();
const UID = oku("ft-uid"), GIZLI = oku("ft-secret"), IMZA = oku("imza"), ANAHTAR = oku("anahtar"), DONUS = ADRES + "/donus";
const OMUR = 72 * 3600e3, CEREZ = ADRES.startsWith("https") ? "__Host-giris" : "giris", KAMPUS = (E.KAMPUS || "49,50").split(",").map(Number);
// Bir kişinin aynı anda açabileceği istek. Çeviri modelinin yeri daha az.
const SINIR = { [SOHBET]: 3, [CEVIRI]: 1 };
const ALANLAR = new Set(["model", "messages", "tools", "tool_choice", "parallel_tool_calls", "stream", "stream_options", "temperature", "top_p", "stop", "seed", "max_tokens", "presence_penalty", "frequency_penalty", "repeat_penalty", "chat_template_kwargs"]);
if (!KAMPUS.every(Number.isInteger) || (KAMPUS.includes(0) && KAMPUS.length > 1)) { console.error("KAMPUS virgülle ayrılmış sayılar olmalı, 0 tek başına yazılır"); process.exit(1); }
const imza = (s) => crypto.createHmac("sha256", IMZA).update(s).digest("base64url");
const esit = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const paketle = (tur, o) => { const g = Buffer.from(JSON.stringify(o)).toString("base64url"); return g + "." + imza(tur + "." + g); };
const ac = (tur, s) => { const [g, i, f] = String(s || "").split("."); if (!g || !i || f !== undefined || !esit(i, imza(tur + "." + g))) return null; const o = JSON.parse(Buffer.from(g, "base64url")); return o.b > Date.now() ? o : null; };
const kodlar = new Map(), acik = new Map(), kisiler = new Set(); let istek = 0;
setInterval(() => { for (const [k, v] of kodlar) if (v.b < Date.now()) kodlar.delete(k); }, 30e3).unref();
const yolla = (r, kod, g, ek = {}) => { r.writeHead(kod, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer", ...ek }); r.end(g); };
const json = (r, kod, o) => yolla(r, kod, JSON.stringify(o), { "content-type": "application/json" });
async function govde(q, sinir) { const p = []; let n = 0; for await (const x of q) { n += x.length; if (n > sinir) throw Object.assign(new Error("uzun"), { kod: 413 }); p.push(x); } return Buffer.concat(p).toString("utf8"); }
const yerel = (kapi, o) => `http://127.0.0.1:${kapi}/giris/donus?` + new URLSearchParams(o);

// Profil fotoğrafının yalnız adresi geçer, burada saklanmaz. 42'nin kendi görsel sunucusu dışındaki adres atılır.
const resim = (i) => { try { const u = new URL(i?.versions?.small || i?.link); return u.protocol === "https:" && u.hostname === "cdn.intra.42.fr" ? u.href : null; } catch { return null; } };

async function donus(q, r, u) {
  const d = ac("durum", u.searchParams.get("state")), c = (q.headers.cookie || "").split(/;\s*/).find((x) => x.startsWith(CEREZ + "="))?.slice(CEREZ.length + 1);
  if (!d || !c || !esit(c, d.n)) return yolla(r, 400, "Giriş süresi doldu. Kulüp ekranından yeniden giriş yap.");
  const git = (o) => yolla(r, 302, "", { location: yerel(d.p, { durum: d.d, ...o }), "set-cookie": `${CEREZ}=; Path=/; Max-Age=0${ADRES.startsWith("https") ? "; Secure" : ""}` });
  const kod = u.searchParams.get("code"); if (!kod) return git({ hata: "iptal" });
  const t = await fetch(FT + "/oauth/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "Mozilla/5.0" }, body: new URLSearchParams({ grant_type: "authorization_code", client_id: UID, client_secret: GIZLI, code: kod, redirect_uri: DONUS }), signal: AbortSignal.timeout(15e3) });
  if (!t.ok) { console.error("42 jeton", t.status); return git({ hata: "42" }); }
  const m = await fetch(FT + "/v2/me", { headers: { authorization: "Bearer " + (await t.json()).access_token, "user-agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(15e3) });
  if (!m.ok) { console.error("42 kisi", m.status); return git({ hata: "42" }); }
  const { login, campus_users, image } = await m.json(); if (!/^[a-z0-9_-]{1,40}$/i.test(login || "")) return git({ hata: "42" });
  if (KAMPUS[0] && !(Array.isArray(campus_users) && campus_users.some((k) => KAMPUS.includes(k.campus_id) && k.is_primary))) return git({ hata: "kampus" });
  const tek = crypto.randomBytes(24).toString("base64url"); kodlar.set(tek, { o: d.o, login, resim: resim(image), b: Date.now() + 60e3 }); git({ kod: tek });
}
async function model(q, r, hedef, yol) {
  const k = ac("jeton", (q.headers.authorization || "").replace(/^Bearer /, "")); if (!k) return json(r, 401, { error: { message: "42 ile giriş gerekli" } });
  if (yol === "/models" && q.method === "GET") { const c = await fetch(hedef + yol, { headers: { authorization: "Bearer " + ANAHTAR } }); return yolla(r, c.status, await c.text(), { "content-type": "application/json" }); }
  if (yol !== "/chat/completions" || q.method !== "POST") return json(r, 404, { error: { message: "yok" } });
  const yer = hedef + " " + k.l; if ((acik.get(yer) || 0) >= SINIR[hedef]) return json(r, 429, { error: { message: "Aynı anda çok istek var, biraz bekle." } });
  acik.set(yer, (acik.get(yer) || 0) + 1);
  const kes = new AbortController(); r.on("close", () => kes.abort());
  try {
    let j; try { j = JSON.parse(await govde(q, 400e3)); } catch (e) { if (e.kod) throw e; return json(r, 400, { error: { message: "hatalı istek" } }); }
    if (!j || !Array.isArray(j.messages)) return json(r, 400, { error: { message: "hatalı istek" } });
    for (const a of Object.keys(j)) if (!ALANLAR.has(a)) delete j[a]; j.max_tokens = Math.min(+j.max_tokens > 0 ? +j.max_tokens : 1200, 1500);
    istek++; kisiler.add(imza("kisi." + k.l));
    const cevir = BLOK && hedef === SOHBET && j.stream && j.tools?.length; if (cevir) j = BLOK.istekCevir(j, BLOK.blokYonergesi);
    const ham = JSON.stringify(j), c = await fetch(hedef + yol, { method: "POST", headers: { authorization: "Bearer " + ANAHTAR, "content-type": "application/json" }, body: ham, signal: kes.signal });
    r.writeHead(c.status, { "content-type": c.headers.get("content-type") || "application/json", "cache-control": "no-store", "x-accel-buffering": "no" });
    if (cevir && c.ok) await BLOK.blokAkisi(c.body, (s) => r.write(s), ham.length);
    else for await (const p of c.body) if (!r.write(p)) await new Promise((t) => { r.once("drain", t); r.once("close", t); });
    r.end();
  } finally { const n = acik.get(yer) - 1; n > 0 ? acik.set(yer, n) : acik.delete(yer); }
}
http.createServer(async (q, r) => {
  try {
    const u = new URL(q.url, ADRES), y = u.pathname, G = q.method === "GET";
    if (G && y === "/") return yolla(r, 200, "42 İstanbul Yapay Zekâ Kulübü. Bu adres kampüsteki kulüp ekranı içindir.");
    if (G && y === "/saglik") return json(r, 200, { iyi: true, istek, kisi: kisiler.size });
    if (G && y === "/giris") {
      const p = +u.searchParams.get("kapi"), o = u.searchParams.get("ozet") || "", d = u.searchParams.get("durum") || "";
      if (!Number.isInteger(p) || p < 1024 || p > 65535 || !/^[\w-]{43}$/.test(o) || !/^[\w-]{16,64}$/.test(d)) return yolla(r, 400, "Girişi kulüp ekranından başlat.");
      const n = crypto.randomBytes(24).toString("base64url"), s = paketle("durum", { p, o, d, n, b: Date.now() + 600e3 });
      return yolla(r, 302, "", { "set-cookie": `${CEREZ}=${n}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600${ADRES.startsWith("https") ? "; Secure" : ""}`, location: FT + "/oauth/authorize?" + new URLSearchParams({ client_id: UID, redirect_uri: DONUS, response_type: "code", scope: "public", state: s }) });
    }
    if (G && y === "/donus") return await donus(q, r, u);
    if (q.method === "POST" && y === "/jeton") {
      let j; try { j = JSON.parse(await govde(q, 2000)); } catch { return json(r, 400, { hata: "istek" }); }
      const k = kodlar.get(j?.kod); kodlar.delete(j?.kod);
      if (!k || k.b < Date.now() || typeof j.dogrula !== "string" || !esit(crypto.createHash("sha256").update(j.dogrula).digest("base64url"), k.o)) return json(r, 400, { hata: "kod" });
      const b = Date.now() + OMUR; return json(r, 200, { jeton: paketle("jeton", { l: k.login, b }), login: k.login, resim: k.resim, bitis: b });
    }
    if (y.startsWith("/v1/")) return await model(q, r, SOHBET, y.slice(3));
    if (y.startsWith("/ceviri/v1/")) return await model(q, r, CEVIRI, y.slice(10));
    yolla(r, 404, "Yok");
  } catch (e) { if (e.name !== "AbortError") console.error(e.name, e.message); r.headersSent ? r.end() : json(r, e.kod || 502, { error: { message: "Modele ulaşılamadı" } }); }
}).listen(KAPI, "127.0.0.1", () => console.log("kapı açık", KAPI));
