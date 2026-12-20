/* =============================================
   FLUX – APP.JS
   Personal budget app: localStorage, CRUD, dashboard, smart import, AI insights
   The Gemini API key is provided by the user (BYOK) via Settings only.
   ============================================= */

'use strict';

// ─── State ────────────────────────────────────────────────────────────────────
const DEFAULT_SETTINGS = {
  savingsGoal: 0,   // monthly savings target (₪)
  goalName:    '',  // named savings goal, e.g. "חופשה"
  goalAmount:  0,   // total amount for the named goal (₪)
  goalDate:    ''   // target month for the named goal (YYYY-MM)
};

function defaultState() {
  return {
    incomes:    [],
    expenses:   [],
    fixed:      [],
    categories: [],
    settings:   { ...DEFAULT_SETTINGS }
  };
}

let state = defaultState();

// Merge a parsed object with defaults (used by load() and by JSON import)
function normalizeState(parsed) {
  const s = { ...defaultState(), ...parsed };
  ['incomes', 'expenses', 'fixed', 'categories'].forEach(k => {
    if (!Array.isArray(s[k])) s[k] = [];
  });
  const ps = parsed && parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {};
  s.settings = { ...DEFAULT_SETTINGS, ...ps };
  return s;
}

// A valid backup must be an object with the four core arrays
function isValidBackup(obj) {
  return !!obj && typeof obj === 'object' && !Array.isArray(obj) &&
    ['incomes', 'expenses', 'fixed', 'categories'].every(k => Array.isArray(obj[k]));
}

// ─── Persist ──────────────────────────────────────────────────────────────────
function save() {
  localStorage.setItem('budgetApp_v2', JSON.stringify(state));
}

function load() {
  try {
    const raw = localStorage.getItem('budgetApp_v2');
    if (raw) state = normalizeState(JSON.parse(raw));
  } catch(e) {
    console.error('Failed to load state', e);
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function fmt(n) {
  return '₪' + Number(n).toLocaleString('he-IL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// Local date (toISOString() is UTC and would return yesterday in Israel after midnight)
function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function currentYearMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
}

function sameMonth(dateStr, ym) {
  return dateStr && dateStr.startsWith(ym);
}

// Fixed items that apply to a given month:
// no activeMonth = recurring every month; activeMonth = a single scheduled month (installments)
function fixedForMonth(ym) {
  return state.fixed.filter(f => !f.activeMonth || f.activeMonth === ym);
}

function fixedDisplayName(item) {
  const cat = getCategoryById(item.category);
  return item.name || item.merchant || cat?.name || 'הוצאה קבועה';
}

function selectedDashboardMonth() {
  return document.getElementById('dashboard-month')?.value || currentYearMonth();
}

function getCategoryById(id) {
  return state.categories.find(c => c.id === id);
}

function categoryLabel(id) {
  const c = getCategoryById(id);
  return c ? `${c.icon || ''} ${c.name}` : '';
}

function categoryColor(id) {
  const c = getCategoryById(id);
  return c ? c.color : '#6366f1';
}

// ─── Toast ────────────────────────────────────────────────────────────────────
let toastTimer = null;
function showToast(msg, type = 'success') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; }, 3000);
}

// ─── Confirm Modal ────────────────────────────────────────────────────────────
function showConfirm(text, onConfirm) {
  const overlay = document.getElementById('modal-overlay');
  document.getElementById('modal-text').textContent = text;
  overlay.classList.remove('hidden');
  const confirmBtn = document.getElementById('modal-confirm');
  const cancelBtn  = document.getElementById('modal-cancel');

  const cleanup = () => {
    overlay.classList.add('hidden');
    confirmBtn.removeEventListener('click', onYes);
    cancelBtn.removeEventListener('click', onNo);
  };
  const onYes = () => { cleanup(); onConfirm(); };
  const onNo  = () => cleanup();

  confirmBtn.addEventListener('click', onYes);
  cancelBtn.addEventListener('click',  onNo);
}

// ─── Tab Navigation ───────────────────────────────────────────────────────────
function initNav() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      switchTab(tab);
      // close mobile sidebar
      document.getElementById('sidebar').classList.remove('open');
      document.getElementById('sidebar-overlay').classList.remove('open');
    });
  });
}

function switchTab(tab) {
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(`tab-${tab}`).classList.add('active');
  document.getElementById(`nav-${tab}`).classList.add('active');
  if (tab === 'dashboard') renderDashboard();
}

// ─── Mobile sidebar ───────────────────────────────────────────────────────────
function initMobileNav() {
  const ham     = document.getElementById('hamburger');
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');

  ham.addEventListener('click', () => {
    sidebar.classList.toggle('open');
    overlay.classList.toggle('open');
  });
  overlay.addEventListener('click', () => {
    sidebar.classList.remove('open');
    overlay.classList.remove('open');
  });
}

// ─── Populate Category Selects ────────────────────────────────────────────────
function populateCategorySelects() {
  const targets = [
    { id: 'fixed-category',   placeholder: '-- בחר קטגוריה --' },
    { id: 'expense-category', placeholder: '-- ללא קטגוריה --' },
  ];
  const opts = state.categories.map(c =>
    `<option value="${escHtml(c.id)}">${escHtml(c.icon || '')} ${escHtml(c.name)}</option>`
  ).join('');
  targets.forEach(({ id, placeholder }) => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const cur = sel.value;
    sel.innerHTML = `<option value="">${placeholder}</option>${opts}`;
    sel.value = cur;
    if (sel.value !== cur) sel.value = ''; // selected category was deleted
  });
}

// ─────────────────────────────────────────────────────────────────────────────
//  DASHBOARD
// ─────────────────────────────────────────────────────────────────────────────
function renderDashboard() {
  const ym = selectedDashboardMonth();

  // Empty app → offer demo data
  document.getElementById('dash-empty').classList.toggle('hidden', hasAnyData());

  const totalIncome = state.incomes
    .filter(i => sameMonth(i.date, ym))
    .reduce((s, i) => s + Number(i.amount), 0);

  const totalExpense = state.expenses
    .filter(e => sameMonth(e.date, ym))
    .reduce((s, e) => s + Number(e.amount), 0);

  const totalFixed = fixedForMonth(ym).reduce((s, f) => s + Number(f.amount), 0);
  const savingsGoal = Number(state.settings.savingsGoal) || 0;

  const available = totalIncome - totalExpense - totalFixed - savingsGoal;
  const totalUsed = totalExpense + totalFixed + savingsGoal;
  const usagePct  = totalIncome > 0 ? Math.min(100, Math.round(totalUsed / totalIncome * 100)) : 0;

  document.getElementById('dash-income').textContent       = fmt(totalIncome);
  document.getElementById('dash-expense').textContent      = fmt(totalExpense);
  document.getElementById('dash-fixed').textContent        = fmt(totalFixed);
  document.getElementById('dash-savings-goal').textContent = fmt(savingsGoal);

  const avEl = document.getElementById('dash-available');
  avEl.textContent = fmt(available);
  avEl.className   = 'available-amount ' + (available >= 0 ? 'positive' : 'negative');

  // Sub text
  const sub = document.getElementById('dash-available-sub');
  if (available >= 0) {
    sub.textContent = `הכנסות ₪${totalIncome.toLocaleString()} − הוצאות ₪${totalExpense.toLocaleString()} − קבועות ₪${totalFixed.toLocaleString()} − חיסכון ₪${savingsGoal.toLocaleString()}`;
  } else {
    sub.textContent = '⚠️ חריגה מהתקציב!';
  }

  // ── Weekly & Daily Tracker (only meaningful for the current month) ──────────
  const isCurrentMonth = ym === currentYearMonth();
  document.getElementById('tracker-grid').classList.toggle('hidden', !isCurrentMonth);
  document.getElementById('tracker-note').classList.toggle('hidden', isCurrentMonth);
  if (isCurrentMonth) renderTrackers(available);

  renderDashboardRest(ym, usagePct);
}

function renderTrackers(available) {
  const today       = new Date();
  const dayOfWeek   = today.getDay();          // 0=Sun … 6=Sat
  const weekStart   = new Date(today);
  weekStart.setDate(today.getDate() - dayOfWeek);
  weekStart.setHours(0, 0, 0, 0);
  const todayEnd    = new Date(today);
  todayEnd.setHours(23, 59, 59, 999);

  // Expenses recorded THIS calendar week (Sun–today)
  const thisWeekExpenses = state.expenses
    .filter(e => { const d = new Date(e.date); return d >= weekStart && d <= todayEnd; })
    .reduce((s, e) => s + Number(e.amount), 0);

  const weeklyBudget    = available / 4.3;                        // allocated weekly slice
  const weeklyRemaining = weeklyBudget - thisWeekExpenses;        // minus what's spent this week

  // Days left until Saturday (inclusive of today; if today=Sat → 1)
  const daysUntilSat  = dayOfWeek === 6 ? 1 : (6 - dayOfWeek + 1);
  const dailyFlexible = weeklyRemaining / daysUntilSat;

  const dayNames = ['ראשון','שני','שלישי','רביעי','חמישי','שישי','שבת'];

  // Render weekly card
  const weeklyEl  = document.getElementById('dash-weekly');
  const weeklySubEl = document.getElementById('dash-weekly-sub');
  weeklyEl.textContent  = fmt(weeklyRemaining);
  weeklyEl.className    = 'tracker-value ' + (weeklyRemaining >= 0 ? 'positive' : 'negative');
  weeklySubEl.textContent = `תקציב שבועי ₪${Math.round(weeklyBudget).toLocaleString()} − הוצאות השבוע ₪${Math.round(thisWeekExpenses).toLocaleString()}`;

  // Render daily card
  const dailyEl    = document.getElementById('dash-daily');
  const dailySubEl = document.getElementById('dash-daily-sub');
  dailyEl.textContent  = fmt(dailyFlexible);
  dailyEl.className    = 'tracker-value ' + (dailyFlexible >= 0 ? 'positive' : 'negative');
  dailySubEl.textContent = `${daysUntilSat} ימים נותרו עד שבת (כולל היום)`;
}

