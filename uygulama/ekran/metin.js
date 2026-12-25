// Ekrandaki sabit metinler.
export const MAC = /Mac/.test(navigator.platform);
export const kisayol = (t) => (MAC ? "⌘ " : "Ctrl ") + t;
// Mac klavyelerinde Del tuşu yok.
export const SIL_TUSU = MAC ? "⌘ ⌫" : "Del";
// Ana sürecin kabul ettiği en uzun mesaj.
export const METIN_SINIRI = 24000;

export const GIRIS_METNI = "Koşum, 42 İstanbul Yapay Zekâ Kulübü'nün yerli ve milli yapay zekâmız Bilge ile sohbet ve çeviri yapman için hazırladığı bir öğrenci projesidir. Resmî bir TÜBİTAK hizmeti değildir; yapay zekâ yanılabilir, önemli bilgiyi kontrol et.";
export const HAKKINDA = "Sohbette bağımsız bir geliştiricinin Bilge-9B üzerine eğittiği, kulübün de öğrenci işleri için eğitmeyi sürdürdüğü model, çeviride TÜBİTAK BİLGEM'in Gemma tabanlı Bilge çeviri modeli çalışır. Karşındaki bir insan değil, yapay zekâdır. Cevaplar yanlış, eksik, eski ya da taraflı olabilir; siyasi ve tarihî konularda kesin bilgi sayma, uzman görüşü yerine kullanma.";
export const MODEL = "Bilge-9B tabanlı";
export const NOT = "Bilge yanlış cevap verebilir. Kişisel bilgi yazma.";
export const EV_UYARISI = "Ev klasörün seçili. Bilge bütün dosyalarına erişebilir.";

// Bilge'yle beşer onar kez denenip seçildi. Değiştirirken yenisini de öyle dene: bilmediği işte uyduruyor.
export const ORNEKLER = [
  ["sohbet", "42 İstanbul nasıl bir okul?"],
  ["sohbet", "Bilge nedir, kim geliştirdi?"],
  ["sohbet", "git add ile git commit arasındaki fark nedir?"],
  ["komut", "merhaba.c dosyasına ekrana Merhaba 42 yazan bir program yaz, derle ve çalıştır."],
];

export const GIRIS_HATASI = {
  kampus: "Bu uygulama 42 İstanbul ve 42 Kocaeli öğrencileri için. Hesabının ana kampüsü ikisinden biri görünmüyor.",
  sure: "Giriş süresi doldu. Yeniden dene.",
  sunucu: "Kulübün sunucusuna ulaşılamadı. Biraz sonra yeniden dene.",
  42: "42 şu an cevap vermedi. Biraz sonra yeniden dene.",
};

// [başlık, açıklama]; açıklama yoksa ana süreçten gelen mesaj gösterilir.
export const HATA = {
  sunucu: ["Kulübün model sunucusu kapalı", "Sunucu açılınca Yeniden dene düğmesine bas."],
  yogun: ["Aynı anda çok istek var", "Önceki cevabın bitmesini bekle, sonra yeniden dene."],
  oturum: ["Oturumun süresi doldu", "Sohbetlerin bilgisayarında duruyor. Devam etmek için yeniden giriş yap."],
  internet: ["İnternet bağlantısı yok", "Bağlantı gelince Koşum kendisi fark eder. Eski sohbetlerini okuyabilirsin."],
  sinir: ["Bilge çok fazla adım attı", "Cevap durduruldu. İstersen işi daha küçük parçalara bölüp yeniden sor."],
  uzun: ["Bu sohbet çok uzadı", "Devam etmek için yeni bir sohbet aç."],
  motor: ["Koşum'un motoru cevap vermedi", null],
  diger: ["Bir şeyler ters gitti", null],
};
export const hataMetni = (x) => {
  const [baslik, sabit] = HATA[x?.tur] || HATA.diger;
  return [baslik, sabit || x?.mesaj || "Koşum'u kapatıp açmayı dene."];
};
