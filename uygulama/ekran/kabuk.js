// Üst çubuk (marka, Sohbet/Çeviri, profil), şeritler ve ana alanın başlığı.
import { h, doldur, odakKoru } from "./dom.js";
import { ikon, merakli } from "./ikon.js";
import { S, cagir, basarisiz, ciz, cizen, sohbetBul } from "./durum.js";
import { gorunumSec, cikis, klasorSec } from "./eylem.js";
import { menuAc } from "./menu.js";
import { hataMetni, kisayol, EV_UYARISI } from "./metin.js";

let sekmeler, sag, kenarDugmesi, seritler, baslik, alt;

export function kenarAcKapa() {
  S.kenarKapali = !S.kenarKapali;
  ciz();
}

export function ustKur() {
  kenarDugmesi = h("button", { class: "ib", type: "button", "aria-label": "Kenar çubuğu", title: `Kenar çubuğu (${kisayol("B")})`, onclick: kenarAcKapa }, ikon("kenar"));
  const sekme = (ad, etiket, simge, tus) => h("button", {
    type: "button", role: "tab", id: "sekme-" + ad, "aria-controls": "g-" + ad, "data-ad": ad, title: kisayol(tus),
    onclick: () => gorunumSec(ad),
  }, ikon(simge), etiket);
  sekmeler = h("div", { class: "seg", role: "tablist", "aria-label": "Bölüm", onkeydown: (e) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const ad = e.key === "ArrowLeft" || e.key === "Home" ? "sohbet" : "ceviri";
    gorunumSec(ad);
    requestAnimationFrame(() => document.getElementById("sekme-" + ad).focus());
  } }, sekme("sohbet", "Sohbet", "sohbet", "1"), sekme("ceviri", "Çeviri", "ceviri", "2"));
  sag = h("div", { class: "ust-sag" });
  cizen("ust", ustCiz);
  return h("header", { class: "ust" },
    h("div", { class: "ust-sol" }, kenarDugmesi, h("div", { class: "marka" }, merakli(), h("div", null, h("b", null, "Koşum"), h("span", null, "42 İstanbul Yapay Zekâ Kulübü")))),
    sekmeler, sag);
}

function avatar(kisi) {
  const harf = (kisi?.login || "?").slice(0, 2);
  const kap = h("span", { class: "avatar", "aria-hidden": "true" }, harf);
  if (kisi?.resim) {
    const resim = h("img", { src: kisi.resim, alt: "", onerror: () => doldur(kap, harf) });
    doldur(kap, resim);
  }
  return kap;
}

function ustCiz() {
  for (const b of sekmeler.children) {
    const secili = b.dataset.ad === S.gorunum;
    b.setAttribute("aria-selected", String(secili));
    b.tabIndex = secili || (S.gorunum === "ayarlar" && b.dataset.ad === "sohbet") ? 0 : -1;
  }
  kenarDugmesi.setAttribute("aria-expanded", String(!S.kenarKapali));
  const kisi = S.durum?.kisi;
  const imza = JSON.stringify([kisi?.login, kisi?.resim?.length, S.gorunum === "ayarlar"]);
  if (sag.imza === imza) return;
  sag.imza = imza;
  const cikisDugmesi = h("button", { class: "ib", type: "button", "aria-label": "Çıkış yap", title: "Çıkış yap", "aria-haspopup": "menu", "aria-expanded": "false", "data-odak": "cikis", onclick: () => menuAc(cikisDugmesi, "Çıkış", [
    { baslik: "Sohbetlerin bu bilgisayarda kalır." },
    { ikon: "cikis", ad: "Çıkış yap", is: cikis },
    { ikon: "carpi", ad: "Vazgeç", is: () => cikisDugmesi.focus() },
  ]) }, ikon("cikis"));
  odakKoru(sag, () => doldur(sag,
    kisi && h("div", { class: "profil" }, avatar(kisi), h("div", { class: "kim" }, h("b", { title: kisi.login }, kisi.login), h("span", null, "42 İstanbul"))),
    h("span", { class: "ayrac" }),
    h("button", { class: "ib", type: "button", "aria-label": "Ayarlar", title: `Ayarlar (${kisayol(",")})`, "aria-pressed": String(S.gorunum === "ayarlar"), "data-odak": "ayar", onclick: () => gorunumSec(S.gorunum === "ayarlar" ? S.oncekiGorunum : "ayarlar") }, ikon("ayar")),
    kisi && cikisDugmesi));
}

export function seritKur() {
  seritler = h("div");
  cizen("serit", seritCiz);
  return seritler;
}

