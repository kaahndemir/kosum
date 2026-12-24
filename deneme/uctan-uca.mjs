// Koşum'u baştan sona, ekrandaki düğmelere basarak dener. Gerçek Electron ve gerçek OpenCode; 42 ve model sahtedir.
// Linux, Mac ve Windows'ta aynı çalışır. Sayfaya Chromium'un hata ayıklama kapısından ulaşılır.
// Geliştirici bilgisayarında pencere ekrana gelmez; sınav makinesinde (CI=true) gerçekten açılır.
//   ELEKTRON=<ikili> KOSUM_OPENCODE=<ikili> node deneme/uctan-uca.mjs   depodaki uygulama
//   KURULU=1 node deneme/uctan-uca.mjs                                   kurulmuş Koşum (CI ya da geçici HOME)
// Ortam: GORUNTU=<klasör> her adımın açık ve koyu görüntüsü, DENEME=<klasör> geçici dosyaların yeri.
import { spawn, spawnSync } from "node:child_process"; import crypto from "node:crypto"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";

const Y = path.resolve(import.meta.dirname, ".."), WIN = process.platform === "win32", MAC = process.platform === "darwin";
const KURULU = process.env.KURULU === "1", EV = os.homedir(), K = path.join(EV, ".kosum", "program");
if (KURULU && process.env.CI !== "true" && EV === os.userInfo().homedir) { console.error("Kurulu kopya gerçek ev klasöründe denenmez. CI=true ya da HOME=<geçici klasör> ver."); process.exit(1); }
if (!KURULU && ![process.env.ELEKTRON, process.env.KOSUM_OPENCODE].every((a) => a && fs.existsSync(a))) { console.error("ELEKTRON ve KOSUM_OPENCODE ikililerini ver."); process.exit(1); }

if (process.env.DENEME) fs.mkdirSync(process.env.DENEME, { recursive: true });
const T = fs.realpathSync(fs.mkdtempSync(path.join(process.env.DENEME || os.tmpdir(), "uctan-")));
const VERI = path.join(T, "veri"), SIR = path.join(T, "sir"), SAHTE_EV = path.join(T, "ev"), PROJE = path.join(T, "Proje Öğrenci");
for (const d of [SIR, SAHTE_EV, PROJE]) fs.mkdirSync(d);
for (const [a, b] of [["ft-uid", "u"], ["ft-secret", "gizli"], ["imza", crypto.randomBytes(32).toString("hex")], ["anahtar", "modelanahtari"]]) fs.writeFileSync(path.join(SIR, a), b);

const SUNUCU = "http://127.0.0.1:9280";
const ORTAM = { ...process.env, SUNUCU, KOSUM_VERI: VERI, ...(process.env.CI === "true" ? {} : { KOSUM_GIZLI: "1" }), KOSUM_GUNCELLEME: "yok", KOSUM_DENEME_KLASOR: PROJE, RESIM: "yok" };
delete ORTAM.ELECTRON_RUN_AS_NODE; delete ORTAM.NODE_OPTIONS;
// Kurulu kopya motorunu kendisi bulmalı. Depodaki uygulama ise boş bir ev klasöründe döner.
if (KURULU) delete ORTAM.KOSUM_OPENCODE; else Object.assign(ORTAM, { HOME: SAHTE_EV, USERPROFILE: SAHTE_EV });
const CALISMA = path.join(KURULU ? EV : SAHTE_EV, "kosum-calisma");
// Önceki bir denemeden kalan dosya "yazıldı" sayılmasın.
fs.rmSync(path.join(CALISMA, "merhaba.txt"), { force: true });

const arka = [];
const ac = (f, e) => { const p = spawn(process.execPath, [f], { env: { ...ORTAM, ...e }, stdio: "ignore" }); arka.push(p); return p; };
ac(path.join(Y, "deneme/sahte.mjs"), { SAHTE_42: "9242", SAHTE_MODEL: "9200" });
const kapiAc = () => ac(path.join(Y, "sunucu/giris-kapisi.mjs"), { ADRES: SUNUCU, KAPI: "9280", SIR, FT_KOK: "http://127.0.0.1:9242", SOHBET: "http://127.0.0.1:9200/v1", CEVIRI: "http://localhost:9200/v1" });
let kapi = kapiAc();

