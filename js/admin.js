const CAT_NAMES = {
  mix: 'Будівельні суміші',
  tools: 'Електроінструмент',
  paint: 'Фарби та оздоблення',
  fast: 'Кріплення',
  insulation: 'Утеплення та ГКЛ'
};

const toast = (msg) => {
  const wrap = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 3000);
};

// Theme toggle
const themeBtn = document.getElementById('theme-toggle');
if (localStorage.getItem('monolit_theme') === 'dark') {
  document.body.classList.add('dark');
  themeBtn.textContent = '☀️';
}
themeBtn.onclick = () => {
  const isDark = document.body.classList.toggle('dark');
  localStorage.setItem('monolit_theme', isDark ? 'dark' : 'light');
  themeBtn.textContent = isDark ? '☀️' : '🌙';
};

const loginSec = document.getElementById('login-section');
const dashSec = document.getElementById('dashboard-section');
const logoutBtn = document.getElementById('logout-btn');
const warnBox = document.getElementById('config-warning');

if (!window.sb) {
  warnBox.style.display = 'block';
}

// Tabs
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.tab-btn, .tab-panel').forEach(el => el.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('atab-' + btn.dataset.atab).classList.add('active');
  };
});

// Auth check
async function checkAuth() {
  if (!window.sb) return;
  const { data: { session } } = await window.sb.auth.getSession();
  if (session) {
    loginSec.style.display = 'none';
    dashSec.style.display = 'block';
    logoutBtn.style.display = 'inline-block';
    loadOrders();
    loadProducts();
  } else {
    loginSec.style.display = 'block';
    dashSec.style.display = 'none';
    logoutBtn.style.display = 'none';
  }
}

document.getElementById('login-form').onsubmit = async (e) => {
  e.preventDefault();
  if (!window.sb) { toast('Спочатку підключіть Supabase у js/supabase-config.js'); return; }
  const email = document.getElementById('admin-email').value.trim();
  const password = document.getElementById('admin-pass').value;
  const { error } = await window.sb.auth.signInWithPassword({ email, password });
  if (error) {
    toast('Помилка входу: ' + error.message);
  } else {
    toast('Успішний вхід!');
    checkAuth();
  }
};

logoutBtn.onclick = async () => {
  await window.sb.auth.signOut();
  toast('Ви вийшли з акаунту');
  checkAuth();
};

// Orders management
async function loadOrders() {
  const wrap = document.getElementById('admin-orders-wrap');
  const { data, error } = await window.sb
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    wrap.innerHTML = `<p class="muted">Помилка завантаження: ${error.message}</p>`;
    return;
  }

  const newCount = data.filter(o => o.status === 'Нове').length;
  const revenue = data.filter(o => o.status !== 'Скасовано').reduce((s, o) => s + Number(o.total_price || 0), 0);
  document.getElementById('stat-new-orders').textContent = newCount;
  document.getElementById('stat-revenue').textContent = revenue.toLocaleString('uk-UA') + ' грн';

  if (!data.length) {
    wrap.innerHTML = '<p class="muted">Замовлень ще немає.</p>';
    return;
  }

  const statuses = ['Нове', 'В обробці', 'Відправлено', 'Виконано', 'Скасовано'];
  wrap.innerHTML = `<table class="specs-table">
    <tr><th>№</th><th>Дата</th><th>Клієнт</th><th>Товари</th><th>Сума</th><th>Статус</th><th></th></tr>
    ${data.map(o => {
      const dt = new Date(o.created_at).toLocaleString('uk-UA', { dateStyle: 'short', timeStyle: 'short' });
      const itemsText = Array.isArray(o.items)
        ? o.items.map(i => `${i.name} × ${i.qty}`).join('<br>')
        : '—';
      return `<tr>
        <td><strong>#${o.id}</strong></td>
        <td class="muted">${dt}</td>
        <td><strong>${o.customer_name}</strong><div class="muted">${o.phone}</div><div class="muted">${o.delivery}</div></td>
        <td style="font-size:13px">${itemsText}</td>
        <td><strong>${o.total_price} грн</strong></td>
        <td>
          <select class="status-select" onchange="updateOrderStatus(${o.id}, this.value)">
            ${statuses.map(st => `<option value="${st}" ${o.status === st ? 'selected' : ''}>${st}</option>`).join('')}
          </select>
        </td>
        <td><button class="icon-btn" onclick="deleteOrder(${o.id})" title="Видалити">🗑️</button></td>
      </tr>`;
    }).join('')}
  </table>`;
}

window.updateOrderStatus = async (id, status) => {
  const { error } = await window.sb.from('orders').update({ status }).eq('id', id);
  if (error) toast('Помилка: ' + error.message);
  else { toast(`Статус замовлення #${id} змінено на «${status}»`); loadOrders(); }
};

window.deleteOrder = async (id) => {
  if (!confirm(`Видалити замовлення #${id}?`)) return;
  const { error } = await window.sb.from('orders').delete().eq('id', id);
  if (error) toast('Помилка: ' + error.message);
  else { toast(`Замовлення #${id} видалено`); loadOrders(); }
};

