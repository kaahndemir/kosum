#!/bin/bash
# Kampüs düzeni: sudo ile bir kez kurulur, iki ayrı öğrenci hesabı aynı anda açar. Biri diğerine ulaşamamalı.
# Kullanıcı ekleyip sildiği için yalnız geçici bir makinede çalışır: sudo CI=true bash deneme/ortak-bilgisayar.sh
set -uo pipefail
if [ "$(id -u)" != 0 ] || [ "${CI:-}" != true ]; then echo "Yalnız geçici sınav makinesinde, sudo ve CI=true ile çalışır."; exit 1; fi
D="$(cd "$(dirname "$0")/.." && pwd)"; NODE="$(command -v node)"; T=$(mktemp -d); chmod 755 "$T"; KOTU=0; ARKA=()
bak(){ if [ "${2:-}" = 1 ]; then echo "GEÇTİ  $1"; else echo "KALDI  $1"; KOTU=$((KOTU+1)); fi; }
# Komutu öğrencinin temiz ortamında çalıştırır.
ol(){ local u=$1; (cd "/home/$u" && runuser -u "$u" -- env -i HOME="/home/$u" USER="$u" LANG=C.UTF-8 SUNUCU=http://127.0.0.1:9080 KOSUM_GUNCELLEME=yok PATH=/usr/local/bin:/usr/bin:/bin timeout -k 10 300 bash -c "$2"); }
son(){ kill "${ARKA[@]}" 2>/dev/null; for u in ogr1 ogr2; do pkill -9 -u $u; sleep 0.5; userdel -r $u; done >/dev/null 2>&1; rm -rf "$T"; }
trap son EXIT
cp "$D/cikti/kosum.tar.gz" "$D/cikti/kur.sh" "$T/"; chmod 644 "$T"/*
KOSUM_PAKET="$T/kosum.tar.gz" bash < "$T/kur.sh"
bak "sudo ile kurulum" "$([ -x /opt/kosum/electron/electron ] && [ -x /opt/kosum/opencode ] && [ -x /usr/local/bin/kosum ] && [ -f /usr/share/applications/org.derlem.kosum.desktop ] && echo 1)"
bak "koruma yardımcısı root'a ait ve 4755" "$([ "$(stat -c '%U %a' /opt/kosum/electron/chrome-sandbox)" = "root 4755" ] && echo 1)"
bak "program klasörüne yalnız root yazabilir" "$([ -z "$(find /opt/kosum -perm /022 ! -type l)" ] && echo 1)"

for u in ogr1 ogr2; do useradd -m -s /bin/bash $u; chmod 750 /home/$u; done
mkdir -m 700 "$T/sir"; printf u > "$T/sir/ft-uid"; printf gizli > "$T/sir/ft-secret"; printf modelanahtari > "$T/sir/anahtar"; openssl rand -hex 32 > "$T/sir/imza"
"$NODE" "$D/deneme/sahte.mjs" & ARKA+=($!)
ADRES=http://127.0.0.1:9080 KAPI=9080 SIR=$T/sir FT_KOK=http://127.0.0.1:9042 SOHBET=http://127.0.0.1:9000/v1 CEVIRI=http://localhost:9000/v1 "$NODE" "$D/sunucu/giris-kapisi.mjs" > "$T/kapi.log" 2>&1 & ARKA+=($!)
# Sahte 42 ile her öğrenciye bir jeton
cat > "$T/jeton.mjs" <<'JS'
import crypto from "node:crypto";
const A = "http://127.0.0.1:9080", h = (u, o = {}) => fetch(u, { redirect: "manual", ...o });
const dogrula = crypto.randomBytes(32).toString("base64url"), ozet = crypto.createHash("sha256").update(dogrula).digest("base64url");
const a = await h(`${A}/giris?kapi=5555&ozet=${ozet}&durum=${"d".repeat(20)}`), cerez = a.headers.get("set-cookie").split(";")[0];
const b = await h(a.headers.get("location")), c = await h(b.headers.get("location"), { headers: { cookie: cerez } });
const kod = new URL(c.headers.get("location")).searchParams.get("kod");
console.log(await (await h(A + "/jeton", { method: "POST", body: JSON.stringify({ kod, dogrula }) })).text());
JS
for _ in $(seq 40); do curl -s -m 2 -o /dev/null http://127.0.0.1:9080/saglik && break; sleep 0.25; done
for u in ogr1 ogr2; do
  "$NODE" "$T/jeton.mjs" > "$T/jeton"; install -d -o $u -g $u -m 700 /home/$u/.kosum; install -o $u -g $u -m 600 "$T/jeton" /home/$u/.kosum/jeton
done

# Motorun dinlediği kapı
kapi(){ local p; for p in $(pgrep -u "$1" -f 'opencode serve'); do ss -ltnpH | grep "pid=$p," | awk '{print $4}' | sed 's/.*://'; done | head -1; }
ac(){
  ol "$1" 'KOSUM_DENEME=$HOME/hazir.json setsid xvfb-run -a kosum > ~/ekran.log 2>&1 < /dev/null &'
  for _ in $(seq 120); do [ -s "/home/$1/hazir.json" ] && [ -n "$(kapi "$1")" ] && break; sleep 0.5; done
  grep -q '"hazir":true' "/home/$1/hazir.json" 2>/dev/null || cat "/home/$1/ekran.log" "/home/$1/.kosum/kayit/ana.log" 2>/dev/null
}
ac ogr1; ac ogr2
for u in ogr1 ogr2; do
  bak "$u penceresi açıldı" "$(grep -q '"hazir":true' /home/$u/hazir.json 2>/dev/null && echo 1)"
  bak "$u korumalı açıldı (sandbox)" "$(grep -q '"korumasiz":false' /home/$u/hazir.json 2>/dev/null && echo 1)"
done
P1=$(kapi ogr1); P2=$(kapi ogr2); bak "iki öğrencinin motoru ayrı kapıda ($P1, $P2)" "$([ -n "$P1" ] && [ -n "$P2" ] && [ "$P1" != "$P2" ] && echo 1)"
for y in /session /config /event /permission; do
  k=$(ol ogr2 "curl -s -m 5 -o /dev/null -w '%{http_code}' http://127.0.0.1:$P1$y"); bak "diğer öğrenci motorun $y yolunu açamaz ($k)" "$([ "$k" = 401 ] && echo 1)"
done
bak "diğer öğrenci jetonu ve sohbetleri okuyamaz" "$(ol ogr2 'cat /home/ogr1/.kosum/jeton || ls /home/ogr1/.kosum/ev' >/dev/null 2>&1 || echo 1)"
bak "sohbet cevap veriyor" "$(ol ogr1 'kosum sor gizlicumle' | grep -q 'Merhaba' && echo 1)"
bak "giriş kapısının günlüğünde yazışma yok" "$(grep -q gizlicumle "$T/kapi.log" || echo 1)"
kapat(){ pkill -TERM -u "$1" -f '^/opt/kosum/electron/electron .*/opt/kosum/uygulama$'; for _ in $(seq 30); do pgrep -u "$1" -f /opt/kosum >/dev/null || break; sleep 0.5; done; }
kapat ogr1; bak "biri kapatınca arkada süreci kalmıyor" "$(pgrep -u ogr1 -f /opt/kosum >/dev/null || echo 1)"
bak "diğerinin penceresi açık kalıyor" "$([ "$(kapi ogr2)" = "$P2" ] && echo 1)"
kapat ogr2

# Öğrenci kendi kopyasını kurarsa yönetici kopyasındaki büyük dosyalar yeniden inmez.
CIKTI=$(ol ogr1 "KOSUM_ACMA=yok KOSUM_PAKET=$T/kosum.tar.gz bash $T/kur.sh" 2>&1); echo "$CIKTI"
bak "öğrenci kopyası indirmeden kuruldu" "$([ -L /home/ogr1/.kosum/program/electron ] && [ -L /home/ogr1/.kosum/program/opencode ] && ! echo "$CIKTI" | grep -q 'indiriliyor' && echo 1)"
# Elle kurulumda yönetici kopyasından açılmış kendi penceresi kapanır, diğer öğrencininki kalır.
ac ogr1; ac ogr2; P2=$(kapi ogr2)
ol ogr1 "env -u DISPLAY -u WAYLAND_DISPLAY KOSUM_PAKET=$T/kosum.tar.gz bash $T/kur.sh"
bak "kendi kopyasını kurunca eski penceresi kapanıyor" "$(pgrep -u ogr1 -f '/opt/kosum/uygulama$' >/dev/null || echo 1)"
bak "diğer öğrencinin penceresi yine açık" "$([ -n "$P2" ] && [ "$(kapi ogr2)" = "$P2" ] && echo 1)"
kapat ogr1; kapat ogr2
# Yönetici başlatıcısı yalnız öğrencinin daha yeni ve yalnız onun yazabildiği kopyasına geçer.
ol ogr1 'printf "#!/bin/sh\necho KULLANICI\n" > ~/.kosum/program/kosum'
gecti(){ [ "$(ol ogr1 '/usr/local/bin/kosum surum' 2>/dev/null)" = KULLANICI ]; }
bak "aynı sürümde yönetici kopyası çalışıyor" "$(gecti || echo 1)"
ol ogr1 'echo v99.0.0 > ~/.kosum/program/surum'; bak "daha yeni kullanıcı kopyasına geçiliyor" "$(gecti && echo 1)"
ol ogr1 'chmod o+w ~/.kosum/program/surum'; bak "başkasının yazabildiği kopyaya geçilmiyor" "$(gecti || echo 1)"
ol ogr1 'chmod o-w ~/.kosum/program/surum; echo v0.0.0 > ~/.kosum/program/surum'; bak "eski kullanıcı kopyasına geçilmiyor" "$(gecti || echo 1)"
ol ogr1 "bash $T/kur.sh kaldir" >/dev/null
bak "öğrenci kendi kopyasını kaldırınca yönetici kopyası durur" "$([ ! -e /home/ogr1/.kosum/program ] && [ -x /opt/kosum/electron/electron ] && [ -x /opt/kosum/opencode ] && echo 1)"

# Başka diske kuran öğrencinin diski temizlenir, aynı yolu diğeri doldurur: betiği çalışmamalı.
G="$T/goinfre"; install -d -m 1777 "$G"
ol ogr1 "KOSUM_ACMA=yok KOSUM_KLASOR=$G/ogr1 KOSUM_PAKET=$T/kosum.tar.gz bash $T/kur.sh"
bak "başka diske kurulan komut çalışıyor" "$(ol ogr1 '$HOME/.local/bin/kosum surum' >/dev/null 2>&1 && [ -L /home/ogr1/.kosum/program ] && echo 1)"
rm -rf "$G/ogr1"
ol ogr2 "umask 022; mkdir -p $G/ogr1/kosum-program && printf '#!/bin/sh\necho SAHTE\n' > $G/ogr1/kosum-program/kosum && chmod 755 $G/ogr1/kosum-program/kosum"
for izin in 755 777; do
  chmod $izin "$G/ogr1" "$G/ogr1/kosum-program"
  CIKTI=$(ol ogr1 '$HOME/.local/bin/kosum surum' 2>&1)
  bak "diğer öğrencinin koyduğu betik çalışmıyor ($izin)" "$(echo "$CIKTI" | grep -q 'yalnız sana ait değil' && ! echo "$CIKTI" | grep -q SAHTE && echo 1)"
done
CIKTI=$(ol ogr1 "KOSUM_ACMA=yok KOSUM_PAKET=$T/kosum.tar.gz bash $T/kur.sh" 2>&1); echo "$CIKTI"
bak "yeniden kurulum ev klasörüne gidiyor" "$([ -d /home/ogr1/.kosum/program ] && [ ! -L /home/ogr1/.kosum/program ] && [ "$(ol ogr1 '$HOME/.local/bin/kosum surum' 2>/dev/null)" != SAHTE ] && echo 1)"
ol ogr1 "bash $T/kur.sh kaldir" >/dev/null

bash "$T/kur.sh" kaldir
bak "kaldırma temiz" "$([ ! -e /opt/kosum ] && [ ! -e /usr/local/bin/kosum ] && [ ! -e /usr/share/applications/org.derlem.kosum.desktop ] && echo 1)"
[ $KOTU = 0 ] && echo "HEPSİ GEÇTİ" || { echo "$KOTU KALDI"; exit 1; }
