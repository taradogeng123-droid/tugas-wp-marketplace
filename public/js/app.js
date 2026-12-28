// VoltGear Marketplace — Lightweight UI interactions
document.addEventListener('DOMContentLoaded', () => {
  // Auto-dismiss flash alerts after 5 seconds
  const flashBanner = document.getElementById('flash-alert');
  if (flashBanner) {
    setTimeout(() => {
      flashBanner.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
      flashBanner.style.opacity = '0';
      flashBanner.style.transform = 'translateY(-6px)';
      setTimeout(() => flashBanner.remove(), 350);
    }, 5000);
  }

  // Fill quick demo login credentials on /login
  document.querySelectorAll('[data-fill-login]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const emailInput = document.getElementById('email');
      const passInput = document.getElementById('password');
      if (emailInput && passInput) {
        emailInput.value = btn.dataset.email || '';
        passInput.value = btn.dataset.password || '';
        emailInput.focus();
      }
    });
  });

  // Live toggle password visibility
  document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.togglePassword;
      const input = document.getElementById(targetId);
      if (!input) return;
      const isHidden = input.type === 'password';
      input.type = isHidden ? 'text' : 'password';
      btn.setAttribute('aria-label', isHidden ? 'Sembunyikan password' : 'Tampilkan password');
    });
  });

  // Image preview on Admin product form (both URL and local file upload)
  const previewImg = document.getElementById('image-preview');
  const previewPlaceholder = document.getElementById('image-preview-placeholder');
  const fileInput = document.getElementById('image_file');
  const urlInput = document.getElementById('image_url');

  function updatePreview(src) {
    if (!previewImg) return;
    if (src) {
      previewImg.src = src;
      previewImg.classList.remove('hidden');
      if (previewPlaceholder) previewPlaceholder.classList.add('hidden');
    } else {
      previewImg.src = '';
      previewImg.classList.add('hidden');
      if (previewPlaceholder) previewPlaceholder.classList.remove('hidden');
    }
  }

  if (fileInput) {
    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (e) => updatePreview(e.target.result);
        reader.readAsDataURL(file);
      } else if (urlInput && urlInput.value.trim()) {
        updatePreview(urlInput.value.trim());
      } else {
        updatePreview('');
      }
    });
  }

  if (urlInput) {
    urlInput.addEventListener('input', () => {
      if (fileInput && fileInput.files && fileInput.files.length > 0) return;
      updatePreview(urlInput.value.trim());
    });
  }

  // Delete confirmation modal on Admin products table
  const modal = document.getElementById('delete-modal');
  const modalName = document.getElementById('delete-product-name');
  const modalForm = document.getElementById('delete-product-form');

  document.querySelectorAll('[data-open-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!modal || !modalForm) return;
      modalForm.action = btn.dataset.deleteUrl;
      if (modalName) modalName.textContent = btn.dataset.productName || 'produk ini';
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    });
  });

  document.querySelectorAll('[data-close-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!modal) return;
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    });
  });

  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }
    });
  }

  // Mobile nav menu toggle
  const mobileToggle = document.getElementById('mobile-menu-toggle');
  const mobileMenu = document.getElementById('mobile-menu');
  if (mobileToggle && mobileMenu) {
    mobileToggle.addEventListener('click', () => {
      mobileMenu.classList.toggle('hidden');
    });
  }
});
