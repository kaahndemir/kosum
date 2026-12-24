#!/bin/bash
# Kampüs düzeni: sudo ile bir kez kurulur, iki ayrı öğrenci hesabı aynı anda açar. Biri diğerinin ekranına ulaşamamalı.
# Kullanıcı ekleyip sildiği için yalnız geçici bir makinede çalışır: sudo CI=true bash deneme/ortak-bilgisayar.sh
set -uo pipefail
[ "$(id -u)" = 0 ] && [ "${CI:-}" = true ] || { echo "Yalnız geçici sınav makinesinde, sudo ve CI=true ile çalışır."; exit 1; }
D="$(cd "$(dirname "$0")/.." && pwd)"; NODE="$(command -v node)"; T=$(mktemp -d); chmod 755 "$T"; KOTU=0; ARKA=()
bak(){ if [ "${2:-}" = 1 ]; then echo "GEÇTİ  $1"; else echo "KALDI  $1"; KOTU=$((KOTU+1)); fi; }
ol(){ local u=$1; (cd "/home/$u" && runuser -u "$u" -- env -i HOME="/home/$u" USER="$u" LANG=C.UTF-8 SUNUCU=http://127.0.0.1:9080 PATH=/usr/local/bin:/usr/bin:/bin bash -c "$2"); }
kod(){ ol "$1" "curl -s -m 5 -o /dev/null -w '%{http_code}' $2"; }
son(){ kill "${ARKA[@]}" 2>/dev/null; for u in ogr1 ogr2; do pkill -9 -u $u; userdel -r $u; done >/dev/null 2>&1; rm -rf "$T"; }
trap son EXIT
KAMPUS_PAKET="$D/cikti/yapay-zeka-kulubu.tar.gz" bash < "$D/cikti/kur.sh"; bak "sudo ile kurulum" "$([ -x /opt/bilge/opencode ] && [ -x /usr/local/bin/bilge ] && [ -f /usr/share/applications/bilge-kulup.desktop ] && echo 1)"
for u in ogr1 ogr2; do useradd -m -s /bin/bash $u; done
mkdir -m 700 "$T/sir"; printf u > "$T/sir/ft-uid"; printf gizli > "$T/sir/ft-secret"; printf modelanahtari > "$T/sir/anahtar"; openssl rand -hex 32 > "$T/sir/imza"
"$NODE" "$D/deneme/sahte.mjs" & ARKA+=($!)
ADRES=http://127.0.0.1:9080 KAPI=9080 SIR=$T/sir FT_KOK=http://127.0.0.1:9042 SOHBET=http://127.0.0.1:9000/v1 CEVIRI=http://localhost:9000/v1 "$NODE" "$D/sunucu/giris-kapisi.mjs" > "$T/kapi.log" 2>&1 & ARKA+=($!)
ekran(){ ol "$1" 'setsid bilge > ~/ekran.log 2>&1 < /dev/null &'; for _ in $(seq 80); do grep -q Hazır "/home/$1/ekran.log" 2>/dev/null && break; sleep 0.5; done; cut -d' ' -f2 "/home/$1/.bilge/acik"; }
P1=$(ekran ogr1); P2=$(ekran ogr2); bak "iki öğrenci ayrı kapıda ($P1, $P2)" "$([ -n "$P1" ] && [ -n "$P2" ] && [ "$P1" != "$P2" ] && echo 1)"
E=http://127.0.0.1:$P1
bak "diğer öğrenci ekran sayfasını okuyamaz" "$(ol ogr2 'cat /home/ogr1/kulup-ekrani.html || cat /home/ogr1/.bilge/ekran-sir' >/dev/null 2>&1 || echo 1)"
for p in "$P1" $((P1+1)); do
  for y in / /session /event /config /giris/basla /model/v1/models; do k=$(kod ogr2 "http://127.0.0.1:$p$y"); bak "diğer öğrenci $p$y açamaz ($k)" "$([[ $k = 40[13] ]] && echo 1)"; done
  for y in /session /kapat; do k=$(kod ogr2 "-X POST -H 'content-type: application/json' -d '{}' http://127.0.0.1:$p$y"); bak "diğer öğrenci $p$y çalıştıramaz ($k)" "$([[ $k = 40[13] ]] && echo 1)"; done
done
s1=$(cat /home/ogr1/.bilge/ekran-sir); bak "parola işlem listesinde yok" "$([ -n "$s1" ] && ! ps -eo args | grep -v grep | grep -qF "$s1" && echo 1)"
c=(curl -s -m 60 -b "$T/c" -c "$T/c"); c+=(-H "x-kulup: $("${c[@]}" "$(grep -oE 'http://[^"]+' /home/ogr1/kulup-ekrani.html | head -1)" | grep -oE '[0-9a-f]{64}')")
"${c[@]}" -L -o /dev/null "$E/giris/basla"; bak "42 girişi tamam, jeton 0600" "$([ "$(stat -c %a /home/ogr1/.bilge/jeton 2>/dev/null)" = 600 ] && echo 1)"
bak "diğer öğrenci jetonu okuyamaz" "$(ol ogr2 'cat /home/ogr1/.bilge/jeton' >/dev/null 2>&1 || echo 1)"
O=$("${c[@]}" -X POST -H 'content-type: application/json' -d '{}' "$E/session" | grep -oE '"id":"ses_[^"]+"' | head -1 | cut -d'"' -f4)
bak "sohbet cevap veriyor" "$("${c[@]}" -X POST -H 'content-type: application/json' -d '{"parts":[{"type":"text","text":"gizlicumle"}]}' "$E/session/$O/message" | grep -q 'Merhaba, ' && echo 1)"
bak "giriş kapısının günlüğünde yazışma yok" "$(grep -q gizlicumle "$T/kapi.log" || echo 1)"
ol ogr1 'bilge kapat' >/dev/null; bak "biri kapatınca diğeri açık kalır" "$([ "$(kod ogr2 "http://127.0.0.1:$P2/")" = 403 ] && ! pgrep -u ogr1 >/dev/null && [ ! -e /home/ogr1/kulup-ekrani.html ] && echo 1)"
ol ogr2 'kill $(cut -d" " -f1 ~/.bilge/acik)'; sleep 4; bak "oturum kapanışında iz kalmıyor" "$(pgrep -u ogr2 >/dev/null || [ -e /home/ogr2/kulup-ekrani.html ] || [ -e /home/ogr2/.bilge/ekran-sir ] || echo 1)"
bash "$D/cikti/kur.sh" kaldir; bak "kaldırma temiz" "$([ ! -e /opt/bilge ] && [ ! -e /usr/local/bin/bilge ] && [ ! -e /usr/share/applications/bilge-kulup.desktop ] && echo 1)"
[ $KOTU = 0 ] && echo "HEPSİ GEÇTİ" || { echo "$KOTU KALDI"; exit 1; }
