// Kurulmuş ekranı gerçek kullanımdaki gibi açar ve dener. Linux, Mac ve Windows'ta aynı çalışır. 42 girişi ve model sahtedir.
// Yalnız geçici bir makinede çalıştır: kurulu ekranı açar, kapatır ve verisini kullanır. Ekran görüntüsü için: GORUNTU=<klasör>
import { spawn, spawnSync, execFileSync } from "node:child_process"; import { createRequire } from "node:module"; import crypto from "node:crypto"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
const Y = path.resolve(import.meta.dirname, ".."), WIN = process.platform === "win32", MAC = process.platform === "darwin", EV = os.homedir(), V = path.join(EV, ".bilge"), K = path.join(V, "program"), AD = "42 Yapay Zekâ Kulübü";
if (process.env.CI !== "true") { console.error("Yalnız geçici sınav makinesinde, CI=true ile çalışır."); process.exit(1); }
const T = fs.mkdtempSync(path.join(os.tmpdir(), "kulup-")), arka = []; let kotu = 0;
const bak = (ad, x) => { console.log((x ? "GEÇTİ  " : "KALDI  ") + ad); if (!x) kotu++; }, bekle = (ms) => new Promise((t) => setTimeout(t, ms)), oku = (a) => { try { return fs.readFileSync(a, "utf8"); } catch { return ""; } };
const olana = async (f, sn) => { for (let i = 0; i < sn * 4; i++) { try { const x = await f(); if (x) return x; } catch {} await bekle(250); } return null; };
const yasiyor = (p) => { try { process.kill(p, 0); return true; } catch { return false; } };
for (const [a, b] of [["ft-uid", "u"], ["ft-secret", "gizli"], ["imza", crypto.randomBytes(32).toString("hex")], ["anahtar", "modelanahtari"]]) fs.writeFileSync(path.join(T, a), b);
const ac = (f, e = {}) => arka.push(spawn(process.execPath, [f], { env: { ...process.env, ...e }, stdio: ["ignore", "inherit", "inherit"] }));
ac(Y + "/deneme/sahte.mjs"); ac(Y + "/sunucu/giris-kapisi.mjs", { ADRES: "http://127.0.0.1:9080", KAPI: "9080", SIR: T, FT_KOK: "http://127.0.0.1:9042", SOHBET: "http://127.0.0.1:9000/v1", CEVIRI: "http://localhost:9000/v1" });
await olana(async () => (await fetch("http://127.0.0.1:9080/saglik")).ok, 10);

