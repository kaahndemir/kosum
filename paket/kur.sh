#!/bin/bash
# Koşum'u Linux ve Mac'e kurar. Aynı satır günceller de.
#   bash kur.sh             yalnız kendi hesabın için
#   sudo bash kur.sh        bilgisayarın bütün kullanıcıları için (yalnız Linux)
#   bash kur.sh kaldir      kaldırır; sohbetlerin ~/.kosum klasöründe kalır
# Ayarlar: KOSUM_KLASOR (program başka diske, örneğin /goinfre/$USER), KOSUM_ACMA=yok, KOSUM_PAKET (hazır paket dosyası),
# KOSUM_ONBELLEK (indirilecek dosyaların hazır durduğu klasör; özetleri yine denetlenir)
set -euo pipefail
SURUM="@SURUM@"; OZET="@OZET@"; ARAC=1.19.6; ELEKTRON=45.8.2; AD="Koşum"; S=""; SM=""
dur(){ echo "$1" >&2; exit 1; }
var(){ command -v "$1" >/dev/null 2>&1; }
ozet256(){ if var sha256sum; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }
# Ubuntu masaüstünde curl kurulu gelmiyor, wget geliyor.
indir(){
  if [ -n "${KOSUM_ONBELLEK:-}" ] && [ -f "$KOSUM_ONBELLEK/${1##*/}" ]; then cp "$KOSUM_ONBELLEK/${1##*/}" "$2"
  elif var curl; then if [ -t 2 ]; then curl -fL --retry 3 --progress-bar -o "$2" "$1"; else curl -fsSL --retry 3 -o "$2" "$1"; fi
  elif var wget; then wget -q --tries=3 -O "$2" "$1"
  else dur "İndirmek için curl ya da wget gerekli."; fi
}
# Program başka diske (ortak olabilir) kurulunca kullanılan denetim. Kurulum ve ev klasöründeki başlatıcı aynısını kullanır.
# ust_guvenli: üstteki her klasör sana ya da root'a ait, herkese açıksa yapışkan bitli olmalı; yoksa başkası altındakini adıyla değiştirebilir.
# guvenli: klasörün ve içindeki kosum dosyasının yalnız sana ait ve başkasına yazmaya kapalı olması da şart. $1 bağsız tam yol.
IFS= read -r -d '' DENETIM <<'SON' || true
ust_guvenli(){
  x=$1
  while [ "$x" != / ]; do
    x=$(dirname "$x")
    [ -n "$(find "$x" -prune \( -user "$(id -u)" -o -user 0 \) \( -perm -1000 -o \( ! -perm -020 ! -perm -002 \) \))" ] || return 1
  done
}
yalniz_senin(){ [ -O "$1" ] && [ -z "$(find "$1" -prune \( -perm -020 -o -perm -002 \))" ]; }
guvenli(){ yalniz_senin "$1" && yalniz_senin "$1/kosum" && ust_guvenli "$1"; }
SON
eval "$DENETIM"
# Komut ve menü doğrudan diğer diske gitmesin: ev klasöründe duran bu dosya önce orayı denetler. $2 son satırdır.
baslatici_yaz(){
  {
    printf '%s\n' '#!/bin/sh' '# Program başka diskte duruyor. O disk ortak olabilir: başkasının koyduğu dosya çalıştırılmasın.'
    printf '%s' "$DENETIM"
    cat <<'SON'
hata(){
  echo "$1" >&2
  if [ ! -t 2 ]; then notify-send "Koşum" "$1" 2>/dev/null || zenity --error --text="$1" 2>/dev/null; fi
  exit 1
}
D=$(cd "$HOME/.kosum/program" 2>/dev/null && pwd -P) && [ -e "$D/kosum" ] || hata "Koşum'un klasörü bulunamadı. Kurulum satırını yeniden çalıştır."
guvenli "$D" || hata "Koşum açılmadı: $D klasörü yalnız sana ait değil. Kurulum satırını yeniden çalıştır."
SON
    printf '%s\n' "$2"
  } > "$1.yeni"
  chmod 755 "$1.yeni"; mv -f "$1.yeni" "$1"
}
# İndirme yarıda kesilirse yarım betik çalışmasın diye her şey bu işlevin içinde.
kur(){
  local SISTEM MIMARI KOK D HEDEF UST KOMUT ACAN DISK=0 MENU UYG BASLAT="$HOME/.kosum/baslatici" B SURUMU P H E A ERISIM=1 KABUK=.bashrc
  SISTEM=$(uname -s); MIMARI=$(uname -m); KOK="$HOME/.kosum/program"; KOMUT="$HOME/.local/bin/kosum"; MENU="$HOME/.local/share/applications"; UYG="$HOME/Applications/$AD.app"
  if [ "$(id -u)" = 0 ]; then
    [ "$SISTEM" = Linux ] || dur "Mac'te sudo kullanma."
    KOK=/opt/kosum; KOMUT=/usr/local/bin/kosum; MENU=/usr/share/applications; ERISIM=0
  fi
  umask 022

  # Programın gerçek yeri D. Başka diske kurulduysa KOK oraya bağdır.
  D="$KOK"
  if [ "$ERISIM" = 1 ]; then
    if [ -n "${KOSUM_KLASOR:-}" ]; then
      case "$KOSUM_KLASOR" in /*) ;; *) dur "KOSUM_KLASOR tam yol olmalı, örneğin /goinfre/$(id -un)";; esac
      D="${KOSUM_KLASOR%/}/kosum-program"
    elif [ -L "$KOK" ]; then
      HEDEF=$(readlink "$KOK")
      # Bağın gösterdiği disk silinmiş ya da orayı başkası almış olabilir; yalnız güvenliyse oraya yeniden kurulur.
      UST=$(dirname "$HEDEF")
      if [ -d "$UST" ] && [ -w "$UST" ] && { [ ! -e "$HEDEF" ] || [ -O "$HEDEF" ]; } && ust_guvenli "$(cd "$UST" && pwd -P)/x"; then D="$HEDEF"; fi
    fi
  fi

  if [ "${1:-}" = kaldir ]; then
    if [ "$ERISIM" = 1 ] && [ ! -e "$KOK" ] && [ ! -L "$KOK" ] && [ -d /opt/kosum ]; then
      dur "Bu bilgisayardaki Koşum'u yönetici kurmuş, yalnız o kaldırabilir."
    fi
    eski_kapat "$KOK" "$KOMUT"; uygulama_kapat "$SISTEM" "$KOK" "$UYG"
    if [ -L "$KOK" ]; then
      HEDEF=$(readlink "$KOK"); eski_sil "$HEDEF"; rm -f "$KOK"
    else rm -rf "$KOK"; fi
    rm -f "$KOMUT"
    if [ "$ERISIM" = 1 ]; then rm -f "$BASLAT"; fi
    if [ "$SISTEM" = Darwin ]; then rm -rf "$UYG"; else rm -f "$MENU/org.derlem.kosum.desktop" "$MENU/kosum.desktop"; fi
    echo "Kaldırıldı."; if [ "$ERISIM" = 1 ]; then echo "Sohbetlerin $HOME/.kosum klasöründe duruyor."; fi
    return 0
  fi

  # Bağ kalmış ama gösterdiği yer kullanılamıyor (disk temizlenmiş, başka bilgisayar): ev klasörüne kurulur.
  if [ "$D" = "$KOK" ] && [ -L "$KOK" ]; then echo "Eski program klasörü kullanılamıyor, ev klasörüne kuruluyor."; rm -f "$KOK"; fi

  case "$SISTEM/$MIMARI" in
    Linux/x86_64) P=linux-x64; E=linux-x64; grep -qw avx2 /proc/cpuinfo || P=linux-x64-baseline;;
    Linux/aarch64|Linux/arm64) P=linux-arm64; E=linux-arm64;;
    Darwin/*)
      P=darwin-x64; E=darwin-x64
      if [ "$(sysctl -n hw.optional.arm64 2>/dev/null)" = 1 ]; then P=darwin-arm64; E=darwin-arm64
      elif ! sysctl -n machdep.cpu.leaf7_features 2>/dev/null | grep -q AVX2; then P=darwin-x64-baseline; fi;;
    *) dur "Bu bilgisayar desteklenmiyor: $SISTEM $MIMARI";;
  esac
  case "$E" in
    linux-x64) A=fac4e412c83c71d4fe78c098aba46486db84e76e7511bce28dfe914ee2c737a3;;
    linux-arm64) A=95495383472fad0dd0ad369db46ec53b59ec74b47ce44efc3f67011b8b31eecc;;
    darwin-arm64) A=4b70082b29acbb746d1a0d4f20290ca7f988f2c07a29a2082b2b3b88bac79b1e;;
    darwin-x64) A=5f24b6b10fdc4c40ca1ff4927cc4f7f29a3743f63230a4970d10c282f5b8ab2f;;
  esac
  case "$P" in
    linux-x64) H="SUQS023u46+2+wMUej1Cm8VSFpHUd2c6cO4m2r7suRaCgrdIjR1iXr7ebl31xb/gHzaYS65xnj1fxRqHpzhU1A==";;
    linux-x64-baseline) H="514i1cj8ZGcgQKXg3EqAe2YVV5ID7EK3u6LuIqsSPhpVnWDwWjiJejYzhOWHbRMYpfbVbt6DHabs9BUbwHn7zg==";;
    linux-arm64) H="WnlZe6BgxKMeauniWrfiKNSq2tkz4FGwAdsBMeN5WPwsxURVu6Qm2eQuv1SvmJYGEmNKxyVfX3m1worvcP+c9Q==";;
    darwin-arm64) H="GZjEsOTlr/e8fUF+lsFtTJGNIyHfUZcN9+iN6uXAbsH6t1PJABZrWE+5Lu2raX7g/EUXXCCB9NJ9L0AyMcWkKA==";;
    darwin-x64) H="70AIcsjh9ywsh+cuRmSkMziKm/doJ0u9J/5BvU/ZCBpRYPWlKupGNWFRNua3xfjMqSjGuAmbQI2HjFpN+1OPyg==";;
    darwin-x64-baseline) H="UkAI+p9HgDEnAlCOBLTAIqN4gW2+7yBEJxlNeioI1393n9RuMpJlHcOscvJG6yZn+wRRaFlSN2ct4sSLHGMhBQ==";;
  esac

  # Neler yeniden inecek? Yönetici kopyasında aynı sürüm varsa ona bağlanılır, kendi kopyan aynıysa yerinde kalır.
  local ELK=indir OCK=indir
  if [ "$SISTEM" = Darwin ]; then
    if [ -x "$UYG/Contents/MacOS/Kosum" ] && [ "$(cat "$UYG/Contents/Resources/kosum-electron" 2>/dev/null)" = "$ELEKTRON" ]; then ELK=var; fi
  else
    if [ "$ERISIM" = 1 ] && [ -x /opt/kosum/electron/electron ] && [ "$(cat /opt/kosum/electron/version 2>/dev/null)" = "$ELEKTRON" ] && [ "$(stat -c %u /opt/kosum/electron)" = 0 ]; then ELK=bag
    elif [ ! -L "$D/electron" ] && [ -x "$D/electron/electron" ] && [ "$(cat "$D/electron/version" 2>/dev/null)" = "$ELEKTRON" ]; then ELK=var; fi
  fi
  if [ "$ERISIM" = 1 ] && [ "$SISTEM" = Linux ] && [ -x /opt/kosum/opencode ] && [ "$(cat /opt/kosum/opencode-surum 2>/dev/null)" = "$ARAC" ] && [ "$(stat -c %u /opt/kosum/opencode)" = 0 ]; then OCK=bag
  elif [ ! -L "$D/opencode" ] && [ -x "$D/opencode" ] && [ "$(cat "$D/opencode-surum" 2>/dev/null)" = "$ARAC" ]; then OCK=var; fi

  # Yer denetimi
  local GEREK=20 BOS YER="$D" EVDE=0
  if [ "$ELK" = indir ]; then GEREK=$((GEREK + 280)); fi
  if [ "$OCK" = indir ]; then GEREK=$((GEREK + 260)); fi
  while [ ! -d "$YER" ]; do YER=$(dirname "$YER"); done
  # Mac'te uygulamanın kendisi, program başka diske kurulsa da ev klasöründe durur.
  if [ "$SISTEM" = Darwin ] && [ "$ELK" = indir ]; then
    BOS=$(bos_mb "$HOME")
    if [ -n "$BOS" ] && [ "$BOS" -lt 300 ]; then EVDE=1; fi
    if [ "$EVDE" = 1 ] && [ "$(disk_adi "$YER")" != "$(disk_adi "$HOME")" ]; then dur "Yer yetmiyor: uygulama için ev klasöründe yaklaşık 300 MB gerekiyor, $BOS MB boş."; fi
  fi
  BOS=$(bos_mb "$YER")
  if [ -n "$BOS" ] && [ "$BOS" -lt "$GEREK" ]; then
    echo "Yer yetmiyor: yaklaşık $GEREK MB gerekiyor, $YER için $BOS MB boş." >&2
    if [ "$EVDE" = 1 ]; then echo "Bunun yaklaşık 300 MB'ı ev klasöründe olmalı. Yer açıp yeniden dene." >&2
    elif [ "$ERISIM" = 1 ] && [ -z "${KOSUM_KLASOR:-}" ]; then
      echo "Yer açıp yeniden dene ya da programı başka diske kur. Kampüste örnek:" >&2
      echo "  curl -fsSL https://github.com/kaahndemir/kosum/releases/latest/download/kur.sh | KOSUM_KLASOR=/goinfre/$(id -un) bash" >&2
    fi
    exit 1
  fi

  if [ "$ERISIM" = 1 ]; then mkdir -p "$HOME/.kosum"; chmod 700 "$HOME/.kosum"; fi
  mkdir -p "$D" "$(dirname "$KOMUT")"
  if [ "$D" != "$KOK" ]; then
    DISK=1
    { [ -O "$D" ] && [ ! -L "$D" ]; } || dur "$D klasörü sana ait değil, başka bir yer seç."
    chmod 700 "$D"
    ust_guvenli "$(cd "$D" && pwd -P)" || dur "$D güvenli değil: üstündeki bir klasörü başkası değiştirebiliyor. Başka bir yer seç."
  fi
  # Yarıda kalmış eski denemelerin artığı
  find "$D" -maxdepth 1 -name '.kur.*' -mmin +60 -exec rm -rf {} + 2>/dev/null || true
  # Her şey önce programın yanında hazırlanır: indirme kesilir ya da disk dolarsa çalışan kurulum bozulmaz.
  S=$(mktemp -d "$D/.kur.XXXXXX")
  trap 'rm -rf "$S" ${SM:+"$SM"}' EXIT

  B="$(cd "$(dirname "${BASH_SOURCE[0]:-/yok/x}")" 2>/dev/null && pwd || true)"
  # Açılmış paketin içinden değil tek satırla çalıştırıldıysa Koşum'un dosyaları da indirilir.
  if [ ! -f "$B/OKU.txt" ] || [ ! -d "$B/uygulama" ]; then
    case "$SURUM" in v*) ;; *) dur "Bu betik tek başına çalışmaz, paketi indir.";; esac
    if [ -n "${KOSUM_PAKET:-}" ]; then cp "$KOSUM_PAKET" "$S/p.tgz"
    else indir "${KOSUM_YAYIN:-https://github.com/kaahndemir/kosum/releases}/download/$SURUM/kosum.tar.gz" "$S/p.tgz" || dur "Paket indirilemedi. İnternet bağlantını kontrol et."; fi
    [ "$(ozet256 "$S/p.tgz")" = "$OZET" ] || dur "İndirilen paket beklenenle aynı değil, durduruldu."
    mkdir "$S/paket"; tar --no-same-owner -xzf "$S/p.tgz" -C "$S/paket"; B="$S/paket/kosum"
  fi
  SURUMU=$(cat "$B/surum" 2>/dev/null || echo "$SURUM")

  if [ "$ELK" = indir ]; then
    echo "Uygulama penceresi indiriliyor (yaklaşık 120 MB)"
    indir "https://github.com/electron/electron/releases/download/v$ELEKTRON/electron-v$ELEKTRON-$E.zip" "$S/e.zip" || dur "Uygulama penceresi indirilemedi. İnternet bağlantını kontrol et."
    [ "$(ozet256 "$S/e.zip")" = "$A" ] || dur "İndirilen dosya beklenenle aynı değil, durduruldu."
    mkdir "$S/e"
    if [ "$SISTEM" = Darwin ]; then ditto -x -k "$S/e.zip" "$S/e"
    elif var unzip; then unzip -q "$S/e.zip" -d "$S/e"
    elif var bsdtar; then bsdtar -xf "$S/e.zip" -C "$S/e"
    else dur "Dosyaları açmak için unzip gerekli."; fi
    rm -f "$S/e.zip"
  fi
  if [ "$OCK" = indir ]; then
    echo "OpenCode $ARAC indiriliyor (yaklaşık 60 MB)"
    indir "https://registry.npmjs.org/opencode-$P/-/opencode-$P-$ARAC.tgz" "$S/a.tgz" || dur "OpenCode indirilemedi. İnternet bağlantını kontrol et."
    [ "$(openssl dgst -sha512 -binary "$S/a.tgz" | openssl base64 -A)" = "$H" ] || dur "İndirilen dosya beklenenle aynı değil, durduruldu."
    tar --no-same-owner -xzf "$S/a.tgz" -C "$S"; rm -f "$S/a.tgz"
    mv "$S/package/bin/opencode" "$S/opencode"; chmod 755 "$S/opencode"
  elif [ "$OCK" = bag ]; then ln -s /opt/kosum/opencode "$S/opencode"; fi

  cp -R "$B/uygulama" "$S/uygulama"
  cp "$B/kosum" "$S/kosum"; chmod 755 "$S/kosum"
  cp "$B/simge.svg" "$S/simge.svg"
  cp "$B/simge.png" "$S/simge.png"
  # "kosum kaldir" internet istemesin diye betik programın içinde de durur.
  cp "$B/kur.sh" "$S/kur.sh"
  echo "$SURUMU" > "$S/surum"; echo "$ARAC" > "$S/opencode-surum"

  if [ "$SISTEM" = Darwin ]; then
    mac_hazirla "$ELK" "$UYG" "$B" "$S" "$SURUMU" "$DISK"
  elif [ "$ELK" = indir ]; then
    mv "$S/e" "$S/electron"; chmod 755 "$S/electron/electron"
  elif [ "$ELK" = bag ]; then ln -s /opt/kosum/electron "$S/electron"; fi

  # v0.2 açıksa kapatılır; kapatan komut eski dosyalar yerindeyken çalışır.
  eski_kapat "$KOK" "$KOMUT"
  if [ "$ERISIM" = 1 ]; then eski_kapat /opt/kosum /usr/local/bin/kosum; fi
  # Elle kurulumda açık pencere kapatılır, yoksa eski sürüm çalışmayı sürdürür. Uygulama kendini güncellerken (KOSUM_ACMA=yok) açık kalır.
  if [ "$ERISIM" = 1 ] && [ "${KOSUM_ACMA:-}" != yok ]; then uygulama_kapat "$SISTEM" "$KOK" "$UYG"
    # Yöneticinin kurduğu kopya açıksa yeni pencere yerine o öne gelirdi.
    if [ "$SISTEM" = Linux ]; then uygulama_kapat "$SISTEM" /opt/kosum "$UYG"; fi
  fi

  if [ "$OCK" != var ]; then yerine "$D" opencode; fi
  if [ "$SISTEM" = Darwin ]; then
    if [ -e "$UYG" ]; then mv "$UYG" "$SM/eski.app"; fi
    mv "$SM/$AD.app" "$UYG"; rm -rf "$SM"; SM=""; touch "$UYG"
  elif [ "$ELK" != var ]; then yerine "$D" electron; fi
  yerine "$D" uygulama
  local x; for x in kosum kur.sh simge.svg simge.png opencode-surum surum; do mv -f "$S/$x" "$D/$x"; done
  # Ana süreç dışındaki kullanıcılar yazamasın; /opt başlatıcısı da buna bakar.
  chmod -R go-w "$D"
  if [ "$ERISIM" = 0 ]; then chmod -R a+rX "$D"; fi
  if [ "$SISTEM" = Linux ] && [ "$ERISIM" = 0 ]; then chown root:root "$D/electron/chrome-sandbox"; chmod 4755 "$D/electron/chrome-sandbox"; fi

  # v0.2 artıkları. Sohbetler (~/.kosum/ev), jeton ve eski çalışma klasörü kalır.
  rm -f "$D/baslat.mjs" "$D/kapi.mjs" "$D/baslat.sh" "$D/logo-beyaz.svg" "$D/bilgi.md" "$D/opencode.json" "$D/simge.ico"
  if [ "$ERISIM" = 1 ]; then rm -f "$HOME/kosum.html" "$HOME/.kosum/acik" "$HOME/.kosum/ekran-sir" "$HOME/.kosum/arac.log" "$HOME/.kosum/ekran.log"; fi

  if [ "$D" != "$KOK" ]; then
    mkdir -p "$(dirname "$KOK")"
    if [ -L "$KOK" ]; then
      HEDEF=$(readlink "$KOK")
      # Aynı klasör başka yazımla verilmiş olabilir; az önce kurulan silinmesin.
      if ! [ "$HEDEF" -ef "$D" ]; then eski_sil "$HEDEF"; fi
    fi
    rm -rf "$KOK"; ln -s "$D" "$KOK"
  fi
  ACAN="$KOK/kosum"
  if [ "$DISK" = 1 ]; then baslatici_yaz "$BASLAT" 'exec "$D/kosum" "$@"'; ACAN="$BASLAT"
  elif [ "$ERISIM" = 1 ]; then rm -f "$BASLAT"; fi
  rm -f "$KOMUT"; ln -s "$ACAN" "$KOMUT"

  if [ "$SISTEM" = Darwin ]; then
    KABUK=.zshrc; echo "Kuruldu. Uygulama: $UYG"
  else
    mkdir -p "$MENU"; rm -f "$MENU/kosum.desktop"
    printf '[Desktop Entry]\nType=Application\nName=%s\nComment=Türk yapay zekâ modelleriyle sohbet ve çeviri\nExec="%s"\nIcon=%s\nStartupWMClass=org.derlem.kosum\nTerminal=false\nCategories=Development;\n' "$AD" "$ACAN" "$KOK/simge.svg" > "$MENU/org.derlem.kosum.desktop"
    chmod 644 "$MENU/org.derlem.kosum.desktop"
    if var update-desktop-database; then update-desktop-database "$MENU" >/dev/null 2>&1 || true; fi
    echo "Kuruldu. Menüden \"$AD\" ile aç."
  fi
  if [ "$ERISIM" = 1 ]; then
    case ":$PATH:" in
      *":$HOME/.local/bin:"*) echo "Terminalde: kosum";;
      *) echo "Terminalde \"kosum\" yazabilmek için ~/$KABUK dosyana şu satırı ekle:"
         echo '  export PATH="$HOME/.local/bin:$PATH"';;
    esac
    if [ "${KOSUM_ACMA:-}" != yok ]; then
      if [ "$SISTEM" = Darwin ]; then open "$UYG" || true
      elif [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]; then nohup setsid "$ACAN" >/dev/null 2>&1 < /dev/null & fi
    fi
  fi
}
# Başka diskteki eski kopya. Yalnız bizim adımızı taşıyan ve sana ait olan silinir.
eski_sil(){
  case "$1" in */kosum-program) if [ -O "$1" ]; then rm -rf "$1"; fi;; esac
}
# $S içindeki yeniyi programdaki eskisinin yerine koyar.
yerine(){
  if [ -e "$1/$2" ] || [ -L "$1/$2" ]; then mv "$1/$2" "$S/eski-$2"; fi
  mv "$S/$2" "$1/$2"
}
# v0.2'nin arka planda çalışan ekranı. Yeni sürümde baslat.mjs olmadığı için yeni komut hiç çağrılmaz.
eski_kapat(){
  if [ -f "$1/baslat.mjs" ] && [ -x "$2" ]; then "$2" kapat >/dev/null 2>&1 || true; fi
}
# Açık pencerenin süreçleri. Terminal komutu (komut.mjs) bunlara girmez, o yaşamalı.
# Mac'te yol yazıyla değil dosyanın kendisiyle karşılaştırılır: Finder "ş" harfini başka baytlarla yazar.
pencere_surecleri(){
  local d p
  if [ "$1" = Darwin ]; then
    for p in $(pgrep -u "$(id -u)" -x Kosum 2>/dev/null); do
      # Dil ayarı UTF-8 değilse ps Türkçe harfleri kaçışlı yazar, yol dosyayı göstermez.
      if [ "$(LC_ALL=en_US.UTF-8 ps -o comm= -p "$p" 2>/dev/null)" -ef "$3/Contents/MacOS/Kosum" ] && ! ps -o args= -p "$p" 2>/dev/null | grep -q 'komut\.mjs'; then echo "$p"; fi
    done
  elif d=$(cd "$2" 2>/dev/null && pwd -P); then pgrep -u "$(id -u)" -f "electron .*$d/uygulama( |\$)" 2>/dev/null || true; fi
}
# Kendi açık pencereni kapatır ve kapanmasını bekler: yeni pencere eskisi dururken açılmaz.
uygulama_kapat(){
  local p
  for p in $(pencere_surecleri "$@"); do kill "$p" 2>/dev/null || true; done
  for _ in 1 2 3 4 5 6 7 8 9 10 11 12; do [ -n "$(pencere_surecleri "$@")" ] || return 0; sleep 0.5; done
}
bos_mb(){ df -Pk "$1" | awk 'NR==2{print int($4/1024)}'; }
disk_adi(){ df -Pk "$1" | awk 'NR==2{print $1}'; }
# Resmî Electron.app'i Koşum.app yapar. Apple hesabı gerekmez: yerel imza yeter, indirilen dosyada karantina işareti olmaz.
mac_hazirla(){
  local tur="$1" uyg="$2" b="$3" s="$4" v="$5" disk="$6" app p kv acan=Kosum
  mkdir -p "$(dirname "$uyg")"
  # Son adımda tek seferde yer değiştirsin diye uygulama klasörünün yanında hazırlanır.
  SM=$(mktemp -d "$(dirname "$uyg")/.kosum-kur.XXXXXX"); app="$SM/$AD.app"
  if [ "$tur" = var ]; then
    cp -Rpc "$uyg" "$app" 2>/dev/null || { rm -rf "$app"; ditto "$uyg" "$app"; }
  else
    mv "$s/e/Electron.app" "$app"; rm -f "$app/Contents/Resources/default_app.asar"
    mv "$app/Contents/MacOS/Electron" "$app/Contents/MacOS/Kosum"
  fi
  rm -rf "$app/Contents/Resources/app"; cp -R "$b/uygulama" "$app/Contents/Resources/app"
  cp "$b/simge.icns" "$app/Contents/Resources/electron.icns"
  echo "$ELEKTRON" > "$app/Contents/Resources/kosum-electron"
  p="$app/Contents/Info.plist"
  # Uygulama motoru diğer diskten çalıştırır; Finder'dan açılınca da önce orası denetlenir.
  rm -f "$app/Contents/MacOS/KosumAc"
  if [ "$disk" = 1 ]; then
    acan=KosumAc; baslatici_yaz "$app/Contents/MacOS/$acan" 'exec "$(dirname "$0")/Kosum" "$@"'
    # Açan dosya betik olunca Apple işlemcili Mac Rosetta istemesin.
    plutil -replace LSRequiresNativeExecution -bool true "$p"
  fi
  for kv in "CFBundleExecutable=$acan" "CFBundleName=$AD" "CFBundleDisplayName=$AD" CFBundleIdentifier=org.derlem.kosum "CFBundleShortVersionString=${v#v}"; do
    plutil -replace "${kv%%=*}" -string "${kv#*=}" "$p"
  done
  codesign --force --deep -s - "$app" 2>/dev/null || dur "Uygulama imzalanamadı."
}
kur "$@"
