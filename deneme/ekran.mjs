// Arayüzü başsız Chrome'da sahte köprüyle gezer: bütün ekranlar, iki tema, iki boyut.
// Konsol hatası, taşma, kontrast ve klavye akışını denetler, görüntüleri verilen klasöre yazar.
// Kullanım: node deneme/ekran.mjs <görüntü klasörü>    (CHROME ile tarayıcı yolu verilebilir)
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const BURA = path.dirname(fileURLToPath(import.meta.url));
const EKRAN = path.join(BURA, "..", "uygulama", "ekran");
const CIKTI = path.resolve(process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), "kosum-ekran-")));
fs.mkdirSync(CIKTI, { recursive: true });
// Mac'te uygulama klasörü, Linux'ta (GitHub makinesi dahil) bilinen yerler ve PATH.
const CHROME = process.env.CHROME || [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/opt/google/chrome/chrome",
  ...(process.env.PATH || "").split(path.delimiter).flatMap((k) => ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"].map((a) => path.join(k, a))),
].find((y) => fs.existsSync(y));
if (!CHROME) throw new Error("Chrome bulunamadı; CHROME ortam değişkenini ver.");

const TIP = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml", ".txt": "text/plain; charset=utf-8" };
const istenen = [];
const sunucu = http.createServer((q, r) => {
  const yol = decodeURIComponent(new URL(q.url, "http://x").pathname).slice(1) || "index.html";
  const dosya = path.join(EKRAN, yol);
  istenen.push(yol);
  if (!dosya.startsWith(EKRAN) || !fs.existsSync(dosya)) { r.writeHead(yol === "favicon.ico" ? 204 : 404); return r.end(); }
  r.writeHead(200, { "content-type": TIP[path.extname(dosya)] || "application/octet-stream" });
  r.end(fs.readFileSync(dosya));
});
await new Promise((c) => sunucu.listen(0, "127.0.0.1", c));
const KOK = `http://127.0.0.1:${sunucu.address().port}/`;

const profil = fs.mkdtempSync(path.join(os.tmpdir(), "kosum-chrome-"));
// Kaydırma çubukları gizlenmez: hizayı ve taşmayı kullanıcının gördüğü gibi ölçelim.
// Korumalı alan yalnız CI'da kapatılır (Ubuntu 24.04 kullanıcı ad alanını kısıtlıyor).
const BAYRAK = ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profil}`, "--no-first-run", "--disable-gpu", "--password-store=basic", "--use-mock-keychain", ...(process.env.CI === "true" ? ["--no-sandbox"] : [])];
const chrome = spawn(CHROME, [...BAYRAK, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const bitir = () => { chrome.kill(); sunucu.close(); };
process.on("exit", () => chrome.kill());
for (const s of ["SIGINT", "SIGTERM", "SIGHUP", "SIGALRM"]) process.on(s, () => process.exit(1));
const izle = (t) => { if (process.env.IZLE) console.error(t); };

const adres = await new Promise((coz, red) => {
  let t = "";
  chrome.stderr.on("data", (d) => { t += d; const m = t.match(/DevTools listening on (ws:\/\/\S+)/); if (m) coz(m[1]); });
  setTimeout(() => red(new Error("Chrome açılmadı")), 45000).unref();
});
const liman = new URL(adres).port;
const hedef = (await (await fetch(`http://127.0.0.1:${liman}/json/list`)).json()).find((h) => h.type === "page");
const ws = new WebSocket(hedef.webSocketDebuggerUrl);
await new Promise((c) => ws.addEventListener("open", c, { once: true }));
let no = 0;
const bekleyen = new Map();
const konsol = [];
let simdiki = "";
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id) { bekleyen.get(m.id)?.(m); bekleyen.delete(m.id); return; }
  if (m.method === "Runtime.exceptionThrown") konsol.push(`${simdiki}: ${m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text}`);
  if (m.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(m.params.type)) konsol.push(`${simdiki}: ${m.params.args.map((a) => a.value || a.description).join(" ")}`);
  if (m.method === "Log.entryAdded" && ["error", "warning"].includes(m.params.entry.level)) konsol.push(`${simdiki}: ${m.params.entry.text}`);
});
const cdp = (method, params = {}) => new Promise((coz, red) => {
  const id = ++no;
  bekleyen.set(id, (m) => (m.error ? red(new Error(method + ": " + m.error.message)) : coz(m.result)));
  ws.send(JSON.stringify({ id, method, params }));
});
const calistir = async (kod) => {
  const r = await cdp("Runtime.evaluate", { expression: kod, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(`${simdiki}: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text} <= ${kod.slice(0, 120)}`);
  return r.result.value;
};
// İki çizim karesi: ekranın rAF kuyruğu boşalsın.
const kare = () => calistir("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 30))))");

await cdp("Page.enable");
await cdp("Runtime.enable");
await cdp("Log.enable");
await cdp("Page.addScriptToEvaluateOnNewDocument", { source: fs.readFileSync(path.join(BURA, "sahte-kopru.js"), "utf8") });
await cdp("Page.addScriptToEvaluateOnNewDocument", { source: "addEventListener('securitypolicyviolation', e => console.error('CSP ' + e.violatedDirective + ' ' + e.blockedURI))" });

let en = 1280, boy = 800;
async function boyut(g, y, tema) {
  [en, boy] = [g, y];
  await cdp("Emulation.setDeviceMetricsOverride", { width: g, height: y, deviceScaleFactor: 1, mobile: false });
  await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: tema === "koyu" ? "dark" : "light" }, { name: "prefers-reduced-motion", value: "reduce" }] });
}
async function yukle(senaryo = "dolu") {
  await cdp("Page.navigate", { url: `${KOK}index.html?senaryo=${senaryo}` });
  for (let i = 0; i < 100; i++) {
    await new Promise((r) => setTimeout(r, 30));
    if (await calistir("!!window.sahte?.cagrilar.some(c => c[0] === 'durum') && !!document.querySelector('.ust')").catch(() => false)) break;
  }
  await kare();
  await calistir("document.fonts.ready.then(() => true)");
}
const tik = async (secici) => { await calistir(`(() => { const e = document.querySelector(${JSON.stringify(secici)}); if (!e) throw new Error('yok: ' + ${JSON.stringify(secici)}); e.click(); })()`); await kare(); };
const tikYazi = async (yazi) => { await calistir(`(() => { const g = [...document.querySelectorAll('button')].filter(b => b.offsetParent); const e = g.find(b => b.textContent.trim() === ${JSON.stringify(yazi)}) || g.find(b => b.textContent.trim().startsWith(${JSON.stringify(yazi)})); if (!e) throw new Error('düğme yok: ' + ${JSON.stringify(yazi)}); e.focus(); e.click(); })()`); await kare(); };
const js = async (kod) => { const v = await calistir(kod); await kare(); return v; };

