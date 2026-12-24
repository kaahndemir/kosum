// Kullanıcının yaptığı işler. Hepsi köprü hatasını ele alır, yazılan metin kaybolmaz.
import { S, cagir, basarisiz, ciz } from "./durum.js";
import { yazma } from "./yazma.js";

export function gorunumSec(g) {
  if (g === S.gorunum) return;
  if (g === "ayarlar") S.oncekiGorunum = S.gorunum;
  S.gorunum = g;
  ciz();
  if (g === "sohbet") requestAnimationFrame(() => yazma.odaklan());
  if (g === "ceviri") requestAnimationFrame(() => document.getElementById("kaynak")?.focus());
}

function sohbeteGec(id) {
  yazma.taslakDegistir(id);
  S.aktif = id;
  S.mesajlar = [];
  S.izinler = [];
  S.hata = null;
  S.gorunum = "sohbet";
}

export function yeniSohbet() {
  sohbeteGec(null);
  S.yukleniyor = false;
  ciz();
  requestAnimationFrame(() => yazma.odaklan());
}

let istekNo = 0;
export async function sohbetAc(id, odakla = true) {
  if (id !== S.aktif) sohbeteGec(id);
  S.gorunum = "sohbet";
  S.yukleniyor = true;
  const no = ++istekNo;
  ciz();
  const r = await cagir("sohbet.ac", id);
  if (no !== istekNo || S.aktif !== id) return;
  S.yukleniyor = false;
  if (!r.mesajlar) {
    basarisiz(r);
    return yeniSohbet();
  }
  S.mesajlar = r.mesajlar;
  S.izinler = r.izinler || [];
  S.hata = r.hata || null;
  ciz();
  if (odakla) requestAnimationFrame(() => yazma.odaklan());
}

export async function gonder() {
  const metin = yazma.metin().trim();
  if (!metin || S.gonderiliyor || !yazma.gonderebilir()) return;
  const id = S.aktif;
  const yazilan = yazma.metin();
  S.gonderiliyor = true;
  S.hata = null;
  S.bildirim = null;
  ciz();
  const r = await cagir("sohbet.gonder", { id, metin });
  S.gonderiliyor = false;
  if (r.hata) {
    // Metin kutuda durur.
    // "Yeniden dene" kutudaki metni göndersin, geçmişteki son mesajı değil.
    if (S.aktif === id) S.hata = { ...r.hata, gonderim: true };
    else basarisiz(r);
    return ciz();
  }
  yazma.gonderildi(id, yazilan);
  if (id === null && S.aktif === null) {
    S.aktif = r.id;
    await sohbetAc(r.id, false);
  }
  dibeIn();
  ciz();
}

export const dibeIn = () => dispatchEvent(new Event("kosum:dibe"));

export async function durdur() {
  if (S.aktif) basarisiz(await cagir("sohbet.durdur", S.aktif));
}

export async function yenidenDene() {
  const id = S.aktif;
  if (!id) return gonder();
  const onceki = S.hata;
  S.hata = null;
  dibeIn();
  ciz();
  const r = await cagir("sohbet.yenidenDene", id);
  if (r.hata && S.aktif === id) { S.hata = r.hata || onceki; ciz(); }
}

let yenidenAciliyor = false;
export const girisYenileniyorMu = () => yenidenAciliyor;

export async function girisBasla(yontem) {
  yenidenAciliyor = !!S.girisBekliyor;
  S.girisBekliyor = { yontem, baglanti: null };
  S.girisHatasi = null;
  ciz();
  const r = await cagir("giris.basla", { yontem });
  yenidenAciliyor = false;
  if (r.hata) {
    S.girisBekliyor = null;
    S.girisHatasi = r.hata.mesaj || "Giriş başlatılamadı. Yeniden dene.";
  } else if (S.girisBekliyor) S.girisBekliyor.baglanti = r.baglanti || null;
  ciz();
}

export async function girisIptal() {
  S.girisBekliyor = null;
  ciz();
  basarisiz(await cagir("giris.iptal"));
}

export async function cikis() {
  if (basarisiz(await cagir("giris.cik"))) return;
  yeniSohbet();
  S.girisHatasi = null;
  S.adim = "giris";
  ciz();
}

export async function klasorSec() {
  const r = await cagir("ayar.klasorSec");
  if (basarisiz(r) || r.iptal) return;
  const d = await cagir("durum");
  if (!d.hata) S.durum = d;
  ciz();
}
