// Yazılan dosyanın denetimi: doğru dosyada sessiz, hatalı dosyada satır numaralı olmalı. Makinede bulunan her derleyiciyle ayrı denenir.
import { spawnSync } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
const T = fs.mkdtempSync(path.join(os.tmpdir(), "denetim-")), YOL = process.env.PATH, { dosyaDenetimi } = await import("../uygulama/ana/eklenti.mjs"); let kotu = 0;
const bak = (ad, iyi, x) => { console.log((iyi ? "GEÇTİ  " : "KALDI  ") + ad + (iyi ? "" : "  " + JSON.stringify(x))); if (!iyi) kotu++; };
const C = '#include <stdio.h>\n\nint\tmain(void)\n{\n\tint\terror;\n\n\terror = 5;\n\tprintf("%d\\n", error);\n\treturn (0);\n}\n';
const DOSYA = { "iyi.c": C, "noktali.c": C.replace("error = 5;", "error = 5"), "uyari.c": C.replace("\treturn", "\tint\tbos;\n\n\treturn"), "iyi.py": "error = 1\nprint(error)\n", "bozuk.py": "def f()\n    return 1\n", "iyi.sh": "echo error\n", "bozuk.sh": "if true; then\necho a\n" };
for (const [a, i] of Object.entries(DOSYA)) fs.writeFileSync(path.join(T, a), i);
const var_ = (k) => spawnSync("sh", ["-c", "command -v " + k], { encoding: "utf8" }).stdout.trim();
let denenen = 0;
for (const d of ["cc", "gcc", "clang"]) {
  const yer = var_(d); if (!yer) continue; denenen++;
  const b = path.join(T, "yol-" + d); fs.mkdirSync(b); fs.writeFileSync(path.join(b, "cc"), `#!/bin/sh\nexec "${yer}" "$@"\n`, { mode: 0o755 }); process.env.PATH = b + path.delimiter + YOL;
  let s = await dosyaDenetimi(T, "iyi.c"); bak(d + ": doğru C dosyasında hata yok", s === "\nDenetim: hata yok.", s);
  s = await dosyaDenetimi(T, "noktali.c"); bak(d + ": eksik noktalı virgül satırıyla görünür", /noktali\.c:[78]:\d+: error/.test(s) && !/^\s*\d+ \|/m.test(s), s);
  s = await dosyaDenetimi(T, "uyari.c"); bak(d + ": kullanılmayan değişken uyarısı görünür", /uyari\.c:\d+:\d+: warning: .*bos/.test(s), s);
}
process.env.PATH = YOL; bak("en az bir derleyici denendi", denenen > 0, denenen);
// Derleyici ayarı tanımazsa ne "hata var" ne "hata yok" denir.
const y = path.join(T, "yabanci"); fs.mkdirSync(y); fs.writeFileSync(path.join(y, "cc"), "#!/bin/sh\necho \"clang: error: unknown argument: '-Wextra'\" >&2\nexit 1\n", { mode: 0o755 }); process.env.PATH = y + path.delimiter + YOL;
let s = await dosyaDenetimi(T, "iyi.c"); bak("derleyicinin kendi yakınması koda yüklenmez", s === "", s); process.env.PATH = YOL;
for (const [a, iyi] of [["iyi.py", 1], ["bozuk.py", 0], ["iyi.sh", 1], ["bozuk.sh", 0]]) { s = await dosyaDenetimi(T, a); bak(a, iyi ? s === "\nDenetim: hata yok." : /Denetimde çıkan hatalar:\n.*bozuk/.test(s), s); }
fs.rmSync(T, { recursive: true, force: true }); console.log(kotu ? kotu + " KALDI" : "HEPSİ GEÇTİ"); process.exit(kotu ? 1 : 0);
