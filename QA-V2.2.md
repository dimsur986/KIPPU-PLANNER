# QA 2.2.0-rc.5 (BUKAN rilis V2.2 penuh)
Lulus: unit 8/8, integritas 9/9, e2e 45/45, regresi 47/47, rollback, restore, sync, stress (ekspor 1,2 MB pulih, kuota penuh, abort transaksi, konflik dua tab).
upgrade: versi, data, offline = [True, True, True] (dari build V2.1.2)
Modul baru: src/restore.js (pemulihan), KippuStore.createGate di src/store.js (antrean/rollback). src/share.js (ringkasan teks saja; QR, tautan, PNG masih minified di app.js).
Terbuka: baris grup yang gear-nya keluar dari trip terhapus otomatis; A→B→A penuh belum diuji; D lewat klik UI hanya tercakup tes integritas lama.
Belum dikerjakan: modularisasi domain/berbagi/UI/bootstrap, optimasi, peta modul dan daftar penulis data.
