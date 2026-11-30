# Panduan agen Riset SIGRAK

- Baca [README](README.md), [konteks](docs/CONTEXT.md), [progres](docs/PROGRESS.md), dan [tugas](docs/TASKS.md) sebelum melanjutkan sesi.
- Gunakan skill [riset-sigrak](.agents/skills/riset-sigrak/SKILL.md) untuk perubahan isi, katalog, antarmuka, atau build. Gunakan [panduan deploy](docs/DEPLOYMENT.md) saat mengerjakan Cloudflare.
- Repo ini menyimpan panduan riset mandiri. Repo aplikasi sumber `arumiforge/sigrak` dipakai untuk membaca rancangan.
- Sunting sumber, lalu bangun ulang dengan `npm run build`. Direktori `browser/` berasal dari build. Referensi desain lokal dan isian lapangan mentah disimpan di luar Git.
- Worker Hono, halaman React, dan autentikasi berada di `src/edge/`. Untuk perubahan runtime, jalankan `npm run check:types`, `npm run check:edge`, dan `npm run deploy:check` setelah build.
- Jaga bahasa Indonesia yang lugas, tema terang, navigasi ponsel, daftar isi kanan di desktop, dan paragraf selebar area baca. Pertahankan tautan bab dan jangkar yang sudah menjadi rujukan.
- Catat hasil pemeriksaan yang benar-benar dijalankan dan perbarui status tugas yang terpengaruh sebelum serah terima.
