// AI Assistant Logic - Uses Anthropic Claude API
let chatHistory = [];
let apiKey = '';

document.addEventListener('DOMContentLoaded', () => {
  apiKey = localStorage.getItem('pp_ai_key') || '';
  if (apiKey) {
    showChat();
    addMessage('assistant', `Hello! I'm your **PharmaPlus AI Assistant** powered by Claude. I have access to your pharmacy data:\n\n- 💊 **${DB.Medicines.getAll().length} medicines** in inventory\n- 👥 **${DB.Customers.getAll().length} customers** registered\n- 🧾 **${DB.Sales.getAll().length} sales** recorded\n\nAsk me anything — drug interactions, inventory insights, sales analysis, or medicine suggestions!`);
  }
});

function saveApiKey() {
  const key = document.getElementById('apiKeyInput').value.trim();
  if (!key || !key.startsWith('sk-ant-')) { toast('Invalid API key format', 'error'); return; }
  apiKey = key;
  localStorage.setItem('pp_ai_key', key);
  showChat();
  addMessage('assistant', `✅ **AI Connected!** I'm your PharmaPlus pharmacy assistant. I can help with:\n\n💊 Medicine info & drug interactions\n📦 Inventory analysis & reorder suggestions\n📊 Sales insights & business forecasting\n🏥 Generic medicine alternatives\n👤 Customer medication management\n\nWhat would you like to know?`);
}

function showChat() {
  document.getElementById('apiSetup').classList.add('hidden');
  document.getElementById('chatInterface').classList.remove('hidden');
}

function buildSystemPrompt() {
  const meds = DB.Medicines.getAll();
  const sales = DB.Sales.getAll();
  const lowStock = DB.Medicines.getLowStock();
  const expiring = DB.Medicines.getExpiringSoon(30);
  const customers = DB.Customers.getAll();

  return `You are an expert pharmacy management AI assistant for PharmaPlus system in Bangladesh. You have real-time access to this pharmacy's data.

CURRENT INVENTORY (${meds.length} medicines):
${meds.slice(0,20).map(m=>`- ${m.name} (${m.category||'General'}): ${m.stock} units, Price: ৳${m.price}, Expiry: ${m.expiryDate||'N/A'}, Batch: ${m.batchNo||'N/A'}`).join('\n')}

LOW STOCK ALERTS (${lowStock.length} items need reorder):
${lowStock.map(m=>`- ${m.name}: Only ${m.stock} units remaining (minimum: ${m.minStock||10})`).join('\n')||'None - All items well stocked'}

EXPIRING SOON within 30 days (${expiring.length} items):
${expiring.map(m=>`- ${m.name}: Expires ${m.expiryDate}`).join('\n')||'None - No critical expiries'}

SALES PERFORMANCE:
- Total transactions: ${sales.length}
- Total revenue: ৳${sales.reduce((s,x)=>s+(x.total||0),0).toFixed(2)}
- Today's revenue: ৳${DB.Sales.getTodayTotal().toFixed(2)}
- Monthly revenue: ৳${DB.Sales.getMonthTotal().toFixed(2)}

CUSTOMERS: ${customers.length} registered | SUPPLIERS: ${DB.Suppliers.getAll().length} active

YOUR CAPABILITIES:
1. Provide accurate pharmaceutical information & drug dosage guidance
2. Check and warn about drug-drug interactions
3. Suggest generic alternatives to brand medicines (cost-saving)
4. Analyze inventory and provide reorder recommendations
5. Give business insights based on sales data
6. Help with medicine usage instructions
7. Predict demand based on sales trends
8. Identify slow-moving or expiring stock

IMPORTANT RULES:
- Always advise customers to consult a licensed pharmacist or doctor
- For drug interactions, emphasize severity levels (minor/moderate/major)
- Use Bengali terms when user writes in Bengali
- Be concise but thorough
- Format responses with markdown for readability
- For business insights, be data-driven and specific`;
}

