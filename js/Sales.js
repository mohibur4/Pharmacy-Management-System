// Sales & Billing Logic
let cart = [];
let selectedMed = null;

document.addEventListener('DOMContentLoaded', () => {
  populateCustomers();
  renderCart();
  switchTab('new');
});

function switchTab(tab) {
  ['new','history'].forEach(t => {
    document.getElementById('panel-'+t).classList.toggle('hidden', t!==tab);
    document.getElementById('tab-'+t).classList.toggle('active', t===tab);
  });
  if (tab === 'history') renderHistory();
}

function populateCustomers() {
  const sel = document.getElementById('saleCustomer');
  const custs = DB.Customers.getAll();
  sel.innerHTML = '<option value="">Walk-in Customer</option>' +
    custs.map(c=>`<option value="${c.id}">${c.name} (${c.phone||''})</option>`).join('');
}

function searchMedForSale() {
  const q = document.getElementById('medSearch').value.trim();
  const dd = document.getElementById('medDropdown');
  if (q.length < 1) { dd.classList.add('hidden'); selectedMed = null; return; }
  const results = DB.Medicines.search(q).filter(m=>m.stock>0).slice(0,8);
  if (results.length === 0) { dd.innerHTML='<div class="p-3 text-white/40 text-sm">No medicines found</div>'; dd.classList.remove('hidden'); return; }
  dd.innerHTML = results.map(m=>`
    <div class="p-3 hover:bg-white/5 cursor-pointer border-b border-white/5 last:border-0" onclick="selectMed('${m.id}')">
      <div class="text-sm text-white font-medium">${m.name}</div>
      <div class="text-xs text-white/40 flex gap-3 mt-0.5">
        <span>${formatCurrency(m.price)}</span>
        <span>${m.stock} in stock</span>
        <span>${m.category||''}</span>
      </div>
    </div>
  `).join('');
  dd.classList.remove('hidden');
}

function selectMed(id) {
  selectedMed = DB.Medicines.getById(id);
  document.getElementById('medSearch').value = selectedMed.name;
  document.getElementById('medDropdown').classList.add('hidden');
}

function addItemToCart() {
  if (!selectedMed) { toast('Please select a medicine','error'); return; }
  const qty = parseInt(document.getElementById('medQty').value)||1;
  if (qty <= 0) { toast('Quantity must be positive','error'); return; }
  if (qty > selectedMed.stock) { toast(`Only ${selectedMed.stock} units in stock`,'error'); return; }

  const existing = cart.find(i=>i.medicineId===selectedMed.id);
  if (existing) {
    const newQty = existing.qty + qty;
    if (newQty > selectedMed.stock) { toast(`Only ${selectedMed.stock} units available`,'error'); return; }
    existing.qty = newQty;
    existing.subtotal = existing.price * newQty;
  } else {
    cart.push({ medicineId:selectedMed.id, name:selectedMed.name, price:selectedMed.price, qty, subtotal:selectedMed.price*qty });
  }

  document.getElementById('medSearch').value = '';
  document.getElementById('medQty').value = '1';
  selectedMed = null;
  renderCart();
}

function removeFromCart(idx) {
  cart.splice(idx,1);
  renderCart();
}

function updateQty(idx, qty) {
  const item = cart[idx];
  const med = DB.Medicines.getById(item.medicineId);
  qty = parseInt(qty)||1;
  if (qty > (med?.stock||0)) { toast('Not enough stock','warning'); qty = med?.stock||1; }
  cart[idx].qty = qty;
  cart[idx].subtotal = cart[idx].price * qty;
  renderCart();
}

function renderCart() {
  const el = document.getElementById('cartItems');
  if (cart.length === 0) {
    el.innerHTML = '<div class="text-center py-8 text-white/30 text-sm">No items added yet</div>';
    calcTotal();
    return;
  }
  el.innerHTML = `
    <table class="data-table">
      <thead><tr><th>Medicine</th><th>Price</th><th>Qty</th><th>Subtotal</th><th></th></tr></thead>
      <tbody>
        ${cart.map((item,i)=>`
          <tr>
            <td class="text-white">${item.name}</td>
            <td class="text-white/60">${formatCurrency(item.price)}</td>
            <td><input type="number" value="${item.qty}" min="1" onchange="updateQty(${i},this.value)" class="form-input w-16 py-1 text-center text-sm"/></td>
            <td class="text-brand-400 font-medium">${formatCurrency(item.subtotal)}</td>
            <td><button onclick="removeFromCart(${i})" class="text-red-400 hover:text-red-300 text-lg">×</button></td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
  calcTotal();
}

function calcTotal() {
  const subtotal = cart.reduce((s,i)=>s+i.subtotal,0);
  const disc = parseFloat(document.getElementById('discountPct')?.value)||0;
  const tax = parseFloat(document.getElementById('taxPct')?.value)||0;
  const discAmt = subtotal * disc/100;
  const taxAmt = (subtotal - discAmt) * tax/100;
  const total = subtotal - discAmt + taxAmt;
  document.getElementById('sumSubtotal').textContent = formatCurrency(subtotal);
  document.getElementById('sumTotal').textContent = formatCurrency(total);
  calcChange();
  return { subtotal, discAmt, taxAmt, total };
}

function calcChange() {
  const paid = parseFloat(document.getElementById('amountPaid')?.value)||0;
  const totalText = document.getElementById('sumTotal')?.textContent||'৳0.00';
  const total = parseFloat(totalText.replace('৳','').replace(/,/g,''))||0;
  const row = document.getElementById('changeRow');
  if (paid > 0 && paid >= total) {
    document.getElementById('changeAmt').textContent = formatCurrency(paid - total);
    row?.classList.remove('hidden');
  } else {
    row?.classList.add('hidden');
  }
}

