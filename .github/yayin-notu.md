Bilge yazdığı dosyayı artık denetleyip hatasını görüyor.

- Bilge bir C, Python ya da kabuk dosyası yazınca Koşum söz dizimini hemen denetliyor. Hata varsa Bilge'ye gösteriyor, o da düzeltip yeniden yazıyor. Program çalıştırılmıyor, yalnız denetleniyor.
- Aynı adımı üst üste yineleyen Bilge'ye bu söyleniyor. Takılıp aynı komutu tekrarlaması azalıyor.
- Kulübün sunucusundaki Bilge de yenilendi: dosya okuma, derleme ve terminal işlerinde belirgin biçimde daha iyi. Bunun için güncellemen gerekmiyor, eski sürümlerde de çalışıyor.

Bilge bazen yapmadığı işe "düzelttim" diyebiliyor. Sonucu kendin derleyip çalıştır.

Kurmak için [README'deki](https://github.com/kaahndemir/kosum#kurulum) tek satırı çalıştır. Zaten kuruluysa uygulamanın üstünde çıkan "Yeniden başlat" düğmesi yeter, sohbetlerin ve girişin kalır.

v0.2 kullanıyorsan güncelle: o sürümlerde Bilge bazı komutları sana sormadan çalıştırabiliyordu.

Yaklaşık 550 MB yer kaplar, kurarken yaklaşık 180 MB indirir. Kampüste ev klasöründe yer yetmezse programı `/goinfre` altına kurabilirsin: komutun sonundaki `bash` yerine `KOSUM_KLASOR=/goinfre/$USER bash` yaz.

Dosya özetleri `SHA256SUMS` içinde.
