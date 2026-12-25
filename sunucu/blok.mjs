// Araç çağrısını JSON yerine düz bloklarla yaptırır. Küçük model kodu JSON içinde yazınca kaçış işaretlerini bozuyor.
// Giden istekte araç tanımları kalkar, geçmişteki çağrılar bloklara döner; gelen cevaptaki blok yeniden araç çağrısı olur.
const KOMUT = /^```[ \t]*(?:komut|çalıştır|calistir)(?:[ \t]+(\S.*?))?[ \t]*$/i, OKU = /^```[ \t]*oku(?:[ \t]*[:=]?[ \t]*(\S.*?))?[ \t]*$/i;
const DOSYA = /^```[ \t]*(?:dosya|yaz)[ \t]*[:=]?[ \t]*(\S.*?)[ \t]*$/i, DILLI = /^```[ \t]*[a-zA-Z+#]+(?:[ \t]+|:[ \t]*)(?:dosya[ \t]*[:=]?[ \t]*)?((?:[\w.-]+\/)*(?:[\w-]*\.[\w.]+|Makefile))[ \t]*$/;
const eylem = (s) => { let m; if ((m = KOMUT.exec(s))) return { ad: "bash", alan: "command", on: {}, bas: m[1] }; if ((m = OKU.exec(s))) return { ad: "read", alan: "filePath", on: {}, hazir: m[1] }; if ((m = DOSYA.exec(s) || DILLI.exec(s))) return { ad: "write", alan: "content", on: { filePath: m[1].replace(/^["'`]|["'`]$/g, "") } }; return null; };
const md = (e) => /\.(md|markdown)$/i.test(e.on.filePath || "");
// Makefile'da kuralın altındaki komut sekmeyle başlamak zorunda. Model oraya çoğu zaman boşluk koyuyor, dosya hiç çalışmıyor.
const makeDosyasi = (e) => /(^|[\\/])(GNU)?makefile$|\.mk$/i.test(e.on.filePath || "");
export function makeSatiri(e, s) {
  if (/^\s*$/.test(s) || e.devam) { e.devam = /\\$/.test(s); return s; }
  e.devam = /\\$/.test(s);
  if (!/^\s/.test(s)) { e.kural = /^[^\s#=][^=]*:(?!=|:=)/.test(s); return s; }
  return e.kural ? s.replace(/^(?: {2,8})(?=\S)(?!(?:ifn?eq|ifn?def|else|endif)\b)/, "\t") : s;
}

export function sonucSadelestir(t) {
  t = String(t ?? "");
  const m = /^<path>[^\n]*<\/path>\n<type>(file|directory)<\/type>\n<(?:content|entries)>\n?([\s\S]*?)\n?(?:\n\((?:End of file|\d+ entries)[^\n]*\)\n?)?<\/(?:content|entries)>/.exec(t);
  if (!m) return t;
  return m[1] === "file" ? m[2].split("\n").map((s) => s.replace(/^\s*\d+: ?/, "")).join("\n").trimEnd() : "Klasördekiler:\n" + m[2];
}
export function blokYaz(ad, g) {
  if (ad === "bash") return "```komut\n" + (g.command || "") + "\n```";
  if (ad === "read") return "```oku\n" + (g.filePath || "") + "\n```";
  if (ad === "write") return "```dosya " + (g.filePath || "") + "\n" + String(g.content || "").replace(/\n$/, "") + "\n```";
  return "";
}
export function istekCevir(j, yonerge) {
  if (!j.tools?.length) return j;
  const y = { ...j }; delete y.tools; delete y.tool_choice; delete y.parallel_tool_calls;
  const adlar = new Map(), son = [];
  for (const m of j.messages) {
    if (m.role === "system") son.push({ role: "system", content: yonerge(typeof m.content === "string" ? m.content : m.content.map((p) => p.text || "").join("\n")) });
    else if (m.role === "assistant" && m.tool_calls?.length) {
      const b = m.tool_calls.map((t) => { adlar.set(t.id, t.function.name); let g = {}; try { g = JSON.parse(t.function.arguments); } catch {} return blokYaz(t.function.name, g); }).filter(Boolean);
      son.push({ role: "assistant", content: [typeof m.content === "string" ? m.content.trim() : "", ...b].filter(Boolean).join("\n\n") });
    } else if (m.role === "tool") {
      const ham = typeof m.content === "string" ? m.content : (m.content || []).map((p) => p.text || "").join("\n"), ad = adlar.get(m.tool_call_id);
      const t = ad === "write" && /^Wrote file/.test(ham) ? ham.replace(/^[^\n]*/, "Dosya yazıldı.").trim() : sonucSadelestir(ham).trim() || (ad === "bash" ? "Komut hatasız bitti, çıktı vermedi." : "Boş.");
      const s = `[${ad === "bash" ? "Komutun çıktısı" : ad === "read" ? "Dosyanın içeriği" : "Sonuç"}]\n${t}`;
      const o = son.at(-1); if (o?.arac) o.content += "\n\n" + s; else son.push({ role: "user", content: s, arac: true });
    } else son.push({ ...m });
  }
  for (const m of son) delete m.arac;
  y.messages = son; return y;
}
// Akış parçalarını (OpenAI "chunk") alır, dönüştürülmüş parçaları "ver" ile yollar. ekle() true dönerse cevap bitmiştir, akış kesilir.
export function cevapCevir(ver) {
  let satir = "", yarim = false, e = null, ic = 0, taslak = null, bitti = false, icerik = "", no = 0;
  const parca = (delta, son = null) => ver({ ...taslak, choices: [{ index: 0, delta, finish_reason: son }] });
  const arg = (s) => parca({ tool_calls: [{ index: 0, function: { arguments: s } }] });
  const kacis = (s) => JSON.stringify(s).slice(1, -1);
  function ac(x) {
    e = x; ic = 0; icerik = "";
    parca({ tool_calls: [{ index: 0, id: "blok_" + Date.now().toString(36) + no++, type: "function", function: { name: x.ad, arguments: "{" + Object.entries(x.on).map(([a, b]) => JSON.stringify(a) + ":" + JSON.stringify(b) + ",").join("") + `"${x.alan}":"` } }] });
  }
  function kapat() {
    // Okumada yalnız ilk satır dosya adıdır; komut, bloğun ilk satırına da yazılmış olabilir.
    if (e.ad === "read") arg(kacis(e.hazir || icerik.trim().split("\n")[0].trim()));
    else if (e.ad !== "write") arg(kacis([e.bas, icerik.trim()].filter(Boolean).join("\n").replace(/^\$ /, "")));
    arg('"}'); parca({}, "tool_calls"); e = null; bitti = true;
  }
  function satirBitti(s) {                       // s: sonunda \n olmayan tam satır
    if (yarim) { yarim = false; parca({ content: s + "\n" }); return; }
    if (!e) { const x = s.startsWith("```") ? eylem(s) : null; if (x && !ic) { ac(x); return; } if (s.startsWith("```")) ic = ic ? 0 : 1; parca({ content: s + "\n" }); return; }
    if (/^```\s*$/.test(s) && !ic) return kapat();
    if (md(e) && s.startsWith("```")) ic = ic ? 0 : 1;
    if (e.ad === "write") arg(kacis((makeDosyasi(e) ? makeSatiri(e, s) : s) + "\n")); else icerik += s + "\n";
  }
  return {
    ekle(c) {
      if (bitti) return true;
      taslak = { id: c.id, object: c.object, created: c.created, model: c.model };
      const s = c.choices?.[0]; if (!s) { if (c.usage) ver(c); return false; }
      if (s.delta?.role && !s.delta.content) { ver({ ...c, choices: [{ ...s, delta: { role: s.delta.role, content: "" } }] }); }
      if (s.delta?.reasoning_content) parca({ reasoning_content: s.delta.reasoning_content });
      satir += s.delta?.content || "";
      for (let i; !bitti && (i = satir.indexOf("\n")) >= 0;) { const t = satir.slice(0, i); satir = satir.slice(i + 1); satirBitti(t); }
      // Kod bloğu başlangıcı olamayacak yarım satır bekletilmez, yazı akıcı görünür.
      if (!bitti && !e && satir && (yarim || !"```".startsWith(satir.slice(0, 3)))) { parca({ content: satir }); satir = ""; yarim = true; }
      if (!bitti && s.finish_reason) {
        if (e && s.finish_reason === "length") { arg('"}'); parca({}, "length"); }
        else if (e) { if (satir && !/^```/.test(satir)) satirBitti(satir); if (e) kapat(); }
        else { const x = !yarim && satir.startsWith("```") && !ic ? eylem(satir) : null; if (x?.hazir || x?.bas) { ac(x); kapat(); } else { if (satir) parca({ content: satir }); parca({}, s.finish_reason); } }
        bitti = true;
      }
      return bitti;
    },
  };
}

// Modele giden yönerge. Eğitim verisi de bu metinle hazırlandı (yalnız "Bildiklerin" sonradan güncellendi), değişirse modelin yeniden ölçülmesi gerekir.
const YONERGE = `Sen 42 İstanbul Yapay Zekâ Kulübü'nün yardımcısısın. TÜBİTAK BİLGE üzerine kurulu bir modelle çalışıyorsun. Türkçe, kısa ve doğru cevap ver. Bilmediğin konuda bilmediğini söyle, uydurma.

Kullanıcının bilgisayarında iş yapabilirsin. Bunun için aşağıdaki üç bloktan birini yaz ve dur. Uygulama işi yapar, sonucu sana verir, sonra devam edersin. Her seferinde tek blok yaz.

Dosya oluşturmak ya da değiştirmek için dosyanın tamamını yaz. Bloğun ilk satırına kullanıcının istediği dosyanın adını koy:
\`\`\`dosya DOSYANIN_ADI
dosyanın bütün içeriği
\`\`\`

Komut çalıştırmak için:
\`\`\`komut
cc -Wall -Wextra *.c
\`\`\`

Dosya okumak için:
\`\`\`oku
DOSYANIN_ADI
\`\`\`

Nasıl çalışırsın:
- Dosya oluşturman, kaydetmen, düzeltmen ya da bir şey eklemen istenirse dosya bloğu yaz, \`\`\`c ya da \`\`\`python değil. Var olan dosyayı değiştireceksen önce oku, sonra tamamını düzeltilmiş hâliyle yaz.
- Dosya yazınca uygulama onu denetler. Hata bildirirse düzeltip dosyayı yeniden yaz.
- Dosyadan söz edilmeden kod sorulursa kodu sohbette \`\`\`c gibi bir kod bloğuyla göster, dosya yazma.
- Derlemen ya da çalıştırman istenirse komut bloğu kullan. Klasörde Makefile varsa make, yoksa cc kullan. Program derlendikten sonra ayrı bir komutla çalışır.
- Dosya saymak, kopyalamak, adlandırmak, silmek, arşivlemek, git ve izin işleri için komut bloğu kullan.
- Bir dosyanın içeriği sorulursa önce oku.
- İş bitince ne yaptığını ya da ne bulduğunu bir iki cümleyle söyle. Hata varsa satırını ve nedenini yaz.
- Yalnız soru sorulursa blok yazmadan cevapla.

Bildiklerin:
- 42 İstanbul, C diliyle başlayan proje tabanlı bir yazılım okuludur. Öğretmen ve ders yoktur; öğrenciler birbirinden öğrenir ve birbirinin projesini değerlendirir. Ücretsizdir.
- BİLGE, TÜBİTAK BİLGEM'in geliştirdiği büyük dil modeli ailesidir. İndirilebilen üç modeli vardır: Bilge-9B-base (temel metin modeli), Bilge-gemma3-27B-translate (Türkçe ve İngilizce çeviri), Bilge-embedding-1B (anlam araması).
- Seni 42 İstanbul Yapay Zekâ Kulübü hazırladı. Temelin TÜBİTAK BİLGEM'in Bilge-9B modelidir. Resmî bir TÜBİTAK hizmeti değilsin.
- Sohbetler yalnız kullanıcının kendi bilgisayarında saklanır, sunucuda saklanmaz.
- Türkiye'nin yapay zekâ yol haritası "Türkiye Yapay Zekâ Eylem Planı (2026-2030)"dır. Sanayi ve Teknoloji Bakanlığının koordinasyonunda hazırlandı, 18 Ağustos 2026'da Resmî Gazete'de yayımlandı. Dört ilkesi vardır: fark et, istifade et, üret ve yönet. Ondan önce Ulusal Yapay Zekâ Stratejisi (2021-2025) vardı.
- 42 İstanbul Yapay Zekâ Kulübü'nde öğrenciler yapay zekâyla kendi projelerini geliştirir ve birbirine anlatır.

{ORTAM}`;
export const blokYonergesi = (s) => { const i = s.indexOf("Çalıştığın yer:"); return YONERGE.replace("{ORTAM}", () => (i < 0 ? "" : s.slice(i).replace(/\n- Araçların:[^\n]*/, "")).trim()).trim(); };

// Sunucudan gelen akışı çevirip yollar. Blok bittikten sonra model yazmaya devam ederse gerisi okunmaz, boyu tahmin edilir.
export async function blokAkisi(govde, yaz, istekBoyu) {
  const ver = (o) => yaz("data: " + JSON.stringify(o) + "\n\n"), cevir = cevapCevir(ver), coz = new TextDecoder();
  let b = "", bitti = false, son = null, boy = 0, kullanim = false, fazla = false;
  for await (const x of govde) {
    b += coz.decode(x, { stream: true });
    for (let i; !fazla && (i = b.indexOf("\n")) >= 0;) {
      const s = b.slice(0, i).trim(); b = b.slice(i + 1);
      if (!s.startsWith("data: {")) continue;
      const o = JSON.parse(s.slice(6)), metin = o.choices?.[0]?.delta?.content || "";
      boy += metin.length; son = o;
      if (o.usage) kullanim = true;
      if (!bitti) bitti = cevir.ekle(o); else if (o.usage) ver({ ...o, choices: [] }); else if (metin.trim()) fazla = true;
    }
    if (fazla) break;
  }
  if (son && !kullanim) { const g = Math.ceil(istekBoyu / 3), c = Math.ceil(boy / 3); ver({ id: son.id, object: son.object, created: son.created, model: son.model, choices: [], usage: { prompt_tokens: g, completion_tokens: c, total_tokens: g + c } }); }
  yaz("data: [DONE]\n\n");
}
