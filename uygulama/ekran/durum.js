// Ekranın ortak durumu, köprü çağrıları ve çizim sırası.
export const S = {
  durum: null,          // köprüden gelen Durum
  gorunum: "sohbet",    // 'sohbet' | 'ceviri' | 'ayarlar'
  oncekiGorunum: "sohbet",
  sohbetler: [],
  aktif: null,          // açık sohbet kimliği, null = yeni sohbet
  yukleniyor: false,
  mesajlar: [],
  izinler: [],
  hata: null,           // açık sohbetin hatası
  taslaklar: new Map(), // sohbet -> gönderilmemiş metin
  gonderiliyor: false,
  kenarKapali: false,
  bildirim: null,       // köprü çağrısı başarısız olursa üstte gösterilir
  girisBekliyor: null,  // {yontem, baglanti}
  girisHatasi: null,
  adim: null,           // başlangıç adımı: 'karsilama' | 'giris' | 'hazir' | null
  guncellemeSonra: null,
};

// Köprü hata fırlatmaz; yine de beklenmedik bir kopma ekranı kilitlemesin.
export async function cagir(yol, ...girdi) {
  try {
    const parcalar = yol.split(".");
    const ad = parcalar.pop();
    const nesne = parcalar.reduce((n, p) => n[p], window.kosum);
    return (await nesne[ad](...girdi)) ?? {};
  } catch {
    return { hata: { tur: "diger", mesaj: "Koşum bu isteği yerine getiremedi." } };
  }
}

// Sonuç hata ise üstte bildirir ve true döner.
export function basarisiz(sonuc) {
  if (!sonuc?.hata) return false;
  S.bildirim = sonuc.hata;
  ciz("serit");
  return true;
}

const cizenler = new Map();
const bekleyen = new Set();
export const cizen = (ad, fn) => cizenler.set(ad, fn);
export function ciz(...adlar) {
  const bos = !bekleyen.size;
  for (const a of adlar.length ? adlar : cizenler.keys()) bekleyen.add(a);
  if (bos) requestAnimationFrame(hemenCiz);
}
export function hemenCiz() {
  // Sıra, çizenlerin kaydedildiği sıradır: önce iskelet, sonra parçalar.
  const is = [...cizenler].filter(([a]) => bekleyen.has(a));
  bekleyen.clear();
  for (const [, fn] of is) fn();
}

export const sohbetBul = (id) => S.sohbetler.find((s) => s.id === id);
export const calisiyorMu = () => {
  const s = sohbetBul(S.aktif);
  return (s && s.durum !== "bos") || S.mesajlar.some((m) => m.durum === "akiyor");
};
