// Medicines Page Logic
let editingId = null;
let allMeds = [];

document.addEventListener('DOMContentLoaded', () => {
  loadPage();
});

function loadPage() {
  allMeds = DB.Medicines.getAll();
  renderStats();
  populateCategories();
  renderTable(allMeds);
}

function renderStats() {
  const low = DB.Medicines.getLowStock();
  const exp = DB.Medicines.getExpiringSoon(30);
  const stats = [
    { label:'Total Medicines', value: allMeds.length, icon:'💊', color:'bg-brand-500/10 border-brand-500/20' },
    { label:'Low Stock', value: low.length, icon:'⚠️', color:'bg-yellow-500/10 border-yellow-500/20' },
    { label:'Expiring Soon', value: exp.length, icon:'📅', color:'bg-red-500/10 border-red-500/20' },
    { label:'Out of Stock', value: allMeds.filter(m=>m.stock<=0).length, icon:'❌', color:'bg-purple-500/10 border-purple-500/20' },
  ];
  document.getElementById('medStats').innerHTML = stats.map(s=>`
    <div class="border rounded-xl p-4 ${s.color}">
      <div class="text-2xl mb-2">${s.icon}</div>
      <div class="text-2xl font-syne font-bold text-white">${s.value}</div>
      <div class="text-xs text-white/40 mt-1">${s.label}</div>
    </div>
  `).join('');
}

function populateCategories() {
  const cats = [...new Set(allMeds.map(m=>m.category).filter(Boolean))];
  const sel = document.getElementById('categoryFilter');
  const cur = sel.value;
  sel.innerHTML = '<option value="">All Categories</option>' + cats.map(c=>`<option value="${c}" ${c===cur?'selected':''}>${c}</option>`).join('');
}