let gecti = 0, kotu = 0;
const bekle = (ms) => new Promise((t) => setTimeout(t, ms));
const olana = async (f, ms = 20e3) => { const son = Date.now() + ms; do { try { const x = await f(); if (x) return x; } catch {} await bekle(60); } while (Date.now() < son); return null; };
const oku = (a) => { try { return fs.readFileSync(a, "utf8"); } catch { return ""; } };
const yasiyor = (p) => { try { process.kill(p, 0); return true; } catch { return false; } };

// ---- Uygulamayı açma, sayfaya bağlanma, kapatma ----
function uygulamaKomutu() {
  const bayrak = ["--remote-debugging-port=0", ...(MAC ? ["--use-mock-keychain"] : [])];
  if (!KURULU) return [process.env.ELEKTRON, [path.join(Y, "uygulama"), ...bayrak]];
  if (WIN) return [path.join(K, "electron-" + oku(path.join(K, "electron-surum")).trim(), "electron.exe"), [path.join(K, "uygulama"), ...bayrak]];
  // Kullanıcının çalıştırdığı başlatıcının kendisi: koruma yoklaması da denenmiş olur.
  return [path.join(EV, ".local/bin/kosum"), bayrak];
}

let uyg = null, ws = null, no = 0, cikti = "", acilis = 0;
const bekleyen = new Map(), konsol = [];
const iste = (method, params) => new Promise((tamam, olmadi) => {
  const id = ++no, sure = setTimeout(() => { bekleyen.delete(id); olmadi(new Error("cevap yok: " + method)); }, 30e3);
  bekleyen.set(id, (j) => { clearTimeout(sure); bekleyen.delete(id); tamam(j); });
  ws.send(JSON.stringify({ id, method, params }));
});
const c = async (ifade) => {
  const j = await iste("Runtime.evaluate", { expression: ifade, awaitPromise: true, returnByValue: true });
  if (j.result?.exceptionDetails) throw new Error(j.result.exceptionDetails.exception?.description || "sayfada hata");
  return j.result?.result?.value;
};

async function uygulamaAc() {
  const KAPI = path.join(VERI, "pencere", "DevToolsActivePort"), HAZIR = path.join(T, `hazir-${++acilis}.json`);
  fs.rmSync(KAPI, { force: true });
  const [komut, arg] = uygulamaKomutu();
  cikti = "";
  uyg = spawn(komut, arg, { env: { ...ORTAM, KOSUM_DENEME: HAZIR }, stdio: ["ignore", "pipe", "pipe"] });
  uyg.stdout.on("data", (x) => (cikti += x)); uyg.stderr.on("data", (x) => (cikti += x));
  const liman = await olana(() => oku(KAPI).split("\n")[0], 40e3);
  const hedef = liman && await olana(async () => (await (await fetch(`http://127.0.0.1:${liman}/json/list`)).json()).find((h) => h.url.startsWith("kosum://ekran/")), 30e3);
  if (!hedef) throw new Error("pencere açılmadı\n" + cikti.slice(-1500) + oku(path.join(VERI, "kayit/ana.log")).slice(-800));
  ws = new WebSocket(hedef.webSocketDebuggerUrl);
  await new Promise((t, o) => { ws.addEventListener("open", t); ws.addEventListener("error", o); });
  ws.addEventListener("message", (e) => {
    const j = JSON.parse(e.data);
    if (j.id) bekleyen.get(j.id)?.(j);
    else if (j.method === "Runtime.exceptionThrown") konsol.push(j.params.exceptionDetails.exception?.description || j.params.exceptionDetails.text);
    else if (j.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(j.params.type)) konsol.push(j.params.args.map((a) => a.value || a.description).join(" "));
    else if (j.method === "Log.entryAdded" && ["error", "warning"].includes(j.params.entry.level)) konsol.push(j.params.entry.text);
  });
  await iste("Runtime.enable"); await iste("Log.enable"); await iste("Page.enable");
  await boyut(1280, 800);
  const hazir = await olana(() => JSON.parse(oku(HAZIR)), 30e3);
  // Köprü olayları sayılır; denemenin beklediği an buradan anlaşılır.
  await c("window.__o = []; window.kosum.olay((o) => window.__o.push(o)); 1");
  return { hazir, png: path.join(T, "ekran.png") };
}