const TUS = { " ": 32, Backspace: 8, Enter: 13, Escape: 27, Tab: 9, ArrowDown: 40, ArrowUp: 38, ArrowLeft: 37, ArrowRight: 39, F2: 113, Delete: 46 };
async function tus(key, mod = 0) {
  const kod = TUS[key] || key.toUpperCase().charCodeAt(0);
  const ortak = { key, code: key === " " ? "Space" : TUS[key] ? key : "Key" + key.toUpperCase(), windowsVirtualKeyCode: kod, modifiers: mod };
  // Enter ve boşluk yazı da üretir: düğmeye basma davranışı böyle tetiklenir.
  const yazi = !mod && { Enter: "\r", " ": " " }[key];
  await cdp("Input.dispatchKeyEvent", { type: yazi ? "keyDown" : "rawKeyDown", ...ortak, ...(yazi ? { text: yazi } : {}) });
  await cdp("Input.dispatchKeyEvent", { type: "keyUp", ...ortak });
  await kare();
}
const yaz = async (metin) => { await cdp("Input.insertText", { text: metin }); await kare(); };

const ac = (id) => tik(`.ad[data-id="${id}"]`);
const izinIste = (komut, id = "s1") => js(`sahte.izinIste('${id}', {komut: ${JSON.stringify(komut)}})`);
// Boş satır, uzun boşluk, yön değiştiren ve sıfır genişlikli karakterle devamı saklanmak istenen komut.
const GIZLI_KOMUT = "echo 'testler calisiyor'" + "\n".repeat(12) + "rm -rf ~/projeler" + " ".repeat(300) + "# \u202Egnp.zip\u200B\u00A0son";
const UZUN_KOMUT = Array.from({ length: 30 }, (_, i) => `echo "adim ${i + 1}"`).join("\n") + "\nrm -rf ~/projeler";
const EKRANLAR = {
  karsilama: async () => yukle("karsilama"),
  giris: async () => yukle("giris"),
  "giris-hatali": async () => { await yukle("giris"); await tikYazi("42 ile giriş yap"); await js("sahte.giris('kampus')"); },
  "giris-bekliyor": async () => { await yukle("giris"); await tikYazi("42 ile giriş yap"); },
  "giris-tarayici": async () => { await yukle("giris"); await tikYazi("Tarayıcımda giriş yap"); },
  hazir: async () => { await yukle("giris"); await tikYazi("42 ile giriş yap"); await js("sahte.giris('tamam')"); },
  bos: async () => yukle(),
  "bos-ev-klasoru": async () => { await yukle("bossohbet"); await js("sahte.durum({ayar:{tema:'sistem',klasor:'/home/ogrenci',klasorKisa:'~',evKlasoru:true}})"); },
  akis: async () => { await yukle(); await ac("s5"); await js("sahte.gecmisler.s5=[]; sahte.akit('s5', ['Pointer, bir değişkenin kendisini değil **bellekteki adresini** tutar. `&x` ile adresi alırsın.\\n\\n', 'Örneğin `int *p = &x;` yazdığında'], false)"); },
  araclar: async () => { await yukle(); await ac("s1"); },
  "araclar-hata": async () => { await yukle(); await ac("s2"); },
  izin: async () => { await yukle(); await ac("s1"); await js("sahte.izinIste('s1')"); },
  "izin-uzun": async () => { await yukle(); await ac("s1"); await izinIste(GIZLI_KOMUT); },
  "izin-cok-satir": async () => { await yukle(); await ac("s1"); await izinIste(UZUN_KOMUT); },
  "hata-sunucu": async () => { await yukle(); await ac("s1"); await js("sahte.hataVer('s1','sunucu')"); },
  "hata-yogun": async () => { await yukle(); await ac("s1"); await js("sahte.hataVer('s1','yogun')"); },
  "hata-oturum": async () => { await yukle(); await ac("s1"); await js("sahte.hataVer('s1','oturum','',false)"); },
  "hata-internet": async () => { await yukle(); await ac("s1"); await js("sahte.durum({cevrimici:false}); sahte.hataVer('s1','internet')"); },
  "cok-uzun-metin": async () => { await yukle(); await ac("s1"); await js("document.getElementById('mesaj').focus()"); await yaz("a".repeat(24001)); },
  "hata-gonder": async () => { await yukle(); await js("sahte.hatalar['sohbet.gonder']={tur:'sunucu',mesaj:'',yenidenDenenir:true}"); await yaz("Bu mesaj kaybolmasın"); await tus("Enter"); },
  kod: async () => { await yukle(); await ac("s4"); await js("document.querySelector('.kaydir').scrollTop = 0"); },
  bicim: async () => { await yukle(); await ac("s3"); await js("document.querySelector('.kaydir').scrollTop = 0"); },
  "bicim-alt": async () => { await yukle(); await ac("s3"); },
  ara: async () => { await yukle(); await tikYazi("Sohbet ara"); await yaz("bellek"); },
  "ad-degistir": async () => { await yukle(); await ac("s1"); await js("document.querySelector('.ad[data-id=s1]').focus()"); await tus("F2"); },
  sil: async () => { await yukle(); await ac("s1"); await js("document.querySelector('.ad[data-id=s1]').focus()"); await tus("Delete"); },
  "menu-sohbet": async () => { await yukle(); await tik(".sohbet-satiri .ib"); },
  klasor: async () => { await yukle(); await tik(".cip"); },
  cikis: async () => { await yukle(); await tik('[aria-label="Çıkış yap"]'); },
  guncelleme: async () => { await yukle(); await ac("s1"); await js("sahte.durum({guncelleme:{surum:'v0.4.0',durum:'var'}})"); },
  ayarlar: async () => { await yukle(); await tik('[aria-label="Ayarlar"]'); },
  "ayarlar-alt": async () => { await yukle(); await tik('[aria-label="Ayarlar"]'); await js("(()=>{const a=document.querySelector('.ayarlar'); const h=[...a.querySelectorAll('h2')].find(x=>x.textContent==='Hakkında'); a.scrollTop = h.offsetTop - a.offsetTop - 12})()"); },
  ceviri: async () => { await yukle(); await tik("#sekme-ceviri"); await yaz("Kulübümüz her pazar kampüste buluşuyor. Herkes o hafta yaptığı projeyi üç dakikada anlatıyor."); await tikYazi("Bilge ile çevir"); await ceviriCevapla("Our club meets every Sunday on campus. Everyone presents the project they built that week in three minutes.", true); },
  "ceviri-bos": async () => { await yukle(); await tik("#sekme-ceviri"); },
  "ceviri-akis": async () => { await yukle(); await tik("#sekme-ceviri"); await yaz("Kulübümüz her pazar kampüste buluşuyor."); await tikYazi("Bilge ile çevir"); await ceviriCevapla("Our club meets every", false); },
  "ceviri-hata": async () => { await yukle(); await js("sahte.hatalar['ceviri.yap']={tur:'sunucu',mesaj:'',yenidenDenenir:true}"); await tik("#sekme-ceviri"); await yaz("Merhaba dünya"); await tikYazi("Bilge ile çevir"); },
  "kenar-kapali": async () => { await yukle(); await ac("s1"); await tik('[aria-label="Kenar çubuğu"]'); },
};
// Sahte köprü çeviri numarasını sayaçtan verir; olayı bütün olası numaralara göndermek yerine son numarayı yakalar.
async function ceviriCevapla(metin, bitti) {
  await js(`(() => { for (let no = 100; no < 200; no++) { sahte.yayinla({tur:'ceviri',no,ek:${JSON.stringify(metin)}}); ${bitti ? "sahte.yayinla({tur:'ceviri',no,bitti:true});" : ""} } })()`);
}

