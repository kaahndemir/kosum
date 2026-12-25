// Yalnız deneme: sahte 42 (9042) ve sahte model (9000). Kapılar SAHTE_42 ve SAHTE_MODEL ile değişir; RESIM=yok fotoğraf vermez.
// Modelin davranışı son kullanıcı iletisindeki etiketle seçilir; etiketsiz iletiye "Merhaba, sınır <max_tokens>" der.
//   [yavas] [uzun] [dusun] [yaz] [bash] [bash2] [dis:/tam/yol] [dongu] [ortam] [sistem] [401] [429] [500] [uzunluk] [tasma] [yon]
//   [arac:<base64url JSON [ad, girdi]>] verilen aracı çağırır. [tasma1] ve [401bir] yalnız ilk istekte hata verir.
import http from "node:http";

http.createServer((q, r) => { const u = new URL(q.url, "http://x");
  if (u.pathname === "/oauth/authorize") { r.writeHead(302, { location: u.searchParams.get("redirect_uri") + "?" + new URLSearchParams(u.searchParams.has("ret") ? { error: "access_denied", state: u.searchParams.get("state") } : { code: u.searchParams.has("baska") ? "k2" : u.searchParams.has("kocaeli") ? "k3" : "k1", state: u.searchParams.get("state") }) }); return r.end(); }
  let b = ""; q.on("data", (x) => b += x).on("end", () => { r.setHeader("content-type", "application/json");
    if (u.pathname === "/oauth/token") { const p = new URLSearchParams(b); if (!["k1", "k2", "k3"].includes(p.get("code")) || p.get("client_secret") !== "gizli") { r.statusCode = 401; return r.end("{}"); } return r.end(JSON.stringify({ access_token: p.get("code") })); }
    const baska = q.headers.authorization === "Bearer k2", kocaeli = q.headers.authorization === "Bearer k3"; r.end(JSON.stringify({ login: baska ? "misafir" : "deneme42", image: baska || process.env.RESIM === "yok" ? null : { link: "https://cdn.intra.42.fr/users/x/deneme42.jpg", versions: { small: "https://cdn.intra.42.fr/users/x/small_deneme42.jpg" } }, campus_users: [{ campus_id: kocaeli ? 50 : 49, is_primary: !baska }, { campus_id: 1, is_primary: baska }] })); }); }).listen(+(process.env.SAHTE_42 || 9042), "127.0.0.1");

