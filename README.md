<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset=".github/gorsel/afis.png">
    <img src=".github/gorsel/afis.gif" width="1280" alt="Koşum. Türk yapay zekâ modellerini çalıştıran açık kaynak araç. 42 İstanbul Yapay Zekâ Kulübü.">
  </picture>
</p>

**Koşum**, Türk yapay zekâ modelleriyle sohbet etmeni ve çeviri yapmanı sağlayan bir masaüstü uygulaması (İngilizcesi *harness*). İlk olarak TÜBİTAK BİLGEM'in Bilge modelleriyle çalışıyor. 42 İstanbul öğrencilerine ücretsiz, 42 hesabınla girersin.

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

## Neler yapar?

| Sohbet | Çeviri |
| --- | --- |
| ![C dilinde pointer sorusuna verilen Türkçe cevap](.github/gorsel/sohbet.png) | ![Türkçe metnin İngilizce çevirisi](.github/gorsel/ceviri.png) |
| Türkçe soru sor, örnekle anlatsın. İstersen dosya yazar, komut çalıştırır. | Türkçe ve İngilizce arasında çevirir. |

Terminalden de kullanabilirsin:

```bash
kosum sor "C dilinde pointer nedir?"
kosum cevir "Kulübümüz her pazar buluşuyor."
```

Cevaplar yanlış olabilir. Bilge-9B küçük bir model, uzun kod işlerinde zorlanır.

## Bilmen gerekenler

- Yalnız ana kampüsü 42 İstanbul olan hesaplar girebilir. 42 profilinden yalnız kullanıcı adın, kampüsün ve profil fotoğrafın kullanılır.
- Soruların cevaplanmak için kulübün model sunucusuna gider, orada saklanmaz. Sohbet geçmişin kendi bilgisayarında, `.kosum` klasöründe kalır.
- Koşum yalnız kendi bilgisayarından açılır. Aynı bilgisayarda başka bir hesapla oturum açan biri ona ulaşamaz.
- Komut çalıştırmadan önce sana sorar. Seçtiğin klasörün içine dosya yazarken sormaz, dışına çıkmak isterse sorar ya da durur.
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
- **"Ana kampüsün 42 İstanbul görünmüyor" yazıyor:** Intra profilindeki kampüsü kontrol et.
- **Başka bir şey:** [Sorun bildir](https://github.com/kaahndemir/kosum/issues/new/choose).

</details>

<details>
<summary><b>Nasıl çalışıyor, nasıl katkı verilir?</b></summary>

Açık kaynak [OpenCode](https://github.com/anomalyco/opencode) üzerine kurulu. Pencere Electron ile açılıyor. Arayüzü, 42 girişini, çeviriyi ve kurulumu biz yazdık.

| Klasör | İçinde ne var? |
| --- | --- |
| `uygulama/` | Uygulamanın kendisi: pencere, arayüz ve terminal komutu. |
| `paket/` | Kurulum betikleri. Electron ve OpenCode kurulurken resmî yerinden indirilir, özetleri denetlenir. |
| `sunucu/` | Model sunucusunun önündeki 42 girişi ve modelin yazdığı düz blokları araç çağrısına çeviren kısım. Anahtarlar bu repoda yoktur. |
| `deneme/` | Sınavlar. Sahte bir 42 ve sahte bir modelle çalışır. |

Her değişiklik Windows, Mac ve Linux makinelerinde baştan kurulur, penceresi açılıp denenir ve kaldırılır. `v1.2.3` biçiminde bir etiket gönderilince, hepsi geçerse yeni sürüm yayımlanır.

Hızlı sınav: `node deneme/sunucu.mjs`

</details>

## Lisans

Kod [MIT](LICENSE) lisanslı. Meraklı maskotu ve kulüp adı bu lisansa dahil değil. [Bilge ile geliştirilmiştir](https://bilge.gov.tr/license). Modeller [Bilge lisansıyla](https://bilge.gov.tr/license) kullanılıyor: çeviride [Bilge-gemma3-27B-translate](https://huggingface.co/BILGEM-AI/Bilge-gemma3-27b-translate), sohbette bağımsız bir geliştiricinin Bilge-9B üzerine eğittiği [Bilge-9B-Talimat](https://huggingface.co/DenizDius/Bilge-9B-Talimat) ve onun üzerine kulübün öğrenci işleri için eğittiği sürüm. Kullanılan öteki parçalar [UCUNCU-TARAF.md](UCUNCU-TARAF.md) içinde.

Bu bir öğrenci kulübü projesidir. TÜBİTAK'ın ya da 42'nin resmî hizmeti değildir.
