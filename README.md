# BCI Administrasi

Aplikasi surat masuk, surat keluar, dan arsip PT Blue Connect Indonesia. Tampilan mengikuti desain biru keabu-abuan yang disetujui: sidebar desktop dan empat tab mobile. Data ilustrasi tidak dimasukkan ke produksi.

## Fitur tahap awal

- Pencatatan dan perubahan surat masuk/keluar: nomor, tanggal, asal/tujuan, perihal, kategori, status, tautan lampiran.
- Pencarian surat, filter jenis, ringkasan bulanan dan arsip berdasarkan kategori.
- Arsip dokumen Drive dengan referensi surat opsional.
- Master kategori aktif/nonaktif dan akun admin/staf.
- Nomor surat diisi manual sesuai dokumen perusahaan; format otomatis belum diatur.

Lampiran tahap ini menggunakan tautan file Google Drive/Docs. Izin asli tidak diubah dan belum ada unggah berkas langsung. Aplikasi mencatat surat; tidak membuat isi surat, mengirim email, atau menandai surat terkirim secara otomatis.

## Backend dan data

Actions secrets `APPS_SCRIPT_ID` dan `CLASPRC_JSON` sudah digunakan oleh workflow Sync Administrasi Apps Script. Script Property `SPREADSHEET_ID` menunjuk Sheets Administrasi. `testAdminConnection` memeriksa koneksi dan `setupAdmin` menyiapkan tab ADM tanpa menghapus tab lain.

Setiap push kode main memeriksa sumber tujuan, menyinkronkan Apps Script, memperbarui satu deployment BCI Administrasi managed backend, lalu memverifikasi penolakan data tanpa sesi. Deployment executeAs USER_DEPLOYING dan access ANYONE_ANONYMOUS hanya untuk transport Cloudflare; semua data doPost wajib melalui sesi akun Administrasi. doGet tidak menyajikan data.

Password diturunkan di edge dengan PBKDF2 SHA256, salt unik, dan pepper backend. Sesi disimpan sebagai hash dengan masa 8 jam. Browser menerima cookie HttpOnly Secure SameSite=Lax. Reset password/nonaktif mencabut sesi lama. Percobaan login dibatasi. Staf tidak dapat mengelola akun atau kategori; server menentukan role, bukan klien.

## Cloudflare Worker

Hubungkan blueconnectin/Admin, branch main:

- Worker name `bci-administrasi`
- Root directory `/`
- Build command `npm run build`
- Deploy command `npx wrangler deploy --config wrangler.jsonc`

Entry Worker `worker/index.js` melayani /api/admin sebelum assets web. Tambahkan Secret runtime `ADMIN_APPS_SCRIPT_URL` dengan URL /exec dari Apps Script → Terapkan → Kelola deployment → BCI Administrasi managed backend. Jangan masukkan URL ke kode publik atau build variables. Tambahkan custom domain `administrasi.blueconnect.id`.

Alternatif Pages: build npm run build, output web, Functions tersedia di functions/api/admin.js.

## Admin pertama

Jalankan `prepareAdminSetup` di editor Apps Script dengan akun pemilik. Salin kode privat dari Log eksekusi (15 menit, sekali pakai) ke frontend → Siapkan akun admin. Setelah itu login dengan email/password, tanpa kode preview. Jangan kirim kode atau password ke chat/repository. Avatar → Kelola akun untuk membuat staf, reset password, dan menonaktifkan akun.

## BCI Mobile

Gateway /administrasi/ mengarah ke domain tetap administrasi.blueconnect.id, memakai manifest BCI Mobile dan cookie terpisah dengan Path=/administrasi/. Tidak menerima cookie atau token aplikasi lain. Sebelum domain/secret selesai, kartu menampilkan halaman koneksi belum tersedia.

## Validasi

npm test menguji idempotensi pencatatan, konflik revisi, nomor ganda, kategori, tautan Drive, akun dan sesi, same-origin edge, dan Worker routing. npm run build mengekspor frontend tanpa identifier koneksi pribadi. Pengujian memakai data in-memory, tanpa mengubah surat produksi.
