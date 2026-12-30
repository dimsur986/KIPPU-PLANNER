# Changelog V2.2.0

## 2.2.0-rc.9 (29 Desember 2026), dari rc.8

### Diperbaiki
- Database terblokir tab lama tidak lagi menampilkan data contoh atau menghasilkan cadangan keliru.
  Panel tetap dengan Coba Lagi dan Muat Ulang; pemulihan otomatis setelah tab lama ditutup.
- Status penyimpanan eksplisit (INITIALIZING, BLOCKED, READY, READ_ONLY, ERROR) menjaga tombol dan fungsi.
- localStorage lama hanya dibaca setelah IndexedDB terbukti kosong; tidak pernah menjadi pengganti saat gagal.
- Ekspor dibaca dari record tersimpan, menolak revisi usang; data tidak valid hanya bisa diekspor mentah.
- Tab lama mengunci diri saat database diperbarui atau ditutup (versionchange).
- Kegagalan membuka database tidak membuat percobaan ulang macet.
- Tiket PNG: penanda SIMULASI digambar terpisah di kepala tiket, tidak ikut terpotong.

### Berubah
- Tautan masuk diproses setelah data siap.
- `npm run qa` mencakup semua uji dalam satu perintah, tanpa shell dan tanpa port atau path tetap.
- `tests/bench.py` (pembanding performa dengan folder lokal yang tidak ada) dan `tests/upgrade.py`
  (digantikan `tests/upgrade_check.py`) dihapus.

### Tidak berubah
Rumus berat, skema data, versi database (2), dependensi, dan tata letak tiket selain penanda simulasi.

## Sebelumnya
- rc.8: bundle app.js diganti modul terbaca.
- rc.7: cadangan internal pindah ke IndexedDB, atomik dengan penggantian data.
