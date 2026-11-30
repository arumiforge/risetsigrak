# Audit teknis UI Riset SIGRAK

30 November 2026 · Impeccable 4.12.0 · baseline `c208415`

## Integritas implementasi

**Lulus dengan catatan.** Pembaca punya sistem yang konsisten dengan tugas pengguna. Navigasi bab, daftar isi, tabel, dan formulir lapangan memakai pola serta token yang dapat dikenali. Dua masalah yang mengganggu akses berada pada kerangka pembaca ponsel. Pemeriksaan otomatis menghasilkan 3 anotasi sumber dan 197 anotasi berulang pada HTML hasil build. Tiga keluarga aturan perlu dibaca menurut konteks. Periksa hasil detektor di bawah.

| Dimensi | Skor | Bukti utama |
| --- | ---: | --- |
| Aksesibilitas | 2/4 | Bilah bawah menutupi kontrol yang sedang mendapat fokus keyboard. |
| Performa | 2/4 | Pembaca memuat indeks pencarian dan modul akun sebelum digunakan. Katalog IFP merender lebih dari 15.000 elemen. |
| Tema | 3/4 | Token tema terang dipakai luas. Warna status dan overlay akun masih lokal. |
| Responsivitas | 2/4 | Lebar standar lolos dari 320 sampai 1.440 px. Simulasi teks 200% di layar 320 px memotong header. |
| Integritas implementasi | 3/4 | Pola pembaca konsisten. Status Turnstile belum terhubung ke kesiapan formulir masuk. |
| **Total** | **12/20** | **Cukup. Perbaikan penting diperlukan.** |

Terdapat **6 temuan terverifikasi** dengan 0 P0, 2 P1, 3 P2, dan 1 P3. Utamakan fokus di ponsel dan teks yang diperbesar.

## Cakupan dan metode

- Build memeriksa 40 halaman, 4.977 referensi HTML, serta 1.050 hasil pencarian. Impeccable memindai `src/edge`, `src/site`, dan keluaran `browser/`.
- Chromium melalui Playwright membuka semua 40 bab pada 320 dan 1.440 px. Tujuh tampilan representatif diuji lagi pada 390, 768, dan 1.024 px. Login diuji pada kelima lebar.
- Axe-core 4.14.1 tidak memunculkan pelanggaran dalam 19 pemindaian pada 390 dan 1.440 px, termasuk dialog akun pada 390 px. Pengujian manual menambah navigasi Tab, Escape, pencarian, simulasi teks 200%, dan sentuhan horizontal pada tabel.
- Halaman login produksi dibuka tanpa kredensial. Bagian privat diuji melalui Worker lokal dengan akun uji D1 dan respons Turnstile terkontrol. Angka transfer dan waktu adalah pengukuran Chromium lokal tanpa pembatasan jaringan. Perangkat fisik, pembaca layar, koneksi seluler produksi, dan Siteverify dengan akun produksi belum diperiksa.

## Temuan

### P1 — Bilah bawah menutupi fokus keyboard

**Aksesibilitas.** Pada Chromium 390 × 750 px, navigasi Tab menempatkan fokus sepenuhnya di bawah bilah tetap pada tautan beranda, tautan sumber di bab presensi, kolom tanggal catatan lapangan, dan tautan di halaman simulasi. Pengguna keyboard dapat mencapai kontrol tanpa bisa melihat fokusnya. Properti `scroll-padding-top` yang ada hanya memperhitungkan header. Perhitungkan tinggi bilah bawah dan safe area dalam `scroll-padding-bottom`, lalu uji navigasi Tab dan Shift+Tab pada halaman yang sama. Jalankan `$impeccable adapt`. Lokasi `src/site/static/assets/styles/shell.css:185` dan `src/site/static/assets/styles/base.css:2`. [WCAG 2.2 SC 2.4.11](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html)

### P1 — Header ponsel tidak bisa menampung teks yang diperbesar

