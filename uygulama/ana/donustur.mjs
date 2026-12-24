// OpenCode'un mesaj ve parçalarını ekranın anladığı Mesaj biçimine çevirir.
// Bir soruya verilen cevabın bütün adımları tek model mesajında toplanır.
import path from "node:path";

const ARAC = { write: "dosya-yaz", edit: "dosya-duzenle", read: "dosya-oku", bash: "komut" };
const kirp = (s, n = 20000) => { const t = typeof s === "string" ? s : s == null ? "" : String(s); return t.length > n ? t.slice(0, n) + "\n(kısaltıldı)" : t; };
// Kod noktasına göre kesilir: emoji ortadan bölünmez.
export const ilkSatir = (metin, n = 60) => { const s = String(metin || "").trim().split("\n")[0].trim(), k = Array.from(s); return k.length > n ? k.slice(0, n).join("").trimEnd() + "…" : s; };

// eklenti.mjs'in komutun başına eklediği satırı ayırır. klasor: komutun çalışacağı yer.
export function onekAyir(komut) {
  const s = String(komut ?? ""), m = /^(?:: kosum:([A-Za-z0-9_-]*);|Out-Null # kosum:([A-Za-z0-9_-]*))\n/.exec(s);
  return m ? { komut: s.slice(m[0].length), klasor: Buffer.from(m[1] ?? m[2], "base64url").toString() } : { komut: s, klasor: "" };
}

// OpenCode'un modele de dönen İngilizce cümlelerinin ekrandaki karşılığı.
const CEVIRI = [
  [/The user rejected permission to use this specific tool call( with the following feedback: |\.?)/, "Kullanıcı izin vermedi."],
  [/^Wrote file successfully\./, "Dosya yazıldı."],
  [/^Edit applied successfully\./, "Dosya değiştirildi."],
];
const turkce = (t) => CEVIRI.reduce((s, [ara, yeni]) => s.replace(ara, yeni), String(t ?? ""));

function aracParcasi(p, { klasor, akiyor, izinli }) {
  const s = p.state || {}, g = s.input || {}, dosya = typeof g.filePath === "string" ? g.filePath : "";
  const komut = p.tool === "bash" ? onekAyir(g.command).komut : "";
  const cikti = s.status === "error" ? s.error : s.status === "completed" ? s.output : s.metadata?.output;
  const kisa = dosya && klasor && path.isAbsolute(dosya) && dosya.startsWith(klasor + path.sep) ? dosya.slice(klasor.length + 1) : dosya;
  let durum = { pending: "bekliyor", running: "calisiyor", completed: "bitti", error: "hata" }[s.status] || "calisiyor";
  if (durum === "hata" && /rejected permission|user rejected|permission.*(denied|rejected)/i.test(s.error || "")) durum = "reddedildi";
  if ((durum === "bekliyor" || durum === "calisiyor") && !akiyor) durum = "yarida";
  else if (izinli.has(p.callID)) durum = "bekliyor";
  return {
    id: p.id, tur: "arac", arac: ARAC[p.tool] || "diger",
    hedef: kirp(p.tool === "bash" ? komut : kisa || s.title || p.tool, 2000),
    girdi: kirp(p.tool === "bash" ? komut : p.tool === "write" ? g.content : p.tool === "edit" ? `- ${g.oldString ?? ""}\n+ ${g.newString ?? ""}` : dosya || (Object.keys(g).length ? JSON.stringify(g) : "")),
    cikti: kirp(p.tool === "bash" && s.status !== "error" ? cikti : turkce(cikti)),
    kod: typeof s.metadata?.exit === "number" ? s.metadata.exit : null,
    durum,
  };
}

export const sirala = (ham) => [...ham.values()].filter((m) => m.info).sort((a, b) => (a.info.time?.created || 0) - (b.info.time?.created || 0) || (a.info.id < b.info.id ? -1 : 1));
const parcalari = (m) => [...m.parts.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
export const soruMetni = (m) => parcalari(m).filter((p) => p.type === "text" && !p.synthetic && !p.ignored).map((p) => p.text).join("\n");

// Bağlam taşınca OpenCode özetin ardına son soruyu yeniden koyar; ekranda ikinci kez görünmez.
export function tekrarlar(ham) {
  const atla = new Set();
  let onceki = null, tasti = false;
  for (const m of sirala(ham)) {
    if (m.info.role !== "user") continue;
    const sikistirma = parcalari(m).find((p) => p.type === "compaction");
    if (sikistirma) { tasti ||= !!sikistirma.overflow; continue; }
    const metin = soruMetni(m);
    if (!metin) continue;
    if (tasti && metin === onceki) atla.add(m.info.id);
    onceki = metin; tasti = false;
  }
  return atla;
}

// durum: { klasor, mesgul, durduruldu, hata, izinli: Set<callID> }
export function mesajlar(ham, durum) {
  const sonuc = [];
  let model = null;
  const atla = tekrarlar(ham);
  const modelAc = (info) => {
    if (!model) { model = { id: info.id, kim: "model", zaman: info.time?.created || 0, durum: "bitti", parcalar: [], son: null }; sonuc.push(model); }
    return model;
  };
  for (const m of sirala(ham)) {
    const i = m.info, p = parcalari(m);
    if (i.role === "user") {
      // Bağlam dolunca OpenCode araya kendi mesajlarını koyar; hepsi tek "özetlendi" satırı olur.
      if (p.some((x) => x.type === "compaction")) { modelAc(i).parcalar.push({ id: i.id, tur: "ozet" }); continue; }
      const metin = soruMetni(m);
      if (!metin || atla.has(i.id)) continue;
      model = null;
      sonuc.push({ id: i.id, kim: "sen", zaman: i.time?.created || 0, durum: "bitti", parcalar: [{ id: p.find((x) => x.type === "text").id, tur: "metin", metin }] });
      continue;
    }
    const k = modelAc(i);
    k.son = i;
    if (i.summary === true) continue;
    for (const x of p) {
      if (x.type === "text" && !x.synthetic && !x.ignored) k.parcalar.push({ id: x.id, tur: "metin", metin: x.text || "" });
      else if (x.type === "reasoning") k.parcalar.push({ id: x.id, tur: "dusunce", metin: x.text || "" });
      else if (x.type === "tool") k.parcalar.push(aracParcasi(x, { klasor: durum.klasor, akiyor: durum.mesgul, izinli: durum.izinli }));
    }
  }
  const sonModel = [...sonuc].reverse().find((x) => x.kim === "model");
  for (const k of sonuc) {
    if (k.kim !== "model") continue;
    const i = k.son, son = k === sonModel && sonuc.at(-1) === k, akiyor = son && durum.mesgul;
    // Sınır dışındaki bir hata yüzünden durdurulan tur "hata", kullanıcının durdurduğu "durduruldu" görünür.
    if (akiyor) k.durum = "akiyor";
    else if (son && durum.hata && durum.hata.tur !== "sinir") k.durum = "hata";
    else if (i?.error?.name === "MessageAbortedError" || (son && durum.durduruldu && i?.finish !== "stop")) k.durum = "durduruldu";
    else if (i?.error) k.durum = "hata";
    else if (i && !i.time?.completed) k.durum = "yarida";
    else if (i?.finish === "length") k.durum = "kesildi";
    if (k.durum !== "akiyor") k.parcalar = k.parcalar.filter((x) => x.tur === "arac" || x.tur === "ozet" || x.metin);
    // Yeniden denenirken durdurulan tur diske hatasız ve boş yazılıyor; boş bir cevap başlığı kalmasın.
    if (k.durum === "bitti" && !k.parcalar.length) k.durum = "hata";
    delete k.son;
  }
  return sonuc;
}
