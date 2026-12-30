# KIPPU Planner 2.2.0-rc.11 (Release Candidate)

Aplikasi statis, offline-first. Data disimpan di IndexedDB peramban.

## Instalasi, build, pengujian

    npm ci
    npm test
    npm run build          # hasil di dist/
    V212_DIST=... RC5_DIST=... RC6E_DIST=... RC8_DIST=... DEPLOY_DIST=... npm run qa

Perlu Node 22, Python 3 dengan Playwright, dan Chromium (`CHROMIUM=/path` bila perlu).
Setiap `*_DIST` adalah folder deploy (berisi index.html). Tanpa variabel itu kelompok terkait berstatus
SKIPPED dan exit code 2. `DEPLOY_DIST` adalah hasil ekstraksi Deploy ZIP yang dibandingkan byte per byte.

## Menutup gate Final (belum dilakukan)

Deploy RC9 ini dirakit tanpa akses registry npm: jsQR, qrcode-generator, font, dan CSS Tailwind diambil
dari Deploy RC8 (CSS dikurangi satu aturan `.m-3` yang tidak lagi dipakai). Sebelum diberi label Final,
di mesin yang tersambung internet:

1. `npm ci --cache <folder kosong> && npm test && npm run build`
2. `diff -r dist <ekstraksi Deploy ZIP>`. Bila hanya `app.css` dan `sw.js` berbeda, pakai `dist/` hasil
   build sebagai Deploy baru.
3. `npm run qa` dengan kelima variabel; semua harus PASS.
4. Ganti `2.2.0-rc.11` menjadi `2.2.0` di `src/index.html`, `package.json`, `package-lock.json` (metadata
   proyek saja), README; lengkapi CHANGELOG; build, kemas, dan ulangi langkah 2-3.

## Hosting

Unggah isi Deploy ZIP ke hosting statis HTTPS (root atau subfolder). Jangan menaruh dua salinan KIPPU pada
satu origin untuk produksi: keduanya berbagi database.

## Upgrade

Tutup semua tab KIPPU lama, lalu buka lagi. Bila tab lama masih terbuka, versi baru menampilkan
"Pembaruan penyimpanan tertunda" dan lanjut otomatis setelah tab itu ditutup; selama itu tidak ada data
yang dibaca, diubah, atau diekspor. Database `kippu` versi 2 tidak bisa diturunkan ke RC6e/RC5.

## Backup dan pemulihan

- Profile > Export membuat JSON dari data yang sudah tersimpan. Ekspor ditolak bila data belum terbaca,
  tidak valid, atau sudah diubah di tab lain.
- Profile > Import menggantikan koleksi (cadangan internal dibuat lebih dulu).
- Profile > Pulihkan cadangan mengembalikan snapshot internal.
- "Mode baca saja": tombol "Data bermasalah: ekspor dan koreksi" mengunduh data mentah lebih dulu.
- "Data belum bisa dibuka": pakai Coba Lagi atau Muat Ulang. Jangan menghapus data situs.

## Peta modul (src/, urutan muat ada di index.html)

- core, integrity, restore, share: fungsi domain, validasi, teks tiket
- store, status, persistence, backup, maintenance: IndexedDB, status penyimpanan, transaksi, ekspor/impor
- gear, trip, group: aksi data
- state, ui, render (termasuk simulasi), forms, bootstrap: aplikasi
- links, dialog, send, preview, group-dialog, scan, menu, ticket: berbagi, QR, tiket PNG
- vendor/: jsQR dan qrcode-generator, disalin dari node_modules saat build (lisensi di licenses/)

Fungsi baru yang mengubah atau mengeluarkan data harus dijaga `KippuStatus.guard`/`allow`.
