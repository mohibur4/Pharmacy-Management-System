// PharmaPlus - Database Engine (LocalStorage)
// All data CRUD operations

const DB = {
  // ─── Keys ──────────────────────────
  KEYS: {
    medicines: 'pp_medicines',
    sales: 'pp_sales',
    customers: 'pp_customers',
    suppliers: 'pp_suppliers',
    stock: 'pp_stock',
    purchases: 'pp_purchases',
    settings: 'pp_settings',
    users: 'pp_users',
    audit: 'pp_audit',
  },

  // ─── Generic CRUD ──────────────────
  getAll(key) {
    try { return JSON.parse(localStorage.getItem(key) || '[]'); }
    catch { return []; }
  },
  save(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
  },
  getById(key, id) {
    return this.getAll(key).find(i => i.id === id) || null;
  },
  insert(key, record) {
    const all = this.getAll(key);
    record.id = record.id || 'id_' + Date.now() + '_' + Math.random().toString(36).slice(2,6);
    record.createdAt = record.createdAt || new Date().toISOString();
    all.push(record);
    this.save(key, all);
    this.log('INSERT', key, record.id);
    return record;
  },
  update(key, id, updates) {
    const all = this.getAll(key);
    const idx = all.findIndex(i => i.id === id);
    if (idx === -1) return null;
    all[idx] = { ...all[idx], ...updates, updatedAt: new Date().toISOString() };
    this.save(key, all);
    this.log('UPDATE', key, id);
    return all[idx];
  },
  delete(key, id) {
    const all = this.getAll(key).filter(i => i.id !== id);
    this.save(key, all);
    this.log('DELETE', key, id);
  },

  // ─── Audit Log ─────────────────────
  log(action, table, recordId) {
    const logs = this.getAll(this.KEYS.audit);
    logs.push({
      id: 'log_' + Date.now(),
      action, table, recordId,
      user: 'Admin',
      timestamp: new Date().toISOString()
    });
    // Keep last 500 logs
    if (logs.length > 500) logs.splice(0, logs.length - 500);
    localStorage.setItem(this.KEYS.audit, JSON.stringify(logs));
  },

  // ─── Medicines ─────────────────────
  Medicines: {
    getAll() { return DB.getAll(DB.KEYS.medicines); },
    add(m) { return DB.insert(DB.KEYS.medicines, m); },
    update(id, data) { return DB.update(DB.KEYS.medicines, id, data); },
    delete(id) { return DB.delete(DB.KEYS.medicines, id); },
    getById(id) { return DB.getById(DB.KEYS.medicines, id); },
    search(q) {
      const all = this.getAll();
      const lower = q.toLowerCase();
      return all.filter(m =>
        m.name?.toLowerCase().includes(lower) ||
        m.category?.toLowerCase().includes(lower) ||
        m.genericName?.toLowerCase().includes(lower) ||
        m.barcode?.includes(q)
      );
    },
    getLowStock() { return this.getAll().filter(m => m.stock <= (m.minStock || 10)); },
    getExpiringSoon(days = 30) {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() + days);
      return this.getAll().filter(m => {
        if (!m.expiryDate) return false;
        return new Date(m.expiryDate) <= cutoff;
      });
    },
    adjustStock(id, qty, reason) {
      const med = this.getById(id);
      if (!med) return;
      const newStock = (med.stock || 0) + qty;
      DB.update(DB.KEYS.medicines, id, { stock: Math.max(0, newStock) });
      DB.log('STOCK_ADJUST', 'medicines', id + ' qty:' + qty + ' reason:' + reason);
    }
  },

  // ─── Sales ─────────────────────────
  Sales: {
    getAll() { return DB.getAll(DB.KEYS.sales); },
    add(s) {
      // Deduct stock
      (s.items || []).forEach(item => {
        DB.Medicines.adjustStock(item.medicineId, -item.qty, 'Sale: ' + s.id);
      });
      return DB.insert(DB.KEYS.sales, s);
    },
    getById(id) { return DB.getById(DB.KEYS.sales, id); },
    getByCustomer(customerId) { return this.getAll().filter(s => s.customerId === customerId); },
    getTodayTotal() {
      const today = new Date().toDateString();
      return this.getAll()
        .filter(s => new Date(s.createdAt).toDateString() === today)
        .reduce((sum, s) => sum + (s.total || 0), 0);
    },
    getMonthTotal() {
      const now = new Date();
      return this.getAll()
        .filter(s => {
          const d = new Date(s.createdAt);
          return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        })
        .reduce((sum, s) => sum + (s.total || 0), 0);
    },
    getLast7Days() {
      const days = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const label = d.toLocaleDateString('en', { weekday: 'short' });
        const total = this.getAll()
          .filter(s => new Date(s.createdAt).toDateString() === d.toDateString())
          .reduce((sum, s) => sum + (s.total || 0), 0);
        days.push({ label, total });
      }
      return days;
    },
    getLast30Days() {
      const days = [];
      for (let i = 29; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const label = d.getDate() + '/' + (d.getMonth()+1);
        const total = this.getAll()
          .filter(s => new Date(s.createdAt).toDateString() === d.toDateString())
          .reduce((sum, s) => sum + (s.total || 0), 0);
        days.push({ label, total });
      }
      return days;
    }
  },

  // ─── Customers ─────────────────────
  Customers: {
    getAll() { return DB.getAll(DB.KEYS.customers); },
    add(c) { return DB.insert(DB.KEYS.customers, c); },
    update(id, data) { return DB.update(DB.KEYS.customers, id, data); },
    delete(id) { return DB.delete(DB.KEYS.customers, id); },
    getById(id) { return DB.getById(DB.KEYS.customers, id); },
    addPoints(id, points) {
      const c = this.getById(id);
      if (!c) return;
      DB.update(DB.KEYS.customers, id, { loyaltyPoints: (c.loyaltyPoints || 0) + points });
    }
  },

  // ─── Suppliers ─────────────────────
  Suppliers: {
    getAll() { return DB.getAll(DB.KEYS.suppliers); },
    add(s) { return DB.insert(DB.KEYS.suppliers, s); },
    update(id, data) { return DB.update(DB.KEYS.suppliers, id, data); },
    delete(id) { return DB.delete(DB.KEYS.suppliers, id); },
    getById(id) { return DB.getById(DB.KEYS.suppliers, id); }
  },

  // ─── Purchases ─────────────────────
  Purchases: {
    getAll() { return DB.getAll(DB.KEYS.purchases); },
    add(p) {
      // Add stock
      (p.items || []).forEach(item => {
        DB.Medicines.adjustStock(item.medicineId, item.qty, 'Purchase: ' + p.id);
      });
      return DB.insert(DB.KEYS.purchases, p);
    }
  },

  // ─── Settings ──────────────────────
  Settings: {
    get() {
      try { return JSON.parse(localStorage.getItem(DB.KEYS.settings) || '{}'); }
      catch { return {}; }
    },
    set(data) {
      const cur = this.get();
      localStorage.setItem(DB.KEYS.settings, JSON.stringify({ ...cur, ...data }));
    }
  },

  // ─── Seed Demo Data ────────────────
  seed() {
    if (localStorage.getItem('pp_seeded')) return;

    const medicines = [
      { name:'Paracetamol 500mg', category:'Analgesic', genericName:'Paracetamol', stock:250, minStock:50, price:5, costPrice:3, barcode:'8801234001', expiryDate:'2026-08-01', manufacturer:'Beximco', batchNo:'BX2024A' },
      { name:'Amoxicillin 250mg', category:'Antibiotic', genericName:'Amoxicillin', stock:80, minStock:30, price:18, costPrice:12, barcode:'8801234002', expiryDate:'2026-03-15', manufacturer:'Square', batchNo:'SQ2024B' },
      { name:'Metformin 500mg', category:'Antidiabetic', genericName:'Metformin HCl', stock:15, minStock:40, price:22, costPrice:14, barcode:'8801234003', expiryDate:'2026-11-20', manufacturer:'Incepta', batchNo:'IN2024C' },
      { name:'Omeprazole 20mg', category:'Antacid', genericName:'Omeprazole', stock:120, minStock:25, price:15, costPrice:9, barcode:'8801234004', expiryDate:'2025-12-31', manufacturer:'Renata', batchNo:'RN2024D' },
      { name:'Atorvastatin 10mg', category:'Cardiovascular', genericName:'Atorvastatin', stock:8, minStock:20, price:45, costPrice:30, barcode:'8801234005', expiryDate:'2026-07-10', manufacturer:'ACI', batchNo:'AC2024E' },
      { name:'Cetirizine 10mg', category:'Antihistamine', genericName:'Cetirizine', stock:200, minStock:50, price:8, costPrice:5, barcode:'8801234006', expiryDate:'2027-01-15', manufacturer:'Beximco', batchNo:'BX2024F' },
      { name:'Azithromycin 500mg', category:'Antibiotic', genericName:'Azithromycin', stock:45, minStock:20, price:35, costPrice:22, barcode:'8801234007', expiryDate:'2026-05-30', manufacturer:'Square', batchNo:'SQ2024G' },
      { name:'Lisinopril 5mg', category:'Cardiovascular', genericName:'Lisinopril', stock:5, minStock:15, price:28, costPrice:18, barcode:'8801234008', expiryDate:'2026-09-12', manufacturer:'Incepta', batchNo:'IN2024H' },
    ];

    const customers = [
      { name:'Rahim Hossain', phone:'01711223344', email:'rahim@email.com', address:'Dhaka', loyaltyPoints:250, bloodGroup:'A+' },
      { name:'Fatema Begum', phone:'01811334455', email:'fatema@email.com', address:'Chittagong', loyaltyPoints:180, bloodGroup:'B+' },
      { name:'Karim Ahmed', phone:'01911445566', email:'karim@email.com', address:'Sylhet', loyaltyPoints:90, bloodGroup:'O+' },
    ];

    const suppliers = [
      { name:'Beximco Pharma', contact:'01711000001', email:'supply@beximco.com', address:'Dhaka', rating:5, pendingAmount:0 },
      { name:'Square Pharmaceuticals', contact:'01711000002', email:'supply@square.com', address:'Dhaka', rating:5, pendingAmount:15000 },
      { name:'Incepta Pharma', contact:'01711000003', email:'supply@incepta.com', address:'Dhaka', rating:4, pendingAmount:0 },
    ];

    medicines.forEach(m => DB.Medicines.add(m));
    customers.forEach(c => DB.Customers.add(c));
    suppliers.forEach(s => DB.Suppliers.add(s));

    // Seed some sales
    const meds = DB.Medicines.getAll();
    const custs = DB.Customers.getAll();
    for (let i = 0; i < 20; i++) {
      const d = new Date();
      d.setDate(d.getDate() - Math.floor(Math.random() * 14));
      const item = meds[Math.floor(Math.random() * meds.length)];
      const qty = Math.floor(Math.random() * 5) + 1;
      const total = item.price * qty;
      DB.insert(DB.KEYS.sales, {
        items: [{ medicineId: item.id, name: item.name, qty, price: item.price, subtotal: total }],
        customerId: custs[Math.floor(Math.random() * custs.length)]?.id || null,
        subtotal: total, discount: 0, tax: 0, total,
        paymentMethod: ['cash','card','bkash'][Math.floor(Math.random()*3)],
        status: 'paid',
        createdAt: d.toISOString()
      });
    }

    localStorage.setItem('pp_seeded', '1');
  }
};

