// OpenCode'un içinde çalışan eklenti; motor her açılışta eklenti klasörüne kopyalar. Yalnız Node modülleri kullanır.
// OpenCode'un tek başına kapatmadığı açıklar burada kapanır: sorulmadan çalışan komut, klasörden kaçan dosya yolu.
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { execFile } from "node:child_process";

const WIN = process.platform === "win32";
const PS = /^(pwsh|powershell)(\.exe)?$/i;

// OpenCode izni komutta bulduğu "command" düğümleri için sorar; yalnız yönlendirme, [[ ]], cd gibi biçimlerde hiç sormaz.
// Başa eklenen boş komut her seferinde sordurur. İçinde çalışma klasörü de durur: kart onu gösterir,
// "bu sohbette hep izin ver" de klasörü hesaba katar. donustur.mjs bu satırı ayıklar.
const ONEK = /^(?:: kosum:[A-Za-z0-9_-]*;|Out-Null # kosum:[A-Za-z0-9_-]*)\n/;
function onekle(komut, klasor, kabuk) {
  const k = Buffer.from(klasor).toString("base64url");
  return (PS.test(path.basename(kabuk)) ? `Out-Null # kosum:${k}\n` : `: kosum:${k};\n`) + komut;
}

// Yolun her parçasındaki bağı izler (hedefi henüz olmayan bağlar dahil) ve işletim sisteminin yazdığı harflerle döner.
function gercek(yol) {
  const bol = (y) => y.split(WIN ? /[\\/]/ : "/");
  let su = path.parse(yol).root, bag = 0;
  const parcalar = bol(yol.slice(su.length));
  while (parcalar.length) {
    const ad = parcalar.shift();
    if (!ad || ad === ".") continue;
    if (ad === "..") { su = path.dirname(su); continue; }
    const sonraki = path.join(su, ad);
    let hedef = null;
    try { if (fs.lstatSync(sonraki).isSymbolicLink()) hedef = fs.readlinkSync(sonraki); } catch {}
    if (hedef === null) { su = sonraki; continue; }
    if (++bag > 40) throw new Error("Bu yol kendine dönen bir bağ içeriyor.");
    const kok = path.isAbsolute(hedef) ? path.parse(hedef).root : "";
    if (kok) su = kok;
    parcalar.unshift(...bol(hedef.slice(kok.length)));
  }
  const kalan = [];
  for (let v = su; ; v = path.dirname(v)) {
    try { return path.join(fs.realpathSync.native(v), ...kalan); } catch {}
    if (path.dirname(v) === v) return su;
    kalan.unshift(path.basename(v));
  }
}

const icinde = (yol, kok) => { const r = path.relative(kok, yol); return r !== ".." && !r.startsWith(".." + path.sep) && !path.isAbsolute(r); };
// Windows ".git." ya da ".git::$INDEX_ALLOCATION" yazımını da .git sayar.
const gitMi = (yol) => yol.split(path.sep).some((p) => (WIN ? p.split(":")[0].replace(/[. ]+$/, "") : p).toLowerCase() === ".git");

// ---- Modele verilen ön bilgi ----
// OpenCode modele İngilizce uzun araç tarifleri ve tam yollu bir ortam bilgisi verir. Bilge uzun yolları yanlış kopyalıyor,
// olmayan klasörlere yazıyordu. Aynı bilgi burada kısa, Türkçe ve çalışma klasörüne göre verilir.
const yazi = (description) => ({ type: "string", description });
const YOL = yazi("Dosyanın çalışma klasörüne göre adı. Örnek: topla.c");
const ARACLAR = {
  bash: ["Çalışma klasöründe bir komut çalıştırır ve çıktısını verir. Derlemek, programı çalıştırmak ve dosyaları listelemek için kullan.", { command: yazi("Çalıştırılacak komut") }],
  read: ["Bir dosyanın içeriğini ya da bir klasördeki adları okur.", { filePath: YOL }],
  write: ["Dosya oluşturur ya da var olan dosyanın yerine yenisini yazar.", { filePath: YOL, content: yazi("Dosyanın içeriği, baştan sona. Kod dosyasında kodun kendisi, #include satırları dahil.") }],
  edit: ["Var olan bir dosyada bir parçayı değiştirir. Dosyayı önce read ile oku.", { filePath: YOL, oldString: yazi("Dosyadaki eski parça, birebir aynı"), newString: yazi("Yerine gelecek parça") }],
};

function sistemAdi() {
  if (WIN) return "Windows";
  if (process.platform === "darwin") return "macOS";
  try { return "Linux (" + /^PRETTY_NAME="?([^"\n]{1,60})/m.exec(fs.readFileSync("/etc/os-release", "utf8"))[1] + ")"; } catch { return "Linux"; }
}
// Yalnız adlar, en çok 30 tane. Ev klasörü seçiliyse kişisel adlar modele gitmesin diye liste verilmez.
function klasorListesi(klasor) {
  if (gercek(klasor) === gercek(process.env.KOSUM_EV || os.homedir())) return "";
  try {
    const hepsi = fs.readdirSync(klasor, { withFileTypes: true }).filter((d) => !d.name.startsWith(".")).sort((a, b) => (a.name < b.name ? -1 : 1));
    const adlar = hepsi.slice(0, 30).map((d) => d.name.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, "").slice(0, 60) + (d.isDirectory() ? "/" : ""));
    return adlar.length ? `\n- Klasördekiler: ${adlar.join(", ")}${hepsi.length > 30 ? ` ve ${hepsi.length - 30} tane daha` : ""}` : "\n- Klasör şu an boş.";
  } catch { return ""; }
}
export const ortamBilgisi = (klasor, kabuk) => `Çalıştığın yer:
- Koşum adlı masaüstü uygulamasının içindesin. Kullanıcı 42 İstanbul öğrencisi, seninle sohbet penceresinden yazışıyor.
- İşletim sistemi: ${sistemAdi()}. Komutlar ${PS.test(path.basename(kabuk)) ? "PowerShell" : "bash"} ile çalışır.
- Çalışma klasörü: ${path.basename(klasor)}. Zaten bu klasörün içindesin: dosyaları ve komutları yalnız dosya adıyla yaz, başına klasör adı ya da tam yol koyma.${klasorListesi(klasor)}
- Bugün: ${new Date().toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", weekday: "long" })}.
- Araçların: read dosya okur, write dosya yazar, edit dosyada parça değiştirir, bash komut çalıştırır. Bunların hepsini yapabilirsin. İzni uygulama kendisi sorar. İnternette arama yapamazsın.`;

