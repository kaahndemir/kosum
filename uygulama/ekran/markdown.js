// Model çıktısı güvenilmez: yalnız tanıdığımız biçimler DOM düğümü olur, gerisi düz metin kalır.
// HTML yorumlanmaz, uzak resim yüklenmez, bağlantılar yalnız sistem tarayıcısında açılır.
import { h, doldur } from "./dom.js";
import { ikon } from "./ikon.js";
import { renklendir, DIL_ADI } from "./renk.js";
import { cagir, basarisiz } from "./durum.js";

const CIT = /^ {0,3}(`{3,}|~{3,})[ \t]*([^\s`]*)/;
const BASLIK = /^ {0,3}(#{1,6})[ \t]+(.*)$/;
const CIZGI = /^ {0,3}([-*_])[ \t]*(?:\1[ \t]*){2,}$/;
const OGE = /^([ \t]*)([-*+]|\d{1,9}[.)])[ \t]+(.*)$/;
const ALINTI = /^ {0,3}>[ \t]?/;
const AYRAC = /^[ \t]*\|?[ \t]*:?-+:?[ \t]*(\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;

// Metni üst düzey bloklara böler. Her bloğun ham metni, akışta yalnız değişeni yeniden çizmeye yarar.
export function bloklar(metin) {
  const s = metin.replace(/\r\n?/g, "\n").split("\n");
  const b = [];
  let i = 0;
  const tabloMu = (n) => s[n].includes("|") && n + 1 < s.length && s[n + 1].includes("|") && AYRAC.test(s[n + 1]);
  const yeniBlok = (n) => CIT.test(s[n]) || BASLIK.test(s[n]) || CIZGI.test(s[n]) || OGE.test(s[n]) || ALINTI.test(s[n]) || tabloMu(n);
  while (i < s.length) {
    const bas = i;
    let tur;
    let m;
    if (!s[i].trim()) { i++; continue; }
    if ((m = s[i].match(CIT))) {
      const kapa = new RegExp(`^ {0,3}${m[1][0]}{${m[1].length},}[ \\t]*$`);
      i++;
      while (i < s.length && !kapa.test(s[i])) i++;
      const govde = s.slice(bas + 1, i);
      if (i < s.length) i++;
      b.push({ tur: "kod", dil: m[2].toLowerCase(), govde: govde.join("\n"), ham: s.slice(bas, i).join("\n") });
      continue;
    }
    if (BASLIK.test(s[i])) { tur = "baslik"; i++; }
    else if (CIZGI.test(s[i])) { tur = "cizgi"; i++; }
    else if (ALINTI.test(s[i])) { tur = "alinti"; while (i < s.length && ALINTI.test(s[i])) i++; }
    else if (tabloMu(i)) { tur = "tablo"; i += 2; while (i < s.length && s[i].includes("|") && s[i].trim()) i++; }
    else if (OGE.test(s[i])) {
      tur = "liste";
      i++;
      while (i < s.length) {
        if (OGE.test(s[i]) || /^[ \t]{2,}\S/.test(s[i])) i++;
        else if (!s[i].trim() && i + 1 < s.length && (OGE.test(s[i + 1]) || /^[ \t]{2,}\S/.test(s[i + 1]))) i++;
        else if (s[i].trim() && !yeniBlok(i) && s[i - 1].trim()) i++;
        else break;
      }
    } else { tur = "p"; i++; while (i < s.length && s[i].trim() && !yeniBlok(i)) i++; }
    b.push({ tur, ham: s.slice(bas, i).join("\n") });
  }
  return b;
}

function baglanti(url, icerik) {
  if (!/^https?:\/\/[^\s]+$/i.test(url)) return h("span", null, icerik, " (", url, ")");
  return h("button", { class: "bag", type: "button", role: "link", title: url, onclick: async () => basarisiz(await cagir("ac.disari", url)) }, icerik);
}

// Satır içi biçimler. Vurgu işaretleri yalnız boşluksuz bitişikse sayılır (int *p bozulmasın).
const IC = /(\\[\\`*_~[\]()#+\-.!|>])|(`+)([\s\S]*?[^`])\2(?!`)|(!?)\[([^\]\n]*)\]\(\s*([^()\s]*(?:\([^()\s]*\)[^()\s]*)*)(?:\s+"[^"\n]*")?\s*\)|<(https?:\/\/[^\s<>]+)>|(https?:\/\/[^\s<>()"'`]*[^\s<>()"'`.,;:!?\]*_])|\*\*(?=\S)([\s\S]*?\S)\*\*|(?<![\p{L}\p{N}_])__(?=\S)([\s\S]*?\S)__(?![\p{L}\p{N}_])|~~(?=\S)([\s\S]*?\S)~~|\*(?=[^\s*])([^*]*?[^\s*])\*(?![\p{L}\p{N}*])|(?<![\p{L}\p{N}_])_(?=[^\s_])([^_]*?[^\s_])_(?![\p{L}\p{N}_])|(\n)/gu;

export function satirIci(metin, derinlik = 0) {
  if (derinlik > 6 || metin.length > 50000) return [metin];
  const sonuc = [];
  const ic = (t) => satirIci(t, derinlik + 1);
  let son = 0;
  for (const m of metin.matchAll(new RegExp(IC.source, IC.flags))) {
    if (m.index > son) sonuc.push(metin.slice(son, m.index));
    son = m.index + m[0].length;
    const [, kacis, , kod, resim, ad, url, koseli, ciplak, k1, k2, ustu, e1, e2, satir] = m;
    if (kacis) sonuc.push(kacis[1]);
    else if (kod !== undefined) sonuc.push(h("code", null, /^ [\s\S]* $/.test(kod) ? kod.slice(1, -1) : kod));
    else if (url !== undefined) sonuc.push(resim ? baglanti(url, "Resim: " + (ad || url)) : baglanti(url, ad ? ic(ad) : url));
    else if (koseli || ciplak) sonuc.push(baglanti(koseli || ciplak, koseli || ciplak));
    else if (k1 || k2) sonuc.push(h("strong", null, ic(k1 || k2)));
    else if (ustu) sonuc.push(h("del", null, ic(ustu)));
    else if (e1 || e2) sonuc.push(h("em", null, ic(e1 || e2)));
    else if (satir) sonuc.push(h("br"));
  }
  if (son < metin.length) sonuc.push(metin.slice(son));
  return sonuc;
}

function liste(satirlar) {
  // Girintiye göre iç içe liste kurar.
  const kok = [];
  const yigin = [];
  for (const x of satirlar) {
    const m = x.match(OGE);
    if (m) {
      const girinti = m[1].replace(/\t/g, "    ").length;
      const sirali = /\d/.test(m[2]);
      while (yigin.length && girinti < yigin.at(-1).girinti) yigin.pop();
      let ust = yigin.at(-1);
      if (!ust || girinti > ust.girinti + 1 || ust.sirali !== sirali) {
        if (ust && girinti <= ust.girinti + 1) yigin.pop();
        const dugum = h(sirali ? "ol" : "ul", sirali && parseInt(m[2], 10) > 1 ? { start: parseInt(m[2], 10) } : null);
        const baba = yigin.at(-1);
        (baba ? baba.dugum.lastChild : { append: (d) => kok.push(d) }).append(dugum);
        ust = { girinti, sirali, dugum };
        yigin.push(ust);
      }
      ust.dugum.append(h("li", null, satirIci(m[3])));
    } else if (x.trim() && yigin.length) yigin.at(-1).dugum.lastChild.append(" ", ...satirIci(x.trim()));
  }
  return kok;
}

const hucreler = (x) => x.trim().replace(/^\||(?<!\\)\|$/g, "").split(/(?<!\\)\|/).map((t) => t.trim().replace(/\\\|/g, "|"));

export function kodKutusu(govde, dil) {
  const satir = govde.split("\n").length;
  const pre = h("pre", { tabIndex: 0, "aria-label": `${DIL_ADI[dil] || "Kod"} kodu` }, h("code", null, renklendir(govde, dil)));
  const yazi = h("span", null, "Kopyala");
  const kopyala = h("button", { class: "btn ghost kucuk", type: "button", onclick: async () => {
    if (basarisiz(await cagir("pano.yaz", govde))) return;
    yazi.textContent = "Kopyalandı";
    setTimeout(() => (yazi.textContent = "Kopyala"), 1800);
  } }, ikon("kopya"), yazi);
  const kutu = h("div", { class: "kod" }, h("header", null, h("span", null, DIL_ADI[dil] || dil || "Kod"), kopyala), pre);
  if (satir > 12) {
    pre.classList.add("kisa");
    const daha = h("button", { class: "daha", type: "button", "aria-expanded": "false", onclick: () => ac(!kutu.acik) }, `Tümünü göster (${satir} satır)`);
    const ac = (acik) => {
      kutu.acik = acik;
      pre.classList.toggle("kisa", !acik);
      daha.textContent = acik ? "Daralt" : `Tümünü göster (${satir} satır)`;
      daha.setAttribute("aria-expanded", String(acik));
    };
    kutu.ac = ac;
    kutu.append(daha);
  }
  return kutu;
}

// Alıntı içinde alıntı sınırlı: binlerce ">" yığını taşırıp sohbeti boş bırakmasın.
function blokDugumu(b, derinlik = 0) {
  const s = b.ham.split("\n");
  if (b.tur === "kod") return kodKutusu(b.govde, b.dil);
  if (b.tur === "baslik") { const m = s[0].match(BASLIK); return h("h" + Math.min(4, m[1].length + 1), null, satirIci(m[2].replace(/[ \t]+#+[ \t]*$/, ""))); }
  if (b.tur === "cizgi") return h("hr");
  if (b.tur === "alinti") {
    if (derinlik >= 6) return h("p", null, b.ham);
    return h("blockquote", null, bloklar(s.map((x) => x.replace(ALINTI, "")).join("\n")).map((x) => blokDugumu(x, derinlik + 1)));
  }
  if (b.tur === "liste") { const l = liste(s); return l.length === 1 ? l[0] : h("div", null, l); }
  if (b.tur === "tablo") {
    const satir = (x, e) => h("tr", null, hucreler(x).map((c) => h(e, null, satirIci(c))));
    return h("div", { class: "tablo", tabIndex: 0 }, h("table", null, h("thead", null, satir(s[0], "th")), h("tbody", null, s.slice(2).map((x) => satir(x, "td")))));
  }
  return h("p", null, satirIci(b.ham.replace(/^[ \t]+/gm, "")));
}

// Kabı metne göre günceller; değişmeyen bloklara dokunmaz.
export function markdownYaz(kap, metin, akiyor) {
  const yeni = bloklar(metin);
  const eski = kap.hamlar || [];
  yeni.forEach((b, i) => {
    const e = kap.children[i];
    if (e && eski[i] === b.ham) return;
    const d = blokDugumu(b);
    if (e?.acik) d.ac?.(true);
    if (e) e.replaceWith(d);
    else kap.append(d);
  });
  while (kap.children.length > yeni.length) kap.lastChild.remove();
  kap.hamlar = yeni.map((b) => b.ham);
  // Yazılmakta olan uzun kodun son satırları görünsün.
  const son = kap.lastElementChild;
  const pre = son?.classList.contains("kod") ? son.querySelector("pre.kisa") : null;
  if (pre && akiyor) pre.scrollTop = pre.scrollHeight;
}
export const temizle = (kap) => { doldur(kap); kap.hamlar = []; };
