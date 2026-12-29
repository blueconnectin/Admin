# Login terpusat Administrasi
- Layanan publik (pengajuan, surat, RAB, BA, pelacakan) tetap lewat halaman Administrasi asli; tidak ada kewajiban Akun BCI baru.
- ADMIN/STAF dapat membuka Administrasi melalui Akun BCI dan menghubungkan akun asli dengan password yang sudah terdaftar. ADMIN juga wajib admin BCI aktif; STAF mempertahankan batasan asli, termasuk tidak bisa mengakses fungsi admin.
- Token diverifikasi oleh Apps Script terhadap endpoint HTTPS tetap portal; pendaftaran/peningkatan role otomatis dilarang. Mapping satu-ke-satu disimpan secara terpisah saat penghubungan pertama. Sesi asli 8 jam tetap berlaku.
- Admin Administrasi dapat mencabut mapping. Reset password dan penonaktifan membatalkan mapping; login biasa tidak berubah. Logout Akun BCI hanya menutup sesi yang terhubung.
- Rilis: validasi CI, sinkron Apps Script/Worker, uji callback invalid 403 tanpa cookie. Manifest sudah memiliki external_request. Jika perlu jalankan diagnostik owner saja, bukan setup/reset. Aktifkan ADMINISTRASI_SSO_ENABLED=true di production portal setelah pengujian callback dan layanan publik.
