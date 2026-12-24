// Türkçe ve İngilizce arası çeviri.
import { h, doldur, duyur } from "./dom.js";
import { ikon } from "./ikon.js";
import { S, cagir, basarisiz, cizen, ciz } from "./durum.js";
import { hataMetni, kisayol, MAC } from "./metin.js";

const C = { hedef: "en", no: null, sonuc: "", akiyor: false, tamam: false, hata: null };
let beklenen = 0, erken = [];
let kok, kaynak, cikti, say, cevirDugmesi, durdurDugmesi, kopyala, kopyaYazi, kaynakAd, hedefAd, hataYeri;

const DIL = { tr: "Türkçe", en: "İngilizce" };

export function ceviriKur() {
  kaynakAd = h("label", { class: "dil d1", for: "kaynak" });
  hedefAd = h("span", { class: "dil d2", id: "hedef-ad" });
  kaynak = h("textarea", { id: "kaynak", maxlength: 4000, placeholder: "Metni buraya yaz ya da yapıştır", "data-odak": "kaynak",
    oninput: () => { C.hata = null; C.tamam = false; ceviriCiz(); },
    onkeydown: (e) => { if (e.key === "Enter" && (MAC ? e.metaKey : e.ctrlKey)) { e.preventDefault(); cevir(); } } });
  say = h("span", { class: "num" });
  cevirDugmesi = h("button", { class: "btn pri", type: "button", title: kisayol("Enter"), onclick: cevir }, "Bilge ile çevir");
  durdurDugmesi = h("button", { class: "btn", type: "button", onclick: ceviriDurdur }, ikon("dur"), "Durdur");
  cikti = h("output", { "aria-labelledby": "hedef-ad", "aria-live": "off", tabIndex: 0 });
  kopyaYazi = h("span", null, "Kopyala");
  kopyala = h("button", { class: "btn", type: "button", onclick: async () => {
    if (basarisiz(await cagir("pano.yaz", C.sonuc))) return;
    kopyaYazi.textContent = "Kopyalandı";
    duyur("Çeviri kopyalandı.");
    setTimeout(() => (kopyaYazi.textContent = "Kopyala"), 1800);
  } }, ikon("kopya"), kopyaYazi);
  hataYeri = h("div");
  kok = h("section", { class: "gorunum", id: "g-ceviri", role: "tabpanel", "aria-label": "Çeviri", hidden: true },
    h("div", { class: "ceviri" }, hataYeri,
      h("div", { class: "izgara" },
        kaynakAd,
        h("div", { class: "kutu k1" }, kaynak, h("footer", null, say, h("span", { class: "sp" }), h("kbd", null, kisayol("Enter")), durdurDugmesi, cevirDugmesi)),
        h("button", { class: "yon", type: "button", "aria-label": "Çeviri yönünü değiştir", title: "Yönü değiştir", onclick: yonDegistir }, ikon("degistir")),
        hedefAd,
        h("div", { class: "kutu sonuc k2" }, cikti, h("footer", null, h("span", { class: "sp" }), kopyala))),
      h("p", { class: "ceviri-not" }, "Çeviri modeli: ", h("b", null, "Bilge-gemma3-27B-translate"), ", 27 milyar parametre. Yanlış çevirebilir, kişisel bilgi yazma. Resmî çeviri yerine geçmez.")));
  cizen("ceviri", ceviriCiz);
  return kok;
}

function ceviriCiz() {
  kok.hidden = S.gorunum !== "ceviri";
  kaynakAd.textContent = DIL[C.hedef === "en" ? "tr" : "en"];
  hedefAd.textContent = DIL[C.hedef];
  say.textContent = `${kaynak.value.length} / 4000`;
  durdurDugmesi.hidden = !C.akiyor;
  cevirDugmesi.hidden = C.akiyor;
  cevirDugmesi.disabled = !kaynak.value.trim() || !S.durum?.kisi;
  kopyala.disabled = !C.sonuc || C.akiyor;
  doldur(cikti, C.sonuc || h("span", { class: "bos-yazi" }, C.akiyor ? "Çevriliyor" : "Çeviri burada görünür"), C.akiyor && C.sonuc ? " …" : null);
  const imza = JSON.stringify([C.hata, !!S.durum?.kisi]);
  if (hataYeri.imza === imza) return;
  hataYeri.imza = imza;
  let kutu = null;
  if (C.hata || !S.durum?.kisi) {
    const x = C.hata || { tur: "oturum" };
    const metin = x.tur === "oturum" ? "Çevirmek için yeniden giriş yap. Metnin duruyor."
      : x.tur === "diger" && x.mesaj ? x.mesaj : `${hataMetni(x)[0]}. Metnin duruyor, biraz sonra yeniden dene.`;
    kutu = h("div", { class: "uyari", role: "alert" }, ikon("uyari"), h("div", { class: "govdesi" }, h("b", null, "Çeviri yapılamadı"), h("p", null, metin),
      x.tur === "oturum" && h("div", { class: "eylemler" }, h("button", { class: "btn pri", type: "button", onclick: () => dispatchEvent(new Event("kosum:giris")) }, "42 ile yeniden giriş yap"))));
  }
  doldur(hataYeri, kutu);
}

async function cevir() {
  const metin = kaynak.value;
  if (!metin.trim() || C.akiyor || !S.durum?.kisi) return kaynak.focus();
  Object.assign(C, { no: null, sonuc: "", akiyor: true, tamam: false, hata: null });
  const sira = ++beklenen;
  erken = [];
  ciz("ceviri");
  const r = await cagir("ceviri.yap", { metin, hedef: C.hedef });
  if (sira !== beklenen) { if (r.no !== undefined) cagir("ceviri.durdur", r.no); return; }
  if (r.hata) Object.assign(C, { akiyor: false, hata: r.hata });
  else {
    C.no = r.no;
    // Cevap dönmeden gelen parçalar.
    erken.splice(0).forEach(ceviriOlayi);
  }
  ciz("ceviri");
}

export function ceviriOlayi(o) {
  if (C.no === null) { if (C.akiyor) erken.push(o); return; }
  if (o.no !== C.no || !C.akiyor) return;
  if (o.ek) C.sonuc += o.ek;
  if (o.bitti) { C.akiyor = false; C.tamam = true; duyur("Çeviri hazır. " + C.sonuc.slice(0, 600)); }
  if (o.hata) { C.akiyor = false; C.hata = o.hata; }
  ciz("ceviri");
}

export function ceviriDurdur() {
  if (!C.akiyor) return false;
  C.akiyor = false;
  beklenen++;
  if (C.no !== null) cagir("ceviri.durdur", C.no).then(basarisiz);
  ciz("ceviri");
  return true;
}

function yonDegistir() {
  ceviriDurdur();
  C.hedef = C.hedef === "en" ? "tr" : "en";
  // Yarım kalan çeviri yazılan metni ezmesin.
  if (C.tamam && C.sonuc) kaynak.value = C.sonuc.slice(0, 4000);
  C.tamam = false;
  C.sonuc = "";
  C.hata = null;
  C.no = null;
  ciz("ceviri");
  duyur(`Çeviri yönü: ${DIL[C.hedef === "en" ? "tr" : "en"]} metinden ${DIL[C.hedef]} metne.`);
}
