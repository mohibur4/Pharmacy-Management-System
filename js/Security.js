// Security & Compliance Logic
document.addEventListener('DOMContentLoaded', loadPage);

function loadPage() {
  updateStatusCards();
  renderAuditTable(DB.getAll(DB.KEYS.audit).slice().reverse().slice(0, 200));
  loadSettings();
  startSessionTimer();
}

function updateStatusCards() {
  const logs = DB.getAll(DB.KEYS.audit);
  document.getElementById('auditCount').textContent = logs.length + ' entries';

  // Storage estimation
  let totalSize = 0;
  for (let key in localStorage) {
    if (localStorage.hasOwnProperty(key) && key.startsWith('pp_')) {
      totalSize += localStorage[key].length;
    }
  }
  const kb = (totalSize / 1024).toFixed(1);
  document.getElementById('storageInfo').textContent = kb + ' KB used';
}

function renderAuditTable(logs) {
  const tbody = document.getElementById('auditTable');
  if (!logs.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-center py-10 text-white/30">No audit records</td></tr>`;
    return;
  }
  const actionColors = {
    INSERT: 'badge-green', UPDATE: 'badge-blue',
    DELETE: 'badge-red', STOCK_ADJUST: 'badge-yellow'
  };
  tbody.innerHTML = logs.slice(0, 100).map(log => `
    <tr>
      <td class="text-xs text-white/50">${new Date(log.timestamp).toLocaleString()}</td>
      <td><span class="badge ${actionColors[log.action] || 'badge-purple'} text-xs">${log.action}</span></td>
      <td class="text-white/70 text-xs capitalize">${log.table || '—'}</td>
      <td class="font-mono text-xs text-white/40">${(log.recordId || '—').toString().slice(0, 30)}</td>
      <td class="text-xs text-white/60">${log.user || 'Admin'}</td>
    </tr>
  `).join('');
}

function filterAudit() {
  const action = document.getElementById('auditFilter').value;
  const q = document.getElementById('auditSearch').value.toLowerCase();
  let logs = DB.getAll(DB.KEYS.audit).slice().reverse();
  if (action) logs = logs.filter(l => l.action === action);
  if (q) logs = logs.filter(l =>
    l.action?.toLowerCase().includes(q) ||
    l.table?.toLowerCase().includes(q) ||
    l.recordId?.toLowerCase().includes(q)
  );
  renderAuditTable(logs);
}

function loadSettings() {
  const settings = DB.Settings.get();
  document.querySelectorAll('.setting-toggle').forEach(btn => {
    const key = btn.dataset.key;
    if (settings[key] === false) btn.classList.remove('active');
    else if (settings[key] === true) btn.classList.add('active');
  });
}

function toggleSetting(btn, key) {
  btn.classList.toggle('active');
  const val = btn.classList.contains('active');
  DB.Settings.set({ [key]: val });
  toast(`${key} ${val ? 'enabled' : 'disabled'}`);
}

function changePassword() {
  const cur = document.getElementById('curPass').value;
  const newP = document.getElementById('newPass').value;
  const conf = document.getElementById('confPass').value;
  const storedPass = localStorage.getItem('pp_password') || 'admin123';

  if (cur !== storedPass) { toast('Current password incorrect', 'error'); return; }
  if (newP.length < 8) { toast('New password must be at least 8 characters', 'error'); return; }
  if (newP !== conf) { toast('Passwords do not match', 'error'); return; }

  localStorage.setItem('pp_password', newP);
  document.getElementById('curPass').value = '';
  document.getElementById('newPass').value = '';
  document.getElementById('confPass').value = '';
  DB.log('UPDATE', 'security', 'password_changed');
  toast('Password updated successfully');
}

function createBackup() {
  const backup = {
    version: '1.0',
    timestamp: new Date().toISOString(),
    data: {
      medicines: DB.Medicines.getAll(),
      sales: DB.Sales.getAll(),
      customers: DB.Customers.getAll(),
      suppliers: DB.Suppliers.getAll(),
      purchases: DB.Purchases.getAll(),
      settings: DB.Settings.get(),
      auditLog: DB.getAll(DB.KEYS.audit).slice(-100)
    }
  };
  const json = JSON.stringify(backup, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `pharmaplus_backup_${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  DB.log('INSERT', 'backup', 'full_backup_created');
  toast('Backup downloaded successfully');
}

function restoreBackup(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const backup = JSON.parse(e.target.result);
      if (!backup.data || !backup.version) throw new Error('Invalid backup format');

      if (!confirm(`Restore backup from ${new Date(backup.timestamp).toLocaleString()}?\n\nThis will REPLACE all current data!`)) return;

      const d = backup.data;
      if (d.medicines) localStorage.setItem(DB.KEYS.medicines, JSON.stringify(d.medicines));
      if (d.sales) localStorage.setItem(DB.KEYS.sales, JSON.stringify(d.sales));
      if (d.customers) localStorage.setItem(DB.KEYS.customers, JSON.stringify(d.customers));
      if (d.suppliers) localStorage.setItem(DB.KEYS.suppliers, JSON.stringify(d.suppliers));
      if (d.purchases) localStorage.setItem(DB.KEYS.purchases, JSON.stringify(d.purchases));
      if (d.settings) localStorage.setItem(DB.KEYS.settings, JSON.stringify(d.settings));

      DB.log('UPDATE', 'backup', 'restored_from_file');
      toast('Backup restored successfully!');
      setTimeout(() => location.reload(), 1500);
    } catch (err) {
      toast('Invalid backup file: ' + err.message, 'error');
    }
  };
  reader.readAsText(file);
  input.value = '';
}

function clearAllData() {
  if (!confirm('⚠️ WARNING: This will delete ALL pharmacy data permanently!\n\nType "DELETE" to confirm:')) return;
  const input = prompt('Type DELETE to confirm:');
  if (input !== 'DELETE') { toast('Cancelled - data not deleted'); return; }

  Object.values(DB.KEYS).forEach(k => localStorage.removeItem(k));
  localStorage.removeItem('pp_seeded');
  toast('All data cleared. Reloading...', 'warning');
  setTimeout(() => window.location.href = '../index.html', 1500);
}

function exportAuditLog() {
  const logs = DB.getAll(DB.KEYS.audit);
  const csv = ['Timestamp,Action,Table,Record ID,User',
    ...logs.map(l => [
      new Date(l.timestamp).toLocaleString(),
      l.action, l.table, l.recordId || '—', l.user || 'Admin'
    ].join(','))
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'audit_log_' + new Date().toISOString().split('T')[0] + '.csv';
  a.click();
  toast('Audit log exported');
}

function startSessionTimer() {
  const start = Date.now();
  setInterval(() => {
    const elapsed = Math.floor((Date.now() - start) / 60000);
    document.getElementById('sessionTime').textContent = `${elapsed}m active`;
  }, 30000);
}