// Kullanıcının kapatması: Linux ve Mac'te SIGTERM, Windows'ta pencerenin kapatılması.
async function uygulamaKapat() {
  const motor = motorPid();
  const bitti = uyg.exitCode !== null ? Promise.resolve(0) : new Promise((t) => uyg.once("exit", t));
  if (WIN) c("window.close()").catch(() => {}); else uyg.kill("SIGTERM");
  const sonuc = await Promise.race([bitti, bekle(15e3).then(() => "sure")]);
  ws.close(); bekleyen.clear();
  if (sonuc === "sure") uyg.kill("SIGKILL");
  uyg = null;
  return { duzgun: sonuc !== "sure", motor, motorKaldi: motor ? !(await olana(() => !yasiyor(motor), 8000)) : null };
}
// Uygulamanın açtığı OpenCode süreci.
function motorPid() {
  if (WIN) {
    const r = spawnSync("powershell", ["-NoProfile", "-Command", `(Get-CimInstance Win32_Process -Filter "ParentProcessId=${uyg.pid} AND Name LIKE 'opencode%'").ProcessId`], { encoding: "utf8", timeout: 30e3 });
    return +r.stdout.trim().split(/\s+/)[0] || null;
  }
  const s = spawnSync("ps", ["-axww", "-o", "pid=,ppid=,command="], { encoding: "utf8" }).stdout.split("\n").map((x) => x.trim().split(/\s+/));
  return +s.find((x) => +x[1] === uyg.pid && x.slice(2).join(" ").includes("serve"))?.[0] || null;
}

