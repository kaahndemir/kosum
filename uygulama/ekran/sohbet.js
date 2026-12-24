// Konuşma: mesajlar, araç adımları, izin kartı, hata. Yalnız değişen parça yeniden çizilir.
import { h, doldur, duyur, odakKoru } from "./dom.js";
import { ikon, merakli } from "./ikon.js";
import { S, cagir, basarisiz, ciz, cizen, calisiyorMu } from "./durum.js";
import { yazma } from "./yazma.js";
import { gonder, yenidenDene, yeniSohbet, girisBasla, girisIptal } from "./eylem.js";
import { markdownYaz } from "./markdown.js";
import { ORNEKLER, NOT, EV_UYARISI, hataMetni } from "./metin.js";

let gorunum, kaydir, sutun, mesajKabi, kuyruk, bos, bosIc, yazmaYeri, dokIc, enAlta, kutu, evUyarisi;
let yapisik = true, sonKonum = 0, gosterilen;
const onbellek = new Map(); // mesaj kimliği -> {el, govde, parcalar, imza}
const akanlar = new Set();
const sorulan = new Set();
const okunan = new Set(); // komutunun tamamı görülen izinler

const dibe = () => { kaydir.scrollTop = kaydir.scrollHeight; sonKonum = kaydir.scrollTop; };
const enAltaGuncelle = () => { enAlta.hidden = yapisik || kaydir.hidden; };

export function sohbetKur() {
  mesajKabi = h("div", { "aria-live": "off" });
  kuyruk = h("div");
  sutun = h("div", { class: "sutun" }, mesajKabi, kuyruk);
  kaydir = h("div", { class: "kaydir", role: "log", "aria-live": "off", "aria-label": "Konuşma", tabIndex: 0, onscroll: () => {
    const uzak = kaydir.scrollHeight - kaydir.scrollTop - kaydir.clientHeight;
    if (uzak < 48) yapisik = true;
    else if (kaydir.scrollTop < sonKonum) yapisik = false;
    sonKonum = kaydir.scrollTop;
    enAltaGuncelle();
  } }, sutun);
  yazmaYeri = h("div");
  evUyarisi = h("p", { class: "ev-uyarisi" }, ikon("uyari"), EV_UYARISI);
  bosIc = h("div", { class: "ic" },
    h("h2", null, merakli(), "Bugün ne üzerinde çalışıyorsun?"),
    yazmaYeri, evUyarisi,
    h("ul", { class: "ornekler", "aria-label": "Örnek sorular" }, ORNEKLER.map(([i, t]) =>
      h("li", null, h("button", { type: "button", onclick: () => yazma.yaz(t) }, ikon(i), h("span", null, t))))));
  bos = h("div", { class: "bos" }, bosIc);
  dokIc = h("div", { class: "ic" });
  const altIc = h("div", { class: "alt-ic" }, dokIc, h("p", { class: "not" }, NOT));
  enAlta = h("button", { class: "btn en-alta", type: "button", hidden: true, onclick: () => { yapisik = true; dibe(); enAltaGuncelle(); } }, ikon("asagi"), "En alta in");
  kutu = yazma.kur();
  gorunum = h("section", { class: "gorunum", id: "g-sohbet", role: "tabpanel", "aria-label": "Sohbet" },
    kaydir, bos, h("div", { class: "alt-dok" }, enAlta, altIc));
  addEventListener("kosum:dibe", () => { yapisik = true; });
  new ResizeObserver(() => { if (yapisik && !kaydir.hidden) dibe(); }).observe(kaydir);
  cizen("sohbet", sohbetCiz);
  return gorunum;
}

function yerlestir(bosMu) {
  const hedef = bosMu ? yazmaYeri : dokIc;
  if (kutu.parentNode === hedef) return;
  const odakli = kutu.contains(document.activeElement);
  hedef.append(kutu);
  yazma.boyla();
  if (odakli) yazma.odaklan();
}