const ORT = { SUNUCU: "http://127.0.0.1:9080", TARAYICI: "yok" }, KOMUT = WIN ? null : path.join(EV, ".local/bin/bilge");
const KISAYOL = WIN ? path.join(process.env.APPDATA, "Microsoft/Windows/Start Menu/Programs", AD + ".lnk") : MAC ? path.join(EV, "Applications", AD + ".app") : path.join(EV, ".local/share/applications/bilge-kulup.desktop");
// Kullanıcının tıkladığı kısayolun kendisi açılır.
const menudenAc = () => WIN ? spawnSync("powershell", ["-NoProfile", "-Command", "Start-Process -FilePath $env:KISAYOL"], { env: { ...process.env, ...ORT, KISAYOL }, stdio: "inherit" }) : MAC ? spawnSync("open", [...Object.entries(ORT).flatMap(([a, b]) => ["--env", a + "=" + b]), KISAYOL], { stdio: "inherit" }) : spawnSync("sh", ["-c", 'setsid "$0" > ~/.bilge/ekran.log 2>&1 < /dev/null &', /^Exec="(.+)"$/m.exec(oku(KISAYOL))[1]], { env: { ...process.env, ...ORT } });
const komut = (...a) => WIN ? spawnSync(path.join(K, "opencode.exe"), [path.join(K, "baslat.mjs"), ...a], { env: { ...process.env, ...ORT, BUN_BE_BUN: "1" }, encoding: "utf8" }) : spawnSync(KOMUT, a, { env: { ...process.env, ...ORT }, encoding: "utf8" });
const SAYFA = path.join(EV, "kulup-ekrani.html"), acil = async () => { menudenAc(); const x = await olana(() => fs.existsSync(SAYFA) && /k=[0-9a-f]{64}/.test(oku(SAYFA)), 60); return x ? oku(path.join(V, "acik")).trim().split(" ").map(Number) : null; };
const islemci = (p) => { if (WIN) return +execFileSync("powershell", ["-NoProfile", "-Command", `[int]((Get-Process -Id ${p}).CPU*1000)`], { encoding: "utf8" }); const s = execFileSync("ps", ["-o", "time=", "-p", String(p)], { encoding: "utf8" }).trim().replace("-", ":").split(":").map(Number); return s.reduce((a, b) => a * 60 + b, 0) * 1000; };
try {
  bak("program ve kısayol kuruldu", fs.existsSync(path.join(K, WIN ? "opencode.exe" : "opencode")) && fs.existsSync(KISAYOL));
  let a = await acil(); bak("kısayoldan açıldı", !!a); if (!a) { console.log(oku(path.join(V, "arac.log")), oku(path.join(V, "ekran.log"))); throw new Error("ekran açılmadı"); }
  let [pid, kapi, arac] = a; const E = "http://127.0.0.1:" + kapi, h = (u, o = {}) => fetch(u, { redirect: "manual", signal: AbortSignal.timeout(60e3), ...o });
  for (const y of ["/", "/session", "/config", "/giris/basla", "/model/v1/models"]) { const r = await h(E + y); bak(`parolasız ${kapi}${y} kapalı`, r.status === 403); }
  for (const y of ["/", "/session", "/config"]) { const r = await h(`http://127.0.0.1:${kapi + 1}${y}`); bak(`parolasız ${kapi + 1}${y} kapalı`, r.status === 401); }
  if (!WIN) bak("dosyalar yalnız kullanıcıya açık", [SAYFA, path.join(V, "ekran-sir")].every((f) => (fs.statSync(f).mode & 0o77) === 0) && (fs.statSync(V).mode & 0o77) === 0);
  const g = await h(/href="([^"]+)"/.exec(oku(SAYFA))[1]), ck = g.headers.get("set-cookie").split(";")[0], sf = /"kulup\.s","([0-9a-f]{64})"/.exec(await g.text())[1], c = (u, o = {}) => h(E + u, { ...o, headers: { cookie: ck, "x-kulup": sf, ...o.headers } });
  bak("açılış sayfası ekrana sokuyor", g.status === 200 && (await c("/", { headers: { accept: "text/html" } })).headers.get("location") === "/giris");

  // 42 girişi: tarayıcının izlediği yol
  const x1 = (await c("/giris/basla")).headers.get("location"), x2 = await h(x1), ck2 = x2.headers.get("set-cookie").split(";")[0], x3 = (await h(x2.headers.get("location"))).headers.get("location"), x4 = (await h(x3, { headers: { cookie: ck2 } })).headers.get("location");
  bak("42 girişi tamam", (await c(x4.replace(E, ""))).headers.get("location") === "/" && fs.existsSync(path.join(V, "jeton")));
  bak("çeviri cevap veriyor", (await (await c("/ceviri/yap", { method: "POST", body: JSON.stringify({ metin: "selam", hedef: "en" }) })).text()).includes("Merhaba"));
  const J = { method: "POST", headers: { "content-type": "application/json" } }, o = await (await c("/session", { ...J, body: "{}" })).json();
  bak("sohbet OpenCode üzerinden cevap veriyor", (await (await c(`/session/${o.id}/message`, { ...J, body: JSON.stringify({ parts: [{ type: "text", text: "selam" }] }) })).text()).includes("Merhaba, "));
  // Çerez başka bir yerel kapıya sızsa bile tek başına veri vermez, iş yaptırmaz.
  for (const [y, k] of [["/session", {}], ["/config", {}], ["/event", {}], [`/session/${o.id}/message`, {}], ["/session", { ...J, body: "{}" }], ["/session?kulup=" + "a".repeat(64), {}]]) { const r = await h(E + y, { ...k, headers: { cookie: ck, ...k.headers } }); bak(`çalınan çerezle ${k.method || "GET"} ${y.slice(0, 20)} kapalı`, r.status === 403); await r.body?.cancel(); }
  bak("eklenti paketi kurulmadı", fs.readdirSync(path.join(V, "ev/.config/opencode/node_modules")).length === 0);
  await bekle(12e3); const c1 = islemci(arac), t1 = Date.now(); await bekle(5e3); const yuk = Math.round(((islemci(arac) - c1) / (Date.now() - t1)) * 100), t2 = Date.now(), r = await c("/session");
  bak(`boşta donmuyor (${Date.now() - t2} ms, işlemci %${yuk})`, r.status === 200 && Date.now() - t2 < 3000 && yuk < 25);

  if (process.env.GORUNTU) {
    const { chromium } = createRequire(import.meta.url)("playwright-core"), b = await chromium.launch({ channel: "chrome" }), p = await b.newPage({ viewport: { width: 1280, height: 800 } }), hatalar = [], cek = (ad) => p.screenshot({ path: path.join(process.env.GORUNTU, `${process.platform}-${ad}.png`) });
    fs.mkdirSync(process.env.GORUNTU, { recursive: true }); p.on("pageerror", (e) => hatalar.push(String(e)));
    await p.goto(/href="([^"]+)"/.exec(oku(SAYFA))[1]); const kutu = p.locator('[contenteditable="true"], textarea').first(); await kutu.waitFor({ timeout: 30e3 }); await bekle(1500); await cek("bos");
    await kutu.click(); await p.keyboard.type("Merhaba"); await p.keyboard.press("Enter"); const cv = await p.getByText("Merhaba, sınır").first().waitFor({ timeout: 30e3 }).then(() => true, () => false); await cek("sohbet"); bak("tarayıcıda yazılan soru cevaplanıyor", cv);
    await p.getByRole("link", { name: "Çeviri", exact: true }).click(); await p.getByLabel("Çevrilecek metin").fill("selam"); await p.getByRole("button", { name: "Çevir", exact: true }).click();
    bak("tarayıcıda çeviri çalışıyor", await p.locator("#s", { hasText: "Merhaba" }).waitFor({ timeout: 15e3 }).then(() => true, () => false)); await cek("ceviri"); bak("sayfalarda betik hatası yok " + hatalar.join(" | "), !hatalar.length); await b.close();
  }
  const iki = komut(); bak("ikinci açılış aynı ekranı gösteriyor", iki.status === 0 && /Hazır/.test(iki.stdout) && oku(path.join(V, "acik")).startsWith(pid + " "));
  process.kill(arac, "SIGKILL"); bak("araç ölünce ekran takılı kalmıyor", await olana(() => !yasiyor(pid) && !fs.existsSync(SAYFA) && !fs.existsSync(path.join(V, "acik")), 10));
  a = await acil(); bak("yeniden açılıyor, giriş hatırlanıyor", !!a && (await (async () => { const l = await h(/href="([^"]+)"/.exec(oku(SAYFA))[1]); return (await h(`http://127.0.0.1:${a[1]}/`, { headers: { cookie: l.headers.get("set-cookie").split(";")[0], accept: "text/html" } })).headers.get("location").endsWith("/session"); })()));
  const kp = komut("kapat"); bak("kapat komutu her şeyi kapatıyor", kp.status === 0 && await olana(() => !yasiyor(a[0]) && !yasiyor(a[2]) && !fs.existsSync(SAYFA), 8));
} catch (e) { console.error(e); kotu++; } finally { arka.forEach((p) => p.kill()); if (!WIN || true) komut("kapat"); fs.rmSync(T, { recursive: true, force: true }); }
console.log(kotu ? kotu + " KALDI" : "HEPSİ GEÇTİ"); process.exit(kotu ? 1 : 0);
