// Ekran ile ana süreç arasındaki tek köprü: window.kosum. Ekran bunun dışında hiçbir şeye ulaşamaz.
const { contextBridge, ipcRenderer } = require("electron");

const cagri = (ad) => (...arg) => ipcRenderer.invoke("kosum", ad, ...arg).catch(() => ({ hata: { tur: "diger", mesaj: "İşlem yapılamadı.", yenidenDenenir: true } }));
const dinleyenler = new Set();
ipcRenderer.on("kosum-olay", (_, olay) => {
  for (const f of [...dinleyenler]) {
    try { f(olay); } catch (e) { console.error(e); }
  }
});
const grup = (on, adlar) => Object.fromEntries(adlar.map((a) => [a, cagri(on + "." + a)]));

contextBridge.exposeInMainWorld("kosum", {
  durum: cagri("durum"),
  giris: grup("giris", ["basla", "iptal", "cik"]),
  sohbet: grup("sohbet", ["liste", "ac", "gonder", "durdur", "adlandir", "sil", "yenidenDene"]),
  izin: grup("izin", ["cevap"]),
  ceviri: grup("ceviri", ["yap", "durdur"]),
  ayar: grup("ayar", ["kaydet", "klasorSec"]),
  guncelle: grup("guncelle", ["denetle", "kur"]),
  ac: grup("ac", ["baglanti", "disari", "klasor"]),
  pano: grup("pano", ["yaz"]),
  olay(f) {
    dinleyenler.add(f);
    return () => dinleyenler.delete(f);
  },
});