function sohbetCiz() {
  gorunum.hidden = S.gorunum !== "sohbet";
  if (gosterilen !== S.aktif) {
    gosterilen = S.aktif;
    onbellek.clear();
    akanlar.clear();
    doldur(mesajKabi);
    doldur(kuyruk);
    kuyruk.imza = null;
    yapisik = true;
  }
  const bosMu = S.aktif === null && !S.mesajlar.length;
  bos.hidden = !bosMu;
  kaydir.hidden = bosMu;
  evUyarisi.hidden = !S.durum?.ayar.evKlasoru;
  yerlestir(bosMu);
  if (gorunum.hidden) return;
  if (bosMu) {
    // Yeni sohbette gönderim hatası kutunun üstünde görünür.
    let yer = bosIc.querySelector(".bos-hata");
    if (!yer) { yer = h("div", { class: "bos-hata" }); yazmaYeri.before(yer); }
    kuyrukCiz(yer);
    enAltaGuncelle();
    return;
  }
  bosIc.querySelector(".bos-hata")?.remove();
  mesajlariCiz();
  kuyrukCiz(kuyruk);
  if (yapisik) dibe();
  enAltaGuncelle();
}

// Çocukları verilen sıraya getirir; yerinde duran öğeye dokunmaz (odak ve açık durum korunur).
function diz(kap, dugumler) {
  dugumler.forEach((d, i) => { if (kap.children[i] !== d) kap.insertBefore(d, kap.children[i] || null); });
  while (kap.children.length > dugumler.length) kap.lastElementChild.remove();
}

function mesajlariCiz() {
  const calisiyor = calisiyorMu();
  const son = S.mesajlar.at(-1);
  const dugumler = S.mesajlar.map((m, i) => {
    let k = onbellek.get(m.id);
    if (!k) {
      k = m.kim === "sen"
        ? { el: h("div", { class: "sen" }) }
        : { el: h("article", { class: "cevap", "aria-label": "Bilge'nin cevabı" }), govde: h("div"), alt: h("div"), parcalar: new Map() };
      if (k.govde) k.el.append(h("div", { class: "cevap-basi" }, "Bilge"), k.govde, k.alt);
      onbellek.set(m.id, k);
    }
    k.el.classList.toggle("eski", i < S.mesajlar.length - 8);
    const tekrar = m === son && !calisiyor && !S.hata && ["durduruldu", "kesildi", "yarida", "hata"].includes(m.durum);
    const hataBlogu = m === son && m.durum === "hata" && !!S.hata;
    if (m.kim === "model") k.el.hidden = hataBlogu && !m.parcalar.length;
    const imza = `${m.durum}/${m.surum || 0}/${tekrar}/${hataBlogu}`;
    if (k.kaynak !== m || k.imza !== imza) {
      k.kaynak = m;
      k.imza = imza;
      if (m.kim === "sen") k.el.textContent = m.parcalar.map((p) => p.metin || "").join("");
      else cevapCiz(k, m, tekrar, hataBlogu);
    }
    return k.el;
  });
  diz(mesajKabi, dugumler);
}

