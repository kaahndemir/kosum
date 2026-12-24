# Turkce harfli bir Windows hesabi acar, Kosum'u o hesapta kurup dener. Yalniz gecici sinav makinesinde calisir.
$ErrorActionPreference = 'Stop'; if ($env:CI -ne 'true') { throw 'Yalniz CI' }
$Ad = [regex]::Unescape('\u015eeyma I\u015f\u0131k'); $Repo = (Resolve-Path "$PSScriptRoot\..").Path; $Node = (Get-Command node).Source
$Sifre = ConvertTo-SecureString ('Aa1!' + [guid]::NewGuid().ToString('N')) -AsPlainText -Force
New-LocalUser -Name $Ad -Password $Sifre | Out-Null; Add-LocalGroupMember -SID S-1-5-32-545 -Member $Ad
$Is = 'C:\kosum-sinav'; New-Item -ItemType Directory -Force $Is | Out-Null; Copy-Item "$Repo\cikti", "$Repo\deneme", "$Repo\sunucu" $Is -Recurse; icacls $Is /grant '*S-1-5-32-545:(OI)(CI)M' /T /Q | Out-Null
@"
`$env:CI = 'true'; `$env:KOSUM_ACMA = 'yok'; `$env:KOSUM_PAKET = '$Is\cikti\kosum.tar.gz'
`$env:APPDATA = "`$env:USERPROFILE\AppData\Roaming"; `$env:LOCALAPPDATA = "`$env:USERPROFILE\AppData\Local"
`$env:TEMP = "`$env:LOCALAPPDATA\Temp"; `$env:TMP = `$env:TEMP
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Write-Output `$env:USERPROFILE
Get-Content -Raw $Is\cikti\kur.ps1 | iex
& '$Node' $Is\deneme\kurulum.mjs; `$a = `$LASTEXITCODE
& '$Node' $Is\deneme\kurulum.mjs ustune; Set-Content $Is\kod.txt "`$a `$LASTEXITCODE"
"@ | Set-Content "$Is\calis.ps1" -Encoding Ascii
$Kimlik = New-Object System.Management.Automation.PSCredential("$env:COMPUTERNAME\$Ad", $Sifre)
$P = Start-Process powershell -Credential $Kimlik -LoadUserProfile -WorkingDirectory $Is -PassThru -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File $Is\calis.ps1" -RedirectStandardOutput "$Is\cikti.txt" -RedirectStandardError "$Is\hata.txt"
if (-not $P.WaitForExit(600000)) { Write-Output 'KALDI  10 dakikada bitmedi'; taskkill /PID $P.Id /T /F | Out-Null }
Get-Content "$Is\cikti.txt" -Encoding UTF8; Get-Content "$Is\hata.txt" -Encoding UTF8
if ((Get-Content "$Is\kod.txt" -ErrorAction SilentlyContinue) -ne '0 0') { Write-Output 'KALDI'; exit 1 }
