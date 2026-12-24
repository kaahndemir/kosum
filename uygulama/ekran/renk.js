// Hafif kod renklendirme: yorum, metin, sayı, anahtar sözcük. Tek geçiş, geri izleme yok.
import { h } from "./dom.js";

const SOZCUK = {
  c: "auto break case char const continue default do double else enum extern float for goto if inline int long register return short signed sizeof static struct switch typedef union unsigned void volatile while size_t ssize_t NULL",
  py: "False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield",
  js: "async await break case catch class const continue default delete do else export extends false finally for from function if import in instanceof let new null of return super switch this throw true try typeof undefined var void while yield",
  sh: "if then else elif fi for while until do done case esac in function return exit export local echo cd set",
};
const TIRNAK = `"(?:[^"\\\\\\n]|\\\\.)*"?|'(?:[^'\\\\\\n]|\\\\.)*'?`;
const KURAL = {
  c: ["\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|$)", TIRNAK],
  py: ["#[^\\n]*", `"""[\\s\\S]*?(?:"""|$)|${TIRNAK}`],
  js: ["\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|$)", `\`(?:[^\`\\\\]|\\\\.)*\`?|${TIRNAK}`],
  sh: ["(?<![^\\s;])#[^\\n]*", TIRNAK],
};
export const DIL_ADI = { c: "C", h: "C", "c++": "C++", cpp: "C++", py: "Python", python: "Python", js: "JavaScript", javascript: "JavaScript", ts: "TypeScript", sh: "Kabuk", bash: "Kabuk", zsh: "Kabuk", shell: "Kabuk", make: "Makefile", makefile: "Makefile", json: "JSON" };
const AILE = { c: "c", h: "c", "c++": "c", cpp: "c", py: "py", python: "py", js: "js", javascript: "js", ts: "js", sh: "sh", bash: "sh", zsh: "sh", shell: "sh" };

export function renklendir(kod, dil) {
  const a = AILE[dil];
  if (!a || kod.length > 20000) return [kod];
  const [yorum, metin] = KURAL[a];
  const desen = new RegExp(`(${yorum})|(${metin})|(\\b\\d[\\w.]*)|([A-Za-z_]\\w*)`, "g");
  const sozcukler = new Set(SOZCUK[a].split(" "));
  const sonuc = [];
  let son = 0;
  for (const m of kod.matchAll(desen)) {
    const sinif = m[1] ? "r-y" : m[2] ? "r-m" : m[3] ? "r-s" : sozcukler.has(m[4]) ? "r-a" : null;
    if (!sinif) continue;
    if (m.index > son) sonuc.push(kod.slice(son, m.index));
    sonuc.push(h("span", { class: sinif }, m[0]));
    son = m.index + m[0].length;
  }
  sonuc.push(kod.slice(son));
  return sonuc;
}