function cevapCiz(k, m, tekrar, hataBlogu) {
  const akiyor = m.durum === "akiyor";
  const dizi = [];
  let adimlar = null;
  m.parcalar.forEach((p, i) => {
    let e = k.parcalar.get(p.id);
    if (p.tur === "arac") {
      if (!e) k.parcalar.set(p.id, (e = adimKur()));
      adimCiz(e, p);
      if (!adimlar) {
        const anahtar = "grup:" + p.id;
        adimlar = { el: k.parcalar.get(anahtar) || h("div", { class: "adimlar" }), adimlar: [] };
        k.parcalar.set(anahtar, adimlar.el);
        dizi.push(adimlar);
      }
      adimlar.adimlar.push(e.el);
      return;
    }
    adimlar = null;
    if (p.tur === "metin") {
      if (!p.metin) return;
      if (!e) k.parcalar.set(p.id, (e = h("div", { class: "md" })));
      e.classList.toggle("akiyor", akiyor && i === m.parcalar.length - 1);
      markdownYaz(e, p.metin, akiyor);
    } else if (p.tur === "dusunce") {
      if (!p.metin) return;
      if (!e) k.parcalar.set(p.id, (e = h("details", { class: "dusunce" }, h("summary", null, "Düşünme adımları"), h("div"))));
      e.lastChild.textContent = p.metin;
    } else if (p.tur === "ozet") {
      if (!e) k.parcalar.set(p.id, (e = h("p", { class: "ozet" }, "Önceki konuşma özetlendi")));
    } else return;
    dizi.push({ el: e });
  });
  for (const d of dizi) if (d.adimlar) diz(d.el, d.adimlar);
  diz(k.govde, dizi.map((d) => d.el));

  const sonParca = m.parcalar.at(-1);
  const bekliyor = akiyor && !S.izinler.length && !(sonParca?.tur === "metin" && sonParca.metin) && !(sonParca?.tur === "arac" && sonParca.durum === "calisiyor");
  const notu = !hataBlogu && { durduruldu: "Cevap durduruldu.", kesildi: "Cevap yarıda kesildi.", yarida: "Bu cevap yarım kaldı.", hata: "Cevap tamamlanamadı." }[m.durum];
  doldur(k.alt,
    bekliyor && h("p", { class: "yaziyor" }, h("span", { class: "spin" }), "Bilge yazıyor"),
    notu && h("p", { class: "yarim" }, notu, tekrar && h("button", { class: "btn kucuk", type: "button", onclick: yenidenDene }, "Yeniden dene")));

  // Ekran okuyucu parçaları değil, biten cevabı duyar.
  if (akiyor) akanlar.add(m.id);
  else if (akanlar.delete(m.id)) duyur("Bilge cevapladı. " + k.govde.textContent.slice(0, 600));
}

const EYLEM = {
  "dosya-yaz": ["Dosya yazıyor", "Dosya yazdı", "dosya"],
  "dosya-duzenle": ["Dosya düzenliyor", "Dosya düzenledi", "kalem"],
  "dosya-oku": ["Dosya okuyor", "Dosya okudu", "dosya"],
  komut: ["Komut çalıştırıyor", "Komut çalıştırdı", "komut"],
  diger: ["Araç kullanıyor", "Araç kullandı", "ayar"],
};

function adimKur() {
  const ozet = h("summary");
  const el = h("details", null, ozet);
  const k = { el, ozet, elle: false };
  ozet.addEventListener("click", () => (k.elle = true));
  return k;
}

function adimCiz(k, p) {
  const imza = JSON.stringify([p.durum, p.hedef, p.kod, p.girdi?.length, p.cikti?.length]);
  if (k.imza === imza) return;
  k.imza = imza;
  const [suruyor, bitti, simge] = EYLEM[p.arac] || EYLEM.diger;
  const hata = p.durum === "hata" || (p.durum === "bitti" && p.arac === "komut" && p.kod !== null && p.kod !== 0);
  const satir = p.arac === "dosya-yaz" && p.girdi ? p.girdi.replace(/\n$/, "").split("\n").length + " satır" : null;
  const sonuc = {
    bekliyor: "bekliyor",
    calisiyor: "",
    bitti: p.arac === "komut" ? (hata ? `hata kodu ${p.kod}` : "başarılı") : satir || "tamam",
    hata: p.kod ? `hata kodu ${p.kod}` : "başarısız",
    reddedildi: "reddedildi",
    yarida: "yarıda kaldı",
  }[p.durum] ?? "";
  const eylem = p.durum === "bitti" || hata ? bitti : p.durum === "calisiyor" || p.durum === "bekliyor" ? suruyor : p.arac === "komut" ? "Komut" : "Dosya";
  doldur(k.ozet, ikon(simge), h("span", { class: "eylem" }, eylem), h("code", { title: p.hedef }, p.hedef),
    p.durum === "calisiyor" ? h("span", { class: "spin", role: "img", "aria-label": "çalışıyor" }) : h("span", { class: "sonuc" + (hata ? " kotu" : "") }, sonuc),
    ikon("sag"));
  const govdeler = [p.girdi && p.girdi !== p.hedef ? ["Girdi", p.girdi] : null, p.cikti ? ["Çıktı", p.cikti] : null].filter(Boolean);
  while (k.el.children.length > 1) k.el.lastChild.remove();
  for (const [ad, metin] of govdeler) k.el.append(h("pre", { tabIndex: 0, "aria-label": ad }, metin.length > 20000 ? metin.slice(0, 20000) + "\n(devamı kısaltıldı)" : metin));
  if (!k.elle && p.arac === "komut" && p.cikti) k.el.open = true;
}

