const express = require('express');
const { all, get, run, transaction } = require('../db');
const { requireAuth, setFlash } = require('../middleware/auth');
const {
  formatRupiah,
  formatDate,
  generateOrderCode,
  PRODUCT_CATEGORIES,
  statusBadgeClass,
} = require('../utils/format');

const router = express.Router();

/**
 * Render halaman katalog produk (digunakan oleh / dan /dashboard).
 */
function renderCatalog(req, res) {
  const search = String(req.query.q || '').trim();
  const category = String(req.query.category || 'Semua').trim();
  const sort = String(req.query.sort || 'newest').trim();

  const where = [];
  const params = [];

  if (search) {
    where.push('(LOWER(name) LIKE ? OR LOWER(description) LIKE ? OR LOWER(category) LIKE ?)');
    const like = `%${search.toLowerCase()}%`;
    params.push(like, like, like);
  }

  if (category && category !== 'Semua') {
    where.push('category = ?');
    params.push(category);
  }

  let orderBy = 'id DESC';
  if (sort === 'price_asc') orderBy = 'price ASC';
  else if (sort === 'price_desc') orderBy = 'price DESC';
  else if (sort === 'name_asc') orderBy = 'name ASC';

  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const products = all(`SELECT * FROM products ${whereClause} ORDER BY ${orderBy}`, params);

  // Ambil kategori unik yang tersedia di database + kategori standar
  const dbCategories = all('SELECT DISTINCT category FROM products ORDER BY category ASC').map(
    (r) => r.category
  );
  const categories = Array.from(new Set([...PRODUCT_CATEGORIES, ...dbCategories]));

  // Ambil total produk di katalog
  const totalProductsRow = get('SELECT COUNT(*) AS count FROM products');
  const totalProducts = totalProductsRow ? totalProductsRow.count : 0;

  res.render('shop/index', {
    title: 'VoltGear — Marketplace Elektronik & Aksesoris Gadget',
    products,
    categories,
    totalProducts,
    filters: { search, category, sort },
    formatRupiah,
  });
}

router.get('/', renderCatalog);
router.get('/dashboard', renderCatalog);

// GET /cart — Halaman Keranjang Belanja
router.get('/cart', requireAuth, (req, res) => {
  if (req.user.role === 'admin') {
    setFlash(req, 'info', 'Akun Admin tidak menggunakan keranjang belanja.');
    return res.redirect('/admin');
  }

  const items = all(
    `SELECT c.id AS cart_id, c.quantity, p.id AS product_id, p.name, p.category,
            p.price, p.stock, p.image_url, p.description
     FROM carts c
     JOIN products p ON p.id = c.product_id
     WHERE c.user_id = ?
     ORDER BY c.created_at DESC`,
    [req.user.id]
  );

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const hasStockIssue = items.some((item) => item.quantity > item.stock || item.stock === 0);

  return res.render('shop/cart', {
    title: 'Keranjang Belanja — VoltGear',
    items,
    subtotal,
    totalItems,
    hasStockIssue,
    formatRupiah,
  });
});

// POST /cart/add — Tambah produk ke keranjang
router.post('/cart/add', requireAuth, (req, res) => {
  const redirectBack = req.get('Referer') || '/dashboard';

  if (req.user.role === 'admin') {
    setFlash(req, 'error', 'Akun Admin tidak dapat berbelanja. Gunakan akun User untuk transaksi.');
    return res.redirect('/admin');
  }

  const productId = parseInt(req.body.product_id, 10);
  const qtyToAdd = Math.max(1, parseInt(req.body.quantity, 10) || 1);

  if (!productId) {
    setFlash(req, 'error', 'Produk tidak valid.');
    return res.redirect(redirectBack);
  }

  const product = get('SELECT * FROM products WHERE id = ?', [productId]);
  if (!product) {
    setFlash(req, 'error', 'Produk tidak ditemukan.');
    return res.redirect(redirectBack);
  }

  if (product.stock <= 0) {
    setFlash(req, 'error', `Maaf, stok "${product.name}" sedang habis.`);
    return res.redirect(redirectBack);
  }

  const existing = get('SELECT * FROM carts WHERE user_id = ? AND product_id = ?', [
    req.user.id,
    productId,
  ]);

  if (existing) {
    const newQty = existing.quantity + qtyToAdd;
    if (newQty > product.stock) {
      setFlash(
        req,
        'error',
        `Stok "${product.name}" tersisa ${product.stock} unit (di keranjang sudah ${existing.quantity}).`
      );
      return res.redirect(redirectBack);
    }
    run('UPDATE carts SET quantity = ? WHERE id = ?', [newQty, existing.id]);
  } else {
    if (qtyToAdd > product.stock) {
      setFlash(req, 'error', `Stok "${product.name}" hanya tersisa ${product.stock} unit.`);
      return res.redirect(redirectBack);
    }
    run('INSERT INTO carts (user_id, product_id, quantity) VALUES (?, ?, ?)', [
      req.user.id,
      productId,
      qtyToAdd,
    ]);
  }

  setFlash(req, 'success', `"${product.name}" ditambahkan ke keranjang.`);
  if (req.body.buy_now === '1') {
    return res.redirect('/cart');
  }
  return res.redirect(redirectBack);
});

