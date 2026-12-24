// Ekranın girişi: iskeleti kurar, köprü olaylarını ve kısayolları bağlar.
import { h, doldur } from "./dom.js";
import { S, cagir, basarisiz, ciz, cizen, hemenCiz } from "./durum.js";
import { ustKur, seritKur, altKur, kenarAcKapa } from "./kabuk.js";
import { kenarKur, araAc, kenarVazgec } from "./kenar.js";
import { sohbetKur, izinReddet } from "./sohbet.js";
import { ceviriKur, ceviriOlayi, ceviriDurdur } from "./ceviri.js";
import { ayarKur } from "./ayarlar.js";
import { baslangicKur, adimGeri } from "./baslangic.js";
import { gorunumSec, yeniSohbet, sohbetAc, durdur, girisBasla, girisIptal, girisYenileniyorMu } from "./eylem.js";
import { menuKapat } from "./menu.js";
import { calisiyorMu } from "./durum.js";
import { MAC, GIRIS_HATASI } from "./metin.js";
import { yazma } from "./yazma.js";

const koyu = matchMedia("(prefers-color-scheme: dark)");
function temaUygula() {
  const t = S.durum?.ayar.tema;
  document.documentElement.dataset.tema = t === "acik" || t === "koyu" ? t : koyu.matches ? "koyu" : "acik";
}
koyu.addEventListener("change", temaUygula);
temaUygula();

let uygulama;
function kur() {
  cizen("iskelet", () => {
    temaUygula();
    uygulama.hidden = !!S.adim;
    uygulama.classList.toggle("kenar-kapali", S.kenarKapali);
  });
  const bas = baslangicKur();
  uygulama = h("div", { class: "app", hidden: true }, ustKur(),
    h("div", { class: "govde" }, kenarKur(), h("main", null, seritKur(), altKur(), sohbetKur(), ceviriKur(), ayarKur())));
  doldur(document.getElementById("kok"), bas, uygulama);
}

async function sohbetleriAl() {
  const r = await cagir("sohbet.liste");
  if (!Array.isArray(r)) return basarisiz(r);
  S.sohbetler = r;
  ciz();
}

function durumAl(d) {
  const onceki = S.durum;
  S.durum = d;
  if (!onceki) S.adim = d.kisi ? null : d.ilkAcilisBitti ? "giris" : "karsilama";
  else if (d.kisi && !onceki.kisi) {
    girisTamam();
    sohbetleriAl();
  } else if (d.kisi && d.motor === "hazir" && onceki.motor !== "hazir") sohbetleriAl();
  ciz();
}

function girisTamam() {
  S.girisBekliyor = null;
  S.girisHatasi = null;
  if (S.hata?.tur === "oturum") S.hata = null;
  if (S.adim && S.adim !== "hazir") S.adim = "hazir";
}

async function girisSonucu(sonuc) {
  if (sonuc === "tamam") {
    if (!S.durum.kisi) {
      const d = await cagir("durum");
      if (!d.hata) durumAl(d);
    }
    girisTamam();
    if (S.aktif) sohbetAc(S.aktif, false);
  } else {
    if (sonuc === "iptal" && girisYenileniyorMu()) return;
    S.girisBekliyor = null;
    S.girisHatasi = GIRIS_HATASI[sonuc] || null;
    if (S.girisHatasi && !S.adim) S.bildirim = { tur: "diger", mesaj: S.girisHatasi };
  }
  ciz();
}

const MENU = {
  yeni: () => yeniSohbet(),
  ara: () => { if (S.gorunum !== "sohbet") gorunumSec("sohbet"); araAc(); },
  kenar: () => kenarAcKapa(),
  sohbet: () => gorunumSec("sohbet"),
  ceviri: () => gorunumSec("ceviri"),
  ayarlar: () => gorunumSec("ayarlar"),
};
let sonKomut = ["", 0];
function komut(ad) {
  if (S.adim || !MENU[ad]) return;
  // Aynı kısayol hem menüden hem tuştan gelirse bir kez çalışsın.
  if (sonKomut[0] === ad && performance.now() - sonKomut[1] < 120) return;
  sonKomut = [ad, performance.now()];
  menuKapat(false);
  MENU[ad]();
}