async function izinCevapla(id, cevap) {
  if (basarisiz(await cagir("izin.cevap", { id, cevap }))) return;
  S.izinler = S.izinler.filter((i) => i.id !== id);
  ciz();
  requestAnimationFrame(() => yazma.odaklan());
}
export const izinReddet = () => S.izinler[0] && izinCevapla(S.izinler[0].id, "reddet");

// Gözle görünmeyen ya da yazı yönünü değiştiren karakterler (satır sonu, sekme, düz boşluk dışında).
const GORUNMEZ = /((?![\n\t ])[\p{Cc}\p{Cf}\p{Z}\p{Default_Ignorable_Code_Point}\u2800])/u;
// Üç ve üstü boş satır ya da on altı ve üstü boşluk, komutun devamını gözden kaçırmak için kullanılabilir.
const UZUN_BOSLUK = /((?<![^\n])(?:[ \t]*\n){3,}|[ \t]{16,})/;

function gorunur(metin) {
  const im = (yazi) => h("span", { class: "gizli-im" }, yazi);
  return metin.split(GORUNMEZ).flatMap((parca, i) => {
    if (i % 2) return [im("\\u" + parca.codePointAt(0).toString(16).toUpperCase().padStart(4, "0"))];
    return parca.split(UZUN_BOSLUK).map((x, j) => {
      if (!(j % 2)) return x;
      return x.includes("\n") ? [im(`[${x.split("\n").length - 1} boş satır]`), "\n"] : im(`[${x.length} boşluk]`);
    });
  });
}

function izinKarti(z) {
  const komut = z.tur === "komut";
  const baslik = komut ? "Bu komut çalışsın mı?" : "Çalışma klasörünün dışına erişilsin mi?";
  const metin = komut ? z.komut : z.yol || z.komut;
  const dugme = (sinif, cevap, ...ic) => h("button", { class: "btn " + sinif, type: "button", "data-odak": `izin:${z.id}:${cevap}`, onclick: () => izinCevapla(z.id, cevap) }, ic);
  const izinler = [dugme("pri", "birkez", "Bir kez izin ver"), komut && dugme("", "sohbette", "Bu sohbette bu komuta hep izin ver")].filter(Boolean);
  const satir = metin.split("\n").length;
  const devam = h("p", { class: "devam", role: "status" },
    `${komut ? "Komutun" : "Yolun"} devamı var${satir > 1 ? ` (${satir} satır)` : ""}. İzin vermek için sonuna kadar kaydır.`);
  // İzin düğmeleri, metnin tamamı baştan sona görülene dek kapalı. Sona atlamak sayılmaz.
  let gorulen = 0;
  const bak = () => {
    if (pre.clientHeight && pre.scrollTop <= gorulen + 1) gorulen = Math.max(gorulen, pre.scrollTop + pre.clientHeight);
    if (pre.clientHeight && gorulen >= pre.scrollHeight - 2) okunan.add(z.id);
    const tamam = okunan.has(z.id);
    for (const d of izinler) d.disabled = !tamam;
    devam.hidden = tamam || !pre.clientHeight;
  };
  const pre = h("pre", { id: "izin-k-" + z.id, tabIndex: 0, onscroll: bak }, gorunur(metin));
  new ResizeObserver(bak).observe(pre);
  bak();
  return h("section", { class: "izin", role: "alertdialog", tabIndex: -1, "data-odak": `izin:${z.id}:kart`, "aria-labelledby": "izin-b-" + z.id, "aria-describedby": "izin-k-" + z.id },
    h("h2", { id: "izin-b-" + z.id }, ikon("kalkan"), baslik),
    pre,
    devam,
    h("p", null, `Klasör: ${z.klasorKisa}. ` + (komut ? "Komut bilgisayarında senin hesabınla çalışır." : "İzin verirsen Bilge bu yola erişir.")),
    h("div", { class: "eylemler" }, izinler, dugme("ghost", "reddet", "Reddet", h("kbd", null, "Esc"))));
}

