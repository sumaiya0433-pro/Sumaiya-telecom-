/* =========================================================
 * SUMAIYA TELECOM v96 — Built-in AI Management Assistant (Owner Copilot)
 * - 100% Ready Out-of-the-Box (No API key required; optional Gemini key supported)
 * - Owner-Only Access (Hidden for Staff)
 * - Capabilities: Stock Control, Cashbook Entry, Job Status Update,
 *   Auto Bug-Fix & Storage Health Doctor, and Live Business & Update Ideas.
 * ========================================================= */

(function initSumaiyaAiCopilot() {
  'use strict';

  const AI_KEY_STORAGE = 'st_ai_gemini_key_v1';
  const AI_HISTORY_STORAGE = 'st_ai_chat_history_v1';
  const AI_ENABLED_STORAGE = 'st_ai_copilot_enabled_v1';

  function isAiCopilotEnabled() {
    try {
      const v = localStorage.getItem(AI_ENABLED_STORAGE);
      return v === null ? true : v === '1';
    } catch (e) { return true; }
  }

  window.setAiCopilotEnabled = function (enabled) {
    const on = !!enabled;
    try { localStorage.setItem(AI_ENABLED_STORAGE, on ? '1' : '0'); } catch (e) {}
    ensureAiUi();
    syncAiFabVisibility();
    if (!on) closeAiCopilotModal();
    if (typeof showToast === 'function') {
      showToast(on ? '🤖 AI Assistant ON ho gaya' : '🔕 AI Assistant OFF ho gaya (Settings → 6. Customize se wapas ON karein)');
    }
  };
  let aiActiveTab = 'chat';
  let aiPendingAction = null;
  let aiCapturedErrors = [];

  // Capture runtime errors so Auto Bug-Fix can diagnose & explain them
  window.addEventListener('error', function (ev) {
    try {
      aiCapturedErrors.push({
        time: new Date().toLocaleTimeString('en-IN'),
        msg: String((ev && ev.message) || 'Unknown script error'),
        src: String((ev && ev.filename) || '').split('/').pop()
      });
      if (aiCapturedErrors.length > 15) aiCapturedErrors.shift();
    } catch (e) {}
  });

  function isOwnerUser() {
    try {
      if (typeof currentRoleContext !== 'undefined' && currentRoleContext && currentRoleContext.isStaff) return false;
      const badge = document.getElementById('activeRoleBadge');
      if (badge && /STAFF/i.test(badge.innerText || '')) return false;
    } catch (e) {}
    return true;
  }

  function isAppLoggedIn() {
    try {
      if (typeof currentUser !== 'undefined' && currentUser) return true;
      const shell = document.getElementById('mainAppShell');
      if (shell && shell.style.display !== 'none' && getComputedStyle(shell).display !== 'none') return true;
    } catch (e) {}
    return false;
  }

  function esc(s) {
    if (typeof escapeHtml === 'function') return escapeHtml(s);
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtInr(n) {
    return '₹' + (Number(n) || 0).toLocaleString('en-IN');
  }

  function todayStr() {
    return typeof getTodayString === 'function' ? getTodayString() : new Date().toISOString().slice(0, 10);
  }

  function nowTime12() {
    return typeof getCurrentTime12H === 'function' ? getCurrentTime12H() : new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  }

  function makeId(prefix) {
    return typeof genId === 'function' ? genId(prefix) : (prefix + '-' + Date.now().toString(36).toUpperCase());
  }

  function actorMeta() {
    if (typeof currentActorStamp === 'function') return currentActorStamp();
    return {
      enteredBy: 'Owner',
      enteredByEmail: (typeof currentUser !== 'undefined' && currentUser && currentUser.email) || '',
      enteredRole: 'OWNER',
      enteredAt: new Date().toISOString()
    };
  }

  // ---------- 1. Inject Floating Button & Modal UI ----------
  function ensureAiUi() {
    if (!document.body) return;

    if (!document.getElementById('aiCopilotFab')) {
      const fab = document.createElement('button');
      fab.id = 'aiCopilotFab';
      fab.type = 'button';
      fab.className = 'ai-copilot-fab';
      fab.title = 'Sumaiya AI Management Assistant';
      fab.innerHTML = '<span>🤖</span><span>AI Assistant</span>';
      fab.onclick = openAiCopilotModal;
      document.body.appendChild(fab);
    }

    if (!document.getElementById('aiCopilotModal')) {
      const modal = document.createElement('div');
      modal.id = 'aiCopilotModal';
      modal.className = 'modal-curtain';
      modal.style.display = 'none';
      modal.onclick = function (e) { if (e.target === modal) closeAiCopilotModal(); };
      modal.innerHTML = `
        <div class="modal-box ai-copilot-box" onclick="event.stopPropagation()">
          <div class="ai-copilot-head">
            <div>
              <div class="ai-copilot-title">🤖 Sumaiya AI Assistant</div>
              <div class="ai-copilot-sub">Smart Shop Control • Auto Bug-Fix • Growth Ideas</div>
            </div>
            <div style="display:flex; align-items:center; gap:6px;">
              <button type="button" class="ai-chip" style="border-color:rgba(248,113,113,0.45); color:#fca5a5;" onclick="setAiCopilotEnabled(false)" title="Hide AI Assistant button">🔕 Off</button>
              <button type="button" class="ai-close-btn" onclick="closeAiCopilotModal()">✕</button>
            </div>
          </div>

          <div class="ai-tab-bar">
            <button type="button" id="aiTabBtn_chat" class="ai-tab-btn active" onclick="switchAiTab('chat')">💬 AI Control</button>
            <button type="button" id="aiTabBtn_health" class="ai-tab-btn" onclick="switchAiTab('health')">🩺 Auto Bug-Fix</button>
            <button type="button" id="aiTabBtn_ideas" class="ai-tab-btn" onclick="switchAiTab('ideas')">💡 Update Ideas</button>
          </div>

          <!-- TAB 1: CHAT & SHOP CONTROL -->
          <div id="aiPane_chat" class="ai-pane">
            <div class="ai-quick-chips">
              <button type="button" class="ai-chip" onclick="sendAiQuickPrompt('Aaj ka hisab aur profit batao')">📊 Aaj ka Hisab</button>
              <button type="button" class="ai-chip" onclick="sendAiQuickPrompt('Low stock items dikhao')">⚠️ Low Stock</button>
              <button type="button" class="ai-chip" onclick="sendAiQuickPrompt('Pending jobs dikhao')">🔧 Pending Jobs</button>
              <button type="button" class="ai-chip" onclick="sendAiQuickPrompt('Vivo Y20 kitna stock hai')">📦 Check Stock</button>
            </div>
            <div id="aiChatFeed" class="ai-chat-feed"></div>
            <div id="aiActionConfirmSlot"></div>
            <div class="ai-input-row">
              <div class="search-clear-wrap" style="flex:1;">
                <input type="text" id="aiCopilotInput" class="input-ctrl search-has-clear" style="margin-bottom:0;"
                  placeholder="Likhein: 'Vivo Y20 2 pcs out karo' ya 'Cash in 800 Nabab'..."
                  oninput="syncClearBtn(this)"
                  onkeydown="if(event.key==='Enter'){event.preventDefault();submitAiPrompt();}">
                <button type="button" class="search-clear-btn" aria-label="Clear" onclick="clearSearchInput('aiCopilotInput')">✕</button>
              </div>
              <button type="button" class="ai-send-btn" onclick="submitAiPrompt()">Send ➤</button>
            </div>
          </div>

          <!-- TAB 2: AUTO BUG-FIX & HEALTH DOCTOR -->
          <div id="aiPane_health" class="ai-pane" style="display:none;">
            <div id="aiHealthReportBox" class="ai-scroll-area"></div>
          </div>

          <!-- TAB 3: UPDATE & BUSINESS IDEAS -->
          <div id="aiPane_ideas" class="ai-pane" style="display:none;">
            <div id="aiIdeasReportBox" class="ai-scroll-area"></div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }

    syncAiFabVisibility();
  }

  function syncAiFabVisibility() {
    const fab = document.getElementById('aiCopilotFab');
    const chk = document.getElementById('chkAiCopilotEnabled');
    const box = document.getElementById('aiCopilotSettingBox');
    const owner = isOwnerUser();
    const enabled = isAiCopilotEnabled();
    if (box) box.style.display = owner ? '' : 'none';
    if (chk && chk.checked !== enabled) chk.checked = enabled;
    if (!fab) return;
    const loggedIn = isAppLoggedIn();
    fab.style.display = (loggedIn && owner && enabled) ? 'inline-flex' : 'none';
  }

  window.openAiCopilotModal = function () {
    if (!isOwnerUser()) return;
    ensureAiUi();
    const modal = document.getElementById('aiCopilotModal');
    if (!modal) return;
    modal.style.display = 'flex';
    renderAiChatHistory();
    switchAiTab(aiActiveTab || 'chat');
  };

  window.closeAiCopilotModal = function () {
    const modal = document.getElementById('aiCopilotModal');
    if (modal) modal.style.display = 'none';
  };

  window.switchAiTab = function (tab) {
    aiActiveTab = tab;
    ['chat', 'health', 'ideas'].forEach(t => {
      const pane = document.getElementById('aiPane_' + t);
      const btn = document.getElementById('aiTabBtn_' + t);
      if (pane) pane.style.display = (t === tab) ? 'flex' : 'none';
      if (btn) btn.classList.toggle('active', t === tab);
    });
    if (tab === 'health') runAiHealthScan();
    if (tab === 'ideas') renderAiSmartIdeas();
  };

  // ---------- 2. Smart Hinglish / English NLP Engine ----------
  function findBestStockItem(queryText) {
    const list = (typeof stockData !== 'undefined' && Array.isArray(stockData)) ? stockData : [];
    const clean = queryText.toLowerCase()
      .replace(/\b(ka|ki|ke|ko|mein|me|se|par|pe|stock|qty|quantity|pcs|piece|pieces|add|in|out|minus|plus|remove|kam|badhao|ghatao|karo|kar|do|hai|kitna|kitne|check|status|display|combo|please|bhai)\b/g, ' ')
      .replace(/\b\d+\b/g, ' ')
      .replace(/\s+/g, ' ').trim();
    if (!clean) return null;

    // 1. Exact name match
    let exact = list.find(s => String(s.name || '').toLowerCase() === clean);
    if (exact) return exact;

    // 2. Substring match on name (prefer Display Combo)
    let sub = list.filter(s => String(s.name || '').toLowerCase().includes(clean) || clean.includes(String(s.name || '').toLowerCase()));
    if (sub.length > 0) {
      sub.sort((a, b) => (a.cat === 'Display Combo' ? -1 : 1) - (b.cat === 'Display Combo' ? -1 : 1) || String(a.name).length - String(b.name).length);
      return sub[0];
    }

    // 3. Token overlap + compat match
    const tokens = clean.split(' ').filter(t => t.length >= 2);
    if (!tokens.length) return null;
    let best = null, bestScore = 0;
    list.forEach(s => {
      const nameL = String(s.name || '').toLowerCase();
      const compatL = String(s.compat || '').toLowerCase();
      let score = 0;
      tokens.forEach(t => {
        if (nameL.includes(t)) score += 3;
        else if (compatL.includes(t)) score += 1;
      });
      if (s.cat === 'Display Combo') score += 0.5;
      if (score > bestScore) { bestScore = score; best = s; }
    });
    return bestScore >= 2 ? best : null;
  }

  function findBestJob(queryText) {
    const list = (typeof jobsData !== 'undefined' && Array.isArray(jobsData)) ? jobsData : [];
    const clean = queryText.toLowerCase()
      .replace(/\b(ka|ki|ke|ko|job|service|tc|status|complete|completed|ready|done|failed|processing|mark|karo|kar|do|update|hai|kya|check)\b/g, ' ')
      .replace(/\s+/g, ' ').trim();
    if (!clean) return null;
    const tokens = clean.split(' ').filter(t => t.length >= 2);
    if (!tokens.length) return null;
    let best = null, bestScore = 0;
    list.forEach(j => {
      const hay = `${j.id || ''} ${j.name || ''} ${j.model || ''} ${j.phone || ''}`.toLowerCase();
      let score = 0;
      tokens.forEach(t => { if (hay.includes(t)) score += 2; });
      if (score > bestScore) { bestScore = score; best = j; }
    });
    return bestScore >= 2 ? best : null;
  }

  function processAiCommand(rawText) {
    const text = String(rawText || '').trim();
    const low = text.toLowerCase();
    aiPendingAction = null;

    // A. Summary / Aaj ka Hisab / Profit
    if (/\b(hisab|summary|report|profit|aaj|today|earning|kamai)\b/.test(low)) {
      const today = todayStr();
      const cashList = Array.isArray(cashData) ? cashData : [];
      const todayCash = cashList.filter(c => c.date === today);
      const inAmt = todayCash.filter(c => c.type === 'IN').reduce((s, c) => s + (Number(c.amt) || 0), 0);
      const outAmt = todayCash.filter(c => c.type === 'OUT').reduce((s, c) => s + (Number(c.amt) || 0), 0);
      const dcItems = (Array.isArray(stockData) ? stockData : []).filter(s => s.cat === 'Display Combo');
      const totalDcPcs = dcItems.reduce((s, i) => s + (Number(i.qty) || 0), 0);
      const lowDc = dcItems.filter(i => typeof isStockItemLow === 'function' ? isStockItemLow(i) : Number(i.qty) <= 2);
      const pendingJobs = (Array.isArray(jobsData) ? jobsData : []).filter(j => (j.serviceStatus || '').toUpperCase() !== 'COMPLETE' && (j.serviceStatus || '').toUpperCase() !== 'FAILED');

      return {
        reply: `📊 **Aaj ki Shop Summary (${today}):**\n` +
          `• **Cashbook IN:** ${fmtInr(inAmt)} | **OUT:** ${fmtInr(outAmt)} | **Net:** ${fmtInr(inAmt - outAmt)}\n` +
          `• **Display Combo Stock:** ${totalDcPcs} pcs (${dcItems.length} models) • ⚠️ Low Alert: **${lowDc.length} items**\n` +
          `• **Pending Jobs / TC:** ${pendingJobs.length} active repairs`
      };
    }

    // B. Low Stock List
    if (/\b(low stock|low alert|khatam|out of stock|reorder|order list)\b/.test(low)) {
      const dcLow = (Array.isArray(stockData) ? stockData : [])
        .filter(s => s.cat === 'Display Combo' && (typeof isStockItemLow === 'function' ? isStockItemLow(s) : Number(s.qty) <= 2))
        .sort((a, b) => Number(a.qty) - Number(b.qty));
      const top12 = dcLow.slice(0, 12).map(s => `• **${s.name}**: ${s.qty} pcs (Alert ≤ ${s.lowAlertQty ?? 2})`).join('\n');
      return {
        reply: `⚠️ **Display Combo Low Stock (${dcLow.length} items):**\n${top12 || 'Sabhi items stock mein hain!'}\n\n💡 *Tip: "Update Ideas" tab se aap poori WhatsApp Reorder List 1 click mein copy kar sakte hain.*`
      };
    }

    // C. Pending Jobs List
    if (/\b(pending job|pending jobs|active job|repair list)\b/.test(low)) {
      const pend = (Array.isArray(jobsData) ? jobsData : [])
        .filter(j => !['COMPLETE', 'FAILED'].includes(String(j.serviceStatus || '').toUpperCase()))
        .slice(0, 10);
      if (!pend.length) return { reply: '✅ Abhi koi pending job nahi hai!' };
      const lines = pend.map(j => `• **${j.name}** (${j.model}) — ${j.fault || 'Repair'} • ${fmtInr(j.cost)} [${j.serviceStatus || 'PENDING'}]`).join('\n');
      return { reply: `🔧 **Active / Pending Jobs (${pend.length}):**\n${lines}` };
    }

    // D. Cashbook Entry Command (e.g., "cash in 800 Nabab display", "online out 500 Suvendu")
    if (/\b(cash|online|upi|kharch|expense|entry)\b/.test(low) && /\b\d+\b/.test(low)) {
      const amtMatch = low.match(/\b(\d+(?:\.\d+)?)\b/);
      const amt = amtMatch ? Number(amtMatch[1]) : 0;
      const isOut = /\b(out|kharch|expense|paid|diya|gave)\b/.test(low);
      const type = isOut ? 'OUT' : 'IN';
      const mode = /\b(online|upi|gpay|phonepe|paytm)\b/.test(low) ? 'ONLINE' : 'CASH';
      const desc = text
        .replace(/\b(cash|online|upi|in|out|entry|add|karo|kar|do|rs|inr|₹)\b/gi, ' ')
        .replace(/\b\d+(?:\.\d+)?\b/, ' ')
        .replace(/\s+/g, ' ').trim() || (type === 'IN' ? 'AI Cash IN' : 'AI Expense OUT');

      if (amt > 0) {
        aiPendingAction = {
          kind: 'CASH_ADD',
          summary: `Cashbook ${type} (${mode}): ${fmtInr(amt)} — "${desc}"`,
          payload: { type, mode, amt, desc }
        };
        return {
          reply: `💰 Main yeh **Cashbook Entry** add karne ke liye ready hoon:\n• **Type:** ${type} (${mode})\n• **Amount:** ${fmtInr(amt)}\n• **Note:** ${desc}\n\nNeeche **Confirm & Save** dabayein:`,
          action: aiPendingAction
        };
      }
    }

    // E. Job Status Update Command (e.g., "Nabab ka job complete karo", "Aroti barik job failed")
    if (/\b(job|repair|tc|complete|completed|ready|failed|processing)\b/.test(low)) {
      const job = findBestJob(text);
      if (job) {
        let targetStatus = '';
        if (/\b(complete|completed|ready|done|ok)\b/.test(low)) targetStatus = 'COMPLETE';
        else if (/\b(fail|failed|return|cancel)\b/.test(low)) targetStatus = 'FAILED';
        else if (/\b(process|processing|working)\b/.test(low)) targetStatus = 'PROCESSING';

        if (targetStatus) {
          aiPendingAction = {
            kind: 'JOB_STATUS',
            summary: `Job Status: ${job.name} (${job.model}) → ${targetStatus}`,
            payload: { jobId: job.id, status: targetStatus }
          };
          return {
            reply: `🔧 **Job Status Update** ready hai:\n• **Customer:** ${job.name} (${job.model})\n• **Current Status:** ${job.serviceStatus || 'Pending'} → **${targetStatus}**\n\nNeeche **Confirm & Save** dabayein:`,
            action: aiPendingAction
          };
        } else {
          return {
            reply: `🔧 **Job Details:**\n• **Customer:** ${job.name} (${job.phone || '—'})\n• **Model:** ${job.model} | **Fault:** ${job.fault}\n• **Bill:** ${fmtInr(job.cost)} | **Payment:** ${job.pay} | **Status:** ${job.serviceStatus || 'Pending'}`
          };
        }
      }
    }

    // F. Stock Quantity Update or Stock Check
    const stockItem = findBestStockItem(text);
    if (stockItem) {
      const qtyMatch = low.match(/\b(\d+)\b/);
      const num = qtyMatch ? Number(qtyMatch[1]) : null;
      const isOut = /\b(out|minus|kam|ghatao|sell|sold|nikalo|use|used)\b/.test(low);
      const isIn = /\b(in|add|plus|badhao|jodo|new|aaya)\b/.test(low);
      const isSet = /\b(set|karo|update)\b/.test(low) && !isOut && !isIn;

      if (num !== null && (isOut || isIn || isSet)) {
        const curQty = Number(stockItem.qty) || 0;
        const nextQty = isOut ? Math.max(0, curQty - num) : (isIn ? curQty + num : num);
        const txType = nextQty >= curQty ? 'IN' : 'OUT';
        const diff = Math.abs(nextQty - curQty);
        aiPendingAction = {
          kind: 'STOCK_UPDATE',
          summary: `${stockItem.name}: ${curQty} pcs → ${nextQty} pcs (${txType} ${diff})`,
          payload: { stockId: stockItem.id, nextQty, txType, diff }
        };
        return {
          reply: `📦 **Stock Update** ready hai:\n• **Part Name:** ${stockItem.name} (${stockItem.cat})\n• **Compatible:** ${stockItem.compat || '—'}\n• **Qty Change:** ${curQty} pcs → **${nextQty} pcs**\n\nNeeche **Confirm & Save** dabayein:`,
          action: aiPendingAction
        };
      }

      return {
        reply: `📦 **Stock Info — ${stockItem.name}:**\n• **Category:** ${stockItem.cat}\n• **Available Qty:** **${stockItem.qty} pcs** (Low Alert ≤ ${stockItem.lowAlertQty ?? 2})\n• **Cost Price:** ${fmtInr(stockItem.cost)}\n• **Compatible Models:** ${stockItem.compat || '—'}`
      };
    }

    // G. Default Help Response
    return {
      reply: `Main aapki shop ke liye yeh kaam kar sakta hoon:\n` +
        `1️⃣ **Stock Check / Update:** *"Vivo Y20 kitna hai"* ya *"Vivo Y20 2 pcs out karo"*\n` +
        `2️⃣ **Cashbook Entry:** *"Cash in 800 Nabab display"* ya *"Online out 450 Suvendu"*\n` +
        `3️⃣ **Job Status:** *"Nabab ka job complete karo"*\n` +
        `4️⃣ **Business Report:** *"Aaj ka hisab batao"* ya *"Low stock dikhao"*\n\nUpar **🩺 Auto Bug-Fix** aur **💡 Update Ideas** tabs bhi check karein!`
    };
  }

  window.executeAiPendingAction = function () {
    if (!aiPendingAction || !isOwnerUser()) return;
    const act = aiPendingAction;
    aiPendingAction = null;

    try {
      if (act.kind === 'STOCK_UPDATE') {
        const it = (stockData || []).find(x => x.id === act.payload.stockId);
        if (!it) return showToast('Item not found.');
        it.qty = act.payload.nextQty;
        if (act.payload.diff > 0 && typeof stockLogPush === 'function') {
          stockLogPush(it, act.payload.txType, act.payload.diff, 'AI Copilot Update', it.cost, todayStr());
        }
        if (typeof stampEditActor === 'function') stampEditActor(it);
        it.updatedAt = new Date().toISOString();
        safeSave('st_stock_ios_v3', stockData);
        if (typeof renderStockCards === 'function') renderStockCards();
        if (typeof refreshDashboard === 'function') refreshDashboard();
        appendAiMessage('bot', `✅ **Stock Updated!** ${it.name} ab **${it.qty} pcs** hai (Cloud sync chalu).`);
      } else if (act.kind === 'CASH_ADD') {
        const entry = {
          ...actorMeta(),
          id: makeId('TX'),
          date: todayStr(),
          time: nowTime12(),
          type: act.payload.type,
          mode: act.payload.mode,
          amt: act.payload.amt,
          desc: act.payload.desc
        };
        cashData.unshift(entry);
        safeSave('st_cash_ios_v3', cashData);
        if (typeof renderCashCards === 'function') renderCashCards();
        if (typeof refreshDashboard === 'function') refreshDashboard();
        appendAiMessage('bot', `✅ **Cashbook Entry Saved!** ${act.payload.type} ${fmtInr(act.payload.amt)} (${act.payload.mode}) — ${act.payload.desc}`);
      } else if (act.kind === 'JOB_STATUS') {
        const job = (jobsData || []).find(j => j.id === act.payload.jobId);
        if (!job) return showToast('Job not found.');
        job.serviceStatus = act.payload.status;
        if (act.payload.status === 'COMPLETE') {
          job.svc = 'DELIVERY';
          job.delivered = true;
          job.deliveredDate = todayStr();
        }
        if (typeof stampEditActor === 'function') stampEditActor(job);
        job.updatedAt = new Date().toISOString();
        safeSave('st_jobs_ios_v3', jobsData);
        if (typeof renderJobCards === 'function') renderJobCards();
        if (typeof refreshDashboard === 'function') refreshDashboard();
        appendAiMessage('bot', `✅ **Job Updated!** ${job.name} (${job.model}) ka status **${act.payload.status}** ho gaya.`);
      }
      if (typeof pushShopDataToFirebaseCloud === 'function') pushShopDataToFirebaseCloud();
      renderConfirmSlot();
    } catch (e) {
      appendAiMessage('bot', '❌ Action error: ' + (e && e.message ? e.message : e));
    }
  };

  window.cancelAiPendingAction = function () {
    aiPendingAction = null;
    renderConfirmSlot();
    appendAiMessage('bot', 'Action cancel kar diya gaya.');
  };

  function renderConfirmSlot() {
    const slot = document.getElementById('aiActionConfirmSlot');
    if (!slot) return;
    if (!aiPendingAction) {
      slot.innerHTML = '';
      return;
    }
    slot.innerHTML = `
      <div class="ai-confirm-card">
        <div style="font-weight:700; font-size:12px; margin-bottom:6px;">⚡ Confirm Action: ${esc(aiPendingAction.summary)}</div>
        <div style="display:flex; gap:8px;">
          <button type="button" class="ai-btn-confirm" onclick="executeAiPendingAction()">✅ Confirm & Save</button>
          <button type="button" class="ai-btn-cancel" onclick="cancelAiPendingAction()">Cancel</button>
        </div>
      </div>
    `;
  }

  function loadChatHistory() {
    try {
      const arr = JSON.parse(localStorage.getItem(AI_HISTORY_STORAGE) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function saveChatHistory(arr) {
    try { localStorage.setItem(AI_HISTORY_STORAGE, JSON.stringify(arr.slice(-30))); } catch (e) {}
  }

  function formatAiMarkdown(txt) {
    return esc(txt)
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/\*(.+?)\*/g, '<i>$1</i>')
      .replace(/\n/g, '<br>');
  }

  function appendAiMessage(sender, text) {
    const hist = loadChatHistory();
    hist.push({ sender, text, ts: Date.now() });
    saveChatHistory(hist);
    renderAiChatHistory();
  }

  function renderAiChatHistory() {
    const feed = document.getElementById('aiChatFeed');
    if (!feed) return;
    const hist = loadChatHistory();
    if (hist.length === 0) {
      feed.innerHTML = `
        <div class="ai-msg bot">
          Namaste! Main aapka <b>Sumaiya Telecom AI Assistant</b> hoon. Aap mujhse Hinglish mein stock check/update, cashbook entry, job status update, ya bug-fix karwa sakte hain.
        </div>
      `;
    } else {
      feed.innerHTML = hist.map(m => `<div class="ai-msg ${m.sender === 'user' ? 'user' : 'bot'}">${formatAiMarkdown(m.text)}</div>`).join('');
    }
    feed.scrollTop = feed.scrollHeight;
    renderConfirmSlot();
  }

  window.sendAiQuickPrompt = function (q) {
    const inp = document.getElementById('aiCopilotInput');
    if (inp) inp.value = q;
    submitAiPrompt();
  };

  window.submitAiPrompt = async function () {
    const inp = document.getElementById('aiCopilotInput');
    if (!inp) return;
    const q = inp.value.trim();
    if (!q) return;
    inp.value = '';
    if (typeof syncClearBtn === 'function') syncClearBtn(inp);

    appendAiMessage('user', q);
    const localRes = processAiCommand(q);
    appendAiMessage('bot', localRes.reply);

    // Optional Gemini Cloud AI enhancement if owner saved a key
    const apiKey = (localStorage.getItem(AI_KEY_STORAGE) || '').trim();
    if (apiKey && !localRes.action && localRes.reply.startsWith('Main aapki shop ke liye')) {
      try {
        const dcCount = (stockData || []).filter(s => s.cat === 'Display Combo').length;
        const sysCtx = `You are the AI assistant for Sumaiya Telecom mobile repair & spare parts shop. Reply in concise Hinglish. Current stats: ${stockData.length} stock items (${dcCount} Display Combo), ${jobsData.length} jobs, ${cashData.length} cash entries, ${partiesData.length} khata parties.`;
        const resp = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(apiKey), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: sysCtx + '\nUser: ' + q }] }] })
        });
        const data = await resp.json();
        const aiTxt = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text;
        if (aiTxt) appendAiMessage('bot', aiTxt);
      } catch (e) {}
    }
  };

  // ---------- 3. Auto Bug-Fix & Storage Health Doctor ----------
  function measureStorageBytes() {
    let total = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        const v = localStorage.getItem(k) || '';
        total += (k.length + v.length) * 2;
      }
    } catch (e) {}
    return total;
  }

  window.runAiHealthScan = function () {
    const box = document.getElementById('aiHealthReportBox');
    if (!box) return;

    const bytes = measureStorageBytes();
    const mb = (bytes / (1024 * 1024)).toFixed(2);
    const pct = Math.min(100, Math.round((bytes / (5 * 1024 * 1024)) * 100));

    const issues = [];
    // 1. Storage check
    if (pct >= 70) {
      issues.push({
        sev: 'high',
        title: `Browser Storage ${pct}% Full (${mb} MB / 5.00 MB)`,
        desc: 'Storage bharne par Backup Restore aur naye photo save ruk sakte hain. Auto-Fix purane delivered jobs ki heavy photos compress karke jagah khali karega.'
      });
    }
    // 2. Heavy photos in jobs
    const heavyJobs = (jobsData || []).filter(j => typeof j.photo === 'string' && j.photo.length > 350000);
    if (heavyJobs.length > 0) {
      issues.push({
        sev: 'warn',
        title: `${heavyJobs.length} Job Sheets mein Heavy Photos (>140 KB)`,
        desc: 'Inhe lightweight thumbnail mein compress karne se app fast chalega.'
      });
    }
    // 3. Duplicate IDs or missing fields in Stock
    const seenIds = new Set();
    let dupIds = 0, badQty = 0, missingCat = 0;
    (stockData || []).forEach(s => {
      if (!s || !s.id || seenIds.has(s.id)) dupIds++;
      else seenIds.add(s.id);
      if (Number(s.qty) < 0 || Number.isNaN(Number(s.qty))) badQty++;
      if (!s.cat) missingCat++;
    });
    if (dupIds > 0) issues.push({ sev: 'high', title: `${dupIds} Duplicate/Missing Stock IDs`, desc: 'Duplicate IDs se merge sync mein conflict hota hai.' });
    if (badQty > 0) issues.push({ sev: 'warn', title: `${badQty} Items mein Negative/Invalid Qty`, desc: 'Qty ko safe 0 par fix kiya jayega.' });
    if (missingCat > 0) issues.push({ sev: 'warn', title: `${missingCat} Items mein Category Missing`, desc: 'Inhe "Others" category assign ki jayegi.' });

    // 4. Stuck sync lock
    if (typeof syncInFlight !== 'undefined' && syncInFlight) {
      issues.push({ sev: 'warn', title: 'Cloud Sync Lock Active hai', desc: 'Agar sync atka hua hai toh Auto-Fix lock reset karke sync resume karega.' });
    }

    // 5. Runtime JS errors
    if (aiCapturedErrors.length > 0) {
      issues.push({ sev: 'warn', title: `${aiCapturedErrors.length} Recent Script Warning(s) Captured`, desc: aiCapturedErrors[aiCapturedErrors.length - 1].msg });
    }

    const savedKey = localStorage.getItem(AI_KEY_STORAGE) || '';

    box.innerHTML = `
      <div class="ai-stat-grid">
        <div class="ai-stat-card">
          <div class="ai-stat-lbl">Storage Used</div>
          <div class="ai-stat-val" style="color:${pct >= 75 ? '#f87171' : '#4ade80'};">${mb} MB (${pct}%)</div>
        </div>
        <div class="ai-stat-card">
          <div class="ai-stat-lbl">Bugs / Issues</div>
          <div class="ai-stat-val" style="color:${issues.length ? '#fbbf24' : '#4ade80'};">${issues.length} Found</div>
        </div>
      </div>

      <button type="button" class="btn-main-action" style="background:linear-gradient(135deg,#10b981,#059669); color:#fff; margin-bottom:10px;" onclick="runAiAutoBugFix()">
        ⚡ Run One-Click Auto Bug-Fix & Storage Optimize
      </button>

      <div id="aiHealthIssueList">
        ${issues.length === 0
          ? '<div class="ai-card-ok">✅ Koi bug ya storage issue nahi mila! Aapka webapp 100% healthy aur smooth chal raha hai.</div>'
          : issues.map(is => `
              <div class="ai-issue-card ${is.sev}">
                <div style="font-weight:800; font-size:12px;">${is.sev === 'high' ? '🚨' : '⚠️'} ${esc(is.title)}</div>
                <div style="font-size:11px; opacity:0.88; margin-top:3px;">${esc(is.desc)}</div>
              </div>
            `).join('')
        }
      </div>

      <div class="ai-opt-box">
        <div style="font-weight:800; font-size:12px; margin-bottom:4px;">🔑 Optional: Cloud Gemini API Key (Zaroori Nahi)</div>
        <div style="font-size:11px; color:var(--text-sub); margin-bottom:6px;">Assistant pehle se bina key ke kaam karta hai. Agar aap Google AI Studio ki key jodna chahein toh yahan paste karke Save karein:</div>
        <div style="display:flex; gap:6px;">
          <input type="password" id="aiGeminiKeyInput" class="input-ctrl" style="margin-bottom:0; font-size:12px;" value="${esc(savedKey)}" placeholder="AIzaSy... (Optional)">
          <button type="button" class="ai-send-btn" onclick="saveAiGeminiKey()">Save</button>
        </div>
      </div>
    `;
  };

  window.saveAiGeminiKey = function () {
    const inp = document.getElementById('aiGeminiKeyInput');
    if (!inp) return;
    localStorage.setItem(AI_KEY_STORAGE, inp.value.trim());
    showToast('✅ AI Key Saved!');
  };

  function compressDataUrl(dataUrl, maxW, quality) {
    return new Promise(resolve => {
      try {
        const img = new Image();
        img.onload = function () {
          const scale = Math.min(1, maxW / (img.width || maxW));
          const w = Math.round((img.width || maxW) * scale);
          const h = Math.round((img.height || maxW) * scale);
          const cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          const ctx = cv.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const out = cv.toDataURL('image/jpeg', quality);
          resolve(out && out.length < dataUrl.length ? out : dataUrl);
        };
        img.onerror = () => resolve(dataUrl);
        img.src = dataUrl;
      } catch (e) { resolve(dataUrl); }
    });
  }

  window.runAiAutoBugFix = async function () {
    if (!isOwnerUser()) return;
    let fixedCount = 0;

    // 1. Clean pre-restore temporary backup if taking space
    try {
      const preKey = typeof userKey === 'function' ? userKey('st_pre_restore_backup_v1') : 'st_pre_restore_backup_v1';
      if (localStorage.getItem(preKey)) {
        localStorage.removeItem(preKey);
        fixedCount++;
      }
    } catch (e) {}

    // 2. Fix duplicate/invalid Stock IDs, negative qty, missing category
    const seen = new Set();
    (stockData || []).forEach(it => {
      if (!it || typeof it !== 'object') return;
      if (!it.id || seen.has(it.id)) {
        it.id = makeId('STK');
        fixedCount++;
      }
      seen.add(it.id);
      if (Number(it.qty) < 0 || Number.isNaN(Number(it.qty))) {
        it.qty = 0;
        fixedCount++;
      }
      if (!it.cat) {
        it.cat = 'Others';
        fixedCount++;
      }
    });
    safeSave('st_stock_ios_v3', stockData);

    // 3. Compress heavy photos (>140KB) in jobsData to free LocalStorage
    for (let i = 0; i < (jobsData || []).length; i++) {
      const j = jobsData[i];
      if (j && typeof j.photo === 'string' && j.photo.startsWith('data:image/') && j.photo.length > 350000) {
        const smaller = await compressDataUrl(j.photo, 420, 0.55);
        if (smaller.length < j.photo.length) {
          j.photo = smaller;
          fixedCount++;
        }
      }
    }
    safeSave('st_jobs_ios_v3', jobsData);

    // 4. Reset any stuck sync lock & trigger clean sync
    try {
      if (typeof syncInFlight !== 'undefined') syncInFlight = false;
      if (typeof syncLocalDirty !== 'undefined') syncLocalDirty = true;
      if (typeof pushShopDataToFirebaseCloud === 'function') pushShopDataToFirebaseCloud();
    } catch (e) {}

    aiCapturedErrors = [];
    if (typeof renderStockCards === 'function') renderStockCards();
    if (typeof renderJobCards === 'function') renderJobCards();
    if (typeof refreshDashboard === 'function') refreshDashboard();

    showToast(`✅ Auto Bug-Fix Complete! (${fixedCount} optimizations applied)`);
    runAiHealthScan();
  };

  // ---------- 4. Smart Update & Business Growth Ideas ----------
  window.renderAiSmartIdeas = function () {
    const box = document.getElementById('aiIdeasReportBox');
    if (!box) return;

    const dcItems = (stockData || []).filter(s => s.cat === 'Display Combo');
    const outOfStock = dcItems.filter(s => Number(s.qty) <= 0);
    const lowItems = dcItems.filter(s => {
      const th = (s.lowAlertQty !== undefined && s.lowAlertQty !== null && s.lowAlertQty !== '') ? Number(s.lowAlertQty) : 2;
      return th > 0 && Number(s.qty) > 0 && Number(s.qty) < th;
    });
    const missingCost = dcItems.filter(s => !Number(s.cost));
    const unpaidJobs = (jobsData || []).filter(j => j.pay === 'UNPAID' && Number(j.cost) > 0);
    const unpaidTotal = unpaidJobs.reduce((s, j) => s + (Number(j.cost) || 0), 0);

    const reorderLines = [...outOfStock, ...lowItems]
      .map(s => `• ${s.name} (Stock: ${s.qty})`)
      .join('\n');

    box.innerHTML = `
      <div class="ai-idea-card">
        <div class="ai-idea-title">1️⃣ Smart Reorder List (${outOfStock.length} Out of Stock, ${lowItems.length} Low)</div>
        <div class="ai-idea-body">Aapke <b>${outOfStock.length + lowItems.length}</b> Display Combo models reorder level par hain. Wholesaler ko bhejne ke liye list ready hai:</div>
        <button type="button" class="ai-send-btn" style="margin-top:6px; width:100%;" onclick="copyAiReorderList()">📋 Copy WhatsApp Reorder List</button>
      </div>

      <div class="ai-idea-card">
        <div class="ai-idea-title">2️⃣ Missing Cost Price Alert (${missingCost.length} Models)</div>
        <div class="ai-idea-body">
          <b>${missingCost.length}</b> Display Combo items mein Cost Price <b>₹0</b> set hai (${missingCost.slice(0, 5).map(x => esc(x.name)).join(', ')}${missingCost.length > 5 ? '...' : ''}). Inka purchase cost fill karne se aapka net profit calculation 100% accurate ho jayega.
        </div>
      </div>

      <div class="ai-idea-card">
        <div class="ai-idea-title">3️⃣ Pending Customer Bills (${unpaidJobs.length} Jobs • ${fmtInr(unpaidTotal)})</div>
        <div class="ai-idea-body">
          Abhi <b>${unpaidJobs.length}</b> jobs par total <b>${fmtInr(unpaidTotal)}</b> payment collect hona baaki hai. Deliver hote hi status <b>Complete + Paid</b> mark karein taaki Cashbook auto-update ho.
        </div>
      </div>

      <div class="ai-idea-card">
        <div class="ai-idea-title">4️⃣ Next Best App Upgrade Ideas (v97 Roadmap)</div>
        <div class="ai-idea-body">
          • <b>Voice-to-Entry Mic Button:</b> Bol kar direct Job Sheet aur Stock OUT entry.<br>
          • <b>1-Tap Wholesaler PO PDF:</b> Low-alert items ka automatic PDF order slip.<br>
          • <b>Combo Profit Margin Tracker:</b> Har Display Combo par purchase vs fitting profit report.
        </div>
      </div>
    `;

    window._aiLatestReorderText = `📦 *SUMAIYA TELECOM — DISPLAY COMBO ORDER LIST*\nDate: ${todayStr()}\n\n` + (reorderLines || 'All items in stock!');
  };

  window.copyAiReorderList = function () {
    const txt = window._aiLatestReorderText || '';
    if (!txt) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => showToast('📋 Reorder List Copied for WhatsApp!'));
    } else {
      const ta = document.createElement('textarea');
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast('📋 Reorder List Copied!');
    }
  };

  // Boot & keep visibility synced when login/role changes
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ensureAiUi);
  } else {
    ensureAiUi();
  }
  setInterval(syncAiFabVisibility, 2500);
})();
