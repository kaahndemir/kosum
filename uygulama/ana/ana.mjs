// Uygulamanın ana süreci: tek pencere, kosum:// şeması, güvenlik kısıtları ve köprünün Electron tarafı.
import { app, BrowserWindow, ipcMain, protocol, session, shell, dialog, clipboard, net, nativeTheme, screen } from "electron";
import { spawn } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { WIN, MAC, AD, VERI, UYGULAMA, SUNUCU, veriHazirla, ayarOku, yaz, gunluk } from "./ortak.mjs";
import { cekirdekKur } from "./cekirdek.mjs";
import { menuKur } from "./menu.mjs";

// Linux başlatıcısı sandbox'ın çalışıp çalışmadığını böyle yoklar.
if (process.argv.includes("--kosum-yokla")) process.exit(0);
if (process.getuid?.() === 0) { console.error("Bunu kendi kullanıcınla aç, sudo ile değil."); process.exit(1); }
for (const a of ["ELECTRON_RUN_AS_NODE", "NODE_OPTIONS"]) delete process.env[a];
// Windows kurulumu Başlat menüsü kısayolunu uygulamanın kendisine yazdırır. Pencereden ve tek örnek kilidinden
// önce ayrılır: açık duran Koşum etkilenmez, veri klasörüne dokunulmaz.
const KISAYOL_KIPI = WIN && process.argv.includes("--kosum-kisayol");

// Kampüste parola kasası penceresi çıkmasın. Uygulama kasaya hiçbir şey yazmaz.
if (process.platform === "linux") {
  app.commandLine.appendSwitch("password-store", "basic");
  app.commandLine.appendSwitch("disable-features", "DbusSecretPortal");
}
// Yalnız deneme: pencereler ekrana gelmez.
const GIZLI = process.env.KOSUM_GIZLI === "1";
const EKRAN = path.join(UYGULAMA, "ekran"), KOK = "kosum://ekran/";
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const TUR = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8" };

