#!/bin/bash
# Yayımlanacak dosyaları cikti/ klasörüne üretir. Kullanım: bash paketle.sh v0.1.0
set -euo pipefail
cd "$(dirname "$0")"; SURUM="${1:-v0.0.0-deneme}"; [[ "$SURUM" =~ ^v[0-9]+\.[0-9]+\.[0-9]+(-[a-z0-9.]+)?$ ]] || { echo "Sürüm v1.2.3 biçiminde olmalı"; exit 1; }
AD=yapay-zeka-kulubu; rm -rf cikti; mkdir -p cikti/$AD; cp paket/* cikti/$AD/; rm cikti/$AD/kur.ps1; cd cikti
tar -czf $AD.tar.gz $AD; OZET=$(openssl dgst -sha256 $AD.tar.gz | awk '{print $NF}'); zip -q -X -r $AD.zip $AD; rm -r $AD
# Tek satırlık kurulum betikleri yalnız bu paketin özetini kabul eder.
for f in kur.sh kur.ps1; do sed -e "s/@SURUM@/$SURUM/" -e "s/@OZET@/$OZET/" ../paket/$f > $f; ! grep -q '@SURUM@\|@OZET@' $f; done
for f in kur.sh kur.ps1 $AD.tar.gz $AD.zip; do printf '%s  %s\n' "$(openssl dgst -sha256 "$f" | awk '{print $NF}')" "$f"; done > SHA256SUMS
ls -l