function renderDashboardRest(ym, usagePct) {
  // Progress
  document.getElementById('progress-pct').textContent = usagePct + '%';
  const fill = document.getElementById('progress-fill');
  setTimeout(() => { fill.style.width = usagePct + '%'; }, 50);
  fill.style.background = usagePct > 90
    ? 'linear-gradient(90deg,#ef4444,#dc2626)'
    : usagePct > 70
    ? 'linear-gradient(90deg,#f59e0b,#d97706)'
    : 'linear-gradient(90deg,#6366f1,#8b5cf6)';

  // Recent transactions (all types, sorted by date desc)
  const recentItems = [
    ...state.incomes.filter(i => sameMonth(i.date, ym)).map(i => ({ ...i, _type: 'income' })),
    ...state.expenses.filter(e => sameMonth(e.date, ym)).map(e => ({ ...e, _type: 'expense' })),
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);

  const list = document.getElementById('recent-list');
  if (recentItems.length === 0) {
    list.innerHTML = '<div class="empty-state">אין עסקאות בחודש זה</div>';
  } else {
    list.innerHTML = recentItems.map(item => {
      if (item._type === 'income') {
        return txItemHTML({
          icon: '📈', name: item.desc, meta: formatMonthLabel(item.date),
          amount: item.amount, amountClass: 'income', sign: '+',
          id: item.id, type: 'income', showActions: true
        });
      } else {
        const cat = getCategoryById(item.category);
        const icon = cat ? (cat.icon || '🛒') : '🛒';
        return txItemHTML({
          icon, name: item.merchant, meta: formatDate(item.date) + (item.category ? ` · ${cat?.name||''}` : ''),
          amount: item.amount, amountClass: 'expense', sign: '-',
          id: item.id, type: 'expense', showActions: true
        });
      }
    }).join('');
    attachListActions(list);
  }
}

function txItemHTML({ icon, name, meta, amount, amountClass, sign, id, type, showActions }) {
  return `
    <div class="transaction-item">
      <div class="tx-left">
        <div class="tx-icon">${escHtml(icon)}</div>
        <div class="tx-info">
          <div class="tx-name">${escHtml(name)}</div>
          <div class="tx-meta">${escHtml(meta)}</div>
        </div>
      </div>
      <div class="tx-right">
        <div class="tx-amount ${amountClass}">${sign}${fmt(amount)}</div>
        ${showActions ? `
          <div class="tx-actions">
            <button class="btn-icon edit" data-id="${escHtml(id)}" data-type="${type}" title="ערוך">✏️</button>
            <button class="btn-icon delete" data-id="${escHtml(id)}" data-type="${type}" title="מחק">🗑️</button>
          </div>` : ''}
      </div>
    </div>`;
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

function formatMonthLabel(ym) {
  if (!ym) return '';
  const [y, m] = ym.split('-');
  const months = ['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'];
  return `${months[parseInt(m,10)-1]} ${y}`;
}

function escHtml(str) {
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ─────────────────────────────────────────────────────────────────────────────
//  INCOME
// ─────────────────────────────────────────────────────────────────────────────
let editingIncomeId = null;

function resetIncomeForm() {
  editingIncomeId = null;
  document.getElementById('income-form').reset();
  document.getElementById('income-date').value = currentYearMonth();
  document.getElementById('income-form-title').textContent = 'הוסף הכנסה';
  document.getElementById('income-submit-btn').textContent = '+ הוסף הכנסה';
  document.getElementById('income-cancel-btn').classList.add('hidden');
}

function initIncomeForm() {
  document.getElementById('income-date').value = currentYearMonth();

  document.getElementById('income-form').addEventListener('submit', e => {
    e.preventDefault();
    const amount   = parseFloat(document.getElementById('income-amount').value);
    const date     = document.getElementById('income-date').value;
    const desc     = document.getElementById('income-desc').value.trim();

    if (!amount || amount <= 0) return showToast('אנא הכנס סכום תקין', 'error');

    const idx = editingIncomeId ? state.incomes.findIndex(i => i.id === editingIncomeId) : -1;
    if (idx !== -1) {
      state.incomes[idx] = { ...state.incomes[idx], amount, date, desc };
      showToast('✅ ההכנסה עודכנה!');
    } else {
      state.incomes.push({ id: uid(), amount, date, desc });
      showToast('✅ הכנסה נוספה בהצלחה!');
    }
    save();
    resetIncomeForm();
    renderIncomeList();
  });

  document.getElementById('income-cancel-btn').addEventListener('click', resetIncomeForm);

  document.getElementById('income-filter-month').value = currentYearMonth();
  document.getElementById('income-filter-month').addEventListener('change', renderIncomeList);
}

function renderIncomeList() {
  const ym  = document.getElementById('income-filter-month').value;
  const items = ym
    ? state.incomes.filter(i => sameMonth(i.date, ym))
    : state.incomes;
  const sorted = [...items].sort((a,b) => b.date.localeCompare(a.date));
  const total  = sorted.reduce((s,i) => s + Number(i.amount), 0);

  const list = document.getElementById('income-list');
  if (sorted.length === 0) {
    list.innerHTML = '<div class="empty-state">אין הכנסות בתקופה זו</div>';
    document.getElementById('income-list-total').innerHTML = '';
    return;
  }

  list.innerHTML = sorted.map(item =>
    txItemHTML({
      icon: '📈', name: item.desc, meta: formatMonthLabel(item.date),
      amount: item.amount, amountClass: 'income', sign: '+',
      id: item.id, type: 'income', showActions: true
    })
  ).join('');

  document.getElementById('income-list-total').innerHTML = `סה"כ: <strong>${fmt(total)}</strong>`;
  attachListActions(list);
}

// ─────────────────────────────────────────────────────────────────────────────
//  EXPENSES (3-mode: Single / Bulk Grid / Smart Import)
// ─────────────────────────────────────────────────────────────────────────────

// Agent memory persisted to localStorage
function loadAgentMemory() {
  try { return JSON.parse(localStorage.getItem('agent_cat_memory') || '{}'); }
  catch { return {}; }
}
function saveAgentMemory(mem) {
  localStorage.setItem('agent_cat_memory', JSON.stringify(mem));
}

// Build category <options> HTML string
function catOptionsHTML(selectedId = '') {
  const opts = state.categories.map(c =>
    `<option value="${escHtml(c.id)}" ${c.id === selectedId ? 'selected' : ''}>${escHtml(c.icon || '')} ${escHtml(c.name)}</option>`
  ).join('');
  return `<option value="">-- קטגוריה --</option>${opts}`;
}

let editingExpenseId = null;

function resetExpenseForm() {
  editingExpenseId = null;
  document.getElementById('expense-form').reset();
  document.getElementById('expense-date').value = todayISO();
  document.getElementById('expense-form-title').textContent = 'הוסף הוצאה';
  document.getElementById('expense-submit-btn').textContent = '+ הוסף הוצאה';
  document.getElementById('expense-cancel-btn').classList.add('hidden');
}

function initExpenseForm() {
  document.getElementById('expense-date').value = todayISO();

  // ── Mode tab switching ──────────────────────────────────────────────────────
  document.querySelectorAll('.exp-mode-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.exp-mode-tab').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.exp-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`exp-panel-${btn.dataset.mode}`).classList.add('active');
      if (btn.dataset.mode === 'grid') initBulkGrid();
    });
  });

  // ── Panel 1: Single form ────────────────────────────────────────────────────
  document.getElementById('expense-form').addEventListener('submit', e => {
    e.preventDefault();
    const amount   = parseFloat(document.getElementById('expense-amount').value);
    const date     = document.getElementById('expense-date').value;
    const merchant = document.getElementById('expense-merchant').value.trim();
    const note     = document.getElementById('expense-note').value.trim();
    const category = document.getElementById('expense-category').value;

    if (!amount || amount <= 0) return showToast('אנא הכנס סכום תקין', 'error');
    if (!merchant) return showToast('אנא הכנס מקום רכישה', 'error');

    const idx = editingExpenseId ? state.expenses.findIndex(x => x.id === editingExpenseId) : -1;
    if (idx !== -1) {
      state.expenses[idx] = { ...state.expenses[idx], amount, date, merchant, note, category };
      showToast('✅ ההוצאה עודכנה!');
    } else {
      state.expenses.push({ id: uid(), amount, date, merchant, note, category });
      showToast('✅ הוצאה נוספה בהצלחה!');
    }
    save();
    resetExpenseForm();
    renderExpenseList();
  });

  document.getElementById('expense-cancel-btn').addEventListener('click', resetExpenseForm);

  // ── Panel 2: Bulk grid ──────────────────────────────────────────────────────
  document.getElementById('btn-add-bulk-row').addEventListener('click', addBulkRow);
  document.getElementById('btn-save-bulk').addEventListener('click', saveBulkRows);

  // ── Panel 3: Smart import ───────────────────────────────────────────────────
  initSmartImport();

  // Filter
  document.getElementById('expense-filter-month').value = currentYearMonth();
  document.getElementById('expense-filter-month').addEventListener('change', renderExpenseList);
}

// ── BULK GRID ────────────────────────────────────────────────────────────────

let bulkGridInitialized = false;

function initBulkGrid() {
  if (bulkGridInitialized) return;
  bulkGridInitialized = true;
  // Add 5 initial rows
  for (let i = 0; i < 5; i++) addBulkRow();
}

