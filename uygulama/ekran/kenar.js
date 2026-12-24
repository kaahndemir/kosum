// Kenar çubuğu: yeni sohbet, arama, günlere ayrılmış sohbet listesi.
import { h, doldur, odakKoru, duyur } from "./dom.js";
import { ikon } from "./ikon.js";
import { S, cagir, basarisiz, ciz, cizen } from "./durum.js";
import { sohbetAc, yeniSohbet } from "./eylem.js";
import { menuAc } from "./menu.js";
import { kisayol, SIL_TUSU } from "./metin.js";

let kok, ust, liste, aramaKutusu, aramaGirdisi, aramaDugmesi;
let arama = null;  // null = kapalı, metin = açık
let duzenlenen = null, silinecek = null, taslakAd = "";

const odakla = (anahtar) => requestAnimationFrame(() => kok.querySelector(`[data-odak="${CSS.escape(anahtar)}"]`)?.focus());

export function araAc() {
  S.kenarKapali = false;
  arama ??= "";
  ciz();
  requestAnimationFrame(() => { aramaGirdisi.focus(); aramaGirdisi.select(); });
}

export function kenarVazgec() {
  if (arama !== null) { arama = null; aramaGirdisi.value = ""; ciz("kenar"); requestAnimationFrame(() => aramaDugmesi.focus()); return true; }
  const id = duzenlenen || silinecek;
  if (!id) return false;
  duzenlenen = silinecek = null;
  ciz("kenar");
  odakla("s:" + id);
  return true;
}

export function kenarKur() {
  aramaDugmesi = h("button", { class: "satir", type: "button", onclick: araAc }, ikon("ara"), "Sohbet ara", h("kbd", null, kisayol("K")));
  aramaGirdisi = h("input", { type: "text", "aria-label": "Sohbetlerde ara", placeholder: "Sohbet ara", "data-odak": "ara", spellcheck: "false",
    oninput: () => { arama = aramaGirdisi.value; ciz("kenar"); },
    onkeydown: (e) => {
      const ilk = liste.querySelector(".ad");
      if (e.key === "ArrowDown") { e.preventDefault(); ilk?.focus(); }
      if (e.key === "Enter") { e.preventDefault(); ilk?.click(); }
    } });
  aramaKutusu = h("div", { class: "ara" }, ikon("ara"), aramaGirdisi, h("button", { class: "ib", type: "button", "aria-label": "Aramayı kapat", onclick: kenarVazgec }, ikon("carpi")));
  ust = h("div", { class: "kenar-ust" },
    h("button", { class: "satir", type: "button", onclick: yeniSohbet }, ikon("arti"), "Yeni sohbet", h("kbd", null, kisayol("N"))),
    aramaDugmesi, aramaKutusu);
  liste = h("nav", { class: "liste", "aria-label": "Sohbetler", onkeydown: listeTusu });
  kok = h("aside", { class: "kenar", "aria-label": "Kenar çubuğu" }, ust, liste);
  cizen("kenar", kenarCiz);
  return kok;
}

function listeTusu(e) {
  const d = e.target.closest(".ad");
  if (!d) return;
  const hepsi = [...liste.querySelectorAll(".ad")];
  const n = hepsi.indexOf(d);
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); hepsi[n + (e.key === "ArrowDown" ? 1 : -1)]?.focus(); }
  else if (e.key === "F2") { e.preventDefault(); adlandir(d.dataset.id); }
  else if (e.key === "Delete" || (e.key === "Backspace" && e.metaKey)) { e.preventDefault(); silSor(d.dataset.id); }
}

function adlandir(id) {
  duzenlenen = id;
  silinecek = null;
  taslakAd = S.sohbetler.find((s) => s.id === id)?.baslik || "";
  ciz("kenar");
  requestAnimationFrame(() => requestAnimationFrame(() => kok.querySelector(".sohbet-satiri input")?.select()));
  odakla("ad:" + id);
}

async function adKaydet(id, odakDon) {
  if (duzenlenen !== id) return;
  const ad = taslakAd.trim();
  const s = S.sohbetler.find((x) => x.id === id);
  duzenlenen = null;
  if (ad && s && ad !== s.baslik) {
    const eski = s.baslik;
    s.baslik = ad;
    ciz();
    if (basarisiz(await cagir("sohbet.adlandir", id, ad))) { s.baslik = eski; ciz(); }
  } else ciz("kenar");
  if (odakDon) odakla("s:" + id);
}

function silSor(id) {
  silinecek = id;
  duzenlenen = null;
  ciz("kenar");
  odakla("vazgec:" + id);
}

