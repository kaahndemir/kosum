<p align="center">
  <img src=".github/gorsel/kosum-afis.png" width="1280" alt="Koşum, 42 İstanbul Yapay Zekâ Kulübü. Bilge konuşmayı biliyordu, Koşum ona bilgisayarda iş yapmayı öğretti.">
</p>

<p align="center"><b>TÜBİTAK BİLGEM'in yapay zekâ modeli Bilge'ye bilgisayarında iş yaptıran açık kaynak masaüstü uygulaması.</b></p>

<p align="center">
  <a href="https://github.com/kaahndemir/kosum/releases/latest"><img alt="Son sürüm" src="https://img.shields.io/github/v/release/kaahndemir/kosum?style=flat-square&label=s%C3%BCr%C3%BCm&color=1f1f1f"></a>
  <a href="https://github.com/kaahndemir/kosum/actions/workflows/paket.yml"><img alt="Sınavların durumu" src="https://img.shields.io/github/actions/workflow/status/kaahndemir/kosum/paket.yml?branch=main&style=flat-square&label=s%C4%B1navlar"></a>
  <a href="LICENSE"><img alt="Lisans: MIT" src="https://img.shields.io/github/license/kaahndemir/kosum?style=flat-square&label=lisans&color=1f1f1f"></a>
</p>

<p align="center">
  <a href="#kurulum">Kurulum</a> ·
  <a href="#kullanım">Kullanım</a> ·
  <a href="#nasıl-çalışıyor">Nasıl çalışıyor</a> ·
  <a href="#ölçüm">Ölçüm</a> ·
  <a href="#gizlilik-ve-güvenlik">Gizlilik</a> ·
  <a href="#katkı">Katkı</a>
</p>

