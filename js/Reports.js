// Reports & Analytics Logic
document.addEventListener('DOMContentLoaded', loadPage);

function loadPage() {
  renderKPIs();
  renderTrendChart();
  renderPaymentChart();
  renderTopSelling();
  renderCategoryRevenue();
}

function renderKPIs() {
  const sales = DB.Sales.getAll();
  const totalRevenue = sales.reduce((s,x)=>s+(x.total||0),0);
  const totalCost = sales.reduce((s,x)=>{
    return s + (x.items||[]).reduce((ss,i)=>{
      const m = DB.Medicines.getById(i.medicineId);
      return ss + (m?.costPrice||0)*i.qty;
    },0);
  },0);
  const profit = totalRevenue - totalCost;
  const avgSale = sales.length ? totalRevenue/sales.length : 0;

  document.getElementById('kpiRow').innerHTML = [
    { label:'Total Revenue', value:formatCurrency(totalRevenue), icon:'💰', color:'badge-green' },
    { label:'Estimated Profit', value:formatCurrency(profit), icon:'📈', color:'badge-blue' },
    { label:'Total Transactions', value:sales.length, icon:'🧾', color:'badge-purple' },
    { label:'Avg Sale Value', value:formatCurrency(avgSale), icon:'📊', color:'badge-yellow' },
  ].map(k=>`
    <div class="bg-dark-800 border border-white/5 rounded-2xl p-5">
      <div class="text-2xl mb-2">${k.icon}</div>
      <div class="text-2xl font-syne font-bold text-white mb-1">${k.value}</div>
      <div class="text-sm text-white/40">${k.label}</div>
    </div>
  `).join('');
}

function renderTrendChart() {
  const data = DB.Sales.getLast30Days();
  new Chart(document.getElementById('trendChart').getContext('2d'), {
    type:'bar',
    data:{
      labels:data.map(d=>d.label),
      datasets:[{
        label:'Sales',data:data.map(d=>d.total),
        backgroundColor:'rgba(26,179,122,0.5)',borderColor:'#1ab37a',
        borderWidth:1,borderRadius:4
      }]
    },
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{backgroundColor:'#111a15',borderColor:'rgba(255,255,255,0.1)',borderWidth:1,titleColor:'rgba(255,255,255,0.5)',bodyColor:'#fff',callbacks:{label:ctx=>' '+formatCurrency(ctx.parsed.y)}}},scales:{x:{grid:{color:'rgba(255,255,255,0.03)'},ticks:{color:'rgba(255,255,255,0.3)',font:{size:10},maxTicksLimit:10}},y:{grid:{color:'rgba(255,255,255,0.03)'},ticks:{color:'rgba(255,255,255,0.3)',font:{size:10},callback:v=>'৳'+v}}}}
  });
}

function renderPaymentChart() {
  const sales = DB.Sales.getAll();
  const methods = {};
  sales.forEach(s=>{ methods[s.paymentMethod||'cash'] = (methods[s.paymentMethod||'cash']||0) + (s.total||0); });
  const labels = Object.keys(methods);
  const values = labels.map(l=>methods[l]);
  const colors = ['#1ab37a','#3b82f6','#8b5cf6','#f59e0b','#ec4899'];

  new Chart(document.getElementById('paymentChart').getContext('2d'), {
    type:'doughnut',
    data:{ labels, datasets:[{ data:values, backgroundColor:colors.slice(0,labels.length), borderWidth:0, hoverOffset:4 }] },
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:'bottom',labels:{color:'rgba(255,255,255,0.6)',font:{size:11},padding:12}},tooltip:{backgroundColor:'#111a15',borderColor:'rgba(255,255,255,0.1)',borderWidth:1,bodyColor:'#fff',callbacks:{label:ctx=>`${ctx.label}: ${formatCurrency(ctx.parsed)}`}}}}
  });
}

function renderTopSelling() {
  const sales = DB.Sales.getAll();
  const medMap = {};
  sales.forEach(s=>(s.items||[]).forEach(i=>{
    medMap[i.medicineId] = medMap[i.medicineId] || { name:i.name, qty:0, revenue:0 };
    medMap[i.medicineId].qty += i.qty;
    medMap[i.medicineId].revenue += i.subtotal;
  }));
  const sorted = Object.values(medMap).sort((a,b)=>b.revenue-a.revenue).slice(0,8);

  document.getElementById('topSellingList').innerHTML = sorted.length
    ? sorted.map((m,i)=>`
        <div class="flex items-center gap-3 py-2 border-b border-white/4">
          <span class="text-xs text-white/30 w-5 font-syne">${i+1}</span>
          <div class="flex-1"><div class="text-sm text-white">${m.name}</div><div class="text-xs text-white/40">${m.qty} units sold</div></div>
          <span class="text-brand-400 font-medium text-sm">${formatCurrency(m.revenue)}</span>
        </div>
      `).join('')
    : '<div class="text-center text-white/30 py-6 text-sm">No sales data yet</div>';
}

function renderCategoryRevenue() {
  const sales = DB.Sales.getAll();
  const catMap = {};
  sales.forEach(s=>(s.items||[]).forEach(i=>{
    const m = DB.Medicines.getById(i.medicineId);
    const cat = m?.category||'Unknown';
    catMap[cat] = (catMap[cat]||0) + i.subtotal;
  }));
  const sorted = Object.entries(catMap).sort((a,b)=>b[1]-a[1]);
  const maxVal = sorted[0]?.[1]||1;

  document.getElementById('categoryRevenue').innerHTML = sorted.length
    ? sorted.map(([cat,val])=>`
        <div class="flex items-center gap-3 py-2">
          <div class="w-24 text-xs text-white/60 truncate">${cat}</div>
          <div class="flex-1 h-2 bg-white/5 rounded-full overflow-hidden">
            <div class="bg-brand-500 h-full rounded-full" style="width:${(val/maxVal)*100}%"></div>
          </div>
          <span class="text-xs text-brand-400 w-20 text-right">${formatCurrency(val)}</span>
        </div>
      `).join('')
    : '<div class="text-center text-white/30 py-6 text-sm">No data yet</div>';
}

function exportReport() {
  const sales = DB.Sales.getAll();
  const totalRev = sales.reduce((s,x)=>s+(x.total||0),0);
  const csv = [
    'PharmaPlus Analytics Report',
    'Generated: ' + new Date().toLocaleString(),
    '',
    'SALES SUMMARY',
    'Total Sales,Total Revenue',
    `${sales.length},${totalRev}`,
    '',
    'SALES DETAIL',
    'Invoice,Date,Total,Payment',
    ...sales.map(s=>[s.invoiceNo||s.id.slice(-8),formatDate(s.createdAt),s.total,s.paymentMethod].join(','))
  ].join('\n');
  const blob=new Blob([csv],{type:'text/csv'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='pharmaplus_report_'+new Date().toISOString().split('T')[0]+'.csv';a.click();
  toast('Report exported');
}