function degisen(id) {
  return S.mesajlar.find((m) => m.id === id);
}

function olay(o) {
  const acik = o.sohbet === S.aktif && S.aktif !== null && !S.yukleniyor;
  switch (o.tur) {
    case "durum": return durumAl(o.durum);
    case "giris": return girisSonucu(o.sonuc);
    case "sohbetler": return sohbetleriAl();
    case "sohbet": {
      const i = S.sohbetler.findIndex((s) => s.id === o.sohbet.id);
      if (i >= 0) S.sohbetler[i] = o.sohbet;
      else S.sohbetler.unshift(o.sohbet);
      S.sohbetler.sort((a, b) => b.degisti - a.degisti);
      return ciz();
    }
    case "mesaj": {
      if (!acik) return;
      const i = S.mesajlar.findIndex((m) => m.id === o.mesaj.id);
      if (i >= 0) S.mesajlar[i] = o.mesaj;
      else S.mesajlar.push(o.mesaj);
      return ciz("sohbet", "yazma");
    }
    case "ek": {
      if (!acik) return;
      const m = degisen(o.mesaj);
      if (!m) return;
      let p = m.parcalar.find((x) => x.id === o.parca);
      if (!p) m.parcalar.push((p = { id: o.parca, tur: "metin", metin: "" }));
      p.metin += o.metin;
      m.surum = (m.surum || 0) + 1;
      return ciz("sohbet");
    }
    case "izin":
      if (o.izin.sohbet !== S.aktif || S.yukleniyor || S.izinler.some((z) => z.id === o.izin.id)) return;
      S.izinler.push(o.izin);
      return ciz("sohbet", "yazma");
    case "izin-bitti":
      S.izinler = S.izinler.filter((z) => z.id !== o.id);
      return ciz("sohbet", "yazma");
    case "hata":
      if (!acik) return;
      S.hata = o.hata;
      return ciz("sohbet", "yazma", "serit");
    case "ceviri": return ceviriOlayi(o);
    case "menu": return komut(o.komut);
  }
}

addEventListener("keydown", (e) => {
  const mod = MAC ? e.metaKey : e.ctrlKey;
  if (mod && !e.altKey && !e.shiftKey) {
    const ad = { n: "yeni", k: "ara", b: "kenar", 1: "sohbet", 2: "ceviri", ",": "ayarlar" }[e.key.toLowerCase()];
    if (ad) { e.preventDefault(); if (!e.repeat) komut(ad); }
    return;
  }
  if (e.key !== "Escape" || e.defaultPrevented || e.isComposing) return;
  e.preventDefault();
  if (menuKapat()) return;
  if (S.adim) return void adimGeri();
  if (kenarVazgec()) return;
  if (S.gorunum === "ceviri") return void ceviriDurdur();
  if (S.gorunum === "ayarlar") return gorunumSec(S.oncekiGorunum);
  if (S.izinler.length) return void izinReddet();
  if (S.girisBekliyor) return void girisIptal();
  if (calisiyorMu()) durdur();
});
addEventListener("kosum:giris", () => { gorunumSec("sohbet"); girisBasla("pencere"); });
// Sürüklenip bırakılan dosya sayfayı başka yere götürmesin.
addEventListener("dragover", (e) => e.preventDefault());
addEventListener("drop", (e) => e.preventDefault());

async function basla() {
  kur();
  window.kosum.olay((o) => { if (S.durum || o.tur === "durum") olay(o); });
  const d = await cagir("durum");
  if (d.hata) {
    doldur(document.getElementById("kok"), h("main", { class: "basla" }, h("div", { class: "ic" },
      h("h1", null, "Koşum açılamadı"), h("p", null, "Koşum'u kapatıp yeniden aç."),
      h("div", { class: "eylemler" }, h("button", { class: "btn pri", type: "button", onclick: () => location.reload() }, "Yeniden dene")))));
    return;
  }
  durumAl(d);
  hemenCiz();
  yazma.odaklan();
  // Liste motor açılana dek bekletilebilir; ekran onu beklemeden kullanılır.
  if (d.kisi) sohbetleriAl();
}
basla();
