// Customers Logic
let editingId = null;

document.addEventListener('DOMContentLoaded', loadPage);

function loadPage() {
  renderCards(DB.Customers.getAll());
}

function renderCards(customers) {
  const el = document.getElementById('custCards');
  if (!customers.length) {
    el.innerHTML = `<div class="col-span-3 text-center py-16 text-white/30">No customers yet. Add your first customer!</div>`;
    return;
  }
  el.innerHTML = customers.map(c => {
    const sales = DB.Sales.getByCustomer(c.id);
    const totalSpent = sales.reduce((s,x)=>s+(x.total||0),0);
    const initials = c.name.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase();
    const colors = ['bg-brand-500','bg-blue-500','bg-purple-500','bg-pink-500','bg-orange-500'];
    const color = colors[c.name.charCodeAt(0) % colors.length];
    return `
      <div class="bg-dark-800 border border-white/5 rounded-2xl p-5 hover:border-brand-500/20 transition cursor-pointer" onclick="viewProfile('${c.id}')">
        <div class="flex items-start justify-between mb-4">
          <div class="flex items-center gap-3">
            <div class="w-11 h-11 ${color} rounded-xl flex items-center justify-center font-syne font-bold text-white">${initials}</div>
            <div>
              <div class="font-medium text-white">${c.name}</div>
              <div class="text-xs text-white/40">${c.phone||'No phone'}</div>
            </div>
          </div>
          <div class="flex gap-1">
            <button onclick="event.stopPropagation();openModal('${c.id}')" class="p-1.5 rounded-lg bg-brand-500/10 text-brand-400 hover:bg-brand-500/20 transition">
              <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
            </button>
            <button onclick="event.stopPropagation();delCustomer('${c.id}')" class="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition">
              <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
            </button>
          </div>
        </div>
        <div class="grid grid-cols-3 gap-3">
          <div class="bg-white/4 rounded-xl p-2.5 text-center">
            <div class="text-sm font-bold text-brand-400">${sales.length}</div>
            <div class="text-xs text-white/40">Purchases</div>
          </div>
          <div class="bg-white/4 rounded-xl p-2.5 text-center">
            <div class="text-sm font-bold text-white">${formatCurrency(totalSpent).replace('৳','')}</div>
            <div class="text-xs text-white/40">Spent</div>
          </div>
          <div class="bg-white/4 rounded-xl p-2.5 text-center">
            <div class="text-sm font-bold text-yellow-400">⭐${c.loyaltyPoints||0}</div>
            <div class="text-xs text-white/40">Points</div>
          </div>
        </div>
        ${c.bloodGroup?`<div class="mt-3 flex gap-2"><span class="badge badge-red">${c.bloodGroup}</span>${c.address?`<span class="text-xs text-white/30 truncate">${c.address}</span>`:''}</div>`:''}
      </div>
    `;
  }).join('');
}

function filterCustomers() {
  const q = document.getElementById('custSearch').value.toLowerCase();
  const all = DB.Customers.getAll();
  renderCards(q ? all.filter(c=>c.name?.toLowerCase().includes(q)||c.phone?.includes(q)||c.email?.toLowerCase().includes(q)) : all);
}

function openModal(id=null) {
  editingId=id;
  document.getElementById('custModalTitle').textContent = id?'Edit Customer':'Add Customer';
  ['name','phone','email','address','blood','dob','notes'].forEach(f=>{const el=document.getElementById('cf_'+f);if(el)el.value='';});
  if(id){const c=DB.Customers.getById(id);if(c){document.getElementById('cf_name').value=c.name||'';document.getElementById('cf_phone').value=c.phone||'';document.getElementById('cf_email').value=c.email||'';document.getElementById('cf_address').value=c.address||'';document.getElementById('cf_blood').value=c.bloodGroup||'';document.getElementById('cf_dob').value=c.dob||'';document.getElementById('cf_notes').value=c.notes||'';}}
  document.getElementById('custModal').classList.remove('hidden');
}
function closeModal(){document.getElementById('custModal').classList.add('hidden');editingId=null;}