![Koşum'da Bilge bir C dosyasındaki sonsuz döngüyü düzeltiyor, programı derleyip çalıştırıyor](.github/gorsel/is-basinda.gif)

## Neden Koşum?

Bilge konuşmayı bilen bir model. Kodundaki hatayı sorduğunda nasıl düzelteceğini anlatır, ama dosyanı göremez, değiştiremez ve programını çalıştıramaz. Kopyalamak, kaydetmek, derlemek ve denemek sana kalır.

Koşum, Bilge'ye bilgisayarında iş yapabileceği araçları verir. İngilizcede bu tür uygulamalara *harness* deniyor. "Derle ve çalıştır" dediğinde aradaki fark şu:

| Bilge tek başına | Bilge, Koşum'da |
| --- | --- |
| ![Bilge kodu kaydetmeni, klasöre gitmeni ve komutu çalıştırmanı söylüyor](.github/gorsel/bilge-tek-basina.png) | ![Bilge programı kendisi derleyip çalıştırıyor, çıktıda 5 4 3 2 1 görünüyor](.github/gorsel/bilge-kosumda.png) |
| Ne yapman gerektiğini anlatır. | İşi yapar, sonucunu gösterir. |

## Özellikler

- **Dosyalarınla çalışır:** Seçtiğin klasördeki dosyaları okur, yenisini yazar, var olanı düzeltir.
- **Komut çalıştırır:** Derler, programı açar, git ve arşiv işlerini yapar. Her komuttan önce sana sorar.
- **Yazdığını denetler:** C, Python ve kabuk dosyalarının söz dizimine hemen bakılır. Hata varsa Bilge görür ve düzeltmeyi dener.
- **Subject özetler:** İngilizce proje metnini okuyup Türkçe anlatır.
- **Çevirir:** Türkçe ve İngilizce arasında 27 milyar parametreli Bilge çeviri modelini kullanır.
- **Ekran kartı istemez:** Modeller kulübün sunucusunda çalışır. Linux, Mac ve Windows'ta yönetici izni olmadan kurulur.

## Kurulum

**Windows** (PowerShell)

```powershell
irm https://github.com/kaahndemir/kosum/releases/latest/download/kur.ps1 | iex
```

**Mac ve Linux** (Terminal)

```bash
curl -fsSL https://github.com/kaahndemir/kosum/releases/latest/download/kur.sh | bash
```

Ubuntu'da `curl` yoksa aynı satırı `wget -qO-` ile çalıştır:

```bash
wget -qO- https://github.com/kaahndemir/kosum/releases/latest/download/kur.sh | bash
```

Kurulum bitince Koşum kendi penceresinde açılır. Sonraki açılışlarda menüden **Koşum**'u seç. Yönetici izni gerekmez, başına `sudo` ekleme. Yaklaşık 180 MB indirir, 550 MB yer kaplar.

Ev klasöründe yer yetmezse programı başka diske kurabilirsin:

```bash
curl -fsSL https://github.com/kaahndemir/kosum/releases/latest/download/kur.sh | KOSUM_KLASOR=/goinfre/$USER bash
```

Mac'te uygulamanın kendisi (yaklaşık 250 MB) yine ev klasöründe durur.

## Kullanım

Koşum'u aç, 42 hesabınla gir, sağ üstten çalışma klasörünü seç ve ne istediğini yaz. Kısa ve tek işlik cümleler en iyi sonucu verir:

```text
geri_sayim.c sonsuz döngüye giriyor, 5'ten 1'e kadar saymalı. Düzelt.
derle ve çalıştır
subject.txt'yi Türkçe özetle
```

| Sohbet | Çeviri |
| --- | --- |
| ![Bilge subject.txt dosyasını okuyup Türkçe özetliyor](.github/gorsel/sohbet.png) | ![Türkçe metnin İngilizce çevirisi](.github/gorsel/ceviri.png) |

Terminalden de kullanabilirsin:

```bash
kosum sor "C dilinde pointer nedir?"
kosum cevir "Kulübümüz her pazar buluşuyor."
```

## Nasıl çalışıyor?

```mermaid
%%{init: {"theme": "neutral"}}%%
flowchart LR
  A[Sen] -->|cümle| B[Koşum]
  B -->|cümle ve klasör bilgisi| C[Bilge]
  C -->|okuma, yazma, komut isteği| B
  B -->|izin verirsen| D[Dosyalar ve terminal]
  D -->|sonuç ya da hata| B
```

Koşum, açık kaynak [OpenCode](https://github.com/anomalyco/opencode) motorunun üzerine kurulu. Bilge'nin bu motorla iş yapabilmesi için şunları ekledik:

1. **Bilge'nin yazabildiği bir iş dili.** Küçük modeller araç çağırmak için gereken biçimi sık sık bozuyor. Bilge dosyayı ve komutu düz metin olarak yazıyor, [`sunucu/blok.mjs`](sunucu/blok.mjs) bunu gerçek işleme çeviriyor.
2. **Eğitim.** Bilge'nin açık sohbet sürümünü bu dille, öğrenci işlerinden 1.692 örnekle eğittik. Örnekleri açık bir model olan Gemma 4 ile hazırladık.
3. **Ortam bilgisi.** Bilge hangi klasörde ve hangi işletim sisteminde olduğunu, klasördeki dosyaları baştan biliyor.
4. **Denetim.** Yazılan dosyadaki hata Bilge'ye geri gösteriliyor. Aynı adımı yinelerse uyarılıyor.
5. **Uygulamanın kendisi.** Pencere, 42 girişi, izin soruları, çeviri, kurulum ve güncelleme.

## Ölçüm

Bilge'ye 73 öğrenci işi verdik, her birini üç kez denettik ve sonucu programla kontrol ettik: dosya gerçekten düzeldi mi, program doğru çıktıyı verdi mi? Bu işlerin soruları eğitim örneklerinde yer almıyor.

| İş | Önce (v0.3.1) | Şimdi (v0.3.3) |
| --- | ---: | ---: |
| Terminal işleri | 2 / 21 | **17 / 21** |
| Dosya okuyup cevaplama | 15 / 18 | **17 / 18** |
| Derleme | 13 / 18 | **16 / 18** |
| Birkaç adımlı işler | 4 / 15 | **12 / 15** |
| Hata düzeltme | 0 / 24 | **12 / 24** |
| Sohbette kod yazma | 0 / 12 | **9 / 12** |
| Soru cevaplama | 41 / 63 | **54 / 63** |
| Sıfırdan dosya yazma | 4 / 48 | **15 / 48** |
| **Toplam** | **79 / 219** | **152 / 219** |

"Önce" sütununda Bilge-9B-Talimat, "Şimdi" sütununda onun üzerine eğittiğimiz sürüm çalışıyor. Ölçüm 25 Aralık 2026'da yapıldı.

**Sınırları:** Bilge-9B küçük bir model. `ft_split` ve `get_next_line` gibi zor C işlerini sıfırdan yazamıyor, bazen bitmemiş bir işe "düzelttim" diyebiliyor. Sonucu kendin derleyip dene.

## Gizlilik ve güvenlik

- Yalnız ana kampüsü 42 İstanbul ya da 42 Kocaeli olan hesaplar girebilir. 42 profilinden yalnız kullanıcı adın, kampüsün ve profil fotoğrafın kullanılır.
- Soruların cevaplanmak için kulübün model sunucusuna gider, orada saklanmaz. Sohbet geçmişin kendi bilgisayarında, `.kosum` klasöründe kalır.
- Komut çalıştırmadan önce sana sorar. Seçtiğin klasörün içine dosya yazarken sormaz, dışına çıkmak isterse sorar ya da durur.
- Koşum yalnız kendi bilgisayarından açılır. Aynı bilgisayarda başka bir hesapla oturum açan biri ona ulaşamaz.
- Model sunucusu kulübün imkânlarıyla açık. Kapalı olduğu saatlerde cevap gelmez.

## Güncelleme ve kaldırma

Yeni sürüm çıkınca Koşum haber verir, düğmeye basınca güncellenir. Yönetici izni istemez. Kurulum satırını yeniden çalıştırmak da günceller.

Kaldırmak için terminalde `kosum kaldir` yaz ya da aşağıdaki satırı çalıştır. Sohbetlerin silinmez.

```powershell
# Windows
$env:KOSUM='kaldir'; irm https://github.com/kaahndemir/kosum/releases/latest/download/kur.ps1 | iex
```

```bash
# Mac ve Linux
curl -fsSL https://github.com/kaahndemir/kosum/releases/latest/download/kur.sh | bash -s kaldir
```

<details>
<summary><b>Yönetici olarak bütün kullanıcılara kurmak (Linux)</b></summary>

Bu bölüm bilgisayarı yöneten kişi içindir. Öğrenci hesabıyla kuruyorsan yukarıdaki satır yeter.

Bir kez `sudo` ile kurulur, bilgisayarı kullanan herkesin menüsüne gelir. Her öğrenci kendi hesabıyla açar, kimse diğerinin ekranını göremez. Yeni sürüm çıkınca öğrenci kendi hesabında güncelleyebilir, yöneticiyi beklemesi gerekmez.

```bash
curl -fsSL https://github.com/kaahndemir/kosum/releases/latest/download/kur.sh | sudo bash
```

Kaldırmak için aynı satırın sonunu `| sudo bash -s kaldir` yap.

Kurarken `github.com` ve `registry.npmjs.org`, kullanırken `yz.derlem.org` ve `intra.42.fr` açık olmalı. Program `/opt/kosum` klasörüne gider. Arka planda sürekli çalışan bir hizmet kurmaz.

</details>

<details>
<summary><b>Bir şey çalışmazsa</b></summary>

- **Pencere açılmadı:** Terminalde `kosum` yaz, nedenini orada söyler.
- **Eski sürümde "login keyring" yazan bir pencere çıkıyordu:** Onu tarayıcı soruyordu. Yeni sürüm kendi penceresinde açılıyor, kurulum satırını yeniden çalıştır.
- **Mac'te açılmıyor:** Koşum'u yukarıdaki satırla kur. Tarayıcıdan indirilen dosyayı Mac engeller.
- **Koşum açık, cevap yok:** [Sunucunun durumuna](https://yz.derlem.org/saglik) bak. Sayfa açılmıyorsa sunucu kapalıdır.
- **Girişte ana kampüsünle ilgili bir uyarı çıkıyor:** Koşum 42 İstanbul ve 42 Kocaeli öğrencilerine açık. Intra profilindeki ana kampüsü kontrol et.
- **Başka bir şey:** [Sorun bildir](https://github.com/kaahndemir/kosum/issues/new/choose).

</details>

## Katkı

Hata bildirmek ve öneride bulunmak için [sorun aç](https://github.com/kaahndemir/kosum/issues/new/choose). Kodla katkı vermek istersen depoyu çatalla, değişikliğini yap ve bir çekme isteği gönder.

| Klasör | İçinde ne var? |
| --- | --- |
| `uygulama/` | Uygulamanın kendisi: pencere, arayüz ve terminal komutu. |
| `paket/` | Kurulum betikleri. Electron ve OpenCode kurulurken resmî yerinden indirilir, özetleri denetlenir. |
| `sunucu/` | Model sunucusunun önündeki 42 girişi ve modelin yazdığı düz blokları araç çağrısına çeviren kısım. Anahtarlar bu repoda yoktur. |
| `deneme/` | Sınavlar. Sahte bir 42 ve sahte bir modelle çalışır. |

Her değişiklik Windows, Mac ve Linux makinelerinde baştan kurulur, penceresi açılıp denenir ve kaldırılır. Göndermeden önce hızlı sınavı koş: `node deneme/sunucu.mjs`

## Lisans ve teşekkür

Kod [MIT](LICENSE) lisanslı. Meraklı maskotu ve kulüp adı bu lisansa dahil değil. [Bilge ile geliştirilmiştir](https://bilge.gov.tr/license). Modeller [Bilge lisansıyla](https://bilge.gov.tr/license) kullanılıyor: çeviride [Bilge-gemma3-27B-translate](https://huggingface.co/BILGEM-AI/Bilge-gemma3-27b-translate), sohbette bağımsız bir geliştiricinin Bilge-9B üzerine eğittiği [Bilge-9B-Talimat](https://huggingface.co/DenizDius/Bilge-9B-Talimat) ve onun üzerine kulübün öğrenci işleri için eğittiği sürüm. Kullanılan öteki parçalar [UCUNCU-TARAF.md](UCUNCU-TARAF.md) içinde.

Bu bir öğrenci kulübü projesidir. TÜBİTAK'ın ya da 42'nin resmî hizmeti değildir.
