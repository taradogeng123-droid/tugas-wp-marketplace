/**
 * Format angka menjadi mata uang Rupiah (contoh: Rp 1.299.000).
 */
function formatRupiah(amount) {
  const num = Number(amount) || 0;
  return 'Rp ' + num.toLocaleString('id-ID');
}

/**
 * Format timestamp SQLite menjadi tanggal Indonesia yang rapi.
 */
function formatDate(dateStr) {
  if (!dateStr) return '-';
  const normalized = String(dateStr).includes('T') ? dateStr : String(dateStr).replace(' ', 'T') + 'Z';
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Validasi URL gambar: menerima path lokal aman (/images/... atau /uploads/...)
 * atau URL HTTP/HTTPS.
 */
function sanitizeImageUrl(url) {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (trimmed.startsWith('/images/') || trimmed.startsWith('/uploads/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch (_) {
    return '';
  }
  return '';
}

/**
 * Buat kode pesanan unik yang mudah dibaca (mis. VG-20261228-4F9A).
 */
function generateOrderCode() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `VG-${y}${m}${d}-${rand}`;
}

/**
 * Daftar kategori standar marketplace.
 */
const PRODUCT_CATEGORIES = ['Audio', 'Periferal', 'Wearable', 'Aksesoris'];

/**
 * Kelas badge Tailwind berdasarkan status pesanan.
 */
function statusBadgeClass(status) {
  switch (status) {
    case 'Selesai':
      return 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200';
    case 'Diproses':
      return 'bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200';
    default:
      return 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200';
  }
}

module.exports = {
  formatRupiah,
  formatDate,
  sanitizeImageUrl,
  generateOrderCode,
  PRODUCT_CATEGORIES,
  statusBadgeClass,
};