function hataKutusu(x) {
  let [baslik, metin] = hataMetni(x);
  if (x.tur === "internet" && S.durum?.cevrimici) [baslik, metin] = ["İnternet bağlantısı kesildi", "Bağlantı geldi, yeniden deneyebilirsin."];
  const dugme = (sinif, is, ad) => h("button", { class: "btn " + sinif, type: "button", "data-odak": "hata:" + ad, onclick: is }, ad);
  const eylemler = [];
  if (x.tur === "oturum") {
    if (S.girisBekliyor) eylemler.push(h("span", { class: "spin" }), h("span", null, "Girişi açılan pencerede tamamla"), dugme("ghost", girisIptal, "İptal"));
    else eylemler.push(dugme("pri", () => girisBasla("pencere"), "42 ile yeniden giriş yap"), dugme("ghost", () => girisBasla("tarayici"), "Tarayıcımda giriş yap"));
  } else if (x.tur === "uzun") eylemler.push(dugme("pri", yeniSohbet, "Yeni sohbet aç"));
  else {
    if (x.yenidenDenenir !== false && x.tur !== "sinir") eylemler.push(dugme("pri", S.aktif && !x.gonderim ? yenidenDene : gonder, "Yeniden dene"));
    if (x.tur === "sunucu") eylemler.push(dugme("", async () => basarisiz(await cagir("ac.baglanti", "sunucu-durum")), "Sunucu durumunu aç"));
  }
  return h("div", { class: "uyari", role: "alert" }, ikon("uyari"),
    h("div", { class: "govdesi" }, h("b", null, baslik), h("p", null, metin), eylemler.length ? h("div", { class: "eylemler" }, eylemler) : null));
}

function kuyrukCiz(kap) {
  const hata = S.hata || (!S.durum?.kisi ? { tur: "oturum" } : null);
  const sonModel = S.mesajlar.at(-1)?.kim === "model";
  const hazirlaniyor = !S.yukleniyor && !sonModel && !S.izinler.length && !hata && (S.gonderiliyor || calisiyorMu());
  const imza = JSON.stringify([S.aktif, S.yukleniyor && !S.mesajlar.length, hazirlaniyor, S.izinler.map((z) => z.id), hata, !!S.girisBekliyor, S.durum?.cevrimici]);
  if (kap.imza === imza) return;
  kap.imza = imza;
  odakKoru(kap, () => doldur(kap,
    S.yukleniyor && !S.mesajlar.length && h("p", { class: "yukleniyor" }, h("span", { class: "spin" }), "Sohbet açılıyor"),
    hazirlaniyor && kap === kuyruk && h("p", { class: "yaziyor" }, h("span", { class: "spin" }), "Bilge yazıyor"),
    S.izinler.map(izinKarti),
    hata && hataKutusu(hata)));
  // Yazmakta olan kullanıcının boşluk ya da Enter tuşu karar vermesin: odak düğmeye değil karta gider.
  const yeni = S.izinler.find((z) => !sorulan.has(z.id));
  if (yeni) {
    sorulan.add(yeni.id);
    yapisik = true;
    kap.querySelector(`[data-odak="${CSS.escape(`izin:${yeni.id}:kart`)}"]`)?.focus({ preventScroll: true });
    duyur("Bilge izin istiyor.");
  }
}
