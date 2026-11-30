# Progres Riset SIGRAK

## 30 November 2026

- Panduan memuat 39 halaman. Pustaka IFP memuat 120 konsep, 1.447 rujukan unik dari tujuh platform, dan 794 lembar kerja. Profil rinci DigiEd tetap tersedia di pustaka.
- Bagian KOSP memuat 38 praktik dari 23 provinsi dan satu indeks 37 dokumen. Catat perbedaan antara praktik yang terbit, materi rujukan, dan usulan adaptasi.
- Instrumen lapangan sudah tersedia sebagai panduan per peran, daftar centang wawancara, uji tugas, dan lembar catatan. V-01 masih menunggu contoh kasus dari narasumber.
- Isi riset dipindah ke `research/`. Templat dan aset ada di `src/site/`. Build memakai Shadcn Studio sebagai acuan tata letak, Hugeicons Free sebagai ikon, dan renderer Python untuk HTML. Keluaran dibuat di `browser/`. Paket referensi desain lokal diabaikan Git.
- Build lokal memeriksa 4.825 referensi HTML dan 1.040 hasil pencarian. Uji Chrome pada desktop 1920 px dan ponsel 320/390 px mencakup navigasi, pencarian, filter IFP, rute KOSP, centang yang tersimpan, dan unduhan catatan. Akses langsung dari `browser/index.html` juga diuji. Seluruh 39 bab diperiksa pada lebar 320, 390, 1.280, dan 1.920 px untuk memastikan paragraf memenuhi area baca dan halaman tidak meluap mendatar.
- Wrangler lulus simulasi deploy. Worker lokal diuji pada root, URL bab, pengalihan URL lama, dan 404 untuk dokumen sumber. Peluncuran produksi menunggu langkah di [panduan deploy](DEPLOYMENT.md).
- [Bab presensi sekolah](../research/chapters/17-sistem-presensi-sekolah.md) menambah perbandingan kertas, web manual, QR, barcode, RFID, dan pengenalan wajah. Bab memuat harga publik, skenario anggaran 100, 300, dan 600 murid, rancangan integrasi, aturan data anak, serta rencana pilot. Harga pemasok dan hasil operasional perlu dikonfirmasi pada sekolah yang ikut pilot.
- Build dan pemeriksaan ulang lulus untuk 40 halaman, 4.977 referensi HTML, dan 1.050 hasil pencarian. Seluruh 30 nilai tabel biaya cocok dengan rumus. Chromium melalui server lokal memeriksa tautan beranda, pencarian presensi RFID, daftar isi, dan lebar tabel di 320, 390, 1.280, serta 1.920 px. Menu ponsel dan tautan ke bagian anggaran berfungsi di dua lebar ponsel.

- Worker beralih ke Hono dengan login React dan Turnstile serta dialog akun Radix. D1 menyimpan akun serta sesi. R2 menyimpan arsip luring per rilis. GitHub Actions menjalankan build dan uji pada PR, lalu deploy otomatis dari `main` setelah konfigurasi produksi diaktifkan.
- Build 40 halaman, pemeriksaan tipe, migrasi dan pengelolaan akun D1 lokal, integritas ZIP, serta simulasi paket Wrangler lulus. Uji Worker dengan balasan Siteverify terkontrol mencakup batas login, pencabutan sesi, unduhan R2 dan rute lama. Chromium menguji formulir, dialog dan logout di 320, 390, 1.280 dan 1.920 px. Panggilan Siteverify langsung dari Worker lokal mengalami putus koneksi. Uji Turnstile sungguhan masih menunggu URL produksi. [Tutorial deploy](DEPLOYMENT.md)
- Tutorial menempatkan deploy dan undangan akun dari GitHub Actions sebagai alur produksi. Workflow akun hanya berjalan dari `main`. Pemeriksaan YAML dan sintaks shell lulus. Uji D1 sementara memverifikasi hash, penggantian kode, pencabutan sesi, dan keluaran grant yang tidak mencetak kode. Build dan simulasi deploy ulang lulus. [Tutorial deploy](DEPLOYMENT.md)

Catat perubahan baru per tanggal beserta hasil pemeriksaan aktual. Riwayat tahapan riset tetap tersedia pada [naskah riwayat](../research/chapters/riwayat-riset.md).
