require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');

const { initDatabase } = require('./src/db');
const SQLiteSessionStore = require('./src/sessionStore');
const { seedDatabase } = require('./src/seed');
const { attachUserLocals } = require('./src/middleware/auth');

const authRoutes = require('./src/routes/auth');
const shopRoutes = require('./src/routes/shop');
const adminRoutes = require('./src/routes/admin');

const PORT = parseInt(process.env.PORT, 10) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || 'voltgear-secret-key-ganti-di-produksi-2026';

async function startServer() {
  await initDatabase();
  await seedDatabase();

  const app = express();

  // View engine EJS
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));

  // Parsing body
  app.use(express.urlencoded({ extended: true }));
  app.use(express.json());

  // Static files
  app.use(express.static(path.join(__dirname, 'public')));

  // Session dengan SQLite store agar aman & persisten
  app.use(
    session({
      name: 'voltgear.sid',
      secret: SESSION_SECRET,
      store: new SQLiteSessionStore(),
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 1000 * 60 * 60 * 24 * 7, // 7 hari
      },
    })
  );

  // Pasang currentUser, cartCount, flash message ke semua views
  app.use(attachUserLocals);

  // Routes
  app.use('/', authRoutes);
  app.use('/admin', adminRoutes);
  app.use('/', shopRoutes);

  // 404 Handler
  app.use((req, res) => {
    res.status(404).render('error', {
      title: 'Halaman Tidak Ditemukan — VoltGear',
      status: 404,
      message: 'Maaf, halaman yang Anda cari tidak tersedia atau sudah dipindahkan.',
    });
  });

  // Global Error Handler
  app.use((err, req, res, _next) => {
    console.error('Unhandled error:', err);
    res.status(500).render('error', {
      title: 'Terjadi Kesalahan — VoltGear',
      status: 500,
      message: 'Terjadi kesalahan internal pada server. Silakan coba beberapa saat lagi.',
    });
  });

  app.listen(PORT, () => {
    console.log('===============================================');
    console.log(`VoltGear Marketplace berjalan di http://localhost:${PORT}`);
    console.log('Akun Admin : admin@toko.com / admin123');
    console.log('Akun User  : user@toko.com  / user123');
    console.log('===============================================');
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server:', err);
  process.exit(1);
});
