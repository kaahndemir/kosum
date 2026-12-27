// Kurulmuş Koşum'u gerçek kullanımdaki gibi dener. Linux, Mac ve Windows'ta aynı çalışır. 42 girişi ve model sahtedir.
//   node deneme/kurulum.mjs          kurulu düzen, menüden açılan pencere, terminal komutları
//   node deneme/kurulum.mjs ustune   üstüne kurma, bozuk paket, kaldırma, başka diske kurma, kosum guncelle ve kaldir
//   node deneme/kurulum.mjs yukselt  açık duran v0.2 üstüne kurma (v0.2 önceden kurulmuş olmalı)
//   node deneme/kurulum.mjs betik    kurulum yapmadan: PowerShell adları, sürüm kıyası, süreç süzgeci
// Geçici bir makinede (CI=true) ya da HOME geçici bir klasöre çevrilmişken çalışır.
// Ortam: GORUNTU=<klasör> ekran görüntüsü, BEKLENEN_KORUMASIZ=0|1, PAKET=<cikti klasörü>
import { spawn, spawnSync } from "node:child_process"; import crypto from "node:crypto"; import fs from "node:fs"; import http from "node:http"; import os from "node:os"; import path from "node:path";

const Y = path.resolve(import.meta.dirname, ".."), WIN = process.platform === "win32", MAC = process.platform === "darwin";
const EV = os.homedir(), V = path.join(EV, ".kosum"), K = path.join(V, "program"), AD = "Koşum", CI = process.env.CI === "true";
if (!CI && EV === os.userInfo().homedir) { console.error("Gerçek ev klasöründe çalışmaz. CI=true ya da HOME=<geçici klasör> ver."); process.exit(1); }
const CIKTI = path.resolve(process.env.PAKET || path.join(Y, "cikti")), UYG = path.join(EV, "Applications", AD + ".app");
const KOMUT = WIN ? path.join(process.env.LOCALAPPDATA, "Microsoft", "WindowsApps", "kosum.cmd") : path.join(EV, ".local/bin/kosum");
const KISAYOL = WIN ? path.join(process.env.APPDATA, "Microsoft/Windows/Start Menu/Programs", AD + ".lnk") : MAC ? UYG : path.join(EV, ".local/share/applications/org.derlem.kosum.desktop");
const MOTOR = path.join(K, WIN ? "opencode.exe" : "opencode");
const ELEKTRON_SURUM = "45.8.2";
const ELEKTRON = WIN ? path.join(K, "electron-" + ELEKTRON_SURUM, "electron.exe") : MAC ? path.join(UYG, "Contents/MacOS/Kosum") : path.join(K, "electron", "electron");

const T = fs.mkdtempSync(path.join(os.tmpdir(), "kosum-")), arka = []; let kotu = 0;
const bak = (ad, x, ek = "") => { console.log((x ? "GEÇTİ  " : "KALDI  ") + ad + (!x && ek ? "\n       " + String(ek).trim().slice(-600) : "")); if (!x) kotu++; return !!x; };
const bekle = (ms) => new Promise((t) => setTimeout(t, ms));
const oku = (a) => { try { return fs.readFileSync(a, "utf8"); } catch { return ""; } };
const var_ = (a) => fs.existsSync(a);
const olana = async (f, sn) => { for (let i = 0; i < sn * 4; i++) { try { const x = await f(); if (x) return x; } catch {} await bekle(250); } return null; };

const ADRES = "http://127.0.0.1:9080";
// Geliştirici bilgisayarında pencere ekrana gelmesin. Sınav makinesinde gerçekten açılır.
const ORT = { SUNUCU: ADRES, KOSUM_GUNCELLEME: "yok", TARAYICI: "yok", ...(CI ? {} : { KOSUM_GIZLI: "1" }) };
const calistir = (k, a, o = {}) => spawnSync(k, a, { encoding: "utf8", timeout: 240e3, ...o, env: { ...process.env, ...ORT, ...o.env } });
// Windows'ta .cmd dosyası cmd üzerinden çalışır; kullanıcı adında boşluk olabilir.
const komut = (...a) => WIN
  ? calistir("cmd", ["/d", "/s", "/c", `""${KOMUT}" ${a.map((x) => `"${x}"`).join(" ")}"`], { windowsVerbatimArguments: true, timeout: 60e3 })
  : calistir(KOMUT, a, { timeout: 60e3, input: "" });