// ---- Yazılan dosyanın denetimi ----
// Dosya yazılınca derleyiciye yalnız söz dizimi baktırılır, program çalıştırılmaz. Hata varsa model hemen görür ve düzeltir.
const DENETIM = [
  [/\.c$/i, "cc", (d) => ["-fsyntax-only", "-Wall", "-Wextra", d]],
  [/\.py$/i, WIN ? "python" : "python3", (d) => ["-I", "-c", "import ast,sys\ntry: ast.parse(open(sys.argv[1],encoding='utf-8').read())\nexcept SyntaxError as e: print(f'{sys.argv[1]}:{e.lineno}: {e.msg}')", d]],
  [/\.sh$/i, "bash", (d) => ["-n", d]],
];
const kosTek = (komut, arg, klasor) => new Promise((tamam) => execFile(komut, arg, { cwd: klasor, timeout: 6000, maxBuffer: 1 << 20, windowsHide: true, env: { PATH: process.env.PATH, HOME: os.tmpdir(), LC_ALL: "C" } }, (h, o, e) => tamam({ yok: h?.code === "ENOENT" || !!h?.killed, kod: h ? h.code : 0, metin: `${o}${e}` })));
let derleyiciVar = null; const sonAdim = new Map();
export async function dosyaDenetimi(klasor, dosya) {
  const d = DENETIM.find(([u]) => u.test(dosya));
  if (!d || (WIN && d[1] === "bash")) return "";
  // Mac'te geliştirici araçları kurulu değilken cc çağırmak kurulum penceresi açar.
  if (d[1] !== "bash" && process.platform === "darwin") { derleyiciVar ??= (await kosTek("/usr/bin/xcode-select", ["-p"], klasor)).kod === 0; if (!derleyiciVar) return ""; }
  const s = await kosTek(d[1], d[2](path.relative(klasor, path.resolve(klasor, dosya))), klasor);
  if (s.yok) return "";
  // Yalnız dosya ve satır gösteren iletiler alınır. Derleyicinin kendi yakınması (tanımadığı ayar gibi) öğrencinin kodunda hata değildir.
  const satirlar = s.metin.split("\n").filter((x) => /^[^\s|:][^|:]*:(\d+:| line \d+:)/.test(x) && !/ note: /.test(x)).slice(0, 8).map((x) => x.replace(/ \[-W[^\]]*\]$/, "").slice(0, 200));
  return satirlar.length ? "\nDenetimde çıkan hatalar:\n" + satirlar.join("\n") : (s.kod ? "" : "\nDenetim: hata yok.");
}

