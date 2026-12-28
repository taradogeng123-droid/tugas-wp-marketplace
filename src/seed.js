const bcrypt = require('bcryptjs');
const { get, run } = require('./db');
const { generateOrderCode } = require('./utils/format');

const DEFAULT_PRODUCTS = [
  {
    name: 'Headphone Wireless ANC Pro',
    category: 'Audio',
    price: 1299000,
    stock: 15,
    description:
      'Active Noise Cancellation adaptif, audio Hi-Res 40mm, daya tahan baterai hingga 40 jam dengan pengisian cepat USB-C.',
    image_url: '/images/products/headphone-anc.jpg',
  },
  {
    name: 'Mechanical Keyboard 75% RGB',
    category: 'Periferal',
    price: 849000,
    stock: 12,
    description:
      'Layout compact 75% hot-swappable dengan switch tactile halus, koneksi tri-mode (Bluetooth, 2.4GHz, kabel), dan keycap PBT.',
    image_url: '/images/products/mechanical-keyboard.jpg',
  },
  {
    name: 'Mouse Gaming Ergonomic Wireless',
    category: 'Periferal',
    price: 579000,
    stock: 20,
    description:
      'Bobot ultra-ringan 59g dengan sensor optik 26.000 DPI, latency ultra-rendah, serta baterai tahan hingga 80 jam pemakaian.',
    image_url: '/images/products/gaming-mouse.jpg',
  },
  {
    name: 'Smartwatch AMOLED Series X',
    category: 'Wearable',
    price: 1549000,
    stock: 9,
    description:
      'Layar AMOLED 1.43 inci tajam, pelacak detak jantung & SpO2 real-time, GPS bawaan, dan tahan air 5ATM untuk aktivitas harian.',
    image_url: '/images/products/smartwatch-amoled.jpg',
  },
  {
    name: 'Fast Charger GaN 65W USB-C',
    category: 'Aksesoris',
    price: 289000,
    stock: 30,
    description:
      'Teknologi Gallium Nitride super ringkas dengan 2 port USB-C dan 1 USB-A. Mendukung PD 3.0 untuk laptop, tablet, dan ponsel.',
    image_url: '/images/products/gan-charger.jpg',
  },
  {
    name: 'Power Bank 20000mAh PD 30W',
    category: 'Aksesoris',
    price: 379000,
    stock: 22,
    description:
      'Bodi aluminium tipis berkapasitas besar 20.000mAh dengan fast charging dua arah PD 30W dan indikator LED baterai akurat.',
    image_url: '/images/products/powerbank-20k.jpg',
  },
  {
    name: 'USB-C Hub 8-in-1 4K HDMI',
    category: 'Aksesoris',
    price: 329000,
    stock: 25,
    description:
      'Dilengkapi HDMI 4K@60Hz, 3 port USB-A 3.0, slot SD/microSD, Ethernet Gigabit, dan pass-through charging PD 100W.',
    image_url: '/images/products/usbc-hub.jpg',
  },
];

/**
 * Jalankan seeder otomatis untuk akun default & produk contoh.
 * Aman dijalankan berulang kali (idempotent).
 */
async function seedDatabase() {
  // 1. Seed akun Admin bawaan
  const existingAdmin = get('SELECT id FROM users WHERE email = ?', ['admin@toko.com']);
  if (!existingAdmin) {
    const adminHash = await bcrypt.hash('admin123', 10);
    run(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      ['Administrator VoltGear', 'admin@toko.com', adminHash, 'admin']
    );
    console.log('Seeded Admin account: admin@toko.com / admin123');
  }

  // 2. Seed akun User bawaan
  const existingUser = get('SELECT id FROM users WHERE email = ?', ['user@toko.com']);
  if (!existingUser) {
    const userHash = await bcrypt.hash('user123', 10);
    run(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      ['Budi Santoso', 'user@toko.com', userHash, 'user']
    );
    console.log('Seeded User account: user@toko.com / user123');
  }

  // 3. Seed minimal 8 produk contoh jika tabel products masih kosong
  const productCount = get('SELECT COUNT(*) AS count FROM products');
  if (!productCount || productCount.count === 0) {
    for (const p of DEFAULT_PRODUCTS) {
      run(
        `INSERT INTO products (name, category, price, stock, description, image_url)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [p.name, p.category, p.price, p.stock, p.description, p.image_url]
      );
    }
    console.log(`Seeded ${DEFAULT_PRODUCTS.length} sample products.`);
  }

  // 4. Seed 1 contoh pesanan awal jika belum ada pesanan agar dashboard Admin langsung hidup
  const orderCount = get('SELECT COUNT(*) AS count FROM orders');
  if (!orderCount || orderCount.count === 0) {
    const demoUser = get('SELECT id FROM users WHERE email = ?', ['user@toko.com']);
    const sampleCharger = get('SELECT * FROM products WHERE name = ?', ['Fast Charger GaN 65W USB-C']);
    const sampleHub = get('SELECT * FROM products WHERE name = ?', ['USB-C Hub 8-in-1 4K HDMI']);
    if (demoUser && sampleCharger && sampleHub) {
      const total = sampleCharger.price + sampleHub.price;
      const orderRes = run(
        `INSERT INTO orders (user_id, order_code, total_amount, shipping_address, notes, status)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          demoUser.id,
          generateOrderCode(),
          total,
          'Jl. Sudirman No. 45, Jakarta Selatan',
          'Mohon dikemas dengan bubble wrap tebal.',
          'Diproses',
        ]
      );
      run(
        `INSERT INTO order_items (order_id, product_id, product_name, product_image, price, quantity, subtotal)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          orderRes.lastInsertRowid,
          sampleCharger.id,
          sampleCharger.name,
          sampleCharger.image_url,
          sampleCharger.price,
          1,
          sampleCharger.price,
        ]
      );
      run(
        `INSERT INTO order_items (order_id, product_id, product_name, product_image, price, quantity, subtotal)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          orderRes.lastInsertRowid,
          sampleHub.id,
          sampleHub.name,
          sampleHub.image_url,
          sampleHub.price,
          1,
          sampleHub.price,
        ]
      );
      console.log('Seeded 1 sample order for initial dashboard preview.');
    }
  }
}

module.exports = { seedDatabase };
