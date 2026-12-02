# Jalankan dan deploy Riset SIGRAK di Cloudflare Workers

Hono menjalankan aplikasi di edge. Worker memeriksa sesi untuk mengakses akun dan arsip, serta untuk membaca panduan saat login diwajibkan. React merender halaman masuk dan akun. Kontrol akun di pembaca memakai Radix Dialog, pola komponen Shadcn Studio, dan Hugeicons. D1 menyimpan akun, sesi, dan pengaturan akses. R2 menyimpan ZIP panduan luring. Login menerima kode undangan atau kata sandi pengguna dan memvalidasi Turnstile di server saat diaktifkan.

Build, tes, deploy, dan pengelolaan akun produksi bisa dijalankan dari GitHub Actions. Lakukan penyiapan awal melalui dashboard Cloudflare dan GitHub.

## 1. Siapkan sumber daya Cloudflare

1. Masuk ke akun Cloudflare tujuan. Ambil **Account ID** dari **Workers & Pages** atau daftar akun.
2. Buka **Workers & Pages → D1 → Create database**. Buat database bernama `risetsigrak` dan salin **Database ID**. Workflow akan menerapkan migrasi.
3. Buka **R2 Object Storage → Create bucket**. Buat bucket `risetsigrak-releases`. Biarkan akses publik `r2.dev` dan custom domain bucket nonaktif. Worker akan membaca arsip melalui binding `RELEASES`.
4. Tentukan satu hostname untuk panduan. Untuk penyiapan awal, aktifkan subdomain akun `workers.dev` di **Workers & Pages** dan gunakan `risetsigrak.<subdomain-akun>.workers.dev`. Jika memakai domain sendiri, pilih hostname pada zone Cloudflare milik akun yang sama. Konfigurasi deploy mendaftarkannya sebagai **Custom Domain Worker**.
5. Buka **Turnstile → Add widget**, pilih mode **Managed**, dan daftarkan hostname langkah 4. Salin **Site Key** serta **Secret Key**. Masukkan hostname saja, tanpa `https://` atau path.
6. Di **My Profile → API Tokens → Create Token**, buat token khusus akun tujuan. Beri izin akun **Workers Scripts: Edit**, **D1: Edit**, dan **Workers R2 Storage: Edit**. Untuk Custom Domain, siapkan juga izin zona yang diperlukan Wrangler untuk membaca zone dan mengelola rute Workers pada zone tujuan. Simpan nilai token di pengelola rahasia.

Rujukan pengaturan Cloudflare. [GitHub Actions](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/) · [Token API](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/) · [Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) · [Hostname Turnstile](https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/)

## 2. Isi kredensial dan aktifkan deploy GitHub

Di repositori GitHub, buka **Settings → Secrets and variables → Actions**. Isi semua nilai berikut. Aktifkan variabel deploy terakhir.

| Nama | Tempat | Isi |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | Secrets | Token Cloudflare dengan izin deploy, D1, dan R2. |
| `TURNSTILE_SECRET_KEY` | Secrets | Secret Key dari widget Turnstile. |
| `CLOUDFLARE_ACCOUNT_ID` | Variables atau Secrets | ID akun Cloudflare. |
| `CLOUDFLARE_D1_DATABASE_ID` | Variables opsional | Mengganti UUID database D1 produksi. |
| `CLOUDFLARE_PUBLIC_HOSTNAME` | Variables opsional | Mengganti hostname aplikasi yang didaftarkan di Turnstile. |
| `TURNSTILE_SITE_KEY` | Variables opsional | Mengganti Site Key publik widget Turnstile. |
| `CLOUDFLARE_DEPLOY_ENABLED` | Variables | `true` untuk mengaktifkan deploy otomatis ketika `main` berubah. |

Produksi SIGRAK memakai default yang diverifikasi di akun Cloudflare untuk ketiga variabel opsional tersebut. Saat memindahkan aplikasi ke akun atau hostname lain, perbarui variabel yang berubah dan gunakan Secret Key dari widget tujuan. [Konfigurasi produksi](../scripts/production-defaults.json)

Push atau merge ke `main` memicu workflow **Build panduan**. Untuk mencoba deploy sekali setelah mengisi kredensial, pilih **Actions → Build panduan → Run workflow → main**, lalu centang **Deploy ke Cloudflare Workers**. Job build menjalankan pemeriksaan pada PR dan `main`. Job deploy berjalan setelah build lulus pada `main` dengan opsi deploy manual dipilih atau deploy otomatis diaktifkan untuk push. Publikasi memakai artefak yang lulus CI.

