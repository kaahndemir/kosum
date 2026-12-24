// Kulüp ekranını açar. Linux, Mac ve Windows'ta aynı dosya çalışır; ayrıca Node gerekmez, OpenCode'un içindeki çalıştırıcı kullanılır.
//   baslat.mjs [klasör]   ekranı açar, zaten açıksa yeniden gösterir
//   baslat.mjs kapat      açık ekranı kapatır
import { spawn, spawnSync } from "node:child_process"; import crypto from "node:crypto"; import fs from "node:fs"; import net from "node:net"; import os from "node:os"; import path from "node:path";
const K = import.meta.dirname, EV = os.homedir(), V = path.join(EV, ".bilge"), AD = "42 İstanbul Yapay Zekâ Kulübü", WIN = process.platform === "win32", MAC = process.platform === "darwin";
const SAYFA = path.join(EV, "kulup-ekrani.html"), ACIK = path.join(V, "acik"), SIR = path.join(V, "ekran-sir"), BOSTA = +(process.env.BOSTA_DK || 60) * 60e3;
const bekle = (ms) => new Promise((t) => setTimeout(t, ms)), sir = () => crypto.randomBytes(32).toString("hex"), oku = (a) => { try { return fs.readFileSync(a, "utf8").trim(); } catch { return ""; } }, sil = (...a) => a.forEach((x) => fs.rmSync(x, { force: true }));
const calistir = (k, a) => { try { spawn(k, a, { stdio: "ignore", detached: !WIN, windowsHide: true }).on("error", () => {}).unref(); } catch {} };
const bildir = (m) => { console.log(m); if (MAC) calistir("osascript", ["-e", `display notification "${m}" with title "${AD}"`]); else if (!WIN) calistir("notify-send", [AD, m]); };
process.umask(0o077);
if (process.getuid?.() === 0) { console.error("Bunu kendi kullanıcınla aç, sudo ile değil."); process.exit(1); }

// Ekranın parolası komut satırına yazılmaz, orada herkes görebilir. Yalnız kullanıcının okuyabildiği bir sayfa açılır (Jupyter'in yöntemi).
function goster(kapi, s) {
  const u = `http://127.0.0.1:${kapi}/ac?k=${s}`; sil(SAYFA);
  fs.writeFileSync(SAYFA, `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${u}"><a href="${u}">Kulüp ekranını aç</a>\n`, { mode: 0o600, flag: "wx" });
  console.log("Hazır. Ekran kendiliğinden açılmazsa bu dosyayı tarayıcıda aç: " + SAYFA);
  if (process.env.TARAYICI === "yok") return;
  if (WIN) calistir("rundll32", ["url.dll,FileProtocolHandler", SAYFA]); else if (MAC) calistir("open", [SAYFA]); else if (process.env.DISPLAY || process.env.WAYLAND_DISPLAY) calistir("xdg-open", [SAYFA]);
}
// Açık ekran varsa kapısını ve parolasını verir. Kapıdakinin bu ekran olduğu, parola gönderilmeden doğrulanır.
async function acikEkran() {
  const [pid, kapi] = oku(ACIK).split(" ").map(Number), s = oku(SIR); if (!pid || !kapi || s.length < 32) return null;
  const n = crypto.randomBytes(16).toString("hex");
  try { const c = await fetch(`http://127.0.0.1:${kapi}/kim/${n}`, { signal: AbortSignal.timeout(3000) }); return (await c.text()) === crypto.createHmac("sha256", s).update(n).digest("hex") ? { pid, kapi, s } : null; } catch { return null; }
}
const turet = (s, ad) => crypto.createHmac("sha256", s).update(ad).digest("hex");
const yasiyor = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
let eski = await acikEkran();
// Üst üste iki kez açılırsa ikincisi, birincinin hazır olmasını bekler.
if (process.argv[2] !== "kapat") for (let i = 0; i < 80 && !eski && fs.existsSync(ACIK) && Date.now() - fs.statSync(ACIK).mtimeMs < 45e3 && yasiyor(+oku(ACIK).split(" ")[0]); i++) { await bekle(500); eski = await acikEkran(); }
if (process.argv[2] === "kapat") {
  if (!eski) { console.log("Açık ekran yok."); process.exit(0); }
  await fetch(`http://127.0.0.1:${eski.kapi}/kapat`, { method: "POST", headers: { cookie: `kulup${eski.kapi}=${turet(eski.s, "cerez")}`, "x-kulup": turet(eski.s, "sayfa") } }).catch(() => {});
  for (let i = 0; i < 40 && yasiyor(eski.pid); i++) await bekle(200);
  console.log(yasiyor(eski.pid) ? "Ekran kapanmadı." : "Ekran kapandı."); process.exit(yasiyor(eski.pid) ? 1 : 0);
}
if (eski) { goster(eski.kapi, eski.s); process.exit(0); }
// Aynı anda iki açılış yarışırsa kaydı ilk yazan açar, diğeri çekilir.
fs.mkdirSync(V, { recursive: true }); sil(ACIK); try { fs.writeFileSync(ACIK, String(process.pid), { mode: 0o600, flag: "wx" }); } catch { process.exit(0); }

