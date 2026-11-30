---
name: riset-sigrak
description: Kerjakan dan lanjutkan panduan riset SIGRAK di repo risetsigrak. Gunakan saat memperbarui laporan pasar, situs sumber, pustaka permainan IFP, praktik KSP atau KOSP, instrumen wawancara, antarmuka statis, build, GitHub Actions, deploy Cloudflare Workers, atau serah terima lintas sesi.
---

# Riset SIGRAK

1. Baca `README.md`, `docs/CONTEXT.md`, `docs/PROGRESS.md`, dan `docs/TASKS.md` dari akar repo. Periksa `git status --short` dan pakai permintaan terbaru sebagai ruang lingkup kerja.
2. Pilih sumber sesuai jenis perubahan.
   - Riset dan naskah halaman ada di `research/`. Daftarkan halaman dan skrip fitur di `src/site/pages.json`. Gunakan tautan relatif antarnaskah agar build dapat mengarahkannya ke HTML.
   - Data IFP dan KOSP ada di `research/data/`. Pertahankan ID, rujukan, dan perbedaan antara konsep, variasi, bukti pembelajaran, dan usulan adaptasi. Baca halaman sumber terkait sebelum menambahkan klaim.
   - Templat, gaya, ikon, dan perilaku halaman ada di `src/site/` dan `scripts/icons.mjs`. Gunakan pola Shadcn Studio dan Hugeicons Free yang sudah ada. Simpan gaya atau skrip khusus bersama jenis fiturnya.
   - Worker Hono, halaman React dan kontrol akun Radix berada di `src/edge/`. Migrasi akun dan sesi D1 ada di `migrations/`.
   - Prosedur CI dan Worker ada di `docs/DEPLOYMENT.md`.
3. Tandai status klaim berdasarkan sumber. Untuk situs, aturan, dan praktik sekolah yang dapat berubah, cek sumber resmi atau primer dan catat tanggal pemeriksaan. Kutip dokumen publik yang relevan dan beri label pada interpretasi. Saat menguji lapangan, pisahkan cerita, perkiraan, artefak anonim, dan pengamatan. Simpan isian narasumber di luar Git.
4. Buat keluaran mandiri dengan `npm run build`. Periksa bab yang berubah dan alur pembaca yang terkena dampak. Untuk UI, uji desktop dan ponsel. Untuk Worker, jalankan `npm run check:types`, `npm run check:edge`, dan `npm run deploy:check`. GitHub menyimpan sumber serta konfigurasi. Worker menyajikan keluaran `browser/` setelah pemeriksaan sesi.
5. Perbarui `docs/PROGRESS.md` dengan hasil aktual dan `docs/TASKS.md` dengan langkah yang masih terbuka. Catat kebutuhan keputusan pengguna dengan pertanyaan yang menyebutkan peran, kejadian, atau pilihan yang konkret.