// Taşma: kaydırma kabı dışında kalan görünür öğe ya da sayfanın kendisinin kayması.
const TASMA = `(() => {
  const s = [];
  const W = innerWidth, H = innerHeight, d = document.documentElement;
  if (d.scrollWidth > W || d.scrollHeight > H) s.push('sayfa kayıyor ' + d.scrollWidth + 'x' + d.scrollHeight);
  const kirpan = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const c = getComputedStyle(p); if (/(auto|scroll|hidden)/.test(c.overflowX + c.overflowY)) return p; } return null; };
  for (const e of document.querySelectorAll('button, input, textarea, h1, h2, p, b, img, kbd, .cip, .seg, .profil, .marka')) {
    if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') continue;
    if (e.closest('.sr')) continue;
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const ad = e.tagName.toLowerCase() + '.' + e.className + ' "' + e.textContent.trim().slice(0, 30) + '"';
    const k = kirpan(e);
    const sinir = k ? k.getBoundingClientRect() : { left: 0, right: W, top: 0, bottom: H };
    if (r.left < sinir.left - 1 || r.right > sinir.right + 1) { if (!(k && /(auto|scroll)/.test(getComputedStyle(k).overflowX) && k.scrollWidth > k.clientWidth)) s.push('yatay: ' + ad); }
    if (!k && (r.top < -1 || r.bottom > H + 1)) s.push('dikey: ' + ad);
  }
  for (const e of document.querySelectorAll('.ust, .ust-sol, .ust-sag, .marka, .alt, .yazma .araclar, .kutu footer, .govdesi, .serit'))
    if (e.offsetParent && e.scrollWidth > e.clientWidth + 1) s.push('sığmıyor: .' + e.className + ' ' + e.scrollWidth + '>' + e.clientWidth);
  const u = [...document.querySelectorAll('.ust-sol, .seg, .ust-sag')].filter(e => e.offsetParent).map(e => { const c = [...e.querySelectorAll('button, .marka, .profil')].map(x => x.getBoundingClientRect()).concat(e.matches('.seg') ? [e.getBoundingClientRect()] : []).filter(r => r.width); return [Math.min(...c.map(r => r.left)), Math.max(...c.map(r => r.right))]; });
  if (u.length === 3 && (u[0][1] > u[1][0] || u[1][1] > u[2][0])) s.push('üst çubukta çakışma ' + JSON.stringify(u));
  const ad = document.querySelector('.marka span');
  if (ad?.offsetParent && (ad.offsetHeight > parseFloat(getComputedStyle(ad).lineHeight) * 1.5 || ad.scrollWidth > ad.clientWidth)) s.push('kulüp adı tek satıra sığmıyor ' + ad.scrollWidth + 'x' + ad.offsetHeight);
  return [...new Set(s)];
})()`;