function renderTable(meds) {
  const tbody = document.getElementById('medicineTable');
  if (meds.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center py-12 text-white/30">No medicines found</td></tr>`;
    return;
  }
  tbody.innerHTML = meds.map(m => {
    const stockStatus = m.stock <= 0 ? ['badge-red','Out of Stock'] : m.stock <= (m.minStock||10) ? ['badge-yellow','Low Stock'] : ['badge-green','In Stock'];
    const expDays = m.expiryDate ? Math.ceil((new Date(m.expiryDate)-new Date())/86400000) : 999;
    const expBadge = expDays <= 7 ? 'badge-red' : expDays <= 30 ? 'badge-yellow' : '';
    return `
      <tr>
        <td>
          <div class="font-medium text-white">${m.name}</div>
          <div class="text-xs text-white/40">${m.genericName||''} ${m.manufacturer?'· '+m.manufacturer:''}</div>
        </td>
        <td><span class="badge badge-blue">${m.category||'—'}</span></td>
        <td>
          <div class="font-medium">${m.stock||0}</div>
          ${m.batchNo?`<div class="text-xs text-white/35">Batch: ${m.batchNo}</div>`:''}
        </td>
        <td>
          <div class="text-brand-400 font-medium">${formatCurrency(m.price)}</div>
          ${m.costPrice?`<div class="text-xs text-white/35">Cost: ${formatCurrency(m.costPrice)}</div>`:''}
        </td>
        <td>
          ${m.expiryDate ? `<span class="${expBadge?'badge '+expBadge:''} text-xs">${formatDate(m.expiryDate)}</span>` : '—'}
        </td>
        <td class="text-xs text-white/50">${m.barcode||'—'}</td>
        <td><span class="badge ${stockStatus[0]}">${stockStatus[1]}</span></td>
        <td>
          <div class="flex items-center gap-2">
            <button onclick="viewMed('${m.id}')" class="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition" title="View">
              <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>
            </button>
            <button onclick="editMed('${m.id}')" class="p-1.5 rounded-lg bg-brand-500/10 hover:bg-brand-500/20 text-brand-400 transition" title="Edit">
              <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
            </button>
            <button onclick="delMed('${m.id}')" class="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition" title="Delete">
              <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function filterMedicines() {
  const q = document.getElementById('searchInput').value.toLowerCase();
  const cat = document.getElementById('categoryFilter').value;
  const stock = document.getElementById('stockFilter').value;

  let meds = allMeds;
  if (q) meds = meds.filter(m => m.name?.toLowerCase().includes(q) || m.genericName?.toLowerCase().includes(q) || m.barcode?.includes(q));
  if (cat) meds = meds.filter(m => m.category === cat);
  if (stock === 'low') meds = meds.filter(m => m.stock > 0 && m.stock <= (m.minStock||10));
  if (stock === 'out') meds = meds.filter(m => m.stock <= 0);
  if (stock === 'ok') meds = meds.filter(m => m.stock > (m.minStock||10));

  renderTable(meds);
}

function openModal(id = null) {
  editingId = id;
  document.getElementById('modalTitle').textContent = id ? 'Edit Medicine' : 'Add Medicine';
  const fields = ['name','generic','category','price','costPrice','stock','minStock','expiry','batch','barcode','manufacturer','instructions'];
  fields.forEach(f => { const el = document.getElementById('f_'+f); if(el) el.value = ''; });

  if (id) {
    const m = DB.Medicines.getById(id);
    if (m) {
      document.getElementById('f_name').value = m.name||'';
      document.getElementById('f_generic').value = m.genericName||'';
      document.getElementById('f_category').value = m.category||'';
      document.getElementById('f_price').value = m.price||'';
      document.getElementById('f_costPrice').value = m.costPrice||'';
      document.getElementById('f_stock').value = m.stock||0;
      document.getElementById('f_minStock').value = m.minStock||10;
      document.getElementById('f_expiry').value = m.expiryDate||'';
      document.getElementById('f_batch').value = m.batchNo||'';
      document.getElementById('f_barcode').value = m.barcode||'';
      document.getElementById('f_manufacturer').value = m.manufacturer||'';
      document.getElementById('f_instructions').value = m.instructions||'';
    }
  }
  document.getElementById('medModal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('medModal').classList.add('hidden');
  editingId = null;
}

function saveMedicine() {
  const name = document.getElementById('f_name').value.trim();
  const price = parseFloat(document.getElementById('f_price').value);
  const category = document.getElementById('f_category').value;
  if (!name) { toast('Medicine name is required','error'); return; }
  if (!price || price <= 0) { toast('Valid price is required','error'); return; }
  if (!category) { toast('Category is required','error'); return; }

  const data = {
    name, category,
    genericName: document.getElementById('f_generic').value.trim(),
    price,
    costPrice: parseFloat(document.getElementById('f_costPrice').value)||0,
    stock: parseInt(document.getElementById('f_stock').value)||0,
    minStock: parseInt(document.getElementById('f_minStock').value)||10,
    expiryDate: document.getElementById('f_expiry').value,
    batchNo: document.getElementById('f_batch').value.trim(),
    barcode: document.getElementById('f_barcode').value.trim(),
    manufacturer: document.getElementById('f_manufacturer').value.trim(),
    instructions: document.getElementById('f_instructions').value.trim()
  };

  if (editingId) {
    DB.Medicines.update(editingId, data);
    toast('Medicine updated successfully');
  } else {
    DB.Medicines.add(data);
    toast('Medicine added successfully');
  }
  closeModal();
  loadPage();
}

function editMed(id) { openModal(id); }

function delMed(id) {
  const m = DB.Medicines.getById(id);
  confirmDel(`Delete "${m?.name}"? This cannot be undone.`, () => {
    DB.Medicines.delete(id);
    toast('Medicine deleted','warning');
    loadPage();
  });
}

function viewMed(id) {
  const m = DB.Medicines.getById(id);
  if (!m) return;
  const expDays = m.expiryDate ? Math.ceil((new Date(m.expiryDate)-new Date())/86400000) : null;
  document.getElementById('viewContent').innerHTML = `
    <div class="space-y-4">
      <div class="flex items-start gap-4">
        <div class="w-14 h-14 bg-brand-500/15 rounded-2xl flex items-center justify-center text-2xl">💊</div>
        <div>
          <h2 class="font-syne font-bold text-white text-xl">${m.name}</h2>
          <p class="text-white/50 text-sm">${m.genericName||''}</p>
          <span class="badge badge-blue mt-1">${m.category||'—'}</span>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        ${[
          ['Selling Price', formatCurrency(m.price)],
          ['Cost Price', formatCurrency(m.costPrice)],
          ['Stock', m.stock + ' units'],
          ['Min Stock', (m.minStock||10) + ' units'],
          ['Batch No.', m.batchNo||'—'],
          ['Barcode', m.barcode||'—'],
          ['Manufacturer', m.manufacturer||'—'],
          ['Expiry Date', m.expiryDate ? formatDate(m.expiryDate) + (expDays !== null ? ` (${expDays}d)` : '') : '—'],
        ].map(([k,v])=>`<div class="bg-white/4 rounded-xl p-3"><div class="text-xs text-white/40 mb-1">${k}</div><div class="text-sm text-white font-medium">${v}</div></div>`).join('')}
      </div>
      ${m.instructions ? `<div class="bg-brand-500/8 border border-brand-500/15 rounded-xl p-4"><div class="text-xs text-brand-400 mb-1 font-semibold uppercase">Dosage Instructions</div><div class="text-sm text-white/80">${m.instructions}</div></div>` : ''}
    </div>
  `;
  document.getElementById('viewModal').classList.remove('hidden');
}