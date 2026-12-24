# Kulup ekranini Windows'a kurar. Yonetici izni gerekmez, yalniz kendi hesabina kurulur.
#   irm https://github.com/kaahndemir/kampus-yz/releases/latest/download/kur.ps1 | iex
# Kaldirmak icin once: $env:KULUP='kaldir'. Sohbetlerin .bilge klasorunde kalir.
# Dosya bilerek yalniz ASCII harf kullanir: eski PowerShell baska turlu Turkce harfleri bozuyor.
& {
  $ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
  $Surum = '@SURUM@'; $Ozet = '@OZET@'; $Arac = '1.19.6'
  function Yazi($s) { [regex]::Unescape($s) }
  $Ad = Yazi '42 Yapay Zek\u00e2 Kul\u00fcb\u00fc'
  $V = Join-Path $env:USERPROFILE '.bilge'; $K = Join-Path $V 'program'; $Exe = Join-Path $K 'opencode.exe'; $Bas = Join-Path $K 'baslat.mjs'
  $Kisayol = Join-Path ([Environment]::GetFolderPath('Programs')) "$Ad.lnk"
  if ((Test-Path $Exe) -and (Test-Path $Bas)) { $env:BUN_BE_BUN = '1'; try { & $Exe $Bas kapat | Out-Null } catch {} finally { Remove-Item Env:BUN_BE_BUN } }
  $Kaldir = $env:KULUP -eq 'kaldir'; Remove-Item Env:KULUP -ErrorAction SilentlyContinue
  if ($Kaldir) { Remove-Item $K -Recurse -Force -ErrorAction SilentlyContinue; Remove-Item $Kisayol -Force -ErrorAction SilentlyContinue; Write-Host (Yazi 'Kald\u0131r\u0131ld\u0131.'); return }

  $Mimari = if ($env:PROCESSOR_ARCHITEW6432) { $env:PROCESSOR_ARCHITEW6432 } else { $env:PROCESSOR_ARCHITECTURE }
  $Islemci = Add-Type -PassThru -Namespace Kulup -Name Islemci -MemberDefinition '[DllImport("kernel32.dll")] public static extern bool IsProcessorFeaturePresent(uint f);'
  $P = switch ($Mimari) { 'ARM64' { 'windows-arm64' } 'AMD64' { if ($Islemci::IsProcessorFeaturePresent(40)) { 'windows-x64' } else { 'windows-x64-baseline' } } default { throw (Yazi 'Bu bilgisayar desteklenmiyor.') } }
  $Ozetler = @{
    'windows-x64' = 'A82877E213615F8C9A36639F5D95E3C5B6A2E58FC75E04E058A69393FE537C3100B3ED105ABF4E16279B254FC9DEDBD99C22E4B63B043005C9B28630288DA6C6'
    'windows-x64-baseline' = 'A1413DC48DA24AE71B760E1A80FC9065E12947731AD3A23671C86F5A2EAD52E8D214088B8F85A39187CC4B13518C8C0E9158434374A1F38D1BC1E33345313136'
    'windows-arm64' = 'BECD182A1D3DAD0C8372BE5BAE8DD62F731EC06553E44B8FAFDF7446D245324EE8D5F9947861C0325A4C9F8DA6E741AC4290448D1846E8959B3F9404A7B329BF'
  }
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
  $T = Join-Path ([IO.Path]::GetTempPath()) ('kulup-' + [guid]::NewGuid().ToString('N')); New-Item -ItemType Directory $T | Out-Null
  $Tar = Join-Path $env:SystemRoot 'System32\tar.exe'
  if (-not (Test-Path $Tar)) { throw (Yazi 'Windows 10 (1803) ya da daha yeni bir s\u00fcr\u00fcm gerekir.') }
  # Yol verilmez, klasore girilir: tar.exe Turkce harfli yollari taniyamayabiliyor.
  function PaketAc($dosya) { Push-Location $T; try { & $Tar -xzf (Split-Path $dosya -Leaf) } finally { Pop-Location }; if ($LASTEXITCODE) { throw (Yazi 'Paket a\u00e7\u0131lamad\u0131.') } }
  try {
    $Paket = Join-Path $T 'p.tgz'
    if ($env:KAMPUS_PAKET) { Copy-Item $env:KAMPUS_PAKET $Paket } else { Invoke-WebRequest -UseBasicParsing "https://github.com/kaahndemir/kampus-yz/releases/download/$Surum/yapay-zeka-kulubu.tar.gz" -OutFile $Paket }
    if ((Get-FileHash $Paket -Algorithm SHA256).Hash -ne $Ozet) { throw (Yazi '\u0130ndirilen paket beklenenle ayn\u0131 de\u011fil, durduruldu.') }
    PaketAc $Paket
    Write-Host (Yazi "OpenCode $Arac indiriliyor (yakla\u015f\u0131k 60 MB)")
    $A = Join-Path $T 'a.tgz'; Invoke-WebRequest -UseBasicParsing "https://registry.npmjs.org/opencode-$P/-/opencode-$P-$Arac.tgz" -OutFile $A
    if ((Get-FileHash $A -Algorithm SHA512).Hash -ne $Ozetler[$P]) { throw (Yazi '\u0130ndirilen dosya beklenenle ayn\u0131 de\u011fil, durduruldu.') }
    PaketAc $A
    New-Item -ItemType Directory -Force $K | Out-Null
    # Once yanina yazilir, sonra yerine gecer: disk dolarsa calisan kurulum bozulmaz.
    function DosyaKoy($kaynak, $ad) { $y = Join-Path $K "$ad.yeni"; Copy-Item $kaynak $y -Force; Move-Item $y (Join-Path $K $ad) -Force }
    DosyaKoy (Join-Path $T 'package\bin\opencode.exe') 'opencode.exe'
    foreach ($f in 'baslat.mjs', 'kapi.mjs', 'logo-beyaz.svg', 'simge.svg', 'simge.ico', 'bilgi.md', 'opencode.json') { DosyaKoy (Join-Path $T "yapay-zeka-kulubu\$f") $f }
    $Ac = Join-Path $K 'ac.ps1'
    Set-Content -Path $Ac -Encoding Ascii -Value '$env:BUN_BE_BUN = ''1''; Start-Process -WindowStyle Hidden -FilePath (Join-Path $PSScriptRoot ''opencode.exe'') -ArgumentList (''"'' + (Join-Path $PSScriptRoot ''baslat.mjs'') + ''"'')'
    # Kisayol nesnesi her Turkce harfi saklayamiyor: icinde kullanici adi gecmez, once ortak klasorde olusur, sonra tasinir.
    $Gecici = Join-Path $env:PUBLIC ('kulup-' + [guid]::NewGuid().ToString('N') + '.lnk')
    $L = (New-Object -ComObject WScript.Shell).CreateShortcut($Gecici)
    $L.TargetPath = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'; $L.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command `"& (Join-Path `$env:USERPROFILE '.bilge\program\ac.ps1')`""
    $L.WorkingDirectory = '%USERPROFILE%'; $L.IconLocation = '%USERPROFILE%\.bilge\program\simge.ico'; $L.WindowStyle = 7; $L.Save(); Move-Item $Gecici $Kisayol -Force
    Write-Host (Yazi "Kuruldu. Ba\u015flat men\u00fcs\u00fcnden `"$Ad`" ile a\u00e7.")
    if ($env:KULUP_ACMA -ne 'yok') { Start-Process $Kisayol }
  } finally { Remove-Item $T -Recurse -Force -ErrorAction SilentlyContinue }
}