// Kontrast: görünür her metin için WCAG oranı (büyük yazıda 3, diğerinde 4.5). Devre dışı denetimler hariç.
const KONTRAST = `(() => {
  const tuval = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const renk = (c) => { tuval.clearRect(0,0,1,1); tuval.fillStyle = c; tuval.fillRect(0,0,1,1); const d = tuval.getImageData(0,0,1,1).data; return [d[0], d[1], d[2], d[3]/255]; };
  const L = ([r,g,b]) => [r,g,b].map(v => { v /= 255; return v <= .03928 ? v/12.92 : ((v+.055)/1.055) ** 2.4; }).reduce((t,v,i) => t + v * [.2126,.7152,.0722][i], 0);
  const zemin = (e) => { for (; e; e = e.parentElement) { const c = renk(getComputedStyle(e).backgroundColor); if (c[3] > .9) return c; } return renk(getComputedStyle(document.body).backgroundColor); };
  const s = [];
  const gez = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = gez.nextNode());) {
    const e = n.parentElement;
    if (!n.textContent.trim() || !e.offsetParent || e.closest('.sr, :disabled')) continue;
    const c = getComputedStyle(e), a = L(renk(c.color)), b = L(zemin(e));
    const oran = (Math.max(a,b) + .05) / (Math.min(a,b) + .05);
    const buyuk = parseFloat(c.fontSize) >= 24 || (parseFloat(c.fontSize) >= 18.6 && +c.fontWeight >= 600);
    if (oran < (buyuk ? 3 : 4.5)) s.push(oran.toFixed(2) + ' "' + n.textContent.trim().slice(0, 30) + '" ' + e.className);
  }
  return [...new Set(s)];
})()`;

const sonuc = [];
const bildir = (ad, gecti, ayrinti = "") => { sonuc.push({ ad, gecti, ayrinti }); };