app.setName(AD);
if (!KISAYOL_KIPI) {
  veriHazirla();
  app.setPath("userData", path.join(VERI, "pencere"));
}
if (WIN) app.setAppUserModelId("org.derlem.kosum");
protocol.registerSchemesAsPrivileged([{ scheme: "kosum", privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

let pencere = null, cekirdek = null, cikiliyor = false;
const yay = (olay) => { if (pencere && !pencere.isDestroyed()) pencere.webContents.send("kosum-olay", olay); };
const simge = () => [WIN ? "simge.ico" : "simge.png", "simge.png"].map((a) => path.join(UYGULAMA, "..", a)).find((y) => fs.existsSync(y));
const temaKur = (tema) => (nativeTheme.themeSource = { sistem: "system", acik: "light", koyu: "dark" }[tema]);

function kisayolYaz() {
  const dosya = process.env.KOSUM_KISAYOL || path.join(app.getPath("appData"), "Microsoft", "Windows", "Start Menu", "Programs", AD + ".lnk");
  return shell.writeShortcutLink(dosya, "create", { target: process.execPath, args: `"${UYGULAMA}"`, cwd: os.homedir(), icon: path.join(UYGULAMA, "..", "simge.ico"), iconIndex: 0, appUserModelId: "org.derlem.kosum" });
}

function oneGetir() {
  if (!pencere || pencere.isDestroyed()) return pencereAc();
  if (GIZLI) return;
  if (pencere.isMinimized()) pencere.restore();
  pencere.show();
  pencere.focus();
}

// ---- Pencere ve konumu ----
const KONUM = path.join(VERI, "pencere", "konum.json");
function konumOku() {
  let k;
  try { k = JSON.parse(fs.readFileSync(KONUM, "utf8")); } catch { return { width: 1280, height: 800 }; }
  if (![k.width, k.height].every(Number.isFinite)) return { width: 1280, height: 800 };
  const boy = { width: Math.max(720, k.width), height: Math.max(520, k.height), buyuk: k.buyuk === true };
  // Kayıtlı yer artık hiçbir ekranda değilse (dış ekran çıkarıldı) ortada açılır.
  const gorunur = Number.isFinite(k.x) && screen.getAllDisplays().some(({ workArea: e }) => k.x < e.x + e.width - 100 && k.x + boy.width > e.x + 100 && k.y >= e.y && k.y < e.y + e.height - 50);
  return gorunur ? { ...boy, x: k.x, y: k.y } : boy;
}

function pencereAc() {
  const { buyuk, ...boy } = konumOku();
  pencere = new BrowserWindow({
    ...boy, minWidth: 720, minHeight: 520, show: false, title: AD, icon: simge(), autoHideMenuBar: true,
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#151617" : "#ffffff",
    webPreferences: { preload: path.join(UYGULAMA, "onyukle.cjs"), contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false, spellcheck: false },
  });
  if (!MAC) pencere.setMenuBarVisibility(false);
  const bu = pencere;
  bu.once("ready-to-show", () => { if (!GIZLI) { if (buyuk) bu.maximize(); bu.show(); } });
  bu.on("close", () => { try { yaz(KONUM, JSON.stringify({ ...bu.getNormalBounds(), buyuk: bu.isMaximized() })); } catch {} });
  bu.on("closed", () => { if (pencere === bu) pencere = null; });
  bu.on("focus", () => cekirdek.saglik());
  let cokme = 0;
  bu.webContents.on("render-process-gone", (_, d) => { gunluk("ana", "ekran kapandı: " + d.reason); if (cokme++ < 2 && !bu.isDestroyed()) bu.reload(); });
  if (process.env.KOSUM_DENEME) bu.webContents.once("did-finish-load", () => kurulumDenemesi(bu, process.env.KOSUM_DENEME));
  bu.loadURL(KOK);
}

// Kurulum denemesi (deneme/kurulum.mjs): arayüz çizilince verilen dosyaya durumu, yanına ekran görüntüsünü yazar.
async function kurulumDenemesi(p, dosya) {
  try {
    const cizildi = await p.webContents.executeJavaScript("new Promise((t) => { let n = 0; const b = () => window.kosum && document.querySelector('#kok')?.childElementCount ? t(true) : ++n > 100 ? t(false) : setTimeout(b, 100); b(); })");
    const d = await cekirdek.cagir("durum");
    yaz(dosya, JSON.stringify({ hazir: cizildi, surum: d.surum, korumasiz: d.korumasiz }));
    // İlk kare henüz çizilmemişse Chromium görüntü veremiyor (UnknownVizError ya da boş resim); birkaç kez denenir.
    for (let n = 1; ; n++) {
      await new Promise((t) => setTimeout(t, 500));
      const resim = await p.webContents.capturePage().catch((e) => { if (n >= 12) throw e; return null; });
      if (resim && !resim.isEmpty()) return yaz(path.join(path.dirname(dosya), "ekran.png"), resim.toPNG());
      if (n >= 12) throw new Error("ekran görüntüsü boş");
    }
  } catch (e) { gunluk("ana", "kurulum denemesi: " + e.message); }
}

// ---- 42 giriş penceresi ----
// Kalıcı olmayan bölüm, preload yok: 42'nin sayfası uygulamanın hiçbir şeyine ulaşamaz.
const girisBolumu = () => session.fromPartition("giris");
const girisIzinli = (adres) => {
  try {
    const u = new URL(adres);
    return u.protocol === "https:" || u.origin === new URL(SUNUCU).origin || (u.protocol === "http:" && u.hostname === "127.0.0.1");
  } catch { return false; }
};
function girisPenceresi(adres, { kapandi, yuklenemedi }) {
  const p = new BrowserWindow({
    width: 520, height: 720, show: false, title: AD + " girişi", parent: pencere || undefined, autoHideMenuBar: true, minimizable: false, icon: simge(),
    webPreferences: { partition: "giris", contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false, spellcheck: false },
  });
  if (!MAC) p.removeMenu();
  // Başlıkta her zaman hangi sitede olunduğu yazar; sayfa bunu değiştiremez.
  const basliklandir = () => { try { const u = new URL(p.webContents.getURL()); p.setTitle(`${AD} girişi: ${u.protocol}//${u.host}`); } catch {} };
  p.on("page-title-updated", (e) => { e.preventDefault(); basliklandir(); });
  p.webContents.on("did-navigate", basliklandir);
  p.webContents.on("did-fail-load", (_, kod, __, ___, anaCerceve) => { if (anaCerceve && kod !== -3) yuklenemedi(); });
  p.once("ready-to-show", () => { if (!GIZLI) p.show(); });
  p.on("closed", kapandi);
  p.loadURL(adres).catch(() => {});
  return { kapat: () => { p.removeListener("closed", kapandi); if (!p.isDestroyed()) p.destroy(); } };
}

const kabuk = {
  cevrimici: () => net.isOnline(),
  oneGetir,
  girisPenceresi,
  girisTemizle: () => girisBolumu().clearStorageData().catch(() => {}),
  disariAc: (adres) => shell.openExternal(adres),
  async onayla(adres) {
    const { response } = await dialog.showMessageBox(pencere, { type: "question", title: AD, message: "Bu adres tarayıcında açılsın mı?", detail: adres, buttons: ["Vazgeç", "Aç"], defaultId: 0, cancelId: 0, noLink: true });
    return response === 1;
  },
  async klasorSec(varsayilan) {
    // Uçtan uca deneme sistemin klasör penceresine basamaz.
    if (process.env.KOSUM_DENEME && process.env.KOSUM_DENEME_KLASOR) return process.env.KOSUM_DENEME_KLASOR;
    const s = await dialog.showOpenDialog(pencere, { title: "Çalışma klasörü", defaultPath: varsayilan, buttonLabel: "Seç", properties: ["openDirectory", "createDirectory"] });
    return s.canceled ? null : s.filePaths[0];
  },
  async yolAc(yol) { await shell.openPath(yol); },
  panoYaz: (metin) => clipboard.writeText(metin),
  temaAyarla: temaKur,
  yenidenBaslat(komut, arg) {
    // Kilit bırakılmazsa yeni açılan kopya "zaten açık" deyip kapanır.
    app.releaseSingleInstanceLock();
    const ortam = { ...process.env };
    delete ortam.ELECTRON_RUN_AS_NODE;
    spawn(komut, arg, { detached: true, stdio: "ignore", env: ortam }).on("error", (e) => gunluk("guncelle", "yeniden açılamadı: " + e.message)).unref();
    app.quit();
  },
};

// Modül yüklenirken "ready" beklenemez (ESM'de olay hiç gelmez), o yüzden then ile.
if (KISAYOL_KIPI) app.whenReady().then(() => app.exit(kisayolYaz() ? 0 : 1), () => app.exit(1));
else if (!app.requestSingleInstanceLock()) app.exit(0);
else {
  app.on("second-instance", oneGetir);

  app.on("session-created", (s) => {
    s.setPermissionRequestHandler((_, __, cevap) => cevap(false));
    s.setPermissionCheckHandler(() => false);
    s.setSpellCheckerEnabled(false);
    s.on("will-download", (e) => e.preventDefault());
  });
  app.on("web-contents-created", (_, c) => {
    c.setWindowOpenHandler(() => ({ action: "deny" }));
    c.on("will-attach-webview", (e) => e.preventDefault());
    const denetle = (e, adres) => { if (c.session !== girisBolumu() || !girisIzinli(e.url || adres)) e.preventDefault(); };
    c.on("will-navigate", denetle);
    c.on("will-redirect", denetle);
    c.on("will-frame-navigate", (e) => { if (c.session !== girisBolumu()) e.preventDefault(); });
  });

  app.whenReady().then(async () => {
    const varsayilan = session.defaultSession;
    varsayilan.setPermissionRequestHandler((_, __, cevap) => cevap(false));
    varsayilan.setPermissionCheckHandler(() => false);
    varsayilan.setSpellCheckerEnabled(false);
    // Ekran hiçbir ağ isteği yapamaz.
    varsayilan.webRequest.onBeforeRequest((d, cevap) => cevap({ cancel: !/^(kosum|data|blob|devtools):/.test(d.url) }));
    protocol.handle("kosum", async (istek) => {
      const u = new URL(istek.url);
      let yol;
      try { yol = path.join(EKRAN, decodeURIComponent(u.pathname === "/" ? "/index.html" : u.pathname)); } catch { return new Response("", { status: 400 }); }
      if (u.host !== "ekran" || !yol.startsWith(EKRAN + path.sep)) return new Response("", { status: 404 });
      try {
        return new Response(await fs.promises.readFile(yol), { headers: { "content-type": TUR[path.extname(yol)] || "application/octet-stream", "content-security-policy": CSP, "x-content-type-options": "nosniff", "cache-control": "no-store" } });
      } catch { return new Response("", { status: 404 }); }
    });

    cekirdek = cekirdekKur({ kabuk, yay });
    ipcMain.handle("kosum", (e, ad, ...arg) => {
      // Yalnız kendi penceremizin ana çerçevesi.
      if (!pencere || e.sender !== pencere.webContents || e.senderFrame !== pencere.webContents.mainFrame || !e.senderFrame.url.startsWith(KOK)) return { hata: { tur: "diger", mesaj: "Geçersiz istek.", yenidenDenenir: false } };
      return cekirdek.cagir(ad, ...arg);
    });
    temaKur(ayarOku().tema);
    menuKur((komut) => { oneGetir(); yay({ tur: "menu", komut }); });
    await cekirdek.baslat();
    pencereAc();
    app.on("activate", oneGetir);
  }).catch((e) => {
    gunluk("ana", "açılamadı: " + e.stack);
    dialog.showErrorBox(AD, "Koşum açılamadı. Yeniden kur.");
    app.exit(1);
  });

  app.on("window-all-closed", () => { if (!MAC) app.quit(); });
  // Kapanmadan önce motor düzgünce kapatılır.
  app.on("before-quit", (e) => {
    if (cikiliyor || !cekirdek) return;
    e.preventDefault();
    cikiliyor = true;
    cekirdek.kapat().catch((x) => gunluk("ana", "kapanış: " + x.stack)).finally(() => app.quit());
  });
  for (const s of ["SIGTERM", "SIGINT", "SIGHUP"]) process.on(s, () => app.quit());
}
