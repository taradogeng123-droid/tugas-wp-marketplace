const { get } = require('../db');

/**
 * Simpan pesan flash sederhana di session.
 */
function setFlash(req, type, message) {
  req.session.flash = { type, message };
}

/**
 * Middleware global untuk memuat data user aktif, flash message, dan jumlah keranjang ke res.locals.
 */
function attachUserLocals(req, res, next) {
  res.locals.currentUser = null;
  res.locals.cartCount = 0;
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;

  if (req.session.userId) {
    const user = get('SELECT id, name, email, role, created_at FROM users WHERE id = ?', [req.session.userId]);
    if (user) {
      res.locals.currentUser = user;
      req.user = user;
      if (user.role === 'user') {
        const cartSummary = get('SELECT COALESCE(SUM(quantity), 0) AS total FROM carts WHERE user_id = ?', [user.id]);
        res.locals.cartCount = cartSummary ? cartSummary.total : 0;
      }
    } else {
      delete req.session.userId;
    }
  }

  next();
}

/**
 * Middleware wajib login.
 */
function requireAuth(req, res, next) {
  if (!req.user) {
    setFlash(req, 'error', 'Silakan login terlebih dahulu untuk mengakses halaman ini.');
    return res.redirect('/login');
  }
  return next();
}

/**
 * Middleware khusus Admin. User biasa otomatis ditolak dan diarahkan ke /dashboard.
 */
function requireAdmin(req, res, next) {
  if (!req.user) {
    setFlash(req, 'error', 'Silakan login sebagai Admin terlebih dahulu.');
    return res.redirect('/login');
  }
  if (req.user.role !== 'admin') {
    setFlash(req, 'error', 'Akses ditolak! Halaman Admin hanya dapat diakses oleh Administrator.');
    return res.redirect('/dashboard');
  }
  return next();
}

/**
 * Middleware agar user yang sudah login tidak membuka /login atau /register lagi.
 */
function redirectIfAuthenticated(req, res, next) {
  if (req.user) {
    return res.redirect(req.user.role === 'admin' ? '/admin' : '/dashboard');
  }
  return next();
}

module.exports = {
  setFlash,
  attachUserLocals,
  requireAuth,
  requireAdmin,
  redirectIfAuthenticated,
};
