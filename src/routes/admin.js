const express = require('express');
const fs = require('fs');
const path = require('path');
const { all, get, run } = require('../db');
const { requireAdmin, setFlash } = require('../middleware/auth');
const { uploadProductImage } = require('../middleware/upload');
const {
  formatRupiah,
  formatDate,
  sanitizeImageUrl,
  PRODUCT_CATEGORIES,
  statusBadgeClass,
} = require('../utils/format');

const router = express.Router();

// Proteksi seluruh rute /admin agar hanya dapat diakses oleh role 'admin'
router.use(requireAdmin);

function handleUpload(req, res, next) {
  uploadProductImage.single('image_file')(req, res, (err) => {
    if (err) {
      req.uploadError = err.message || 'Gagal mengunggah gambar.';
    }
    next();
  });
}

function removeUploadedFileIfUnused(imageUrl) {
  if (!imageUrl || !imageUrl.startsWith('/uploads/')) return;
  const fullPath = path.join(__dirname, '..', '..', 'public', imageUrl);
  if (fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch (_) {
      // Ignore cleanup failure
    }
  }
}

// GET /admin — Dashboard Ringkasan, Kelola Produk & Pesanan
router.get('/', (req, res) => {
  const activeTab = req.query.tab === 'orders' ? 'orders' : req.query.tab === 'products' ? 'products' : 'overview';

  const totalProducts = get('SELECT COUNT(*) AS count FROM products').count;
  const totalOrders = get('SELECT COUNT(*) AS count FROM orders').count;
  const totalRevenue = get('SELECT COALESCE(SUM(total_amount), 0) AS total FROM orders').total;
  const pendingOrders = get("SELECT COUNT(*) AS count FROM orders WHERE status = 'Pending'").count;
  const lowStockCount = get('SELECT COUNT(*) AS count FROM products WHERE stock <= 5').count;
  const totalCustomers = get("SELECT COUNT(*) AS count FROM users WHERE role = 'user'").count;

  const products = all('SELECT * FROM products ORDER BY id DESC');
  const ordersRaw = all(
    `SELECT o.*, u.name AS customer_name, u.email AS customer_email
     FROM orders o
     JOIN users u ON u.id = o.user_id
     ORDER BY o.created_at DESC, o.id DESC`
  );

  const orders = ordersRaw.map((order) => ({
    ...order,
    items: all('SELECT * FROM order_items WHERE order_id = ?', [order.id]),
  }));

  res.render('admin/dashboard', {
    title: 'Admin Dashboard — VoltGear Marketplace',
    activeTab,
    stats: {
      totalProducts,
      totalOrders,
      totalRevenue,
      pendingOrders,
      lowStockCount,
      totalCustomers,
    },
    products,
    orders,
    formatRupiah,
    formatDate,
    statusBadgeClass,
  });
});

// GET /admin/products/new — Form Tambah Produk
router.get('/products/new', (req, res) => {
  res.render('admin/product-form', {
    title: 'Tambah Produk Baru — Admin VoltGear',
    mode: 'create',
    product: {
      name: '',
      category: PRODUCT_CATEGORIES[0],
      price: '',
      stock: '',
      description: '',
      image_url: '',
    },
    categories: PRODUCT_CATEGORIES,
    error: null,
  });
});

