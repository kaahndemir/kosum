@echo off
rem Kosum'u Windows'ta acar. Dosya yalniz ASCII harf kullanir.
setlocal
set "K=%USERPROFILE%\.kosum\program"
rem Surumu kurulum betigi doldurur.
set "E=%K%\electron-@ELEKTRON@\electron.exe"
set "NODE_OPTIONS="
set "ELECTRON_RUN_AS_NODE="
for %%A in (sor cevir guncelle surum kaldir yardim -h --help --yardim -v --version --surum) do if /i "%~1"=="%%A" goto komut
start "" "%E%" "%K%\uygulama" %*
exit /b 0
:komut
set "ELECTRON_RUN_AS_NODE=1"
rem Tek satir: "kaldir" bu dosyayi da siler.
"%E%" "%K%\uygulama\komut\komut.mjs" %* & call exit /b %%errorlevel%%
