# Panduan agen Riset SIGRAK

- Baca [README](README.md), [konteks](docs/CONTEXT.md), [progres](docs/PROGRESS.md), dan [tugas](docs/TASKS.md) sebelum melanjutkan sesi.
- Gunakan skill [riset-sigrak](.agents/skills/riset-sigrak/SKILL.md) untuk perubahan isi, katalog, antarmuka, atau build. Gunakan [panduan deploy](docs/DEPLOYMENT.md) saat mengerjakan Cloudflare.
- Repo ini menyimpan panduan riset mandiri. Repo aplikasi sumber `arumiforge/sigrak` dipakai untuk membaca rancangan.
- Sunting sumber, lalu bangun ulang dengan `npm run build`. Direktori `browser/` berasal dari build. Referensi desain lokal dan isian lapangan mentah disimpan di luar Git.
- Worker Hono, halaman React, dan autentikasi berada di `src/edge/`. Untuk perubahan runtime, jalankan `npm run check:types`, `npm run check:edge`, dan `npm run deploy:check` setelah build.
- Jaga bahasa Indonesia yang lugas, tema terang, navigasi ponsel, daftar isi kanan di desktop, dan paragraf selebar area baca. Pertahankan tautan bab dan jangkar yang sudah menjadi rujukan.
- Catat hasil pemeriksaan yang benar-benar dijalankan dan perbarui status tugas yang terpengaruh sebelum serah terima.

## Cara kerja sesi cloud

- Untuk repo `arumiforge/risetsigrak`, jalankan implementasi, build, audit, dan uji browser di Codex Cloud. Gunakan GitHub Actions untuk CI dan deploy. Jalankan detektor Impeccable langsung dari workspace cloud setelah mengubah UI.
- Manfaatkan kapasitas cloud yang tersedia. Sesuaikan paralelisme build dan pengujian dengan jatah vCPU serta RAM efektif pada sesi itu. Gunakan subagen paralel jika tersedia dan pekerjaannya independen. Tetapkan berkas atau modul yang berbeda untuk tiap subagen agar perubahan dapat digabungkan tanpa tabrakan. Agen utama menyatukan hasil dan menjalankan pemeriksaan akhir.
- Tangani pekerjaan yang diminta sampai hasilnya terverifikasi. Buat PR, gabungkan, dan pantau deploy ketika termasuk ruang lingkup permintaan. Jika pengujian memerlukan login pengguna, kredensial, atau narasumber, selesaikan pemeriksaan yang masih bisa dijalankan dan catat bukti yang belum tersedia di `docs/TASKS.md`. Simpan kredensial di pengelola rahasia dan isian narasumber di luar Git.
