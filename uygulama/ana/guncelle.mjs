// Yeni sürüm denetimi, kurulum betiğini indirip çalıştırma, yeniden açma komutu.
import { spawn } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { WIN, MAC, EV, AD, YAYIN, PROGRAM, UYGULAMA, KosumHata, gunluk, oku } from "./ortak.mjs";

// GitHub API yerine /latest yönlendirmesi okunur: kampüs tek IP'den çıkıyor, API sınırı dolar.
// Sürüm ilk adımda çıkmayabilir: depo adresi değişirse /latest önce yeni adrese, oradan sürüme yönlenir.
export async function sonSurum() {
  const sinyal = AbortSignal.timeout(10e3);
  let adres = new URL(YAYIN + "/latest");
  const kok = adres.origin;
  for (let adim = 0; adim < 5; adim++) {
    const hedef = (await fetch(adres, { redirect: "manual", signal: sinyal })).headers.get("location");
    if (!hedef) return null;
    adres = new URL(hedef, adres);
    if (adres.origin !== kok) return null;
    const surum = /\/v(\d+\.\d+\.\d+)\/?$/.exec(adres.pathname)?.[1];
    if (surum) return surum;
  }
  return null;
}
export function yeniMi(yeni, eski) {
  const a = yeni.split(".").map(Number), b = eski.split("-")[0].split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  // Sayılar aynı: ön sürüm (0.3.0-rc1) kurulu olana kesin sürüm (0.3.0) yeni sayılır.
  return eski.includes("-") && !yeni.includes("-");
}

export async function betikCalistir(surum, { arg = [], cikti = "ignore" } = {}) {
  // Ön sürüm (0.3.0-rc1) de kaldırılabilmeli.
  if (!/^\d+\.\d+\.\d+(-[a-z0-9.]+)?$/.test(surum)) throw new KosumHata("diger", "Sürüm numarası anlaşılamadı.");
  const ad = WIN ? "kur.ps1" : "kur.sh", gecici = fs.mkdtempSync(path.join(os.tmpdir(), "kosum-guncelle-"));
  try {
    const dosya = path.join(gecici, ad);
    // Kaldırırken kurulu betik yeter (internet gerekmez); güncellemede yeni sürümünki indirilir.
    const yerel = arg.includes("kaldir") && [PROGRAM, path.join(UYGULAMA, "..")].map((k) => path.join(k, ad)).find((y) => fs.existsSync(y));
    if (yerel) fs.copyFileSync(yerel, dosya);
    else {
      let c;
      try { c = await fetch(`${YAYIN}/download/v${surum}/${ad}`, { signal: AbortSignal.timeout(60e3) }); } catch { throw new KosumHata("internet", "Kurulum betiği indirilemedi. İnternet bağlantını kontrol et."); }
      if (!c.ok) throw new KosumHata("diger", "Kurulum betiği indirilemedi.");
      fs.writeFileSync(dosya, Buffer.from(await c.arrayBuffer()), { mode: 0o700 });
    }
    // kur.ps1 kaldırma isteğini KOSUM değişkeninden okur.
    const ortam = { ...process.env, KOSUM_ACMA: "yok", ...(arg.includes("kaldir") ? { KOSUM: "kaldir" } : {}) };
    delete ortam.ELECTRON_RUN_AS_NODE; delete ortam.NODE_OPTIONS;
    const kod = await new Promise((t) => {
      const p = WIN ? spawn("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", dosya, ...arg], { env: ortam, stdio: cikti, windowsHide: true }) : spawn("bash", [dosya, ...arg], { env: ortam, stdio: cikti });
      if (cikti === "pipe") for (const s of [p.stdout, p.stderr]) s.on("data", (x) => gunluk("guncelle", x.toString()));
      p.on("error", () => t(-1));
      p.on("close", t);
    });
    if (kod !== 0) throw new KosumHata("diger", arg.includes("kaldir") ? "Koşum kaldırılmadı." : "Kurulum tamamlanamadı.");
  } finally { fs.rmSync(gecici, { recursive: true, force: true }); }
}

// Güncellemeden sonra yeni başlatıcıyla açılır; Electron yolu değişmiş olabilir.
export function acmaKomutu() {
  if (MAC) return ["open", ["-n", path.join(EV, "Applications", AD + ".app")]];
  // Windows'ta Electron klasörü sürüm adlıdır; hangisi olduğunu yeni kurulum yazar.
  if (WIN) return [path.join(PROGRAM, "electron-" + oku(path.join(PROGRAM, "electron-surum")).trim(), "electron.exe"), [path.join(PROGRAM, "uygulama")]];
  // Program başka diskteyse ev klasöründeki denetimli başlatıcıdan açılır.
  const baslatici = path.join(EV, ".kosum", "baslatici");
  return [fs.existsSync(baslatici) ? baslatici : path.join(PROGRAM, "kosum"), []];
}