function completeSale() {
  if (cart.length === 0) { toast('Cart is empty','error'); return; }
  const { subtotal, discAmt, taxAmt, total } = calcTotal();
  const customerId = document.getElementById('saleCustomer').value;
  const paymentMethod = document.getElementById('salePayment').value;

  const sale = {
    items: [...cart],
    customerId: customerId||null,
    subtotal, discount:discAmt, tax:taxAmt, total,
    paymentMethod, status:'paid',
    invoiceNo: 'INV-' + Date.now().toString().slice(-8)
  };

  DB.Sales.add(sale);

  // Loyalty points
  if (customerId) DB.Customers.addPoints(customerId, Math.floor(total/10));

  toast('Sale completed! Invoice: ' + sale.invoiceNo);
  showInvoice(sale);
  clearCart();
}

function clearCart() {
  cart = [];
  document.getElementById('discountPct').value = 0;
  document.getElementById('taxPct').value = 0;
  document.getElementById('amountPaid').value = '';
  renderCart();
}

function showInvoice(sale) {
  const cust = sale.customerId ? DB.Customers.getById(sale.customerId) : null;
  document.getElementById('invoicePrintArea').innerHTML = `
    <div class="text-center mb-5">
      <div class="font-bold text-2xl text-gray-900">PharmaPlus</div>
      <div class="text-gray-500 text-sm">Invoice Receipt</div>
      <div class="text-xs text-gray-400 mt-1">${new Date().toLocaleString()}</div>
    </div>
    <div class="border-t border-gray-200 pt-3 mb-3">
      <div class="flex justify-between text-xs text-gray-500 mb-1">
        <span>Invoice #</span><span class="font-mono font-bold text-gray-800">${sale.invoiceNo}</span>
      </div>
      ${cust?`<div class="flex justify-between text-xs text-gray-500"><span>Customer</span><span>${cust.name}</span></div>`:''}
      <div class="flex justify-between text-xs text-gray-500"><span>Payment</span><span class="capitalize">${sale.paymentMethod}</span></div>
    </div>
    <table class="w-full text-xs mb-3">
      <thead><tr class="border-y border-gray-200"><th class="py-1 text-left text-gray-500">Item</th><th class="text-right text-gray-500">Qty</th><th class="text-right text-gray-500">Price</th><th class="text-right text-gray-500">Total</th></tr></thead>
      <tbody>
        ${sale.items.map(i=>`<tr><td class="py-1">${i.name}</td><td class="text-right">${i.qty}</td><td class="text-right">৳${i.price}</td><td class="text-right font-medium">৳${i.subtotal}</td></tr>`).join('')}
      </tbody>
    </table>
    <div class="border-t border-gray-200 pt-2 space-y-1 text-xs">
      <div class="flex justify-between text-gray-500"><span>Subtotal</span><span>${formatCurrency(sale.subtotal)}</span></div>
      ${sale.discount?`<div class="flex justify-between text-red-500"><span>Discount</span><span>-${formatCurrency(sale.discount)}</span></div>`:''}
      ${sale.tax?`<div class="flex justify-between text-gray-500"><span>Tax</span><span>${formatCurrency(sale.tax)}</span></div>`:''}
      <div class="flex justify-between font-bold text-base pt-1 border-t border-gray-200 mt-1"><span>Total</span><span>${formatCurrency(sale.total)}</span></div>
    </div>
    <div class="text-center text-gray-400 text-xs mt-5">Thank you for your purchase!</div>
  `;
  document.getElementById('invoiceModal').classList.remove('hidden');
}

function renderHistory() {
  const sales = DB.Sales.getAll().slice().reverse();
  renderHistTable(sales);
}

function filterHistory() {
  const q = document.getElementById('histSearch').value.toLowerCase();
  const date = document.getElementById('histDate').value;
  let sales = DB.Sales.getAll().slice().reverse();
  if (q) sales = sales.filter(s => s.invoiceNo?.toLowerCase().includes(q) || s.items?.some(i=>i.name.toLowerCase().includes(q)));
  if (date) sales = sales.filter(s => s.createdAt?.startsWith(date));
  renderHistTable(sales);
}

function renderHistTable(sales) {
  const tbody = document.getElementById('salesHistTable');
  if (!sales.length) { tbody.innerHTML = `<tr><td colspan="7" class="text-center py-10 text-white/30">No sales found</td></tr>`; return; }
  tbody.innerHTML = sales.map(s => {
    const cust = s.customerId ? DB.Customers.getById(s.customerId) : null;
    return `
      <tr>
        <td class="font-mono text-xs text-brand-400">${s.invoiceNo||s.id.slice(-8)}</td>
        <td>${s.items?.map(i=>i.name).join(', ').slice(0,40)||'—'}</td>
        <td>${cust?.name||'Walk-in'}</td>
        <td><span class="badge badge-blue capitalize">${s.paymentMethod||'cash'}</span></td>
        <td class="font-medium text-brand-400">${formatCurrency(s.total)}</td>
        <td class="text-white/50 text-xs">${formatDate(s.createdAt)}</td>
        <td>
          <button onclick="viewSaleInvoice('${s.id}')" class="p-1.5 rounded-lg bg-brand-500/10 text-brand-400 hover:bg-brand-500/20 transition text-xs">View</button>
        </td>
      </tr>
    `;
  }).join('');
}

function viewSaleInvoice(id) {
  const sale = DB.Sales.getById(id);
  if (sale) showInvoice(sale);
}

// Close dropdown on outside click
document.addEventListener('click', e => {
  if (!e.target.closest('#medSearch') && !e.target.closest('#medDropdown')) {
    document.getElementById('medDropdown')?.classList.add('hidden');
  }
});