async function sil(id) {
  if (basarisiz(await cagir("sohbet.sil", id))) return;
  silinecek = null;
  S.sohbetler = S.sohbetler.filter((s) => s.id !== id);
  S.taslaklar.delete(id);
  if (S.aktif === id) yeniSohbet();
  ciz();
  duyur("Sohbet silindi.");
}

// Türkçe küçük harf; arayan I ile İ ayrımına takılmasın.
const kucult = (t) => t.toLocaleLowerCase("tr").replace(/ı/g, "i");

function vurgula(ad, q) {
  const i = q ? kucult(ad).indexOf(q) : -1;
  return i < 0 ? ad : [ad.slice(0, i), h("mark", null, ad.slice(i, i + q.length)), ad.slice(i + q.length)];
}

function satir(s, q) {
  if (duzenlenen === s.id) {
    return h("li", { class: "sohbet-satiri secili" }, h("input", { type: "text", "aria-label": "Sohbetin yeni adı", value: taslakAd, maxlength: 100, "data-odak": "ad:" + s.id,
      oninput: (e) => (taslakAd = e.target.value),
      onkeydown: (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); adKaydet(s.id, true); } },
      // Yeniden çizimde de blur olur; odak gerçekten başka yere gittiyse kaydet.
      onblur: (e) => { const g = e.target; setTimeout(() => { if (g.isConnected && document.activeElement !== g) adKaydet(s.id, false); }, 0); } }));
  }
  if (silinecek === s.id) {
    return h("li", { class: "onay", role: "alertdialog", "aria-label": "Sohbeti sil" },
      h("p", null, h("b", null, s.baslik), " silinsin mi? Geri alınamaz."),
      h("div", null,
        h("button", { class: "btn kucuk del", type: "button", "data-odak": "sil:" + s.id, onclick: () => sil(s.id) }, "Sil"),
        h("button", { class: "btn kucuk", type: "button", "data-odak": "vazgec:" + s.id, onclick: kenarVazgec }, "Vazgeç")));
  }
  const secili = s.id === S.aktif && S.gorunum === "sohbet";
  const menu = h("button", { class: "ib", type: "button", "aria-label": `${s.baslik}: seçenekler`, "aria-haspopup": "menu", "aria-expanded": "false", "data-odak": "m:" + s.id,
    onclick: () => menuAc(menu, "Sohbet seçenekleri", [
      { ikon: "kalem", ad: "Yeniden adlandır", kisayol: "F2", odakTasir: true, is: () => adlandir(s.id) },
      { ikon: "cop", ad: "Sil", kisayol: SIL_TUSU, odakTasir: true, is: () => silSor(s.id) },
    ]) }, ikon("nokta"));
  const isaret = s.durum === "izin"
    ? h("span", { class: "isaret", role: "img", "aria-label": "izin bekliyor", title: "İzin bekliyor" }, ikon("kalkan"))
    : s.durum !== "bos" ? h("span", { class: "isaret" }, h("span", { class: "spin", role: "img", "aria-label": "çalışıyor" })) : null;
  return h("li", { class: "sohbet-satiri" + (secili ? " secili" : "") },
    h("button", { class: "ad", type: "button", "data-id": s.id, "data-odak": "s:" + s.id, title: s.baslik, "aria-current": secili ? "page" : undefined, onclick: () => sohbetAc(s.id) }, vurgula(s.baslik, q)),
    isaret, menu);
}

function kenarCiz() {
  aramaDugmesi.hidden = arama !== null;
  aramaKutusu.hidden = arama === null;
  const q = arama ? kucult(arama.trim()) : "";
  const bugun = new Date().setHours(0, 0, 0, 0);
  const gruplar = [["Bugün", []], ["Dün", []], ["Daha önce", []]];
  for (const s of S.sohbetler) {
    if (q && !kucult(s.baslik).includes(q)) continue;
    gruplar[s.degisti >= bugun ? 0 : s.degisti >= bugun - 864e5 ? 1 : 2][1].push(s);
  }
  const imza = JSON.stringify([gruplar.map(([, l]) => l.map((s) => [s.id, s.baslik, s.durum])), S.aktif, S.gorunum, q, duzenlenen, silinecek]);
  if (liste.imza === imza) return;
  liste.imza = imza;
  const dolu = gruplar.filter(([, l]) => l.length);
  odakKoru(liste, () => doldur(liste,
    dolu.map(([ad, l]) => [h("h2", null, ad), h("ul", null, l.map((s) => satir(s, q)))]),
    !dolu.length && h("p", { class: "yok", role: "status" }, q ? "Sonuç yok" : "Henüz sohbet yok")));
}