const yalniz = process.env.YALNIZ?.split(",");
const tasmalar = [], kontrastlar = [];
let goruntu = 0;
for (const [g, y] of [[1280, 800], [720, 520]]) for (const tema of ["acik", "koyu"]) {
  await boyut(g, y, tema);
  for (const [ad, kur] of Object.entries(EKRANLAR)) {
    if (yalniz && !yalniz.includes(ad)) continue;
    simdiki = `${ad} ${tema} ${g}`;
    izle(simdiki);
    try {
      await kur();
      for (const t of await calistir(TASMA)) tasmalar.push(`${simdiki}: ${t}`);
      for (const t of await calistir(KONTRAST)) kontrastlar.push(`${simdiki}: ${t}`);
      const { data } = await cdp("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(path.join(CIKTI, `${tema}-${g}-${ad}.png`), Buffer.from(data, "base64"));
      goruntu++;
    } catch (e) { bildir("ekran " + simdiki, false, e.message); }
  }
}
bildir(`görüntü alındı (${goruntu})`, goruntu > 0);
bildir("taşma yok", !tasmalar.length, [...new Set(tasmalar)].slice(0, 30).join("\n"));
bildir("kontrast yeterli", !kontrastlar.length, [...new Set(kontrastlar)].slice(0, 30).join("\n"));

// Klavye ve davranış akışları.
const MOD = process.platform === "darwin" ? 4 : 2;
const SHIFT = 8;
const odak = () => calistir("(() => { const a = document.activeElement; return (a.id || a.getAttribute('aria-label') || a.textContent.trim()).slice(0, 60); })()");
const cagrildi = (ad) => calistir(`sahte.cagrilar.filter(c => c[0] === ${JSON.stringify(ad)}).map(c => c.slice(1))`);
const var_ = (secici) => calistir(`!!document.querySelector(${JSON.stringify(secici)})?.offsetParent`);
const metin = (secici) => calistir(`document.querySelector(${JSON.stringify(secici)})?.textContent ?? null`);
const bekle = (kosul, ileti) => { if (!kosul) throw new Error(ileti); };

const AKISLAR = {
  async "başlangıç yalnız klavyeyle"() {
    await yukle("karsilama");
    bekle((await odak()) === "Başla", "odak Başla'da değil: " + (await odak()));
    await tus("Enter");
    bekle((await odak()) === "42 ile giriş yap", "odak giriş düğmesinde değil");
    await tus("Enter");
    bekle((await cagrildi("giris.basla"))[0]?.[0].yontem === "pencere", "varsayılan giriş uygulama penceresi değil");
    bekle((await odak()) === "İptal", "bekleme ekranında odak İptal'de değil");
    await tus("Escape");
    bekle((await cagrildi("giris.iptal")).length === 1 && (await metin(".basla h1")) === "42 hesabınla giriş yap", "Esc girişi iptal etmedi");
    await tus("Enter");
    await js("sahte.giris('tamam')");
    bekle((await metin(".basla h1")) === "Hazırsın", "hazır ekranı gelmedi");
    await tus("Enter");
    bekle((await odak()) === "mesaj", "uygulamada odak yazma kutusunda değil: " + (await odak()));
  },
  async "gönderme, Shift+Enter, yeni sohbet ve akan cevap"() {
    await yukle();
    await yaz("ilk satır");
    await tus("Enter", SHIFT);
    await cdp("Input.insertText", { text: "\n" });
    await yaz("ikinci satır");
    bekle((await cagrildi("sohbet.gonder")).length === 0, "Shift+Enter gönderdi");
    await tus("Enter");
    const c = await cagrildi("sohbet.gonder");
    bekle(c.length === 1 && c[0][0].id === null && c[0][0].metin.includes("ikinci satır"), "gönderim yanlış");
    bekle((await calistir("document.getElementById('mesaj').value")) === "", "kutu boşalmadı");
    bekle((await metin(".sen"))?.includes("ilk satır"), "kullanıcı mesajı görünmüyor");
    const id = await calistir("sahte.sohbetler[0].id");
    await js(`sahte.akit('${id}', ['Merhaba ', '**dünya**'], false)`);
    bekle((await var_("button.btn kbd")) && (await metin(".md strong")) === "dünya", "akış ya da Durdur yok");
    await tus("Escape");
    bekle((await cagrildi("sohbet.durdur")).length === 1, "Esc durdurmadı");
    bekle((await metin(".yarim"))?.startsWith("Cevap durduruldu"), "durduruldu notu yok");
  },
  async "gönderim hatasında yazılan kaybolmaz"() {
    await yukle();
    await js("sahte.hatalar['sohbet.gonder'] = {tur:'sunucu', mesaj:'', yenidenDenenir:true}");
    await yaz("kaybolmasın");
    await tus("Enter");
    bekle((await calistir("document.getElementById('mesaj').value")) === "kaybolmasın", "metin silindi");
    bekle((await metin(".bos .uyari b")) === "Kulübün model sunucusu kapalı", "hata görünmüyor");
    await ac("s1");
    await tikYazi("Yeni sohbet");
    bekle((await calistir("document.getElementById('mesaj').value")) === "kaybolmasın", "taslak sohbet değişince kayboldu");
    await js("delete sahte.hatalar['sohbet.gonder']");
    await tus("Enter");
    bekle((await calistir("document.getElementById('mesaj').value")) === "" && !(await var_(".uyari")), "yeniden gönderim olmadı");
  },
  async "izin kartı: yazarken gelen karta boşluk ve Enter karar vermez, Esc ve Reddet reddeder"() {
    for (const t of ["Escape", "Reddet"]) {
      await yukle();
      await ac("s1");
      await js("document.getElementById('mesaj').focus()");
      await js("sahte.izinIste('s1')");
      bekle(await calistir("document.activeElement.classList.contains('izin')"), "odak kartta değil: " + (await odak()));
      bekle(await calistir("document.getElementById('mesaj').disabled"), "yazma kutusu açık kaldı");
      bekle((await metin(".izin"))?.includes("Bu sohbette bu komuta hep izin ver"), "hep izin düğmesi metni yanlış");
      await tus(" ");
      await tus("Enter");
      bekle((await cagrildi("izin.cevap")).length === 0, "boşluk ya da Enter karar verdi");
      bekle(!(await calistir("document.querySelector('.izin .btn.pri').disabled")) && !(await var_(".izin .devam")), "kısa komutta izin kapalı");
      if (t === "Escape") await tus("Escape");
      else {
        for (let i = 0; i < 6 && !(await odak()).startsWith("Reddet"); i++) await tus("Tab");
        await tus("Enter");
      }
      const c = await cagrildi("izin.cevap");
      bekle(c.length === 1 && c[0][0].cevap === "reddet" && !(await var_(".izin")), t + " reddetmedi");
    }
  },
  async "izin kartı: komutun tamamı görülmeden izin verilemez"() {
    const kapali = () => calistir("[...document.querySelectorAll('.izin .btn')].map(b => b.disabled).join()");
    for (const [g, y] of [[1280, 800], [720, 520]]) {
      await boyut(g, y, "acik");
      await yukle();
      await ac("s1");
      // Kart başka bölümdeyken gelirse görülmüş sayılmaz.
      await tik("#sekme-ceviri");
      await izinIste(UZUN_KOMUT);
      await tik("#sekme-sohbet");
      bekle((await kapali()) === "true,true,false", "uzun komutta izin açık: " + (await kapali()));
      bekle((await metin(".izin .devam"))?.startsWith("Komutun devamı var (31 satır)") && (await var_(".izin .devam")), "devam uyarısı yok");
      bekle(await calistir("document.querySelector('.izin pre').getBoundingClientRect().top >= document.querySelector('.kaydir').getBoundingClientRect().top - 1"), `komutun başı ekranda değil (${g})`);
      await tik(".izin .btn.pri");
      bekle((await cagrildi("izin.cevap")).length === 0, "kapalı düğme izin verdi");
      await js("document.querySelector('.izin pre').scrollTop = 1e6");
      bekle((await kapali()) === "true,true,false", "sona atlayınca izin açıldı");
      await js("document.querySelector('.izin pre').scrollTop = 0");
      await js("(async () => { const p = document.querySelector('.izin pre'); while (p.scrollTop + p.clientHeight < p.scrollHeight - 1) { p.scrollTop += p.clientHeight - 8; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 20))); } })()");
      bekle((await kapali()) === "false,false,false" && !(await var_(".izin .devam")), "sonuna kadar kaydırınca izin açılmadı: " + (await kapali()));
      await tik(".izin .btn.pri");
      bekle((await cagrildi("izin.cevap"))[0]?.[0].cevap === "birkez", "izin gitmedi");
    }
    await boyut(1280, 800, "acik");
  },
  async "izin kartı: görünmez karakterler ve uzun boşluklar belli olur"() {
    await yukle();
    await ac("s1");
    await izinIste(GIZLI_KOMUT);
    const m = await metin(".izin pre");
    for (const x of ["[11 boş satır]", "[300 boşluk]", "\\u202E", "\\u200B", "\\u00A0", "rm -rf ~/projeler"]) bekle(m.includes(x), "kartta yok: " + x);
    bekle(!/[\u202E\u200B\u00A0]/.test(m), "görünmez karakter olduğu gibi çizildi");
    bekle(await calistir("(() => { const p = document.querySelector('.izin pre'); return p.scrollHeight <= p.clientHeight || document.querySelector('.izin .btn.pri').disabled; })()"), "taşan komutta izin açık");
    await js("sahte.izinIste('s1', {tur:'klasor-disi', komut:'', yol:'/tmp/a\\u2066b'})");
    bekle(await calistir("[...document.querySelectorAll('.izin pre')].at(-1).textContent === '/tmp/a\\\\u2066b'"), "yol kaçışlanmadı");
  },
  async "gönderim hatasında Yeniden dene kutudaki mesajı gönderir"() {
    await yukle();
    await ac("s1");
    await js("sahte.hatalar['sohbet.gonder'] = {tur:'sunucu', mesaj:'', yenidenDenenir:true}; document.getElementById('mesaj').focus()");
    await yaz("yeni mesaj");
    await tus("Enter");
    bekle((await metin(".uyari p")) === "Sunucu açılınca Yeniden dene düğmesine bas.", "sunucu metni yanlış");
    await js("delete sahte.hatalar['sohbet.gonder']");
    await tikYazi("Yeniden dene");
    const c = await cagrildi("sohbet.gonder");
    bekle(c.length === 2 && c[1][0].metin === "yeni mesaj" && (await cagrildi("sohbet.yenidenDene")).length === 0, "eski mesaj yeniden gönderildi");
    // Süren turdan gelen hatada son mesaj yeniden denenir.
    await js("sahte.hataVer('s1','sunucu')");
    await tikYazi("Yeniden dene");
    bekle((await cagrildi("sohbet.yenidenDene")).length === 1, "tur hatasında yeniden denenmedi");
  },
  async "24000 karakter sınırı ve ad sınırı"() {
    await yukle();
    await yaz("a".repeat(24001));
    bekle(await calistir("document.querySelector('.gonder').disabled"), "sınır aşılınca Gönder açık");
    bekle((await metin(".yazma .model")).startsWith("Metin çok uzun: 24.001 / 24.000"), "neden yazmıyor: " + (await metin(".yazma .model")));
    await tus("Enter");
    bekle((await cagrildi("sohbet.gonder")).length === 0 && (await calistir("document.getElementById('mesaj').value.length")) === 24001, "gönderildi ya da metin kayboldu");
    await tus("Backspace");
    bekle(!(await calistir("document.querySelector('.gonder').disabled")) && (await metin(".yazma .model")) === "Bilge-9B tabanlı", "24000 karakter gönderilemiyor");
    await calistir("document.querySelector('.ad[data-id=s2]').focus()");
    await tus("F2");
    bekle(await calistir("document.querySelector('.sohbet-satiri input').maxLength === 100"), "ad sınırı 100 değil");
  },
  async "internet geri gelince kutu açılır"() {
    await yukle();
    await ac("s1");
    await js("sahte.durum({cevrimici:false}); sahte.hataVer('s1','internet')");
    bekle(await calistir("document.getElementById('mesaj').disabled"), "internet yokken kutu açık");
    await js("sahte.durum({cevrimici:true})");
    bekle(!(await calistir("document.getElementById('mesaj').disabled")), "kutu kilitli kaldı");
    bekle((await metin(".uyari p")) === "Bağlantı geldi, yeniden deneyebilirsin.", "eski uyarı metni duruyor");
  },
  async "çeviri yarımken yön değişince yazılan metin durur"() {
    await yukle();
    await tus("2", MOD);
    await yaz("Birinci cümle. İkinci cümle.");
    for (const durdur of [false, true]) {
      await tikYazi("Bilge ile çevir");
      await ceviriCevapla("First sent", false);
      if (durdur) await tikYazi("Durdur");
      await tik(".yon");
      bekle((await calistir("document.getElementById('kaynak').value")) === "Birinci cümle. İkinci cümle.", "kaynak ezildi");
      bekle((await metin("output")) === "Çeviri burada görünür", "yarım çeviri kaldı");
      await tik(".yon");
    }
  },
  async "çok derin alıntı sohbeti boşaltmaz"() {
    await yukle();
    await js(`sahte.gecmisler.s5 = []; sahte.akit('s5', ['${">".repeat(20000)} dip\\n\\nson satır'], true)`);
    await ac("s5");
    bekle((await metin(".cevap .md"))?.includes("son satır"), "cevap çizilmedi");
    bekle((await calistir("document.querySelectorAll('.md blockquote').length")) === 6, "alıntı derinliği sınırsız");
  },
  async "silme kısayolu sisteme göre yazılır"() {
    const beklenen = process.platform === "darwin" ? "⌘ ⌫" : "Del";
    await yukle();
    await tik(".sohbet-satiri .ib");
    bekle((await calistir("document.querySelectorAll('.pop kbd')[1].textContent")) === beklenen, "menüde yanlış tuş");
    await tus("Escape");
    await tik('[aria-label="Ayarlar"]');
    bekle(await calistir(`[...document.querySelectorAll('.a-satir')].some(s => s.textContent === ${JSON.stringify("Sohbeti sil" + beklenen)})`), "ayarlarda yanlış tuş");
  },
  async "kaydırma çubuğu varken mesaj sütunu yazma kutusuyla hizalı"() {
    for (const [g, y] of [[1280, 800], [720, 520]]) {
      await boyut(g, y, "acik");
      await yukle();
      // Sistem çubuğu üstte yüzen türdense de yer kaplayan bir çubukla ölç.
      await js("document.styleSheets[0].insertRule('::-webkit-scrollbar{width:12px}')");
      await js("sahte.uzunSohbet(20)");
      await ac("s5");
      const o = await calistir("(() => { const k = document.querySelector('.kaydir'), s = document.querySelector('.sutun').getBoundingClientRect(), y = document.querySelector('.yazma').getBoundingClientRect(), c = getComputedStyle(document.querySelector('.sutun')); return { cubuk: k.offsetWidth - k.clientWidth, sol: s.left + parseFloat(c.paddingLeft) - y.left, sag: s.right - parseFloat(c.paddingRight) - y.right }; })()");
      bekle(o.cubuk > 0, "kaydırma çubuğu görünmedi");
      bekle(Math.abs(o.sol) < 1 && Math.abs(o.sag) < 1, `hiza kayık (${g}): sol ${o.sol}, sağ ${o.sag}`);
    }
    await boyut(1280, 800, "acik");
  },
  async "sohbet menüsü, ad değiştirme, silme"() {
    await yukle();
    await calistir("document.querySelector('.sohbet-satiri .ib').focus()");
    await tus("Enter");
    bekle((await odak()).startsWith("Yeniden adlandır"), "menü odağı yok");
    await tus("ArrowDown");
    bekle((await odak()).startsWith("Sil"), "ok tuşu çalışmadı");
    await tus("Escape");
    bekle(!(await var_(".pop")) && (await odak()).endsWith("seçenekler"), "Esc menüyü kapatıp odağı döndürmedi");
    await calistir("document.querySelector('.ad[data-id=s2]').focus()");
    await tus("F2");
    await yaz("Yeni ad");
    await tus("Enter");
    bekle((await cagrildi("sohbet.adlandir"))[0]?.join() === "s2,Yeni ad", "ad kaydedilmedi: " + JSON.stringify(await cagrildi("sohbet.adlandir")));
    bekle((await odak()) === "Yeni ad", "odak satıra dönmedi: " + (await odak()));
    await tus("Delete");
    bekle((await odak()) === "Vazgeç", "silmede odak Vazgeç'te değil");
    await tus("Escape");
    bekle(!(await var_(".onay")) && (await cagrildi("sohbet.sil")).length === 0, "Esc silmeden vazgeçmedi");
    await tus("Delete");
    await tikYazi("Sil");
    bekle((await cagrildi("sohbet.sil"))[0]?.[0] === "s2" && !(await var_(".ad[data-id=s2]")), "silinmedi");
  },
  async "arama, sekmeler ve kısayollar"() {
    await yukle();
    await tus("k", MOD);
    await yaz("MAKEFILE");
    bekle((await calistir("document.querySelectorAll('.liste .ad').length")) === 1, "arama süzmedi");
    await tus("ArrowDown");
    bekle((await odak()) === "Makefile kuralları", "aşağı ok sonuca gitmedi");
    await tus("Escape");
    bekle((await calistir("document.querySelectorAll('.liste .ad').length")) === 7, "Esc aramayı kapatmadı");
    await calistir("document.getElementById('sekme-sohbet').focus()");
    await tus("ArrowRight");
    bekle((await var_("#kaynak")) || (await odak()) === "sekme-ceviri", "ok tuşu sekme değiştirmedi");
    await tus("1", MOD);
    bekle(await var_("#mesaj"), "Mod+1 sohbete dönmedi");
    await tus("2", MOD);
    bekle(await var_("#kaynak"), "Mod+2 çeviriye gitmedi");
    await tus(",", MOD);
    bekle(await var_(".radyo"), "Mod+, ayarları açmadı");
    await tus("Escape");
    bekle(await var_("#kaynak"), "Esc ayarlardan geri dönmedi");
    await tus("b", MOD);
    await js("sahte.yayinla({tur:'menu', komut:'kenar'})");
    bekle(!(await var_(".kenar")), "tuş ve menü birlikte gelince iki kez çalıştı");
    await tus("n", MOD);
    bekle((await metin(".alt h1")) === "Yeni sohbet", "Mod+N çalışmadı");
  },
  async "Tab sırası: üst çubuk, kenar çubuğu, ana alan; odak halkası görünür"() {
    await yukle();
    await calistir("document.activeElement.blur(); document.body.focus()");
    const gorulen = [];
    let halkasiz = [];
    for (let i = 0; i < 30; i++) {
      await tus("Tab");
      const o = await calistir("(() => { const a = document.activeElement; const bolum = a.closest('.ust') ? 'ust' : a.closest('.kenar') ? 'kenar' : a.closest('main') ? 'ana' : 'yok'; const c = getComputedStyle(a); const kutu = a.closest('.yazma, .ara'); const ok = c.outlineStyle !== 'none' || (kutu && (getComputedStyle(kutu).boxShadow !== 'none' || getComputedStyle(kutu).outlineStyle !== 'none')); return [bolum, ok, a.tagName + ' ' + a.className]; })()");
      gorulen.push(o[0]);
      if (!o[1] && o[0] !== "yok") halkasiz.push(o[2]);
    }
    const sira = [...new Set(gorulen.filter((b) => b !== "yok"))].join();
    bekle(sira.includes("ust") && sira.includes("kenar") && sira.includes("ana"), "bölümler eksik: " + sira);
    bekle(!halkasiz.length, "odak halkası yok: " + halkasiz.join(", "));
  },
  async "kaydırma: yukarıdayken çekilmez, alttayken izler; uzun sohbet takılmaz"() {
    await yukle();
    await js("sahte.uzunSohbet(200)");
    const t0 = Date.now();
    await ac("s5");
    const acilis = Date.now() - t0;
    await kare();
    const alt = () => calistir("(() => { const k = document.querySelector('.kaydir'); return k.scrollHeight - k.scrollTop - k.clientHeight; })()");
    bekle((await alt()) < 4, "açılışta en altta değil: " + (await alt()));
    await js("sahte.akit('s5', Array(20).fill('satır\\n\\n'), false)");
    bekle((await alt()) < 4, "akışı izlemedi: " + (await alt()));
    await js("document.querySelector('.kaydir').scrollTop -= 600");
    const once = await calistir("document.querySelector('.kaydir').scrollTop");
    const sure = await calistir("(async () => { const m = sahte.gecmisler.s5.at(-1); const t = performance.now(); for (let i = 0; i < 60; i++) { sahte.yayinla({tur:'ek', sohbet:'s5', mesaj:m.id, parca:m.parcalar[0].id, metin:'yeni **satır** ' + i + '\\n\\n'}); await new Promise(r => requestAnimationFrame(r)); } return performance.now() - t; })()");
    await kare();
    bekle(Math.abs((await calistir("document.querySelector('.kaydir').scrollTop")) - once) < 4, "yukarıdayken aşağı çekildi");
    bekle(await var_(".en-alta"), "En alta in düğmesi yok");
    bekle(sure < 3000 && acilis < 3000, `yavaş: açılış ${acilis} ms, 60 parça ${Math.round(sure)} ms`);
    bilgi.push(`400 mesajlı sohbet ${acilis} ms'de açıldı; 60 akış parçası ${Math.round(sure)} ms (kare başına ${(sure / 60).toFixed(1)} ms)`);
    await tik(".en-alta");
    bekle((await alt()) < 4, "düğme en alta indirmedi");
  },
  async "model çıktısı güvenli: resim, betik, javascript bağlantısı yok"() {
    await yukle();
    await ac("s3");
    bekle(!(await calistir("!!document.querySelector('.md img, .md script, .md a')")), "tehlikeli öğe oluştu");
    bekle((await metin(".md"))?.includes("<img src=x onerror=alert(1)>"), "HTML düz metin olarak görünmüyor");
    bekle((await calistir("[...document.querySelectorAll('.md .bag')].map(b => b.title)")).every((u) => /^https?:/.test(u)), "http dışı bağlantı");
    await tik(".md .bag");
    bekle((await cagrildi("ac.disari"))[0]?.[0] === "https://example.com/a_b", "bağlantı ac.disari ile açılmadı");
    bekle((await metin(".md")).includes("int *p = *q;") && (await metin(".md")).includes("snake_case_ad bozulmaz, 2 * 3 * 4"), "C yazımı bozuldu");
    bekle((await calistir("document.querySelectorAll('.md li li').length")) === 2 && (await calistir("document.querySelectorAll('.md td').length")) === 4, "liste ya da tablo yanlış");
    await tikYazi("Kopyala");
    bekle((await cagrildi("pano.yaz"))[0]?.[0].startsWith("# derle"), "kod kopyalanmadı");
  },
  async "uzun kod açılıp kapanır"() {
    await yukle();
    await ac("s4");
    bekle((await metin(".kod .daha"))?.startsWith("Tümünü göster ("), "kesme düğmesi yok");
    await tik(".kod .daha");
    bekle((await metin(".kod .daha")) === "Daralt", "açılmadı");
  },
  async "tema, klasör, çıkış"() {
    await yukle();
    await tik('[aria-label="Ayarlar"]');
    await calistir("document.querySelector('[role=radio][aria-checked=true]').focus()");
    await tus("ArrowRight");
    bekle((await cagrildi("ayar.kaydet"))[0]?.[0].tema === "acik" && (await odak()) === "Açık", "tema ok tuşuyla değişmedi: " + (await odak()));
    await tus("ArrowRight");
    bekle((await calistir("document.documentElement.dataset.tema")) === "koyu", "koyu tema uygulanmadı");
    await tikYazi("Değiştir");
    bekle((await metin(".a-satir small")) !== null && (await metin(".ayarlar")).includes("~/projeler/libft"), "klasör güncellenmedi");
    await tik('[aria-label="Çıkış yap"]');
    await tikYazi("Çıkış yap");
    bekle((await cagrildi("giris.cik")).length === 1 && (await metin(".basla h1")) === "42 hesabınla giriş yap", "çıkış olmadı");
  },
  async "çeviri: kısayol, durdurma, yön"() {
    await yukle();
    await tus("2", MOD);
    await yaz("Merhaba dünya");
    await tus("Enter", MOD);
    bekle((await cagrildi("ceviri.yap"))[0]?.[0].hedef === "en", "Mod+Enter çevirmedi");
    await ceviriCevapla("Hello", false);
    await tus("Escape");
    bekle((await cagrildi("ceviri.durdur")).length === 1 && (await metin("output")) === "Hello", "Esc durdurmadı");
    await tik(".yon");
    bekle((await metin(".dil.d1")) === "İngilizce" && (await calistir("document.getElementById('kaynak').value")) === "Merhaba dünya", "yön değişmedi ya da yarım çeviri taşındı");
    // Biten çeviri yön değişince kaynağa geçer.
    await tikYazi("Bilge ile çevir");
    await ceviriCevapla("Selam", true);
    await tik(".yon");
    bekle((await calistir("document.getElementById('kaynak').value")) === "Selam", "biten çeviri taşınmadı");
  },
  async "köprü hataları ekranı bozmaz"() {
    await yukle();
    await ac("s1");
    await js("for (const a of ['sohbet.sil','sohbet.adlandir','giris.cik','ac.klasor','pano.yaz','sohbet.ac']) sahte.hatalar[a] = {tur:'diger', mesaj:'Olmadı.'}");
    await calistir("document.querySelector('.ad[data-id=s1]').focus()");
    await tus("Delete");
    await tikYazi("Sil");
    bekle((await var_(".serit.kotu")) && (await calistir("!!document.querySelector('.onay')")), "silme hatası gösterilmedi");
    await tus("Escape");
    await ac("s2");
    bekle((await metin(".alt h1")) === "Yeni sohbet", "açılamayan sohbette kalındı");
    await tik('[aria-label="Çıkış yap"]');
    await tikYazi("Çıkış yap");
    bekle(await var_("#mesaj"), "çıkış hatasında ekran değişti");
    await js("sahte.durum({motor:'kapali', sunucu:'kapali'})");
    await yaz("x");
    bekle(await calistir("document.querySelector('.gonder').disabled"), "motor kapalıyken gönderilebiliyor");
  },
};

const bilgi = [];
if (!process.env.GORUNTU_YALNIZ) {
  await boyut(1280, 800, "acik");
  for (const [ad, akis] of Object.entries(AKISLAR)) {
    simdiki = "akış: " + ad;
    izle(simdiki);
    // Takılan bir akış bütün denemeyi kilitlemesin.
    let saat;
    const sure = new Promise((_, red) => (saat = setTimeout(() => red(new Error("20 saniyede bitmedi")), 20000)));
    try { await Promise.race([akis(), sure]); bildir(ad, true); } catch (e) { bildir(ad, false, e.message); }
    clearTimeout(saat);
  }
}
bildir("konsolda hata ya da CSP ihlali yok", !konsol.length, [...new Set(konsol)].slice(0, 20).join("\n"));
bildir("yalnız yerel dosya istendi", istenen.every((y) => y === "favicon.ico" || fs.existsSync(path.join(EKRAN, y))), istenen.filter((y) => !fs.existsSync(path.join(EKRAN, y))).join(", "));

for (const b of bilgi) console.log("BİLGİ  " + b);
for (const s of sonuc) console.log(`${s.gecti ? "GEÇTİ" : "KALDI"}  ${s.ad}${s.ayrinti && !s.gecti ? "\n" + s.ayrinti : ""}`);
const kalan = sonuc.filter((s) => !s.gecti).length;
console.log(`\n${sonuc.length - kalan}/${sonuc.length} geçti. Görüntüler: ${CIKTI}`);
const kapandi = new Promise((t) => chrome.once("exit", t));
bitir();
await kapandi;
// Chrome'un alt süreçleri bir süre daha dosya yazabiliyor; geçici klasör silinemezse sınav kalmaz.
try { fs.rmSync(profil, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 }); } catch {}
process.exit(kalan ? 1 : 0);