// ---- Ekranda yapılan işler ----
const boyut = (width, height) => iste("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
const J = JSON.stringify;
const gorunur = (secici) => c(`[...document.querySelectorAll(${J(secici)})].some((e) => e.getClientRects().length > 0)`);
const metin = (secici) => c(`[...document.querySelectorAll(${J(secici)})].filter((e) => e.getClientRects().length).map((e) => e.textContent).join(" | ")`);
const sayi = (secici) => c(`document.querySelectorAll(${J(secici)}).length`);
const sonCevap = () => c("[...document.querySelectorAll('.cevap')].at(-1)?.textContent || ''");
// Görünen ve etkin düğme: yazısının başı ya da aria-label'ı ile bulunur.
const tik = (ad, ms) => olana(() => c(`(() => { const b = [...document.querySelectorAll("button")].find((b) => b.getClientRects().length && !b.disabled && (b.getAttribute("aria-label") === ${J(ad)} || b.textContent.trim().startsWith(${J(ad)}))); b?.click(); return !!b; })()`), ms);
const tikla = (secici, ms) => olana(() => c(`(() => { const e = document.querySelector(${J(secici)}); if (!e || e.disabled) return false; e.click(); return true; })()`), ms);
async function yaz(secici, deger) {
  await olana(() => c(`(() => { const e = document.querySelector(${J(secici)}); return !!e && !e.disabled && e.getClientRects().length > 0; })()`));
  await c(`(() => { const e = document.querySelector(${J(secici)}); e.focus(); e.select?.(); })()`);
  await iste("Input.insertText", { text: deger });
}
const tus = (secici, key) => c(`document.querySelector(${J(secici)}).dispatchEvent(new KeyboardEvent("keydown", { key: ${J(key)}, bubbles: true, cancelable: true })); 1`);
// Mesajı yazıp Gönder'e basar; dönen sayı, turun bitişini beklerken başlangıç noktasıdır.
async function gonder(m) {
  await yaz("#mesaj", m);
  const bas = await c("window.__o.length");
  if (!(await tikla(".gonder:not([hidden]):not([disabled])"))) throw new Error("gönderilemedi: " + m);
  return bas;
}
const turBitti = (bas, ms = 30e3) => olana(async () => (await c(`window.__o.slice(${bas}).some((o) => o.tur === "sohbet" && o.sohbet.durum === "bos")`)) && !(await gorunur(".yazma .btn")), ms);
const olayVar = (bas, tur) => c(`window.__o.slice(${bas}).some((o) => o.tur === ${J(tur)})`);

async function bak(ad, f, ms) {
  const x = await olana(f, ms);
  if (x) { gecti++; console.log("GEÇTİ  " + ad); return true; }
  kotu++;
  let ek = "";
  try { ek = (await c("document.body.innerText")).replace(/\s+/g, " ").slice(-500); } catch {}
  console.log("KALDI  " + ad + (ek ? "\n       ekranda: " + ek : ""));
  return false;
}

// Her görüntü iki temada alınır. Tema yalnız resim için çevrilir, ayara dokunulmaz.
async function goruntu(ad) {
  if (!process.env.GORUNTU) return;
  fs.mkdirSync(process.env.GORUNTU, { recursive: true });
  const onceki = await c("document.documentElement.dataset.tema");
  for (const tema of ["acik", "koyu"]) {
    await c(`new Promise((t) => { document.documentElement.dataset.tema = ${J(tema)}; setTimeout(t, 200); })`);
    // Araya giren bir çizim temayı geri almış olabilir.
    await c(`new Promise((t) => { document.documentElement.dataset.tema = ${J(tema)}; setTimeout(t, 150); })`);
    const g = await iste("Page.captureScreenshot");
    fs.writeFileSync(path.join(process.env.GORUNTU, `${ad}-${tema}.png`), Buffer.from(g.result.data, "base64"));
  }
  await c(`document.documentElement.dataset.tema = ${J(onceki)}; 1`);
}

async function calis() {
  if (!(await olana(async () => (await fetch(SUNUCU + "/saglik")).ok, 10e3))) throw new Error("sahte sunucu açılmadı");
  const ilk = await uygulamaAc();
  await bak("pencere açıldı, arayüz çizildi", () => ilk.hazir?.hazir === true);
  await bak("ekran görüntüsü yazıldı", () => fs.statSync(ilk.png).size > 5000, 8000);

  // ---- İlk açılış ----
  await bak("karşılama ekranı ve atıf", async () => (await metin(".basla h1")).includes("hoş geldin") && (await metin(".basla")).includes("Bilge ile geliştirilmiştir"));
  await goruntu("01-karsilama");
  await tik("Başla");
  await bak("giriş adımı", async () => (await metin(".basla h1")).includes("42 hesabınla giriş yap"));
  await goruntu("02-giris");
  await tik("42 ile giriş yap");
  await bak("42 girişi uygulamanın penceresinde tamamlandı", async () => (await metin(".basla h1")).includes("Hazırsın") && (await metin(".basla")).includes("deneme42"), 40e3);
  await goruntu("03-hazir");
  await tik("Sohbete başla");
  await bak("sohbet ekranı açıldı, motor hazır", async () => (await gorunur("#mesaj")) && (await c("window.kosum.durum()")).motor === "hazir", 40e3);
  await goruntu("04-bos-sohbet");

  // ---- Soru, akan cevap, dosya ----
  let bas = await gonder("Merhaba");
  await turBitti(bas);
  await bak("ilk soru cevaplandı", async () => (await sonCevap()).includes("Merhaba, sınır"));
  await bak("sohbet kenarda seçili, başlık geldi", async () => (await metin(".sohbet-satiri.secili")).includes("Merhaba"));

  bas = await gonder("[yavas] anlat");
  const boy = () => c("([...document.querySelectorAll('.cevap')].at(-1)?.querySelector('.md')?.textContent || '').length");
  await bak("cevap parça parça akıyor", async () => { const a = await boy(); await bekle(500); return a > 0 && (await boy()) > a; });
  await goruntu("05-akiyor");
  await tik("Durdur");
  await turBitti(bas);
  await bak("durdurulan cevap öyle görünür", async () => (await sonCevap()).includes("Cevap durduruldu"));

  bas = await gonder("[yaz]");
  await turBitti(bas);
  await bak("dosya sorulmadan yazıldı", async () => fs.existsSync(path.join(CALISMA, "merhaba.txt")) && (await sonCevap()).includes("Dosya yazdı") && !(await olayVar(bas, "izin")));

  // ---- Komut izni ve üç cevabı ----
  bas = await gonder("[bash]");
  await bak("komut için izin sorulur, odak izin veren düğmede değil", async () => (await metin(".izin")).includes("echo merhaba-bash") && !(await metin(".izin")).includes("kosum:") && (await c("document.activeElement.matches('.izin, .izin .btn.ghost')")));
  await goruntu("06-izin");
  await tik("Bir kez izin ver");
  await turBitti(bas);
  await bak("bir kez izin: komut çalıştı", async () => (await metin(".cevap:last-child .adimlar pre")).includes("merhaba-bash") && !(await gorunur(".izin")));
  await goruntu("07-komut-ciktisi");

  bas = await gonder("[bash]");
  await bak("sonraki seferde yine sorulur", () => gorunur(".izin"));
  await tik("Bu sohbette bu komuta hep izin ver");
  await turBitti(bas);
  bas = await gonder("[bash]");
  await turBitti(bas);
  await bak("sohbette izin: aynı komut bir daha sorulmaz", async () => !(await olayVar(bas, "izin")) && (await sonCevap()).includes("başarılı"));

  bas = await gonder("[bash2]");
  await bak("başka komut yine sorulur", async () => (await metin(".izin")).includes("echo baska-komut"));
  await tik("Reddet");
  await turBitti(bas);
  await bak("reddet: komut çalışmadı", async () => (await sonCevap()).includes("reddedildi"));

  // ---- Sunucu kapalıyken hata ve yeniden deneme ----
  kapi.kill();
  await olana(async () => { try { await fetch(SUNUCU + "/saglik"); return false; } catch { return true; } }, 5000);
  await gonder("sunucu kapalı mı");
  await bak("sunucu kapalıyken anlaşılır hata", async () => (await metin(".uyari")).includes("model sunucusu kapalı") && (await metin(".uyari button")).includes("Yeniden dene"), 60e3);
  await goruntu("08-sunucu-kapali");
  kapi = kapiAc();
  await olana(async () => (await fetch(SUNUCU + "/saglik")).ok, 10e3);
  await tik("Yeniden dene");
  await bak("sunucu açılınca yeniden dene cevap getirir", async () => (await sonCevap()).includes("Merhaba, sınır") && !(await gorunur(".uyari")) && !(await gorunur(".yazma .btn")), 40e3);

  // ---- Yeniden adlandırma ve silme ----
  await tik("Yeni sohbet");
  bas = await gonder("silinecek sohbet");
  await turBitti(bas);
  await bak("iki sohbet listede", async () => (await sayi(".sohbet-satiri")) === 2);
  await tikla(".sohbet-satiri.secili .ib");
  await tik("Sil");
  await bak("silmeden önce sorulur", async () => (await metin(".onay")).includes("Geri alınamaz"));
  await goruntu("09-silme");
  await tikla(".onay .del");
  await bak("sohbet silindi", async () => (await sayi(".sohbet-satiri")) === 1 && (await c("window.kosum.sohbet.liste()")).length === 1);

  await tikla(".sohbet-satiri .ib");
  await tik("Yeniden adlandır");
  await yaz(".sohbet-satiri input", "Ders notları ğüş");
  await tus(".sohbet-satiri input", "Enter");
  await bak("sohbetin adı değişti", async () => (await metin(".sohbet-satiri .ad")) === "Ders notları ğüş" && (await c("window.kosum.sohbet.liste()"))[0].baslik === "Ders notları ğüş");
  await tikla(".sohbet-satiri .ad");
  await bak("sohbet yeniden açıldı", async () => (await sayi(".sen")) >= 8 && (await metin(".alt h1")) === "Ders notları ğüş");
  await bak("cevapsız kalan tur boş görünmez", () => c("[...document.querySelectorAll('.cevap')].every((e) => e.hidden || e.textContent.trim() !== 'Bilge')"));
  await goruntu("10-sohbet");

  // ---- Çeviri, iki yön ----
  await tikla("#sekme-ceviri");
  await yaz("#kaynak", "[yon] Merhaba dünya");
  await tikla(".kutu .btn.pri:not([hidden]):not([disabled])");
  await bak("Türkçeden İngilizceye çeviri", async () => (await metin("output")) === "Yön: English" && (await metin(".dil")) === "Türkçe | İngilizce");
  await goruntu("11-ceviri");
  await tik("Çeviri yönünü değiştir");
  await yaz("#kaynak", "[yon] Hello world");
  await tikla(".kutu .btn.pri:not([hidden]):not([disabled])");
  await bak("İngilizceden Türkçeye çeviri", async () => (await metin("output")) === "Yön: Turkish" && (await metin(".dil")) === "İngilizce | Türkçe");

  // ---- Ayarlar: tema ve klasör ----
  await tik("Ayarlar");
  await bak("ayarlar açıldı", async () => (await metin(".ayarlar")).includes("Hakkında"));
  await goruntu("12-ayarlar");
  await tikla('[data-odak="tema:koyu"]');
  await bak("koyu tema seçildi ve kaydedildi", async () => (await c("document.documentElement.dataset.tema")) === "koyu" && JSON.parse(oku(path.join(VERI, "ayar.json"))).tema === "koyu");
  await tik("Çalışma klasörünü değiştir");
  await bak("çalışma klasörü değişti", async () => (await metin(".ayarlar")).includes("Proje Öğrenci"));
  await tik("Ayarları kapat");
  await tikla("#sekme-sohbet");
  await tik("Yeni sohbet");
  await bak("yeni sohbet seçilen klasörde", async () => (await metin(".alt .cip")).includes("Proje Öğrenci"));
  bas = await gonder("[yaz]");
  await turBitti(bas);
  await bak("dosya seçilen klasöre yazıldı", () => fs.existsSync(path.join(PROJE, "merhaba.txt")));
  await goruntu("13-proje-sohbeti");
  if (process.env.GORUNTU) {
    await boyut(720, 520);
    await goruntu("14-kucuk-pencere");
    await boyut(1280, 800);
  }

  // ---- Kapatıp açma ----
  let k = await uygulamaKapat();
  await bak("kapatınca uygulama ve motor çıkar", () => k.duzgun && k.motor && !k.motorKaldi);
  await uygulamaAc();
  await bak("yeniden açılınca giriş ve tema duruyor", async () => !(await gorunur(".basla")) && (await c("document.documentElement.dataset.tema")) === "koyu" && (await metin(".profil")).includes("deneme42"));
  await bak("sohbetler duruyor", async () => (await sayi(".sohbet-satiri")) === 2 && (await metin(".liste")).includes("Ders notları ğüş"), 40e3);
  await c("[...document.querySelectorAll('.sohbet-satiri .ad')].find((b) => b.textContent === 'Ders notları ğüş').click()");
  await bak("eski mesajlar geri geliyor", async () => (await sayi(".sen")) >= 8 && (await metin(".cevap")).includes("merhaba-bash"), 30e3);
  await goruntu("15-yeniden-acildi");

  // ---- Çıkış ----
  await tik("Çıkış yap");
  await goruntu("16-cikis-menusu");
  await c("[...document.querySelectorAll('.pop [role=menuitem]')].find((b) => b.textContent === 'Çıkış yap').click()");
  await bak("çıkışta giriş ekranı gelir, giriş bilgisi silinir", async () => (await metin(".basla h1")).includes("42 hesabınla giriş yap") && !fs.existsSync(path.join(VERI, "jeton")));
  k = await uygulamaKapat();
  await bak("son kapanışta süreç kalmaz", () => k.duzgun && !k.motorKaldi);
  await bak("ekranda hata ya da uyarı kaydı yok", () => !konsol.length);
  if (konsol.length) console.log(konsol.join("\n"));
}

const basla = Date.now();
const bekci = setTimeout(() => { console.log("KALDI  deneme 5 dakikada bitmedi"); uyg?.kill("SIGKILL"); arka.forEach((p) => p.kill()); process.exit(1); }, 300e3);
try { await calis(); } catch (e) { console.log("KALDI  " + e.message); kotu++; }
finally {
  if (uyg) await uygulamaKapat().catch(() => uyg?.kill("SIGKILL"));
  clearTimeout(bekci);
  arka.forEach((p) => p.kill());
}
console.log(`${gecti} geçti, ${kotu} kaldı, ${Math.round((Date.now() - basla) / 1000)} sn`);
if (!kotu) fs.rmSync(T, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); else console.log("Dosyalar: " + T);
process.exit(kotu ? 1 : 0);
