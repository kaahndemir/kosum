// Koşum'un OpenCode önüne koyduğu ince katman: ad, logo, Türkçe arayüz ve çeviri sayfası.
// OpenCode'un koduna dokunmaz. Yalnız Node'un kendi modüllerini kullanır.
// 42 ile giriş yapılmadan sayfa açılmaz. Giriş bilgisi yalnız kullanıcının kendi klasöründe durur (VERI/jeton, 0600).
// Aynı bilgisayardaki başka kullanıcılar bu kapıya ulaşabilir. O yüzden ekran, araç ve model yolu ayrı ayrı parolalıdır;
// parolalar her açılışta yeniden üretilir ve yalnız kullanıcının kendi dosyalarında durur (bkz. baslat.mjs).
// Ayarlar: KAPI (8200), ARAC (8201), SUNUCU (kulübün adresi), VERI (kullanıcının klasörü),
// EKRAN_SIR, MODEL_SIR, OPENCODE_SERVER_PASSWORD (zorunlu)
import crypto from "node:crypto";
import http from "node:http"; import net from "node:net"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const D = path.dirname(fileURLToPath(import.meta.url)), KAPI = +(process.env.KAPI || 8200), ARAC = +(process.env.ARAC || 8201);
const { EKRAN_SIR, MODEL_SIR, OPENCODE_SERVER_PASSWORD: ARAC_SIR } = process.env;
if (![EKRAN_SIR, MODEL_SIR, ARAC_SIR].every((x) => x?.length >= 32)) { console.error("Parolalar yok. Ekranı baslat.mjs ile aç."); process.exit(1); }
const ARAC_YETKI = "Basic " + Buffer.from("opencode:" + ARAC_SIR).toString("base64"), CEREZ = "kosum" + KAPI;
const ozet = (x) => crypto.createHash("sha256").update(String(x ?? "")).digest(), esit = (a, b) => crypto.timingSafeEqual(ozet(a), ozet(b));
// Çerez 127.0.0.1'in bütün kapılarına gider, yani öğrenci başkasının açtığı bir kapıya girerse çerez oraya sızar.
// O yüzden çerez yalnız sayfaları açar. Asıl istekler, tarayıcının yalnız bu kapıya verdiği ikinci bir parola ister (SAYFA).
const turet = (ad) => crypto.createHmac("sha256", EKRAN_SIR).update(ad).digest("hex"), CEREZ_SIR = turet("cerez"), SAYFA = turet("sayfa");
const sayfadan = (q) => esit(q.headers["x-kosum"] ?? new URL(q.url, "http://x").searchParams.get("kosum"), SAYFA);
const PAROLA_EKLE = `<script>(()=>{const s=localStorage.getItem("kosum.s")||"",f=window.fetch,W=window.WebSocket,E=window.EventSource,o=XMLHttpRequest.prototype.open,ek=(u)=>{u=new URL(u,location.href);if(u.host===location.host)u.searchParams.set("kosum",s);return u};window.fetch=(a,b)=>{const r=new Request(a,b);if(new URL(r.url).origin!==location.origin)return f(r);r.headers.set("x-kosum",s);return f(r)};window.WebSocket=class extends W{constructor(u,p){super(ek(u),p)}};window.EventSource=class extends E{constructor(u,p){super(ek(u),p)}};XMLHttpRequest.prototype.open=function(m,u,...k){return o.call(this,m,ek(u),...k)}})()</script>`;
const ekrandan = (q) => (q.headers.cookie || "").split(/;\s*/).some((c) => c.startsWith(CEREZ + "=") && esit(c.slice(CEREZ.length + 1), CEREZ_SIR));
const SUNUCU = process.env.SUNUCU || "https://yz.derlem.org", UC = SUNUCU + "/ceviri/v1", JETON = path.join(process.env.VERI || D, "jeton");
let kim = null; try { kim = JSON.parse(fs.readFileSync(JETON, "utf8")); } catch {}
const girdi = () => !!kim && kim.bitis > Date.now() && /^[a-z0-9_-]{1,40}$/i.test(kim.login);
const cik = () => { kim = null; fs.rmSync(JETON, { force: true }); };
// Girişten sonra boş proje listesi yerine çalışma klasörünün sohbeti açılır.
const SOHBET = "/" + Buffer.from(process.cwd()).toString("base64url") + "/session";
const bekleyen = new Map(), rast = (n) => crypto.randomBytes(n).toString("base64url");
const beyaz = fs.readFileSync(path.join(D, "logo-beyaz.svg")), AD = "Koşum";
const FAVI = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#101215"/><image href="data:image/svg+xml;base64,${beyaz.toString("base64")}" x="4" y="4" width="56" height="56"/></svg>`;
const SERIT_CSS = `#kosum{position:fixed;inset:0 0 auto 0;height:40px;z-index:9999;display:flex;align-items:center;gap:20px;padding:0 16px;background:#101215;color:#fff;border-bottom:1px solid #2c2f34;font:500 13px/1 Inter,system-ui,sans-serif;box-sizing:border-box}
#kosum a{color:#c9cbd0;text-decoration:none;height:40px;display:flex;align-items:center}#kosum a:hover{color:#fff}#kosum a:focus-visible{outline:2px solid #fff;outline-offset:-2px}#kosum .ad{color:#fff;font-weight:600;gap:8px;margin-right:4px}#kosum .ad img{width:26px;height:26px}
#kosum a[aria-current]{color:#fff;box-shadow:inset 0 -2px #fff}#kosum .son{margin-left:auto;font-weight:400;font-size:12px}#kosum form{display:flex;align-items:center;gap:10px;margin:0;color:#c9cbd0}#kosum form button{font:inherit;color:#c9cbd0;background:none;border:0;padding:0;height:40px;cursor:pointer;text-decoration:underline;text-underline-offset:3px}#kosum form button:hover{color:#fff}@media(max-width:760px){#kosum .son,#kosum .ad span{display:none}}`;
// rel=external: OpenCode'un sayfa yönlendiricisi bu bağlantılara karışmasın, sayfa gerçekten açılsın.
const serit = (s) => `<nav id="kosum" aria-label="Koşum"><a class="ad" href="/" rel="external"><img src="/kosum/logo.svg" alt=""><span>${AD}</span></a><a href="/" rel="external"${s === "kod" ? ' aria-current="page"' : ""}>Sohbet</a><a href="/ceviri" rel="external"${s === "ceviri" ? ' aria-current="page"' : ""}>Çeviri</a><a class="son" href="https://bilge.gov.tr/license" target="_blank" rel="noreferrer">Bilge ile geliştirilmiştir. Yanlış cevap verebilir, kişisel bilgi yazma.</a>${girdi() ? `<form method="post" action="/giris/cik"><span>${kim.login}</span><button>Çık</button></form>` : ""}</nav>`;
const HATA = { kampus: "Bu ekran 42 İstanbul öğrencileri için. Hesabının ana kampüsü 42 İstanbul görünmüyor.", iptal: "Giriş tamamlanmadı. Yeniden dene.", 42: "42 şu an cevap vermedi. Biraz sonra yeniden dene.", sure: "Giriş süresi doldu. Yeniden dene.", sunucu: "Kulübün sunucusuna ulaşılamadı. Biraz sonra yeniden dene." };
const GIRIS = (h) => `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Giriş · ${AD}</title><link rel="icon" href="/kosum/simge.svg"><style>
*{box-sizing:border-box}html,body{height:100%;margin:0}body{background:#101215;color:#fff;font:400 16px/1.55 Inter,system-ui,sans-serif;display:grid;place-items:center;padding:16px}main{width:100%;max-width:340px}img{width:72px;height:72px;display:block;margin-left:-6px}h1{font-size:30px;line-height:1.2;letter-spacing:-.02em;font-weight:600;margin:16px 0 8px}p{margin:0 0 20px;color:#c9cbd0}p.hata{color:#fff;border:1px solid #55585e;border-radius:4px;padding:10px 12px;font-size:14px}
a.ana{display:flex;align-items:center;justify-content:center;height:40px;background:#fff;color:#101215;text-decoration:none;font-weight:600;font-size:15px;border-radius:4px}a.ana:hover{background:#e4e5e7}a.ana:focus-visible{outline:2px solid #fff;outline-offset:3px}small{display:block;margin-top:16px;font-size:13px;color:#a3a6ac}</style></head><body><main><img src="/kosum/logo.svg" alt=""><h1>${AD}</h1><p>Türk yapay zekâ modelleriyle sohbet et, çeviri yap. İlk modelimiz Bilge.</p>${HATA[h] ? `<p class="hata" role="alert">${HATA[h]}</p>` : ""}<a class="ana" href="/giris/basla">42 ile giriş yap</a><small>42 profilinden yalnız kullanıcı adın ve kampüsün kullanılır. Yazdıkların sunucuda saklanmaz.</small><small>42 İstanbul Yapay Zekâ Kulübü</small></main></body></html>`;
const CEVIRI = () => `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Çeviri · ${AD}</title><link rel="icon" href="/kosum/simge.svg"><style>
*{box-sizing:border-box}html,body{height:100%;margin:0}body{background:#101215;color:#fff;font:400 16px/1.55 Inter,system-ui,sans-serif;padding-top:40px;display:flex;flex-direction:column}${SERIT_CSS}
.ust{display:flex;align-items:center;gap:12px;height:44px;padding:0 16px;border-bottom:1px solid #2c2f34;font-size:14px}.ust b{font-weight:600;min-width:72px}.ust b:nth-of-type(2){min-width:72px}
button{font:500 14px/1 inherit;font-family:inherit;color:#fff;background:none;border:1px solid #55585e;height:30px;padding:0 12px;cursor:pointer;border-radius:4px}button:hover{border-color:#fff}button:focus-visible,textarea:focus-visible{outline:2px solid #fff;outline-offset:-2px}button[disabled]{opacity:.5;cursor:default}.ana{background:#fff;color:#101215;border-color:#fff;margin-left:auto}
main{flex:1;display:grid;grid-template-columns:1fr 1fr;min-height:0}textarea,output{font:inherit;color:inherit;background:none;border:0;padding:16px;width:100%;height:100%;resize:none;overflow:auto;white-space:pre-wrap;display:block}textarea::placeholder{color:#a3a6ac}main>*+*{border-left:1px solid #2c2f34}
footer{display:flex;gap:16px;align-items:center;height:44px;padding:0 16px;border-top:1px solid #2c2f34;font-size:13px;color:#c9cbd0}footer button{margin-left:auto}@media(max-width:760px){main{grid-template-columns:1fr;grid-template-rows:1fr 1fr}main>*+*{border-left:0;border-top:1px solid #2c2f34}}</style></head><body>${serit("ceviri")}
<div class="ust"><b id="k">Türkçe</b><button id="d" type="button">Yönü değiştir</button><b id="h">İngilizce</b><button class="ana" id="c" type="button">Çevir</button></div>
<main><textarea id="g" aria-label="Çevrilecek metin" placeholder="Metni buraya yaz ya da yapıştır" maxlength="4000" autofocus></textarea><output id="s" aria-live="polite"></output></main>
<footer><span id="n">0 / 4000</span><span id="m"></span><button id="y" type="button" disabled>Çeviriyi kopyala</button></footer>
${PAROLA_EKLE}<script>setInterval(()=>fetch("/kosum/logo.svg"),3e5);{const s=sessionStorage.getItem("kosum.son");if(s&&s[0]==="/"&&s[1]!=="/")document.querySelector('#kosum a[href="/"]:not(.ad)').href=s}const $=i=>document.getElementById(i);let tr=true,is=null;$("g").oninput=()=>$("n").textContent=$("g").value.length+" / 4000";
fetch("/ceviri/model").then(r=>r.json()).then(j=>$("m").textContent=j.ad).catch(()=>$("m").textContent="Modele ulaşılamıyor");
$("d").onclick=()=>{tr=!tr;$("k").textContent=tr?"Türkçe":"İngilizce";$("h").textContent=tr?"İngilizce":"Türkçe";const o=$("s").textContent;if(o){$("g").value=o;$("s").textContent="";$("g").oninput()}};
$("c").onclick=async()=>{const t=$("g").value.trim();if(!t)return $("g").focus();is?.abort();is=new AbortController();$("c").disabled=true;$("c").textContent="Çevriliyor";$("s").textContent="";$("y").disabled=true;
try{const r=await fetch("/ceviri/yap",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({metin:t,hedef:tr?"en":"tr"}),signal:is.signal});if(!r.ok)throw 0;const o=r.body.pipeThrough(new TextDecoderStream()).getReader();for(;;){const{done,value}=await o.read();if(done)break;$("s").textContent+=value}if(!$("s").textContent)throw 0;$("y").disabled=false}catch{$("s").textContent="Çeviri yapılamadı. Model açık mı, kontrol edip tekrar dene."}$("c").disabled=false;$("c").textContent="Çevir"};
$("g").onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==="Enter")$("c").click()};$("y").onclick=async()=>{await navigator.clipboard.writeText($("s").textContent);$("y").textContent="Kopyalandı";setTimeout(()=>$("y").textContent="Çeviriyi kopyala",1500)}</script></body></html>`;
const EK = `<style>${SERIT_CSS}body{padding-top:40px!important}#root{height:calc(100dvh - 40px)!important;min-height:0!important}svg[viewBox="0 0 720 129"]{visibility:hidden}div:has(>svg[viewBox="0 0 720 129"]){background:url(/kosum/logo.svg) center 0/auto 92px no-repeat}</style><script>addEventListener("pagehide",()=>sessionStorage.setItem("kosum.son",location.pathname+location.search));try{localStorage.getItem("opencode.global.dat:language")||localStorage.setItem("opencode.global.dat:language",JSON.stringify({locale:"tr"}))}catch{}new MutationObserver(()=>{if(document.title!=="${AD}")document.title="${AD}"}).observe(document.head,{childList:true,subtree:true,characterData:true})</script>`;
const yolla = (r, kod, tip, g) => { r.writeHead(kod, { "content-type": tip, "cache-control": "no-store" }); r.end(g); };
const basliklar = () => ({ authorization: "Bearer " + (kim?.jeton || ""), "content-type": "application/json" });
const git = (r, yer) => { r.writeHead(302, { location: yer, "cache-control": "no-store" }); r.end(); };
async function girisDonus(q, r) {
  const a = new URL(q.url, "http://x").searchParams, b = bekleyen.get(a.get("durum")); bekleyen.delete(a.get("durum"));
  if (!b || b.t < Date.now()) return git(r, "/giris?h=sure"); if (!a.get("kod")) return git(r, "/giris?h=" + (["iptal", "kampus"].includes(a.get("hata")) ? a.get("hata") : "42"));
  let c; try { c = await fetch(SUNUCU + "/jeton", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kod: a.get("kod"), dogrula: b.v }), signal: AbortSignal.timeout(15e3) }); } catch { return git(r, "/giris?h=sunucu"); }
  if (!c.ok) return git(r, "/giris?h=sure"); kim = await c.json(); fs.rmSync(JETON, { force: true }); fs.writeFileSync(JETON, JSON.stringify(kim), { mode: 0o600 }); git(r, "/");
}
// Kod aracının model istekleri buradan geçer, girişi yapan kişinin jetonu burada eklenir.
async function modelIstek(q, r, yol) {
  const k = new AbortController(); r.on("close", () => k.abort()); const p = []; for await (const x of q) p.push(x);
  const c = await fetch(SUNUCU + "/v1" + yol, { method: q.method, headers: basliklar(), body: q.method === "POST" ? Buffer.concat(p) : undefined, signal: k.signal });
  if (c.status === 401) cik(); r.writeHead(c.status, { "content-type": c.headers.get("content-type") || "application/json", "cache-control": "no-store" });
  for await (const x of c.body) r.write(x); r.end();
}
async function cevir(q, r) {
  let g = ""; for await (const p of q) { g += p; if (g.length > 40000) return yolla(r, 413, "text/plain", "cok uzun"); }
  let metin, hedef; try { ({ metin, hedef } = JSON.parse(g)); } catch { return yolla(r, 400, "text/plain", "hatali istek"); }
  if (typeof metin !== "string" || !metin.trim() || metin.length > 4000) return yolla(r, 400, "text/plain", "hatali metin");
  const k = new AbortController(); r.on("close", () => k.abort());
  // Çeviri modelinin kartındaki istem biçimi; paragraflar ayrı ayrı çevrilir.
  let basladi = false;
  for (const par of metin.split(/(\n+)/)) {
    if (!par.trim()) { if (basladi) r.write(par); continue; }
    const c = await fetch(UC + "/chat/completions", { method: "POST", headers: basliklar(), signal: k.signal, body: JSON.stringify({ stream: true, temperature: 0, repeat_penalty: 1, max_tokens: 1500, messages: [{ role: "system", content: "You are a helpful assistant." }, { role: "user", content: `Translate the following segment into ${hedef === "tr" ? "Turkish" : "English"}, without additional explanation.\n\n${par}` }] }) });
    if (c.status === 401) cik(); if (!c.ok) throw new Error("model " + c.status);
    if (!basladi) { r.writeHead(200, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }); basladi = true; }
    let a = ""; const co = new TextDecoder();
    for await (const p of c.body) { a += co.decode(p, { stream: true }); const s = a.split("\n"); a = s.pop(); for (const x of s) if (x.startsWith("data: {")) { const t = JSON.parse(x.slice(6)).choices?.[0]?.delta?.content; if (t) r.write(t); } }
  }
  r.end();
}
// Yalnız bu ekranın kendi istekleri geçer. Başka bir site öğrencinin tarayıcısı üzerinden araca ulaşamaz.
const EV = ["127.0.0.1:" + KAPI, "localhost:" + KAPI];
const bizden = (q) => EV.includes(q.headers.host) && (!q.headers.origin || EV.some((e) => q.headers.origin === "http://" + e)) && !["cross-site", "same-site"].includes(q.headers["sec-fetch-site"] === "cross-site" && q.method === "GET" && q.headers["sec-fetch-mode"] === "navigate" ? "" : q.headers["sec-fetch-site"]);
// Açık sekme yokken ekranın kendini kapatabilmesi için açık bağlantılar sayılır (bkz. baslat.mjs).
let acikSayi = 0, sonAn = Date.now(); const say = (x) => { acikSayi++; x.on("close", () => { acikSayi--; sonAn = Date.now(); }); };
export const bosta = () => (acikSayi ? 0 : Date.now() - sonAn);
export const cevap = (n) => crypto.createHmac("sha256", EKRAN_SIR).update(n).digest("hex");
const ayikla = (u) => { const x = new URL(u, "http://x"); if (!x.searchParams.has("kosum")) return u; x.searchParams.delete("kosum"); return x.pathname + x.search; };
const s = http.createServer(async (q, r) => {
  say(r);
  if (!bizden(q)) return yolla(r, 403, "text/plain; charset=utf-8", "Bu istek Koşum'dan gelmiyor.");
  let y; try { y = new URL(q.url, "http://x").pathname; } catch { return yolla(r, 400, "text/plain; charset=utf-8", "Hatalı istek."); }
  try {
    // Aracın model istekleri çerez taşımaz, kendi parolasıyla gelir.
    if (y.startsWith("/model/v1/")) return !esit(q.headers.authorization, "Bearer " + MODEL_SIR) ? yolla(r, 403, "text/plain", "yetki yok") : girdi() ? await modelIstek(q, r, y.slice(9)) : yolla(r, 401, "application/json", '{"error":{"message":"42 ile giriş gerekli"}}');
    // İkinci açılış, kapıdakinin gerçekten bu ekran olduğunu parolayı göndermeden anlar.
    const n = /^\/kim\/([0-9a-f]{32})$/.exec(y); if (n) return yolla(r, 200, "text/plain", cevap(n[1]));
    if (y === "/ac" && q.method === "GET" && esit(new URL(q.url, "http://x").searchParams.get("k"), EKRAN_SIR)) { r.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer", "set-cookie": `${CEREZ}=${CEREZ_SIR}; Path=/; HttpOnly; SameSite=Lax` }); return r.end(`<!doctype html><meta charset="utf-8"><title>${AD}</title><body style="background:#101215"><script>localStorage.setItem("kosum.s","${SAYFA}");location.replace("/")</script>`); }
    if (!ekrandan(q)) return yolla(r, 403, "text/plain; charset=utf-8", 'Bu ekranı uygulama menüsünden "Koşum" ile aç.');
    if (["/kapat", "/ceviri/yap", "/ceviri/model"].includes(y) && !sayfadan(q)) return yolla(r, 403, "text/plain", "yetki yok");
    if (y === "/kapat" && q.method === "POST") { yolla(r, 200, "text/plain", "tamam"); return setTimeout(() => process.emit("ekrani-kapat"), 50); }
    if (y === "/kosum/logo.svg") return yolla(r, 200, "image/svg+xml", beyaz);
    if (y === "/kosum/simge.svg") return yolla(r, 200, "image/svg+xml", FAVI);
    if (y === "/giris") return girdi() ? git(r, "/") : yolla(r, 200, "text/html; charset=utf-8", GIRIS(new URL(q.url, "http://x").searchParams.get("h")));
    if (y === "/giris/basla") { for (const [a, b] of bekleyen) if (b.t < Date.now()) bekleyen.delete(a); const v = rast(32), d = rast(18); bekleyen.set(d, { v, t: Date.now() + 600e3 }); return git(r, SUNUCU + "/giris?" + new URLSearchParams({ kapi: KAPI, ozet: crypto.createHash("sha256").update(v).digest("base64url"), durum: d })); }
    if (y === "/giris/donus") return await girisDonus(q, r);
    if (y === "/giris/cik" && q.method === "POST") { cik(); return git(r, "/giris"); }
    if (!girdi()) return q.method === "GET" && /text\/html/.test(q.headers.accept || "") ? git(r, "/giris") : yolla(r, 401, "application/json", '{"error":{"message":"42 ile giriş gerekli"}}');
    if (y === "/" && q.method === "GET") return git(r, SOHBET);
    if (y === "/ceviri") return yolla(r, 200, "text/html; charset=utf-8", CEVIRI());
    if (y === "/ceviri/model") { const c = await fetch(UC + "/models", { headers: basliklar() }); if (c.status === 401) cik(); const j = await c.json(); return yolla(r, 200, "application/json", JSON.stringify({ ad: "Model: " + j.data[0].id })); }
    if (y === "/ceviri/yap" && q.method === "POST") return await cevir(q, r);
  } catch (e) { if (e.name !== "AbortError") console.error(String(e)); return r.headersSent ? r.end() : yolla(r, 502, "text/plain", "modele ulasilamadi"); }
  // Parolasız yalnız sayfanın kendisi ve görsel parçaları alınır; veri dönen ya da iş yapan her yol parola ister.
  const tam = sayfadan(q); if (!tam && q.method !== "GET") return yolla(r, 403, "text/plain", "yetki yok");
  const h = { ...q.headers, host: "127.0.0.1:" + ARAC, "accept-encoding": "identity", authorization: ARAC_YETKI }; delete h.cookie; delete h["x-kosum"]; if (h.origin) h.origin = "http://127.0.0.1:" + ARAC;
  const u = http.request({ host: "127.0.0.1", port: ARAC, path: ayikla(q.url), method: q.method, headers: h }, (c) => {
    if (!tam && !/^(text\/(html|css|javascript)|application\/(javascript|wasm|manifest\+json)|image\/|font\/|audio\/)/.test(c.headers["content-type"] || "")) { c.destroy(); return yolla(r, 403, "text/plain", "yetki yok"); }
    if (!/text\/html/.test(c.headers["content-type"] || "")) { r.writeHead(c.statusCode, c.headers); return c.pipe(r); }
    let b = ""; c.setEncoding("utf8"); c.on("data", (p) => (b += p)); c.on("end", () => {
      const bas = { ...c.headers }; delete bas["content-length"]; delete bas["content-security-policy"];
      b = b.replace(/<link rel="(?:shortcut )?icon"[^>]*>/g, "").replace(/<title>.*?<\/title>/, `<title>${AD}</title><link rel="icon" href="/kosum/simge.svg">`).replace("<head>", "<head>" + PAROLA_EKLE + EK).replace(/<body([^>]*)>/, (m) => m + serit("kod"));
      r.writeHead(c.statusCode, bas); r.end(b); });
  });
  u.on("error", () => (r.headersSent ? r.end() : yolla(r, 502, "text/plain; charset=utf-8", "Kod aracı kapalı."))); q.pipe(u); r.on("close", () => u.destroy());
});
s.on("upgrade", (q, sk, bas) => { if (!bizden(q) || !ekrandan(q) || !sayfadan(q) || !girdi()) return sk.destroy(); say(sk); const u = net.connect(ARAC, "127.0.0.1", () => { u.write(`${q.method} ${ayikla(q.url)} HTTP/1.1\r\n` + Object.entries({ ...q.headers, cookie: "", authorization: ARAC_YETKI, host: "127.0.0.1:" + ARAC, ...(q.headers.origin ? { origin: "http://127.0.0.1:" + ARAC } : {}) }).map(([a, b]) => `${a}: ${b}\r\n`).join("") + "\r\n"); u.write(bas); u.pipe(sk); sk.pipe(u); }); u.on("error", () => sk.destroy()); sk.on("error", () => u.destroy()); });
export const hazir = new Promise((tamam, olmadi) => { s.on("error", olmadi); s.listen(KAPI, "127.0.0.1", () => { console.log("http://127.0.0.1:" + KAPI); tamam(); }); });