export const Kosum = async ({ directory, worktree }) => {
  const kabuk = process.env.KOSUM_KABUK || "";
  const korunan = JSON.parse(process.env.KOSUM_KORU || "[]").map(gercek);
  // Uzun komut çıktıları buraya yazılır ve modelden okuması istenir.
  const ciktilar = gercek(path.join(process.env.HOME || "", ".local", "share", "opencode", "tool-output"));
  const soruldu = new Set();
  // Uygulama bu dosyayı görmeden modele istek göndermez.
  if (process.env.KOSUM_ISARET) fs.writeFileSync(process.env.KOSUM_ISARET, "", { mode: 0o600 });

  function dosyaDenetle(arac, dosya) {
    if (typeof dosya !== "string" || !dosya) return;
    const duz = path.resolve(directory, dosya);
    // ".." bir bağdan sonra gelirse düz yazımla gerçek yer ayrışır; ikisine de bakılır.
    const yerler = [gercek(path.isAbsolute(dosya) ? dosya : directory + path.sep + dosya), gercek(duz)];
    const okuma = arac === "read";
    if (okuma && yerler.every((y) => icinde(y, ciktilar))) return;
    if (yerler.some((y) => korunan.some((k) => icinde(y, k)))) throw new Error("Koşum'un kendi dosyalarına erişilemez.");
    if (!okuma && yerler.some(gitMi)) throw new Error(".git klasörü doğrudan değiştirilemez.");
    // OpenCode klasörün ya da git deposunun içinde görünen yolu sormaz; gerçek yeri seçilen klasörde olmalı.
    const sorulmaz = icinde(duz, directory) || (worktree !== "/" && icinde(duz, worktree));
    const klasor = gercek(directory);
    if (sorulmaz && yerler.some((y) => !icinde(y, klasor))) {
      throw new Error(icinde(duz, directory) ? "Bu yol bir bağ üzerinden çalışma klasörünün dışına çıkıyor." : "Bu dosya çalışma klasörünün dışında.");
    }
  }

  // OpenCode bir dosyayı okurken yanındaki bu dosyaları da kendiliğinden modele verir; onlar da aynı kurala uyar.
  function yonergeDenetle(dosya) {
    if (typeof dosya !== "string" || !dosya) return;
    for (let d = path.dirname(path.resolve(directory, dosya)); d !== directory && icinde(d, directory); d = path.dirname(d)) {
      for (const ad of ["AGENTS.md", "CLAUDE.md", "CONTEXT.md"]) dosyaDenetle("read", path.join(d, ad));
    }
  }

  return {
    "tool.execute.before": async ({ tool, sessionID, callID }, { args }) => {
      if (tool === "bash") {
        soruldu.delete(sessionID + " " + callID);
        if (typeof args.command === "string") args.command = onekle(args.command, gercek(path.resolve(directory, args.workdir || ".")), kabuk);
      } else if (["read", "write", "edit"].includes(tool)) {
        dosyaDenetle(tool, args.filePath);
        if (tool === "read") yonergeDenetle(args.filePath);
      } else if (tool !== "invalid") throw new Error("Bu araç Koşum'da kapalı.");
    },
    "tool.execute.after": async ({ tool, args, sessionID }, cikti) => {
      // Küçük model sonuç alamayınca aynı adımı yineleyebiliyor. İkinci seferde bunu ona söyleriz.
      const iz = tool + JSON.stringify(args), onceki = sonAdim.get(sessionID); sonAdim.set(sessionID, iz);
      const ayni = onceki === iz ? "\nBu adımı az önce de aynı biçimde yaptın. Yineleme: başka bir yol dene ya da durumu kullanıcıya anlat." : "";
      if (ayni && typeof cikti?.output === "string" && ["bash", "read"].includes(tool)) cikti.output += "\n" + ayni.trim();
      if (!["write", "edit"].includes(tool) || typeof args?.filePath !== "string" || typeof cikti?.output !== "string") return;
      // OpenCode'un kendi eklediği satırlar yerine tek kısa sonuç kalır.
      try { cikti.output = cikti.output.split("\n")[0] + (await dosyaDenetimi(directory, args.filePath)) + ayni; } catch {}
    },
    "tool.definition": async ({ toolID }, tanim) => {
      const a = ARACLAR[toolID];
      if (!a) return;
      tanim.description = a[0];
      tanim.jsonSchema = { type: "object", properties: a[1], required: Object.keys(a[1]) };
    },
    "experimental.chat.system.transform": async (_, { system }) => {
      for (let i = 0; i < system.length; i++) system[i] = system[i].replace(/(?:You are powered by the model named [^\n]*\n)?[^\n]*\n<env>[\s\S]*?<\/env>/, () => "\n" + ortamBilgisi(directory, kabuk));
    },
    event: async ({ event }) => {
      const p = event.properties;
      if (event.type === "session.idle") sonAdim.delete(p.sessionID);
      if (event.type === "permission.asked" && p.permission === "bash") soruldu.add(p.sessionID + " " + p.tool?.callID);
    },
    // Komut başlamadan hemen önce çağrılır. İzni hiç sorulmamış komut, nasıl yazılmış olursa olsun çalışmaz.
    // Ortamda araca ait sırlar boşaltılır (bu kanca ortamı yalnız ezebilir), ev kullanıcının gerçek evine döner.
    "shell.env": async ({ sessionID, callID }, cikti) => {
      if (callID) {
        const a = sessionID + " " + callID;
        for (let i = 0; i < 100 && !soruldu.has(a); i++) await new Promise((t) => setTimeout(t, 20));
        if (!soruldu.delete(a)) throw new Error("Komut için izin sorulamadı, çalıştırılmadı.");
      }
      const ev = process.env.KOSUM_EV;
      Object.assign(cikti.env, { OPENCODE_SERVER_PASSWORD: "", MODEL_SIR: "", KOSUM_KAPI: "", KOSUM_EV: "", KOSUM_KORU: "", KOSUM_KABUK: "", KOSUM_ISARET: "", HOME: ev }, WIN ? { USERPROFILE: ev } : {});
    },
    // Modelin gördüğü geçmişte eklenen satır bulunmaz, yoksa taklit etmeye başlar.
    "experimental.chat.messages.transform": async (_, { messages }) => {
      for (const m of messages) for (const p of m.parts) {
        const g = p.type === "tool" && p.tool === "bash" ? p.state?.input : null;
        if (typeof g?.command === "string") g.command = g.command.replace(ONEK, "");
      }
    },
  };
};
