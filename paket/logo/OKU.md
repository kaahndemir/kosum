# Koşum logosu

`logo.cpp`, Meraklı'yı, basamaklı "Koşum" yazısını ve kulüp adını çizer. Hazır dosyalar: `kosum-siyah.svg` (açık zemin), `kosum-beyaz.svg` (koyu zemin).

```bash
c++ -std=c++17 -O2 logo.cpp $(pkg-config --cflags --libs cairo) -o /tmp/logo
/tmp/logo svg a yatay '#000000' kosum-siyah.svg
/tmp/logo pafta /tmp/pafta.png
```

Kulüp adı Inter ile yazılır, yazı tipi kurulu olmalı. Uygulamadaki yazı `uygulama/ekran/ikon.js` içindeki yoldur (`/tmp/logo yol a`); bir hücre tam piksele denk gelmeli, 84 ve 168 piksel genişlik bunu sağlar. Meraklı ve kulüp adı kodun lisansına dahil değildir.