function seritCiz() {
  const d = S.durum;
  const g = d?.guncelleme;
  // Sohbetteki hata bloğu aynı şeyi söylüyorsa şerit gösterilmez.
  const sohbette = S.gorunum === "sohbet" ? S.hata?.tur : null;
  const imza = JSON.stringify([S.bildirim, d?.motor, d?.cevrimici, d?.sunucu, g, S.guncellemeSonra, sohbette]);
  if (seritler.imza === imza) return;
  seritler.imza = imza;
  const serit = (kotu, metin, ...dugmeler) => h("div", { class: "serit" + (kotu ? " kotu" : ""), role: kotu ? "alert" : "status" }, kotu && ikon("uyari"), h("p", null, metin), dugmeler);
  const dugme = (sinif, ad, is) => h("button", { class: "btn kucuk " + sinif, type: "button", "data-odak": "serit:" + ad, onclick: is }, ad);
  const liste = [];
  if (S.bildirim) {
    const [b, m] = hataMetni(S.bildirim);
    liste.push(serit(true, [h("b", null, b + ". "), m], h("button", { class: "ib", type: "button", "aria-label": "Uyarıyı kapat", onclick: () => { S.bildirim = null; ciz("serit"); } }, ikon("carpi"))));
  }
  if (d?.motor === "kapali") liste.push(serit(true, "Koşum'un motoru açılamadı. Koşum'u kapatıp yeniden aç."));
  else if (d?.motor === "aciliyor") liste.push(serit(false, "Koşum hazırlanıyor, birazdan yazabilirsin."));
  if (d && !d.cevrimici) liste.push(serit(true, "İnternet bağlantısı yok. Eski sohbetlerini okuyabilirsin."));
  else if (d?.sunucu === "kapali" && sohbette !== "sunucu") liste.push(serit(true, "Kulübün model sunucusu kapalı.", dugme("", "Sunucu durumunu aç", async () => basarisiz(await cagir("ac.baglanti", "sunucu-durum")))));
  const anahtar = g && g.surum + g.durum;
  if (g && S.guncellemeSonra !== anahtar) {
    const sonra = dugme("ghost", "Sonra", () => { S.guncellemeSonra = anahtar; ciz("serit"); });
    const kur = async () => basarisiz(await cagir("guncelle.kur"));
    if (g.durum === "iniyor") liste.push(serit(false, [h("span", { class: "spin" }), ` Koşum ${g.surum} indiriliyor. Bitince kendisi yeniden açılır.`]));
    else if (g.durum === "hata") liste.push(serit(true, `Koşum ${g.surum} kurulamadı.`, dugme("", "Yeniden dene", kur), sonra));
    else liste.push(serit(false, [h("b", null, `Koşum ${g.surum} hazır. `), "Yeniden başlatınca kurulur."], dugme("pri", "Yeniden başlat", kur), sonra));
  }
  odakKoru(seritler, () => doldur(seritler, liste));
}

export function altKur() {
  baslik = h("h1");
  alt = h("div", { class: "alt" }, baslik);
  cizen("alt", altCiz);
  return alt;
}

// Uzun yolun sonu kesilmesin: düğmede klasörün adı görünür, yolun tamamı ipucunda durur.
const sonKlasor = (yol) => (yol.length > 30 ? "…" + yol.slice(Math.max(yol.lastIndexOf("/"), yol.lastIndexOf("\\"))) : yol);

function altCiz() {
  const s = sohbetBul(S.aktif);
  baslik.textContent = S.gorunum === "ceviri" ? "Çeviri" : S.gorunum === "ayarlar" ? "Ayarlar" : S.aktif ? s?.baslik || "Sohbet" : "Yeni sohbet";
  baslik.title = baslik.textContent;
  const ayar = S.durum?.ayar;
  const klasor = s?.klasorKisa || ayar?.klasorKisa;
  const ev = !s && ayar?.evKlasoru;
  const imza = JSON.stringify([S.gorunum, S.aktif, klasor, ev, ayar?.klasorKisa]);
  if (alt.imza === imza) return;
  alt.imza = imza;
  let sagi = null;
  if (S.gorunum === "ayarlar") sagi = h("button", { class: "ib", type: "button", "aria-label": "Ayarları kapat", title: "Kapat (Esc)", "data-odak": "ayar-kapat", onclick: () => gorunumSec(S.oncekiGorunum) }, ikon("carpi"));
  else if (S.gorunum === "sohbet" && klasor) {
    sagi = h("button", { class: "cip" + (ev ? " tehlike" : ""), type: "button", "aria-haspopup": "menu", "aria-expanded": "false", "data-odak": "klasor", title: ev ? EV_UYARISI : "Çalışma klasörü: " + (s?.klasor || ayar.klasor), "aria-label": "Çalışma klasörü: " + klasor,
      onclick: () => {
        const ayni = !s || s.klasorKisa === ayar.klasorKisa;
        menuAc(sagi, "Çalışma klasörü", [
          { baslik: (s ? "Bu sohbetin klasörü: " : "Çalışma klasörü: ") + klasor },
          ayni && { ikon: "klasor", ad: "Klasörü aç", is: async () => basarisiz(await cagir("ac.klasor")) },
          "cizgi",
          !ayni && { baslik: "Yeni sohbetlerin klasörü: " + ayar.klasorKisa },
          { ikon: "arti", ad: s ? "Yeni sohbetler için klasör seç" : "Klasör seç", is: klasorSec },
        ].filter(Boolean));
      } }, ikon(ev ? "uyari" : "klasor"), h("span", null, sonKlasor(klasor)));
  }
  odakKoru(alt, () => doldur(alt, baslik, sagi));
}
