// Ayarlar: görünüm, çalışma klasörü, sürüm, hakkında, kısayollar.
import { h, doldur, odakKoru } from "./dom.js";
import { S, cagir, basarisiz, ciz, cizen } from "./durum.js";
import { klasorSec } from "./eylem.js";
import { atif, bagla } from "./atif.js";
import { kisayol, SIL_TUSU, HAKKINDA, EV_UYARISI } from "./metin.js";

let kok, ic, denetim = null;

export function ayarKur() {
  ic = h("div", { class: "ic" });
  kok = h("section", { class: "gorunum", id: "g-ayarlar", "aria-label": "Ayarlar", hidden: true }, h("div", { class: "ayarlar" }, ic));
  cizen("ayarlar", ayarCiz);
  return kok;
}

async function temaSec(tema) {
  const eski = S.durum.ayar.tema;
  S.durum.ayar.tema = tema;
  ciz();
  if (basarisiz(await cagir("ayar.kaydet", { tema }))) { S.durum.ayar.tema = eski; ciz(); }
}

async function denetle() {
  denetim = "Denetleniyor";
  ciz("ayarlar");
  const r = await cagir("guncelle.denetle");
  denetim = r.hata ? "Denetlenemedi. İnternet bağlantını kontrol et." : r.surum ? `${r.surum} sürümü hazır.` : "Koşum güncel.";
  const d = await cagir("durum");
  if (!d.hata) S.durum = d;
  S.guncellemeSonra = null;
  ciz();
}

function ayarCiz() {
  kok.hidden = S.gorunum !== "ayarlar";
  if (kok.hidden) { denetim = null; ic.imza = null; return; }
  const d = S.durum;
  const imza = JSON.stringify([d.ayar, d.surum, d.korumasiz, denetim]);
  if (ic.imza === imza) return;
  ic.imza = imza;
  const satir = (sol, sag, sinif = "") => h("div", { class: "a-satir " + sinif }, h("div", { class: "sol" }, sol), sag);
  const dugme = (ad, is, etiket) => h("button", { class: "btn", type: "button", "data-odak": "a:" + (etiket || ad), "aria-label": etiket, onclick: is }, ad);
  const temalar = [["sistem", "Sistem"], ["acik", "Açık"], ["koyu", "Koyu"]];
  const radyo = h("div", { class: "radyo", role: "radiogroup", "aria-label": "Tema", onkeydown: (e) => {
    const yon = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!yon) return;
    e.preventDefault();
    const n = temalar.findIndex(([v]) => v === S.durum.ayar.tema);
    const [v] = temalar[(n + yon + 3) % 3];
    temaSec(v);
    requestAnimationFrame(() => requestAnimationFrame(() => ic.querySelector(`[data-odak="tema:${v}"]`)?.focus()));
  } }, temalar.map(([v, a]) => h("button", { type: "button", role: "radio", "aria-checked": String(d.ayar.tema === v), tabIndex: d.ayar.tema === v ? 0 : -1, "data-odak": "tema:" + v, onclick: () => temaSec(v) }, a)));
  const kisayollar = [["Yeni sohbet", kisayol("N")], ["Sohbet ara", kisayol("K")], ["Kenar çubuğu", kisayol("B")], ["Sohbet", kisayol("1")], ["Çeviri", kisayol("2")], ["Ayarlar", kisayol(",")], ["Gönder", "Enter"], ["Yeni satır", "Shift Enter"], ["Çevir", kisayol("Enter")], ["Sohbeti yeniden adlandır", "F2"], ["Sohbeti sil", SIL_TUSU], ["Durdur ya da kapat", "Esc"]];
  odakKoru(ic, () => doldur(ic,
    h("h2", null, "Görünüm"), satir("Tema", radyo),
    h("h2", null, "Çalışma"),
    satir(["Çalışma klasörü", h("small", null, `${d.ayar.klasorKisa}. Yeni sohbetler bu klasörde açılır.`)], [dugme("Aç", async () => basarisiz(await cagir("ac.klasor")), "Çalışma klasörünü aç"), dugme("Değiştir", klasorSec, "Çalışma klasörünü değiştir")]),
    d.ayar.evKlasoru && satir(h("small", null, EV_UYARISI), null, "kisa kotu"),
    h("h2", null, "Sürüm"),
    satir(["Koşum " + d.surum, denetim && h("small", { role: "status" }, denetim)], dugme("Güncelleme denetle", denetle)),
    d.korumasiz && satir(h("small", null, "Bu bilgisayar uygulamanın ek korumasını desteklemiyor. Koşum yine çalışır."), null, "kisa"),
    h("h2", null, "Hakkında"),
    h("div", { class: "a-metin" }, HAKKINDA),
    h("div", { class: "a-satirlar-atif" }, atif()),
    h("div", { class: "a-baglar" }, bagla("bilge-lisans", "Bilge lisansı ve kullanım koşulları"), bagla("gemma-sartlar", "Gemma koşulları"), bagla("gemma-yasak", "Gemma yasak kullanım listesi")),
    h("div", { class: "a-metin" }, "Koşum açık kaynaklı bir öğrenci kulübü projesidir. TÜBİTAK'ın ya da 42'nin resmî hizmeti değildir. Meraklı maskotu ve kulüp adı lisansa dahil değildir. Motor: OpenCode (MIT). Yazı tipi: Inter (SIL OFL 1.1)."),
    h("div", { class: "a-baglar" }, bagla("lisans", "Koşum lisansı"), bagla("kaynak", "Kaynak kodu"), bagla("sorun", "Sorun bildir"), bagla("sunucu-durum", "Sunucu durumu")),
    h("h2", null, "Kısayollar"),
    kisayollar.map(([a, k]) => satir(a, h("kbd", null, k), "kisa"))));
}
