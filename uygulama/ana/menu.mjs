// Menü ve kısayollar. Linux ve Windows'ta menü çubuğu gizlidir ama kısayolları çalışır.
import { Menu } from "electron";
import { MAC, AD } from "./ortak.mjs";

export function menuKur(gonder) {
  const is = (label, accelerator, komut) => ({ label, accelerator, click: () => gonder(komut) });
  const rol = (role, label) => ({ role, label });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(MAC ? [{ label: AD, submenu: [rol("about", AD + " Hakkında"), { type: "separator" }, is("Ayarlar", "CmdOrCtrl+,", "ayarlar"), { type: "separator" }, rol("hide", AD + " Gizle"), rol("hideOthers", "Diğerlerini Gizle"), rol("unhide", "Tümünü Göster"), { type: "separator" }, rol("quit", AD + " Uygulamasından Çık")] }] : []),
    { label: "Dosya", submenu: [is("Yeni sohbet", "CmdOrCtrl+N", "yeni"), is("Sohbet ara", "CmdOrCtrl+K", "ara"), { type: "separator" }, ...(MAC ? [rol("close", "Pencereyi Kapat")] : [is("Ayarlar", "CmdOrCtrl+,", "ayarlar"), rol("quit", "Çık")])] },
    { label: "Düzen", submenu: [rol("undo", "Geri Al"), rol("redo", "Yinele"), { type: "separator" }, rol("cut", "Kes"), rol("copy", "Kopyala"), rol("paste", "Yapıştır"), rol("selectAll", "Tümünü Seç")] },
    { label: "Görünüm", submenu: [is("Kenar çubuğu", "CmdOrCtrl+B", "kenar"), is("Sohbet", "CmdOrCtrl+1", "sohbet"), is("Çeviri", "CmdOrCtrl+2", "ceviri"), { type: "separator" }, rol("zoomIn", "Yakınlaştır"), rol("zoomOut", "Uzaklaştır"), rol("resetZoom", "Gerçek Boyut"), rol("togglefullscreen", "Tam Ekran")] },
    ...(MAC ? [{ label: "Pencere", submenu: [rol("minimize", "Simge Durumuna Küçült"), rol("zoom", "Büyüt"), rol("front", "Tümünü Öne Getir")] }] : []),
  ]));
}
