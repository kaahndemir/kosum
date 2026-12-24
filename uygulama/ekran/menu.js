// Açılır menü: ok tuşları, Home/End, Esc; kapanınca odak açan düğmeye döner.
import { h } from "./dom.js";
import { ikon } from "./ikon.js";

let acik = null;

export function menuKapat(odakDon = true) {
  if (!acik) return false;
  const { kutu, acan } = acik;
  acik = null;
  kutu.remove();
  acan.setAttribute("aria-expanded", "false");
  if (odakDon && acan.isConnected) acan.focus();
  return true;
}

// ogeler: {ad, ikon, kisayol, is} | 'cizgi' | {baslik}
export function menuAc(acan, etiket, ogeler) {
  const ayni = acik?.acan === acan;
  menuKapat(false);
  if (ayni) return;
  const kutu = h("div", { class: "pop", role: "menu", "aria-label": etiket }, ogeler.map((o) => {
    if (o === "cizgi") return h("hr");
    if (o.baslik) return h("p", { class: "baslik", role: "presentation" }, o.baslik);
    return h("button", { class: "satir", type: "button", role: "menuitem", tabIndex: -1, onclick: () => { menuKapat(!o.odakTasir); o.is(); } },
      ikon(o.ikon), h("span", null, o.ad), o.kisayol && h("kbd", null, o.kisayol));
  }));
  document.body.append(kutu);
  const r = acan.getBoundingClientRect();
  kutu.style.left = Math.max(8, Math.min(r.right - kutu.offsetWidth, innerWidth - kutu.offsetWidth - 8)) + "px";
  const alta = r.bottom + 4 + kutu.offsetHeight <= innerHeight - 8;
  kutu.style.top = (alta ? r.bottom + 4 : Math.max(8, r.top - kutu.offsetHeight - 4)) + "px";
  acan.setAttribute("aria-expanded", "true");
  acik = { kutu, acan };
  const dugmeler = [...kutu.querySelectorAll("[role=menuitem]")];
  kutu.addEventListener("keydown", (e) => {
    const n = dugmeler.indexOf(document.activeElement);
    const hedef = { ArrowDown: n + 1, ArrowUp: n - 1, Home: 0, End: dugmeler.length - 1 }[e.key];
    if (hedef !== undefined) { e.preventDefault(); dugmeler.at(hedef % dugmeler.length).focus(); }
    else if (e.key === "Tab") menuKapat();
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); menuKapat(); }
  });
  dugmeler[0]?.focus();
}

addEventListener("pointerdown", (e) => { if (acik && !acik.kutu.contains(e.target) && !acik.acan.contains(e.target)) menuKapat(false); });
addEventListener("resize", () => menuKapat(false));
