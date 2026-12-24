// Çeviri: paragraf paragraf, çeviri modelinin kartındaki istem biçimiyle.
import { SUNUCU, KosumHata, kodTuru, sseOku } from "./ortak.mjs";

export async function cevir({ metin, hedef, jeton, sinyal, ek }) {
  let basladi = false;
  for (const par of metin.split(/(\n+)/)) {
    if (!par.trim()) { if (basladi && par) ek(par); continue; }
    let c;
    try {
      c = await fetch(SUNUCU + "/ceviri/v1/chat/completions", { method: "POST", headers: { authorization: "Bearer " + jeton, "content-type": "application/json" }, signal: sinyal, body: JSON.stringify({ stream: true, temperature: 0, repeat_penalty: 1, max_tokens: 1500, messages: [{ role: "system", content: "You are a helpful assistant." }, { role: "user", content: `Translate the following segment into ${hedef === "tr" ? "Turkish" : "English"}, without additional explanation.\n\n${par}` }] }) });
      if (!c.ok) throw new KosumHata(kodTuru(c.status));
      for await (const veri of sseOku(c.body)) {
        if (!veri.startsWith("{")) continue;
        const t = JSON.parse(veri).choices?.[0]?.delta?.content;
        if (t) { basladi = true; ek(t); }
      }
    } catch (e) {
      if (e instanceof KosumHata || sinyal?.aborted) throw e;
      throw new KosumHata("sunucu");
    }
  }
  if (!basladi) throw new KosumHata("diger", "Çeviri yapılamadı. Yeniden dene.");
}