**Responsivitas dan aksesibilitas.** Pada viewport visual 320 px, pengaturan ukuran font akar ke 200% membuat lebar dokumen menjadi 502 px. Tepi input pencarian mencapai sekitar x=337 px dan logotipe terpotong. Buat susunan header dapat membungkus atau berpindah baris ketika ruang sempit. Beri input batas relatif terhadap ruang yang tersisa dan periksa hasilnya pada perangkat yang menyediakan pembesaran teks. Jalankan `$impeccable adapt`. Lokasi `src/site/static/assets/styles/shell.css:153`. [WCAG 2.2 SC 1.4.4](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html)

### P2 — Setiap bab memuat aset pencarian dan akun sejak awal

**Performa.** Pada pembacaan beranda lokal, Chromium mencatat 173.144 byte terenkode untuk indeks pencarian dan 84.269 byte untuk modul akun sebelum pengguna membuka fitur itu. Saat mencari “guru”, pembaca menambahkan 262 baris hasil dalam satu input. Siapkan indeks setelah fokus atau niat membuka pencarian, muat dialog akun saat diminta, dan pertahankan tautan akun sebagai cadangan. Batasi hasil awal dengan cara memperluas daftar tanpa menghilangkan jumlah total. Jalankan `$impeccable optimize`. Lokasi `scripts/build_site.py:266`, `src/edge/worker.ts:164`, dan `src/site/static/assets/scripts/reader.js:13`.

### P2 — Katalog IFP merender semua rincian di awal

**Performa.** HTML katalog berukuran 987.319 byte sebelum kompresi dan memuat 15.309 elemen DOM dalam Worker lokal. Ukuran serta jumlah elemen itu menambah kerja saat masuk ke katalog, termasuk untuk pengguna yang hanya mencari satu aktivitas. Uji pemisahan ringkasan dan rincian per konsep atau bagian, dengan direktori awal yang tetap bisa dibaca tanpa JavaScript. Jalankan `$impeccable optimize`. Lokasi `scripts/ifp_library.py:66` dan `scripts/build_site.py:247`.

### P2 — Menekan Masuk sebelum Turnstile siap mengosongkan formulir

**Ketahanan alur login.** Uji lokal mengisi surel dan kode yang valid kemudian menekan **Masuk** tanpa token Turnstile. Tombol menerima klik, server mengembalikan 400, kedua bidang menjadi kosong, dan pesan generik meminta memeriksa ketiga masukan. Hubungkan kesiapan formulir dengan status widget. Beri pesan ketika verifikasi berjalan, gagal, atau kedaluwarsa. Pertahankan surel bila diperlukan dan lanjutkan validasi token di server. Jalankan `$impeccable harden`. Lokasi `src/edge/pages.tsx:39` dan `src/edge/worker.ts:68`.

### P3 — Warna status dan overlay akun belum masuk ke token bersama

**Tema dan pemeliharaan.** Warna merah galat dan warna overlay modal ditetapkan langsung di CSS akun. Tampilan sekarang memakai tema terang yang konsisten. Token semantik untuk status galat dan overlay akan membantu saat komponen dipakai di banyak halaman. Jalankan `$impeccable document`. Lokasi `src/site/static/assets/styles/edge.css:23`, `src/site/static/assets/styles/edge.css:35`, dan `src/site/static/assets/styles/tokens.css:1`.

## Pola dan hasil detektor

- Kerangka yang dibagi oleh seluruh bab menyebarkan masalah bilah bawah dan kontrak pemuatan aset ke seluruh panduan. Perbaikan pada kerangka mengurangi pengulangan.
- Detektor mengulang 42 anotasi font Geist, 114 anotasi padding pada tabel dan daftar isi, dan 41 anotasi aksen border. Chromium melaporkan Liberation Sans sebagai font yang merender judul pada mesin uji. Klaim penggunaan Geist aktual pada mesin tersebut tidak terkonfirmasi. Padding sel tabel terlihat jelas dan tabel dapat digeser. Anotasi border atas panel hasil adalah catatan gaya, tanpa hambatan penggunaan yang terverifikasi. Anotasi mentah itu dikeluarkan dari enam temuan.

## Yang berfungsi

- Pada ukuran teks standar, semua 40 bab muat di lebar 320 dan 1.440 px. Di lebar 320 px, tabel berlebar isi 530 px bisa digeser 234 px dengan sentuhan emulasi tanpa membuat halaman melebar.
- Escape mengembalikan fokus ke pemicu **Daftar bab** dan **Akun** dalam pengujian ponsel. Pemilihan navigasi cepat tetap tersedia saat panel bab terbuka.
- Formulir punya label, fokus terlihat pada kontrol yang tidak tertutup, dan pembaca punya tautan lompat ke isi. Tema terang dan komponen pembaca konsisten di desktop serta ponsel.

