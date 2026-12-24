// 16'lık tek çizgi simgeler ve Meraklı. Hepsi currentColor ile boyanır.
const NS = "http://www.w3.org/2000/svg";
const daire = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const YOL = {
  arti: "M8 3v10M3 8h10",
  ara: daire(7, 7, 4.2) + "M10.2 10.2l3.3 3.3",
  sohbet: "M2.5 3.5h11v7.5H7l-3 2.5V11H2.5z",
  ceviri: "M2 4h7M5.5 2.5V4M7.8 4C7 7 5 9.3 2.5 10.5M3.8 6.5c.9 1.7 2.3 3 4 3.8M8.5 14l2.8-7 2.7 7M9.5 11.8h3.7",
  nokta: "M3.5 8h.01M8 8h.01M12.5 8h.01",
  ayar: "M2 5h7M12 5h2M2 11h2M7 11h7" + daire(10.5, 5, 1.7) + daire(5.5, 11, 1.7),
  cikis: "M6.5 2.5h-4v11h4M10 5l3 3-3 3M13 8H6",
  klasor: "M2 4.5h4l1.5 1.5H14v6.5H2z",
  yukari: "M8 13V3M4 7l4-4 4 4",
  asagi: "M8 3v10M4 9l4 4 4-4",
  dosya: "M4 2h5l3 3v9H4zM9 2v3h3",
  komut: "M3 4.5L6.5 8 3 11.5M8.5 11.5H13",
  sag: "M6 3.5L10.5 8 6 12.5",
  uyari: "M8 2.5l6.5 11h-13zM8 6.5v3.2M8 11.6h.01",
  kopya: "M5.5 5.5h8v8h-8zM10.5 3.5v-1h-8v8h1",
  degistir: "M2.5 5.5h11L11 3M13.5 10.5h-11L5 13",
  tik: "M3 8.5l3.2 3L13 4.5",
  carpi: "M4 4l8 8M12 4l-8 8",
  kenar: "M2 3h12v10H2zM6 3v10",
  kalkan: "M8 2l5 2v4c0 3-2.2 5-5 6-2.8-1-5-3-5-6V4z",
  kalem: "M3 13v-2.5L10.5 3 13 5.5 5.5 13z",
  cop: "M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5l.5 9h6l.5-9",
  dur: "M4.5 4.5h7v7h-7z",
};

function svg(sinif, kutu, ...yollar) {
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("class", sinif);
  s.setAttribute("viewBox", kutu);
  s.setAttribute("aria-hidden", "true");
  for (const [d, ek] of yollar) {
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", d);
    for (const [a, v] of Object.entries(ek || {})) p.setAttribute(a, v);
    s.append(p);
  }
  return s;
}

export const ikon = (ad) => svg("i", "0 0 16 16", [YOL[ad], ad === "dur" ? { class: "dolu" } : ad === "nokta" ? { "stroke-width": "2.5" } : null]);

export const merakli = () => svg("merakli", "0 0 64 64",
  ["M16 36H20V44H15V47H12V51H8V43H12V40H16Z M24 39H28V47H25V50H22V55H18V47H21V44H24Z M31 40H35V48H36V55H32V51H31Z M38 41H42V46H44V49H47V55H43V52H40V49H38Z M45 40H49V44H53V47H55V52H51V50H49V48H46V45H45Z"],
  ["M23 11L48 15.5L47.5 18L50.5 18.5L50 21L53 21.5L52.5 24L55.5 24.5L52 42L49 41.5L48.5 43L17 40L17.5 38L14 37.5L15 32H16.5L20 16H21.5L22 13.5H23Z M24.5 15.5L43 18.8L38 38L19 34.5Z M47 25L52 26L51.4 28.5L46.4 27.5Z M46 30L51 31L50.4 33.5L45.4 32.5Z M45 35L50 36L49.4 38.5L44.4 37.5Z", { "fill-rule": "evenodd" }],
  ["M25 27H28.5V30.5H25Z M32 27H35.5V30.5H32Z"]);

// "Koşum" yazısı. Hücre hücre çizilir; bir hücre tam piksele denk gelince kenarlar keskin kalır. Kaynağı paket/logo/logo.cpp.
export const kosumYazisi = () => svg("kosum-yazi", "0 0 42 14", ["M0 0L2 0L2 4L3 4L3 3L4 3L4 2L5 2L5 1L6 1L6 0L8 0L8 2L7 2L7 3L6 3L6 4L5 4L5 5L4 5L4 6L5 6L5 7L6 7L6 8L7 8L7 9L8 9L8 11L6 11L6 10L5 10L5 9L4 9L4 8L3 8L3 7L2 7L2 11L0 11ZM9 4L10 4L10 3L15 3L15 4L16 4L16 10L15 10L15 11L10 11L10 10L9 10ZM11 5L11 9L14 9L14 5ZM17 4L18 4L18 3L23 3L23 5L19 5L19 6L22 6L22 7L23 7L23 10L22 10L22 11L21 11L21 12L22 12L22 14L19 14L19 11L17 11L17 9L21 9L21 8L18 8L18 7L17 7ZM24 3L26 3L26 9L29 9L29 3L31 3L31 11L25 11L25 10L24 10ZM32 3L41 3L41 4L42 4L42 11L40 11L40 5L38 5L38 11L36 11L36 5L34 5L34 11L32 11Z"]);
