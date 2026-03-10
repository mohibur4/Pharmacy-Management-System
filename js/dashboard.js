// Dashboard Logic
let salesChartInstance = null;

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('currentDate').textContent =
    new Date().toLocaleDateString('en-BD', { weekday:'long', year:'numeric', month:'long', day:'numeric' });

  renderStats();
  renderChart('week');
  renderAlerts();
  renderRecentSales();
  renderTopMedicines();
});

function renderStats() {
  const todaySales = DB.Sales.getTodayTotal();
  const monthSales = DB.Sales.getMonthTotal();
  const lowStock = DB.Medicines.getLowStock().length;
  const expiring = DB.Medicines.getExpiringSoon(30).length;
  const totalMeds = DB.Medicines.getAll().length;
  const totalCustomers = DB.Customers.getAll().length;

  const stats = [
    { label:"Today's Sales", value: formatCurrency(todaySales), icon:'💰', change:'+12%', up:true, color:'brand' },
    { label:'Monthly Revenue', value: formatCurrency(monthSales), icon:'📈', change:'+8%', up:true, color:'blue' },
    { label:'Low Stock Items', value: lowStock, icon:'⚠️', change: lowStock > 0 ? 'Needs reorder' : 'All good', up: lowStock === 0, color:'yellow' },
    { label:'Total Medicines', value: totalMeds, icon:'💊', sub: `${totalCustomers} customers`, color:'purple' },
  ];

  document.getElementById('statsGrid').innerHTML = stats.map(s => `
    <div class="stat-card">
      <div class="flex items-center justify-between mb-3">
        <span class="text-2xl">${s.icon}</span>
        ${s.change ? `<span class="badge ${s.up ? 'badge-green' : 'badge-yellow'} text-xs">${s.change}</span>` : ''}
      </div>
      <div class="text-2xl font-syne font-bold text-white mb-1">${s.value}</div>
      <div class="text-sm text-white/40">${s.label}</div>
      ${s.sub ? `<div class="text-xs text-white/30 mt-1">${s.sub}</div>` : ''}
    </div>
  `).join('');
}

function setChartPeriod(p) {
  document.querySelectorAll('.chart-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('btn-'+p).classList.add('active');
  renderChart(p);
}

function renderChart(period) {
  const data = period === 'week' ? DB.Sales.getLast7Days() : DB.Sales.getLast30Days();
  const labels = data.map(d => d.label);
  const values = data.map(d => d.total);

  const ctx = document.getElementById('salesChart').getContext('2d');
  if (salesChartInstance) salesChartInstance.destroy();

  salesChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Sales (৳)',
        data: values,
        borderColor: '#1ab37a',
        backgroundColor: (ctx) => {
          const g = ctx.chart.ctx.createLinearGradient(0,0,0,220);
          g.addColorStop(0, 'rgba(26,179,122,0.25)');
          g.addColorStop(1, 'rgba(26,179,122,0)');
          return g;
        },
        fill: true,
        tension: 0.4,
        pointBackgroundColor: '#1ab37a',
        pointRadius: 4,
        pointHoverRadius: 6,
        borderWidth: 2.5
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: {
        backgroundColor: '#111a15',
        borderColor: 'rgba(255,255,255,0.1)',
        borderWidth: 1,
        titleColor: 'rgba(255,255,255,0.6)',
        bodyColor: '#fff',
        callbacks: { label: ctx => ' ' + formatCurrency(ctx.parsed.y) }
      }},
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.03)' }, ticks: { color: 'rgba(255,255,255,0.35)', font: { size: 11 } } },
        y: { grid: { color: 'rgba(255,255,255,0.03)' }, ticks: { color: 'rgba(255,255,255,0.35)', font: { size: 11 }, callback: v => '৳'+v } }
      }
    }
  });
}

function renderAlerts() {
  const lowStock = DB.Medicines.getLowStock();
  const expiring = DB.Medicines.getExpiringSoon(30);
  const alerts = [];

  lowStock.forEach(m => alerts.push({ type:'warning', msg: `<strong>${m.name}</strong> low stock: ${m.stock} units` }));
  expiring.forEach(m => {
    const days = Math.ceil((new Date(m.expiryDate) - new Date()) / 86400000);
    alerts.push({ type: days <= 7 ? 'danger' : 'warning', msg: `<strong>${m.name}</strong> expires in ${days} days` });
  });

  const panel = document.getElementById('alertsPanel');
  const badge = document.getElementById('alertBadge');

  if (alerts.length === 0) {
    panel.innerHTML = `<div class="text-center py-8 text-white/30 text-sm">No active alerts 🎉</div>`;
  } else {
    badge.classList.remove('hidden');
    panel.innerHTML = alerts.map(a => `
      <div class="alert-item alert-${a.type} text-xs">${a.msg}</div>
    `).join('');
  }

  // Modal
  document.getElementById('alertModalContent').innerHTML = alerts.length > 0
    ? alerts.map(a => `<div class="alert-item alert-${a.type}">${a.msg}</div>`).join('')
    : '<div class="text-center text-white/30 py-4">No active alerts</div>';
}

function showAlert() {
  document.getElementById('alertModal').classList.remove('hidden');
}

function renderRecentSales() {
  const sales = DB.Sales.getAll().slice(-8).reverse();
  const el = document.getElementById('recentSales');
  if (sales.length === 0) {
    el.innerHTML = `<div class="text-center py-6 text-white/30 text-sm">No sales yet</div>`;
    return;
  }
  el.innerHTML = sales.map(s => `
    <div class="flex items-center justify-between py-2 border-b border-white/4">
      <div>
        <div class="text-sm text-white font-medium">${s.items?.[0]?.name || 'Sale'} ${s.items?.length > 1 ? '+' + (s.items.length-1) + ' more' : ''}</div>
        <div class="text-xs text-white/35">${formatDate(s.createdAt)} · ${s.paymentMethod || 'cash'}</div>
      </div>
      <div class="text-sm font-syne font-bold text-brand-400">${formatCurrency(s.total)}</div>
    </div>
  `).join('');
}

function renderTopMedicines() {
  const meds = DB.Medicines.getAll().slice(0,5);
  const el = document.getElementById('topMedicines');
  if (meds.length === 0) {
    el.innerHTML = `<div class="text-center py-6 text-white/30 text-sm">No medicines added</div>`;
    return;
  }
  el.innerHTML = meds.map((m, i) => {
    const pct = Math.max(10, Math.min(100, (m.stock / (m.minStock * 10 || 100)) * 100));
    const color = m.stock <= m.minStock ? 'bg-red-500' : m.stock <= m.minStock * 2 ? 'bg-yellow-500' : 'bg-brand-500';
    return `
      <div class="flex items-center gap-3">
        <div class="text-xs text-white/30 w-4 font-syne">${i+1}</div>
        <div class="flex-1">
          <div class="flex justify-between mb-1">
            <span class="text-sm text-white">${m.name}</span>
            <span class="text-xs text-white/40">${m.stock} units</span>
          </div>
          <div class="h-1.5 bg-white/5 rounded-full overflow-hidden">
            <div class="${color} h-full rounded-full transition-all" style="width:${pct}%"></div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}