const metni = (m) => (typeof m?.content === "string" ? m.content : (m?.content || []).map((p) => p.text || "").join(""));
const bekle = (ms) => new Promise((t) => setTimeout(t, ms));
let sayac = 0;
const birKez = new Set();
http.createServer((q, r) => { let b = ""; q.on("data", (x) => b += x).on("end", async () => {
  if (q.headers.authorization !== "Bearer modelanahtari") { r.statusCode = 401; return r.end("{}"); }
  if (q.url.endsWith("/models")) { r.setHeader("content-type", "application/json"); return r.end('{"data":[{"id":"sahte-model"}]}'); }
  const j = JSON.parse(b); if (j.n_cmpl || j.n) { r.statusCode = 500; return r.end("{}"); }
  const ms = j.messages || [], son = ms.at(-1), sonucMu = (m) => m?.role === "tool" || (m?.role === "user" && /^\[(Komutun çıktısı|Dosyanın içeriği|Sonuç)\]\n/.test(metni(m))), kul = metni([...ms].reverse().find((m) => m.role === "user" && !sonucMu(m))), e = (t) => kul.includes("[" + t + "]"), id = "c" + ++sayac;
  const baslikMi = /title generator/i.test(metni(ms.find((m) => m.role === "system")));
  let kapali = false; r.on("close", () => { kapali = !r.writableFinished; });
  const hata = (kod, mesaj) => { r.writeHead(kod, { "content-type": "application/json" }); r.end(JSON.stringify({ error: { message: mesaj, code: kod } })); };
  const yaz = (delta, finish_reason = null, ek = {}) => { if (!r.headersSent) r.writeHead(200, { "content-type": "text/event-stream" }); r.write("data: " + JSON.stringify({ id, object: "chat.completion.chunk", created: 1, model: "m", choices: [{ index: 0, delta, finish_reason }], ...ek }) + "\n\n"); };
  const bitir = (neden = "stop") => { yaz({}, neden, { usage: { prompt_tokens: 100, completion_tokens: 20, total_tokens: 120 } }); r.end("data: [DONE]\n\n"); };
  const akit = async (metin, parca = 8, ara = 15) => { for (let i = 0; i < metin.length && !kapali; i += parca) { yaz({ content: metin.slice(i, i + parca) }); await bekle(ara); } };
  if (baslikMi) { await akit("Deneme sohbeti başlığı"); return bitir(); }
  // Eklentinin komuta eklediği satır modele dönen geçmişte görünmemeli.
  if (sonucMu(son) && !e("dongu")) { await akit((JSON.stringify(ms).includes("kosum:") ? "ONEK SIZDI " : "") + "Araç sonucu alındı: " + metni(son).slice(0, 80)); return bitir(); }
  const arac = async (ad, args) => {
    // Blok kipinde istekte araç tanımı yoktur, model aynı işi düz blokla ister.
    if (!j.tools?.length) { await akit(ad === "bash" ? "```komut\n" + args.command + "\n```\n" : ad === "read" ? "```oku\n" + args.filePath + "\n```\n" : ad === "write" ? "```dosya " + args.filePath + "\n" + args.content + "\n```\n" : "blokta olmayan araç: " + ad); return bitir(); }
    const n = id + "_" + Date.now();
    yaz({ role: "assistant", content: null, tool_calls: [{ index: 0, id: "call_" + n, type: "function", function: { name: ad, arguments: "" } }] });
    yaz({ tool_calls: [{ index: 0, function: { arguments: JSON.stringify(args) } }] });
    bitir("tool_calls");
  };
  if (e("yon")) { await akit("Yön: " + /segment into (\w+)/.exec(kul)?.[1]); return bitir(); }
  const dis = /\[dis:([^\]]+)\]/.exec(kul);
  const istenen = /\[arac:([A-Za-z0-9_-]+)\]/.exec(kul);
  const ilkKez = (t) => e(t) && !birKez.has(kul) && birKez.add(kul);
  if (e("tasma")) return hata(400, "This model's maximum context length is 16384 tokens. However, your messages resulted in 20000 tokens.");
  if (ilkKez("tasma1")) return hata(400, "This model's maximum context length is 16384 tokens. However, your messages resulted in 20000 tokens.");
  if (ilkKez("401bir")) return hata(401, "oturum bitti");
  if (istenen) return arac(...JSON.parse(Buffer.from(istenen[1], "base64url")));
  if (e("401")) return hata(401, "oturum bitti");
  if (e("429")) return hata(429, "Çok fazla istek");
  if (e("500")) return hata(500, "model çöktü");
  if (e("dongu")) return arac("bash", { command: "echo ayni", description: "Aynı komut" });
  if (dis) return arac("write", { filePath: dis[1], content: "dışarı\n" });
  if (e("yaz")) return arac("write", { filePath: "merhaba.txt", content: "Merhaba dünya\nikinci satır\n" });
  if (e("sistem")) { await akit(JSON.stringify({ sistem: metni(ms.find((m) => m.role === "system")), araclar: (j.tools || []).map((t) => t.function), sicaklik: j.temperature, paralel: j.parallel_tool_calls }), 400, 1); return bitir(); }
  if (e("ortam")) return arac("bash", { command: 'echo "HOME=$HOME P=[$OPENCODE_SERVER_PASSWORD] S=[$MODEL_SIR]"', description: "Ortam" });
  if (e("bash2")) return arac("bash", { command: "echo baska-komut", description: "Başka komut" });
  if (e("bash")) return arac("bash", { command: "echo merhaba-bash", description: "Selam yazar" });
  if (e("dusun")) { yaz({ reasoning_content: "Önce düşünüyorum." }); await akit("Cevap budur."); return bitir(); }
  if (e("yavas")) { yaz({ role: "assistant", content: "" }); await akit("yavaş akan bir cevap ".repeat(40), 5, 100); if (!kapali) bitir(); return; }
  if (e("uzun")) { await akit("Uzun cevabın bir cümlesi; Türkçe harfler: ğüşıöç İ.\n".repeat(40), 40, 2); return bitir(); }
  if (e("uzunluk")) { await akit("Sınıra takılan cevap"); return bitir("length"); }
  yaz({ role: "assistant", content: "Merhaba, " }); await bekle(400); yaz({ content: "sınır " + j.max_tokens }); bitir();
}); }).listen(+(process.env.SAHTE_MODEL || 9000), "127.0.0.1");
