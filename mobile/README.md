# Mobile (belum dibangun, belum diuji)
ID `dev.sementara.kippuplanner` hanya sementara; ganti sebelum publikasi.
Perlu jaringan, Android SDK; iOS perlu macOS + Xcode. Dari folder source:

    npm ci && npm run build
    npm i @capacitor/core @capacitor/android @capacitor/ios && npm i -D @capacitor/cli
    npx cap add android && npx cap add ios
    npx cap sync

Masih harus dikerjakan: tombol kembali, ekspor/impor berkas native, bagikan PNG, izin kamera,
ikon/launch screen, dan `window.KIPPU_PUBLIC_URL` (alamat HTTPS publik) untuk tautan.