Setiap deploy membuat konfigurasi sementara, menerapkan migrasi D1, mengunggah ZIP ke `panduan/<SHA-commit>.zip`, lalu menerbitkan Worker dengan Secret Key Turnstile. Kunci verifikasi diperiksa di server dan hanya menerima hostname produksi serta aksi `login`. Kredensial Cloudflare dipakai GitHub Actions untuk publikasi. Login pengguna berlangsung di aplikasi tanpa Cloudflare Access. [Validasi Turnstile](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/) · [Migrasi D1](https://developers.cloudflare.com/d1/reference/migrations/) · [Akses R2 dari Worker](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/)

## 3. Undang pengguna pertama dari GitHub

Setelah deploy pertama lulus, buat kode akses acak 64 karakter dari himpunan `0123456789abcdef` menggunakan pengelola kata sandi. Jika generatornya tidak mendukung himpunan karakter tersebut, buka konsol DevTools pada halaman GitHub yang Anda gunakan dan jalankan satu ekspresi berikut. Simpan hasilnya di pengelola kata sandi.

```js
Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, "0")).join("")
```

1. Di **Settings → Secrets and variables → Actions**, tambahkan secret `SIGRAK_ACCOUNT_EMAIL` berisi surel pengguna dan secret `SIGRAK_INVITE_CODE` berisi kode acak tadi.
2. Di **Actions → Kelola akun SIGRAK → Run workflow**, pilih cabang `main` dan aksi `grant`. Centang **administrator** untuk memberi akun wewenang mengubah pengaturan akses dan Turnstile. Workflow memakai token Cloudflare dan database D1 dari langkah 2. Workflow menyimpan hash kode di D1.
3. Setelah job lulus, hapus kedua secret sementara. Sampaikan kode kepada pengguna lewat kanal pribadi. Pengguna masuk dengan surel dan kode tersebut. Sesi berakhir setelah delapan jam atau ketika pengguna keluar.

Untuk memulihkan kata sandi, ulangi `grant` dengan kode acak baru dan gunakan surel undangan sebagai `SIGRAK_ACCOUNT_EMAIL`. Akun masuk dengan nama pengguna yang sedang berlaku dan kode baru. Untuk mencabut akses, isi `SIGRAK_ACCOUNT_EMAIL`, pilih aksi `revoke`, lalu hapus secret sementara setelah job lulus. Pemulihan dan pencabutan akses mengakhiri sesi yang sedang aktif. Pencabutan juga menghapus peran administrator. Siapkan pasangan secret untuk satu pengguna setiap kali dan tunggu job selesai sebelum menggantinya untuk pengguna lain. [Workflow akun](../.github/workflows/accounts.yml) · [Menjalankan workflow manual](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)

Pilih **Akun** di bagian atas halaman, lalu **Ganti kata sandi**. Pengguna dapat mengganti nama pengguna dan kata sandi dengan mengisi kata sandi atau kode akses saat ini. Perubahan mengakhiri sesi di perangkat lain. Di bagian **Akses panduan** pada halaman akun, administrator dapat membuka bab dan aset pembaca untuk umum serta menonaktifkan Turnstile secara terpisah. Halaman akun dan unduhan ZIP selalu memerlukan login. Migrasi mengaktifkan kedua pengaturan secara bawaan. Kunci widget tetap dikelola melalui konfigurasi deploy.

## 4. Periksa produksi dan siapkan pemulihan

1. Buka hostname produksi dalam jendela privat. Saat login diwajibkan, URL utama dan URL bab harus mengarah ke halaman masuk, dan `/assets/scripts/search-index.js` harus merespons 401. Saat panduan dibuka untuk umum, bab dan indeks pencarian harus merespons 200. Akun dan unduhan ZIP harus mengarah ke halaman masuk dalam kedua mode. Berkas sumber seperti `/README.md` harus merespons 404.
2. Masuk lewat `/17-sistem-presensi-sekolah.html` dengan akun undangan. Selesaikan Turnstile dan pastikan browser kembali ke bab yang diminta. Periksa pencarian, menu ponsel, dan dialog **Akun**.
3. Unduh ZIP dari akun dan buka `index.html` setelah ekstraksi. Arsip dapat dibaca luring setelah disimpan di perangkat. Kelola salinan sesuai kebutuhan akses tim.
4. Keluar dan buka ulang URL bab atau unduhan. Permintaan perlu masuk kembali. Uji pencabutan akun dengan sesi yang masih aktif.
5. Jika deploy gagal, lihat langkah pertama yang gagal di **Actions**. Periksa token, akun tujuan, ukuran paket, ID D1, dan hostname widget sesuai langkah itu. Untuk rollback kode dari **Workers & Pages → risetsigrak → Deployments**, pertahankan ZIP versi aktif dan versi yang ingin dipulihkan. Skema D1 perlu tetap kompatibel dengan versi aplikasi yang dipulihkan. Tinjau objek arsip lama sebelum membersihkan bucket.

Repo GitHub saat ini dapat dibaca publik. Login membatasi akses ke situs Worker. Ubah visibilitas repo juga jika naskah sumber perlu menjadi privat.

## Pengembangan lokal opsional

Pasang Node.js 24 dan Python 3.12. Dari akar repo, jalankan:

```sh
npm ci
python -m pip install --requirement requirements.txt
npm run build
npm run db:local
npm run account -- grant operator@example.com --local --admin
npm run dev
```

Buka `http://localhost:8787` atau alamat loopback yang ditampilkan Wrangler. Hot reload mengikuti perubahan Worker. Jalankan ulang `npm run build` setelah mengubah naskah atau aset pembaca. Gunakan surel contoh dan kode yang dicetak oleh perintah `grant`. Turnstile lokal memakai kunci uji resmi Cloudflare. D1 dan R2 lokal berada di `.wrangler/state/`.

Untuk menguji unduhan luring di Worker lokal:

```sh
npm run archive -- .wrangler/panduan.zip
npx --no-install wrangler r2 object put risetsigrak-releases/panduan/local.zip \
  --local --file .wrangler/panduan.zip --content-type application/zip
```

`npm run check:types` memeriksa TypeScript. `npm run deploy:check` menguji paket Worker tanpa kredensial. `npm run check:edge` membuat D1 dan R2 lokal sementara, menjalankan Wrangler, dan mengganti balasan Siteverify dengan respons terkontrol. Uji widget dan Siteverify sungguhan dilakukan saat memeriksa URL produksi.
