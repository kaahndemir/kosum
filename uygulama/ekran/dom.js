// Küçük DOM yardımcıları. innerHTML yok: metin her zaman metin düğümü olur.
const OZELLIK = new Set(["value", "checked", "disabled", "hidden", "open", "tabIndex"]);

export function h(etiket, ozellikler, ...cocuklar) {
  const e = document.createElement(etiket);
  for (const [a, d] of Object.entries(ozellikler || {})) {
    if (d === undefined || d === null || d === false) continue;
    if (a.startsWith("on")) e.addEventListener(a.slice(2), d);
    else if (a === "class") e.className = d;
    else if (OZELLIK.has(a)) e[a] = d;
    else e.setAttribute(a, d === true ? "" : d);
  }
  ekle(e, cocuklar);
  return e;
}

export function ekle(e, cocuklar) {
  for (const c of cocuklar.flat(Infinity)) {
    if (c === undefined || c === null || c === false || c === "") continue;
    e.append(c.nodeType ? c : String(c));
  }
  return e;
}

export const doldur = (e, ...cocuklar) => { e.replaceChildren(); return ekle(e, cocuklar); };

// Yeniden çizimde odak kaybolmasın: odaklanabilir öğeler data-odak anahtarı taşır.
export function odakKoru(kap, ciz) {
  const a = document.activeElement;
  const anahtar = a && kap.contains(a) ? a.dataset.odak : null;
  const secim = anahtar && a.tagName === "INPUT" ? [a.selectionStart, a.selectionEnd] : null;
  ciz();
  if (!anahtar) return;
  const y = kap.querySelector(`[data-odak="${CSS.escape(anahtar)}"]`);
  if (!y) return;
  y.focus({ preventScroll: true });
  if (secim) y.setSelectionRange(...secim);
}

export const duyur = (metin) => { const d = document.getElementById("duyuru"); d.textContent = ""; setTimeout(() => (d.textContent = metin), 50); };