const kur = (ortam = {}, ...arg) => {
  const env = { KOSUM_ACMA: "yok", KOSUM_PAKET: path.join(CIKTI, "kosum.tar.gz"), ...ortam };
  // Öğrenci PowerShell 7 kullanıyorsa açılan 5.1 onun modül yolunu devralır; kurulum buna dayanmalı.
  if (WIN) env.PSModulePath = path.join(process.env.ProgramFiles, "PowerShell", "7", "Modules") + ";" + (process.env.PSModulePath || "");
  if (WIN) return calistir("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", "$ErrorActionPreference='Stop'; Get-Content -Raw -LiteralPath $env:BETIK | iex"], { env: { ...env, BETIK: path.join(CIKTI, "kur.ps1"), ...(arg[0] === "kaldir" ? { KOSUM: "kaldir" } : {}) } });
  return calistir("bash", [path.join(CIKTI, "kur.sh"), ...arg], { env });
};

// Bu denemenin ev klasöründen açılmış süreçler. Başkasınınkine dokunulmaz.
function surecler() {
  if (WIN) {
    const r = calistir("powershell", ["-NoProfile", "-Command", "[Console]::OutputEncoding=[Text.Encoding]::UTF8; @(Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($env:KOK, [StringComparison]::OrdinalIgnoreCase) } | Select-Object ProcessId, CommandLine) | ConvertTo-Json -Compress"], { env: { KOK: V + "\\" } });
    return [r.stdout?.trim() ? JSON.parse(r.stdout) : []].flat().map((p) => ({ pid: p.ProcessId, satir: p.CommandLine || "" }));
  }
  // Ev klasörünün tamamı süzülmez: sınav makinesinin koşucusu da ev klasöründe çalışır, onu öldürünce iş asılı kalır.
  // "Koşum.app" yerine "Ko": Mac'te ps, ş harfini kaçışlı yazabiliyor.
  const kokler = [EV, fs.realpathSync(EV)].flatMap((k) => [k + "/.kosum/", k + "/Applications/Ko", k + "/.local/bin/kosum"]).concat([T, fs.realpathSync(T)].map((k) => k + "/disk/"));
  return calistir("ps", ["-axww", "-o", "pid=,command="]).stdout.split("\n").map((s) => /^\s*(\d+)\s+(.*)$/.exec(s)).filter((m) => m && kokler.some((k) => m[2].includes(k))).map((m) => ({ pid: +m[1], satir: m[2] })).filter((p) => p.pid !== process.pid);
}
const pencereler = () => surecler().filter((p) => /[\\/](electron|electron\.exe|Kosum)("|\s|$)/.test(p.satir) && !p.satir.includes("--type=") && !p.satir.includes("komut.mjs") && !p.satir.includes("--kosum-yokla"));
// Windows'ta zorlamadan kapatmak pencereye "kapan" demektir. /T olursa penceresiz alt süreçler yüzünden
// taskkill ana sürece hiç dokunmuyor.
const kapat = (p, zorla) => { if (WIN) calistir("taskkill", ["/PID", String(p), ...(zorla ? ["/T", "/F"] : [])]); else try { process.kill(p, zorla ? "SIGKILL" : "SIGTERM"); } catch {} };

// Kullanıcının tıkladığı kısayolun kendisi açılır.
function menudenAc(ortam) {
  const env = { ...process.env, ...ORT, ...ortam }, log = fs.openSync(path.join(T, "ekran.log"), "a");
  const baslat = (k, a) => arka.push(spawn(k, a, { env, stdio: ["ignore", log, log], detached: !WIN }));
  if (WIN) spawnSync("powershell", ["-NoProfile", "-Command", "Start-Process -FilePath $env:KISAYOL"], { env: { ...env, KISAYOL }, stdio: "inherit", timeout: 60e3 });
  else if (MAC && CI) spawnSync("open", [...Object.entries({ ...ORT, ...ortam }).flatMap(([a, b]) => ["--env", a + "=" + b]), UYG], { stdio: "inherit", timeout: 60e3 });
  else if (MAC) baslat(ELEKTRON, []);
  else baslat(/^Exec="(.+)"$/m.exec(oku(KISAYOL))[1], []);
}

function sunuculariAc() {
  for (const [a, b] of [["ft-uid", "u"], ["ft-secret", "gizli"], ["imza", crypto.randomBytes(32).toString("hex")], ["anahtar", "modelanahtari"]]) fs.writeFileSync(path.join(T, a), b);
  const ac = (f, e = {}) => arka.push(spawn(process.execPath, [f], { env: { ...process.env, ...e }, stdio: ["ignore", "ignore", "inherit"] }));
  ac(path.join(Y, "deneme/sahte.mjs"));
  ac(path.join(Y, "sunucu/giris-kapisi.mjs"), { ADRES, KAPI: "9080", SIR: T, FT_KOK: "http://127.0.0.1:9042", SOHBET: "http://127.0.0.1:9000/v1", CEVIRI: "http://localhost:9000/v1" });
  return olana(async () => (await fetch(ADRES + "/saglik", { signal: AbortSignal.timeout(2e3) })).ok, 10);
}
// Sahte 42 ile giriş kapısından gerçek bir jeton alır.
async function jetonAl() {
  const h = (u, o = {}) => fetch(u, { redirect: "manual", signal: AbortSignal.timeout(10e3), ...o });
  const dogrula = crypto.randomBytes(32).toString("base64url"), ozet = crypto.createHash("sha256").update(dogrula).digest("base64url");
  const a = await h(`${ADRES}/giris?kapi=5555&ozet=${ozet}&durum=${"d".repeat(20)}`), cerez = a.headers.get("set-cookie").split(";")[0];
  const b = await h(a.headers.get("location")), c = await h(b.headers.get("location"), { headers: { cookie: cerez } });
  const kod = new URL(c.headers.get("location")).searchParams.get("kod");
  return (await h(ADRES + "/jeton", { method: "POST", body: JSON.stringify({ kod, dogrula }) })).json();
}

const surum = () => oku(path.join(K, "surum")).trim();
const islevler = () => [...oku(path.join(Y, "paket/kur.ps1")).matchAll(/^\s*function\s+([\w-]+)/gm)].map((m) => m[1]);
const kuruluMu = () => var_(MOTOR) && var_(ELEKTRON) && var_(path.join(K, "uygulama/ana/ana.mjs")) && var_(KISAYOL) && var_(KOMUT) && /^v\d+\.\d+\.\d+/.test(surum());
const eskiDosyalar = () => ["baslat.mjs", "kapi.mjs", "ac.ps1", "opencode.json", "bilgi.md"].filter((f) => var_(path.join(K, f)));

async function tam() {
  bak("program, komut ve kısayol kuruldu (" + surum() + ")", kuruluMu());
  if (WIN) {
    bak("kosum.cmd kurulu Electron klasörünü gösteriyor", oku(KOMUT).includes("electron-" + ELEKTRON_SURUM + "\\electron.exe") && oku(path.join(K, "electron-surum")).trim() === ELEKTRON_SURUM, oku(KOMUT));
    // Gerçek takma ad listesiyle: kur.ps1'de takma adın altında kalan işlev olmasın.
    // "ac" bilerek listede: denetimin takma adı gerçekten yakaladığı da görülür.
    const r = calistir("powershell", ["-NoProfile", "-Command", "Get-Alias -Name ($env:ADLAR -split ',') -ErrorAction SilentlyContinue | ForEach-Object { $_.Name }; 'BITTI'"], { env: { ADLAR: ["ac", ...islevler()].join() } });
    bak("kur.ps1 işlev adları takma adlarla çakışmıyor", r.stdout.trim().split(/\s+/).join() === "ac,BITTI", `${r.status} ${r.stdout}${r.stderr}`);
  }
  bak("motor sürümü kayıtlı", oku(path.join(K, "opencode-surum")).trim() === "1.19.6");
  if (MAC) {
    bak("uygulama imzası geçerli", calistir("codesign", ["--verify", "--deep", "--strict", UYG]).status === 0);
    bak("paketin içinde uygulama var", var_(path.join(UYG, "Contents/Resources/app/ana/ana.mjs")) && !var_(path.join(UYG, "Contents/Resources/default_app.asar")));
  }
  if (!WIN) bak("veri klasörü yalnız kullanıcıya açık", (fs.statSync(V).mode & 0o77) === 0);
  await sunuculariAc();

  const s = komut("surum"); bak("kosum surum", s.status === 0 && s.stdout.includes(surum().slice(1)), s.stdout + s.stderr);
  const y = komut("yardim"); bak("kosum yardim", y.status === 0 && /sor/.test(y.stdout), y.stdout + y.stderr);
  const g = komut("sor", "selam"); bak("girişsiz kosum sor giriş ister", g.status === 2 && /giriş yap/.test(g.stdout + g.stderr), `${g.status} ${g.stdout}${g.stderr}`);

  const HAZIR = path.join(T, "hazir.json"); menudenAc({ KOSUM_DENEME: HAZIR });
  const h = await olana(() => JSON.parse(oku(HAZIR)), 60);
  if (bak("menüden açılan pencere arayüzü yükledi", h?.hazir === true, oku(path.join(T, "ekran.log")) + oku(path.join(V, "kayit/ana.log")))) {
    bak("uygulama sürümü kurulanla aynı", String(h.surum).replace(/^v/, "") === surum().slice(1), JSON.stringify(h));
    if (process.env.BEKLENEN_KORUMASIZ) bak("koruma (sandbox) durumu beklenen gibi: " + JSON.stringify(h.korumasiz), h.korumasiz === (process.env.BEKLENEN_KORUMASIZ === "1"));
    const PNG = path.join(T, "ekran.png"), png = await olana(() => fs.statSync(PNG).size > 5000, 10);
    bak("ekran görüntüsü alındı", png, `boyut ${fs.statSync(PNG, { throwIfNoEntry: false })?.size}\n` + oku(path.join(V, "kayit/ana.log")) + oku(path.join(T, "ekran.log")));
    if (png && process.env.GORUNTU) { fs.mkdirSync(process.env.GORUNTU, { recursive: true }); fs.copyFileSync(PNG, path.join(process.env.GORUNTU, process.platform + "-acilis.png")); }
    const once = pencereler().map((p) => p.pid);
    menudenAc({}); await bekle(5000);
    const sonra = pencereler().map((p) => p.pid);
    bak("ikinci açılışta tek pencere kalıyor", once.length === 1 && sonra.length === 1 && sonra[0] === once[0], `${once} -> ${sonra}`);
  }
  pencereler().forEach((p) => kapat(p.pid));
  bak("kapatınca arkada süreç kalmıyor", await olana(() => !surecler().length, 15), surecler().map((p) => p.satir).join("\n"));

  const j = await jetonAl(); fs.writeFileSync(path.join(V, "jeton"), JSON.stringify(j), { mode: 0o600 });
  const c = komut("sor", "selam"); bak("kosum sor cevap veriyor", c.status === 0 && c.stdout.includes("Merhaba"), `${c.status} ${c.stdout}${c.stderr}`);
  const e = komut("cevir", "--en", "selam"); bak("kosum cevir cevap veriyor", e.status === 0 && e.stdout.includes("Merhaba"), `${e.status} ${e.stdout}${e.stderr}`);
  bak("komutlardan sonra süreç kalmıyor", await olana(() => !surecler().length, 10), surecler().map((p) => p.satir).join("\n"));
}

// Yayın sayfasının yerine geçen yerel sunucu: "kosum guncelle" ve "kosum kaldir" betiği buradan indirir.
// Ayrı süreçte çalışır, çünkü komutlar beklenirken bu süreç cevap veremez.
function yayinAc() {
  const kod = `const h=require("http"),f=require("fs"),p=require("path");h.createServer((q,r)=>{if(q.url==="/latest"){r.writeHead(302,{location:"/tag/"+process.env.SURUM});return r.end()}try{const d=f.readFileSync(p.join(process.env.KOK,p.basename(q.url)));r.end(d)}catch{r.writeHead(404);r.end()}}).listen(9081,"127.0.0.1")`;
  arka.push(spawn(process.execPath, ["-e", kod], { env: { ...process.env, KOK: CIKTI, SURUM: surum().split("-")[0] }, stdio: "inherit" }));
  return olana(async () => (await fetch("http://127.0.0.1:9081/yok", { signal: AbortSignal.timeout(2e3) })).status === 404, 10);
}

async function ustune() {
  bak("üstüne kurmadan önce kurulu", kuruluMu());
  fs.mkdirSync(path.join(V, "ev"), { recursive: true }); fs.writeFileSync(path.join(V, "ev/isaret"), "sohbet"); if (!var_(path.join(V, "jeton"))) fs.writeFileSync(path.join(V, "jeton"), "{}", { mode: 0o600 });
  const a = kur(); bak("üstüne kuruldu", a.status === 0 && kuruluMu(), a.stdout + a.stderr);
  bak("aynı sürümler yeniden inmedi", !/indiriliyor/.test(a.stdout), a.stdout);

  const bozuk = path.join(T, "bozuk.tar.gz"); fs.writeFileSync(bozuk, "yarım kalmış indirme");
  const once = fs.readdirSync(K).sort().join();
  const b = kur({ KOSUM_PAKET: bozuk }); bak("bozuk paket reddedilir", b.status !== 0, b.stdout + b.stderr);
  bak("eski kurulum bozulmadı, artık kalmadı", kuruluMu() && fs.readdirSync(K).sort().join() === once, fs.readdirSync(K).join());

  const gitti = () => !var_(K) && !var_(KOMUT) && !var_(KISAYOL);
  const kaldi = () => bak("sohbetler ve jeton duruyor", var_(path.join(V, "ev/isaret")) && var_(path.join(V, "jeton")));
  // Finder yolu "s" ve ayrı bir kuyruk işaretiyle yazar, dil ayarı da olmayabilir; açık pencere yine bulunup kapatılmalı.
  let acik = null;
  if (MAC) { acik = spawn(ELEKTRON.normalize("NFD"), [], { env: { ...process.env, ...ORT, KOSUM_DENEME: path.join(T, "nfd.json") }, stdio: "ignore" }); arka.push(acik); await olana(() => JSON.parse(oku(path.join(T, "nfd.json"))).hazir, 60); }
  const c = kur({ LC_ALL: "C" }, "kaldir"); bak("kaldırma çalıştı", c.status === 0, c.stdout + c.stderr);
  if (MAC) bak("Finder'dan açılmış pencere kapandı", await olana(() => acik.exitCode !== null || acik.signalCode !== null, 3));
  bak("program, komut ve kısayol gitti", gitti()); kaldi();

  if (WIN) await acikkenGuncelle();
  else baskaDisk(gitti);

  const g = kur(); bak("yeniden kuruldu", g.status === 0 && kuruluMu(), g.stdout + g.stderr);
  await yayinAc();
  Object.assign(ORT, { KOSUM_YAYIN: "http://127.0.0.1:9081" });
  const h = komut("guncelle"); bak("kosum guncelle güncel olduğunu söylüyor", h.status === 0 && /güncel/.test(h.stdout), h.stdout + h.stderr);
  const i = komut("kaldir"); bak("kosum kaldir programı kaldırıyor", !!(await olana(gitti, 30)), `${i.status} ${i.stdout}${i.stderr}`); kaldi();
}

// Program başka diskte: komut ve menü ev klasöründeki denetimli başlatıcıdan geçer.
function baskaDisk(gitti) {
  const DISK = path.join(T, "disk"), D = path.join(DISK, "kosum-program"), BASLAT = path.join(V, "baslatici");
  const d = kur({ KOSUM_KLASOR: DISK });
  bak("başka diske kuruldu, ev klasöründe yalnız bağ var", d.status === 0 && kuruluMu() && fs.lstatSync(K).isSymbolicLink() && var_(path.join(D, "opencode")), d.stdout + d.stderr);
  bak("komut ve menü denetimli başlatıcıya gidiyor", fs.readlinkSync(KOMUT) === BASLAT && !fs.lstatSync(BASLAT).isSymbolicLink() && (MAC || oku(KISAYOL).includes(`Exec="${BASLAT}"`)));
  const s = komut("surum"); bak("başlatıcıdan komut çalışıyor", s.status === 0 && s.stdout.includes(surum().slice(1)), s.stdout + s.stderr);
  const AC = path.join(UYG, "Contents/MacOS/KosumAc"), yokla = () => calistir(AC, ["--kosum-yokla"], { timeout: 60e3 });
  if (MAC) {
    bak("uygulama da denetimden geçerek açılıyor, imzası geçerli", calistir("plutil", ["-extract", "CFBundleExecutable", "raw", path.join(UYG, "Contents/Info.plist")]).stdout.trim() === "KosumAc" && calistir("codesign", ["--verify", "--deep", "--strict", UYG]).status === 0);
    const y = yokla(); bak("güvenli klasörde uygulama açıcısı çalışıyor", y.status === 0, y.stdout + y.stderr);
  }
  fs.chmodSync(D, 0o777);
  const t = komut("surum"); bak("başkasının yazabildiği klasör çalıştırılmıyor", t.status === 1 && /yalnız sana ait değil/.test(t.stderr), `${t.status} ${t.stdout}${t.stderr}`);
  if (MAC) bak("uygulama açıcısı da çalıştırmıyor", yokla().status === 1);
  fs.chmodSync(D, 0o700);

  const bag = path.join(T, "disk-bag"); fs.symlinkSync(DISK, bag);
  const b = kur({ KOSUM_KLASOR: bag }), bs = komut("surum"); bak("aynı disk başka yazımla verilince program duruyor", b.status === 0 && kuruluMu() && bs.status === 0, b.stdout + b.stderr + bs.stderr);

  const e = kur(); bak("güncelleme aynı diskte kalıyor", e.status === 0 && fs.lstatSync(K).isSymbolicLink() && !/indiriliyor/.test(e.stdout), e.stdout + e.stderr);
  const f = kur({}, "kaldir"); bak("başka diskteki kopya da silindi", f.status === 0 && gitti() && !var_(D) && !var_(BASLAT), f.stdout + f.stderr);

  const ACIK = path.join(T, "acik"); fs.mkdirSync(ACIK); fs.chmodSync(ACIK, 0o777);
  const g = kur({ KOSUM_KLASOR: path.join(ACIK, "ben") }); bak("herkesin klasör adını değiştirebildiği yere kurulmuyor", g.status !== 0 && /güvenli değil/.test(g.stderr) && gitti(), g.stdout + g.stderr);

  const h = kur({ KOSUM_KLASOR: DISK }); fs.rmSync(DISK, { recursive: true, force: true });
  const i = kur(); bak("disk temizlenince düz kurulum ev klasörüne kuruyor", h.status === 0 && i.status === 0 && kuruluMu() && !fs.lstatSync(K).isSymbolicLink() && !var_(BASLAT), i.stdout + i.stderr);
  const j = kur({}, "kaldir"); bak("ev klasöründeki kopya kaldırıldı", j.status === 0 && gitti(), j.stdout + j.stderr);
}

// Uygulama açıkken güncelleme, Electron sürümü de değişmiş: eski klasörden açılan pencere açık kalır.
async function acikkenGuncelle() {
  const a = kur(); if (!bak("açıkken güncelleme için kuruldu", a.status === 0 && kuruluMu(), a.stdout + a.stderr)) return;
  const ESKI = path.join(K, "electron-0.0.0"), HAZIR = path.join(T, "acikken.json");
  // Az önce kapanan sürecin dosyaları kısa süre kilitli kalabiliyor.
  if (!bak("eski sürüm klasörü hazırlandı", await olana(() => { fs.renameSync(path.dirname(ELEKTRON), ESKI); return true; }, 20))) return;
  const p = spawn(path.join(ESKI, "electron.exe"), [path.join(K, "uygulama")], { env: { ...process.env, ...ORT, KOSUM_DENEME: HAZIR }, stdio: "ignore" }); arka.push(p);
  bak("eski sürümlü pencere açık", await olana(() => JSON.parse(oku(HAZIR)).hazir, 60));
  const b = kur(); bak("uygulama açıkken güncellendi", b.status === 0 && kuruluMu(), b.stdout + b.stderr);
  bak("açık pencere kapanmadı, dosyaları yerinde", p.exitCode === null && var_(path.join(ESKI, "electron.exe")) && var_(path.join(ESKI, "resources")));
  pencereler().forEach((x) => kapat(x.pid));
  bak("pencere kapandı", await olana(() => !surecler().length, 15), surecler().map((x) => x.satir).join("\n"));
  // Süreç bittikten sonra Windows (ya da virüs tarayıcı) dosyaları kısa süre tutabiliyor; klasör o zaman bir sonraki kurulumda gider.
  let c; const silindi = await olana(() => (c = kur()).status === 0 && !var_(ESKI), 20);
  bak("sonraki kurulum eski Electron klasörünü siliyor", silindi, c.stdout + c.stderr);
}

// Kurulum istemeyen denetimler; her platformda çalışır.
async function betik() {
  // Windows PowerShell 5.1'in yerleşik takma adları. Takma ad işlevden önce çözülür, aynı adlı işlev hiç çağrılmaz.
  const TAKMA = ("ac asnp cat cd chdir clc clear clhy cli clp cls clv cnsn compare copy cp cpi cpp curl cvpa dbp del diff dir dnsn ebp echo epal epcsv epsn erase etsn exsn fc fhx fl foreach ft fw gal gbp gc gci gcm gcs gdr ghy gi gjb gl gm gmo gp gps group gpv gsn gsnp gsv gu gv gwmi h history icm iex ihy ii ipal ipcsv ipmo ipsn irm ise iwmi iwr kill lp ls man md measure mi mount move mp mv nal ndr ni nmo npssc nsn nv ogv oh popd ps pushd pwd r rbp rcjb rcsn rd rdr ren ri rjb rm rmdir rmo rni rnp rp rsn rsnp rujb rv rvpa rwmi sajb sal saps sasv sbp sc select set shcm si sl sleep sls sort sp spjb spps spsv start sujb sv swmi tee trcm type wget where wjb write").split(" ");
  const cakisan = islevler().filter((a) => TAKMA.includes(a.toLowerCase()));
  bak("kur.ps1 işlev adları takma adlarla çakışmıyor", islevler().length > 3 && !cakisan.length, cakisan.join());
  const ps = oku(path.join(Y, "paket/kur.ps1"));
  bak("kur.ps1 C# derlemiyor (Türkçe adlı hesapta patlıyor)", !/^[^#]*Add-Type/m.test(ps));
  bak("kur.ps1 yalnız ASCII", /^[\x00-\x7f]+$/.test(ps));
  // Sahte yayın sayfası: her adres bir sonrakine yönlendirir, listede olmayan adres 404 verir.
  const KOK = "http://127.0.0.1:9082", yayin = http.createServer((q, r) => { const h = yol[q.url]; r.writeHead(h ? 302 : 404, h ? { location: h } : {}); r.end(); });
  let yol = {};
  await new Promise((t) => yayin.listen(9082, "127.0.0.1", t));
  process.env.KOSUM_YAYIN = KOK + "/eski";
  const { yeniMi, sonSurum } = await import("../uygulama/ana/guncelle.mjs");
  const dene = async (ad, beklenen, yollar) => { yol = yollar; const s = await sonSurum(); bak(ad, s === beklenen, String(s)); };
  await dene("sürüm tek yönlendirmeden okunur", "9.9.9", { "/eski/latest": KOK + "/eski/tag/v9.9.9" });
  await dene("adresi değişen yayında sürüm ikinci adımda bulunur", "9.9.9", { "/eski/latest": KOK + "/yeni/latest", "/yeni/latest": "/yeni/tag/v9.9.9" });
  await dene("dönüp duran yönlendirme sürüm vermez", null, { "/eski/latest": "/yeni/latest", "/yeni/latest": "/eski/latest" });
  await dene("başka sunucuya yönlendirme kabul edilmez", null, { "/eski/latest": "http://localhost:9082/eski/tag/v9.9.9" });
  yayin.close(); yayin.closeAllConnections();
  bak("ön sürüm kurulu olana kesin sürüm yeni", yeniMi("0.3.0", "0.3.0-rc1") && !yeniMi("0.3.0", "0.3.0") && !yeniMi("0.2.9", "0.3.0-rc1") && yeniMi("0.3.1", "0.3.0"));
  if (!WIN) {
    const oyala = (yol) => { const p = spawn(process.execPath, ["-e", "setTimeout(() => {}, 30e3)", yol], { stdio: "ignore" }); arka.push(p); return p.pid; };
    const kosucu = oyala(EV + "/actions-runner/bin/Runner.Worker"), bizim = oyala(K + "/opencode"); await bekle(500);
    const gorulen = surecler().map((p) => p.pid);
    bak("süreç süzgeci kurulumun süreçlerini görür, ev klasöründeki başkasını görmez", gorulen.includes(bizim) && !gorulen.includes(kosucu), gorulen.join());
  }
}

async function yukselt() {
  bak("v0.2 kurulu", var_(path.join(K, "baslat.mjs")) && var_(MOTOR));
  await sunuculariAc();
  fs.mkdirSync(path.join(V, "ev"), { recursive: true }); fs.writeFileSync(path.join(V, "ev/isaret"), "sohbet"); fs.writeFileSync(path.join(V, "jeton"), "eski-jeton", { mode: 0o600 });
  const log = fs.openSync(path.join(T, "eski.log"), "a"), env = { ...process.env, ...ORT, ...(WIN ? { BUN_BE_BUN: "1" } : {}) };
  arka.push(spawn(WIN ? MOTOR : KOMUT, WIN ? [path.join(K, "baslat.mjs")] : [], { env, stdio: ["ignore", log, log], detached: !WIN }));
  const acik = await olana(() => var_(path.join(EV, "kosum.html")) && oku(path.join(V, "acik")).split(" ").length === 3 && oku(path.join(V, "acik")).trim().split(" ").map(Number), 60);
  if (!bak("v0.2 ekranı açık", acik, oku(path.join(T, "eski.log")))) return;
  const r = kur(); bak("v0.2 üstüne kuruldu", r.status === 0 && kuruluMu(), r.stdout + r.stderr);
  const yasiyor = (p) => { try { process.kill(p, 0); return true; } catch { return false; } };
  bak("açık duran eski ekran kapatıldı", await olana(() => !yasiyor(acik[0]) && !yasiyor(acik[2]), 10));
  bak("eski dosyalar silindi", !eskiDosyalar().length && !var_(path.join(EV, "kosum.html")) && !var_(path.join(V, "ekran-sir")) && (WIN || MAC || !var_(path.join(EV, ".local/share/applications/kosum.desktop"))), eskiDosyalar().join());
  bak("sohbetler ve jeton kaldı", oku(path.join(V, "ev/isaret")) === "sohbet" && oku(path.join(V, "jeton")) === "eski-jeton");
}

const is = { tam, ustune, yukselt, betik }[process.argv[2] || "tam"];
// Takılan bir adım kaydıyla birlikte düşsün.
setTimeout(() => { console.log("KALDI  deneme 8 dakikada bitmedi"); arka.forEach((p) => p.kill()); process.exit(1); }, 480e3).unref();
try { await is(); } catch (e) { console.error(e); kotu++; }
finally {
  surecler().forEach((p) => kapat(p.pid, true)); arka.forEach((p) => p.kill());
  fs.rmSync(T, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
console.log(kotu ? kotu + " KALDI" : "HEPSİ GEÇTİ"); process.exit(kotu ? 1 : 0);