## Urutan perbaikan

1. **P1** `$impeccable adapt` untuk fokus keyboard di atas bilah bawah dan header pada teks 200%.
2. **P2** `$impeccable harden` untuk status Turnstile dan pemulihan formulir masuk.
3. **P2** `$impeccable optimize` untuk muatan awal indeks, dialog akun, dan katalog.
4. **P3** `$impeccable document` untuk token warna semantik, lalu `$impeccable polish` setelah perbaikan diuji.

## Audit ulang di Codex Cloud

30 November 2026 · Impeccable 4.12.0 · perbandingan dengan baseline `c208415`

**Integritas implementasi lulus.** Pembaca tetap memakai kerangka, navigasi, dan tema terang yang sama untuk 40 bab. Enam temuan baseline ditangani. Skor teknis berikut didasarkan pada pengamatan Chromium dan pemeriksaan sumber.

| Dimensi | Baseline | Audit ulang | Bukti |
| --- | ---: | ---: | --- |
| Aksesibilitas | 2/4 | 3/4 | Fokus isi tetap terlihat pada 608 langkah Tab dan 608 langkah Shift+Tab di lima tampilan pada tiga konfigurasi. Escape mengembalikan fokus dari panel bab, pencarian, dan dialog akun. Axe-core melaporkan nol pelanggaran pada 21 pemindaian pembaca, login, dan dialog. |
| Performa | 2/4 | 3/4 | Permintaan awal untuk indeks pencarian dan modul akun turun dari sekitar 257 KB transfer gabungan menjadi nol pada pembaca. Kueri “guru” mulai dari 20 dari 262 hasil. HTML awal katalog turun dari 987.319 ke 495.904 byte. DOM katalog statis Chromium turun dari 15.301 ke 4.861 elemen pada pengukuran yang sama. |
| Tema | 3/4 | 3/4 | Teks galat dan overlay dialog kini memakai token semantik di tema terang bersama. |
| Responsivitas | 2/4 | 3/4 | Semua 40 bab muat pada 320 dan 1.440 px pada ukuran standar. Semua bab juga muat pada 320 px dengan ukuran font akar 200%, termasuk logotipe dan input pencarian. |
| Integritas implementasi | 3/4 | 4/4 | Login menunggu token dan memberi status pemuatan, kegagalan, kedaluwarsa, dan percobaan ulang. Server tetap memvalidasi token serta mempertahankan surel pada galat yang sesuai. Rincian IFP tersedia per konsep dan tautan akun tetap membuka halaman akun bila JavaScript dimatikan. |
| **Total** | **12/20** | **16/20** | **Baik.** |

- Detektor menghasilkan tiga anotasi sumber dan 437 anotasi build. Pada kumpulan 40 bab yang setara dengan baseline, jumlah anotasi build tetap 197. Sebanyak 240 anotasi tambahan mengulang pola font dan border pada 120 halaman rincian IFP. Tiga keluarga aturan sama dengan baseline. Pemeriksaan visual meninjau katalog di 320 dan 1.440 px.
- Chromium dengan akun uji D1 pada 320, 390, dan 1.440 px memakai respons widget serta Siteverify terkontrol untuk memeriksa penundaan submit, kegagalan, percobaan ulang, kedaluwarsa, dialog Radix, unduhan arsip R2, dan logout. Worker juga diuji untuk penolakan permintaan tanpa token dan pencabutan sesi.
- Arsip diekstrak dan diuji di Chromium tanpa akses jaringan luar melalui server loopback. Pencarian, filter IFP, unduhan catatan lapangan, dan tautan ke rincian lulus. Jangkar rujukan lama mengantar ke rincian dengan JavaScript dan menyediakan tautan ketika JavaScript dimatikan. Kebijakan Chromium di Cloud memblokir navigasi `file://` langsung. Simulasi ukuran teks memakai CSS. Perangkat fisik dan pembaca layar belum diuji.
