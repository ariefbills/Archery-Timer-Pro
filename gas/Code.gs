/**
 * ArcheryClock Pro — World Archery Competition Timer
 * Google Apps Script Web App Server-side Script
 *
 * CARA DEPLOY KE GOOGLE APPS SCRIPT (GAS):
 * 1. Buka https://script.google.com dan buat "New project" ("Project baru").
 * 2. Beri nama project, misal: "ArcheryClock Pro".
 * 3. Hapus isi file default 'Code.gs' dan ganti dengan seluruh isi file ini.
 * 4. Buat file HTML baru dengan klik tombol (+) di samping Files > pilih "HTML".
 * 5. Beri nama file: "index" (GAS otomatis menjadikannya index.html).
 * 6. Buka file 'gas/index.html' (atau salin dari index.html GAS), lalu paste ke file 'index' di GAS.
 * 7. Klik tombol "Deploy" (di kanan atas) > pilih "New deployment".
 * 8. Pada ikon roda gigi (Select type), pilih "Web app".
 * 9. Konfigurasi:
 *    - Description: ArcheryClock Pro v1
 *    - Execute as: Me (email Anda)
 *    - Who has access: Anyone (Semua orang)
 * 10. Klik "Deploy", izinkan akses jika diminta, lalu salin "Web app URL".
 * 11. Buka URL tersebut di browser Laptop, Tablet, TV Digital, atau HP Anda!
 */

function doGet(e) {
  var template = HtmlService.createTemplateFromFile('index');
  return template.evaluate()
    .setTitle('ArcheryClock Pro — World Archery Timer')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no');
}

/**
 * Helper untuk menyisipkan file HTML tambahan jika diperlukan
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}
