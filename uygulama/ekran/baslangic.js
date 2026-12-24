// İlk açılış ve giriş: karşılama, 42 girişi, hazır. Adım başına tek karar.
import { h, doldur, odakKoru } from "./dom.js";
import { ikon, merakli } from "./ikon.js";
import { S, cagir, basarisiz, ciz, cizen } from "./durum.js";
import { girisBasla, girisIptal, klasorSec } from "./eylem.js";
import { atif, logo } from "./atif.js";
import { GIRIS_METNI, EV_UYARISI } from "./metin.js";

let kok, sonEkran;

export function baslangicKur() {
  kok = h("main", { class: "basla", hidden: true });
  cizen("baslangic", baslangicCiz);
  return kok;
}

export function adimGeri() {
  if (S.girisBekliyor) { girisIptal(); return true; }
  if (S.adim === "giris" && !S.durum?.ilkAcilisBitti) { S.adim = "karsilama"; ciz(); return true; }
  return false;
}

function baslangicCiz() {
  kok.hidden = !S.adim;
  if (!S.adim) { sonEkran = null; kok.imza = null; return; }
  const d = S.durum;
  const bekliyor = S.girisBekliyor;
  const ekran = S.adim === "giris" && bekliyor ? "bekliyor-" + bekliyor.yontem : S.adim;
  const imza = JSON.stringify([ekran, S.girisHatasi, bekliyor?.baglanti, d?.kisi?.login, d?.ayar.klasorKisa, d?.ayar.evKlasoru, S.bildirim]);
  if (kok.imza === imza) return;
  kok.imza = imza;

  const dugme = (sinif, ad, is, ek = {}) => h("button", { class: "btn " + sinif, type: "button", "data-odak": "b:" + ad, onclick: is, ...ek }, ad);
  const baslik = (t) => h("h1", null, t);
  let ic;
  if (S.adim === "karsilama") {
    ic = [baslik("Koşum'a hoş geldin"), h("p", null, GIRIS_METNI),
      h("div", { class: "eylemler" }, dugme("pri lg", "Başla", () => { S.adim = "giris"; ciz(); }, { "data-ana": true }))];
  } else if (S.adim === "hazir") {
    const kisi = d.kisi || { login: "" };
    ic = [baslik("Hazırsın"), h("p", null, "Bilge'nin dosya yazacağı ve komut çalıştıracağı klasörü kontrol et."),
      h("div", { class: "secimler" },
        h("div", { class: "secim" }, h("span", { class: "avatar", "aria-hidden": "true" }, kisi.resim ? h("img", { src: kisi.resim, alt: "" }) : kisi.login.slice(0, 2)),
          h("div", null, h("b", null, kisi.login), h("small", null, "42 İstanbul ile giriş yapıldı")), ikon("tik")),
        h("div", { class: "secim" }, ikon("klasor"), h("div", null, h("b", null, "Çalışma klasörü"), h("small", null, d.ayar.klasorKisa)), dugme("", "Değiştir", klasorSec)),
        d.ayar.evKlasoru && h("p", { class: "ev-uyarisi" }, ikon("uyari"), EV_UYARISI)),
      h("div", { class: "eylemler" }, dugme("pri lg", "Sohbete başla", () => { cagir("ayar.kaydet", { ilkAcilisBitti: true }); S.adim = null; ciz(); requestAnimationFrame(() => document.getElementById("mesaj")?.focus()); }, { "data-ana": true })),
      h("small", null, "Komut çalıştırmadan önce sana sorulur. Dosya yazarken sorulmaz.")];
  } else if (bekliyor) {
    const tarayici = bekliyor.yontem === "tarayici";
    ic = [baslik(tarayici ? "Tarayıcıda girişi tamamla" : "Girişi pencerede tamamla"),
      h("p", null, tarayici ? "42 sayfasında izin verdikten sonra buraya dön." : "42 sayfasında giriş yapıp izin verince pencere kendisi kapanır."),
      h("p", { class: "bekle", role: "status" }, h("span", { class: "spin" }), "Giriş bekleniyor"),
      h("div", { class: "eylemler" },
        dugme("", tarayici ? "Tarayıcıyı yeniden aç" : "Pencereyi yeniden aç", () => girisBasla(bekliyor.yontem)),
        tarayici && bekliyor.baglanti && dugme("", "Bağlantıyı kopyala", async (e) => { const b = e.currentTarget; if (!basarisiz(await cagir("pano.yaz", bekliyor.baglanti))) b.textContent = "Kopyalandı"; }),
        dugme("ghost", "İptal", girisIptal, { "data-ana": true })),
      !tarayici && h("p", { class: "ikinci" }, h("button", { class: "bag", type: "button", "data-odak": "b:tarayici", onclick: () => girisBasla("tarayici") }, "Tarayıcımda giriş yap"))];
  } else {
    ic = [baslik("42 hesabınla giriş yap"), h("p", null, "Giriş sayfası ayrı bir pencerede açılır. Koşum parolanı kaydetmez."),
      S.girisHatasi && h("p", { class: "hata", role: "alert" }, S.girisHatasi),
      h("div", { class: "eylemler" },
        !d?.ilkAcilisBitti && dugme("ghost lg", "Geri", () => { S.adim = "karsilama"; ciz(); }),
        dugme("pri lg", "42 ile giriş yap", () => girisBasla("pencere"), { "data-ana": true })),
      h("p", { class: "ikinci" }, h("button", { class: "bag", type: "button", "data-odak": "b:tarayici", onclick: () => girisBasla("tarayici") }, "Tarayıcımda giriş yap")),
      h("small", null, "42 profilinden kullanıcı adın, kampüsün ve profil fotoğrafın kullanılır.")];
  }
  const adim = S.adim === "karsilama" ? 1 : S.adim === "hazir" ? 3 : 2;
  odakKoru(kok, () => doldur(kok,
    h("div", { class: "ilerleme", role: "img", "aria-label": `Adım ${adim} / 3` }, [1, 2, 3].map((n) => h("i", { class: n <= adim ? "dolu" : "" })), h("span", { class: "num" }, `${adim} / 3`)),
    h("div", { class: "ic" }, S.adim === "karsilama" ? logo("buyuk") : merakli(), ic),
    S.adim === "karsilama" && atif()));
  if (ekran !== sonEkran) {
    sonEkran = ekran;
    kok.querySelector("[data-ana]")?.focus({ preventScroll: true });
    kok.scrollTop = 0;
  }
}