// POST /admin/products — Simpan Produk Baru
router.post('/products', handleUpload, (req, res) => {
  const name = String(req.body.name || '').trim();
  const category = String(req.body.category || '').trim();
  const price = parseInt(req.body.price, 10);
  const stock = parseInt(req.body.stock, 10);
  const description = String(req.body.description || '').trim();
  const urlInput = String(req.body.image_url || '').trim();

  let imageUrl = '';
  if (req.file) {
    imageUrl = `/uploads/${req.file.filename}`;
  } else if (urlInput) {
    imageUrl = sanitizeImageUrl(urlInput);
  }

  const formProduct = { name, category, price: req.body.price, stock: req.body.stock, description, image_url: urlInput };

  if (req.uploadError) {
    return res.status(400).render('admin/product-form', {
      title: 'Tambah Produk Baru — Admin VoltGear',
      mode: 'create',
      product: formProduct,
      categories: PRODUCT_CATEGORIES,
      error: req.uploadError,
    });
  }

  if (!name || !category || !description) {
    if (req.file) removeUploadedFileIfUnused(`/uploads/${req.file.filename}`);
    return res.status(400).render('admin/product-form', {
      title: 'Tambah Produk Baru — Admin VoltGear',
      mode: 'create',
      product: formProduct,
      categories: PRODUCT_CATEGORIES,
      error: 'Nama produk, kategori, dan deskripsi wajib diisi.',
    });
  }

  if (Number.isNaN(price) || price < 0 || Number.isNaN(stock) || stock < 0) {
    if (req.file) removeUploadedFileIfUnused(`/uploads/${req.file.filename}`);
    return res.status(400).render('admin/product-form', {
      title: 'Tambah Produk Baru — Admin VoltGear',
      mode: 'create',
      product: formProduct,
      categories: PRODUCT_CATEGORIES,
      error: 'Harga dan stok harus berupa angka valid (minimal 0).',
    });
  }

  if (!imageUrl) {
    return res.status(400).render('admin/product-form', {
      title: 'Tambah Produk Baru — Admin VoltGear',
      mode: 'create',
      product: formProduct,
      categories: PRODUCT_CATEGORIES,
      error: 'Harap upload file gambar lokal atau masukkan URL gambar yang valid (http/https).',
    });
  }

  run(
    `INSERT INTO products (name, category, price, stock, description, image_url)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [name, category, price, stock, description, imageUrl]
  );

  setFlash(req, 'success', `Produk "${name}" berhasil ditambahkan.`);
  return res.redirect('/admin?tab=products');
});

// GET /admin/products/:id/edit — Form Edit Produk
router.get('/products/:id/edit', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const product = get('SELECT * FROM products WHERE id = ?', [id]);
  if (!product) {
    setFlash(req, 'error', 'Produk tidak ditemukan.');
    return res.redirect('/admin?tab=products');
  }

  return res.render('admin/product-form', {
    title: `Edit Produk: ${product.name} — Admin VoltGear`,
    mode: 'edit',
    product,
    categories: PRODUCT_CATEGORIES,
    error: null,
  });
});

// POST /admin/products/:id — Update Produk
router.post('/products/:id', handleUpload, (req, res) => {
  const id = parseInt(req.params.id, 10);
  const existing = get('SELECT * FROM products WHERE id = ?', [id]);
  if (!existing) {
    if (req.file) removeUploadedFileIfUnused(`/uploads/${req.file.filename}`);
    setFlash(req, 'error', 'Produk tidak ditemukan.');
    return res.redirect('/admin?tab=products');
  }

  const name = String(req.body.name || '').trim();
  const category = String(req.body.category || '').trim();
  const price = parseInt(req.body.price, 10);
  const stock = parseInt(req.body.stock, 10);
  const description = String(req.body.description || '').trim();
  const urlInput = String(req.body.image_url || '').trim();

  let imageUrl = existing.image_url;
  let replacedUpload = false;
  if (req.file) {
    imageUrl = `/uploads/${req.file.filename}`;
    replacedUpload = true;
  } else if (urlInput) {
    const sanitized = sanitizeImageUrl(urlInput);
    if (!sanitized) {
      return res.status(400).render('admin/product-form', {
        title: `Edit Produk: ${existing.name} — Admin VoltGear`,
        mode: 'edit',
        product: { ...existing, name, category, price: req.body.price, stock: req.body.stock, description, image_url: urlInput },
        categories: PRODUCT_CATEGORIES,
        error: 'URL gambar tidak valid. Gunakan URL http/https atau path lokal /images/...',
      });
    }
    imageUrl = sanitized;
    if (urlInput !== existing.image_url) replacedUpload = true;
  }

  if (req.uploadError) {
    return res.status(400).render('admin/product-form', {
      title: `Edit Produk: ${existing.name} — Admin VoltGear`,
      mode: 'edit',
      product: { ...existing, name, category, price: req.body.price, stock: req.body.stock, description },
      categories: PRODUCT_CATEGORIES,
      error: req.uploadError,
    });
  }

  if (!name || !category || !description || Number.isNaN(price) || price < 0 || Number.isNaN(stock) || stock < 0) {
    if (req.file) removeUploadedFileIfUnused(`/uploads/${req.file.filename}`);
    return res.status(400).render('admin/product-form', {
      title: `Edit Produk: ${existing.name} — Admin VoltGear`,
      mode: 'edit',
      product: { ...existing, name, category, price: req.body.price, stock: req.body.stock, description },
      categories: PRODUCT_CATEGORIES,
      error: 'Pastikan semua field terisi benar serta harga & stok minimal 0.',
    });
  }

  run(
    `UPDATE products
     SET name = ?, category = ?, price = ?, stock = ?, description = ?, image_url = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [name, category, price, stock, description, imageUrl, id]
  );

  if (replacedUpload && existing.image_url !== imageUrl) {
    removeUploadedFileIfUnused(existing.image_url);
  }

  setFlash(req, 'success', `Produk "${name}" berhasil diperbarui.`);
  return res.redirect('/admin?tab=products');
});

// POST /admin/products/:id/delete — Hapus Produk
router.post('/products/:id/delete', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const existing = get('SELECT * FROM products WHERE id = ?', [id]);
  if (!existing) {
    setFlash(req, 'error', 'Produk tidak ditemukan.');
    return res.redirect('/admin?tab=products');
  }

  run('DELETE FROM products WHERE id = ?', [id]);
  removeUploadedFileIfUnused(existing.image_url);

  setFlash(req, 'info', `Produk "${existing.name}" berhasil dihapus.`);
  return res.redirect('/admin?tab=products');
});

// POST /admin/orders/:id/status — Ubah Status Pesanan
router.post('/orders/:id/status', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const newStatus = String(req.body.status || '').trim();
  const allowed = ['Pending', 'Diproses', 'Selesai'];

  if (!allowed.includes(newStatus)) {
    setFlash(req, 'error', 'Status pesanan tidak valid.');
    return res.redirect('/admin?tab=orders');
  }

  const order = get('SELECT id, order_code FROM orders WHERE id = ?', [id]);
  if (!order) {
    setFlash(req, 'error', 'Pesanan tidak ditemukan.');
    return res.redirect('/admin?tab=orders');
  }

  run(
    'UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [newStatus, id]
  );

  setFlash(req, 'success', `Status pesanan ${order.order_code} diperbarui menjadi "${newStatus}".`);
  return res.redirect('/admin?tab=orders');
});

module.exports = router;
