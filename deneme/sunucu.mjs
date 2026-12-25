// Giriş kapısının (sunucu/giris-kapisi.mjs) denemesi. 42 ve model sahtedir.   node deneme/sunucu.mjs
import { spawn } from "node:child_process"; import fs from "node:fs"; import crypto from "node:crypto"; import path from "node:path"; import os from "node:os";
const Y = path.resolve(import.meta.dirname, ".."), T = fs.mkdtempSync(os.tmpdir() + "/kosum-sunucu-"), c = [];
for (const [a, b] of [["ft-uid", "u"], ["ft-secret", "gizli"], ["imza", crypto.randomBytes(32).toString("hex")], ["anahtar", "modelanahtari"]]) fs.writeFileSync(T + "/" + a, b);
const S = "http://localhost:9280", M = "http://127.0.0.1:9200/v1";
const ac = (f, e) => c.push(spawn(process.execPath, [f], { env: { ...process.env, ...e }, stdio: ["ignore", "ignore", "inherit"] }));
ac(Y + "/deneme/sahte.mjs", { SAHTE_42: "9242", SAHTE_MODEL: "9200" });
ac(Y + "/sunucu/giris-kapisi.mjs", { ADRES: S, KAPI: "9280", SIR: T, FT_KOK: "http://127.0.0.1:9242", SOHBET: M, CEVIRI: "http://localhost:9200/v1" });

let kotu = 0;
const bak = (ad, x) => { console.log((x ? "GEÇTİ  " : "KALDI  ") + ad); if (!x) kotu++; };
const g = (u, o = {}) => fetch(u, { redirect: "manual", signal: AbortSignal.timeout(10e3), ...o }), yer = (r) => r.headers.get("location");
for (let i = 0; i < 50; i++) { try { await g(S + "/"); await g("http://127.0.0.1:9242/x"); await g(M + "/models"); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
const dogrula = crypto.randomBytes(32).toString("base64url"), ozet = crypto.createHash("sha256").update(dogrula).digest("base64url"), durum = "d".repeat(24);
// Girişi tarayıcı gibi izler; uygulamaya dönecek adresi verir.
const giris = async (degis = (x) => x, ek = "") => {
  const a = await g(`${S}/giris?kapi=5555&ozet=${ozet}&durum=${durum}`), cerez = a.headers.get("set-cookie").split(";")[0];
  const d = yer(await g(yer(a) + ek)), e = await g(degis(d), { headers: { cookie: cerez } });
  return { d, e, cerez, yetki: yer(a) };
};
const jetonAl = (kod, dg = dogrula) => g(S + "/jeton", { method: "POST", body: JSON.stringify({ kod, dogrula: dg }) });
const chat = (j, o = {}) => g(S + "/v1/chat/completions", { method: "POST", headers: { authorization: "Bearer " + j, "content-type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: "a" }], max_tokens: 99999, stream: true }), ...o });
try {
  bak("jetonsuz sunucu 401", (await g(S + "/v1/models")).status === 401 && (await chat("a.b")).status === 401);
  bak("yabancı kapı/adres reddedilir", (await g(S + "/giris?kapi=80&ozet=a&durum=b")).status === 400);
  const x = await giris();
  bak("çerezsiz dönüş reddedilir", (await g(x.d)).status === 400);
  bak("bozuk durum reddedilir", (await giris((d) => d.replace(/state=./, "state=Z"))).e.status === 400);
  const donus = new URL(yer(x.e)), kod = donus.searchParams.get("kod");
  bak("dönüş yalnız 127.0.0.1'e", donus.origin === "http://127.0.0.1:5555" && donus.pathname === "/giris/donus" && donus.searchParams.get("durum") === durum);
  bak("çalınan kod başka ekranda işe yaramaz", (await jetonAl(kod, "baska")).status === 400);
  bak("kod ikinci kez kullanılamaz", (await jetonAl(kod)).status === 400);
  const z = await giris((x) => x, "&baska=1"); bak("başka kampüs reddedilir", new URL(yer(z.e)).searchParams.get("hata") === "kampus");
  const ko = await giris((x) => x, "&kocaeli=1"); bak("42 Kocaeli kabul edilir", (await jetonAl(new URL(yer(ko.e)).searchParams.get("kod"))).status === 200);
  const v = await giris((x) => x, "&ret=1"); bak("iptal uygulamaya döner", new URL(yer(v.e)).searchParams.get("hata") === "iptal");
  const y = await giris(), j = await (await jetonAl(new URL(yer(y.e)).searchParams.get("kod"))).json();
  bak("giriş tamam, ad ve fotoğraf adresi döner", j.login === "deneme42" && j.resim === "https://cdn.intra.42.fr/users/x/small_deneme42.jpg" && j.bitis > Date.now());
  bak("uydurma jeton reddedilir", (await chat(Buffer.from('{"l":"kaan","b":9999999999999}').toString("base64url") + "." + j.jeton.split(".")[1])).status === 401);
  bak("durum paketi jeton yerine geçmez", (await chat(new URL(x.yetki).searchParams.get("state"))).status === 401);
  const cok = await Promise.all(Array.from({ length: 8 }, async () => { const r = await chat(j.jeton); await r.text(); return r.status; }));
  bak("kişi başı aynı anda 3", cok.filter((s) => s === 200).length === 3 && cok.filter((s) => s === 429).length === 5);
  const m = await (await chat(j.jeton)).text(); bak("sonra yeniden açılır, sınır 1500", m.includes("sınır 1500") && m.includes("[DONE]"));
  bak("tanınmayan alan modele gitmez", (await chat(j.jeton, { body: JSON.stringify({ messages: [], n: 8, n_cmpl: 8 }) })).status === 200);
  bak("çeviri yolu açık", (await (await g(S + "/ceviri/v1/chat/completions", { method: "POST", headers: { authorization: "Bearer " + j.jeton }, body: JSON.stringify({ messages: [{ role: "user", content: "a" }], stream: true }) })).text()).includes("Merhaba"));
  bak("başka yol kapalı", (await g(S + "/v1/slots", { headers: { authorization: "Bearer " + j.jeton } })).status === 404);
  bak("çok uzun istek 413", (await chat(j.jeton, { body: "x".repeat(500e3) })).status === 413);
  const s = await (await g(S + "/saglik")).json(); bak("sayaç yalnız sayı", Object.keys(s).join() === "iyi,istek,kisi" && s.kisi === 1);
} catch (e) { console.error(e); kotu++; }
finally { c.forEach((p) => p.kill()); fs.rmSync(T, { recursive: true, force: true }); }
console.log(kotu ? kotu + " KALDI" : "HEPSİ GEÇTİ"); process.exit(kotu ? 1 : 0);
