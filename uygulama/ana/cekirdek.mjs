// Köprünün (window.kosum) ana süreçteki karşılığı. Electron'a doğrudan dokunmaz:
// pencere, tarayıcı, pano gibi işler "kabuk" üzerinden yapılır; deneme bunu doğrudan çağırır.
import fs from "node:fs"; import path from "node:path";
import { WIN, EV, SUNUCU, KosumHata, hata, kodTuru, gunluk, surum, kisaYol, gercekYol, ayarOku, ayarYaz, jetonOku, jetonSil, resimOku } from "./ortak.mjs";
import { vekilAc } from "./vekil.mjs";
import { motorKur } from "./motor.mjs";
import { mesajlar, sirala, soruMetni, ilkSatir, onekAyir, tekrarlar } from "./donustur.mjs";
import { cevir } from "./ceviri.mjs";
import { girisBaslat } from "./giris.mjs";
import { sonSurum, yeniMi, betikCalistir, acmaKomutu } from "./guncelle.mjs";

const ARAC_SINIRI = 10, METIN_SINIRI = 24000;
const BAGLANTI = {
  "bilge-lisans": "https://bilge.gov.tr/license",
  "gemma-sartlar": "https://ai.google.dev/gemma/terms",
  "gemma-yasak": "https://ai.google.dev/gemma/prohibited_use_policy",
  "sunucu-durum": SUNUCU + "/saglik",
  kaynak: "https://github.com/kaahndemir/kosum",
  sorun: "https://github.com/kaahndemir/kosum/issues",
  lisans: "https://github.com/kaahndemir/kosum/blob/main/LICENSE",
};
const VARSAYILAN_BASLIK = /^(New session|Child session) - \d{4}-/;

const gecersiz = () => new KosumHata("diger", "Geçersiz istek.");
const kimlik = (x) => { if (typeof x !== "string" || !/^ses_[A-Za-z0-9]{8,64}$/.test(x)) throw gecersiz(); return x; };
const nesne = (x) => { if (!x || typeof x !== "object" || Array.isArray(x)) throw gecersiz(); return x; };
const yazi = (x, enCok) => {
  if (typeof x !== "string" || !x.trim()) throw new KosumHata("diger", "Boş metin gönderilemez.");
  // "uzun" türü sohbetin dolduğunu anlatır; burada yalnız metin uzundur ve aynı metni yeniden denemek işe yaramaz.
  if (x.length > enCok) throw Object.assign(new KosumHata("diger", `Metin çok uzun. En çok ${enCok} karakter olabilir.`), { tekrarYok: true });
  return x;
};

