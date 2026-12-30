# Standar UI/UX BCI Administrasi

Prinsip berikut menjaga identitas biru yang sudah ada, mengurangi kepadatan visual, dan memudahkan layanan publik serta pengelolaan administrasi. Tidak mengubah hak akses, data, aturan bisnis, atau struktur backend.

| Prinsip | Penerapan |
| --- | --- |
| Hierarki visual | Judul, aksi utama, ringkasan, lalu rincian. Logo dan warna identitas asli dipertahankan. |
| Spasi kelipatan 4 px | Variabel spasi konsisten untuk kontainer, kontrol, baris, dan panel. |
| Skala tipografi | Ukuran 12/14/16/20/28/32 px sesuai peran informasi, disesuaikan pada layar kecil. |
| Warna semantik | Badge dan status berlabel: biru/informasi, hijau/sukses, jingga/perhatian, merah/gagal, abu/netral. |
| Area sentuh | Kontrol utama minimal 44 px, navigasi bawah pada ponsel. |
| Mikrointeraksi | Transisi pendek dan fokus jelas, tanpa animasi dekoratif; hormati reduced motion. |
| Progressive disclosure | Filter lanjutan dalam panel yang dapat dibuka, pencarian dan ekspor tetap langsung terlihat. |
| Konsistensi | Tombol, tabel, panel, dan status mengikuti pola yang sama pada halaman publik dan admin. |
| Aksesibilitas | Label kontrol, aria-current, aria-pressed, aria-busy, pesan status dan outline fokus; status bukan warna saja. |
| Pencegahan kesalahan | Validasi form asli dipertahankan, cegah klik berulang saat pengiriman, percobaan ulang menggunakan identitas permintaan yang sama. |
| Efisiensi alur | Pencarian, filter, navigasi, pagination dan ekspor tetap berfungsi tanpa menambah langkah wajib. |
| Status pemuatan/kosong/gagal | Jangan menampilkan nol atau kosong sebelum data datang; kegagalan punya pesan dan pilihan coba lagi. |

Checklist tiap rilis UI: ukuran 360/390/768/1440 px tanpa overflow halaman; fokus keyboard dan reduced motion; layanan publik, login admin, daftar surat, filter, arsip, dan ekspor memakai data sintetis; tidak menambah akses atau menghilangkan validasi.

## Arah visual premium
Header dan ikhtisar biru pekat dari palet asli BCI Administrasi, area kerja abu-biru terang, satu kartu layanan yang rapi, ringkasan asli yang diberi hierarki, bukan statistik baru. Pada ponsel, satu metrik utama dan dua metrik pendamping dengan navigasi tetap terjangkau.
