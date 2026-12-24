// Model vekili: OpenCode'un model istekleri buradan geçer, 42 jetonu burada eklenir.
// Yalnız 127.0.0.1'de, rastgele kapıda, bu açılışa özel bir sırla ve yalnız chat/completions için.
import http from "node:http"; import crypto from "node:crypto";
import { SUNUCU, jetonOku, gunluk } from "./ortak.mjs";

const ozet = (x) => crypto.createHash("sha256").update(String(x ?? "")).digest();
const esit = (a, b) => crypto.timingSafeEqual(ozet(a), ozet(b));

export async function vekilAc({ oturumBitti, sonuc }) {
  const sir = crypto.randomBytes(32).toString("hex");
  let kapi = 0;
  const yanit = (r, kod, mesaj) => { r.writeHead(kod, { "content-type": "application/json" }); r.end(JSON.stringify({ error: { message: mesaj } })); };
  const sunucu = http.createServer(async (q, r) => {
    // Tarayıcıdan gelen istek Origin taşır; OpenCode taşımaz. Başka Host ile gelen de geri çevrilir.
    if (q.headers.host !== "127.0.0.1:" + kapi || q.headers.origin) return yanit(r, 403, "yetki yok");
    if (!esit(q.headers.authorization, "Bearer " + sir)) return yanit(r, 403, "yetki yok");
    if (q.method !== "POST" || q.url !== "/v1/chat/completions") return yanit(r, 404, "yok");
    const kes = new AbortController();
    r.on("close", () => kes.abort());
    const oturum = String(q.headers["x-session-id"] || "");
    let yanIs = false;
    try {
      const parcalar = [];
      let boy = 0;
      for await (const p of q) { boy += p.length; if (boy > 400e3) return yanit(r, 413, "istek çok uzun"); parcalar.push(p); }
      const govde = Buffer.concat(parcalar);
      // Başlık isteği sohbetin kendisi değil; onun hatası sohbete yazılmaz.
      yanIs = govde.includes("You are a title generator");
      const kim = jetonOku();
      if (!kim) { if (!yanIs) sonuc(oturum, 401); return yanit(r, 401, "42 ile giriş gerekli"); }
      const c = await fetch(SUNUCU + "/v1/chat/completions", { method: "POST", headers: { authorization: "Bearer " + kim.jeton, "content-type": "application/json" }, body: govde, signal: kes.signal });
      if (c.status === 401) oturumBitti();
      if (!yanIs) sonuc(oturum, c.status);
      r.writeHead(c.status, { "content-type": c.headers.get("content-type") || "application/json", "cache-control": "no-store", ...(c.headers.get("retry-after") ? { "retry-after": c.headers.get("retry-after") } : {}) });
      for await (const p of c.body) if (!r.write(p)) await new Promise((t) => { r.once("drain", t); r.once("close", t); });
      r.end();
    } catch (e) {
      if (kes.signal.aborted) return;
      gunluk("vekil", "model isteği: " + (e.cause?.code || e.name));
      if (!yanIs) sonuc(oturum, 0);
      r.headersSent ? r.destroy() : yanit(r, 502, "Modele ulaşılamadı");
    }
  });
  await new Promise((tamam, olmadi) => { sunucu.once("error", olmadi); sunucu.listen(0, "127.0.0.1", tamam); });
  kapi = sunucu.address().port;
  return { kapi, sir, kapat: () => { sunucu.close(); sunucu.closeAllConnections(); } };
}
