// window.kosum'un sahtesi: köprünün bütün durumlarını üretir. Ağ yok, dosya yok.
// Sayfa betiklerinden ÖNCE çalışır. Senaryo adres çubuğundan okunur, deneme window.sahte ile yönlendirir.
(() => {
  const P = new URLSearchParams(location.search);
  const senaryo = P.get("senaryo") || "dolu";
  const simdi = Date.now();
  const dinleyen = new Set();
  const cagrilar = [];
  const hatalar = {};  // çağrı adı -> Hata (bir sonraki çağrılarda döner)
  const bekletilen = {};
  let sayac = 100;

  // 1x1 yerine küçük bir profil görseli.
  const resim = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#35507a"/><circle cx="32" cy="25" r="12" fill="#e8d3bd"/><path d="M8 64c2-16 12-23 24-23s22 7 24 23z" fill="#d9dde4"/></svg>');
  const kisi = { login: "ogrenci", resim };
  const yeni = senaryo === "karsilama";
  const durum = {
    surum: "0.3.0", sistem: "linux", motor: "hazir", cevrimici: true, sunucu: "acik",
    kisi: yeni || senaryo === "giris" ? null : kisi,
    ayar: { tema: P.get("tema") || "sistem", klasor: "/home/ogrenci/kosum-calisma", klasorKisa: "~/kosum-calisma", evKlasoru: false },
    ilkAcilisBitti: !yeni, guncelleme: null, korumasiz: false,
  };

  const sohbet = (id, baslik, gun, ek = {}) => ({ id, baslik, klasor: durum.ayar.klasor, klasorKisa: durum.ayar.klasorKisa, degisti: simdi - gun * 864e5 - sayac++, durum: "bos", ...ek });
  let sohbetler = senaryo === "bossohbet" ? [] : [
    sohbet("s1", "Pointer ve adres farkı", 0), sohbet("s2", "ft_split bellek sızıntısı", 0), sohbet("s3", "Makefile kuralları", 0),
    sohbet("s4", "Bağlı listeyi ters çevirme", 1), sohbet("s5", "get_next_line testi", 1),
    sohbet("s6", "Piscine hazırlık notları", 5), sohbet("s7", "git rebase nasıl yapılır ve çakışma çıkınca adım adım ne yapmak gerekir", 9),
  ];
  const sen = (id, metin) => ({ id, kim: "sen", zaman: simdi, durum: "bitti", parcalar: [{ id: id + "p", tur: "metin", metin }] });
  const model = (id, parcalar, d = "bitti") => ({ id, kim: "model", zaman: simdi, durum: d, parcalar });
  const metin = (id, m) => ({ id, tur: "metin", metin: m });
  const arac = (id, a, hedef, girdi, cikti, kod, d) => ({ id, tur: "arac", arac: a, hedef, girdi, cikti, kod, durum: d });

  const C_PROGRAM = '#include <stdio.h>\n\nint main(void)\n{\n\tint x = 42;\n\tint *p = &x;\n\tprintf("%p %d\\n", (void *)p, *p);\n}\n';
  const UZUN_KOD = "```c\n#include <stdlib.h>\n\ntypedef struct s_list\n{\n\tvoid          *content;\n\tstruct s_list *next;\n}\tt_list;\n\nt_list *ft_lstreverse(t_list *head)\n{\n\tt_list *prev;\n\tt_list *next;\n\n\tprev = NULL;\n\twhile (head)\n\t{\n\t\tnext = head->next;   /* sonraki düğümü kaybetme, bağlantıyı çevirmeden önce sakla */\n\t\thead->next = prev;\n\t\tprev = head;\n\t\thead = next;\n\t}\n\treturn (prev);\n}\n```";
  const BICIM = "## Başlık\n\nDüz metin, **kalın**, *eğik*, ~~üstü çizili~~ ve `kod`. `int *p = *q;` ve snake_case_ad bozulmaz, 2 * 3 * 4 de.\n\n- birinci\n- ikinci\n  - iç madde\n  - [bağlantı](https://example.com/a_b)\n- üçüncü\n\n1. bir\n2. iki\n\n> Alıntı satırı\n\n| Komut | Ne yapar |\n|---|---|\n| `ls` | listeler |\n| `cd` | klasör değiştirir |\n\n---\n\n![uzak resim](https://example.com/iz.png) <img src=x onerror=alert(1)> <script>alert(1)</script> [kötü](javascript:alert(1))\n\n```sh\n# derle\ncc -Wall a.c && ./a.out\n```\n\n```python\ndef topla(a, b):\n    return a + b  # 42\n```";

  const gecmisler = {
    s1: [sen("m1", "Pointer'ın adresini ve gösterdiği değeri yazdıran küçük bir program yaz, derleyip çalıştır."), model("m2", [
      arac("a1", "dosya-yaz", "merhaba.c", C_PROGRAM, "", null, "bitti"),
      arac("a2", "komut", "cc -Wall merhaba.c -o merhaba && ./merhaba", "cc -Wall merhaba.c -o merhaba && ./merhaba", "0x7ffd4c1a9a2c 42", 0, "bitti"),
      metin("t1", "Program derlendi ve çalıştı. İlk değer `x` değişkeninin adresi, ikincisi o adresteki sayı. Adres her çalıştırmada değişebilir.")])],
    s2: [sen("m3", "Komut hata verirse ne olur?"), model("m4", [
      { id: "d1", tur: "dusunce", metin: "Önce derlemeyi denemeliyim." },
      arac("a3", "komut", "cc ft_split.c", "cc ft_split.c", "ft_split.c:12:5: error: use of undeclared identifier 'i'", 1, "bitti"),
      arac("a4", "komut", "rm -rf build", "rm -rf build", "", null, "reddedildi"),
      arac("a5", "dosya-oku", "Makefile", "", "", null, "hata"),
      { id: "o1", tur: "ozet" },
      metin("t2", "Derleme 12. satırda durdu: `i` tanımlanmamış.")], "durduruldu")],
    s3: [sen("m5", "Bu biçimlerin hepsini göster."), model("m6", [metin("t3", BICIM)])],
    s4: [sen("m7", "Bağlı listeyi ters çeviren fonksiyonu yaz, sohbete koy."), model("m8", [metin("t4", "Düğümleri tek tek gezip her birinin `next` bağlantısını geriye çeviriyoruz.\n\n" + UZUN_KOD + "\n\nFonksiyon yeni bellek ayırmaz, dönen değer listenin yeni başıdır.")])],
  };
  for (const [id, m] of Object.entries(gecmisler)) m.sohbet = id;
  const izinler = {};
  const sohbetHatasi = {};

  const yayinla = (o) => { for (const f of dinleyen) f(structuredClone(o)); };
  const durumYay = () => yayinla({ tur: "durum", durum });

  // Her çağrı kaydedilir; hata verilmişse fırlatmadan {hata} döner.
  const sar = (ad, fn) => async (...g) => {
    cagrilar.push([ad, ...g]);
    if (bekletilen[ad]) await bekletilen[ad].soz;
    if (hatalar[ad]) return { hata: hatalar[ad] };
    return structuredClone(await fn(...g) ?? {});
  };

  window.kosum = {
    durum: sar("durum", () => durum),
    giris: {
      basla: sar("giris.basla", ({ yontem }) => ({ baglanti: "https://api.intra.42.fr/oauth/authorize?yontem=" + yontem })),
      iptal: sar("giris.iptal", () => {}),
      cik: sar("giris.cik", () => { durum.kisi = null; queueMicrotask(durumYay); }),
    },
    sohbet: {
      liste: sar("sohbet.liste", () => sohbetler),
      ac: sar("sohbet.ac", (id) => ({ sohbet: sohbetler.find((s) => s.id === id), mesajlar: gecmisler[id] || [], izinler: izinler[id] || [], hata: sohbetHatasi[id] || null })),
      gonder: sar("sohbet.gonder", ({ id, metin: m }) => {
        const kimlik = id || "y" + sayac++;
        if (!id) sohbetler.unshift(sohbet(kimlik, m.slice(0, 40), 0));
        const s = sohbetler.find((x) => x.id === kimlik);
        s.durum = "calisiyor";
        const k = sen("k" + sayac++, m);
        (gecmisler[kimlik] ||= []).push(k);
        setTimeout(() => { yayinla({ tur: "mesaj", sohbet: kimlik, mesaj: k }); yayinla({ tur: "sohbet", sohbet: s }); });
        return { id: kimlik };
      }),
      durdur: sar("sohbet.durdur", (id) => {
        const s = sohbetler.find((x) => x.id === id);
        s.durum = "bos";
        for (const m of gecmisler[id] || []) if (m.durum === "akiyor") { m.durum = "durduruldu"; yayinla({ tur: "mesaj", sohbet: id, mesaj: m }); }
        yayinla({ tur: "sohbet", sohbet: s });
      }),
      adlandir: sar("sohbet.adlandir", (id, ad) => { sohbetler.find((s) => s.id === id).baslik = ad; }),
      sil: sar("sohbet.sil", (id) => { sohbetler = sohbetler.filter((s) => s.id !== id); }),
      yenidenDene: sar("sohbet.yenidenDene", () => {}),
    },
    izin: { cevap: sar("izin.cevap", ({ id }) => { for (const k in izinler) izinler[k] = izinler[k].filter((z) => z.id !== id); }) },
    ceviri: { yap: sar("ceviri.yap", () => ({ no: ++sayac })), durdur: sar("ceviri.durdur", () => {}) },
    ayar: {
      kaydet: sar("ayar.kaydet", (a) => { Object.assign(durum.ayar, a); }),
      klasorSec: sar("ayar.klasorSec", () => { Object.assign(durum.ayar, { klasor: "/home/ogrenci/projeler/libft", klasorKisa: "~/projeler/libft" }); queueMicrotask(durumYay); return { klasor: durum.ayar.klasor }; }),
    },
    guncelle: { denetle: sar("guncelle.denetle", () => ({ surum: durum.guncelleme?.surum || null })), kur: sar("guncelle.kur", () => {}) },
    ac: { baglanti: sar("ac.baglanti", () => {}), disari: sar("ac.disari", () => {}), klasor: sar("ac.klasor", () => {}) },
    pano: { yaz: sar("pano.yaz", () => {}) },
    olay: (fn) => { dinleyen.add(fn); return () => dinleyen.delete(fn); },
  };

  window.sahte = {
    cagrilar, hatalar, yayinla, gecmisler, izinler, sohbetHatasi,
    get sohbetler() { return sohbetler; },
    durum(ek) { Object.assign(durum, ek); durumYay(); },
    // Bir çağrıyı bırakılana dek bekletir.
    beklet(ad) { let birak; bekletilen[ad] = { soz: new Promise((r) => (birak = r)) }; return () => { delete bekletilen[ad]; birak(); }; },
    giris(sonuc) { if (sonuc === "tamam") { durum.kisi = kisi; durumYay(); } yayinla({ tur: "giris", sonuc }); },
    // Açık sohbette cevap akıtır; bitir=false ise akışta kalır.
    akit(id, parcalar, bitir) {
      const s = sohbetler.find((x) => x.id === id);
      const m = model("c" + sayac++, [metin("cp" + sayac, "")], "akiyor");
      (gecmisler[id] ||= []).push(m);
      s.durum = "calisiyor";
      yayinla({ tur: "sohbet", sohbet: s });
      yayinla({ tur: "mesaj", sohbet: id, mesaj: m });
      for (const p of parcalar) { m.parcalar[0].metin += p; yayinla({ tur: "ek", sohbet: id, mesaj: m.id, parca: m.parcalar[0].id, metin: p }); }
      if (bitir) { m.durum = "bitti"; s.durum = "bos"; yayinla({ tur: "mesaj", sohbet: id, mesaj: m }); yayinla({ tur: "sohbet", sohbet: s }); }
      return m.id;
    },
    izinIste(id, ek = {}) {
      const z = { id: "z" + sayac++, sohbet: id, tur: "komut", komut: "cc -Wall merhaba.c -o merhaba && ./merhaba", yol: "", klasorKisa: durum.ayar.klasorKisa, ...ek };
      (izinler[id] ||= []).push(z);
      yayinla({ tur: "izin", izin: z });
      return z.id;
    },
    hataVer(id, tur, mesaj = "", yenidenDenenir = true) {
      sohbetHatasi[id] = { tur, mesaj, yenidenDenenir };
      yayinla({ tur: "hata", sohbet: id, hata: sohbetHatasi[id] });
    },
    uzunSohbet(n) {
      const m = [];
      for (let i = 0; i < n; i++) m.push(sen("u" + i, "Soru " + i), model("v" + i, [metin("w" + i, `Cevap ${i}.\n\n- bir **madde**\n- iki \`kod\`\n\n\`\`\`c\nint i = ${i};\n\`\`\``)]));
      gecmisler.s5 = m;
    },
  };
})();
