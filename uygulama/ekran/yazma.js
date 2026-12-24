// Tek yazma kutusu: boş sohbette ortada, konuşmada altta. Taslaklar sohbet başına saklanır.
import { h } from "./dom.js";
import { ikon } from "./ikon.js";
import { S, cizen, calisiyorMu } from "./durum.js";
import { gonder, durdur } from "./eylem.js";
import { MODEL, METIN_SINIRI } from "./metin.js";

let alan, kutu, altYazi, gonderDugmesi, durdurDugmesi;

const boyla = () => {
  alan.style.height = "auto";
  if (alan.scrollHeight) alan.style.height = Math.min(160, alan.scrollHeight) + "px";
};

const oturumYok = () => !S.durum?.kisi || S.hata?.tur === "oturum";
// Eski bir internet hatası kutuyu kilitlemesin: yalnız şimdiki duruma bakılır.
const internetYok = () => S.durum?.cevrimici === false;
const uzunluk = () => alan.value.trim().length;

function kapaliNeden() {
  if (S.izinler.length) return "Önce komut iznine karar ver";
  if (oturumYok()) return "Yazmak için giriş yap";
  if (internetYok()) return "Bağlantı bekleniyor";
  return null;
}

export const yazma = {
  kur() {
    alan = h("textarea", {
      id: "mesaj", rows: 1, "aria-label": "Mesaj", "data-odak": "mesaj",
      oninput: () => { boyla(); yazma.ciz(); },
      onkeydown: (e) => {
        if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
        e.preventDefault();
        if (!calisiyorMu()) gonder();
      },
    });
    gonderDugmesi = h("button", { class: "gonder", type: "submit", "aria-label": "Gönder", title: "Gönder" }, ikon("yukari"));
    durdurDugmesi = h("button", { class: "btn", type: "button", onclick: () => { durdur(); alan.focus(); } }, ikon("dur"), "Durdur", h("kbd", null, "Esc"));
    altYazi = h("span", { class: "model", role: "status" }, MODEL);
    kutu = h("form", { class: "yazma", onsubmit: (e) => { e.preventDefault(); gonder(); } },
      alan, h("div", { class: "araclar" }, altYazi, durdurDugmesi, gonderDugmesi));
    cizen("yazma", () => yazma.ciz());
    return kutu;
  },
  ciz() {
    const neden = kapaliNeden();
    const calisiyor = calisiyorMu();
    alan.disabled = !!neden;
    alan.placeholder = neden || "Bir şey sor ya da yaptırmak istediğin işi yaz";
    durdurDugmesi.hidden = !calisiyor;
    gonderDugmesi.hidden = calisiyor;
    gonderDugmesi.disabled = !yazma.gonderebilir() || !alan.value.trim();
    const fazla = uzunluk() > METIN_SINIRI;
    const yazi = fazla ? `Metin çok uzun: ${uzunluk().toLocaleString("tr")} / ${METIN_SINIRI.toLocaleString("tr")} karakter. Kısaltınca gönderebilirsin.` : MODEL;
    altYazi.classList.toggle("kotu", fazla);
    if (altYazi.textContent !== yazi) altYazi.textContent = yazi;
  },
  gonderebilir: () => !kapaliNeden() && uzunluk() <= METIN_SINIRI && !S.gonderiliyor && !calisiyorMu() && S.durum?.motor !== "aciliyor" && S.durum?.motor !== "kapali",
  metin: () => alan.value,
  yaz(metin) { alan.value = metin; boyla(); yazma.ciz(); alan.focus(); },
  odaklan() { if (!alan.disabled && alan.offsetParent && !document.querySelector(".pop")) { boyla(); alan.focus({ preventScroll: true }); } },
  taslakDegistir(yeni) {
    S.taslaklar.set(S.aktif, alan.value);
    alan.value = S.taslaklar.get(yeni) || "";
    boyla();
  },
  // Gönderim başarılı: yalnız gönderilen metni sil, sonradan yazılanı bırak.
  gonderildi(id, metin) {
    const kalan = (t) => (t.startsWith(metin) ? t.slice(metin.length).trimStart() : t);
    if (S.aktif === id) { alan.value = kalan(alan.value); boyla(); }
    else S.taslaklar.set(id, kalan(S.taslaklar.get(id) || ""));
  },
  boyla: () => boyla(),
};
