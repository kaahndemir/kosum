#!/bin/bash
# Yayımlanacak dosyaları cikti/ klasörüne üretir. Kullanım: bash paketle.sh v0.3.0
set -euo pipefail
cd "$(dirname "$0")"; SURUM="${1:-v0.0.0-deneme}"; [[ "$SURUM" =~ ^v[0-9]+\.[0-9]+\.[0-9]+(-[a-z0-9.]+)?$ ]] || { echo "Sürüm v1.2.3 biçiminde olmalı"; exit 1; }
# Mac'te dosya öznitelikleri pakete "._" dosyaları olarak girmesin.
export COPYFILE_DISABLE=1
AD=kosum; P=cikti/$AD; rm -rf cikti; mkdir -p $P
for f in kur.sh kur.ps1 kosum kosum.cmd OKU.txt simge.svg simge.png simge.ico simge.icns; do cp "paket/$f" $P/; done
cp -R uygulama $P/uygulama
for f in LICENSE UCUNCU-TARAF.md; do if [ -f "$f" ]; then cp "$f" $P/; fi; done
find $P \( -name .DS_Store -o -name node_modules \) -prune -exec rm -rf {} +
# Depoda satır sonları LF; Windows'un komut dosyası CRLF ister.
awk '{ sub(/\r$/, ""); printf "%s\r\n", $0 }' paket/kosum.cmd > $P/kosum.cmd
# Sürüm hem uygulamanın package.json dosyasına hem de kurulu kopyadaki surum dosyasına yazılır.
echo "$SURUM" > $P/surum
node -e 'const fs=require("fs"),a=process.argv[1],j=JSON.parse(fs.readFileSync(a));j.version=process.argv[2];fs.writeFileSync(a,JSON.stringify(j,null,2)+"\n")' $P/uygulama/package.json "${SURUM#v}"
chmod -R u+rwX,go+rX,go-w $P; chmod 755 $P/kosum $P/kur.sh
cd cikti
tar --no-xattrs -czf $AD.tar.gz $AD; OZET=$(openssl dgst -sha256 $AD.tar.gz | awk '{print $NF}'); zip -q -X -r $AD.zip $AD; rm -r $AD
# Tek satırlık kurulum betikleri yalnız bu paketin özetini kabul eder.
for f in kur.sh kur.ps1; do sed -e "s/@SURUM@/$SURUM/" -e "s/@OZET@/$OZET/" ../paket/$f > $f; if grep -q '@SURUM@\|@OZET@' $f; then echo "$f içinde doldurulmamış yer kaldı"; exit 1; fi; done
for f in kur.sh kur.ps1 $AD.tar.gz $AD.zip; do printf '%s  %s\n' "$(openssl dgst -sha256 "$f" | awk '{print $NF}')" "$f"; done > SHA256SUMS
ls -l