// OpenCode ilk açılışta ayar klasörüne bir eklenti paketi kurmaya çalışıyor ve bu sırada donuyor. Paket kurulu görünürse denemiyor.
const A = path.join(V, "ev", ".config", "opencode"); fs.mkdirSync(path.join(V, "calisma"), { recursive: true }); fs.mkdirSync(A, { recursive: true }); fs.chmodSync(V, 0o700); fs.chmodSync(A, 0o700);
const EK = { "@opencode-ai/plugin": "*" }; fs.mkdirSync(path.join(A, "node_modules"), { recursive: true });
fs.copyFileSync(path.join(K, "opencode.json"), path.join(A, "opencode.json"));
fs.writeFileSync(path.join(A, "package.json"), JSON.stringify({ dependencies: EK })); fs.writeFileSync(path.join(A, "package-lock.json"), JSON.stringify({ lockfileVersion: 3, packages: { "": { dependencies: EK } } }));

// Aynı bilgisayarda başka birinin ekranı açık olabilir, boş kapı bulunur.
const dolu = (p) => new Promise((t) => { const s = net.connect(p, "127.0.0.1", () => { s.destroy(); t(true); }); s.on("error", () => t(false)); });
let KAPI = 8200; while ((await dolu(KAPI)) || (await dolu(KAPI + 1))) if ((KAPI += 10) >= 8400) { sil(ACIK); bildir("Boş kapı bulunamadı."); process.exit(1); }
const ARAC = KAPI + 1, W = path.resolve(process.argv[2] || path.join(V, "calisma")); fs.mkdirSync(W, { recursive: true }); process.chdir(W);
const EKRAN = sir(), MODEL = sir(), PAROLA = sir(); sil(SIR); fs.writeFileSync(SIR, EKRAN, { mode: 0o600, flag: "wx" }); fs.writeFileSync(ACIK, `${process.pid} ${KAPI}`, { mode: 0o600 });

const GUNLUK = path.join(V, "arac.log"); sil(GUNLUK); const g = fs.openSync(GUNLUK, "wx", 0o600), H = path.join(V, "ev"), ort = { ...process.env };
for (const a of ["BUN_BE_BUN", "XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_CACHE_HOME", "XDG_STATE_HOME"]) delete ort[a];
const arac = spawn(path.join(K, WIN ? "opencode.exe" : "opencode"), ["serve", "--hostname", "127.0.0.1", "--port", String(ARAC)], { cwd: W, stdio: ["ignore", g, g], windowsHide: true, env: { ...ort, HOME: H, ...(WIN ? { USERPROFILE: H } : {}), BROWSER: "true", OPENCODE_SERVER_PASSWORD: PAROLA, MODEL_SIR: MODEL, BILGE_KAPI: String(KAPI), OPENCODE_DISABLE_AUTOUPDATE: "1", OPENCODE_DISABLE_MODELS_FETCH: "1", OPENCODE_DISABLE_LSP_DOWNLOAD: "1", OPENCODE_DISABLE_CLAUDE_CODE: "1", OPENCODE_DISABLE_PROJECT_CONFIG: "1" } });
fs.writeFileSync(ACIK, `${process.pid} ${KAPI} ${arac.pid}`);
let kapaniyor = false, aracOldu = false;
async function kapat(kod, mesaj) {
  if (kapaniyor) return; kapaniyor = true; if (mesaj) bildir(mesaj);
  if (+oku(ACIK).split(" ")[0] === process.pid) sil(ACIK, SIR, SAYFA);
  // Araç kullanıldıktan sonra kapatma isteğini dinlemeyebiliyor; 2 saniye beklenir, sonra zorla kapatılır.
  if (!aracOldu) { if (WIN) spawnSync("taskkill", ["/PID", String(arac.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true }); else arac.kill("SIGTERM"); for (let i = 0; i < 10 && !aracOldu; i++) await bekle(200); if (!aracOldu) arac.kill("SIGKILL"); }
  process.exit(kod);
}
arac.on("error", () => { aracOldu = true; kapat(1, "Ekran açılamadı. Paketi yeniden kur."); }); arac.on("exit", () => { aracOldu = true; kapat(1, "Ekran kapandı. Menüden yeniden aç."); });
for (const s of ["SIGTERM", "SIGINT", "SIGHUP"]) process.on(s, () => kapat(0)); process.on("ekrani-kapat", () => kapat(0));
process.on("uncaughtException", (e) => { console.error(e); kapat(1, "Ekran beklenmedik şekilde kapandı. Menüden yeniden aç."); });

Object.assign(process.env, { KAPI: String(KAPI), ARAC: String(ARAC), VERI: V, EKRAN_SIR: EKRAN, MODEL_SIR: MODEL, OPENCODE_SERVER_PASSWORD: PAROLA });
const kapi = await import("./kapi.mjs"); try { await kapi.hazir; } catch (e) { console.error(String(e)); await kapat(1, "Ekran açılamadı. Yeniden dene."); }
// Kapıyı bizim aracımızın açtığından emin ol: kapıya değil, kendi günlüğüne bakılır.
const hazir = () => oku(GUNLUK).includes("http://127.0.0.1:" + ARAC); for (let i = 0; i < 120 && !hazir(); i++) await bekle(500);
if (!hazir()) await kapat(1, "Ekran açılamadı. Yeniden dene."); else if (!kapaniyor) goster(KAPI, EKRAN);
// Hiçbir sekme açık değilken bir süre geçerse belleği boşaltmak için kapanır.
setInterval(() => { if (kapi.bosta() > BOSTA) kapat(0); }, 30e3);
