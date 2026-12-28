const express = require('express');
const bcrypt = require('bcryptjs');
const { get, run } = require('../db');
const { redirectIfAuthenticated, setFlash } = require('../middleware/auth');

const router = express.Router();

// GET /login
router.get('/login', redirectIfAuthenticated, (req, res) => {
  res.render('auth/login', {
    title: 'Masuk — VoltGear Marketplace',
    email: '',
    error: null,
  });
});

// POST /login
router.post('/login', redirectIfAuthenticated, async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).render('auth/login', {
        title: 'Masuk — VoltGear Marketplace',
        email,
        error: 'Email dan password wajib diisi.',
      });
    }

    const user = get('SELECT * FROM users WHERE LOWER(email) = ?', [email]);
    if (!user) {
      return res.status(401).render('auth/login', {
        title: 'Masuk — VoltGear Marketplace',
        email,
        error: 'Email atau password tidak sesuai.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).render('auth/login', {
        title: 'Masuk — VoltGear Marketplace',
        email,
        error: 'Email atau password tidak sesuai.',
      });
    }

    // Regenerate session ID untuk mencegah session fixation
    req.session.regenerate((err) => {
      if (err) {
        return res.status(500).render('auth/login', {
          title: 'Masuk — VoltGear Marketplace',
          email,
          error: 'Terjadi kesalahan saat membuat sesi. Silakan coba lagi.',
        });
      }
      req.session.userId = user.id;
      setFlash(
        req,
        'success',
        `Selamat datang kembali, ${user.name}!`
      );
      return req.session.save(() => {
        if (user.role === 'admin') {
          return res.redirect('/admin');
        }
        return res.redirect('/dashboard');
      });
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).render('auth/login', {
      title: 'Masuk — VoltGear Marketplace',
      email: req.body.email || '',
      error: 'Terjadi gangguan pada server.',
    });
  }
});

// GET /register
router.get('/register', redirectIfAuthenticated, (req, res) => {
  res.render('auth/register', {
    title: 'Daftar Akun — VoltGear Marketplace',
    name: '',
    email: '',
    error: null,
  });
});

// POST /register
router.post('/register', redirectIfAuthenticated, async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const confirmPassword = String(req.body.confirm_password || '');

    if (!name || !email || !password) {
      return res.status(400).render('auth/register', {
        title: 'Daftar Akun — VoltGear Marketplace',
        name,
        email,
        error: 'Nama lengkap, email, dan password wajib diisi.',
      });
    }

    if (name.length < 2) {
      return res.status(400).render('auth/register', {
        title: 'Daftar Akun — VoltGear Marketplace',
        name,
        email,
        error: 'Nama minimal 2 karakter.',
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).render('auth/register', {
        title: 'Daftar Akun — VoltGear Marketplace',
        name,
        email,
        error: 'Format email tidak valid.',
      });
    }

    if (password.length < 6) {
      return res.status(400).render('auth/register', {
        title: 'Daftar Akun — VoltGear Marketplace',
        name,
        email,
        error: 'Password minimal 6 karakter.',
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).render('auth/register', {
        title: 'Daftar Akun — VoltGear Marketplace',
        name,
        email,
        error: 'Konfirmasi password tidak cocok.',
      });
    }

    const existing = get('SELECT id FROM users WHERE LOWER(email) = ?', [email]);
    if (existing) {
      return res.status(409).render('auth/register', {
        title: 'Daftar Akun — VoltGear Marketplace',
        name,
        email,
        error: 'Email sudah terdaftar. Silakan gunakan email lain atau login.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    // Role selalu 'user' untuk registrasi publik
    const insertRes = run(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [name, email, passwordHash, 'user']
    );

    req.session.regenerate((err) => {
      if (err) {
        setFlash(req, 'success', 'Akun berhasil dibuat! Silakan login.');
        return res.redirect('/login');
      }
      req.session.userId = insertRes.lastInsertRowid;
      setFlash(req, 'success', `Akun berhasil dibuat! Selamat berbelanja, ${name}.`);
      return req.session.save(() => res.redirect('/dashboard'));
    });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).render('auth/register', {
      title: 'Daftar Akun — VoltGear Marketplace',
      name: req.body.name || '',
      email: req.body.email || '',
      error: 'Terjadi gangguan saat mendaftarkan akun.',
    });
  }
});

// POST /logout
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('voltgear.sid');
    res.redirect('/login');
  });
});

module.exports = router;
