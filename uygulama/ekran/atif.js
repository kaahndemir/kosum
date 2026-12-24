// Bilge atfı: resmî logo (oran ve renk değiştirilmeden) ve zorunlu yazı.
import { h } from "./dom.js";
import { merakli, kosumYazisi } from "./ikon.js";
import { cagir, basarisiz } from "./durum.js";

export const bagla = (ad, yazi) => h("button", { class: "bag", type: "button", role: "link", "data-odak": "bag:" + ad, onclick: async () => basarisiz(await cagir("ac.baglanti", ad)) }, yazi);

// Meraklı, Koşum yazısı ve kulüp adı birlikte.
export const logo = (sinif = "") => h("div", { class: "marka " + sinif }, merakli(), h("div", null, h("b", { class: "sr" }, "Koşum"), kosumYazisi(), h("span", null, "42 İstanbul Yapay Zekâ Kulübü")));

export const atif = () => h("div", { class: "atif" },
  h("p", null, "Koşum'u 42 İstanbul Yapay Zekâ Kulübü yaptı, içinde Bilge çalışıyor."),
  h("img", { class: "acik", src: "gorsel/bilge-acik.png", alt: "Bilge logosu", width: 480, height: 205 }),
  h("img", { class: "koyu", src: "gorsel/bilge-koyu.png", alt: "Bilge logosu", width: 480, height: 205 }),
  bagla("bilge-lisans", "Bilge ile geliştirilmiştir"));