function addBulkRow() {
  const tbody = document.getElementById('bulk-grid-body');
  const rowId = uid();
  const tr = document.createElement('tr');
  tr.dataset.rowId = rowId;
  tr.innerHTML = `
    <td><input type="date" class="bulk-date" value="${todayISO()}" /></td>
    <td><input type="number" class="bulk-amount" placeholder="0.00" min="0" step="0.01" /></td>
    <td><input type="text" class="bulk-merchant" placeholder="מקום / תיאור..." /></td>
    <td><select class="bulk-cat">${catOptionsHTML()}</select></td>
    <td><button class="bulk-row-del" title="מחק שורה">🗑</button></td>
  `;
  tbody.appendChild(tr);

  // Auto-classify on blur of merchant field
  tr.querySelector('.bulk-merchant').addEventListener('blur', async function() {
    const merchant = this.value.trim();
    if (!merchant || merchant.length < 2) return;
    const catSelect = tr.querySelector('.bulk-cat');
    const mem = loadAgentMemory();

    // Check memory first
    const memKey = merchant.toLowerCase();
    if (mem[memKey]) {
      catSelect.value = mem[memKey];
      return;
    }

    // Show classifying state
    const placeholder = document.createElement('span');
    placeholder.className = 'cat-classifying';
    placeholder.textContent = '⚡ מסווג...';
    catSelect.style.display = 'none';
    catSelect.after(placeholder);

    try {
      const catId = await classifySingleMerchant(merchant);
      if (catId) catSelect.value = catId;
    } finally {
      placeholder.remove();
      catSelect.style.display = '';
    }

    // Save correction to memory when user manually changes it
    catSelect.addEventListener('change', function() {
      const mem2 = loadAgentMemory();
      mem2[memKey] = this.value;
      saveAgentMemory(mem2);
    }, { once: false });
  });

  // Delete row
  tr.querySelector('.bulk-row-del').addEventListener('click', () => tr.remove());
}

function saveBulkRows() {
  const rows = document.querySelectorAll('#bulk-grid-body tr');
  let saved = 0;
  rows.forEach(tr => {
    const date     = tr.querySelector('.bulk-date')?.value;
    const amount   = parseFloat(tr.querySelector('.bulk-amount')?.value);
    const merchant = tr.querySelector('.bulk-merchant')?.value.trim();
    const category = tr.querySelector('.bulk-cat')?.value;
    if (!date || !amount || amount <= 0 || !merchant) return;
    state.expenses.push({ id: uid(), amount, date, merchant, note: '', category });
    saved++;
  });
  if (saved === 0) return showToast('אין שורות מלאות לשמירה', 'error');
  save();
  renderExpenseList();
  // Clear the grid
  document.getElementById('bulk-grid-body').innerHTML = '';
  bulkGridInitialized = false;
  initBulkGrid();
  showToast(`✅ נשמרו ${saved} הוצאות!`);
}

// Classify a single merchant via Gemini (used in bulk grid)
async function classifySingleMerchant(merchant) {
  if (state.categories.length === 0) return '';
  try {
    const catNames = state.categories.map(c => `${c.id}:${c.name}`).join(', ');
    const prompt = `
סווג את המקום הבא לאחת מהקטגוריות הזמינות. החזר רק את ה-ID של הקטגוריה, ללא טקסט נוסף.

מקום: "${merchant}"

קטגוריות זמינות (פורמט id:שם):
${catNames}

אם אינך בטוח, החזר את המחרוזת: uncertain
`.trim();

    const result = await callGemini(
      'אתה סוכן AI לסיווג הוצאות פיננסיות. ענה רק עם ה-ID המדויק.',
      prompt
    );
    const cleanResult = result.trim().replace(/['"]/g, '');
    if (cleanResult === 'uncertain') return '';
    // Verify the ID actually exists
    const match = state.categories.find(c => c.id === cleanResult);
    return match ? match.id : '';
  } catch {
    return '';
  }
}

// ── SMART IMPORT ─────────────────────────────────────────────────────────────

function initSmartImport() {
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('import-file-input');

  // Drag events
  dropzone.addEventListener('dragover', e => { e.preventDefault(); dropzone.classList.add('drag-over'); });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
  dropzone.addEventListener('drop', e => {
    e.preventDefault();
    dropzone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file) handleImportFile(file);
  });

  // Click-to-browse
  fileInput.addEventListener('change', e => {
    if (e.target.files[0]) handleImportFile(e.target.files[0]);
    e.target.value = '';
  });

  // Cancel preview
  document.getElementById('btn-cancel-import').addEventListener('click', resetImportUI);

  // Confirm & save
  document.getElementById('btn-confirm-import').addEventListener('click', confirmImport);
}

function resetImportUI() {
  document.getElementById('agent-status').classList.add('hidden');
  document.getElementById('preview-section').classList.add('hidden');
  document.getElementById('dropzone').classList.remove('hidden');
  document.getElementById('preview-grid-body').innerHTML = '';
}

async function handleImportFile(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  setAgentStatus('📂 קורא את הקובץ...');

  try {
    let rows;
    if (ext === 'csv') {
      rows = await parseCSV(file);
    } else if (ext === 'xlsx' || ext === 'xls') {
      rows = await parseExcel(file);
    } else {
      return showToast('פורמט לא נתמך. אנא השתמש ב-CSV או Excel.', 'error');
    }

    if (!rows || rows.length === 0) {
      setAgentStatus('');
      return showToast('לא נמצאו שורות בקובץ', 'error');
    }

    await runCategorizationAgent(rows);
  } catch (err) {
    resetImportUI();
    showToast('שגיאה בקריאת הקובץ: ' + err.message, 'error');
  }
}

// ── CSV Parser ─────────────────────────────────────────────────────────────────
// Try strict UTF-8 first; many Israeli banks still export windows-1255, so fall back to it.
function decodeCSVBuffer(buffer) {
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    text = new TextDecoder('windows-1255').decode(buffer);
  }
  return text.replace(/^﻿/, ''); // strip UTF-8 BOM
}

function readFileAsArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload  = e => resolve(e.target.result);
    reader.onerror = () => reject(reader.error || new Error('קריאת הקובץ נכשלה'));
    reader.readAsArrayBuffer(file);
  });
}

async function parseCSV(file) {
  const text = decodeCSVBuffer(await readFileAsArrayBuffer(file));
  return new Promise((resolve, reject) => {
    Papa.parse(text, {
      header: false,
      skipEmptyLines: true,
      complete: result => resolve(process2DData(result.data)),
      error: err => reject(err)
    });
  });
}

