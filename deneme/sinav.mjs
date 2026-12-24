import { spawn } from "node:child_process"; import fs from "node:fs"; import crypto from "node:crypto"; import path from "node:path"; import os from "node:os"; import net from "node:net";
const Y = path.resolve(import.meta.dirname, ".."), T = fs.mkdtempSync(os.tmpdir() + "/bilge-"), c = [];
for (const [a, b] of [["ft-uid", "u"], ["ft-secret", "gizli"], ["imza", crypto.randomBytes(32).toString("hex")], ["anahtar", "modelanahtari"]]) fs.writeFileSync(T + "/" + a, b);
const ac = (f, e) => c.push(spawn("node", [f], { env: { ...process.env, ...e }, stdio: ["ignore", "ignore", "inherit"] }));
ac(Y + "/deneme/sahte.mjs", {}); ac(Y + "/sunucu/giris-kapisi.mjs", { ADRES: "http://localhost:9080", KAPI: 9080, SIR: T, FT_KOK: "http://127.0.0.1:9042", SOHBET: "http://127.0.0.1:9000/v1", CEVIRI: "http://localhost:9000/v1" });
const [ES, MS, AS] = [1, 2, 3].map(() => crypto.randomBytes(32).toString("hex"));
ac(Y + "/paket/kapi.mjs", { EKRAN_SIR: ES, MODEL_SIR: MS, OPENCODE_SERVER_PASSWORD: AS, KAPI: 9200, ARAC: 9201, SUNUCU: "http://localhost:9080", VERI: T });
const K = "http://127.0.0.1:9200", S = "http://localhost:9080"; let kotu = 0;
const bak = (ad, x) => { console.log((x ? "GEÇTİ  " : "KALDI  ") + ad); if (!x) kotu++; };
const ham = (u, o = {}) => fetch(u, { redirect: "manual", ...o }), turet = (ad) => crypto.createHmac("sha256", ES).update(ad).digest("hex"), CK = "kosum9200=" + turet("cerez"), g = (u, o = {}) => ham(u, { ...o, headers: { ...(u.startsWith(K) ? { cookie: CK, "x-kosum": turet("sayfa") } : {}), ...o.headers } }), yer = (r) => r.headers.get("location"), H = { accept: "text/html" };
for (let i = 0; i < 50; i++) { try { await g(K + "/giris"); await g(S + "/"); await fetch("http://127.0.0.1:9042/x"); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
const giris = async (degis = (x) => x, ek = "") => { const a = yer(await g(K + "/giris/basla")), b = await g(a), ck = b.headers.get("set-cookie").split(";")[0], d = yer(await g(yer(b) + ek)); const e = await g(degis(d), { headers: { cookie: ck } }); return { a, ck, d, e }; };
const chat = (j, o = {}) => g(S + "/v1/chat/completions", { method: "POST", headers: { authorization: "Bearer " + j, "content-type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: "a" }], max_tokens: 99999, stream: true }), ...o });
try {
  // Araçtaki "tools" alanı izin kuralını ezip komutları sormadan çalıştırıyordu; geri gelmesin.
  const oc = JSON.parse(fs.readFileSync(Y + "/paket/opencode.json", "utf8")).agent.sohbet; bak("komut çalıştırmak izin ister", !oc.tools && oc.permission.bash === "ask" && Object.keys(oc.permission)[0] === "*" && oc.permission["*"] === "deny");
  bak("girişsiz sayfa giriş ekranına gider", yer(await g(K + "/", { headers: H })) === "/giris");
  bak("girişsiz çeviri kapalı", (await g(K + "/ceviri/yap", { method: "POST", body: "{}" })).status === 401);
  bak("girişsiz model kapalı", (await g(K + "/model/v1/chat/completions", { method: "POST", body: "{}", headers: { authorization: "Bearer " + MS } })).status === 401);
  bak("jetonsuz sunucu 401", (await g(S + "/v1/models")).status === 401 && (await chat("a.b")).status === 401);
  const x = await giris(); bak("çerezsiz dönüş reddedilir", (await g(x.d)).status === 400);
  bak("bozuk durum reddedilir", (await giris((d) => d.replace(/state=./, "state=Z"))).e.status === 400);
  const kod = new URL(yer(x.e)).searchParams.get("kod");
  bak("çalınan kod başka ekranda işe yaramaz", (await g(S + "/jeton", { method: "POST", body: JSON.stringify({ kod, dogrula: "baska" }) })).status === 400);
  bak("kod ikinci kez kullanılamaz", yer(await g(yer(x.e))) === "/giris?h=sure");
  bak("yabancı kapı/adres reddedilir", (await g(S + "/giris?kapi=80&ozet=a&durum=b")).status === 400);
  const z = await giris((x) => x, "&baska=1"); bak("başka kampüs reddedilir", new URL(yer(z.e)).searchParams.get("hata") === "kampus" && yer(await g(yer(z.e))) === "/giris?h=kampus" && (await (await g(K + "/giris?h=kampus")).text()).includes("42 İstanbul öğrencileri için"));
  const y = await giris(); bak("giriş tamam", yer(await g(yer(y.e))) === "/");
  const j = JSON.parse(fs.readFileSync(T + "/jeton")); bak("jeton dosyası 0600, ad doğru", (fs.statSync(T + "/jeton").mode & 0o777) === 0o600 && j.login === "deneme42");
  const ce = await (await g(K + "/ceviri", { headers: H })).text(); bak("çeviri sayfasında ad ve çıkış var", ce.includes("deneme42") && ce.includes("/giris/cik"));
  bak("çeviri akıyor", (await (await g(K + "/ceviri/yap", { method: "POST", body: JSON.stringify({ metin: "selam", hedef: "en" }) })).text()).startsWith("Merhaba, sınır 1500"));
  const m = await (await g(K + "/model/v1/chat/completions", { method: "POST", headers: { authorization: "Bearer " + MS }, body: JSON.stringify({ messages: [], max_tokens: 9999, stream: true }) })).text(); bak("model akıyor, sınır 1500", m.includes("sınır 1500") && m.includes("[DONE]"));
  bak("uydurma jeton reddedilir", (await chat(Buffer.from('{"l":"kaan","b":9999999999999}').toString("base64url") + "." + j.jeton.split(".")[1])).status === 401);
  bak("durum paketi jeton yerine geçmez", (await chat(new URL(yer(await g(yer(await g(K + "/giris/basla"))))).searchParams.get("state"))).status === 401);
  const cok = await Promise.all(Array.from({ length: 8 }, async () => { const r = await chat(j.jeton); await r.text(); return r.status; })); bak("kişi başı aynı anda 3", cok.filter((s) => s === 200).length === 3 && cok.filter((s) => s === 429).length === 5);
  bak("sonra yeniden açılır", (await chat(j.jeton)).status === 200);
  bak("tanınmayan alan modele gitmez", (await chat(j.jeton, { body: JSON.stringify({ messages: [], n: 8, n_cmpl: 8 }) })).status === 200);
  bak("bozuk adres ekranı düşürmez", await new Promise((t) => { const k = net.connect(9200, "127.0.0.1", () => k.end("GET //[ HTTP/1.1\r\nHost: 127.0.0.1:9200\r\nConnection: close\r\n\r\n")); let c = ""; k.on("data", (x) => c += x).on("close", () => t(c.includes(" 400 "))); }) && (await g(K + "/ceviri")).status === 200);
  bak("başka yol kapalı", (await g(S + "/v1/slots", { headers: { authorization: "Bearer " + j.jeton } })).status === 404);
  bak("çok uzun istek 413", (await chat(j.jeton, { body: "x".repeat(500e3) })).status === 413);
  bak("yabancı site çıkış yaptıramaz", (await g(K + "/giris/cik", { method: "POST", headers: { origin: "https://kotu.example" } })).status === 403);
  bak("çıkış jetonu siler", yer(await g(K + "/giris/cik", { method: "POST" })) === "/giris" && !fs.existsSync(T + "/jeton"));
  for (const y of ["/", "/giris", "/giris/basla", "/giris/donus", "/ceviri", "/session", "/kosum/logo.svg", "/ac", "/ac?k=" + "a".repeat(64), "//ac", "/%61c", "/model/v1/models"]) { const r = await ham(K + y); if (r.status !== 403) bak("parolasız " + y + " kapalı değil: " + r.status, false); }
  bak("parolasız 12 yol kapalı", true);
  bak("yanlış çerez kapalı", (await ham(K + "/giris", { headers: { cookie: CK.slice(0, -1) + "x" } })).status === 403);
  bak("ekran parolası model yolunu açmaz", (await ham(K + "/model/v1/models", { headers: { cookie: CK } })).status === 403);
  for (const [y, o] of [["/ceviri/yap", { method: "POST", body: "{}" }], ["/ceviri/model", {}], ["/kapat", { method: "POST" }]]) bak("çalınan çerez " + y + " açmaz", (await ham(K + y, { ...o, headers: { cookie: CK } })).status === 403);
  bak("çalınan çerez açılış parolası yerine geçmez", (await ham(K + "/ac?k=" + CK.split("=")[1])).status === 403);
  const a = await ham(K + "/ac?k=" + ES); bak("doğru bağlantı çerez verir", a.status === 200 && !(await a.text()).includes(CK.split("=")[1]) && !a.headers.get("set-cookie").includes(turet("sayfa")) && /HttpOnly; SameSite=Lax/.test(a.headers.get("set-cookie")));
  const s = await (await g(S + "/saglik")).json(); bak("sayaç yalnız sayı", Object.keys(s).join() === "iyi,istek,kisi" && s.kisi === 1); console.log(JSON.stringify(s));
} finally { if (!process.env.ACIK) { c.forEach((p) => p.kill()); fs.rmSync(T, { recursive: true, force: true }); } }
console.log(kotu ? kotu + " KALDI" : "HEPSİ GEÇTİ"); if (!process.env.ACIK) process.exit(kotu ? 1 : 0);
