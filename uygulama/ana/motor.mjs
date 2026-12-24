// OpenCode'u açar, kapatır, ölürse bir kez yeniden açar; HTTP isteklerini ve olay akışını yönetir.
// Parola yalnız bu süreçte durur, pencereye gitmez.
import { spawn, spawnSync } from "node:child_process"; import crypto from "node:crypto"; import fs from "node:fs"; import path from "node:path";
import { WIN, EV, VERI, UYGULAMA, PROGRAM, KosumHata, gunluk, yaz, ayarOku, sseOku } from "./ortak.mjs";

// Komutların çalıştığı kabuk sabittir: eklentinin eklediği satır kabuğa göre yazılır. KOSUM_KABUK yalnız deneme için.
const KABUK = () => process.env.KOSUM_KABUK || (WIN ? "powershell.exe" : "/bin/bash");
// Dosya araçlarının hiç dokunamayacağı yerler: veri, program ve uygulamanın kendisi.
const KORUNAN = JSON.stringify([VERI, PROGRAM, UYGULAMA]);

export function ikiliBul() {
  const ad = WIN ? "opencode.exe" : "opencode";
  return [process.env.KOSUM_OPENCODE, path.join(UYGULAMA, "..", ad), path.join(PROGRAM, ad)].find((y) => y && fs.existsSync(y)) || null;
}

// OpenCode'un verisi ayrı bir evde durur; eski sürümün sohbetleri de oradadır.
function ayarKlasoru() {
  const ev = path.join(VERI, "ev"), a = path.join(ev, ".config", "opencode");
  // Buralara sonradan konmuş eklenti, ayar ya da anahtar bir sonraki açılışta çalışmasın: her seferinde baştan kurulur.
  // Sohbetler ev/.local/share altında durur, onlara dokunulmaz.
  fs.mkdirSync(ev, { recursive: true, mode: 0o700 });
  for (const f of fs.readdirSync(ev)) if (/^eklenti-[0-9a-f]{16}$/.test(f)) fs.rmSync(path.join(ev, f), { force: true });
  for (const eski of [".config", ".opencode", ".gitconfig", ".local/share/opencode/auth.json"]) fs.rmSync(path.join(ev, eski), { recursive: true, force: true });
  fs.mkdirSync(path.join(a, "plugin"), { recursive: true, mode: 0o700 });
  // İlk açılışta OpenCode ayar klasörüne bir eklenti paketi kurmaya çalışıp donuyor. Paket kurulu görünürse denemiyor.
  const EK = { "@opencode-ai/plugin": "*" };
  fs.mkdirSync(path.join(a, "node_modules"), { recursive: true });
  const ayar = JSON.parse(fs.readFileSync(path.join(UYGULAMA, "opencode.json"), "utf8"));
  yaz(path.join(a, "opencode.json"), JSON.stringify({ ...ayar, shell: KABUK() }));
  yaz(path.join(a, "package.json"), JSON.stringify({ dependencies: EK }));
  yaz(path.join(a, "package-lock.json"), JSON.stringify({ lockfileVersion: 3, packages: { "": { dependencies: EK } } }));
  yaz(path.join(a, "plugin", "kosum.js"), fs.readFileSync(path.join(UYGULAMA, "ana", "eklenti.mjs")));
  return ev;
}

