/* ===== v189: Owner/Staff tools panel — Daily closing, WhatsApp "Ready" msg, Reorder list,
   Staff performance, Backup check (points 2, 3, 4, 5, 8). Existing code/data untouched; read-only except share/copy. ===== */
(function () {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const money = (n) => '₹' + (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // app.js ke 'let' globals window par nahi hote, isliye Function() se global scope mein padhte hain
  const gv = (name) => { try { return Function('return typeof ' + name + " !== 'undefined' ? " + name + ' : undefined')(); } catch (e) { return undefined; } };
  const arr = (name) => { const v = gv(name); return Array.isArray(v) ? v : []; };

  // ---- helpers ----
  function todayStr() { return (typeof getTodayString === 'function') ? getTodayString() : new Date().toISOString().slice(0, 10); }

  // Cash entry ka split: CASH -> cash, ONLINE/UPI -> online, SPLIT -> cashAmt/onlineAmt
  function splitOf(tx) {
    // v247: app.js ke cashTxSplit ke saath same rule: CASH -> cash, baaki (ONLINE/UPI/khaali) -> online
    const amt = Number(tx.amt) || 0;
    if (tx.mode === 'SPLIT') return { cash: Number(tx.cashAmt) || 0, online: Number(tx.onlineAmt) || 0 };
    if (tx.mode === 'CASH') return { cash: amt, online: 0 };
    return { cash: 0, online: amt };
  }
  function waLink(phone, text) {
    let p = String(phone || '').replace(/\D/g, '');
    if (p.length === 10) p = '91' + p;
    return 'https://wa.me/' + p + '?text=' + encodeURIComponent(text);
  }
  async function shareOrCopy(title, text) {
    try {
      if (navigator.share) { await navigator.share({ title, text }); return; }
    } catch (e) { /* user cancelled */ return; }
    try { await navigator.clipboard.writeText(text); if (typeof showToast === 'function') showToast('Copied! WhatsApp mein paste karein.'); }
    catch (e) { if (typeof showToast === 'function') showToast('Copy nahi ho paya.'); }
  }

  // ---- 2. Daily closing report ----
  function dailyClosingText(date) {
    const rows = arr('cashData').filter(t => t && t.date === date);
    let inTot = 0, outTot = 0, cashIn = 0, onlineIn = 0, cashOut = 0, onlineOut = 0;
    const byStaff = {};
    rows.forEach(t => {
      const amt = Number(t.amt) || 0;
      const sp = splitOf(t);
      const who = t.staffName || 'Owner';
      byStaff[who] = byStaff[who] || { n: 0, total: 0 };
      byStaff[who].n++;
      if (t.type === 'OUT') { outTot += amt; cashOut += sp.cash; onlineOut += sp.online; }
      else { inTot += amt; cashIn += sp.cash; onlineIn += sp.online; byStaff[who].total += amt; }
    });
    const shop = gv('shopName') || 'Sumaiya Telecom';
    let out = `*${shop} — Daily Closing*\n📅 ${date}\n\n`;
    out += `🟢 Total IN: ${money(inTot)}\n   Cash: ${money(cashIn)} | Online: ${money(onlineIn)}\n`;
    out += `🔴 Total OUT: ${money(outTot)}\n   Cash: ${money(cashOut)} | Online: ${money(onlineOut)}\n`;
    out += `💰 Net Cash in hand: ${money(cashIn - cashOut)}\n`;
    out += `🧾 Entries: ${rows.length}\n`;
    const names = Object.keys(byStaff);
    if (names.length) {
      out += `\n👥 Staff wise IN:\n`;
      names.forEach(n => { out += `• ${n}: ${byStaff[n].n} entries, ${money(byStaff[n].total)}\n`; });
    }
    return out;
  }

  // ---- 3. WhatsApp "Ready" message ----
  function readyJobs() {
    return arr('jobsData').filter(j => j && j.phone && j.status !== 'Delivered' && j.serviceStatus === 'COMPLETE');
  }
  function readyMessage(job) {
    const shop = gv('shopName') || 'Sumaiya Telecom';
    const due = Math.max(0, (Number(job.cost) || 0) - (Number(job.adv) || 0));
    let m = `Namaste ${job.name || ''}! 🙏\nAapka phone (${job.model || 'device'}) READY hai.\n`;
    if (due > 0) m += `Baaki amount: ${money(due)}\n`;
    m += `Kripya shop par aakar le jaayein.\n— ${shop}`;
    return m;
  }

  // ---- 4. Reorder list (low stock) ----
  function reorderText() {
    const low = arr('stockData').filter(it => it && (typeof isStockItemLow === 'function' ? isStockItemLow(it) : false));
    if (!low.length) return 'Abhi koi item low stock mein nahi hai. ✅';
    let out = `*Reorder List* (${todayStr()})\n\n`;
    low.forEach((it, i) => {
      const th = (it.lowAlertQty !== undefined && it.lowAlertQty !== '') ? it.lowAlertQty : 5;
      out += `${i + 1}. ${it.name || 'Item'} — abhi ${Number(it.qty) || 0} (min ${th})\n`;
    });
    return out;
  }

  // ---- 5. Staff performance (is mahine) ----
  function staffPerformanceText() {
    const ym = todayStr().slice(0, 7);
    const map = {};
    arr('cashData').filter(t => t && String(t.date || '').startsWith(ym)).forEach(t => {
      const who = t.staffName || 'Owner';
      map[who] = map[who] || { entries: 0, inTot: 0, outTot: 0, edited: 0, deleted: 0 };
      map[who].entries++;
      if (t.type === 'OUT') map[who].outTot += Number(t.amt) || 0; else map[who].inTot += Number(t.amt) || 0;
      if (t.editedAt || t.edited) map[who].edited++;
    });
    arr('jobsData').filter(j => j && String(j.date || '').startsWith(ym)).forEach(j => {
      const who = j.staffName || 'Owner';
      map[who] = map[who] || { entries: 0, inTot: 0, outTot: 0, edited: 0, deleted: 0 };
      map[who].jobs = (map[who].jobs || 0) + 1;
    });
    const names = Object.keys(map);
    if (!names.length) return 'Is mahine ka data abhi nahi hai.';
    let out = `*Staff Performance — ${ym}*\n\n`;
    names.sort((a, b) => map[b].inTot - map[a].inTot).forEach(n => {
      const s = map[n];
      out += `👤 ${n}\n   Cash entries: ${s.entries} | Jobs: ${s.jobs || 0}\n   IN: ${money(s.inTot)} | OUT: ${money(s.outTot)} | Edited: ${s.edited}\n`;
    });
    return out;
  }

  // ---- 8. Backup check (dry run, kuch likhta nahi) ----
  function checkBackupFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      let d;
      try { d = JSON.parse(reader.result); } catch (e) { return report('❌ File JSON nahi hai. Sahi backup file chunein.'); }
      const payload = d.data || d; // backup ka format dono tarah ho sakta hai
      const count = (v) => Array.isArray(v) ? v.length : (v && typeof v === 'object' ? Object.keys(v).length : 0);
      const notes = payload.notesData || {};
      const lines = [
        `Jobs (Service): ${count(payload.jobs || payload.jobsData)}`,
        `Stock items: ${count(payload.stock || payload.stockData)}`,
        `Cashbook entries: ${count(payload.cash || payload.cashData)}`,
        `Parties (Khata): ${count(payload.parties || payload.partiesData)}`,
        `Loans: ${count(notes.finance)}`,
        `Investments: ${count(notes.investments)}`,
        `Expenses: ${count(notes.expenses)}`
      ];
      const ok = count(payload.jobs || payload.jobsData) + count(payload.cash || payload.cashData) + count(payload.stock || payload.stockData) > 0;
      report((ok ? '✅ Backup file theek lag rahi hai. Restore se pehle yeh counts dekh lein:\n' : '⚠️ Is backup mein main data nahi mila:\n') + lines.join('\n'));
    };
    reader.readAsText(file);
  }
  function report(text) {
    const box = $('#v189Result'); if (box) box.textContent = text;
  }

  // ---- UI: floating button + panel (existing layout ko touch nahi karta) ----
  function buildPanel() {
    if (document.getElementById('v189Btn')) return;
    const btn = document.createElement('button');
    btn.id = 'v189Btn';
    btn.textContent = '🧰';
    btn.title = 'Tools';
    btn.style.cssText = 'position:fixed;right:14px;bottom:86px;z-index:9000;width:48px;height:48px;border-radius:24px;border:1px solid rgba(251,191,36,.5);background:#1c1a14;color:#fbbf24;font-size:22px;box-shadow:0 4px 14px rgba(0,0,0,.4);cursor:pointer;';
    const panel = document.createElement('div');
    panel.id = 'v189Panel';
    panel.style.cssText = 'display:none;position:fixed;inset:0;z-index:9001;background:rgba(0,0,0,.6);align-items:flex-end;justify-content:center;';
    panel.innerHTML = `
      <div style="background:#1c1a14;color:#f5f5f5;width:100%;max-width:520px;max-height:85vh;overflow:auto;border-radius:18px 18px 0 0;padding:16px;font-family:inherit;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <b style="font-size:17px;color:#fbbf24;">🧰 Tools</b>
          <button id="v189Close" style="background:none;border:none;color:#fff;font-size:22px;cursor:pointer;">✕</button>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button data-act="closing" class="v189b">📊 Daily Closing</button>
          <button data-act="reorder" class="v189b">📦 Reorder List</button>
          <button data-act="staff" class="v189b">👥 Staff Performance</button>
          <button data-act="ready" class="v189b">💬 Ready WhatsApp</button>
          <button data-act="backup" class="v189b" style="grid-column:span 2;">🛟 Backup check (restore nahi hoga)</button>
        </div>
        <div style="margin-top:12px;">
          <label style="font-size:12px;opacity:.8;">Date (Daily Closing ke liye)</label>
          <input id="v189Date" type="date" style="width:100%;padding:8px;border-radius:8px;border:1px solid #444;background:#111;color:#fff;margin-top:4px;">
        </div>
        <div id="v189Jobs" style="margin-top:10px;display:none;"></div>
        <input id="v189File" type="file" accept=".json,application/json" style="display:none;">
        <pre id="v189Result" style="white-space:pre-wrap;margin-top:12px;font-size:13px;line-height:1.5;background:#0d0c08;padding:10px;border-radius:10px;min-height:20px;"></pre>
        <div id="v189Actions" style="margin-top:8px;display:flex;gap:8px;"></div>
      </div>`;
    panel.querySelectorAll('.v189b').forEach(b => { b.style.cssText = 'padding:10px;border-radius:10px;border:1px solid #444;background:#2a261c;color:#fff;cursor:pointer;font-size:13px;'; });
    document.body.appendChild(btn);
    document.body.appendChild(panel);

    const dateEl = panel.querySelector('#v189Date'); dateEl.value = todayStr();
    const actions = panel.querySelector('#v189Actions');
    const jobsBox = panel.querySelector('#v189Jobs');
    const fileEl = panel.querySelector('#v189File');
    const close = () => { panel.style.display = 'none'; jobsBox.style.display = 'none'; actions.innerHTML = ''; };

    btn.onclick = () => { panel.style.display = 'flex'; };
    panel.querySelector('#v189Close').onclick = close;
    panel.addEventListener('click', e => { if (e.target === panel) close(); });

    function showShare(title, text) {
      report(text);
      actions.innerHTML = '';
      const b = document.createElement('button');
      b.textContent = '📤 Share / Copy';
      b.style.cssText = 'flex:1;padding:10px;border-radius:10px;border:none;background:#fbbf24;color:#111;font-weight:600;cursor:pointer;';
      b.onclick = () => shareOrCopy(title, text);
      actions.appendChild(b);
    }

    panel.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => {
      const act = b.dataset.act;
      jobsBox.style.display = 'none'; actions.innerHTML = ''; report('');
      if (act === 'closing') {
        const d = dateEl.value || todayStr();
        showShare('Daily Closing', dailyClosingText(d));
      } else if (act === 'reorder') {
        showShare('Reorder List', reorderText());
      } else if (act === 'staff') {
        showShare('Staff Performance', staffPerformanceText());
      } else if (act === 'ready') {
        const list = readyJobs();
        if (!list.length) return report('Abhi koi "Complete" job nahi hai jiska phone ready ho.');
        jobsBox.style.display = 'block';
        jobsBox.innerHTML = '<div style="font-size:12px;opacity:.8;margin-bottom:6px;">Customer chunein:</div>' +
          list.slice(0, 30).map((j, i) => `<button data-i="${i}" class="v189j" style="display:block;width:100%;text-align:left;padding:8px;margin-bottom:6px;border-radius:8px;border:1px solid #444;background:#2a261c;color:#fff;cursor:pointer;">${esc(j.name)} · ${esc(j.model)} · ${esc(j.phone)}</button>`).join('');
        jobsBox.querySelectorAll('.v189j').forEach(jb => jb.onclick = () => {
          const job = list[Number(jb.dataset.i)];
          const msg = readyMessage(job);
          report(msg);
          actions.innerHTML = '';
          const w = document.createElement('a');
          w.href = waLink(job.phone, msg); w.target = '_blank'; w.rel = 'noopener';
          w.textContent = '💬 WhatsApp mein kholein';
          w.style.cssText = 'flex:1;text-align:center;padding:10px;border-radius:10px;background:#25d366;color:#fff;font-weight:600;text-decoration:none;';
          actions.appendChild(w);
        });
      } else if (act === 'backup') {
        fileEl.click();
      }
    }));
    fileEl.addEventListener('change', () => { if (fileEl.files && fileEl.files[0]) checkBackupFile(fileEl.files[0]); fileEl.value = ''; });
  }

  // ---- Naye stock/cash ke bina tools panel app ke saath load ho ----
  function start() { try { buildPanel(); } catch (e) { console.error('Tools panel failed', e); } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
