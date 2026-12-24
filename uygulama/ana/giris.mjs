// 42 girişi: kısa ömürlü bir dönüş dinleyicisi açılır, giriş uygulamanın penceresinde ya da sistem tarayıcısında yapılır.
import http from "node:http"; import crypto from "node:crypto";
import { SUNUCU, AD, jetonYaz, resimYaz, gunluk } from "./ortak.mjs";

const rast = (n) => crypto.randomBytes(n).toString("base64url");
const ozet = (x) => crypto.createHash("sha256").update(String(x ?? "")).digest();

// Profil fotoğrafı yalnız 42'nin görsel sunucusundan, en çok 2 MB ve yalnız resim türünde alınır.
export async function resimIndir(adres) {
  try {
    const u = new URL(adres);
    if (u.protocol !== "https:" || u.hostname !== "cdn.intra.42.fr") return null;
    const c = await fetch(u, { redirect: "error", signal: AbortSignal.timeout(10e3) });
    const tur = (c.headers.get("content-type") || "").split(";")[0].trim();
    if (!c.ok || !/^image\/(jpeg|png|gif|webp)$/.test(tur)) return null;
    const p = [];
    let boy = 0;
    for await (const x of c.body) { boy += x.length; if (boy > 2e6) return null; p.push(x); }
    return `data:${tur};base64,${Buffer.concat(p).toString("base64")}`;
  } catch { return null; }
}

export async function girisBaslat({ yontem, kabuk, sonuc }) {
  const dogrula = rast(32), durum = rast(18);
  let pencere = null, bitti = false, kapi = 0;
  const sayfa = (r, kod, mesaj) => {
    r.writeHead(kod, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'", connection: "close" });
    r.end(`<!doctype html><html lang="tr"><meta charset="utf-8"><title>${AD}</title><body style="font:16px/1.5 system-ui,sans-serif;text-align:center;padding:64px 16px;color-scheme:light dark"><p>${mesaj}</p>`);
  };
  const bitir = (s) => {
    if (bitti) return;
    bitti = true;
    clearTimeout(sure);
    dinleyici.close();
    setTimeout(() => dinleyici.closeAllConnections(), 1000).unref();
    pencere?.kapat();
    if (s) sonuc(s);
  };
  let kullanildi = false;
  const dinleyici = http.createServer(async (q, r) => {
    const u = new URL(q.url, "http://127.0.0.1");
    if (q.method !== "GET" || q.headers.host !== "127.0.0.1:" + kapi || u.pathname !== "/giris/donus") return sayfa(r, 404, "Yok.");
    if (kullanildi || !crypto.timingSafeEqual(ozet(u.searchParams.get("durum")), ozet(durum))) return sayfa(r, 400, "Bu giriş geçerli değil. Girişi Koşum'dan yeniden başlat.");
    kullanildi = true;
    const son = (s, mesaj) => { sayfa(r, 200, mesaj); r.on("finish", () => bitir(s)); };
    const kod = u.searchParams.get("kod");
    if (!kod) { const h = u.searchParams.get("hata"); return son(["iptal", "kampus"].includes(h) ? h : "42", "Giriş tamamlanmadı. Koşum'a dönebilirsin."); }
    let k;
    try {
      const c = await fetch(SUNUCU + "/jeton", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kod, dogrula }), signal: AbortSignal.timeout(15e3) });
      if (!c.ok) return son("sure", "Giriş süresi doldu. Koşum'dan yeniden dene.");
      k = await c.json();
      if (typeof k.jeton !== "string" || !/^[a-z0-9_-]{1,40}$/i.test(k.login || "")) throw new Error("beklenmeyen cevap");
    } catch (e) { gunluk("giris", "jeton alınamadı: " + e.name); return son("sunucu", "Kulübün sunucusuna ulaşılamadı. Koşum'dan yeniden dene."); }
    if (bitti) return sayfa(r, 400, "Giriş iptal edilmiş.");
    const resim = k.resim ? await (kabuk.resimIndir || resimIndir)(k.resim) : null;
    if (bitti) return sayfa(r, 400, "Giriş iptal edilmiş.");
    jetonYaz({ jeton: k.jeton, login: k.login, resim: k.resim || null, bitis: k.bitis });
    if (resim) resimYaz(resim);
    son("tamam", "Giriş tamam. Koşum'a dönebilirsin.");
  });
  await new Promise((tamam, olmadi) => { dinleyici.once("error", olmadi); dinleyici.listen(0, "127.0.0.1", tamam); });
  kapi = dinleyici.address().port;
  const sure = setTimeout(() => bitir("sure"), 600e3);
  sure.unref?.();
  const baglanti = SUNUCU + "/giris?" + new URLSearchParams({ kapi, ozet: crypto.createHash("sha256").update(dogrula).digest("base64url"), durum });
  // Sunucu kapalıysa kullanıcı boş sayfayla beklemesin.
  fetch(SUNUCU + "/saglik", { signal: AbortSignal.timeout(8000) }).catch(() => { if (!kullanildi) bitir("sunucu"); }).then(() => {});
  if (yontem === "tarayici") await kabuk.disariAc(baglanti);
  else pencere = kabuk.girisPenceresi(baglanti, { kapandi: () => { pencere = null; if (!kullanildi) bitir("iptal"); }, yuklenemedi: () => { if (!kullanildi) bitir("sunucu"); } });
  // Sessiz iptal: yeni bir giriş başlatılırken eskisi olay göndermeden kapanır.
  return { baglanti, iptal: () => bitir("iptal"), birak: () => bitir(null) };
}
