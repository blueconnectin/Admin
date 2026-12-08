# Administrasi BCI

Fondasi Administrasi PT Blue Connect Indonesia. Tahap ini menyiapkan sinkronisasi GitHub → Apps Script dan koneksi Sheets. Belum ada frontend, akun aplikasi, endpoint publik, penerbitan nomor surat, atau pengiriman surat otomatis.

## Sambungkan Apps Script

1. Pada akun Google pemilik proyek Administrasi, aktifkan Google Apps Script API melalui https://script.google.com/home/usersettings.
2. Repository Settings → Secrets and variables → Actions: tambahkan `APPS_SCRIPT_ID` dan `CLASPRC_JSON`.
3. `APPS_SCRIPT_ID` diisi Script ID Administrasi yang disalin dari Setelan proyek. `CLASPRC_JSON` diisi seluruh JSON file `.clasprc.json` setelah `clasp login` dengan akun yang memiliki akses proyek. Kredensial HR boleh digunakan hanya bila akun yang sama memiliki akses ke proyek Administrasi. Jangan masukkan kredensial dalam kode, issue, atau chat.
4. Actions → Sync Administrasi Apps Script → Run workflow. Periksa bahwa Protect existing Apps Script source dan Push source to Apps Script berhasil (bukan skipped). Jika secrets belum diatur, sinkronisasi dilewati dengan notice.
5. Apps Script → Setelan proyek → Properti skrip: tambahkan `SPREADSHEET_ID`, berisi ID Sheets Administrasi. Identifier koneksi tidak dimasukkan dalam kode publik.
6. Jalankan `testAdminConnection` di editor pemilik, setujui izin Google jika diminta. Fungsi ini hanya memeriksa koneksi.
7. Jalankan `setupAdmin` untuk membuat tab `ADM_SuratMasuk`, `ADM_SuratKeluar`, `ADM_Arsip`, `ADM_Kategori`, dan `ADM_Audit`. Data/tab lain tidak dihapus. Header yang berbeda menghentikan proses sebelum ada perubahan. Menjalankan setup kembali tidak menghapus atau menggandakan data.

Workflow hanya menyinkronkan kode, belum melakukan deployment Web App. Pemeriksaan awal menolak menimpa kode Apps Script lain yang belum dikelola repository ini. Kesalahan akses dilaporkan dengan kode diagnostik tetap tanpa mencetak kredensial, Script ID, atau respons Google mentah.

## Tahap selanjutnya

Konfirmasi kebutuhan surat masuk/keluar, arsip, dan format nomor surat; desain visual sebelum implementasi. Login independen, frontend Cloudflare, penyimpanan Drive privat, serta aktivasi kartu Administrasi di BCI Mobile disiapkan setelah koneksi ini berhasil. Kartu Mobile tetap Segera hadir pada tahap fondasi.

## Pengujian

`npm test`: koneksi hanya baca, setup berulang, pelestarian data lama, penolakan header tidak sesuai, pemeriksaan pemilik, dan pelepasan lock. Pengujian memakai data in-memory dan tidak mengubah spreadsheet produksi.
