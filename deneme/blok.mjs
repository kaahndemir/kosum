// Blok yolu: node deneme/blok.mjs. Ağ ve OpenCode gerekmez.
import { cevapCevir, istekCevir, blokAkisi, blokYonergesi } from "../sunucu/blok.mjs"; import assert from "node:assert";
const oyna = (t, son = "stop", n = 3) => { const o = []; const c = cevapCevir((x) => o.push(x)); for (let i = 0; i < t.length; i += n) if (c.ekle({ id: "a", choices: [{ delta: { content: t.slice(i, i + n) }, finish_reason: null }] })) break; c.ekle({ id: "a", choices: [{ delta: {}, finish_reason: son }] });
  let m = "", a = "", ad = "", b = ""; for (const x of o) { const s = x.choices[0]; m += s.delta.content || ""; for (const t of s.delta.tool_calls || []) { ad ||= t.function.name || ""; a += t.function.arguments || ""; } b = s.finish_reason || b; } return { m, ad, a: a && son !== "length" ? JSON.parse(a) : a, b }; };
for (const n of [1, 2, 3, 7, 500]) {
  let r = oyna("Yazıyorum.\n```dosya a.c\nint x = '\\0';\n\tputs(\"\\n\");\n```\nBitti", "stop", n); assert.deepEqual([r.ad, r.a, r.b, r.m], ["write", { filePath: "a.c", content: "int x = '\\0';\n\tputs(\"\\n\");\n" }, "tool_calls", "Yazıyorum.\n"]);
  r = oyna("Kod:\n```c\nint a;\n```\nson `x` satır", "stop", n); assert.deepEqual([r.ad, r.m, r.b], ["", "Kod:\n```c\nint a;\n```\nson `x` satır", "stop"]);
  r = oyna("```komut\nls -la\n```", "stop", n); assert.deepEqual([r.ad, r.a], ["bash", { command: "ls -la" }]);
  r = oyna("```oku\nmain.c", "stop", n); assert.deepEqual([r.ad, r.a], ["read", { filePath: "main.c" }]);
  r = oyna("```dosya README.md\n# A\n```bash\nmake\n```\nson\n```\n", "stop", n); assert.equal(r.a.content, "# A\n```bash\nmake\n```\nson\n");
  r = oyna("```c ft_a.c\nint a;\n```", "stop", n); assert.equal(r.a.filePath, "ft_a.c"); r = oyna("```python:a.py\nx = 1\n```", "stop", n); assert.equal(r.a.filePath, "a.py"); r = oyna("```komut tar -cf a.tar *.c\n```", "stop", n); assert.deepEqual([r.ad, r.a], ["bash", { command: "tar -cf a.tar *.c" }]); r = oyna("```oku\na.c\n#include <x.h>\n```", "stop", n); assert.equal(r.a.filePath, "a.c"); r = oyna("```dosya a.c\nint", "length", n); assert.equal(r.b, "length");
}
{ // Makefile: kuralın altındaki boşluk sekme olur; değişken listesi, koşul ve başka dosyalar olduğu gibi kalır.
  const g = "SRC = a.c \\\n    b.c\nX := 1\n\nall: $(NAME)\n\n$(NAME): $(OBJ)\n    $(CC) \\\n      -o x\n    ifeq (1,1)\n\trm -f x\n  @echo a\nY = 2\n    z\n";
  const b = "SRC = a.c \\\n    b.c\nX := 1\n\nall: $(NAME)\n\n$(NAME): $(OBJ)\n\t$(CC) \\\n      -o x\n    ifeq (1,1)\n\trm -f x\n\t@echo a\nY = 2\n    z\n";
  for (const n of [1, 5, 500]) { assert.equal(oyna("```dosya Makefile\n" + g + "```", "stop", n).a.content, b); assert.equal(oyna("```dosya alt/Makefile\n" + g + "```", "stop", n).a.content, b); assert.equal(oyna("```dosya a.py\n" + g + "```", "stop", n).a.content, g); }
}
const y = istekCevir({ tools: [1], messages: [{ role: "system", content: "x" }, { role: "assistant", content: "", tool_calls: [{ id: "1", function: { name: "read", arguments: '{"filePath":"a.c"}' } }] }, { role: "tool", tool_call_id: "1", content: "<path>/a/a.c</path>\n<type>file</type>\n<content>\n1: int a;\n2: \n\n(End of file - total 2 lines)\n</content>" }] }, () => "S");
assert.deepEqual(y.messages, [{ role: "system", content: "S" }, { role: "assistant", content: "```oku\na.c\n```" }, { role: "user", content: "[Dosyanın içeriği]\nint a;" }]); console.log("blok sınavı geçti");
{
  const satir = (o) => "data: " + JSON.stringify({ id: "a", ...o }) + "\n\n", m = (content) => satir({ choices: [{ delta: { content }, finish_reason: null }] });
  const oynat = async (L) => { const o = []; await blokAkisi((async function* () { for (const x of L) yield new TextEncoder().encode(x); })(), (s) => o.push(s), 300); return o; };
  const son = satir({ choices: [{ delta: {}, finish_reason: "stop" }] }), kul = satir({ choices: [], usage: { prompt_tokens: 7 } });
  let o = await oynat([m("```komut\nls\n```\n"), son, kul, "data: [DONE]\n\n"]); assert.equal(o.filter((x) => x.includes("prompt_tokens")).length, 1); assert.ok(o.some((x) => x.includes('"prompt_tokens":7'))); assert.equal(o.at(-1), "data: [DONE]\n\n");
  o = await oynat([m("```komut\nls\n```\n"), m("devam"), m("```komut\nrm a\n```\n"), son, kul]); assert.ok(!o.join("").includes("rm a")); assert.ok(o.some((x) => x.includes('"prompt_tokens":100')));
  const s = blokYonergesi("ön\nÇalıştığın yer:\n- Klasör: /x $& y\n- Araçların: write\n- Son"); assert.ok(s.endsWith("Çalıştığın yer:\n- Klasör: /x $& y\n- Son") && !s.includes("{ORTAM}")); console.log("akış ve yönerge sınavı geçti");
}
