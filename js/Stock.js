// Stock & Inventory Logic
document.addEventListener('DOMContentLoaded', loadPage);

function loadPage() {
  renderAlerts();
  renderExpiry();
  renderTable(DB.Medicines.getAll());
}

function renderAlerts() {
  const low = DB.Medicines.getLowStock();
  const exp30 = DB.Medicines.getExpiringSoon(30);
  const exp7 = DB.Medicines.getExpiringSoon(7);
  const allMeds = DB.Medicines.getAll();
  const totalValue = allMeds.reduce((s,m)=>(s + (m.stock||0)*(m.costPrice||m.price||0)),0);

  document.getElementById('stockAlerts').innerHTML = `
    <div class="border border-yellow-500/20 bg-yellow-500/8 rounded-2xl p-5">
      <div class="text-3xl font-syne font-bold text-yellow-400 mb-1">${low.length}</div>
      <div class="text-white/60 text-sm">Low Stock Items</div>
      ${low.length > 0 ? `<div class="text-xs text-yellow-400/70 mt-2">${low.slice(0,2).map(m=>m.name).join(', ')}${low.length>2?` +${low.length-2} more`:''}</div>` : '<div class="text-xs text-green-400 mt-2">All items well stocked ✓</div>'}
    </div>
    <div class="border border-red-500/20 bg-red-500/8 rounded-2xl p-5">
      <div class="text-3xl font-syne font-bold text-red-400 mb-1">${exp7.length}</div>
      <div class="text-white/60 text-sm">Expiring in 7 Days</div>
      ${exp7.length > 0 ? `<div class="text-xs text-red-400/70 mt-2">${exp7.slice(0,2).map(m=>m.name).join(', ')}${exp7.length>2?` +${exp7.length-2} more`:''}</div>` : '<div class="text-xs text-green-400 mt-2">No critical expiries ✓</div>'}
    </div>
    <div class="border border-brand-500/20 bg-brand-500/8 rounded-2xl p-5">
      <div class="text-2xl font-syne font-bold text-brand-400 mb-1">${formatCurrency(totalValue)}</div>
      <div class="text-white/60 text-sm">Total Stock Value</div>
      <div class="text-xs text-white/40 mt-2">${allMeds.length} medicines tracked</div>
    </div>
  `;
}

function renderExpiry() {
  const meds = DB.Medicines.getAll()
    .filter(m=>m.expiryDate)
    .sort((a,b)=>new Date(a.expiryDate)-new Date(b.expiryDate))
    .slice(0,10);

  const el = document.getElementById('expiryList');
  if (!meds.length) { el.innerHTML = '<div class="text-white/30 text-sm text-center py-4">No expiry data</div>'; return; }

  el.innerHTML = meds.map(m => {
    const days = Math.ceil((new Date(m.expiryDate)-new Date())/86400000);
    const pct = Math.max(0, Math.min(100, (days / 365) * 100));
    const color = days <= 7 ? 'bg-red-500' : days <= 30 ? 'bg-yellow-500' : 'bg-brand-500';
    const badge = days <= 0 ? 'badge-red' : days <= 7 ? 'badge-red' : days <= 30 ? 'badge-yellow' : 'badge-green';
    const label = days <= 0 ? 'Expired' : days <= 7 ? `${days}d left` : days <= 30 ? `${days}d left` : `${days}d`;
    return `
      <div class="flex items-center gap-4 py-2">
        <div class="flex-1">
          <div class="flex justify-between mb-1">
            <span class="text-sm text-white">${m.name}</span>
            <span class="badge ${badge} text-xs">${label}</span>
          </div>
          <div class="h-1.5 bg-white/5 rounded-full overflow-hidden">
            <div class="${color} h-full rounded-full" style="width:${pct}%"></div>
          </div>
        </div>
        <div class="text-xs text-white/40 w-24 text-right">${formatDate(m.expiryDate)}</div>
      </div>
    `;
  }).join('');
}

