# VoltGear — Website Marketplace Elektronik & Aksesoris Gadget

Aplikasi website marketplace sederhana yang dibangun menggunakan **Node.js (Express)**, **SQLite (`database.sqlite`)**, dan **Tailwind CSS**. Proyek ini dilengkapi autentikasi berbasis role (`admin` dan `user`), keranjang belanja, checkout dengan pengurangan stok otomatis, riwayat pesanan, serta dashboard admin lengkap (CRUD produk + kelola pesanan).

## Fitur Utama

### 1. Autentikasi & Role (`Login` & `Register`)
- Halaman **Login tunggal** (`/login`) untuk Admin maupun User dengan pengarahan otomatis sesuai role.
- Halaman **Daftar akun baru** (`/register`) khusus User baru.
- Keamanan menggunakan **password hashing (`bcryptjs`)** dan **session persisten di SQLite** (`express-session` dengan cookie `httpOnly` & `sameSite: 'lax'`).
- **Proteksi rute (Middleware)**: Jika user biasa mencoba membuka `/admin`, akses otomatis ditolak dan diarahkan kembali ke `/dashboard`.

### 2. Halaman User (`/` atau `/dashboard`)
- Katalog produk dalam grid kartu modern (foto studio lokal, kategori, harga Rupiah, stok real-time, deskripsi singkat).
- Fitur **pencarian produk**, **filter kategori**, dan **urutan harga/nama**.
- **Keranjang Belanja** (`/cart`): tambah item, ubah jumlah, hapus item, dan form checkout sederhana.
- **Checkout atomik**: memvalidasi stok, mengurangi stok produk secara otomatis, dan menyimpan riwayat pesanan.
- **Pesanan Saya** (`/orders`): menampilkan status pesanan (`Pending`, `Diproses`, `Selesai`) lengkap dengan indikator progres.

### 3. Halaman Admin (`/admin`)
- Dashboard ringkasan: **Total Produk**, **Total Pesanan Masuk**, **Total Pendapatan**, dan **Total Pelanggan**.
- **Kelola Produk (CRUD)**: Tambah produk baru (mendukung **upload gambar lokal** ke `public/uploads/` atau **URL gambar**), Edit produk, dan Hapus produk dengan modal konfirmasi.
- **Kelola Pesanan**: Lihat seluruh pesanan masuk dari user dan ubah status pesanan (`Pending` → `Diproses` → `Selesai`).

## Akun Pengujian (Seeder Otomatis)

Saat server dijalankan pertama kali, database `database.sqlite` otomatis dibuat dan diisi **2 akun bawaan** serta **7 produk contoh**:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@toko.com` | `admin123` |
| **User** | `user@toko.com` | `user123` |

> Tombol **Isi Otomatis** untuk kedua akun pengujian juga tersedia langsung di halaman `/login`.

## Cara Menjalankan Proyek

### Prasyarat
- **Node.js** versi 18 atau lebih baru (termasuk `npm`).

### Langkah Instalasi
1. Clone atau unduh repositori ini, lalu masuk ke folder proyek:
   ```bash
   cd tugas-wp-marketplace
   ```
2. Install semua dependensi:
   ```bash
   npm install
   ```
   *(Catatan untuk pengguna Windows PowerShell jika muncul error execution policy pada `npm.ps1`, gunakan `npm.cmd install`.)*
3. Jalankan server:
   ```bash
   npm start
   ```
   Atau untuk mode pengembangan (auto-restart saat file berubah):
   ```bash
   npm run dev
   ```
4. Buka browser dan akses:
   ```
   http://localhost:3000
   ```

## Konfigurasi Opsional (`.env`)
Anda dapat membuat file `.env` berdasarkan `.env.example` jika ingin mengubah port atau secret session:
```env
PORT=3000
SESSION_SECRET=rahasia-session-anda
```

## Struktur Folder Singkat
```text
tugas-wp-marketplace/
├── database.sqlite          # File database SQLite (tersimpan di root & ikut ter-commit)
├── server.js                # Entry point Express server
├── package.json
├── .gitignore               # Abaikan node_modules & .env, sertakan database.sqlite
├── src/
│   ├── db.js                # Koneksi sql.js, skema tabel, dan helper transaksi
│   ├── seed.js              # Seeder otomatis akun default & 7 produk contoh
│   ├── sessionStore.js      # Penyimpanan session ke SQLite
│   ├── middleware/          # Auth guard & konfigurasi upload Multer
│   ├── routes/              # auth.js, shop.js, admin.js
│   └── utils/               # Format Rupiah, tanggal Indonesia, validasi URL
├── public/
│   ├── css/custom.css
│   ├── js/app.js
│   ├── images/products/     # Gambar studio produk bawaan
│   └── uploads/             # Gambar yang di-upload Admin
└── views/                   # Template EJS dengan Tailwind CSS
```
