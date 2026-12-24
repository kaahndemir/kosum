// Terminal komutu. Electron'un Node kipinde (ELECTRON_RUN_AS_NODE=1) ya da düz Node ile çalışır.
import { spawn } from "node:child_process"; import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";
import { AD, UYGULAMA, PROGRAM, SUNUCU, KosumHata, hata, kodTuru, surum, jetonOku, jetonSil, sseOku } from "../ana/ortak.mjs";
import { cevir } from "../ana/ceviri.mjs";
import { sonSurum, yeniMi, betikCalistir } from "../ana/guncelle.mjs";

const YARDIM = `${AD}: 42 İstanbul Yapay Zekâ Kulübü
Bilge ile geliştirilmiştir. Yanlış cevap verebilir, kişisel bilgi yazma.

  kosum                          pencereyi açar
  kosum sor "soru"               Bilge'ye sorar; dosya ve komut kullanmaz
  kosum cevir [--tr|--en] "metin"  çevirir; --tr Türkçeye, --en İngilizceye
  kosum guncelle                 yeni sürüm varsa kurar
  kosum surum                    sürümü yazar
  kosum kaldir                   programı kaldırır, sohbetlerin kalır
  kosum yardim                   bu yazı

Metni boru ile de verebilirsin:  cat hata.txt | kosum sor "bu hata ne demek"
`;

const hataYaz = (m) => process.stderr.write(m + "\n");
function kimlik() {
  const k = jetonOku();
  if (!k) { hataYaz("Önce Koşum'u aç ve 42 ile giriş yap."); process.exit(2); }
  return k;
}
async function stdinOku() {
  if (process.stdin.isTTY) return "";
  let s = "";
  process.stdin.setEncoding("utf8");
  for await (const p of process.stdin) { s += p; if (s.length > 100000) throw new KosumHata("uzun", "Metin çok uzun."); }
  return s.trim();
}
// Harflerden ve sık sözcüklerden tahmin: Türkçeyse İngilizceye, değilse Türkçeye.
export const hedefTahmin = (m) => (/[çğışöüÇĞİŞÖÜ]/.test(m) || /(^|\s)(bir|ve|bu|ile|icin|degil|merhaba|selam|nasil|ne|evet|hayir|var|yok|ben|sen|mi|neden|kadar)(\s|[.,!?]|$)/i.test(m) ? "en" : "tr");
const temiz = (s) => s.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, "");

async function sor(soru) {
  const k = kimlik();
  const bilgi = fs.readFileSync(path.join(UYGULAMA, "bilgi.md"), "utf8").split("\n").filter((s) => !s.startsWith("Dosya okumak")).join("\n");
  let c;
  try {
    c = await fetch(SUNUCU + "/v1/chat/completions", { method: "POST", headers: { authorization: "Bearer " + k.jeton, "content-type": "application/json" }, body: JSON.stringify({ model: "bilge-9b", stream: true, temperature: 0.2, max_tokens: 1200, messages: [{ role: "system", content: bilgi }, { role: "user", content: soru }] }) });
  } catch { throw new KosumHata("sunucu"); }
  if (c.status === 401) jetonSil();
  if (!c.ok) throw new KosumHata(kodTuru(c.status));
  let yazildi = false;
  try {
    for await (const veri of sseOku(c.body)) {
      if (!veri.startsWith("{")) continue;
      const t = JSON.parse(veri).choices?.[0]?.delta?.content;
      // Model çıktısındaki denetim karakterleri terminali bozmasın.
      if (t) { yazildi = true; process.stdout.write(temiz(t)); }
    }
  } catch { throw new KosumHata("sunucu", "Cevap yarıda kesildi."); }
  if (!yazildi) throw new KosumHata("diger");
  process.stdout.write("\n");
}

async function calistir([komut, ...arg]) {
  if (komut === undefined) {
    const ortam = { ...process.env };
    delete ortam.ELECTRON_RUN_AS_NODE; delete ortam.NODE_OPTIONS;
    if (!process.versions.electron) { hataYaz(YARDIM); return 1; }
    spawn(process.execPath, [UYGULAMA], { detached: true, stdio: "ignore", env: ortam }).unref();
    return 0;
  }
  if (["yardim", "--yardim", "-h", "--help"].includes(komut)) { process.stdout.write(YARDIM); return 0; }
  if (["surum", "--surum", "-v", "--version"].includes(komut)) { console.log(surum()); return 0; }
  if (komut === "sor") {
    const soru = [arg.join(" ").trim(), await stdinOku()].filter(Boolean).join("\n\n");
    if (!soru) { hataYaz('Ne sorduğunu yaz: kosum sor "soru"'); return 1; }
    await sor(soru);
    return 0;
  }
  if (komut === "cevir") {
    let hedef = null;
    if (arg[0] === "--tr" || arg[0] === "--en") hedef = arg.shift().slice(2);
    const metin = arg.join(" ").trim() || (await stdinOku());
    if (!metin) { hataYaz('Çevrilecek metni yaz: kosum cevir "metin"'); return 1; }
    if (metin.length > 4000) { hataYaz("Metin çok uzun. En çok 4000 karakter çevrilir."); return 1; }
    const k = kimlik();
    try { await cevir({ metin, hedef: hedef || hedefTahmin(metin), jeton: k.jeton, ek: (t) => process.stdout.write(temiz(t)) }); } catch (e) { if (e.tur === "oturum") jetonSil(); throw e; }
    process.stdout.write("\n");
    return 0;
  }
  if (komut === "guncelle") {
    let s;
    try { s = await sonSurum(); } catch { throw new KosumHata("internet", "Güncelleme denetlenemedi. İnternet bağlantını kontrol et."); }
    if (!s || !yeniMi(s, surum())) { console.log("Koşum güncel: " + surum()); return 0; }
    console.log(`Koşum ${s} kuruluyor.`);
    await betikCalistir(s, { cikti: "inherit" });
    console.log("Güncellendi. Koşum açıksa kapatıp yeniden aç.");
    return 0;
  }
  if (komut === "kaldir") {
    // Kaldırmayı kurulum betiği bilir; kurulu sürümünki kullanılır.
    await betikCalistir(surum(), { arg: ["kaldir"], cikti: "inherit" });
    return 0;
  }
  hataYaz("Bilinmeyen komut: " + temiz(komut) + "\n\n" + YARDIM);
  return 1;
}

process.stdout.on("error", () => process.exit(0));
calistir(process.argv.slice(2)).then((kod) => { process.exitCode = kod; }, (e) => {
  hataYaz(e instanceof KosumHata ? hata(e.tur, e.message).mesaj : "Beklenmeyen bir sorun oldu.");
  process.exitCode = 1;
});
