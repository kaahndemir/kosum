# Kosum'u Windows'a kurar ve gunceller. Yonetici izni gerekmez, yalniz kendi hesabina kurulur.
#   irm https://github.com/kaahndemir/kosum/releases/latest/download/kur.ps1 | iex
# Kaldirmak icin once: $env:KOSUM='kaldir'. Sohbetlerin .kosum klasorunde kalir.
# Ayarlar: KOSUM_ACMA=yok, KOSUM_PAKET (hazir paket dosyasi), KOSUM_ONBELLEK (hazir indirmeler, ozetleri yine denetlenir)
# Dosya bilerek yalniz ASCII harf kullanir: eski PowerShell baska turlu Turkce harfleri bozuyor.
& {
  $ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
  $Surum = '@SURUM@'; $Ozet = '@OZET@'; $Arac = '1.19.6'; $Elektron = '45.8.2'
  function Yazi($s) { [regex]::Unescape($s) }
  $Ad = Yazi 'Ko\u015fum'
  $V = Join-Path $env:USERPROFILE '.kosum'; $K = Join-Path $V 'program'
  $ElDizin = Join-Path $K 'electron'; $Exe = Join-Path $ElDizin 'electron.exe'; $Motor = Join-Path $K 'opencode.exe'
  $Menu = [Environment]::GetFolderPath('Programs'); $Kisayol = Join-Path $Menu "$Ad.lnk"
  $KomutDizin = Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps'; $Komut = Join-Path $KomutDizin 'kosum.cmd'

  # v0.2'nin arka planda calisan ekrani, eski dosyalar yerindeyken kendi komutuyla kapatilir.
  function EskiKapat {
    $Bas = Join-Path $K 'baslat.mjs'
    if ((Test-Path $Motor) -and (Test-Path $Bas)) { $env:BUN_BE_BUN = '1'; try { & $Motor $Bas kapat | Out-Null } catch {} finally { Remove-Item Env:BUN_BE_BUN } }
  }
  # Yalniz bu kurulumdan acilmis surecler kapatilir. Terminal komutu (komut.mjs) disarida tutulur, o yasamali.
  function UygulamaKapat {
    $kok = $K + '\'
    $s = @(Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($kok, [StringComparison]::OrdinalIgnoreCase) -and -not ($_.CommandLine -like '*komut.mjs*') })
    foreach ($p in $s) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }
    if ($s.Count) { Start-Sleep -Milliseconds 800 }
  }

  # Terminaldeki "kosum kaldir" bu betigi "kaldir" sozcuguyle, tek satirlik kurulum KOSUM degiskeniyle cagirir.
  $Kaldir = ($env:KOSUM -eq 'kaldir') -or ($args -contains 'kaldir'); Remove-Item Env:KOSUM -ErrorAction SilentlyContinue
  if ($Kaldir) {
    EskiKapat; UygulamaKapat
    Remove-Item $Kisayol, $Komut -Force -ErrorAction SilentlyContinue
    # "kosum kaldir" programin kendi electron.exe'siyle calisir; o kapanmadan dosyalar silinemez.
    $kok = $K + '\'
    $komutlar = @(Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($kok, [StringComparison]::OrdinalIgnoreCase) -and ($_.CommandLine -like '*komut.mjs*') })
    if ($komutlar.Count) {
      $env:KOSUM_SIL = $K; $env:KOSUM_BEKLE = ($komutlar | ForEach-Object { $_.ProcessId }) -join ','
      Start-Process powershell.exe -WindowStyle Hidden -ArgumentList '-NoProfile -Command "Wait-Process -Id ($env:KOSUM_BEKLE -split '','') -Timeout 60 -ErrorAction SilentlyContinue; Start-Sleep 1; Remove-Item -LiteralPath $env:KOSUM_SIL -Recurse -Force"'
      Remove-Item Env:KOSUM_SIL, Env:KOSUM_BEKLE
      Write-Host (Yazi 'Kald\u0131r\u0131l\u0131yor.'); return
    }
    Remove-Item $K -Recurse -Force -ErrorAction SilentlyContinue
    if (Test-Path $K) { throw (Yazi 'Baz\u0131 dosyalar silinemedi. Ko\u015fum''u kapat\u0131p yeniden dene.') }
    Write-Host (Yazi 'Kald\u0131r\u0131ld\u0131.'); return
  }

  $Mimari = if ($env:PROCESSOR_ARCHITEW6432) { $env:PROCESSOR_ARCHITEW6432 } else { $env:PROCESSOR_ARCHITECTURE }
  $Islemci = Add-Type -PassThru -Namespace Kosum -Name Islemci -MemberDefinition '[DllImport("kernel32.dll")] public static extern bool IsProcessorFeaturePresent(uint f);'
  switch ($Mimari) {
    'ARM64' { $P = 'windows-arm64'; $E = 'win32-arm64' }
    'AMD64' { $E = 'win32-x64'; $P = if ($Islemci::IsProcessorFeaturePresent(40)) { 'windows-x64' } else { 'windows-x64-baseline' } }
    default { throw (Yazi 'Bu bilgisayar desteklenmiyor.') }
  }
  $ElOzet = @{
    'win32-x64' = '995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3'
    'win32-arm64' = '5d12016a128e277d8f765daccd6102ceae349f526b6f77879fb7b75fe8a55e94'
  }
  $Ozetler = @{
    'windows-x64' = 'A82877E213615F8C9A36639F5D95E3C5B6A2E58FC75E04E058A69393FE537C3100B3ED105ABF4E16279B254FC9DEDBD99C22E4B63B043005C9B28630288DA6C6'
    'windows-x64-baseline' = 'A1413DC48DA24AE71B760E1A80FC9065E12947731AD3A23671C86F5A2EAD52E8D214088B8F85A39187CC4B13518C8C0E9158434374A1F38D1BC1E33345313136'
    'windows-arm64' = 'BECD182A1D3DAD0C8372BE5BAE8DD62F731EC06553E44B8FAFDF7446D245324EE8D5F9947861C0325A4C9F8DA6E741AC4290448D1846E8959B3F9404A7B329BF'
  }
  $Tar = Join-Path $env:SystemRoot 'System32\tar.exe'
  if (-not (Test-Path $Tar)) { throw (Yazi 'Windows 10 (1803) ya da daha yeni bir s\u00fcr\u00fcm gerekir.') }
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

  $ElVar = (Test-Path $Exe) -and (Test-Path (Join-Path $ElDizin 'version')) -and ((Get-Content (Join-Path $ElDizin 'version') -Raw).Trim() -eq $Elektron)
  $MotorSurum = Join-Path $K 'opencode-surum'
  $MotorVar = (Test-Path $Motor) -and (Test-Path $MotorSurum) -and ((Get-Content $MotorSurum -Raw).Trim() -eq $Arac)

  $Gerek = 20; if (-not $ElVar) { $Gerek += 340 }; if (-not $MotorVar) { $Gerek += 260 }
  $Bos = [int]((New-Object IO.DriveInfo ([IO.Path]::GetPathRoot($V))).AvailableFreeSpace / 1MB)
  if ($Bos -lt $Gerek) { throw (Yazi "Yer yetmiyor: yakla\u015f\u0131k $Gerek MB gerekiyor, $Bos MB bo\u015f.") }

  New-Item -ItemType Directory -Force $K | Out-Null
  Get-ChildItem $K -Directory -Force -Filter '.kur-*' | Where-Object { $_.LastWriteTime -lt (Get-Date).AddHours(-1) } | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
  # Her sey once programin yaninda hazirlanir: indirme kesilir ya da disk dolarsa calisan kurulum bozulmaz.
  $S = Join-Path $K ('.kur-' + [guid]::NewGuid().ToString('N')); New-Item -ItemType Directory $S | Out-Null

  function Indir($adres, $hedef) {
    $hazir = if ($env:KOSUM_ONBELLEK) { Join-Path $env:KOSUM_ONBELLEK ($adres.Split('/')[-1]) }
    if ($hazir -and (Test-Path $hazir)) { Copy-Item $hazir $hedef } else { Invoke-WebRequest -UseBasicParsing $adres -OutFile $hedef }
  }
  function Denetle($dosya, $turu, $beklenen) {
    if ((Get-FileHash $dosya -Algorithm $turu).Hash -ne $beklenen) { throw (Yazi '\u0130ndirilen dosya beklenenle ayn\u0131 de\u011fil, durduruldu.') }
  }
  # Yol verilmez, klasore girilir: tar.exe Turkce harfli yollari taniyamayabiliyor.
  function Ac($klasor, $dosya) { Push-Location -LiteralPath $klasor; try { & $Tar -xf $dosya } finally { Pop-Location }; if ($LASTEXITCODE) { throw (Yazi 'Paket a\u00e7\u0131lamad\u0131.') } }
  # Eskisi once kenara alinir; yeni yerine gecemezse geri konur.
  function Yerine($ad) {
    $hedef = Join-Path $K $ad; $eski = Join-Path $S "eski-$ad"
    if (Test-Path $hedef) { try { Move-Item $hedef $eski -Force } catch { throw (Yazi 'Ko\u015fum a\u00e7\u0131k oldu\u011fu i\u00e7in g\u00fcncellenemedi. Kapat\u0131p yeniden dene.') } }
    try { Move-Item (Join-Path $S $ad) $hedef } catch { if (Test-Path $eski) { Move-Item $eski $hedef }; throw }
  }

  try {
    $Paket = Join-Path $S 'p.tgz'
    if ($env:KOSUM_PAKET) { Copy-Item $env:KOSUM_PAKET $Paket }
    else { $Yayin = if ($env:KOSUM_YAYIN) { $env:KOSUM_YAYIN } else { 'https://github.com/kaahndemir/kosum/releases' }; Indir "$Yayin/download/$Surum/kosum.tar.gz" $Paket }
    Denetle $Paket 'SHA256' $Ozet
    Ac $S 'p.tgz'
    $B = Join-Path $S 'kosum'

    if (-not $ElVar) {
      Write-Host (Yazi 'Uygulama penceresi indiriliyor (yakla\u015f\u0131k 160 MB)')
      $Z = Join-Path $S 'e.zip'
      Indir "https://github.com/electron/electron/releases/download/v$Elektron/electron-v$Elektron-$E.zip" $Z
      Denetle $Z 'SHA256' $ElOzet[$E]
      New-Item -ItemType Directory (Join-Path $S 'electron') | Out-Null
      Ac (Join-Path $S 'electron') '..\e.zip'; Remove-Item $Z
    }
    if (-not $MotorVar) {
      Write-Host (Yazi "OpenCode $Arac indiriliyor (yakla\u015f\u0131k 60 MB)")
      $A = Join-Path $S 'a.tgz'; Indir "https://registry.npmjs.org/opencode-$P/-/opencode-$P-$Arac.tgz" $A
      Denetle $A 'SHA512' $Ozetler[$P]
      Ac $S 'a.tgz'; Remove-Item $A
      Move-Item (Join-Path $S 'package\bin\opencode.exe') (Join-Path $S 'opencode.exe')
    }

    # Elle calistirildiysa acik pencere kapatilir. Uygulama kendini guncellerken (KOSUM_ACMA=yok) acik kalir.
    EskiKapat
    if ($env:KOSUM_ACMA -ne 'yok') { UygulamaKapat }
    if (-not $ElVar) { Yerine 'electron' }
    if (-not $MotorVar) { Yerine 'opencode.exe' }
    Move-Item (Join-Path $B 'uygulama') (Join-Path $S 'uygulama'); Yerine 'uygulama'
    foreach ($f in 'simge.ico', 'simge.svg', 'kur.ps1', 'surum') { Move-Item (Join-Path $B $f) (Join-Path $K $f) -Force }
    Set-Content -Path $MotorSurum -Value $Arac -Encoding Ascii

    # v0.2 artiklari. Sohbetler (.kosum\ev), jeton ve eski calisma klasoru kalir.
    foreach ($f in 'baslat.mjs', 'kapi.mjs', 'logo-beyaz.svg', 'bilgi.md', 'opencode.json', 'ac.ps1') { Remove-Item (Join-Path $K $f) -Force -ErrorAction SilentlyContinue }
    foreach ($f in (Join-Path $env:USERPROFILE 'kosum.html'), (Join-Path $V 'acik'), (Join-Path $V 'ekran-sir'), (Join-Path $V 'arac.log')) { Remove-Item $f -Force -ErrorAction SilentlyContinue }

    New-Item -ItemType Directory -Force $KomutDizin | Out-Null
    Copy-Item (Join-Path $B 'kosum.cmd') $Komut -Force

    # Kisayol dogrudan electron.exe'yi acar. WScript.Shell Turkce harfli yollari bozuyor ve AppUserModelID yazamiyor,
    # bu yuzden Windows'un kendi arayuzu kullanilir.
    Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text;
public static class KosumKisayol {
  [ComImport, Guid("00021401-0000-0000-C000-000000000046")] class ShellLink {}
  [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("000214F9-0000-0000-C000-000000000046")]
  interface IShellLinkW {
    void GetPath([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder f, int n, IntPtr d, uint fl);
    void GetIDList(out IntPtr p);
    void SetIDList(IntPtr p);
    void GetDescription([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder s, int n);
    void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string s);
    void GetWorkingDirectory([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder s, int n);
    void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string s);
    void GetArguments([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder s, int n);
    void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string s);
    void GetHotkey(out short h);
    void SetHotkey(short h);
    void GetShowCmd(out int c);
    void SetShowCmd(int c);
    void GetIconLocation([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder s, int n, out int i);
    void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string s, int i);
    void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string s, uint r);
    void Resolve(IntPtr h, uint fl);
    void SetPath([MarshalAs(UnmanagedType.LPWStr)] string s);
  }
  [StructLayout(LayoutKind.Sequential, Pack = 4)] struct Anahtar { public Guid fmtid; public uint pid; }
  [StructLayout(LayoutKind.Sequential)] struct Deger { public ushort vt, r1, r2, r3; public IntPtr p; public IntPtr p2; }
  [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("886d8eeb-8cf2-4446-8d02-cdba1dbdcf99")]
  interface IPropertyStore {
    void GetCount(out uint n);
    void GetAt(uint i, out Anahtar a);
    void GetValue(ref Anahtar a, out Deger d);
    void SetValue(ref Anahtar a, ref Deger d);
    void Commit();
  }
  public static void Yaz(string dosya, string hedef, string arg, string calisma, string simge, string kimlik) {
    IShellLinkW l = (IShellLinkW)new ShellLink();
    l.SetPath(hedef); l.SetArguments(arg); l.SetWorkingDirectory(calisma); l.SetIconLocation(simge, 0);
    IPropertyStore o = (IPropertyStore)l;
    Anahtar a = new Anahtar(); a.fmtid = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"); a.pid = 5;
    Deger d = new Deger(); d.vt = 31; d.p = Marshal.StringToCoTaskMemUni(kimlik);
    try { o.SetValue(ref a, ref d); o.Commit(); } finally { Marshal.FreeCoTaskMem(d.p); }
    ((IPersistFile)l).Save(dosya, true);
  }
}
'@
    New-Item -ItemType Directory -Force $Menu | Out-Null
    [KosumKisayol]::Yaz($Kisayol, $Exe, ('"' + (Join-Path $K 'uygulama') + '"'), $env:USERPROFILE, (Join-Path $K 'simge.ico'), 'org.derlem.kosum')

    Write-Host (Yazi "Kuruldu. Ba\u015flat men\u00fcs\u00fcnden `"$Ad`" ile a\u00e7.")
    if ($env:KOSUM_ACMA -ne 'yok') { Start-Process -FilePath $Kisayol }
  } finally { Remove-Item $S -Recurse -Force -ErrorAction SilentlyContinue }
} @args