function saveCustomer(){
  const name=document.getElementById('cf_name').value.trim();
  const phone=document.getElementById('cf_phone').value.trim();
  if(!name){toast('Name is required','error');return;}
  if(!phone){toast('Phone is required','error');return;}
  const data={name,phone,email:document.getElementById('cf_email').value.trim(),address:document.getElementById('cf_address').value.trim(),bloodGroup:document.getElementById('cf_blood').value,dob:document.getElementById('cf_dob').value,notes:document.getElementById('cf_notes').value.trim()};
  if(editingId){DB.Customers.update(editingId,data);toast('Customer updated');}
  else{DB.Customers.add(data);toast('Customer added');}
  closeModal();loadPage();
}

function delCustomer(id){
  const c=DB.Customers.getById(id);
  confirmDel(`Delete "${c?.name}"?`,()=>{DB.Customers.delete(id);toast('Customer deleted','warning');loadPage();});
}

function viewProfile(id){
  const c=DB.Customers.getById(id);if(!c)return;
  const sales=DB.Sales.getByCustomer(id);
  const totalSpent=sales.reduce((s,x)=>s+(x.total||0),0);
  document.getElementById('profileContent').innerHTML=`
    <div class="space-y-4">
      <div class="flex items-center gap-4">
        <div class="w-16 h-16 bg-brand-500/20 rounded-2xl flex items-center justify-center font-syne font-bold text-2xl text-brand-400">${c.name.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase()}</div>
        <div>
          <h2 class="font-syne font-bold text-white text-xl">${c.name}</h2>
          <div class="text-white/50 text-sm">${c.phone||''} ${c.email?'· '+c.email:''}</div>
          ${c.bloodGroup?`<span class="badge badge-red mt-1">${c.bloodGroup}</span>`:''}
        </div>
      </div>
      <div class="grid grid-cols-3 gap-3">
        <div class="bg-white/4 rounded-xl p-3 text-center"><div class="text-xl font-bold text-brand-400">${sales.length}</div><div class="text-xs text-white/40">Total Purchases</div></div>
        <div class="bg-white/4 rounded-xl p-3 text-center"><div class="text-lg font-bold text-white">${formatCurrency(totalSpent)}</div><div class="text-xs text-white/40">Total Spent</div></div>
        <div class="bg-white/4 rounded-xl p-3 text-center"><div class="text-xl font-bold text-yellow-400">⭐${c.loyaltyPoints||0}</div><div class="text-xs text-white/40">Loyalty Points</div></div>
      </div>
      ${c.address?`<div class="bg-white/4 rounded-xl p-3"><div class="text-xs text-white/40 mb-1">Address</div><div class="text-sm text-white">${c.address}</div></div>`:''}
      ${c.notes?`<div class="bg-yellow-500/8 border border-yellow-500/15 rounded-xl p-3"><div class="text-xs text-yellow-400 mb-1 font-semibold">Medical Notes</div><div class="text-sm text-white/80">${c.notes}</div></div>`:''}
      ${sales.length>0?`
        <div>
          <h4 class="font-syne font-bold text-white mb-3">Recent Purchases</h4>
          <div class="space-y-2">
            ${sales.slice(-5).reverse().map(s=>`
              <div class="flex justify-between items-center bg-white/4 rounded-xl p-3">
                <div><div class="text-sm text-white">${s.items?.map(i=>i.name).join(', ').slice(0,35)||'Sale'}</div><div class="text-xs text-white/40">${formatDate(s.createdAt)}</div></div>
                <div class="text-brand-400 font-medium">${formatCurrency(s.total)}</div>
              </div>
            `).join('')}
          </div>
        </div>
      `:''}
    </div>
  `;
  document.getElementById('profileModal').classList.remove('hidden');
}