// ── Excel Parser ─────────────────────────────────────────────────────────────
async function parseExcel(file) {
  const data = new Uint8Array(await readFileAsArrayBuffer(file));
  const wb = XLSX.read(data, { type: 'array', cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
  return process2DData(rows);
}

// Excel cells parsed with cellDates come back as Date objects → normalise to YYYY-MM-DD
function cellToString(v) {
  if (v instanceof Date && !isNaN(v)) {
    return `${v.getFullYear()}-${String(v.getMonth()+1).padStart(2,'0')}-${String(v.getDate()).padStart(2,'0')}`;
  }
  return String(v ?? '').trim();
}

// ── Extract and map columns from 2D array (handles bank metadata rows) ───────
function process2DData(data2D) {
  if (!data2D || data2D.length === 0) return [];

  const DATE_KEYS    = ['תאריך עסקה', 'תאריך חיוב', 'תאריך ביצוע', 'תאריך', 'date'];
  // billing amount (monthly charge) is higher priority than full transaction amount
  const BILLING_KEYS = ['סכום חיוב'];
  const AMOUNT_KEYS  = ['סכום עסקה', 'סכום מקורי', 'סכום עסקאות', 'חובה', 'סכום', 'amount', 'debit'];
  const DESC_KEYS    = ['שם בית עסק', 'שם עסק', 'תיאור עסקה', 'תיאור', 'פרטים', 'description', 'merchant'];
  const TYPE_KEYS    = ['סוג עסקה', 'סוג'];
  const NOTES_KEYS   = ['הערות', 'פרטים נוספים', 'notes'];

  let headerIdx = 0;
  for (let i = 0; i < Math.min(30, data2D.length); i++) {
    const row = data2D[i].map(c => String(c || '').toLowerCase().trim());
    const hasDate   = row.some(cell => DATE_KEYS.some(k => cell.includes(k)));
    const hasAmount = row.some(cell => [...BILLING_KEYS, ...AMOUNT_KEYS].some(k => cell.includes(k)));
    const hasDesc   = row.some(cell => DESC_KEYS.some(k => cell.includes(k)));
    if ((hasDate && hasAmount) || (hasDate && hasDesc) || (hasAmount && hasDesc)) {
      headerIdx = i;
      break;
    }
  }

  const headers = data2D[headerIdx].map(h => String(h || '').trim());
  const rows    = data2D.slice(headerIdx + 1);

  function findColIdx(keys) {
    for (const k of keys) {
      const idx = headers.findIndex(h => h.toLowerCase().includes(k.toLowerCase()));
      if (idx !== -1) return idx;
    }
    return -1;
  }

  let dateCol    = findColIdx(DATE_KEYS);
  let billingCol = findColIdx(BILLING_KEYS);   // monthly instalment amount
  let amountCol  = findColIdx(AMOUNT_KEYS);    // full / original amount
  let descCol    = findColIdx(DESC_KEYS);
  let typeCol    = findColIdx(TYPE_KEYS);
  let notesCol   = findColIdx(NOTES_KEYS);

  if (dateCol   === -1) dateCol   = 0;
  if (amountCol === -1) amountCol = 1;
  if (descCol   === -1) descCol   = 2;

  return rows.map(row => ({
    rawDate:      cellToString(row[dateCol]),
    rawAmount:    String(row[amountCol]  || '').trim(),  // full original amount
    rawBilling:   billingCol !== -1 ? String(row[billingCol] || '').trim() : '', // monthly charge
    rawDesc:      String(row[descCol]    || '').trim(),
    rawType:      typeCol  !== -1 ? String(row[typeCol]  || '').trim() : '',
    rawNotes:     notesCol !== -1 ? String(row[notesCol] || '').trim() : '',
  })).filter(r => r.rawDesc || r.rawAmount);
}

// ── Data sanitization + installment extraction ────────────────────────────────
function sanitizeRow(raw) {
  // Clean description
  let clean = raw.rawDesc
    .replace(/^(עסקת|חיוב|הוראת קבע|העברה ל|ל-|ל )/i, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/[#*|\\]/g, '')
    .replace(/\d{10,}/g, '')           // remove long card numbers
    .replace(/\b\d{2}\/\d{2}\b/g, '') // remove date fragments dd/mm
    .trim();

  // ── Installment detection ────────────────────────────────────────────────────
  // Detect via transaction type field OR via notes text
  const typeStr  = (raw.rawType  || '').trim();
  const notesStr = (raw.rawNotes || '').trim();
  let isInstallment = typeStr.includes('תשלומים');
  let currentInstallment = 0;
  let totalInstallments  = 0;

  // Pattern: "תשלום X מתוך Y" or "X מתוך Y" or "X/Y"
  const patterns = [
    /תשלום\s*(\d+)\s*מתוך\s*(\d+)/i,
    /(\d+)\s*מתוך\s*(\d+)/i,
    /תשלום\s*(\d+)\s*\/\s*(\d+)/i,
    /(\d+)\s*\/\s*(\d+)/,
  ];
  const searchIn = notesStr || typeStr;
  for (const re of patterns) {
    const m = searchIn.match(re);
    if (m) {
      currentInstallment = parseInt(m[1], 10);
      totalInstallments  = parseInt(m[2], 10);
      isInstallment = true;
      break;
    }
  }

  // ── Amount selection: billing amount takes priority for installments ──────────
  // rawBilling = actual monthly charge; rawAmount = full original price
  const parseBilling = v => Math.abs(parseFloat(String(v || '').replace(/[₪,\s]/g, '').replace(/[^0-9.\-]/g, '')) || 0);
  const billingAmt   = parseBilling(raw.rawBilling);
  const fullAmt      = parseBilling(raw.rawAmount);
  // For installments: always use billing amount (monthly charge)
  // For regular: use billing if present and non-zero, otherwise full amount
  const numAmount = isInstallment
    ? (billingAmt > 0 ? billingAmt : fullAmt)
    : (billingAmt > 0 ? billingAmt : fullAmt);

  // ── Date parsing ──────────────────────────────────────────────────────────────
  let parsedDate = todayISO();
  const d = raw.rawDate;
  if (d) {
    const m1 = d.match(/^(\d{1,2})[\/\.\-](\d{1,2})[\/\.\-](\d{2,4})$/);
    if (m1) {
      const year = m1[3].length === 2 ? '20' + m1[3] : m1[3];
      parsedDate = `${year}-${m1[2].padStart(2,'0')}-${m1[1].padStart(2,'0')}`;
    }
    const m2 = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m2) parsedDate = `${m2[1]}-${m2[2]}-${m2[3]}`;
    if (!isNaN(d) && Number(d) > 40000) {
      const js = new Date(Math.round((Number(d) - 25569) * 86400 * 1000));
      parsedDate = js.toISOString().slice(0, 10);
    }
  }

  return {
    rawDesc: raw.rawDesc,
    cleanDesc: clean,
    amount: numAmount,
    date: parsedDate,
    isInstallment,
    currentInstallment,
    totalInstallments,
    rawNotes: notesStr,
  };
}

// ── The Categorization Agent ─────────────────────────────────────────────────
async function runCategorizationAgent(rawRows) {
  document.getElementById('dropzone').classList.add('hidden');
  setAgentStatus('🧹 מנקה ומעבד את הנתונים...');

  // Step 1: Sanitize all rows
  const sanitized = rawRows.map(sanitizeRow).filter(r => r.amount > 0 && r.cleanDesc);

  if (sanitized.length === 0) {
    resetImportUI();
    return showToast('לא נמצאו שורות עם נתונים תקינים', 'error');
  }

  setAgentStatus(`⚡ הסוכן מסווג ${sanitized.length} עסקאות...`);

  // Step 2: Apply memory for known merchants
  const mem = loadAgentMemory();
  const toClassify = [];

  sanitized.forEach((row, i) => {
    const key = row.cleanDesc.toLowerCase();
    if (mem[key]) {
      row.categoryId = mem[key];
      row.fromMemory = true;
    } else {
      toClassify.push({ index: i, desc: row.cleanDesc, notes: row.rawNotes });
    }
  });

  // Step 3: Batch classify unknown rows via Gemini
  if (toClassify.length > 0 && state.categories.length === 0) {
    // Nothing to classify into – skip the AI call entirely
    showToast('כדי לסווג אוטומטית, צור קודם קטגוריות (בלשונית "הוצאות קבועות")', 'error');
  } else if (toClassify.length > 0) {
    setAgentStatus(`🤖 שולח ${toClassify.length} עסקאות לסיווג AI...`);
    const catDefs = state.categories.map(c => `${c.id}: ${c.name}`).join('\n');

    const batchPrompt = `
קטגוריות זמינות (פורמט id: שם):
${catDefs}

עסקאות לסיווג (פורמט: מספר | שם עסק | הערות):
${toClassify.map(t => `${t.index} | ${t.desc} | ${t.notes || ''}`).join('\n')}

החזר JSON בלבד, ללא טקסט נוסף, בפורמט:
{"0":"category_id","1":"category_id",...}

השתמש אך ורק ב-ID מתוך רשימת הקטגוריות שלמעלה. אם אין קטגוריה מתאימה או שאינך בטוח, החזר מחרוזת ריקה "".
    `.trim();

    const systemPrompt = `אתה מנהל חשבונות מומחה. תפקידך לסווג הוצאות מקבצי בנק/אשראי ישראליים לקטגוריות שהמשתמש הגדיר.
כאשר אתה מנתח שורות, שים לב במיוחד לעמודת ההערות ולסוג העסקה.
אם מדובר בעסקת תשלומים (מופיע 'תשלום X מתוך Y' בהערות), סווג לפי שם העסק ולא לפי סוג העסקה.
דוגמאות כלליות לכיוון (התאם לשמות הקטגוריות הקיימות בפועל):
סופרמרקטים, מכולות, שווקים, קצביות – מזון / קניות לבית.
תחנות דלק, חניונים, תחבורה ציבורית, מוניות – תחבורה.
מסעדות, בתי קפה, משלוחי אוכל – אוכל בחוץ / בילויים.
חברות חשמל, מים, ארנונה, ועד בית – דיור וחשבונות.
בתי מרקחת, קופות חולים – בריאות.
שירותי סטרימינג ומנויים דיגיטליים – מנויים.
בחר אך ורק מתוך מזהי הקטגוריות (ID) שסופקו. אל תמציא מזהים חדשים.
אם אינך בטוח, החזר מחרוזת ריקה עבור אותה עסקה.
החזר JSON בלבד.`;

    try {
      const result = await callGemini(systemPrompt, batchPrompt);
      // Extract JSON from response
      const jsonMatch = result.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const mapping = JSON.parse(jsonMatch[0]);
        toClassify.forEach(t => {
          const catId = mapping[String(t.index)];
          // Validate category ID exists
          const valid = state.categories.find(c => c.id === catId);
          sanitized[t.index].categoryId = valid ? catId : '';
        });
      }
    } catch (err) {
      console.warn('Agent batch classify failed:', err);
      // Leave categoryId as empty (general)
    }
  }

  // Step 4: Show preview grid
  setAgentStatus('');
  document.getElementById('agent-status').classList.add('hidden');
  renderPreviewGrid(sanitized);
}

function setAgentStatus(text) {
  const el = document.getElementById('agent-status');
  if (!text) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  document.getElementById('agent-status-text').textContent = text;
}

// ── Preview grid ──────────────────────────────────────────────────────────────
let previewRows = [];

function renderPreviewGrid(rows) {
  previewRows = rows.map((r, i) => ({ ...r, _idx: i, excluded: false }));

  const totalInstallments = previewRows.filter(r => r.isInstallment).length;
  const count = previewRows.length;
  document.getElementById('preview-count').textContent = count;
  document.getElementById('preview-confirm-count').textContent = count;

  const tbody = document.getElementById('preview-grid-body');
  tbody.innerHTML = previewRows.map((row, i) => {
    const catOpts = catOptionsHTML(row.categoryId || '');

    // Installment badge
    let installBadge = '';
    if (row.isInstallment && row.totalInstallments > 0) {
      installBadge = `<span class="installment-badge">תשלום ${row.currentInstallment}/${row.totalInstallments}</span>`;
    } else if (row.isInstallment) {
      installBadge = `<span class="installment-badge installment-badge--unknown">תשלומים</span>`;
    }

    // Installment note in amount cell
    const amountExtra = row.isInstallment
      ? `<div class="installment-amount-note">חיוב חודשי בלבד</div>`
      : '';

    return `
      <tr data-preview-idx="${i}" class="${row.isInstallment ? 'row-installment' : ''}">
        <td>${row.date}</td>
        <td class="preview-raw">${escHtml(row.rawDesc.slice(0, 40))}</td>
        <td class="preview-clean">${escHtml(row.cleanDesc)}${installBadge}</td>
        <td>₪${row.amount.toLocaleString()}${amountExtra}</td>
        <td><select class="preview-cat-select" data-idx="${i}">${catOpts}</select></td>
        <td><button class="preview-exclude-btn" data-idx="${i}" title="הסר שורה">🗑</button></td>
      </tr>`;
  }).join('');

  // Category correction listeners
  tbody.querySelectorAll('.preview-cat-select').forEach(sel => {
    sel.addEventListener('change', function() {
      const idx = parseInt(this.dataset.idx);
      previewRows[idx].categoryId = this.value;
      this.classList.add('was-corrected');
      if (previewRows[idx].cleanDesc) {
        const mem = loadAgentMemory();
        mem[previewRows[idx].cleanDesc.toLowerCase()] = this.value;
        saveAgentMemory(mem);
      }
    });
  });

  // Exclude/include row
  tbody.querySelectorAll('.preview-exclude-btn').forEach(btn => {
    btn.addEventListener('click', function() {
      const idx = parseInt(this.dataset.idx);
      previewRows[idx].excluded = !previewRows[idx].excluded;
      const tr = tbody.querySelector(`tr[data-preview-idx="${idx}"]`);
      tr.classList.toggle('row-excluded', previewRows[idx].excluded);
      btn.textContent = previewRows[idx].excluded ? '↩' : '🗑';
      const included = previewRows.filter(r => !r.excluded).length;
      document.getElementById('preview-confirm-count').textContent = included;
    });
  });

  // Show installment summary banner if any
  const instCount = previewRows.filter(r => r.isInstallment && !r.excluded).length;
  const previewTitle = document.querySelector('.preview-title');
  if (previewTitle) {
    const badge = instCount > 0
      ? ` <span class="installment-badge" style="font-size:0.75rem">${instCount} עסקאות בתשלומים</span>`
      : '';
    previewTitle.innerHTML = `תצוגה מקדימה — <span id="preview-count">${count}</span> שורות${badge}`;
  }

  document.getElementById('preview-section').classList.remove('hidden');
}

function confirmImport() {
  const toSave = previewRows.filter(r => !r.excluded && r.amount > 0 && r.cleanDesc);
  if (toSave.length === 0) return showToast('אין שורות לשמירה', 'error');

  let fixedCreated = 0;

  toSave.forEach(row => {
    // Build note string
    let noteStr = row.rawDesc !== row.cleanDesc ? `(מקורי: ${row.rawDesc.slice(0, 60)})` : '';
    if (row.isInstallment && row.totalInstallments > 0) {
      noteStr = `תשלום ${row.currentInstallment}/${row.totalInstallments}` + (noteStr ? ' · ' + noteStr : '');
    }

    // Save current month expense (always use billing amount for installments)
    state.expenses.push({
      id: uid(),
      amount: row.amount,
      date: row.date,
      merchant: row.cleanDesc,
      note: noteStr,
      category: row.categoryId || ''
    });

    // ── Create future fixed expenses for remaining installments ──────────────
    if (row.isInstallment && row.totalInstallments > 0 && row.currentInstallment > 0) {
      const remaining = row.totalInstallments - row.currentInstallment;
      if (remaining > 0) {
        // Schedule from the 1st of the base month, so e.g. Jan 31 + 1 month = Feb (not Mar 3)
        const [baseY, baseM] = row.date.split('-').map(Number);
        for (let m = 1; m <= remaining; m++) {
          const futureDate = new Date(baseY, baseM - 1 + m, 1);
          const futureYM = `${futureDate.getFullYear()}-${String(futureDate.getMonth()+1).padStart(2,'0')}`;

          // Only add if not already in fixed (avoid duplicate instalment entries)
          const alreadyExists = state.fixed.some(
            f => f.merchant === row.cleanDesc && f.installmentRef === row.date
              && f.installmentMonth === (row.currentInstallment + m)
          );
          if (!alreadyExists) {
            state.fixed.push({
              id: uid(),
              amount: row.amount,
              merchant: row.cleanDesc,
              category: row.categoryId || '',
              note: `תשלום ${row.currentInstallment + m}/${row.totalInstallments} · (אוטומטי)`,
              // Installment tracking metadata
              isAutoInstallment: true,
              installmentRef: row.date,
              installmentMonth: row.currentInstallment + m,
              installmentTotal: row.totalInstallments,
              // Schedule: active only for this specific future month (YYY-MM)
              activeMonth: futureYM,
            });
            fixedCreated++;
          }
        }
      }
    }
  });

  save();
  renderExpenseList();
  resetImportUI();

  const msg = fixedCreated > 0
    ? `✅ ${toSave.length} הוצאות הוזנו! ${fixedCreated} תשלומים עתידיים נוספו להוצאות קבועות.`
    : `✅ ${toSave.length} הוצאות הוזנו למערכת!`;
  showToast(msg);
}


function renderExpenseList() {
  const ym    = document.getElementById('expense-filter-month').value;
  const items = ym
    ? state.expenses.filter(e => sameMonth(e.date, ym))
    : state.expenses;
  const sorted = [...items].sort((a,b) => b.date.localeCompare(a.date));
  const total  = sorted.reduce((s,e) => s + Number(e.amount), 0);

  const list = document.getElementById('expense-list');
  if (sorted.length === 0) {
    list.innerHTML = '<div class="empty-state">אין הוצאות בתקופה זו</div>';
    document.getElementById('expense-list-total').innerHTML = '';
    return;
  }

  list.innerHTML = sorted.map(item => {
    const cat  = getCategoryById(item.category);
    const meta = [formatDate(item.date), cat?.name, item.note].filter(Boolean).join(' · ');
    return txItemHTML({
      icon: cat?.icon || '🛒', name: item.merchant, meta,
      amount: item.amount, amountClass: 'expense', sign: '-',
      id: item.id, type: 'expense', showActions: true
    });
  }).join('');

  document.getElementById('expense-list-total').innerHTML = `סה"כ: <strong>${fmt(total)}</strong>`;
  attachListActions(list);
}

// ─────────────────────────────────────────────────────────────────────────────
//  FIXED EXPENSES
// ─────────────────────────────────────────────────────────────────────────────
let editingFixedId = null;

function initFixedForm() {
  document.getElementById('fixed-form').addEventListener('submit', e => {
    e.preventDefault();
    const amount   = parseFloat(document.getElementById('fixed-amount').value);
    const category = document.getElementById('fixed-category').value;

    if (!amount || amount <= 0) return showToast('אנא הכנס סכום תקין', 'error');
    if (!category) return showToast('אנא בחר קטגוריה', 'error');

    const cat = getCategoryById(category);
    const name = cat ? cat.name : '';

    if (editingFixedId) {
      const idx = state.fixed.findIndex(f => f.id === editingFixedId);
      if (idx !== -1) {
        const old = state.fixed[idx];
        // Auto-installments keep their merchant as the display name
        state.fixed[idx] = old.isAutoInstallment
          ? { ...old, amount, category }
          : { ...old, name, amount, category };
      }
      editingFixedId = null;
      document.getElementById('fixed-form-title').textContent = 'הוסף הוצאה קבועה';
      document.getElementById('fixed-submit-btn').textContent = '+ הוסף הוצאה קבועה';
      document.getElementById('fixed-cancel-btn').classList.add('hidden');
      showToast('✅ הוצאה קבועה עודכנה!');
    } else {
      state.fixed.push({ id: uid(), name, amount, category });
      showToast('✅ הוצאה קבועה נוספה!');
    }

    save();
    document.getElementById('fixed-form').reset();
    renderFixedList();
    renderDashboard();
  });

  document.getElementById('fixed-cancel-btn').addEventListener('click', () => {
    editingFixedId = null;
    document.getElementById('fixed-form').reset();
    document.getElementById('fixed-form-title').textContent = 'הוסף הוצאה קבועה';
    document.getElementById('fixed-submit-btn').textContent = '+ הוסף הוצאה קבועה';
    document.getElementById('fixed-cancel-btn').classList.add('hidden');
  });
}

function renderFixedList() {
  const list  = document.getElementById('fixed-list');
  const curYM = currentYearMonth();
  const total = fixedForMonth(curYM).reduce((s, f) => s + Number(f.amount), 0);

  if (state.fixed.length === 0) {
    list.innerHTML = '<div class="empty-state">עדיין לא הוספת הוצאות קבועות</div>';
    document.getElementById('fixed-list-total').innerHTML = '';
    return;
  }

  const recurring    = state.fixed.filter(f => !f.activeMonth);
  // Past installments stay in state (history), but only current/future ones are listed
  const installments = state.fixed
    .filter(f => f.activeMonth && f.activeMonth >= curYM)
    .sort((a, b) => a.activeMonth.localeCompare(b.activeMonth) ||
                    fixedDisplayName(a).localeCompare(fixedDisplayName(b), 'he'));

  const itemHTML = (item, meta) => {
    const cat  = getCategoryById(item.category);
    const icon = cat ? (cat.icon || '📌') : (item.isAutoInstallment ? '💳' : '📌');
    return txItemHTML({
      icon, name: fixedDisplayName(item), meta,
      amount: item.amount, amountClass: 'fixed', sign: '',
      id: item.id, type: 'fixed', showActions: true
    });
  };

  let html = '';
  if (recurring.length) {
    html += `<div class="fixed-group-title">🔁 הוצאות חודשיות קבועות</div>`;
    html += recurring.map(item => {
      const cat = getCategoryById(item.category);
      return itemHTML(item, cat ? cat.name : 'קבוע');
    }).join('');
  }
  if (installments.length) {
    html += `<div class="fixed-group-title">💳 תשלומים עתידיים</div>`;
    html += installments.map(item => {
      const cat  = getCategoryById(item.category);
      const meta = [formatMonthLabel(item.activeMonth), item.note, cat?.name].filter(Boolean).join(' · ');
      return itemHTML(item, meta);
    }).join('');
  }
  // Only past installments left → nothing to list for now
  list.innerHTML = html || '<div class="empty-state">אין הוצאות קבועות או תשלומים עתידיים</div>';

  document.getElementById('fixed-list-total').innerHTML =
    `סה"כ לחודש הנוכחי (${formatMonthLabel(curYM)}): <strong>${fmt(total)}</strong>`;
  attachListActions(list);
}

// ─────────────────────────────────────────────────────────────────────────────
//  CATEGORIES
// ─────────────────────────────────────────────────────────────────────────────
function initCategoryForm() {
  document.getElementById('category-form').addEventListener('submit', e => {
    e.preventDefault();
    const name  = document.getElementById('cat-name').value.trim();
    const color = document.getElementById('cat-color').value;
    const icon  = document.getElementById('cat-icon').value.trim() || '🏷️';

    if (!name) return showToast('אנא הכנס שם קטגוריה', 'error');
    if (state.categories.find(c => c.name.toLowerCase() === name.toLowerCase()))
      return showToast('קטגוריה זו כבר קיימת', 'error');

    state.categories.push({ id: uid(), name, color, icon });
    save();
    document.getElementById('category-form').reset();
    document.getElementById('cat-color').value = '#6366f1';
    renderCategories();
    populateCategorySelects();
    showToast('✅ קטגוריה נוספה!');
  });
}

function renderCategories() {
  const grid = document.getElementById('categories-list');
  if (state.categories.length === 0) {
    grid.innerHTML = '<div class="empty-state">עדיין לא הוספת קטגוריות</div>';
    return;
  }

  grid.innerHTML = state.categories.map(c => `
    <div class="category-chip" data-id="${escHtml(c.id)}">
      <span class="cat-dot" style="background:${escHtml(c.color)}"></span>
      <span class="cat-label">${escHtml(c.icon || '')} ${escHtml(c.name)}</span>
      <button class="btn-icon delete" data-id="${escHtml(c.id)}" data-type="category" title="מחק">🗑️</button>
    </div>
  `).join('');

  grid.querySelectorAll('.btn-icon.delete').forEach(btn => {
    btn.addEventListener('click', () => {
      showConfirm(`למחוק את הקטגוריה "${state.categories.find(c=>c.id===btn.dataset.id)?.name}"?`, () => {
        state.categories = state.categories.filter(c => c.id !== btn.dataset.id);
        save();
        renderCategories();
        populateCategorySelects();
        showToast('🗑️ קטגוריה נמחקה');
      });
    });
  });
}

// ─────────────────────────────────────────────────────────────────────────────
//  SETTINGS
// ─────────────────────────────────────────────────────────────────────────────
function fillSettingsForm() {
  const s = state.settings;
  document.getElementById('savings-goal').value = s.savingsGoal || 0;
  document.getElementById('goal-name').value    = s.goalName || '';
  document.getElementById('goal-amount').value  = s.goalAmount || '';
  document.getElementById('goal-date').value    = s.goalDate || '';
}

function hasSavingsGoal() {
  const s = state.settings;
  return Number(s.goalAmount) > 0 && /^\d{4}-\d{2}$/.test(s.goalDate || '');
}

// Weeks from today until the start of the goal month (never negative)
function weeksUntilGoal(goalDate) {
  const [gy, gm] = goalDate.split('-').map(Number);
  const target = new Date(gy, gm - 1, 1);
  return Math.max(0, Math.ceil((target - new Date()) / (7 * 24 * 3600 * 1000)));
}

function updateGoalSubtitle() {
  const el = document.getElementById('ins-goals-subtitle');
  if (!el) return;
  const s = state.settings;
  el.textContent = hasSavingsGoal()
    ? `קצב החיסכון לעומת היעד: ${s.goalName || 'יעד החיסכון'} — ₪${Number(s.goalAmount).toLocaleString()} עד ${formatMonthLabel(s.goalDate)}`
    : 'הגדר יעד חיסכון במסך ההגדרות כדי לקבל ניתוח';
}

function initSettings() {
  fillSettingsForm();

  document.getElementById('save-settings-btn').addEventListener('click', () => {
    state.settings.savingsGoal = parseFloat(document.getElementById('savings-goal').value) || 0;
    state.settings.goalName    = document.getElementById('goal-name').value.trim();
    state.settings.goalAmount  = parseFloat(document.getElementById('goal-amount').value) || 0;
    state.settings.goalDate    = document.getElementById('goal-date').value || '';
    save();
    renderDashboard();
    updateGoalSubtitle();
    showToast('✅ הגדרות נשמרו!');
  });

  document.getElementById('clear-data-btn').addEventListener('click', () => {
    showConfirm('האם אתה בטוח שברצונך למחוק את כל הנתונים? פעולה זו בלתי הפיכה!', () => {
      localStorage.removeItem('budgetApp_v2');
      localStorage.removeItem('agent_cat_memory'); // learned categorizations (the Gemini key is kept)
      location.reload();
    });
  });
}

// ─────────────────────────────────────────────────────────────────────────────
//  LIST ACTIONS (edit / delete delegation)
// ─────────────────────────────────────────────────────────────────────────────
function attachListActions(container) {
  container.querySelectorAll('.btn-icon.delete').forEach(btn => {
    btn.addEventListener('click', () => deleteItem(btn.dataset.id, btn.dataset.type));
  });
  container.querySelectorAll('.btn-icon.edit').forEach(btn => {
    btn.addEventListener('click', () => editItem(btn.dataset.id, btn.dataset.type));
  });
}

function deleteItem(id, type) {
  const labels = { income: 'הכנסה', expense: 'הוצאה', fixed: 'הוצאה קבועה' };
  showConfirm(`למחוק את ה${labels[type]}?`, () => {
    if (type === 'income')  state.incomes  = state.incomes.filter(x => x.id !== id);
    if (type === 'expense') state.expenses = state.expenses.filter(x => x.id !== id);
    if (type === 'fixed')   state.fixed    = state.fixed.filter(x => x.id !== id);
    // If the deleted record was open in an edit form, leave edit mode
    if (type === 'income'  && id === editingIncomeId)  resetIncomeForm();
    if (type === 'expense' && id === editingExpenseId) resetExpenseForm();
    if (type === 'fixed'   && id === editingFixedId)   document.getElementById('fixed-cancel-btn').click();
    save();
    if (type === 'income')  renderIncomeList();
    if (type === 'expense') renderExpenseList();
    if (type === 'fixed')   renderFixedList();
    renderDashboard();
    showToast('🗑️ נמחק בהצלחה');
  });
}

function editItem(id, type) {
  if (type === 'fixed') {
    const item = state.fixed.find(f => f.id === id);
    if (!item) return;
    editingFixedId = id;
    document.getElementById('fixed-amount').value = item.amount;
    document.getElementById('fixed-category').value = item.category || '';
    document.getElementById('fixed-form-title').textContent = 'ערוך הוצאה קבועה';
    document.getElementById('fixed-submit-btn').textContent = '💾 שמור שינויים';
    document.getElementById('fixed-cancel-btn').classList.remove('hidden');
    document.getElementById('fixed-amount').focus();
    switchTab('fixed');
  }
  if (type === 'income') {
    const item = state.incomes.find(i => i.id === id);
    if (!item) return;
    // Nothing is removed here – the record is updated in place on submit
    editingIncomeId = id;
    document.getElementById('income-amount').value = item.amount;
    document.getElementById('income-date').value   = item.date;
    document.getElementById('income-desc').value   = item.desc || '';
    document.getElementById('income-form-title').textContent = 'ערוך הכנסה';
    document.getElementById('income-submit-btn').textContent = '💾 שמור שינויים';
    document.getElementById('income-cancel-btn').classList.remove('hidden');
    switchTab('income');
    document.getElementById('income-amount').focus();
    showToast('✏️ ערוך את הנתונים ולחץ שמור');
  }
  if (type === 'expense') {
    const item = state.expenses.find(e => e.id === id);
    if (!item) return;
    editingExpenseId = id;
    document.getElementById('expense-amount').value   = item.amount;
    document.getElementById('expense-date').value     = item.date;
    document.getElementById('expense-merchant').value = item.merchant || '';
    document.getElementById('expense-note').value     = item.note || '';
    const catSel = document.getElementById('expense-category');
    catSel.value = item.category || '';
    if (catSel.value !== (item.category || '')) catSel.value = ''; // category no longer exists
    document.getElementById('expense-form-title').textContent = 'ערוך הוצאה';
    document.getElementById('expense-submit-btn').textContent = '💾 שמור שינויים';
    document.getElementById('expense-cancel-btn').classList.remove('hidden');
    switchTab('expenses');
    // Make sure the single-entry panel is the visible one
    document.querySelector('.exp-mode-tab[data-mode="single"]').click();
    document.getElementById('expense-amount').focus();
    showToast('✏️ ערוך את הנתונים ולחץ שמור');
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  EXPORT / IMPORT
// ─────────────────────────────────────────────────────────────────────────────
function initDataIO() {
  document.getElementById('btn-export').addEventListener('click', () => {
    const json = JSON.stringify(state, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    const date = todayISO();
    a.href     = url;
    a.download = `flux-backup-${date}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('📦 נתונים יוצאו בהצלחה!');
  });

  document.getElementById('import-file').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      let parsed;
      try {
        parsed = JSON.parse(ev.target.result);
      } catch {
        return showToast('שגיאה: הקובץ אינו JSON תקין', 'error');
      }
      if (!isValidBackup(parsed)) {
        return showToast('שגיאה: הקובץ אינו גיבוי תקין (חסרים incomes / expenses / fixed / categories)', 'error');
      }
      showConfirm('ייבוא ידרוס את כל הנתונים הקיימים. להמשיך?', () => {
        replaceState(normalizeState(parsed));
        showToast('📥 נתונים יובאו בהצלחה!');
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  });
}

// Swap in a whole new state (JSON import / demo data) and refresh every view
function replaceState(newState) {
  state = newState;
  save();
  resetIncomeForm();
  resetExpenseForm();
  document.getElementById('fixed-cancel-btn').click();
  initAll();
}

function hasAnyData() {
  return state.incomes.length + state.expenses.length + state.fixed.length + state.categories.length > 0;
}

// ─────────────────────────────────────────────────────────────────────────────
//  DEMO DATA
//  sample-data/demo-data.js defines window.FLUX_DEMO_DATA (same content as
//  demo-backup.json; a <script> works from file://, where fetch() of local JSON is blocked).
//  All dates are shifted so the latest demo month becomes the current month.
// ─────────────────────────────────────────────────────────────────────────────
function ymToIndex(ym) {
  const [y, m] = ym.split('-').map(Number);
  return y * 12 + (m - 1);
}

function shiftYM(ym, offset) {
  const i = ymToIndex(ym) + offset;
  return `${Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`;
}

// Shift a YYYY-MM-DD date by whole months, clamping the day (e.g. 31 → 30 in a 30-day month)
function shiftISODate(dateStr, offset) {
  const ym = shiftYM(dateStr.slice(0, 7), offset);
  const [y, m] = ym.split('-').map(Number);
  const day = Math.min(Number(dateStr.slice(8, 10)), new Date(y, m, 0).getDate());
  return `${ym}-${String(day).padStart(2, '0')}`;
}

function shiftDateValue(v, offset) {
  if (typeof v !== 'string') return v;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return shiftISODate(v, offset);
  if (/^\d{4}-\d{2}$/.test(v))       return shiftYM(v, offset);
  return v;
}

function buildShiftedDemo(demo, refYM = currentYearMonth(), today = todayISO()) {
  const data = JSON.parse(JSON.stringify(demo)); // never mutate the source
  // Latest month that has actual transactions (future installments / goal date don't count)
  const months = [...data.incomes, ...data.expenses]
    .map(x => String(x.date || '').slice(0, 7))
    .filter(ym => /^\d{4}-\d{2}$/.test(ym));
  if (months.length === 0) return normalizeState(data);
  const latest = months.reduce((a, b) => (b > a ? b : a));
  const offset = ymToIndex(refYM) - ymToIndex(latest);

  data.incomes.forEach(i => { i.date = shiftDateValue(i.date, offset); });
  data.expenses.forEach(e => { e.date = shiftDateValue(e.date, offset); });
  data.fixed.forEach(f => {
    if (f.activeMonth)    f.activeMonth    = shiftDateValue(f.activeMonth, offset);
    if (f.installmentRef) f.installmentRef = shiftDateValue(f.installmentRef, offset);
  });
  if (data.settings?.goalDate) data.settings.goalDate = shiftDateValue(data.settings.goalDate, offset);

  // Expenses that would land later than today in the current month didn't "happen" yet
  data.expenses = data.expenses.filter(e => !e.date || e.date <= today);
  return normalizeState(data);
}

function loadDemoData() {
  const demo = window.FLUX_DEMO_DATA;
  if (!isValidBackup(demo)) {
    return showToast('נתוני הדמו לא נמצאו (sample-data/demo-data.js)', 'error');
  }
  const apply = () => {
    replaceState(buildShiftedDemo(demo));
    switchTab('dashboard');
    showToast('🧪 נתוני הדמו נטענו! אפשר להתחיל לשחק');
  };
  if (hasAnyData()) {
    showConfirm('טעינת נתוני הדמו תדרוס את כל הנתונים הקיימים. להמשיך?', apply);
  } else {
    apply();
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  INIT ALL
// ─────────────────────────────────────────────────────────────────────────────
function initAll() {
  // Set default month selectors
  const ym = currentYearMonth();
  document.getElementById('dashboard-month').value      = ym;
  document.getElementById('income-filter-month').value  = ym;
  document.getElementById('expense-filter-month').value = ym;

  populateCategorySelects();
  renderDashboard();
  renderIncomeList();
  renderExpenseList();
  renderFixedList();
  renderCategories();

  fillSettingsForm();
  updateGoalSubtitle();

  // Restore API key display
  const savedKey = localStorage.getItem('gemini_api_key') || '';
  if (savedKey) {
    document.getElementById('gemini-api-key').value = savedKey;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  AI ADVISOR
// ─────────────────────────────────────────────────────────────────────────────
const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

function initAIAdvisor() {
  // Toggle key visibility
  document.getElementById('toggle-key-vis').addEventListener('click', () => {
    const inp = document.getElementById('gemini-api-key');
    inp.type = inp.type === 'password' ? 'text' : 'password';
  });

  // Save API key
  document.getElementById('save-api-key-btn').addEventListener('click', () => {
    const key = document.getElementById('gemini-api-key').value.trim();
    if (!key) return showToast('אנא הכנס מפתח API', 'error');
    localStorage.setItem('gemini_api_key', key);
    showToast('✅ מפתח נשמר בהצלחה!');
  });

  // Test API key
  document.getElementById('test-api-key-btn').addEventListener('click', async () => {
    const key = document.getElementById('gemini-api-key').value.trim() || localStorage.getItem('gemini_api_key');
    const resultEl = document.getElementById('key-test-result');
    if (!key) {
      resultEl.innerHTML = `<div class="ai-no-key">⚠️ אנא הכנס מפתח תחילה</div>`;
      return;
    }
    resultEl.innerHTML = `<div class="ai-loading"><div class="ai-dots"><span></span><span></span><span></span></div><span>בודק מפתח...</span></div>`;
    try {
      const res = await fetch(
        GEMINI_ENDPOINT,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({ contents: [{ parts: [{ text: 'say: ok' }] }] })
        }
      );
      if (res.ok) {
        resultEl.innerHTML = `<div class="ai-no-key" style="background:rgba(16,185,129,0.1);border-color:rgba(16,185,129,0.3);color:var(--clr-income)">✅ המפתח תקין ועובד! אפשר לנתח.</div>`;
        localStorage.setItem('gemini_api_key', key);
      } else {
        const err = await res.json().catch(() => ({}));
        resultEl.innerHTML = `<div class="ai-no-key">❌ מפתח לא תקין: ${escHtml(err?.error?.message || res.status)}</div>`;
      }
    } catch(e) {
      resultEl.innerHTML = `<div class="ai-no-key">❌ שגיאת רשת: ${escHtml(e.message)}</div>`;
    }
  });
}

// ─────────────────────────────────────────────────────────────────────────────
//  SMART INSIGHTS
// ─────────────────────────────────────────────────────────────────────────────
function initInsights() {

  // ── Inner tab switching ──────────────────────────────────────────────────────
  document.querySelectorAll('.ins-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.ins-tab').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.ins-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`ins-panel-${btn.dataset.ins}`).classList.add('active');
    });
  });

  // ── Per-tab analyze buttons ──────────────────────────────────────────────────
  ['burn','split','goals','invest','creep'].forEach(id => {
    document.getElementById(`btn-analyze-${id}`).addEventListener('click', () => runInsight(id));
  });

  // ── Run All button ───────────────────────────────────────────────────────────
  document.getElementById('btn-run-all-insights').addEventListener('click', async () => {
    for (const id of ['burn','split','goals','invest','creep']) {
      // Switch to the tab visually
      document.querySelectorAll('.ins-tab').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.ins-panel').forEach(p => p.classList.remove('active'));
      document.querySelector(`.ins-tab[data-ins="${id}"]`).classList.add('active');
      document.getElementById(`ins-panel-${id}`).classList.add('active');
      await runInsight(id);
      // Small pause between calls to avoid rate limits
      await new Promise(r => setTimeout(r, 1200));
    }
  });
}

// ── Shared helper: call Gemini with system + user message ────────────────────
// The request goes straight from the browser to Google; the key is sent in a header
// (not the URL) and is only ever read from the user's own localStorage.
async function callGemini(systemPrompt, userMessage) {
  const apiKey = localStorage.getItem('gemini_api_key');
  if (!apiKey) throw new Error('לא הוגדר מפתח API. עבור להגדרות.');

  let retries = 3, delay = 1500, lastErr = null;

  while (retries > 0) {
    try {
      const res = await fetch(
        GEMINI_ENDPOINT,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: userMessage }] }],
            generationConfig: { temperature: 0.6, maxOutputTokens: 700 }
          })
        }
      );
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error?.message || `שגיאת שרת (${res.status})`);
      }
      const data = await res.json();
      return data?.candidates?.[0]?.content?.parts?.[0]?.text || 'לא התקבלה תשובה.';
    } catch (err) {
      lastErr = err;
      retries--;
      if (retries > 0) await new Promise(r => setTimeout(r, delay));
      delay *= 2;
    }
  }
  throw lastErr;
}

// ── Format raw AI text to HTML ────────────────────────────────────────────────
function fmtAI(raw) {
  return escHtml(raw)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');
}

// ── Build shared monthly data snapshot ───────────────────────────────────────
function buildMonthData() {
  const ym = selectedDashboardMonth();
  const [y, mo] = ym.split('-');
  const monthNames = ['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'];
  const monthName = `${monthNames[parseInt(mo,10)-1]} ${y}`;

  const monthFixed   = fixedForMonth(ym);
  const totalIncome  = state.incomes.filter(i => sameMonth(i.date, ym)).reduce((s,i) => s + Number(i.amount), 0);
  const totalFixed   = monthFixed.reduce((s,f) => s + Number(f.amount), 0);
  const savingsGoal  = Number(state.settings.savingsGoal) || 0;
  const monthExpenses = state.expenses.filter(e => sameMonth(e.date, ym));
  const totalExpense = monthExpenses.reduce((s,e) => s + Number(e.amount), 0);
  const available    = totalIncome - totalExpense - totalFixed - savingsGoal;

  const today       = new Date();
  const daysInMonth = new Date(parseInt(y), parseInt(mo), 0).getDate();
  const curYM       = currentYearMonth();
  const monthStatus = ym < curYM ? 'past' : ym > curYM ? 'future' : 'current';
  let dayOfMonth, daysLeft;
  if (monthStatus === 'past') {
    dayOfMonth = daysInMonth; daysLeft = 0;
  } else if (monthStatus === 'future') {
    dayOfMonth = 0; daysLeft = daysInMonth;
  } else {
    dayOfMonth = today.getDate(); daysLeft = daysInMonth - dayOfMonth;
  }
  // Guarded against division by zero (future month → day 0)
  const dailyPace = dayOfMonth > 0 ? totalExpense / dayOfMonth : 0;
  const forecast  = dayOfMonth > 0 ? dailyPace * daysInMonth : totalExpense;

  // Category breakdown
  const catMap = {};
  monthExpenses.forEach(e => {
    const cat = getCategoryById(e.category);
    const label = cat ? cat.name : (e.merchant || 'כללי');
    catMap[label] = (catMap[label] || 0) + Number(e.amount);
  });
  const catBreakdown = Object.entries(catMap)
    .sort((a,b) => b[1]-a[1])
    .map(([name, amt]) => `  • ${name}: ₪${amt.toLocaleString()}`)
    .join('\n') || '  אין הוצאות חד-פעמיות';

  const fixedList = monthFixed.map(f =>
    `  • ${fixedDisplayName(f)}: ₪${Number(f.amount).toLocaleString()}`
  ).join('\n') || '  אין';

  // Historical: last 3 months flexible expenses
  const history = [];
  for (let i = 1; i <= 3; i++) {
    const d = new Date(parseInt(y), parseInt(mo) - 1 - i, 1);
    const hym = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
    const hMonthName = monthNames[d.getMonth()];
    const hTotal = state.expenses.filter(e => sameMonth(e.date, hym)).reduce((s,e) => s + Number(e.amount), 0);
    history.push(`  • ${hMonthName}: ₪${hTotal.toLocaleString()}`);
  }

  return { monthName, monthStatus, totalIncome, totalFixed, savingsGoal, totalExpense, available, daysInMonth, dayOfMonth, daysLeft, dailyPace, forecast, catBreakdown, fixedList, history };
}

// ── Run individual insight ────────────────────────────────────────────────────
async function runInsight(id) {
  const btn = document.getElementById(`btn-analyze-${id}`);
  const resultEl = document.getElementById(`ins-result-${id}`);

  // Goals insight needs a configured goal – no API call without one
  if (id === 'goals' && !hasSavingsGoal()) {
    resultEl.innerHTML = `<div class="ins-placeholder">🎯 עדיין לא הגדרת יעד חיסכון. עבור ל<strong>הגדרות</strong>, הזן שם, סכום ותאריך יעד – ואז חזור לכאן לניתוח.</div>`;
    return;
  }

  btn.disabled = true;
  btn.textContent = 'מנתח...';

  resultEl.innerHTML = `<div class="ai-loading"><div class="ai-dots"><span></span><span></span><span></span></div><span>מנתח...</span></div>`;

  const d = buildMonthData();
  const s = state.settings;
  const goalWeeks = hasSavingsGoal() ? weeksUntilGoal(s.goalDate) : 0;
  const goalLabel = s.goalName || 'יעד החיסכון';
  const statusLine = {
    past:    `החודש הסתיים (כל ${d.daysInMonth} הימים חלפו)`,
    future:  `החודש טרם התחיל (${d.daysInMonth} ימים)`,
    current: `יום ${d.dayOfMonth} מתוך ${d.daysInMonth} (נותרו ${d.daysLeft} ימים)`,
  }[d.monthStatus];

  const configs = {
    burn: {
      system: `נתח את קצב ההוצאות היומי מול ימי החודש שנותרו. חשב והתרע מראש אם קצב ההוצאות הנוכחי ירוקן את התקציב הפנוי לפני סוף החודש. ענה בעברית, קצר ופרקטי עם מספרים.`,
      user: [
        `חודש: ${d.monthName}`,
        `הכנסות: ₪${d.totalIncome.toLocaleString()}`,
        `הוצאות קבועות: ₪${d.totalFixed.toLocaleString()}`,
        `יעד חיסכון: ₪${d.savingsGoal.toLocaleString()}`,
        `הוצאות חד-פעמיות עד כה: ₪${d.totalExpense.toLocaleString()}`,
        `כסף פנוי שנותר: ₪${d.available.toLocaleString()}`,
        statusLine,
        `קצב יומי נוכחי: ₪${d.dailyPace.toFixed(0)} ליום`,
        `תחזית עד סוף חודש: ₪${d.forecast.toFixed(0)}`,
        `פירוט לפי קטגוריה:`,
        d.catBreakdown
      ].join('\n')
    },
    split: {
      system: `פלח את ההוצאות לשתי קבוצות: קשיחה / מחויבת (הוצאות קבועות והתחייבויות כמו דיור, חשבונות, מנויים ותשלומים) וגמישה (הוצאות לפי בחירה כמו בילויים, אוכל בחוץ וקניות). הצג איזה אחוז מסך ההכנסה החודשית 'נעול' מראש להתחייבויות, וכמה נשאר גמיש. ענה בעברית, קצר עם מספרים.`,
      user: [
        `חודש: ${d.monthName}`,
        `הכנסות חודשיות: ₪${d.totalIncome.toLocaleString()}`,
        `הוצאות קבועות מחויבות:`,
        d.fixedList,
        `הוצאות חד-פעמיות לפי קטגוריה:`,
        d.catBreakdown
      ].join('\n')
    },
    goals: {
      system: `עקוב אחר קצב צבירת החיסכון. חשב והצג ספציפית כמה כסף יש להפריש בכל שבוע כדי להגיע ליעד "${goalLabel}" בסך ₪${Number(s.goalAmount).toLocaleString()} עד ${formatMonthLabel(s.goalDate)}, והאם זה ריאלי ביחס לכסף הפנוי. ענה בעברית, קצר עם מספרים ברורים.`,
      user: [
        `חודש נוכחי: ${d.monthName}`,
        `שם היעד: ${goalLabel}`,
        `סכום היעד: ₪${Number(s.goalAmount).toLocaleString()}`,
        `תאריך יעד: ${formatMonthLabel(s.goalDate)} – כ-${goalWeeks} שבועות מהיום`,
        goalWeeks > 0
          ? `הפרשה שבועית נדרשת אם מתחילים מאפס: ₪${Math.ceil(Number(s.goalAmount) / goalWeeks).toLocaleString()}`
          : `תאריך היעד כבר הגיע או עבר`,
        `יעד חיסכון חודשי מוגדר: ₪${d.savingsGoal.toLocaleString()}`,
        `כסף פנוי שנותר החודש: ₪${d.available.toLocaleString()}`,
        `נותרו ${d.daysLeft} ימים לסוף החודש`
      ].join('\n')
    },
    invest: {
      system: `זהה עודפי כספים שנותרו לאחר קיזוז ההוצאות והחסכונות קצרי המועד. הצע סכום חודשי פנוי שניתן להפנות לחיסכון ארוך טווח או להשקעות, כגון קרנות מחקות מדד מפוזרות. ענה בעברית, קצר עם המלצה ספציפית. סיים בשורה אחת שמציינת שזו אינה ייעוץ השקעות מקצועי.`,
      user: [
        `חודש: ${d.monthName}`,
        `כסף פנוי שנותר אחרי הכל: ₪${d.available.toLocaleString()}`,
        `יעד חיסכון נוכחי: ₪${d.savingsGoal.toLocaleString()}`,
        `הוצאות קבועות: ₪${d.totalFixed.toLocaleString()}`,
        `הוצאות חד-פעמיות: ₪${d.totalExpense.toLocaleString()}`
      ].join('\n')
    },
    creep: {
      system: `השווה את ההוצאות בקטגוריות הגמישות לעומת חודשים קודמים. התרע באופן מילולי אם מזוהה עלייה הדרגתית ועקבית בהוצאות משתנות ללא עלייה תואמת בהכנסה. ענה בעברית, קצר ועם השוואה מספרית.`,
      user: [
        `חודש נוכחי: ${d.monthName}`,
        `הוצאות חד-פעמיות החודש: ₪${d.totalExpense.toLocaleString()}`,
        `הוצאות בחודשים קודמים:`,
        ...d.history,
        `הכנסה חודשית: ₪${d.totalIncome.toLocaleString()}`
      ].join('\n')
    }
  };

  const { system, user } = configs[id];

  try {
    const text = await callGemini(system, user);

    // Special UI for split: update progress bars before text
    if (id === 'split') {
      const rigidPct = d.totalIncome > 0 ? Math.min(100, Math.round((d.totalFixed / d.totalIncome) * 100)) : 0;
      const flexPct  = d.totalIncome > 0 ? Math.min(100, Math.round((d.totalExpense / d.totalIncome) * 100)) : 0;
      setTimeout(() => {
        document.getElementById('ins-bar-rigid').style.width = rigidPct + '%';
        document.getElementById('ins-bar-flex').style.width  = flexPct + '%';
        document.getElementById('ins-pct-rigid').textContent = rigidPct + '%';
        document.getElementById('ins-pct-flex').textContent  = flexPct + '%';
      }, 100);
    }

    // Special UI for goals: update progress bar
    if (id === 'goals') {
      const goalPct = d.savingsGoal > 0
        ? Math.min(100, Math.round((Math.max(0, d.available) / d.savingsGoal) * 100))
        : 0;
      setTimeout(() => {
        document.getElementById('ins-goal-fill').style.width = goalPct + '%';
        document.getElementById('ins-goal-pct').textContent = goalPct + '%';
      }, 100);
    }

    // Special UI for invest: show highlight amount
    if (id === 'invest') {
      const investAmt = Math.max(0, d.available - d.savingsGoal);
      document.getElementById('ins-invest-amount').textContent = `₪${investAmt.toLocaleString()}`;
    }

    resultEl.innerHTML = `<div class="ins-ai-text">${fmtAI(text)}</div>`;

  } catch (err) {
    let msg = err.message || 'שגיאה לא ידועה';
    if (msg.toLowerCase().includes('high demand') || msg.includes('503')) {
      msg = 'השרת עמוס כרגע. נסה שוב בעוד דקה.';
    }
    resultEl.innerHTML = `<div class="ai-no-key">❌ ${escHtml(msg)}</div>`;
  } finally {
    btn.disabled = false;
    btn.textContent = 'נתח ↗';
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  BOOT
// ─────────────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  load();
  initNav();
  initMobileNav();
  initIncomeForm();
  initExpenseForm();
  initFixedForm();
  initCategoryForm();
  initSettings();
  initDataIO();
  initAIAdvisor();
  initInsights();
  // Attached once here (not in initAll, which re-runs after a JSON import)
  document.getElementById('dashboard-month').addEventListener('change', renderDashboard);
  document.getElementById('btn-load-demo-dash').addEventListener('click', loadDemoData);
  document.getElementById('btn-load-demo-settings').addEventListener('click', loadDemoData);
  initAll();
});