// POST /cart/update/:id — Ubah jumlah item keranjang
router.post('/cart/update/:id', requireAuth, (req, res) => {
  const cartId = parseInt(req.params.id, 10);
  const newQty = parseInt(req.body.quantity, 10);

  const item = get(
    `SELECT c.id, c.quantity, p.name, p.stock
     FROM carts c
     JOIN products p ON p.id = c.product_id
     WHERE c.id = ? AND c.user_id = ?`,
    [cartId, req.user.id]
  );

  if (!item) {
    setFlash(req, 'error', 'Item keranjang tidak ditemukan.');
    return res.redirect('/cart');
  }

  if (Number.isNaN(newQty) || newQty <= 0) {
    run('DELETE FROM carts WHERE id = ? AND user_id = ?', [cartId, req.user.id]);
    setFlash(req, 'info', `"${item.name}" dihapus dari keranjang.`);
    return res.redirect('/cart');
  }

  if (newQty > item.stock) {
    setFlash(req, 'error', `Stok "${item.name}" hanya tersedia ${item.stock} unit.`);
    return res.redirect('/cart');
  }

  run('UPDATE carts SET quantity = ? WHERE id = ? AND user_id = ?', [
    newQty,
    cartId,
    req.user.id,
  ]);
  setFlash(req, 'success', `Jumlah "${item.name}" diperbarui.`);
  return res.redirect('/cart');
});

// POST /cart/remove/:id — Hapus item dari keranjang
router.post('/cart/remove/:id', requireAuth, (req, res) => {
  const cartId = parseInt(req.params.id, 10);
  run('DELETE FROM carts WHERE id = ? AND user_id = ?', [cartId, req.user.id]);
  setFlash(req, 'info', 'Produk dihapus dari keranjang.');
  return res.redirect('/cart');
});

// POST /checkout — Proses checkout pesanan secara atomik
router.post('/checkout', requireAuth, (req, res) => {
  if (req.user.role === 'admin') {
    setFlash(req, 'error', 'Admin tidak dapat melakukan checkout.');
    return res.redirect('/admin');
  }

  const shippingAddress = String(req.body.shipping_address || '').trim();
  const notes = String(req.body.notes || '').trim();

  if (!shippingAddress || shippingAddress.length < 8) {
    setFlash(req, 'error', 'Alamat pengiriman wajib diisi lengkap (minimal 8 karakter).');
    return res.redirect('/cart');
  }

  try {
    const orderCode = transaction(() => {
      const items = all(
        `SELECT c.id AS cart_id, c.quantity, p.id AS product_id, p.name, p.price, p.stock, p.image_url
         FROM carts c
         JOIN products p ON p.id = c.product_id
         WHERE c.user_id = ?`,
        [req.user.id]
      );

      if (items.length === 0) {
        const err = new Error('Keranjang belanja Anda masih kosong.');
        err.isUserError = true;
        throw err;
      }

      let totalAmount = 0;
      for (const item of items) {
        if (item.quantity > item.stock) {
          const err = new Error(
            `Stok "${item.name}" tidak mencukupi (tersisa ${item.stock}, diminta ${item.quantity}).`
          );
          err.isUserError = true;
          throw err;
        }
        totalAmount += item.price * item.quantity;
      }

      const code = generateOrderCode();
      const orderRes = run(
        `INSERT INTO orders (user_id, order_code, total_amount, shipping_address, notes, status)
         VALUES (?, ?, ?, ?, ?, 'Pending')`,
        [req.user.id, code, totalAmount, shippingAddress, notes],
        false
      );

      for (const item of items) {
        const subtotal = item.price * item.quantity;
        run(
          `INSERT INTO order_items (order_id, product_id, product_name, product_image, price, quantity, subtotal)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            orderRes.lastInsertRowid,
            item.product_id,
            item.name,
            item.image_url,
            item.price,
            item.quantity,
            subtotal,
          ],
          false
        );

        run(
          'UPDATE products SET stock = stock - ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [item.quantity, item.product_id],
          false
        );
      }

      run('DELETE FROM carts WHERE user_id = ?', [req.user.id], false);
      return code;
    });

    setFlash(
      req,
      'success',
      `Pesanan ${orderCode} berhasil dibuat! Stok produk telah diperbarui otomatis.`
    );
    return res.redirect('/orders');
  } catch (err) {
    if (err.isUserError) {
      setFlash(req, 'error', err.message);
      return res.redirect('/cart');
    }
    console.error('Checkout error:', err);
    setFlash(req, 'error', 'Gagal memproses pesanan. Silakan coba lagi.');
    return res.redirect('/cart');
  }
});

// GET /orders — Halaman Pesanan Saya
router.get('/orders', requireAuth, (req, res) => {
  if (req.user.role === 'admin') {
    return res.redirect('/admin');
  }

  const orders = all(
    `SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC`,
    [req.user.id]
  );

  const ordersWithItems = orders.map((order) => {
    const items = all('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
    return { ...order, items };
  });

  return res.render('shop/orders', {
    title: 'Pesanan Saya — VoltGear',
    orders: ordersWithItems,
    formatRupiah,
    formatDate,
    statusBadgeClass,
  });
});

module.exports = router;
