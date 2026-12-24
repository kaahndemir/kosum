# Kampüs yapay zekâ ekranı

42 İstanbul Yapay Zekâ Kulübü'nün, kampüsteki Linux bilgisayarlarında kullandığı sohbet ve çeviri ekranı. Açık kaynak [OpenCode](https://github.com/anomalyco/opencode) üzerine kuruludur ve TÜBİTAK BİLGEM'in Bilge modelleriyle çalışır. Resmî bir TÜBİTAK ya da 42 hizmeti değildir.

## Nasıl çalışır?

1. Öğrenci menüden ekranı açar. Ekran yalnız kendi bilgisayarında ve kendi hesabıyla çalışır.
2. 42 hesabıyla giriş yapar.
3. Sorular uzaktaki model sunucusuna gider. Sunucu yazışmaları saklamaz, sohbet geçmişi öğrencinin kendi klasöründe kalır.

## Klasörler

- `paket/`: bilgisayara kurulan dosyalar. OpenCode kurulum sırasında indirilir ve özeti denetlenir.
- `sunucu/giris-kapisi.mjs`: model sunucusunun önünde duran 42 girişi. Anahtarlar bu repoda yoktur.
- `deneme/`: sınavlar. Sahte bir 42 ve sahte bir modelle çalışır.
- `paketle.sh`: dağıtılacak zip'i üretir.

## Sınama ve yayın

Her değişiklikte GitHub zip'i üretir, temiz Ubuntu makinelerine kurar ve iki ayrı kullanıcıyla dener. `v1.0.0` gibi bir etiket gönderilince, sınavlar geçerse zip yayımlanır.

Yerelde yalnız giriş ve parola sınavı: `node deneme/sinav.mjs`