document.getElementById('refresh-orders').onclick = loadOrders;

// Products management
let cachedProducts = [];
async function loadProducts() {
  const wrap = document.getElementById('admin-products-wrap');
  const { data, error } = await window.sb
    .from('products')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    wrap.innerHTML = `<p class="muted">Помилка завантаження: ${error.message}</p>`;
    return;
  }

  cachedProducts = data;
  document.getElementById('stat-products').textContent = data.length;

  wrap.innerHTML = `<table class="specs-table">
    <tr><th>Товар</th><th>Категорія</th><th>Бренд</th><th>Ціна</th><th>Бейдж</th><th>Дії</th></tr>
    ${data.map(p => {
      const img = Array.isArray(p.imgs) && p.imgs[0] ? p.imgs[0] : '';
      return `<tr>
        <td><div class="prod-mini"><img src="${img}" alt=""><div><strong>${p.name}</strong><div class="muted">Код: ${p.code}</div></div></div></td>
        <td>${p.cat_name}</td>
        <td>${p.brand}</td>
        <td><strong>${p.price} грн</strong>${p.old_price ? ` <span class="old-price">${p.old_price}</span>` : ''}</td>
        <td>${p.badge || '—'}</td>
        <td style="white-space:nowrap">
          <button class="icon-btn" onclick="editProduct('${p.id}')" title="Редагувати">✏️</button>
          <button class="icon-btn" onclick="deleteProduct('${p.id}')" title="Видалити">🗑️</button>
        </td>
      </tr>`;
    }).join('')}
  </table>`;
}

const prodModal = document.getElementById('prod-modal');
const prodForm = document.getElementById('prod-form');

document.getElementById('add-product-btn').onclick = () => {
  prodForm.reset();
  document.getElementById('pf-edit-id').value = '';
  document.getElementById('prod-modal-title').textContent = 'Новий товар';
  prodModal.classList.add('open');
};

document.getElementById('close-prod-modal').onclick = () => prodModal.classList.remove('open');

window.editProduct = (id) => {
  const p = cachedProducts.find(x => x.id === id);
  if (!p) return;
  document.getElementById('pf-edit-id').value = p.id;
  document.getElementById('pf-name').value = p.name;
  document.getElementById('pf-cat').value = p.cat;
  document.getElementById('pf-brand').value = p.brand;
  document.getElementById('pf-price').value = p.price;
  document.getElementById('pf-old-price').value = p.old_price || '';
  document.getElementById('pf-code').value = p.code;
  document.getElementById('pf-badge').value = p.badge || '';
  document.getElementById('pf-img').value = (Array.isArray(p.imgs) && p.imgs[0]) || '';
  document.getElementById('pf-desc').value = p.description || '';
  document.getElementById('prod-modal-title').textContent = 'Редагувати товар';
  prodModal.classList.add('open');
};

prodForm.onsubmit = async (e) => {
  e.preventDefault();
  const editId = document.getElementById('pf-edit-id').value;
  const cat = document.getElementById('pf-cat').value;
  const oldPriceVal = document.getElementById('pf-old-price').value;
  const imgUrl = document.getElementById('pf-img').value.trim();

  const existing = editId ? cachedProducts.find(x => x.id === editId) : null;
  const imgs = existing && Array.isArray(existing.imgs) && existing.imgs.length
    ? [imgUrl, ...existing.imgs.slice(1)]
    : [imgUrl];

  const payload = {
    name: document.getElementById('pf-name').value.trim(),
    cat,
    cat_name: CAT_NAMES[cat] || 'Інше',
    brand: document.getElementById('pf-brand').value.trim(),
    price: Number(document.getElementById('pf-price').value),
    old_price: oldPriceVal ? Number(oldPriceVal) : null,
    code: document.getElementById('pf-code').value.trim(),
    badge: document.getElementById('pf-badge').value.trim(),
    imgs,
    description: document.getElementById('pf-desc').value.trim()
  };

  let error;
  if (editId) {
    ({ error } = await window.sb.from('products').update(payload).eq('id', editId));
  } else {
    payload.id = 'prod-' + Date.now();
    payload.rating = 5.0;
    payload.in_stock = true;
    payload.specs = { 'Бренд': payload.brand, 'Категорія': payload.cat_name };
    ({ error } = await window.sb.from('products').insert(payload));
  }

  if (error) {
    toast('Помилка збереження: ' + error.message);
  } else {
    prodModal.classList.remove('open');
    toast(editId ? 'Товар оновлено!' : 'Новий товар додано!');
    loadProducts();
  }
};

window.deleteProduct = async (id) => {
  if (!confirm('Видалити цей товар із каталогу?')) return;
  const { error } = await window.sb.from('products').delete().eq('id', id);
  if (error) toast('Помилка: ' + error.message);
  else { toast('Товар видалено'); loadProducts(); }
};

checkAuth();