function renderTable(meds) {
  const tbody = document.getElementById('stockTable');
  if (!meds.length) { tbody.innerHTML = `<tr><td colspan="8" class="text-center py-10 text-white/30">No stock data</td></tr>`; return; }
  tbody.innerHTML = meds.map(m => {
    const val = (m.stock||0) * (m.costPrice||m.price||0);
    const status = m.stock <= 0 ? ['badge-red','Out'] : m.stock <= (m.minStock||10) ? ['badge-yellow','Low'] : ['badge-green','OK'];
    const expDays = m.expiryDate ? Math.ceil((new Date(m.expiryDate)-new Date())/86400000) : null;
    return `
      <tr>
        <td><div class="font-medium text-white">${m.name}</div><div class="text-xs text-white/35">${m.batchNo||''}</div></td>
        <td><span class="badge badge-blue">${m.category||'—'}</span></td>
        <td>
          <div class="flex items-center gap-2">
            <span class="font-bold ${m.stock<=(m.minStock||10)?'text-yellow-400':'text-white'}">${m.stock||0}</span>
            <div class="w-16 h-1.5 bg-white/5 rounded-full overflow-hidden">
              <div class="${m.stock<=(m.minStock||10)?'bg-yellow-500':'bg-brand-500'} h-full rounded-full" style="width:${Math.min(100,(m.stock/(m.minStock*5||50))*100)}%"></div>
            </div>
          </div>
        </td>
        <td class="text-white/50">${m.minStock||10}</td>
        <td class="text-brand-400 font-medium">${formatCurrency(val)}</td>
        <td class="text-xs ${expDays!==null&&expDays<=30?'text-red-400':'text-white/50'}">${m.expiryDate?formatDate(m.expiryDate):'—'}</td>
        <td><span class="badge ${status[0]}">${status[1]}</span></td>
        <td>
          <button onclick="quickAdjust('${m.id}')" class="text-xs bg-brand-500/10 text-brand-400 hover:bg-brand-500/20 px-2.5 py-1.5 rounded-lg transition">Adjust</button>
        </td>
      </tr>
    `;
  }).join('');
}

function filterStock() {
  const q = document.getElementById('stockSearch').value.toLowerCase();
  const all = DB.Medicines.getAll();
  renderTable(q ? all.filter(m=>m.name?.toLowerCase().includes(q)||m.category?.toLowerCase().includes(q)) : all);
}

function openAdjustModal() {
  const sel = document.getElementById('adj_med');
  const meds = DB.Medicines.getAll();
  sel.innerHTML = meds.map(m=>`<option value="${m.id}">${m.name} (Current: ${m.stock})</option>`).join('');
  document.getElementById('adjustModal').classList.remove('hidden');
}

function quickAdjust(id) {
  openAdjustModal();
  document.getElementById('adj_med').value = id;
}

function applyAdjustment() {
  const medId = document.getElementById('adj_med').value;
  const type = document.getElementById('adj_type').value;
  const qty = parseInt(document.getElementById('adj_qty').value)||0;
  const reason = document.getElementById('adj_reason').value.trim();
  if (!medId) { toast('Select a medicine','error'); return; }
  if (qty <= 0) { toast('Enter valid quantity','error'); return; }
  if (!reason) { toast('Reason is required','error'); return; }
  DB.Medicines.adjustStock(medId, type==='add'?qty:-qty, reason);
  toast('Stock adjusted successfully');
  document.getElementById('adjustModal').classList.add('hidden');
  loadPage();
}

function exportStock() {
  const meds = DB.Medicines.getAll();
  const csv = ['Medicine,Category,Stock,MinStock,Price,CostPrice,ExpiryDate,BatchNo,Barcode',
    ...meds.map(m=>[m.name,m.category,m.stock,m.minStock,m.price,m.costPrice,m.expiryDate,m.batchNo,m.barcode].join(','))
  ].join('\n');
  const blob = new Blob([csv],{type:'text/csv'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='stock_report_'+new Date().toISOString().split('T')[0]+'.csv';a.click();
  toast('Stock exported as CSV');
}