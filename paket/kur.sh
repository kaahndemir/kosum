#!/bin/bash
# Kulüp ekranını Linux ve Mac'e kurar.
#   bash kur.sh             yalnız kendi hesabın için
#   sudo bash kur.sh        bilgisayarın bütün kullanıcıları için (yalnız Linux)
#   bash kur.sh kaldir      kaldırır; sohbetlerin ~/.bilge klasöründe kalır
set -euo pipefail
SURUM="@SURUM@"; OZET="@OZET@"; ARAC=1.19.6; AD="42 Yapay Zekâ Kulübü"
dur(){ echo "$1" >&2; exit 1; }
# İndirme yarıda kesilirse yarım betik çalışmasın diye her şey bu işlevin içinde.
kur(){
  local I M K KOMUT MENU UYG P H B T f
  I=$(uname -s); M=$(uname -m); K="$HOME/.bilge/program"; KOMUT="$HOME/.local/bin/bilge"; MENU="$HOME/.local/share/applications"; UYG="$HOME/Applications/$AD.app"
  if [ "$(id -u)" = 0 ]; then [ "$I" = Linux ] || dur "Mac'te sudo kullanma."; K=/opt/bilge; KOMUT=/usr/local/bin/bilge; MENU=/usr/share/applications; fi
  if [ "$(id -u)" != 0 ] && [ -x "$KOMUT" ] && [ -f "$K/baslat.mjs" ]; then "$KOMUT" kapat >/dev/null 2>&1 || true; fi
  if [ "${1:-}" = kaldir ]; then rm -rf "$K"; rm -f "$KOMUT"; if [ "$I" = Darwin ]; then rm -rf "$UYG"; else rm -f "$MENU/bilge-kulup.desktop"; fi; echo "Kaldırıldı."; return; fi
  case "$I/$M" in
    Linux/x86_64) P=linux-x64; grep -qw avx2 /proc/cpuinfo || P=linux-x64-baseline;;
    Linux/aarch64|Linux/arm64) P=linux-arm64;;
    Darwin/*) P=darwin-x64; if [ "$(sysctl -n hw.optional.arm64 2>/dev/null)" = 1 ]; then P=darwin-arm64; elif ! sysctl -n machdep.cpu.leaf7_features 2>/dev/null | grep -q AVX2; then P=darwin-x64-baseline; fi;;
    *) dur "Bu bilgisayar desteklenmiyor: $I $M";;
  esac
  case "$P" in
    linux-x64) H="SUQS023u46+2+wMUej1Cm8VSFpHUd2c6cO4m2r7suRaCgrdIjR1iXr7ebl31xb/gHzaYS65xnj1fxRqHpzhU1A==";;
    linux-x64-baseline) H="514i1cj8ZGcgQKXg3EqAe2YVV5ID7EK3u6LuIqsSPhpVnWDwWjiJejYzhOWHbRMYpfbVbt6DHabs9BUbwHn7zg==";;
    linux-arm64) H="WnlZe6BgxKMeauniWrfiKNSq2tkz4FGwAdsBMeN5WPwsxURVu6Qm2eQuv1SvmJYGEmNKxyVfX3m1worvcP+c9Q==";;
    darwin-arm64) H="GZjEsOTlr/e8fUF+lsFtTJGNIyHfUZcN9+iN6uXAbsH6t1PJABZrWE+5Lu2raX7g/EUXXCCB9NJ9L0AyMcWkKA==";;
    darwin-x64) H="70AIcsjh9ywsh+cuRmSkMziKm/doJ0u9J/5BvU/ZCBpRYPWlKupGNWFRNua3xfjMqSjGuAmbQI2HjFpN+1OPyg==";;
    darwin-x64-baseline) H="UkAI+p9HgDEnAlCOBLTAIqN4gW2+7yBEJxlNeioI1393n9RuMpJlHcOscvJG6yZn+wRRaFlSN2ct4sSLHGMhBQ==";;
  esac
  T="$(mktemp -d)"; trap "rm -rf '$T'" EXIT; umask 022
  B="$(cd "$(dirname "${BASH_SOURCE[0]:-/yok/x}")" 2>/dev/null && pwd || true)"
  # Zip'ten değil tek satırla çalıştırıldıysa kulübün dosyaları da indirilir.
  if [ ! -f "$B/kapi.mjs" ] || [ ! -f "$B/baslat.mjs" ]; then
    case "$SURUM" in v*) ;; *) dur "Bu betik tek başına çalışmaz, paketi indir.";; esac
    if [ -n "${KAMPUS_PAKET:-}" ]; then cp "$KAMPUS_PAKET" "$T/p.tgz"; else curl -fsSL --retry 3 "https://github.com/kaahndemir/kampus-yz/releases/download/$SURUM/yapay-zeka-kulubu.tar.gz" -o "$T/p.tgz" || dur "Paket indirilemedi."; fi
    [ "$(openssl dgst -sha256 "$T/p.tgz" | awk '{print $NF}')" = "$OZET" ] || dur "İndirilen paket beklenenle aynı değil, durduruldu."
    tar --no-same-owner -xzf "$T/p.tgz" -C "$T"; B="$T/yapay-zeka-kulubu"
  fi
  echo "OpenCode $ARAC indiriliyor (yaklaşık 60 MB)"
  curl -fsSL --retry 3 "https://registry.npmjs.org/opencode-$P/-/opencode-$P-$ARAC.tgz" -o "$T/a.tgz" || dur "OpenCode indirilemedi. İnternet bağlantını kontrol et."
  [ "$(openssl dgst -sha512 -binary "$T/a.tgz" | openssl base64 -A)" = "$H" ] || dur "İndirilen dosya beklenenle aynı değil, durduruldu."
  tar --no-same-owner -xzf "$T/a.tgz" -C "$T"
  mkdir -p "$K" "$(dirname "$KOMUT")"
  # Önce yanına yazılır, sonra tek adımda yerine geçer: disk dolarsa çalışan kurulum bozulmaz.
  koy(){ install -m "$1" "$2" "$K/$3.yeni"; mv -f "$K/$3.yeni" "$K/$3"; }
  koy 755 "$T/package/bin/opencode" opencode
  for f in baslat.mjs kapi.mjs logo-beyaz.svg simge.svg bilgi.md opencode.json; do koy 644 "$B/$f" "$f"; done
  rm -f "$K/baslat.sh" "$KOMUT"; printf '#!/bin/sh\nBUN_BE_BUN=1 exec "%s/opencode" "%s/baslat.mjs" "$@"\n' "$K" "$K" > "$KOMUT"; chmod 755 "$KOMUT"
  if [ "$I" = Darwin ]; then
    mkdir -p "$UYG/Contents/MacOS" "$UYG/Contents/Resources"; install -m 644 "$B/simge.icns" "$UYG/Contents/Resources/simge.icns"
    printf '#!/bin/bash\nmkdir -p "$HOME/.bilge"\nnohup "%s" > "$HOME/.bilge/ekran.log" 2>&1 < /dev/null &\n' "$KOMUT" > "$UYG/Contents/MacOS/ac"; chmod 755 "$UYG/Contents/MacOS/ac"
    printf '%s\n' "<?xml version=\"1.0\" encoding=\"UTF-8\"?><!DOCTYPE plist PUBLIC \"-//Apple//DTD PLIST 1.0//EN\" \"http://www.apple.com/DTDs/PropertyList-1.0.dtd\"><plist version=\"1.0\"><dict><key>CFBundleExecutable</key><string>ac</string><key>CFBundleIdentifier</key><string>org.derlem.yz</string><key>CFBundleName</key><string>$AD</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleShortVersionString</key><string>1.0</string><key>CFBundleIconFile</key><string>simge</string><key>LSUIElement</key><true/></dict></plist>" > "$UYG/Contents/Info.plist"
    touch "$UYG"; echo "Kuruldu. Uygulama: $UYG"; [ "${KULUP_ACMA:-}" = yok ] || open "$UYG" || true
  else
    mkdir -p "$MENU"
    printf '[Desktop Entry]\nType=Application\nName=%s\nComment=Soru sor, kod yaz, çeviri yap\nExec="%s"\nIcon=%s\nTerminal=false\nCategories=Development;\n' "$AD" "$KOMUT" "$K/simge.svg" > "$MENU/bilge-kulup.desktop"; chmod 644 "$MENU/bilge-kulup.desktop"
    echo "Kuruldu. Menüden \"$AD\" ile ya da terminalde $KOMUT ile aç."
    if [ "$(id -u)" != 0 ] && [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ] && [ "${KULUP_ACMA:-}" != yok ]; then nohup setsid "$KOMUT" >/dev/null 2>&1 < /dev/null & fi
  fi
}
kur "$@"