async function sendMessage() {
  const input = document.getElementById('chatInput');
  const msg = input.value.trim();
  if (!msg || !apiKey) return;
  if (document.getElementById('sendBtn').disabled) return;

  input.value = '';
  input.style.height = '48px';
  addMessage('user', msg);
  chatHistory.push({ role: 'user', content: msg });

  const sendBtn = document.getElementById('sendBtn');
  sendBtn.disabled = true;
  sendBtn.innerHTML = '<div class="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>';

  const typingId = 'typing_' + Date.now();
  document.getElementById('chatMessages').insertAdjacentHTML('beforeend', `
    <div id="${typingId}" class="flex gap-3">
      <div class="w-8 h-8 bg-brand-500/20 rounded-full flex items-center justify-center text-sm flex-shrink-0">🤖</div>
      <div class="bg-dark-700 rounded-2xl rounded-tl-sm px-4 py-3">
        <div class="flex gap-1 items-center h-5">
          <div class="w-2 h-2 bg-brand-400 rounded-full animate-bounce" style="animation-delay:0ms"></div>
          <div class="w-2 h-2 bg-brand-400 rounded-full animate-bounce" style="animation-delay:150ms"></div>
          <div class="w-2 h-2 bg-brand-400 rounded-full animate-bounce" style="animation-delay:300ms"></div>
        </div>
      </div>
    </div>
  `);
  scrollToBottom();

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1000,
        system: buildSystemPrompt(),
        messages: chatHistory.slice(-12)
      })
    });

    const data = await response.json();
    document.getElementById(typingId)?.remove();

    if (data.error) {
      const errMsg = data.error.type === 'authentication_error'
        ? '❌ Invalid API key. Please update your key.'
        : `❌ Error: ${data.error.message}`;
      addMessage('assistant', errMsg);
    } else {
      const reply = data.content?.[0]?.text || 'Sorry, I could not generate a response.';
      chatHistory.push({ role: 'assistant', content: reply });
      addMessage('assistant', reply);
    }
  } catch (err) {
    document.getElementById(typingId)?.remove();
    addMessage('assistant', '❌ Connection failed. Check your internet connection and try again.');
    console.error(err);
  }

  sendBtn.disabled = false;
  sendBtn.innerHTML = '<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/></svg>';
}

function addMessage(role, text) {
  const isUser = role === 'user';
  const formatted = formatMarkdown(text);
  const time = new Date().toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' });

  const html = `
    <div class="flex gap-3 ${isUser ? 'flex-row-reverse' : ''} message-item">
      <div class="w-8 h-8 ${isUser ? 'bg-brand-500' : 'bg-dark-600 border border-white/10'} rounded-full flex items-center justify-center text-sm flex-shrink-0 font-bold">
        ${isUser ? 'A' : '🤖'}
      </div>
      <div class="max-w-2xl">
        <div class="${isUser
          ? 'bg-brand-500/20 border border-brand-500/30 rounded-2xl rounded-tr-sm'
          : 'bg-dark-700 border border-white/5 rounded-2xl rounded-tl-sm'
        } px-4 py-3">
          <div class="text-sm text-white/90 leading-relaxed ai-content">${formatted}</div>
        </div>
        <div class="text-xs text-white/25 mt-1 ${isUser ? 'text-right' : ''}">${time}</div>
      </div>
    </div>
  `;
  document.getElementById('chatMessages').insertAdjacentHTML('beforeend', html);
  scrollToBottom();
}

function formatMarkdown(text) {
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong class="text-white">$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/`(.*?)`/g, '<code class="bg-white/10 px-1.5 py-0.5 rounded text-brand-300 text-xs font-mono">$1</code>')
    .replace(/^#{1,3} (.+)$/gm, '<div class="font-syne font-bold text-white text-base mt-3 mb-1">$1</div>')
    .replace(/^- (.+)$/gm, '<div class="flex gap-2 my-0.5"><span class="text-brand-400 mt-0.5">•</span><span>$1</span></div>')
    .replace(/\n\n/g, '<br/><br/>')
    .replace(/\n/g, '<br/>');
}

function scrollToBottom() {
  const el = document.getElementById('chatMessages');
  setTimeout(() => el.scrollTop = el.scrollHeight, 50);
}

function quickAsk(question) {
  document.getElementById('chatInput').value = question;
  sendMessage();
}

function clearChat() {
  chatHistory = [];
  document.getElementById('chatMessages').innerHTML = '';
  addMessage('assistant', 'Chat cleared! How can I help you?');
}

function updateApiKey() {
  localStorage.removeItem('pp_ai_key');
  apiKey = '';
  document.getElementById('chatInterface').classList.add('hidden');
  document.getElementById('apiSetup').classList.remove('hidden');
  document.getElementById('apiKeyInput').value = '';
}

// Auto-resize textarea
document.addEventListener('DOMContentLoaded', () => {
  const ta = document.getElementById('chatInput');
  if (ta) {
    ta.addEventListener('input', function() {
      this.style.height = '48px';
      this.style.height = Math.min(this.scrollHeight, 120) + 'px';
    });
  }
});