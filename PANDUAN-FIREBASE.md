# Menyambungkan Online & Sukses ke Firebase

Tujuan: semua admin login dengan akun masing-masing dan melihat data yang sama (dari HP maupun komputer).
Gratis (paket Spark) dan cukup untuk pemakaian ini.

## 1. Buat project
1. Buka https://console.firebase.google.com dan masuk dengan akun Google.
2. **Create a project** → nama: `online-sukses` → Continue. Google Analytics boleh dimatikan → **Create project**.

## 2. Daftarkan aplikasi web & salin konfigurasi
1. Di halaman project, klik ikon **</>** (Web).
2. Isi *App nickname* (mis. `online-sukses-web`). **Jangan** centang Firebase Hosting → **Register app**.
3. Muncul kode `const firebaseConfig = { apiKey: "...", authDomain: "...", projectId: "...", storageBucket: "...", messagingSenderId: "...", appId: "..." }`.
4. Buka file **firebase-config.js**, isi 6 nilai itu ke dalam tanda kutip yang sesuai. Simpan.
   (apiKey Firebase untuk web memang tidak rahasia; keamanan diatur oleh *Rules* di langkah 5.)

## 3. Aktifkan login
**Build → Authentication → Get started → Sign-in method → Email/Password → Enable → Save.**
(Aplikasi mengubah username `budi` menjadi `budi@onlinesukses.app` di belakang layar; pengguna tidak perlu punya email.)

## 4. Buat database
**Build → Firestore Database → Create database** → lokasi `asia-southeast2 (Jakarta)` → **Start in production mode** → Enable.

## 5. Pasang aturan keamanan
Firestore → tab **Rules** → hapus isinya, tempel ini, lalu **Publish**:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function signed()  { return request.auth != null; }
    function prof()    { return get(/databases/$(database)/documents/users/$(request.auth.uid)).data; }
    function hasProf() { return exists(/databases/$(database)/documents/users/$(request.auth.uid)); }
    function isOwner() { return signed() && hasProf() && prof().role == 'owner' && prof().approved == true; }
    function isAdm()   { return signed() && hasProf() && prof().approved == true; }

    // profil: admin baru terdaftar "belum di-ACC"; Owner hanya bisa dibuat bila kode benar (lihat ownerClaims)
    match /users/{uid} {
      allow read:   if signed() && (request.auth.uid == uid || isOwner());
      allow create: if signed() && request.auth.uid == uid && (
          (request.resource.data.role in ['online','sukses'] && request.resource.data.approved == false)
          || (request.resource.data.role == 'owner' && request.resource.data.approved == true
              && exists(/databases/$(database)/documents/ownerClaims/$(uid))));
      allow create, update, delete: if isOwner();
      allow delete: if signed() && request.auth.uid == uid;
    }
    // KODE OWNER ada di sini (ganti '030201' bila ingin kode lain). Tidak bisa dibaca siapa pun.
    match /ownerClaims/{uid} {
      allow create: if signed() && request.auth.uid == uid && request.resource.data.key == '030201';
    }
    // petunjuk login (dipakai setelah Owner mengganti password seseorang)
    match /logins/{name} {
      allow get: if true;
      allow write: if isOwner();
    }
    // ruang diskusi: pesan & isi berkas (foto/dokumen/suara) dipisah
    match /chat/{id} {
      allow read: if isAdm();
      allow create: if isAdm() && request.resource.data.byUid == request.auth.uid;
      allow delete: if isAdm() && (resource.data.byUid == request.auth.uid || isOwner());
    }
    match /chatfiles/{id} {
      allow read: if isAdm();
      allow create: if isAdm() && request.resource.data.by == request.auth.uid && request.resource.data.data.size() < 1000000;
      allow delete: if isAdm() && (resource.data.by == request.auth.uid || isOwner());
    }
    match /items/{id}   { allow read, write: if isAdm(); }
    match /options/{id} { allow read, write: if isAdm(); }
  }
}
```
Artinya: hanya akun yang **sudah di-ACC Owner** yang bisa membaca/mengubah produk, warna, dan varian. Kode Owner (030201) diperiksa oleh aturan ini di server, jadi tidak tertulis di file aplikasi.

**Penting setelah Revisi 7:**
1. Publish aturan di atas dulu.
2. Buka aplikasi → **Daftar** → isi data → ketuk **gembok 🔒** → masukkan kode Owner → **Buat Akun**. Inilah Owner pertama.
3. Akun lama (sebelum revisi ini) belum punya role: masuk Ruang Kerja → pilih role → **ACC**.
4. Ganti password orang lain dari aplikasi membuat akun masuk baru di belakang layar; akun lama yang tertinggal bisa dibersihkan di Firebase Console → Authentication (opsional). Akun yang dihapus Owner tetap bisa daftar ulang dengan username yang sama bila ia ingat password lamanya.

## 6. Izinkan domain
**Authentication → Settings → Authorized domains → Add domain**: isi domain tempat aplikasi di-hosting, mis. `namakamu.github.io`.
(`localhost` sudah ada. Untuk uji di komputer, lebih aman buka lewat `http://localhost:5501` daripada `127.0.0.1`.)

## 7. Upload & cek
1. Upload semua file ke hosting (mis. GitHub Pages), termasuk **firebase-config.js yang sudah diisi**.
2. Buka alamat `https://…`. Di layar login, tulisan kecil di bawah harus **"Tersambung ke Firebase"** dan banner kuning "Mode lokal" hilang.
3. Daftar akun pertama → menu **Daftar** → **Muat data awal** (hanya sekali, oleh satu orang).
4. Buka dari HP, daftar/masuk dengan akun lain → data harus sama.

## Bila ada masalah
| Pesan | Artinya / solusi |
|---|---|
| Aktifkan Authentication › Email/Password… | Langkah 3 belum dilakukan |
| Ditolak oleh aturan Firestore | Rules langkah 5 belum dipublish / salah tempel |
| Tidak ada koneksi internet | Periksa internet; juga pastikan `projectId` dan `apiKey` benar |
| Username sudah dipakai | Pilih username lain |
| Masih "Mode lokal" | `firebase-config.js` belum terisi / file lama masih tersimpan di cache — tutup & buka lagi aplikasinya |

Catatan: data yang dibuat saat masih *mode lokal* tidak ikut pindah ke Firebase (tersimpan di browser itu saja). Setelah tersambung, gunakan "Muat data awal" dan input ulang produk baru bila perlu.
