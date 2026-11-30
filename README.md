# Riset SIGRAK

Panduan interaktif untuk menelaah kebutuhan guru, kepala sekolah, dan pengawas SD/MI di Indonesia. Panduan mencakup riset pasar, rancangan alur SIGRAK, pustaka permainan IFP, praktik KOSP, dan instrumen riset lapangan.

## Terbitkan panduan

Siapkan Cloudflare dan GitHub melalui dashboard. GitHub Actions membangun panduan, menjalankan migrasi, mengunggah arsip, menerbitkan Worker, dan menyediakan workflow undangan akun. [Tutorial deploy tanpa instalasi lokal](docs/DEPLOYMENT.md)

## Pengembangan lokal opsional

Gunakan Node.js 24 dan Python 3.12. Dari akar repo:

```sh
npm ci
python -m pip install --requirement requirements.txt
npm run build
npm run db:local
npm run account -- grant operator@example.com --local
npm run dev
```

Buka alamat loopback dari Wrangler dan masuk dengan kode yang dicetak perintah `grant`. Untuk membaca hasil lokal secara luring, buka `browser/index.html`. `npm run check` mengulang pemeriksaan keluaran build. Lihat tutorial penyiapan D1, R2, Turnstile, dan deploy otomatis. [Panduan Cloudflare Workers](docs/DEPLOYMENT.md)

## Struktur repo

| Folder | Isi |
| --- | --- |
| `research/chapters/` | Laporan bertahap, keputusan awal, dan rancangan SIGRAK |
| `research/catalog/` | Pustaka IFP, pemetaan mekanik, dan rancangan bukti belajar |
| `research/platforms/` | Profil dan telaah situs sumber |
| `research/curriculum/` | Kebijakan, inovasi, dan praktik KSP/KOSP |
| `research/fieldwork/` | Panduan kunjungan, wawancara, observasi, dan lembar catatan |
| `research/data/` | Data terstruktur untuk katalog dan kasus KOSP |
| `research/notes/` | Catatan riset yang dipakai di repo |
| `src/site/` | Manifest bab, templat HTML, gaya, skrip browser, dan aset publik |
| `scripts/` | Pembangun, perender data IFP, pemeriksaan HTML, dan perakit ikon |
| `docs/` | Konteks, progres, tugas, dan panduan deploy |
| `src/edge/` | Worker Hono, autentikasi, dan komponen React |
| `migrations/` | Skema akun dan sesi D1 |
| `browser/` | Aset panduan dan salinan HTML yang bisa dibaca luring |

Edit sumber di `research/` atau `src/site/`. Daftarkan bab baru, urutan, serta skripnya di [manifest halaman](src/site/pages.json). Build akan merender Markdown sebagai HTML dan memeriksa tautan halaman, jangkar, serta berkas keluaran. Bagian isi panduan tetap dapat dibaca ketika JavaScript dimatikan. Pencarian, filter, simulasi, dan formulir interaktif menggunakan JavaScript lokal.

Antarmuka statis mengadaptasi pola [Shadcn Studio](https://github.com/shadcnstudio/shadcn-studio). Kontrol akun memakai Radix Dialog. Ikon pembaca dan login berasal dari [Hugeicons Free](https://github.com/hugeicons/hugeicons). Aset referensi desain yang tersedia di folder lokal bersifat opsional.

## Lanjutkan dari sesi cloud

Mulai dari [AGENTS.md](AGENTS.md), [konteks riset](docs/CONTEXT.md), [progres](docs/PROGRESS.md), dan [daftar tugas](docs/TASKS.md). Skill [riset-sigrak](.agents/skills/riset-sigrak/SKILL.md) menjelaskan alur agen saat mengubah isi, UI, dan build. Untuk langkah publikasi, lihat [panduan deploy](docs/DEPLOYMENT.md).

Dokumen pengelolaan ada di GitHub dan berada di luar paket web. Repo GitHub dapat dibaca publik, jadi simpan data peserta dan catatan mentah di tempat penyimpanan lokal yang sesuai.