export function motorKur({ vekil, durum: bildir, olay, baglandi }) {
  let surec = null, adres = "", yetki = "", durum = "aciliyor", kapaniyor = false, kalanDeneme = 1, akisKes = null, saglam = null, isaret = "";
  const bekleyenler = [];
  const degis = (d) => {
    durum = d;
    if (d !== "aciliyor") for (const t of bekleyenler.splice(0)) t();
    bildir(d);
  };

  async function istek(yontem, yol, { govde, klasor, sure = 20e3 } = {}) {
    if (!adres) throw new KosumHata("motor");
    let c;
    try {
      c = await fetch(adres + yol, { method: yontem, headers: { authorization: yetki, ...(klasor ? { "x-opencode-directory": encodeURIComponent(klasor) } : {}), ...(govde ? { "content-type": "application/json" } : {}) }, body: govde ? JSON.stringify(govde) : undefined, signal: AbortSignal.timeout(sure) });
    } catch { throw new KosumHata("motor"); }
    const t = await c.text();
    if (!c.ok) { gunluk("motor", `${yontem} ${yol.split("?")[0]} -> ${c.status}`); throw new KosumHata("diger", c.status === 404 ? "Sohbet bulunamadı." : undefined); }
    try { return t ? JSON.parse(t) : null; } catch { throw new KosumHata("diger"); }
  }

  // Olay akışı kopar ya da sessiz kalırsa yeniden bağlanılır (sunucu 10 saniyede bir yoklama gönderir).
  async function dinle(kendi) {
    let ilk = true;
    while (surec === kendi && !kapaniyor) {
      akisKes = new AbortController();
      let sessiz;
      const uyandir = () => { clearTimeout(sessiz); sessiz = setTimeout(() => akisKes.abort(), 35e3); };
      try {
        uyandir();
        const c = await fetch(adres + "/global/event", { headers: { authorization: yetki }, signal: akisKes.signal });
        if (!c.ok) throw new Error("olay akışı " + c.status);
        for await (const veri of sseOku(c.body)) {
          uyandir();
          let o;
          try { o = JSON.parse(veri).payload; } catch { continue; }
          if (!o?.type) continue;
          if (o.type === "server.connected") {
            if (ilk) { ilk = false; degis("hazir"); } else baglandi();
            continue;
          }
          try { olay(o.type, o.properties || {}); } catch (e) { gunluk("motor", "olay işlenemedi: " + o.type + " " + e.stack); }
        }
      } catch {}
      clearTimeout(sessiz);
      if (surec === kendi && !kapaniyor) await new Promise((t) => setTimeout(t, 300));
    }
  }

  function ac() {
    if (kapaniyor) return;
    const ikili = ikiliBul();
    if (!ikili) { gunluk("motor", "opencode bulunamadı"); return degis("kapali"); }
    degis("aciliyor");
    let cocuk;
    const parola = crypto.randomBytes(32).toString("hex");
    isaret = path.join(VERI, "ev", "eklenti-" + crypto.randomBytes(8).toString("hex"));
    try {
      const ev = ayarKlasoru(), ortam = {};
      // Kullanıcının OPENCODE_* ayarları bizim izin kurallarımızı ezebilir; hiçbiri geçmez.
      for (const [a, d] of Object.entries(process.env)) if (!/^(OPENCODE_|XDG_|ELECTRON_|BUN_)|^(NODE_OPTIONS|MODEL_SIR|KOSUM_KAPI|KOSUM_KORU|KOSUM_KABUK|KOSUM_ISARET)$/i.test(a)) ortam[a] = d;
      Object.assign(ortam, {
        HOME: ev, ...(WIN ? { USERPROFILE: ev } : {}), KOSUM_EV: EV, KOSUM_KORU: KORUNAN, KOSUM_KABUK: KABUK(), KOSUM_ISARET: isaret, BROWSER: "true", NO_PROXY: [process.env.NO_PROXY, "127.0.0.1,localhost"].filter(Boolean).join(","),
        OPENCODE_SERVER_PASSWORD: parola, MODEL_SIR: vekil.sir, KOSUM_KAPI: String(vekil.kapi),
        OPENCODE_DISABLE_AUTOUPDATE: "1", OPENCODE_DISABLE_MODELS_FETCH: "1", OPENCODE_DISABLE_LSP_DOWNLOAD: "1", OPENCODE_DISABLE_CLAUDE_CODE: "1", OPENCODE_DISABLE_PROJECT_CONFIG: "1", OPENCODE_DISABLE_EXTERNAL_SKILLS: "1",
      });
      let cwd = ayarOku().klasor;
      try { fs.mkdirSync(cwd, { recursive: true, mode: 0o700 }); } catch { cwd = ev; }
      cocuk = spawn(ikili, ["serve", "--hostname", "127.0.0.1", "--port", "0"], { cwd, env: ortam, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    } catch (e) { gunluk("motor", "açılamadı: " + e.message); return degis("kapali"); }
    surec = cocuk;
    adres = "";
    yetki = "Basic " + Buffer.from("opencode:" + parola).toString("base64");
    let cikti = "";
    const sure = setTimeout(() => cocuk.kill("SIGKILL"), 60e3);
    const al = (p) => {
      gunluk("motor", p.toString(), [parola, vekil.sir]);
      if (adres) return;
      cikti += p;
      const m = /listening on (http:\/\/127\.0\.0\.1:\d+)/.exec(cikti);
      if (m) { adres = m[1]; clearTimeout(sure); saglam = setTimeout(() => (kalanDeneme = 1), 120e3); saglam.unref?.(); dinle(cocuk); }
    };
    cocuk.stdout.on("data", al);
    cocuk.stderr.on("data", al);
    let bitti = false;
    const oldu = () => {
      if (bitti) return;
      bitti = true;
      clearTimeout(sure); clearTimeout(saglam);
      if (surec !== cocuk) return;
      surec = null; adres = ""; akisKes?.abort();
      if (kapaniyor) return;
      gunluk("motor", "opencode beklenmedik şekilde kapandı");
      if (kalanDeneme-- > 0) ac(); else degis("kapali");
    };
    cocuk.on("exit", oldu);
    cocuk.on("error", oldu);
  }

  async function kapat() {
    kapaniyor = true;
    akisKes?.abort();
    const c = surec;
    if (!c || c.exitCode !== null || c.signalCode !== null) return;
    const bitti = new Promise((t) => c.once("exit", t));
    const bekle = (ms) => Promise.race([bitti, new Promise((t) => setTimeout(() => t("sure"), ms))]);
    if (WIN) spawnSync("taskkill", ["/PID", String(c.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true });
    else c.kill("SIGTERM");
    if ((await bekle(3000)) === "sure") { c.kill("SIGKILL"); await bekle(1000); }
  }

  return {
    ac, kapat, istek,
    // Komut izni ve klasör sınırı eklentide duruyor. Eklenti yüklendiğini bildirmeden modele hiçbir şey gönderilmez.
    async eklentiBekle() {
      for (let i = 0; i < 100; i++) { if (fs.existsSync(isaret)) return; await new Promise((t) => setTimeout(t, 50)); }
      gunluk("motor", "güvenlik eklentisi yüklenmedi");
      throw new KosumHata("motor", "Koşum'un güvenlik parçası açılamadı. Koşum'u kapatıp yeniden aç.");
    },
    get durum() { return durum; },
    get pid() { return surec?.pid; },
    async hazirBekle(ms = 30e3) {
      if (durum === "aciliyor") await new Promise((t) => { bekleyenler.push(t); setTimeout(t, ms); });
      if (durum !== "hazir") throw new KosumHata("motor", durum === "aciliyor" ? "Koşum henüz açılıyor. Birkaç saniye sonra yeniden dene." : undefined);
    },
  };
}