// Toast notification
function toast(msg, type = 'success') {
  const existing = document.getElementById('toast');
  if (existing) existing.remove();
  const t = document.createElement('div');
  t.id = 'toast';
  const colors = { success:'border-brand-500/30 text-brand-300', error:'border-red-500/30 text-red-300', warning:'border-yellow-500/30 text-yellow-300' };
  t.className = `fixed bottom-6 right-6 z-[999] bg-dark-800 border ${colors[type]||colors.success} rounded-xl px-5 py-3 text-sm shadow-2xl flex items-center gap-3`;
  const icons = { success:'✓', error:'✕', warning:'⚠' };
  t.innerHTML = `<span class="text-lg">${icons[type]||'✓'}</span><span>${msg}</span>`;
  document.body.appendChild(t);
  setTimeout(() => { t.style.opacity='0'; t.style.transform='translateY(10px)'; setTimeout(()=>t.remove(), 300); }, 3000);
}

// Format currency
function formatCurrency(n) { return '৳' + (n||0).toLocaleString('en-BD', { minimumFractionDigits:2, maximumFractionDigits:2 }); }

// Format date
function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-BD', { day:'2-digit', month:'short', year:'numeric' });
}

// Confirm dialog
function confirmDel(msg, cb) {
  if (confirm(msg || 'Are you sure you want to delete this?')) cb();
}

// Active nav
function setActiveNav() {
  const path = window.location.pathname;
  document.querySelectorAll('.nav-item').forEach(a => {
    a.classList.remove('active');
    if (a.getAttribute('href') && path.endsWith(a.getAttribute('href').replace('../','').replace('./',''))) {
      a.classList.add('active');
    }
  });
  // Dashboard
  if (path.endsWith('index.html') || path.endsWith('/')) {
    document.querySelector('.nav-item[href="index.html"]')?.classList.add('active');
  }
}

// Initialize
DB.seed();
document.addEventListener('DOMContentLoaded', setActiveNav);