// Uygulamanın ve komut satırının ortak parçaları: yollar, ayar, jeton, sürüm, günlük, hata adları.
// Electron'a dokunmaz; komut satırı da bunu kullanır.
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import crypto from "node:crypto";

export const WIN = process.platform === "win32", MAC = process.platform === "darwin", AD = "Koşum";
export const EV = os.homedir();
export const VERI = path.resolve(process.env.KOSUM_VERI || path.join(EV, ".kosum"));
export const UYGULAMA = path.resolve(import.meta.dirname, "..");
export const SUNUCU = (process.env.SUNUCU || "https://yz.derlem.org").replace(/\/+$/, "");
export const YAYIN = (process.env.KOSUM_YAYIN || "https://github.com/kaahndemir/kosum/releases").replace(/\/+$/, "");
export const PROGRAM = path.join(EV, ".kosum", "program");

const METIN = {
  sunucu: "Kulübün model sunucusuna ulaşılamıyor. Yazdığın duruyor, sunucu açılınca yeniden gönder.",
  yogun: "Aynı anda çok istek var. Biraz bekleyip yeniden dene.",
  oturum: "Oturumun süresi doldu. Devam etmek için yeniden giriş yap.",
  internet: "İnternet bağlantısı yok.",
  sinir: "Bu cevapta çok fazla adım atıldı, Koşum durdurdu.",
  uzun: "Bu sohbet çok uzadı. Yeni bir sohbet aç.",
  motor: "Koşum'un çalışan parçası kapandı. Koşum'u kapatıp yeniden aç.",
  diger: "Cevap alınamadı. Yeniden dene.",
};
export const hata = (tur, mesaj) => ({ tur, mesaj: mesaj || METIN[tur] || METIN.diger, yenidenDenenir: !["oturum", "uzun", "motor"].includes(tur) });
export class KosumHata extends Error {
  constructor(tur, mesaj) { super(mesaj || METIN[tur] || METIN.diger); this.tur = tur; }
}
// Sunucunun cevap kodundan hata türü.
export const kodTuru = (kod) => (kod === 401 ? "oturum" : kod === 429 ? "yogun" : kod === 413 ? "uzun" : kod >= 500 || kod === 0 ? "sunucu" : "diger");

export function veriHazirla() {
  fs.mkdirSync(VERI, { recursive: true, mode: 0o700 });
  try { fs.chmodSync(VERI, 0o700); } catch {}
}
export const oku = (dosya) => { try { return fs.readFileSync(dosya, "utf8"); } catch { return ""; } };
const jsonOku = (dosya) => { try { return JSON.parse(fs.readFileSync(dosya, "utf8")); } catch { return null; } };
// Önce yanına yazılır, sonra yerine geçer: yarım dosya kalmaz, izin her zaman 0600.
export function yaz(dosya, icerik) {
  const gecici = dosya + "." + crypto.randomBytes(6).toString("hex");
  fs.mkdirSync(path.dirname(dosya), { recursive: true, mode: 0o700 });
  fs.writeFileSync(gecici, icerik, { mode: 0o600, flag: "wx" });
  fs.renameSync(gecici, dosya);
}

const JETON = () => path.join(VERI, "jeton"), RESIM = () => path.join(VERI, "resim");
export function jetonOku() {
  const k = jsonOku(JETON());
  return k && typeof k.jeton === "string" && k.bitis > Date.now() && /^[a-z0-9_-]{1,40}$/i.test(k.login || "") ? k : null;
}
export const jetonYaz = (k) => yaz(JETON(), JSON.stringify(k));
export function jetonSil() { fs.rmSync(JETON(), { force: true }); fs.rmSync(RESIM(), { force: true }); }
export const resimOku = () => { const r = oku(RESIM()); return r.startsWith("data:image/") ? r : null; };
export const resimYaz = (veri) => yaz(RESIM(), veri);

export function ayarOku() {
  const a = jsonOku(path.join(VERI, "ayar.json")) || {};
  return {
    tema: ["sistem", "acik", "koyu"].includes(a.tema) ? a.tema : "sistem",
    klasor: typeof a.klasor === "string" && path.isAbsolute(a.klasor) ? a.klasor : path.join(EV, "kosum-calisma"),
    ilkAcilisBitti: a.ilkAcilisBitti === true,
  };
}
export function ayarYaz(degisen) {
  const a = { ...ayarOku(), ...degisen };
  yaz(path.join(VERI, "ayar.json"), JSON.stringify(a));
  return a;
}
export const kisaYol = (yol) => (yol === EV ? "~" : yol.startsWith(EV + path.sep) ? "~" + yol.slice(EV.length) : yol);
export const gercekYol = (yol) => { try { return fs.realpathSync(yol); } catch { return path.resolve(yol); } };

// Sürüm kurulumun yazdığı dosyadan okunur; Mac'te uygulama .app içinde olduğu için ikinci yere de bakılır.
export function surum() {
  const s = oku(path.join(UYGULAMA, "..", "surum")).trim() || oku(path.join(PROGRAM, "surum")).trim() || jsonOku(path.join(UYGULAMA, "package.json"))?.version || "0.0.0";
  return s.replace(/^v/, "");
}

// Günlükler en çok 1 MB. Verilen sırlar yazılmadan önce silinir.
export function gunluk(ad, metin, sirlar = []) {
  try {
    const dosya = path.join(VERI, "kayit", ad + ".log");
    fs.mkdirSync(path.dirname(dosya), { recursive: true, mode: 0o700 });
    let m = String(metin);
    for (const s of sirlar) if (s) m = m.replaceAll(s, "***");
    if ((fs.statSync(dosya, { throwIfNoEntry: false })?.size || 0) > 1e6) fs.renameSync(dosya, dosya + ".eski");
    fs.appendFileSync(dosya, m.endsWith("\n") ? m : m + "\n", { mode: 0o600 });
  } catch {}
}

// data: satırlarını tek tek verir.
export async function* sseOku(govde) {
  const cozucu = new TextDecoder();
  let artan = "";
  for await (const parca of govde) {
    artan += cozucu.decode(parca, { stream: true });
    const satirlar = artan.split("\n");
    artan = satirlar.pop();
    for (const s of satirlar) if (s.startsWith("data:")) yield s.slice(5).trim();
  }
}
