// Bilge atfı: resmî logo (oran ve renk değiştirilmeden) ve zorunlu yazı.
import { h } from "./dom.js";
import { cagir, basarisiz } from "./durum.js";

export const bagla = (ad, yazi) => h("button", { class: "bag", type: "button", role: "link", "data-odak": "bag:" + ad, onclick: async () => basarisiz(await cagir("ac.baglanti", ad)) }, yazi);

export const atif = () => h("div", { class: "atif" },
  h("img", { class: "acik", src: "gorsel/bilge-acik.png", alt: "Bilge logosu", width: 480, height: 205 }),
  h("img", { class: "koyu", src: "gorsel/bilge-koyu.png", alt: "Bilge logosu", width: 480, height: 205 }),
  bagla("bilge-lisans", "Bilge ile geliştirilmiştir"));