export function cekirdekKur({ kabuk, yay }) {
  let vekil, motor, kapaniyor = false, sunucu = "bilinmiyor", guncelleme = null, giris = null, girisSirasi = 0, sonCevrimici = true, sonSaglik = 0;
  const oturumlar = new Map(), ceviriler = new Map(), zamanlayicilar = [];
  let ceviriNo = 0;

  // ---- Genel durum ----
  const cevrimici = () => kabuk.cevrimici?.() !== false;
  function durumu() {
    const a = ayarOku(), k = jetonOku();
    return {
      surum: surum(), sistem: WIN ? "win32" : process.platform === "darwin" ? "darwin" : "linux", motor: motor?.durum || "aciliyor", cevrimici: cevrimici(), sunucu,
      kisi: k ? { login: k.login, resim: resimOku() } : null,
      ayar: { tema: a.tema, klasor: a.klasor, klasorKisa: kisaYol(a.klasor), evKlasoru: gercekYol(a.klasor) === gercekYol(EV) },
      ilkAcilisBitti: a.ilkAcilisBitti, guncelleme,
      korumasiz: process.env.KOSUM_SANDBOX === "yok" || process.argv.includes("--no-sandbox"),
    };
  }
  const durumYay = () => { if (!kapaniyor) yay({ tur: "durum", durum: durumu() }); };
  const sunucuDurumu = (d) => { if (sunucu !== d) { sunucu = d; durumYay(); } };
  async function saglik(zorla) {
    if (!zorla && Date.now() - sonSaglik < 30e3) return;
    sonSaglik = Date.now();
    try { sunucuDurumu((await fetch(SUNUCU + "/saglik", { signal: AbortSignal.timeout(8000) })).ok ? "acik" : "kapali"); } catch { sunucuDurumu("kapali"); }
  }
  // Sunucu 401 verdiyse tur kendi hatasıyla biter; burada yalnız giriş bilgisi silinir.
  function oturumBitti() {
    jetonSil();
    kabuk.girisTemizle?.();
    durumYay();
  }
  function cik() {
    for (const o of oturumlar.values()) if (o.mesgul) durdur(o).catch(() => {});
    for (const c of ceviriler.values()) c.abort();
    oturumBitti();
  }

  // ---- Oturum deposu ----
  function oturum(id) {
    let o = oturumlar.get(id);
    if (!o) oturumlar.set(id, (o = { id, klasor: "", baslik: "", degisti: Date.now(), ham: new Map(), mesgul: false, tekrar: false, izinler: new Map(), hata: null, araclar: new Set(), sohbetIzni: new Set(), soru: "", durduruldu: false, basladi: true, tur: 0, sonKod: null, tasma: false, kuyruk: null, son: "" }));
    return o;
  }
  // Yeni sohbette ekran kimliği henüz bilmiyor: gonder dönene kadar olayları beklet.
  const oyay = (o, olay) => { if (o.kuyruk) o.kuyruk.push(olay); else if (!kapaniyor) yay(olay); };
  const sohbet = (o) => ({
    id: o.id,
    baslik: (!o.baslik || VARSAYILAN_BASLIK.test(o.baslik) ? ilkSatir(o.soru) : o.baslik) || "Yeni sohbet",
    klasor: o.klasor, klasorKisa: kisaYol(o.klasor), degisti: o.degisti,
    durum: o.izinler.size ? "izin" : o.tekrar ? "bekliyor" : o.mesgul ? "calisiyor" : "bos",
  });
  function sohbetYay(o) {
    const s = sohbet(o), j = JSON.stringify(s);
    if (j === o.son) return;
    o.son = j;
    oyay(o, { tur: "sohbet", sohbet: s });
  }
  function bilgiAl(o, i) {
    o.klasor = i.directory || o.klasor;
    o.baslik = i.title ?? o.baslik;
    o.degisti = i.time?.updated || o.degisti;
  }

  const izinliCagrilar = (o) => new Set([...o.izinler.values()].map((x) => x.cagri));
  const mesajListesi = (o) => mesajlar(o.ham, { klasor: o.klasor, mesgul: o.mesgul, durduruldu: o.durduruldu, hata: o.hata, izinli: izinliCagrilar(o) });

  // ---- Olayları biriktirip ~30 ms'de bir yollama ----
  // Değişen mesaj tam haliyle gider; onun bekleyen ekleri zaten içinde olduğundan atılır.
  const kirli = new Map(), ekler = new Map();
  let zaman = null;
  const kur = () => { zaman ||= setTimeout(bosalt, 30); };
  function mesajKirli(o, mid) { if (!kirli.has(o)) kirli.set(o, new Set()); kirli.get(o).add(mid); kur(); }
  function bosalt() {
    clearTimeout(zaman); zaman = null;
    const atla = new Set();
    for (const [o, mids] of kirli) {
      const liste = mesajListesi(o), giden = new Set();
      for (const mid of mids) {
        // Bir adım mesajı ekranda ait olduğu cevabın içindedir.
        const h = o.ham.get(mid);
        if (!h) continue;
        const parcalar = new Set([...h.parts.keys(), mid]);
        const m = liste.find((x) => x.id === mid) || liste.find((x) => x.parcalar.some((p) => parcalar.has(p.id))) || (h.info?.role === "assistant" ? [...liste].reverse().find((x) => x.kim === "model" && x.zaman <= (h.info.time?.created || 0)) : null);
        if (m && !giden.has(m)) { giden.add(m); oyay(o, { tur: "mesaj", sohbet: o.id, mesaj: m }); for (const p of m.parcalar) atla.add(p.id); }
      }
    }
    kirli.clear();
    for (const [parca, e] of ekler) if (!atla.has(parca)) oyay(e.o, { tur: "ek", sohbet: e.o.id, mesaj: e.mesaj(), parca, metin: e.metin });
    ekler.clear();
  }
  // Bir parçanın ait olduğu ekran mesajının kimliği (cevabın ilk adımı).
  function ekranMesaji(o, mid) {
    let ilk = null;
    const atla = tekrarlar(o.ham);
    for (const m of sirala(o.ham)) {
      const i = m.info;
      if (i.role === "user") {
        const p = [...m.parts.values()];
        if (p.some((x) => x.type === "compaction")) ilk ||= i.id;
        else if (soruMetni(m) && !atla.has(i.id)) ilk = null;
      } else ilk ||= i.id;
      if (i.id === mid) return ilk || mid;
    }
    return mid;
  }

  // ---- Hata ----
  function hataKoy(o, h) {
    o.hata = h;
    oyay(o, { tur: "hata", sohbet: o.id, hata: h });
  }
  function hataTuru(o, e) {
    let tur = "diger";
    if (e?.name === "ContextOverflowError") tur = "uzun";
    else if (o.sonKod != null && o.sonKod !== 200) tur = kodTuru(o.sonKod);
    else if (e?.data?.statusCode) tur = kodTuru(e.data.statusCode);
    if (tur === "sunucu" && !cevrimici()) tur = "internet";
    return tur;
  }

  // ---- Motor istekleri ----
  const k = (o) => ({ klasor: o.klasor || undefined });
  async function yukle(o) {
    const [bilgi, liste] = await Promise.all([motor.istek("GET", `/session/${o.id}`), motor.istek("GET", `/session/${o.id}/message`)]);
    bilgiAl(o, bilgi);
    // Akış sürerken diskteki metin boştur; elimizde biriken uzunsa o kalır.
    for (const m of liste) {
      let h = o.ham.get(m.info.id);
      if (!h) o.ham.set(m.info.id, (h = { info: null, parts: new Map() }));
      if (!h.info || m.info.time?.completed || m.info.error) h.info = m.info;
      for (const p of m.parts) {
        const e = h.parts.get(p.id);
        const bitmis = (x) => ["completed", "error"].includes(x.state?.status);
        if (!e || (p.type === "tool" ? bitmis(p) || !bitmis(e) : (p.text?.length || 0) >= (e.text?.length || 0))) h.parts.set(p.id, p);
      }
    }
    const ilk = sirala(o.ham).find((m) => m.info.role === "user" && soruMetni(m));
    if (ilk) o.soru = soruMetni(ilk);
  }

  function turBitti(o) {
    if (!o.mesgul && !o.izinler.size) return;
    o.mesgul = false; o.tekrar = false;
    for (const id of o.izinler.keys()) { motor.istek("POST", `/permission/${id}/reply`, { ...k(o), govde: { reply: "reject" } }).catch(() => {}); oyay(o, { tur: "izin-bitti", id }); }
    o.izinler.clear();
    const son = sirala(o.ham).at(-1)?.info;
    // Taşma ancak özetleyip yeniden denemek de sonuç vermediyse hatadır.
    if (o.tasma && !o.durduruldu && (son?.role !== "assistant" || son.summary || son.error)) hataKoy(o, hata("uzun"));
    o.tasma = false;
    if (son?.role === "assistant") mesajKirli(o, son.id);
    bosalt();
    sohbetYay(o);
    // Başlık üretilemezse ilk sorunun başı kalıcı başlık olur.
    if (VARSAYILAN_BASLIK.test(o.baslik) && o.soru) motor.istek("PATCH", `/session/${o.id}`, { ...k(o), govde: { title: ilkSatir(o.soru) } }).catch(() => {});
  }

  // Hatalı ya da durdurulan turda motor bitişi iki kez bildirir. İkincisi gecikip yeni tur başlamadan gelirse o tur bitmiş sayılmaz.
  // Yeni tur gerçekten hiç başlamadan bittiyse sohbet kilitli kalmasın diye motora bir kez sorulur.
  function gecBitis(o) {
    const tur = o.tur;
    setTimeout(async () => {
      const bekliyor = () => !kapaniyor && o.mesgul && !o.basladi && o.tur === tur;
      if (!bekliyor()) return;
      try { if (!(await motor.istek("GET", "/session/status", k(o)))[o.id] && bekliyor()) { await yukle(o); if (bekliyor()) turBitti(o); } } catch {}
    }, 2000);
  }

  async function durdur(o) {
    o.durduruldu = true;
    // Önce bekleyen izinler reddedilir: durdurulan turun izni sonradan verilirse araç yine çalışıyor.
    const bekleyen = new Set(o.izinler.keys());
    try { for (const i of await motor.istek("GET", "/permission", k(o))) if (i.sessionID === o.id) bekleyen.add(i.id); } catch {}
    for (const id of bekleyen) {
      await motor.istek("POST", `/permission/${id}/reply`, { ...k(o), govde: { reply: "reject" } }).catch(() => {});
      if (o.izinler.delete(id)) oyay(o, { tur: "izin-bitti", id });
    }
    await motor.istek("POST", `/session/${o.id}/abort`, k(o));
  }

  function izinGeldi(p) {
    const o = oturum(p.sessionID);
    const cevapla = (reply) => motor.istek("POST", `/permission/${p.id}/reply`, { ...k(o), govde: { reply } }).catch((e) => gunluk("motor", "izin cevabı: " + e.message));
    if (o.durduruldu || !["bash", "external_directory"].includes(p.permission)) return cevapla("reject");
    const parca = [...(o.ham.get(p.tool?.messageID)?.parts.values() || [])].find((x) => x.callID === p.tool?.callID);
    const girdi = parca?.state?.input || {};
    const tur = p.permission === "bash" ? "komut" : "klasor-disi";
    const ayrik = onekAyir(p.metadata?.command || girdi.command || girdi.filePath || (p.patterns || []).join(" "));
    const komut = ayrik.komut;
    // Komut sohbetin klasöründen başka yerde çalışacaksa kart orayı gösterir.
    const klasor = tur === "komut" && ayrik.klasor && ayrik.klasor !== gercekYol(o.klasor) ? ayrik.klasor : o.klasor;
    const yol = String(tur === "komut" ? klasor : p.metadata?.filepath || p.metadata?.parentDir || (p.patterns || []).join(" "));
    // "Bu sohbette hep": yalnız aynı klasörde birebir aynı komut (ya da aynı yol) için.
    const anahtar = tur + "\0" + yol + (tur === "komut" ? "\0" + komut : "");
    if (o.sohbetIzni.has(anahtar)) return cevapla("once");
    const izin = { id: p.id, sohbet: o.id, tur, komut, yol, klasorKisa: kisaYol(klasor) };
    o.izinler.set(p.id, { izin, anahtar, cagri: p.tool?.callID });
    if (p.tool?.messageID) mesajKirli(o, p.tool.messageID);
    bosalt();
    oyay(o, { tur: "izin", izin });
    sohbetYay(o);
  }

  function izinKapandi(o, id) {
    const i = o.izinler.get(id);
    if (!i) return;
    o.izinler.delete(id);
    oyay(o, { tur: "izin-bitti", id });
    for (const [mid, h] of o.ham) for (const p of h.parts.values()) if (p.callID === i.cagri) mesajKirli(o, mid);
    sohbetYay(o);
  }

  // ---- OpenCode olayları ----
  function olay(tur, p) {
    if (tur === "session.created" || tur === "session.updated") {
      const i = p.info;
      if (i.parentID) return;
      const o = oturum(i.id);
      bilgiAl(o, i);
      sohbetYay(o);
      if (tur === "session.created" && !o.kuyruk) yay({ tur: "sohbetler" });
      return;
    }
    if (tur === "session.deleted") { if (oturumlar.delete(p.info?.id || p.sessionID)) yay({ tur: "sohbetler" }); return; }
    const sid = p.sessionID || p.part?.sessionID || p.info?.sessionID;
    if (!sid) return;
    if (tur === "permission.asked") return void izinGeldi(p);
    const o = oturum(sid);
    const ham = (mid) => { let h = o.ham.get(mid); if (!h) o.ham.set(mid, (h = { info: null, parts: new Map() })); return h; };
    if (tur === "permission.replied") return izinKapandi(o, p.requestID || p.permissionID);
    if (tur === "session.status") {
      const s = p.status || {};
      if (s.type === "idle") return o.basladi ? turBitti(o) : gecBitis(o);
      o.basladi = true;
      // Durdurulan turdan gecikmiş olay gelirse sohbet yeniden "çalışıyor" görünmesin.
      if (o.durduruldu) return;
      o.mesgul = true;
      o.tekrar = s.type === "retry";
      sohbetYay(o);
      // OpenCode bir dakikadan uzun deniyor; üçüncü denemede durdurup nedenini söyleriz.
      if (o.tekrar && s.attempt >= 3) {
        const t = hataTuru(o, null);
        hataKoy(o, hata(t === "diger" ? "sunucu" : t));
        durdur(o).catch(() => {});
      }
      return;
    }
    // Aynı bitişin ikinci bildirimi. Geç gelirse bu arada başlayan yeni turu bitirir ve sorulan izni reddederdi.
    if (tur === "session.idle") return;
    if (tur === "session.error") {
      const e = p.error || {};
      if (e.name === "MessageAbortedError") return;
      gunluk("motor", "sohbet hatası: " + e.name + " " + (e.data?.statusCode || ""));
      // OpenCode taşmada özetleyip kendisi yeniden dener; sonuç tur bitince anlaşılır.
      if (e.name === "ContextOverflowError") { o.tasma = true; return; }
      return hataKoy(o, hata(hataTuru(o, e)));
    }
    if (tur === "message.updated") { ham(p.info.id).info = p.info; o.degisti = Math.max(o.degisti, p.info.time?.created || 0); return mesajKirli(o, p.info.id); }
    if (tur === "message.removed") { o.ham.delete(p.messageID); return; }
    if (tur === "message.part.removed") { o.ham.get(p.messageID)?.parts.delete(p.partID); return mesajKirli(o, p.messageID); }
    if (tur === "message.part.updated") {
      const yeni = p.part, h = ham(yeni.messageID), eski = h.parts.get(yeni.id);
      if (eski?.text && !yeni.text && !yeni.time?.end) return;
      h.parts.set(yeni.id, yeni);
      if (yeni.type === "tool") {
        o.araclar.add(yeni.callID);
        if (o.araclar.size > ARAC_SINIRI && o.mesgul && !o.durduruldu) { hataKoy(o, hata("sinir")); durdur(o).catch(() => {}); }
      }
      return mesajKirli(o, yeni.messageID);
    }
    if (tur === "message.part.delta") {
      const parca = o.ham.get(p.messageID)?.parts.get(p.partID);
      if (!parca || p.field !== "text") return;
      parca.text = (parca.text || "") + p.delta;
      // Özet mesajının metni ekranda görünmez.
      if (o.ham.get(p.messageID).info?.summary === true) return;
      const e = ekler.get(p.partID);
      if (e) e.metin += p.delta; else ekler.set(p.partID, { o, mesaj: () => ekranMesaji(o, p.messageID), metin: p.delta });
      return kur();
    }
  }

  // Akış koptuysa kaçan olaylar için: izinler ve biten turlar yeniden okunur.
  async function yenidenEsle() {
    for (const o of oturumlar.values()) {
      if (!o.mesgul) continue;
      try {
        const [durumlar, izinler] = await Promise.all([motor.istek("GET", "/session/status", k(o)), motor.istek("GET", "/permission", k(o))]);
        for (const i of izinler) if (i.sessionID === o.id && !o.izinler.has(i.id)) izinGeldi(i);
        await yukle(o);
        if (!durumlar[o.id]) turBitti(o);
        else for (const mid of o.ham.keys()) mesajKirli(o, mid);
      } catch {}
    }
  }

  function motorDurumu(d) {
    if (d === "aciliyor" || d === "kapali") {
      // Motor öldüyse süren turlar yarıda kaldı.
      bosalt();
      for (const o of oturumlar.values()) if (o.mesgul) {
        // Ekrandaki akan cevap kapanmazsa yazma kutusu kilitli kalır.
        o.mesgul = false;
        const akan = mesajListesi(o).at(-1);
        if (akan?.kim === "model") oyay(o, { tur: "mesaj", sohbet: o.id, mesaj: akan });
        for (const id of o.izinler.keys()) oyay(o, { tur: "izin-bitti", id });
        o.izinler.clear(); o.tekrar = false; o.tasma = false;
        hataKoy(o, hata("motor", d === "aciliyor" ? "Koşum'un çalışan parçası yeniden açıldı. Mesajını yeniden gönder." : undefined));
        o.ham.clear();
        sohbetYay(o);
      }
    }
    durumYay();
    if (d === "hazir" && !kapaniyor) yay({ tur: "sohbetler" });
  }

  async function sohbetBul(id) {
    await motor.hazirBekle();
    const o = oturum(id);
    if (!o.klasor) { try { bilgiAl(o, await motor.istek("GET", `/session/${id}`)); } catch (e) { oturumlar.delete(id); throw e; } }
    return o;
  }

  async function gonder(id, metin) {
    if (!jetonOku()) throw new KosumHata("oturum", "Önce 42 ile giriş yap.");
    await motor.hazirBekle();
    let o;
    if (id === null) {
      const a = ayarOku();
      // Yalnız varsayılan klasör kendiliğinden oluşturulur.
      if (a.klasor === path.join(EV, "kosum-calisma")) fs.mkdirSync(a.klasor, { recursive: true, mode: 0o700 });
      if (!fs.statSync(a.klasor, { throwIfNoEntry: false })?.isDirectory()) throw new KosumHata("diger", "Seçtiğin klasör bulunamadı. Ayarlardan yeniden seç.");
      const s = await motor.istek("POST", "/session", { klasor: a.klasor, govde: {} });
      o = oturum(s.id);
      bilgiAl(o, s);
    } else {
      o = await sohbetBul(id);
      if (!o.ham.size) await yukle(o);
      if (!fs.statSync(o.klasor, { throwIfNoEntry: false })?.isDirectory()) throw new KosumHata("diger", "Bu sohbetin klasörü artık yok. Yeni bir sohbet aç.");
    }
    await motor.eklentiBekle();
    if (o.mesgul) throw new KosumHata("yogun", "Önceki cevap bitmeden yeni mesaj gönderilemez.");
    o.mesgul = true; o.basladi = false; o.tur++; o.tekrar = false; o.durduruldu = false; o.sonKod = null; o.tasma = false; o.araclar = new Set(); o.soru ||= metin;
    o.kuyruk = [];
    const birak = () => setTimeout(() => {
      const q = o.kuyruk; o.kuyruk = null;
      if (kapaniyor || !q) return;
      if (id === null) yay({ tur: "sohbetler" });
      for (const x of q) yay(x);
    }, 0);
    try {
      if (o.hata) hataKoy(o, null);
      sohbetYay(o);
      await motor.istek("POST", `/session/${o.id}/prompt_async`, { ...k(o), govde: { parts: [{ type: "text", text: metin }] } });
    } catch (e) {
      o.mesgul = false; o.kuyruk = null;
      throw e;
    }
    birak();
    if (!ayarOku().ilkAcilisBitti) { ayarYaz({ ilkAcilisBitti: true }); durumYay(); }
    return { id: o.id };
  }

  async function ceviriYap(metin, hedef) {
    const kim = jetonOku();
    if (!kim) throw new KosumHata("oturum", "Önce 42 ile giriş yap.");
    // Sunucu kişi başı tek çeviriye izin veriyor.
    for (const c of ceviriler.values()) c.abort();
    const no = ++ceviriNo, kes = new AbortController();
    ceviriler.set(no, kes);
    let biriken = "", z = null;
    const yolla = () => { clearTimeout(z); z = null; if (biriken && !kes.signal.aborted) yay({ tur: "ceviri", no, ek: biriken }); biriken = ""; };
    setTimeout(async () => {
      try {
        await cevir({ metin, hedef, jeton: kim.jeton, sinyal: kes.signal, ek: (t) => { biriken += t; z ||= setTimeout(yolla, 30); } });
        yolla();
        if (!kes.signal.aborted) { sunucuDurumu("acik"); yay({ tur: "ceviri", no, bitti: true }); }
      } catch (e) {
        yolla();
        if (!kes.signal.aborted) {
          let t = e.tur || "diger";
          if (t === "sunucu") { if (!cevrimici()) t = "internet"; else sunucuDurumu("kapali"); }
          if (t === "oturum") oturumBitti();
          yay({ tur: "ceviri", no, hata: hata(t, e.tur === t && t === "diger" ? e.message : undefined) });
        }
      } finally { ceviriler.delete(no); }
    }, 0);
    return { no };
  }

  async function guncelleDenetle() {
    if (process.env.KOSUM_GUNCELLEME === "yok") return { surum: null };
    if (guncelleme?.durum === "iniyor") return { surum: guncelleme.surum };
    let s;
    try { s = await sonSurum(); } catch { throw new KosumHata("internet", "Güncelleme denetlenemedi. İnternet bağlantını kontrol et."); }
    const yeni = s && yeniMi(s, surum()) ? s : null;
    const g = yeni ? { surum: yeni, durum: "var" } : null;
    if (JSON.stringify(g) !== JSON.stringify(guncelleme)) { guncelleme = g; durumYay(); }
    return { surum: yeni };
  }

  const islemler = {
    durum: async () => durumu(),
    "giris.basla": async (a) => {
      const { yontem } = nesne(a);
      if (!["pencere", "tarayici"].includes(yontem)) throw gecersiz();
      const sira = ++girisSirasi;
      giris?.birak();
      const g = await girisBaslat({ yontem, kabuk, sonuc: (s) => {
        if (sira !== girisSirasi) return;
        giris = null;
        // 42 sayfasının çerezi bellekte kalmasın: ortak bilgisayar.
        kabuk.girisTemizle?.();
        yay({ tur: "giris", sonuc: s });
        if (s === "tamam") { sunucuDurumu("acik"); durumYay(); kabuk.oneGetir?.(); }
        if (s === "sunucu") sunucuDurumu("kapali");
      } });
      if (sira !== girisSirasi) g.birak(); else giris = g;
      return { baglanti: g.baglanti };
    },
    "giris.iptal": async () => { giris?.iptal(); },
    "giris.cik": async () => { giris?.birak(); giris = null; girisSirasi++; cik(); },

    "sohbet.liste": async () => {
      await motor.hazirBekle();
      // /session yalnız tek projeyi verir (git klasörleri ayrı proje sayılır); genel liste buradadır.
      const liste = await motor.istek("GET", "/experimental/session?limit=300&roots=true");
      return liste.filter((s) => !s.time?.archived && !s.parentID).map((s) => {
        const o = oturumlar.get(s.id) || { id: s.id, izinler: new Map(), soru: "" };
        bilgiAl(o, s);
        return sohbet(o);
      }).sort((a, b) => b.degisti - a.degisti);
    },
    "sohbet.ac": async (id) => {
      const o = await sohbetBul(kimlik(id));
      await yukle(o);
      try { for (const i of await motor.istek("GET", "/permission", k(o))) if (i.sessionID === o.id && !o.izinler.has(i.id)) izinGeldi(i); } catch {}
      bosalt();
      const liste = mesajListesi(o);
      let h = o.hata;
      // Uygulama yeniden açıldıysa son cevabın hatası diskten okunur.
      const son = sirala(o.ham).at(-1)?.info;
      if (!h && !o.mesgul && son?.error && son.error.name !== "MessageAbortedError") h = hata(hataTuru(o, son.error));
      // Yeniden giriş yapıldıysa eski "oturum bitti" hatası sohbeti kilitlemesin.
      if (h?.tur === "oturum" && jetonOku()) {
        o.hata = null;
        h = hata("diger", "Cevap, oturumun süresi bittiği için yarım kaldı. Yeniden dene.");
      }
      return { sohbet: sohbet(o), mesajlar: liste, izinler: [...o.izinler.values()].map((x) => x.izin), hata: h };
    },
    "sohbet.gonder": async (a) => {
      const { id, metin } = nesne(a);
      return gonder(id === null ? null : kimlik(id), yazi(metin, METIN_SINIRI));
    },
    "sohbet.durdur": async (id) => { const o = await sohbetBul(kimlik(id)); await durdur(o); },
    "sohbet.adlandir": async (id, ad) => {
      kimlik(id);
      const baslik = yazi(ad, 100).trim();
      const o = await sohbetBul(id);
      bilgiAl(o, await motor.istek("PATCH", `/session/${o.id}`, { ...k(o), govde: { title: baslik } }));
      sohbetYay(o);
      yay({ tur: "sohbetler" });
    },
    "sohbet.sil": async (id) => {
      const o = await sohbetBul(kimlik(id));
      if (o.mesgul) await durdur(o);
      await motor.istek("DELETE", `/session/${o.id}`, k(o));
      oturumlar.delete(o.id);
      yay({ tur: "sohbetler" });
    },
    "sohbet.yenidenDene": async (id) => {
      const o = await sohbetBul(kimlik(id));
      await yukle(o);
      const son = sirala(o.ham).filter((m) => m.info.role === "user" && soruMetni(m)).at(-1);
      if (!son) throw new KosumHata("diger", "Yeniden gönderilecek mesaj yok.");
      return gonder(o.id, soruMetni(son));
    },

    "izin.cevap": async (a) => {
      const { id, cevap } = nesne(a);
      if (typeof id !== "string" || !["birkez", "sohbette", "reddet"].includes(cevap)) throw gecersiz();
      const o = [...oturumlar.values()].find((x) => x.izinler.has(id));
      if (!o || o.durduruldu) throw new KosumHata("diger", "Bu izin isteği artık geçerli değil.");
      const i = o.izinler.get(id);
      if (cevap === "sohbette") o.sohbetIzni.add(i.anahtar);
      const hedef = [id, ...(cevap === "sohbette" ? [...o.izinler].filter(([x, y]) => x !== id && y.anahtar === i.anahtar).map(([x]) => x) : [])];
      for (const h of hedef) {
        izinKapandi(o, h);
        await motor.istek("POST", `/permission/${h}/reply`, { ...k(o), govde: { reply: cevap === "reddet" ? "reject" : "once" } });
      }
    },

    "ceviri.yap": async (a) => {
      const { metin, hedef } = nesne(a);
      if (!["tr", "en"].includes(hedef)) throw gecersiz();
      return ceviriYap(yazi(metin, 4000), hedef);
    },
    "ceviri.durdur": async (no) => {
      if (!Number.isInteger(no)) throw gecersiz();
      ceviriler.get(no)?.abort();
    },

    "ayar.kaydet": async (a) => {
      const { tema, ilkAcilisBitti, ...baska } = nesne(a);
      if (Object.keys(baska).length || (tema !== undefined && !["sistem", "acik", "koyu"].includes(tema)) || (ilkAcilisBitti !== undefined && ilkAcilisBitti !== true)) throw gecersiz();
      ayarYaz({ ...(tema ? { tema } : {}), ...(ilkAcilisBitti ? { ilkAcilisBitti } : {}) });
      if (tema) kabuk.temaAyarla?.(tema);
      durumYay();
    },
    "ayar.klasorSec": async () => {
      const secilen = await kabuk.klasorSec(ayarOku().klasor);
      if (!secilen) return { iptal: true };
      ayarYaz({ klasor: path.resolve(secilen) });
      durumYay();
      return { klasor: path.resolve(secilen) };
    },

    "guncelle.denetle": guncelleDenetle,
    "guncelle.kur": async () => {
      if (!guncelleme || guncelleme.durum === "iniyor") return;
      const s = guncelleme.surum;
      guncelleme = { surum: s, durum: "iniyor" };
      durumYay();
      try { await betikCalistir(s, { cikti: "pipe" }); } catch (e) {
        guncelleme = { surum: s, durum: "hata" };
        durumYay();
        throw e;
      }
      await kabuk.yenidenBaslat(...acmaKomutu());
    },

    "ac.baglanti": async (ad) => {
      if (!Object.hasOwn(BAGLANTI, ad)) throw gecersiz();
      await kabuk.disariAc(BAGLANTI[ad]);
    },
    "ac.disari": async (adres) => {
      let u;
      try { u = new URL(yazi(adres, 2000)); } catch { throw new KosumHata("diger", "Bu adres açılamaz."); }
      if (!["http:", "https:"].includes(u.protocol) || u.username || u.password) throw new KosumHata("diger", "Bu adres açılamaz.");
      if (await kabuk.onayla(u.href)) await kabuk.disariAc(u.href);
    },
    "ac.klasor": async () => {
      const { klasor } = ayarOku();
      if (!fs.statSync(klasor, { throwIfNoEntry: false })?.isDirectory()) throw new KosumHata("diger", "Klasör henüz yok.");
      await kabuk.yolAc(klasor);
    },
    "pano.yaz": async (metin) => {
      if (typeof metin !== "string" || metin.length > 500000) throw gecersiz();
      await kabuk.panoYaz(metin);
    },
  };

  return {
    // Ekrandan gelen her çağrı buradan geçer; hata fırlatılmaz, {hata} döner.
    async cagir(ad, ...arg) {
      try {
        if (!Object.hasOwn(islemler, ad)) throw gecersiz();
        return (await islemler[ad](...arg)) ?? {};
      } catch (e) {
        if (!(e instanceof KosumHata)) gunluk("ana", ad + ": " + e.stack);
        const h = hata(e.tur || "diger", e instanceof KosumHata ? e.message : undefined);
        return { hata: e.tekrarYok ? { ...h, yenidenDenenir: false } : h };
      }
    },
    async baslat() {
      vekil = await vekilAc({
        oturumBitti,
        sonuc: (sid, kod) => {
          const o = oturumlar.get(sid);
          if (o) o.sonKod = kod;
          if (kod === 200 || kod === 429) sunucuDurumu("acik"); else if (kod === 0 || kod >= 500) sunucuDurumu("kapali");
        },
      });
      motor = motorKur({ vekil, durum: motorDurumu, olay, baglandi: () => yenidenEsle() });
      motor.ac();
      saglik(true);
      const her = (ms, f) => zamanlayicilar.push(setInterval(f, ms));
      her(5000, () => { if (cevrimici() !== sonCevrimici) { sonCevrimici = !sonCevrimici; durumYay(); if (sonCevrimici) saglik(true); } });
      her(60e3, () => { if (sunucu === "kapali") saglik(true); });
      zamanlayicilar.push(setTimeout(() => guncelleDenetle().catch(() => {}), 5000));
      her(6 * 3600e3, () => guncelleDenetle().catch(() => {}));
      for (const z of zamanlayicilar) z.unref?.();
    },
    saglik,
    // Kapanış: bekleyen izinler reddedilir, süren turlar durdurulur, sonra motor kapatılır.
    async kapat() {
      if (kapaniyor) return;
      kapaniyor = true;
      zamanlayicilar.forEach(clearTimeout);
      giris?.birak();
      for (const c of ceviriler.values()) c.abort();
      await Promise.race([Promise.all([...oturumlar.values()].filter((o) => o.mesgul || o.izinler.size).map((o) => durdur(o).catch(() => {}))), new Promise((t) => setTimeout(t, 4000))]);
      await motor?.kapat();
      vekil?.kapat();
    },
    get motorPid() { return motor?.pid; },
  };
}
