# Menyambungkan Purchase ke Firebase

Tujuan: semua admin memakai data yang sama (dari HP, tablet, maupun komputer).
Gratis (paket Spark) dan cukup untuk pemakaian ini.

Aplikasi ini memakai **dua project Firebase**. Pilihnya dengan tombol **🗄️ Data BARU / Data LAMA** di pojok kanan atas (pilihan disimpan per perangkat, bawaan: BARU):

| Tombol | projectId |
|---|---|
| Data BARU | `purchase-eko-2` |
| Data LAMA | `purchase-eko` |

Data kedua project terpisah dan tidak saling menghapus. Setiap project punya Rules sendiri, jadi langkah 3 harus dilakukan **di tiap project yang dipakai**.

> Catatan: panduan lama (project `online-sukses`, Firebase Auth, `firebase-config.js`, kode Owner di Rules) **bukan** untuk aplikasi ini. Jangan menempel Rules dari panduan itu di project Purchase, karena semua datanya akan ditolak.

## 1. Cara kerja login
Aplikasi **tidak memakai Firebase Authentication**. Akun admin disimpan di koleksi `admins` (Firestore) dan diperiksa oleh aplikasi sendiri. Jadi:
- Tidak perlu mengaktifkan Authentication.
- Tidak perlu menambah *Authorized domains*.
- Tidak ada file `firebase-config.js`. Konfigurasi project ada di `script.js` (blok `FIREBASE_PROJECTS`).

## 2. Buat database (sekali per project)
**Build → Firestore Database → Create database** → pilih edisi **Standard** (bukan Enterprise) → Database ID tetap **(default)** → lokasi `asia-southeast2 (Jakarta)` → Enable.

## 3. Pasang Rules (tiap project yang dipakai)
1. Buka https://console.firebase.google.com dan pilih project (`purchase-eko-2` atau `purchase-eko`). Nama project terlihat di pojok kiri atas.
2. **Firestore Database → tab Rules**.
3. Hapus seluruh isinya, tempel ini, lalu klik **Publish**:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if true;
    }
  }
}
```

Aturan ini mencakup semua koleksi aplikasi: `products`, `requests`, `records`, `returns`, `rgoods`, `pstock`, `scans`, `codfail`, `downloads`, `hlog`, `admins`, `settings`, `photos`, `sales`, `hitrec`, `sjs`, `activity`, dan koleksi Security `secemp` serta `seclog`. Koleksi baru di masa depan ikut tercakup tanpa mengubah Rules lagi.

Peringatan: `if true` berarti siapa pun yang memegang konfigurasi project bisa membaca dan menulis datanya. Kunci web Firebase memang bukan rahasia, tetapi karena Rules tidak membatasi, jangan menyimpan data yang sangat sensitif. Pembatasan per pengguna butuh perubahan sistem login aplikasi.

## 4. Upload & cek
1. Upload semua file aplikasi ke hosting (mis. GitHub Pages).
2. Buka alamat aplikasinya. Indikator di pojok kanan atas harus **Tersinkron**, bukan **Mode lokal**.
3. Klik indikator itu untuk tes koneksi. Hasilnya menjelaskan penyebab bila gagal.
4. Daftar atau masuk dengan akun admin, lalu buka dari HP dengan akun lain. Data harus sama.
5. Untuk menu Security: buka menu **Security**, tambahkan satu karyawan lewat kotak **+**, refresh, dan pastikan karyawan itu masih ada.

## Bila ada masalah
| Pesan | Artinya / solusi |
|---|---|
| ⚠ Firebase menolak akses | Rules belum dipublish atau salah tempel. Ulangi langkah 3 di project yang sedang aktif (cek tombol 🗄️). |
| Mode lokal / Gagal sinkron | Klik indikator sinkron untuk melihat penyebab. Pastikan Firestore sudah dibuat (langkah 2). |
| Kuota gratis Firebase hari ini habis | Batas gratis 50.000 baca / 20.000 tulis per hari. Pulih otomatis sekitar pukul 15.00 WIB. |
| Data Security tidak tersimpan | Rules di project aktif belum mencakup `secemp` dan `seclog` (langkah 3). |
| Data berbeda di HP dan komputer | Salah satu perangkat memakai project lain. Samakan pilihan 🗄️ Data BARU / LAMA. |
| Koneksi diblokir | Matikan ad-blocker/VPN atau coba jaringan lain. |

Catatan: data yang dibuat saat **Mode lokal** hanya tersimpan di browser itu dan tidak ikut pindah ke Firebase.
