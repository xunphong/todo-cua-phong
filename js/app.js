/* ==========================================================================
   PHONG WORK · js/app.js
   Một file duy nhất: config, state, helpers, task, brand, báo cáo.
   index.html nạp: Chart.js, chartjs-plugin-datalabels, supabase-js, css/app.css.
   ========================================================================== */

/* ---------- 1. CONFIG ---------- */
const SUPABASE_URL = 'https://ojjzdhkdmvgegdvlvmrm.supabase.co';
const SUPABASE_KEY = 'sb_publishable_JoCupAY95g3R_SylOnu2JA_h0405dY_';

const COLORS = { 'Edit Video': '#5688F5', 'Design': '#A58AE8', 'Đăng Bài': '#F08078', 'Feedback': '#39A99A' };
const CATS = Object.keys(COLORS);
const PLATFORM_OPTIONS = ['FB/IG', 'Pinterest', 'YouTube', 'TikTok'];
const PLATFORM_COLORS = ['#5688F5', '#A58AE8', '#F08078', '#39A99A'];
const MONTH_NAMES = ['Thg 1', 'Thg 2', 'Thg 3', 'Thg 4', 'Thg 5', 'Thg 6', 'Thg 7', 'Thg 8', 'Thg 9', 'Thg 10', 'Thg 11', 'Thg 12'];
const MODES = ['today', 'week', 'all', 'unfinished', 'done'];
const KPI_TARGET = 70;

const db = window.supabase?.createClient
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

/* ---------- 2. STATE ---------- */
let TODAY = iso(new Date());
let tasks = [], brands = [];
let mode = 'all', filter = '', brandFilter = '', monthFilter = TODAY.slice(0, 7), reportMonth = TODAY.slice(0, 7), reportBrandFilter = '';
let monthMenuYear = Number(TODAY.slice(0, 4)), reportMenuYear = Number(TODAY.slice(0, 4));
let selectedCat = 'Edit Video', selectedPriority = 'normal';
let selectedDate = TODAY, calendarCursor = new Date(TODAY + 'T12:00:00');
let editingId = null, editingBrandId = '', selectedPlatforms = [];
let bulkItems = [], bulkBrandId = '', bulkCat = 'Edit Video', bulkPlatforms = [];
let existingPlan = [], planSaving = false;
let chart = null, toastTimer = null, addBrandFromFilter = false;
let confirmResolver = null, confirmReturnFocus = null;

/* ---------- 3. HELPERS ---------- */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

function iso(d) {
  const x = new Date(d);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(x);
  const value = type => parts.find(part => part.type === type)?.value || '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

function esc(s = '') {
  return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m]));
}

function dateLabel(v) {
  if (!v) return '';
  return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(v + 'T00:00:00'));
}

/* Ngày đầy đủ cho hero: thứ, ngày, tháng, năm (trước đây thiếu năm). */
function longDate(v) {
  const date = new Date(v + 'T00:00:00');
  const weekday = new Intl.DateTimeFormat('vi-VN', { weekday: 'long' }).format(date);
  const parts = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: 'numeric', year: 'numeric' }).formatToParts(date);
  const value = type => parts.find(part => part.type === type)?.value || '';
  return `${weekday} · ngày ${value('day')} tháng ${value('month')} năm ${value('year')}`;
}

function monthLabel(ym) {
  if (!ym) return 'Tất cả tháng';
  return new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric' }).format(new Date(ym + '-01T00:00:00'));
}

function validHttpUrl(v = '') {
  try { const u = new URL(v); return /^https?:$/.test(u.protocol); } catch (e) { return false; }
}

function weekRange() {
  const now = new Date(TODAY + 'T12:00:00');
  const dow = (now.getDay() + 6) % 7;
  const start = new Date(now); start.setDate(now.getDate() - dow);
  const end = new Date(start); end.setDate(start.getDate() + 6);
  return [iso(start), iso(end)];
}

function setSaveState(text, state) {
  const el = $('#saveState');
  if (!el) return;
  el.textContent = text;
  el.dataset.state = state || 'ok';
}

function toast(msg) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-show'), 2600);
}

function showConfirmDialog({ title, message, confirmLabel = 'Xác nhận' }) {
  if (confirmResolver) closeConfirmDialog(false);
  const overlay = $('#confirmOverlay');
  $('#confirmTitle').textContent = title;
  $('#confirmMessage').textContent = message;
  $('#confirmAccept').textContent = confirmLabel;
  confirmReturnFocus = document.activeElement;
  overlay.hidden = false;
  $('#confirmCancel').focus();
  return new Promise(resolve => { confirmResolver = resolve; });
}

function closeConfirmDialog(accepted) {
  if (!confirmResolver) return;
  const resolve = confirmResolver;
  const returnFocus = confirmReturnFocus;
  confirmResolver = null;
  confirmReturnFocus = null;
  $('#confirmOverlay').hidden = true;
  resolve(accepted);
  if (returnFocus?.isConnected) returnFocus.focus();
}

function packMeta(note = '', sourceUrl = '', voiceScript = '', priority = 'normal', originalDue = '') {
  const cleanNote = String(note || '').trim(), u = String(sourceUrl || '').trim();
  const v = String(voiceScript || '').trim(), p = priority || 'normal';
  if (!u && !v && p === 'normal' && !originalDue) return cleanNote;
  return '[[PW_META]]' + JSON.stringify({ note: cleanNote, sourceUrl: u, voiceScript: v, priority: p, originalDue });
}

function unpackMeta(raw = '') {
  const x = String(raw || '');
  if (!x.startsWith('[[PW_META]]')) return { note: x, sourceUrl: '', voiceScript: '', priority: 'normal', originalDue: '' };
  try {
    const o = JSON.parse(x.slice(11));
    return { note: o.note || '', sourceUrl: o.sourceUrl || '', voiceScript: o.voiceScript || '', priority: o.priority || 'normal', originalDue: o.originalDue || '' };
  } catch (e) {
    return { note: x, sourceUrl: '', voiceScript: '', priority: 'normal', originalDue: '' };
  }
}

/* ---------- 4. TẢI DỮ LIỆU ---------- */
async function loadTasks({ retries = 0, retryWhenEmpty = false } = {}) {
  let taskRes, brandRes;
  for (let attempt = 0; attempt <= retries; attempt++) {
    setSaveState(attempt ? 'Đang thử tải lại…' : 'Đang tải dữ liệu…', 'saving');
    [taskRes, brandRes] = await Promise.all([
      db.from('tasks').select('*').order('task_date', { ascending: true }),
      db.from('brands').select('*').order('name', { ascending: true })
    ]);
    const shouldRetry = attempt < retries && (taskRes.error || (retryWhenEmpty && !taskRes.data?.length));
    if (!shouldRetry) break;
    if (taskRes.error) console.error('Could not load tasks; retrying', taskRes.error);
    await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1)));
  }
  if (taskRes.error) {
    console.error('Could not load tasks', taskRes.error);
    const message = taskRes.error.message || 'Thử tải lại trang';
    setSaveState('Lỗi tải task · ' + message, 'error');
    toast('Supabase từ chối tải task: ' + message);
    return false;
  }
  if (brandRes.error) {
    console.error('Could not load brands', brandRes.error);
    toast('Supabase từ chối tải brand: ' + (brandRes.error.message || 'lỗi quyền truy cập'));
  } else {
    brands = brandRes.data || [];
  }
  const brandNames = new Map(brands.map(brand => [String(brand.id), brand.name]));
  tasks = (taskRes.data || []).map(r => {
    const m = unpackMeta(r.note || '');
    return {
      id: r.id, name: r.name, date: r.task_date, cat: r.category,
      note: m.note, sourceUrl: m.sourceUrl, voiceScript: m.voiceScript,
      priority: m.priority || 'normal', originalDue: m.originalDue || '',
      createdAt: r.created_at || '', done: !!r.done,
      brandId: r.brand_id || null, brand: brandNames.get(String(r.brand_id)) || '',
      platforms: Array.isArray(r.platforms) ? r.platforms : []
    };
  });
  const taskCount = tasks.length;
  setSaveState(brandRes.error ? 'Task đã tải · lỗi brand' : taskCount ? 'Đã đồng bộ' : 'Đã tải · chưa có task', brandRes.error ? 'error' : 'ok');
  renderBrandFilter();
  renderBrandSelect();
  renderBrandRows();
  renderTasks();
  return true;
}

/* ---------- 5. LỌC + RENDER TASK ---------- */
function scopeOk(t, m) {
  if (m === 'today') return t.date === TODAY;
  if (m === 'week') { const [a, b] = weekRange(); return t.date >= a && t.date <= b; }
  if (m === 'done') return t.done;
  if (m === 'unfinished') return !t.done;
  if (m === 'edit') return t.cat === 'Edit Video';
  if (m === 'posting') return t.cat === 'Đăng Bài';
  if (m === 'design') return t.cat === 'Design';
  if (m === 'feedback') return t.cat === 'Feedback';
  return true;
}

function matchQuery(t) {
  const q = ($('#search')?.value || '').trim().toLowerCase();
  if (filter && t.cat !== filter) return false;
  if (monthFilter && !t.date.startsWith(monthFilter)) return false;
  if (q && !`${t.name} ${t.note || ''} ${t.brand || ''}`.toLowerCase().includes(q)) return false;
  if (brandFilter === '__none__' && t.brandId) return false;
  if (brandFilter && brandFilter !== '__none__' && String(t.brandId) !== brandFilter) return false;
  return true;
}

function filteredWith(m) {
  return tasks.filter(t => scopeOk(t, m) && matchQuery(t));
}

function filtered() {
  return filteredWith(mode).sort((a, b) =>
    b.date.localeCompare(a.date) ||
    Number(a.done) - Number(b.done) ||
    String(a.createdAt).localeCompare(String(b.createdAt))
  );
}

function taskBrandColor(t) {
  const b = brands.find(x => String(x.id) === String(t.brandId));
  return b?.color || '#A7ACC2';
}

function taskRow(t) {
  const overdue = !t.done && t.date < TODAY;
  const prio = t.priority && t.priority !== 'normal';
  const prioLabel = t.priority === 'urgent' ? 'Ưu tiên' : 'Linh hoạt';
  const current = !t.done && String(t.id) === String(currentTaskId);
  return `<div class="task ${t.done ? 'is-done' : ''} ${current ? 'is-current' : ''}" onclick="editTask(${t.id})">
    <button class="tick" type="button" role="checkbox" aria-checked="${t.done}" aria-label="Đánh dấu hoàn thành"
      onclick="event.stopPropagation();toggle(${t.id})">✓</button>
    <div class="taskBody">
      <div class="taskTitle">${esc(t.name)}</div>
      ${t.note ? `<div class="taskNote">${esc(t.note)}</div>` : ''}
      ${t.originalDue ? `<div class="taskNote">Hạn gốc: ${dateLabel(t.originalDue)}</div>` : ''}
      <div class="taskMeta">
        ${t.brand ? `<span class="metaItem"><span class="brandDot" style="background:${taskBrandColor(t)}"></span>${esc(t.brand)}</span>` : ''}
        ${prio ? `<span class="metaItem pill ${t.priority}">${prioLabel}</span>` : ''}
        ${t.cat === 'Đăng Bài' && t.platforms?.length ? t.platforms.map(p => `<span class="metaItem plat">${esc(p)}</span>`).join('') : ''}
        ${t.sourceUrl ? `<button class="metaItem metaLink" type="button" onclick="event.stopPropagation();openTaskSource(${t.id})">Mở nguồn ↗</button>` : ''}
        ${mode === 'done' && t.done ? `<button class="metaItem metaBtn" type="button" onclick="event.stopPropagation();toggle(${t.id})">↶ Chưa xong</button>` : ''}
      </div>
    </div>
    <div class="taskAside">
      <span class="taskCat" style="--c:${COLORS[t.cat] || '#8A90A6'}"><span class="dot"></span>${esc(t.cat)}</span>
      <span class="taskDate ${overdue ? 'is-overdue' : ''}">${dateLabel(t.date)}</span>
      <button class="rowMore" type="button" aria-label="Sửa task" onclick="event.stopPropagation();editTask(${t.id})">⋯</button>
    </div>
  </div>`;
}

function renderTabCounts() {
  $$('#viewTabs .viewTab').forEach(tab => {
    const m = tab.dataset.mode;
    const n = filteredWith(m).length;
    const span = tab.querySelector('.count');
    if (span) span.textContent = n ? n : '';
  });
}

function renderTasks() {
  currentTaskId = mustDoList()[0]?.id ?? null;
  const list = filtered();
  const groups = {};
  list.forEach(t => (groups[t.date] ??= []).push(t));
  const html = list.length
    ? Object.entries(groups).map(([date, items]) =>
      `<div class="groupHead ${date === TODAY ? 'is-today' : ''}"><strong>${date === TODAY ? 'Hôm nay' : dateLabel(date)}</strong><span>${items.filter(x => x.done).length}/${items.length} xong</span></div>` +
      items.map(taskRow).join('')).join('')
    : `<div class="emptyState"><strong>Không có task phù hợp</strong><span>Thử đổi bộ lọc, chọn tháng khác hoặc thêm task mới.</span></div>`;
  $('#tasks').innerHTML = html;
  renderMustDo();
  $$('#viewTabs .viewTab').forEach(tab => tab.setAttribute('aria-selected', tab.dataset.mode === mode));
  renderTabCounts();
  updateFilterStatus();
  updateDashboard();
  updateReport();
}

/* ---------- 7. PICKER, THÁNG, TAB, BỘ LỌC ---------- */
function closePickers(except) {
  $$('.picker.open').forEach(p => { if (p !== except) p.classList.remove('open'); });
}

function togglePicker(el) {
  if (!el) return;
  const willOpen = !el.classList.contains('open');
  closePickers(el);
  el.classList.toggle('open', willOpen);
  const btn = el.querySelector('.selectBtn');
  if (btn) btn.setAttribute('aria-expanded', String(willOpen));
}

function syncMonthLabels() {
  const taskLabel = $('#monthFilterText');
  if (taskLabel) taskLabel.textContent = monthLabel(monthFilter);
  const reportLabel = $('#reportMonthFilterText');
  if (reportLabel) reportLabel.textContent = monthLabel(reportMonth);
  updateFilterStatus();
}

function updateFilterStatus() {
  const monthIsDefault = monthFilter === TODAY.slice(0, 7);
  const activeCount = Number(!!filter) + Number(!monthIsDefault) + Number(!!brandFilter);
  const reset = $('#filterReset');
  if (reset) reset.hidden = activeCount === 0;
  const summary = $('#filterSummary');
  if (summary) {
    const total = filteredWith(mode).length;
    summary.innerHTML = activeCount
      ? `<b>${total}</b> task phù hợp · ${activeCount} bộ lọc đang bật`
      : `<b>${total}</b> task trong chế độ xem này`;
  }
  const categoryText = $('#categoryFilterText');
  if (categoryText) categoryText.textContent = filter || 'Tất cả danh mục';
  const brandText = $('#brandFilterText');
  if (brandText) {
    const selected = brands.find(b => String(b.id) === brandFilter);
    brandText.textContent = brandFilter === '__none__' ? 'Không có brand' : (selected?.name || 'Tất cả brand');
  }
}

function renderMonthMenu() {
  const menu = $('#monthMenu');
  if (!menu) return;
  const currentYear = Number(TODAY.slice(0, 4));
  const maxMonth = monthMenuYear === currentYear ? Number(TODAY.slice(5, 7)) : 12;
  menu.innerHTML = `<div class="monthMenuHead">
      <button type="button" aria-label="Năm trước" onclick="event.stopPropagation();changeMonthYear(-1)">‹</button>
      <strong>${monthMenuYear}</strong>
      <button type="button" aria-label="Năm sau" ${monthMenuYear >= currentYear ? 'disabled' : ''} onclick="event.stopPropagation();changeMonthYear(1)">›</button>
    </div>
    <div class="monthGrid">${MONTH_NAMES.slice(0, maxMonth).map((m, i) => {
      const v = monthMenuYear + '-' + String(i + 1).padStart(2, '0');
      return `<button type="button" aria-current="${monthFilter === v}" onclick="event.stopPropagation();pickMonth('${v}','${m} ${monthMenuYear}')">${m}</button>`;
    }).join('')}</div>
    <button class="monthAll" type="button" onclick="event.stopPropagation();pickMonth('','Tất cả tháng')">Tất cả tháng</button>`;
}

function renderReportMonthMenu() {
  const menu = $('#reportMonthMenu');
  if (!menu) return;
  const currentYear = Number(TODAY.slice(0, 4));
  const maxMonth = reportMenuYear === currentYear ? Number(TODAY.slice(5, 7)) : 12;
  menu.innerHTML = `<div class="monthMenuHead">
      <button type="button" aria-label="Năm trước" onclick="event.stopPropagation();changeReportYear(-1)">‹</button>
      <strong>${reportMenuYear}</strong>
      <button type="button" aria-label="Năm sau" ${reportMenuYear >= currentYear ? 'disabled' : ''} onclick="event.stopPropagation();changeReportYear(1)">›</button>
    </div>
    <div class="monthGrid">${MONTH_NAMES.slice(0, maxMonth).map((m, i) => {
      const v = reportMenuYear + '-' + String(i + 1).padStart(2, '0');
      return `<button type="button" aria-current="${reportMonth === v}" onclick="event.stopPropagation();pickReportMonth('${v}','${m} ${reportMenuYear}')">${m}</button>`;
    }).join('')}</div>`;
}

function toggleMonthMenu(e) {
  e.stopPropagation();
  renderMonthMenu();
  togglePicker($('#monthPicker'));
}

function toggleReportMonthMenu(e) {
  e.stopPropagation();
  renderReportMonthMenu();
  togglePicker($('#reportMonthPicker'));
}

function changeMonthYear(n) {
  const currentYear = Number(TODAY.slice(0, 4));
  if (n > 0 && monthMenuYear >= currentYear) return;
  monthMenuYear += n;
  renderMonthMenu();
}
function changeReportYear(n) {
  const currentYear = Number(TODAY.slice(0, 4));
  if (n > 0 && reportMenuYear >= currentYear) return;
  reportMenuYear += n;
  renderReportMonthMenu();
}

function pickMonth(v, label) {
  if (v && v > TODAY.slice(0, 7)) return;
  monthFilter = v;
  reportMonth = v || reportMonth;
  if (v) {
    monthMenuYear = Number(v.slice(0, 4));
    reportMenuYear = monthMenuYear;
  }
  closePickers();
  syncMonthLabels();
  renderTasks();
  const vp = $('#listViewport');
  if (vp) vp.scrollTop = 0;
}

function pickReportMonth(v, label) {
  if (v > TODAY.slice(0, 7)) return;
  reportMonth = v;
  reportMenuYear = Number(v.slice(0, 4));
  closePickers();
  if (label) $('#reportMonthFilterText').textContent = label;
  updateReport();
}

function renderReportBrandMenu() {
  const menu = $('#reportBrandMenu');
  if (!menu) return;
  const options = brands.map(b => `<button class="menuOption" type="button" aria-selected="${reportBrandFilter === String(b.id)}" onclick="pickReportBrand('${esc(String(b.id))}')"><span class="brandDot" style="background:${normalizeHex(b.color) || '#5578F6'}"></span>${esc(b.name)}</button>`).join('');
  menu.innerHTML = `<button class="menuOption" type="button" aria-selected="${!reportBrandFilter}" onclick="pickReportBrand('')"><span class="brandDot" style="background:#8A90A6"></span>Tất cả brand</button>
    <button class="menuOption" type="button" aria-selected="${reportBrandFilter === '__none__'}" onclick="pickReportBrand('__none__')"><span class="brandDot" style="background:#D9DDEA"></span>Không có brand</button>` +
    (options || '<div class="muted" style="padding:8px 10px">Chưa có brand nào</div>');
}

function toggleReportBrandMenu(e) {
  e.stopPropagation();
  renderReportBrandMenu();
  togglePicker($('#reportBrandPicker'));
}

function pickReportBrand(id) {
  reportBrandFilter = id || '';
  closePickers();
  updateReport();
}

function renderCategoryMenu() {
  const menu = $('#categoryMenu');
  if (!menu) return;
  menu.innerHTML = `<button class="menuOption" type="button" aria-selected="${!filter}" onclick="pickCategory('')"><span class="filterDot" style="background:#718078"></span>Tất cả danh mục</button>` +
    CATS.map(cat => `<button class="menuOption" type="button" aria-selected="${filter === cat}" onclick="pickCategory('${esc(cat)}')"><span class="filterDot" style="background:${COLORS[cat]}"></span>${esc(cat)}</button>`).join('');
}

function toggleCategoryMenu(e) {
  e.stopPropagation();
  renderCategoryMenu();
  togglePicker($('#categoryPicker'));
}

function pickCategory(cat) {
  filter = CATS.includes(cat) ? cat : '';
  mode = 'all';
  closePickers();
  renderTasks();
  const vp = $('#listViewport');
  if (vp) vp.scrollTop = 0;
}

function quickFilter(cat) {
  pickCategory(cat);
}

function setMode(m) {
  if (m && typeof m === 'object' && m.dataset) m = m.dataset.mode;
  mode = MODES.includes(m) ? m : 'today';
  $$('#viewTabs .viewTab').forEach(tab => tab.setAttribute('aria-selected', String(tab.dataset.mode === mode)));
  renderTasks();
  const vp = $('#listViewport');
  if (vp) vp.scrollTop = 0;
  $('#tasksCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function onSearchInput() {
  const clear = $('#searchClear');
  if (clear) clear.hidden = !$('#search').value;
  renderTasks();
}

function clearSearch() {
  const search = $('#search');
  if (search) search.value = '';
  const clear = $('#searchClear');
  if (clear) clear.hidden = true;
  renderTasks();
  search?.focus();
}

function onBrandFilterChange() {
  renderTasks();
}

function onCategoryFilterChange() {
  renderTasks();
}

function resetFilters() {
  filter = '';
  brandFilter = '';
  monthFilter = TODAY.slice(0, 7);
  const search = $('#search');
  if (search) search.value = '';
  const clear = $('#searchClear');
  if (clear) clear.hidden = true;
  closePickers();
  renderTasks();
}

/* ---------- 8. BRAND TRONG FORM ---------- */
function renderBrandFilter() {
  const menu = $('#brandFilterMenu');
  if (!menu) return;
  const active = brands.filter(b => b.active !== false);
  menu.innerHTML = `<button class="menuOption" type="button" aria-selected="${!brandFilter}" onclick="pickBrandFilter('')"><span class="brandDot" style="background:#8A90A6"></span>Tất cả brand</button>
    <button class="menuOption" type="button" aria-selected="${brandFilter === '__none__'}" onclick="pickBrandFilter('__none__')"><span class="brandDot" style="background:#D9DDEA"></span>Không có brand</button>
    <div class="brandFilterList">${active.map(b => `<button class="menuOption" type="button" aria-selected="${brandFilter === String(b.id)}" onclick="pickBrandFilter('${esc(String(b.id))}')"><span class="brandDot" style="background:${normalizeHex(b.color) || '#5578F6'}"></span>${esc(b.name)}</button>`).join('')}</div>
    <div class="brandFilterFooter"><div class="menuDivider" role="separator"></div><button class="menuOption menuAddBrand" type="button" onclick="openBrandManagerFromFilter()"><span aria-hidden="true">＋</span>Thêm brand mới</button></div>`;
  updateFilterStatus();
}

function toggleBrandFilterMenu(e) {
  e.stopPropagation();
  renderBrandFilter();
  togglePicker($('#brandFilterPicker'));
}

function pickBrandFilter(id) {
  brandFilter = id || '';
  closePickers();
  renderTasks();
  const vp = $('#listViewport');
  if (vp) vp.scrollTop = 0;
}

function openBrandManagerFromFilter() {
  addBrandFromFilter = true;
  closePickers();
  openBrandManager();
}

function renderBrandSelect() {
  const menu = $('#brandMenu');
  const label = $('#brandBtnText');
  if (!menu || !label) return;
  const active = brands.filter(b => b.active !== false);
  menu.innerHTML =
    `<button class="menuOption" type="button" aria-selected="${!editingBrandId}" onclick="pickBrand('')">
      <span class="brandDot" style="background:#D9DDEA"></span>Không chọn brand
    </button>` +
    (active.map(b => `<button class="menuOption" type="button" aria-selected="${String(editingBrandId) === String(b.id)}" onclick="pickBrand('${b.id}')">
      <span class="brandDot" style="background:${b.color || '#5578F6'}"></span>${esc(b.name)}
    </button>`).join('') || '<div class="muted" style="padding:8px 10px">Chưa có brand nào</div>');
  const cur = brands.find(x => String(x.id) === String(editingBrandId));
  label.innerHTML = cur
    ? `<i class="brandDot" style="background:${cur.color || '#5578F6'}"></i>${esc(cur.name)}`
    : 'Không chọn brand';
}

function toggleBrandPicker(e) {
  if (e) e.stopPropagation();
  renderBrandSelect();
  togglePicker($('#brandPicker'));
}

function pickBrand(id) {
  editingBrandId = id;
  closePickers();
  renderBrandSelect();
}

/* ---------- 9. TOGGLE + NGUỒN ---------- */
function openTaskSource(id) {
  const t = tasks.find(x => String(x.id) === String(id));
  if (t?.sourceUrl && validHttpUrl(t.sourceUrl)) window.open(t.sourceUrl, '_blank', 'noopener,noreferrer');
}

function openCurrentSource() {
  const u = $('#sourceUrl')?.value.trim() || '';
  if (validHttpUrl(u)) window.open(u, '_blank', 'noopener,noreferrer');
}

async function toggle(id) {
  const t = tasks.find(x => String(x.id) === String(id));
  if (!t) return;
  const previous = t.done;
  t.done = !previous;
  renderTasks();
  setSaveState('Đang lưu…', 'saving');
  const { error } = await db.from('tasks').update({ done: t.done, updated_at: new Date().toISOString() }).eq('id', t.id);
  if (error) {
    t.done = previous;
    console.error(error);
    renderTasks();
    setSaveState('Lỗi đồng bộ', 'error');
    toast('Không lưu được thay đổi');
    return;
  }
  setSaveState('Đã đồng bộ', 'ok');
  if (t.done) finishFocus(t);
  window.dispatchEvent(new CustomEvent('pw-task-updated', { detail: { id: t.id, done: t.done } }));
  renderTasks();
  if (t.done) toast('✓ Đã hoàn thành: ' + t.name.slice(0, 40));
}

/* ---------- 5b. HÀNG ĐỢI HÔM NAY + ĐỒNG HỒ LÀM VIỆC ---------- */
const WORK_BLOCKS = [[510, 720], [780, 1050]]; // 08:30–12:00 và 13:00–17:30, tính theo phút trong ngày (giờ VN)
const DEFAULT_MINUTES = { 'Edit Video': 90, 'Design': 45, 'Đăng Bài': 15, 'Feedback': 20 };
const FOCUS_KEY = 'pw-focus-v1';
const DURATION_KEY = 'pw-durations-v1';
let mustDoNotified = false;
let currentTaskId = null;

function loadJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
}

function hhmm(min) {
  return String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
}

function vnNow() {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const value = type => parts.find(part => part.type === type)?.value || '';
  const days = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { dow: days[value('weekday')] ?? 0, min: Number(value('hour')) * 60 + Number(value('minute')) };
}

/* Hàng đợi: việc quá hạn trước, sau đó việc hôm nay (Ưu tiên lên đầu). Việc đầu tiên là việc đỏ. */
function mustDoList() {
  return tasks
    .filter(t => !t.done && t.date <= TODAY)
    .sort((a, b) => a.date.localeCompare(b.date) || Number(b.priority === 'urgent') - Number(a.priority === 'urgent') || String(a.createdAt).localeCompare(String(b.createdAt)));
}

/* Khi hết việc đến hạn: lấy việc chưa xong sớm nhất trong tương lai để hiện lên (không đổi ngày trong DB). */
function upcomingList() {
  return tasks
    .filter(t => !t.done && t.date > TODAY)
    .sort((a, b) => a.date.localeCompare(b.date) || Number(b.priority === 'urgent') - Number(a.priority === 'urgent') || String(a.createdAt).localeCompare(String(b.createdAt)));
}

function estimateMinutes(cat) {
  // Bỏ các lần đo dưới 5 phút (đo nhầm hoặc thử nghiệm) để không kéo ước lượng xuống còn ~1 phút.
  const history = (loadJson(DURATION_KEY, {})[cat] || []).filter(m => m >= 5);
  if (!history.length) return DEFAULT_MINUTES[cat] || 30;
  return Math.round(history.reduce((sum, m) => sum + m, 0) / history.length);
}

function remainingWorkMinutes(min) {
  return WORK_BLOCKS.reduce((sum, [start, end]) => sum + Math.max(0, end - Math.max(start, min)), 0);
}

/* Xếp từng việc vào các khối giờ làm còn lại trong ngày. */
function planToday(list, fromMin) {
  let cursor = fromMin, finish = null, fit = 0;
  for (const t of list) {
    let need = estimateMinutes(t.cat);
    while (need > 0) {
      const block = WORK_BLOCKS.find(([, end]) => cursor < end);
      if (!block) break;
      if (cursor < block[0]) cursor = block[0];
      const take = Math.min(need, block[1] - cursor);
      cursor += take;
      need -= take;
    }
    if (need > 0) break;
    fit++;
    finish = cursor;
  }
  return { finish, fit, overflow: list.length - fit };
}

function focusState() { return loadJson(FOCUS_KEY, null); }

function startFocus(id) {
  const t = tasks.find(x => String(x.id) === String(id));
  if (!t) return;
  localStorage.setItem(FOCUS_KEY, JSON.stringify({ id: t.id, start: Date.now() }));
  renderMustDo();
}

function cancelFocus() {
  localStorage.removeItem(FOCUS_KEY);
  renderMustDo();
}

/* Gọi khi task được tích xong: lưu thời gian thực tế để ước lượng cho các việc sau. */
function finishFocus(t) {
  const focus = focusState();
  if (!focus || String(focus.id) !== String(t.id)) return;
  const minutes = Math.max(1, Math.round((Date.now() - focus.start) / 60000));
  const history = loadJson(DURATION_KEY, {});
  history[t.cat] = [...(history[t.cat] || []), minutes].slice(-20);
  localStorage.setItem(DURATION_KEY, JSON.stringify(history));
  localStorage.removeItem(FOCUS_KEY);
}

function renderMustDo() {
  const box = $('#mustDo');
  const nextBox = $('#mustNext');
  if (!box) return;
  const due = mustDoList();
  const list = due.length ? due : upcomingList();
  const focus = focusState();
  const running = !!focus && list.some(t => String(t.id) === String(focus.id));
  box.hidden = !list.length;
  if (nextBox) nextBox.hidden = list.length < 2;
  if (!list.length) {
    box.innerHTML = '';
    if (nextBox) nextBox.innerHTML = '';
  } else {
    const overdueCount = list.filter(t => t.date < TODAY).length;
    const NEXT_SHOW = 3;
    const [current, ...next] = list;
    const currentOverdue = current.date < TODAY;
    const action = running
      ? '<button class="btn btn-ghost btn-sm" type="button" onclick="cancelFocus()">Hủy đo</button>'
      : `<button class="btn btn-primary btn-sm" type="button" onclick="startFocus(${current.id})">▶ Bắt đầu đo</button>`;
    box.innerHTML = `
    <div class="mustHead"><span>${due.length ? 'Việc tiếp theo' : 'Việc sắp tới'}</span><span class="muted">${due.length ? list.length + ' việc' + (overdueCount ? ' · ' + overdueCount + ' quá hạn' : '') : dateLabel(current.date)}</span></div>
    <div class="mustDoItem is-current ${currentOverdue ? 'is-overdue' : ''}">
      <button class="tick" type="button" role="checkbox" aria-checked="false" aria-label="Đánh dấu hoàn thành" onclick="toggle(${current.id})">✓</button>
      <div class="mustDoBody" onclick="editTask(${current.id})">
        <div class="taskTitle">▶ ${esc(current.name)}</div>
        <div class="taskNote">${due.length ? '1/' + list.length + ' · ' : ''}${esc(current.cat)} · ~${estimateMinutes(current.cat)} phút${currentOverdue ? ' · Quá hạn ' + dateLabel(current.date) : ''}${current.brand ? ' · ' + esc(current.brand) : ''}</div>
      </div>
      ${action}
    </div>`;
    if (nextBox) {
      nextBox.innerHTML = next.length ? `
    <div class="mustHead"><span>Sau đó</span>${next.length > NEXT_SHOW ? `<span class="muted">còn ${next.length - NEXT_SHOW} việc nữa</span>` : ''}</div>
    <div class="nextList">
      ${next.slice(0, NEXT_SHOW).map((t, i) => `<div class="mustDoItem ${t.date < TODAY ? 'is-overdue' : ''}">
        <button class="tick" type="button" role="checkbox" aria-checked="false" aria-label="Đánh dấu hoàn thành" onclick="toggle(${t.id})">✓</button>
        <div class="mustDoBody" onclick="editTask(${t.id})">
          <div class="taskTitle">${esc(t.name)}</div>
          <div class="taskNote">${i + 2}/${list.length} · ${esc(t.cat)} · ~${estimateMinutes(t.cat)} phút${t.date < TODAY ? ' · Quá hạn ' + dateLabel(t.date) : ''}</div>
        </div>
      </div>`).join('')}
    </div>` : '';
    }
    if (!mustDoNotified) {
      mustDoNotified = true;
      toast('Bạn còn ' + list.length + ' việc hôm nay. Việc đỏ là việc cần làm ngay.');
    }
  }
  updateWorkClock();
}

function updateWorkClock() {
  const statusEl = $('#wcStatus');
  if (!statusEl) return;
  const now = vnNow();
  const list = mustDoList();
  const focus = focusState();
  const workday = now.dow >= 1 && now.dow <= 5;
  const inBlock = workday && WORK_BLOCKS.some(([s, e]) => now.min >= s && now.min < e);
  const left = workday ? remainingWorkMinutes(now.min) : 0;
  let status;
  if (!workday) status = 'Cuối tuần · nghỉ';
  else if (inBlock) status = 'Đang trong giờ làm';
  else if (now.min < WORK_BLOCKS[0][0]) status = 'Chưa đến giờ làm';
  else if (now.min >= WORK_BLOCKS[1][1]) status = 'Đã hết giờ làm';
  else status = 'Nghỉ trưa';

  // Lời khuyên đã gộp vào nhắc tiến độ (renderNudge), nên ở đây chỉ tính giờ dự kiến xong.
  let finishText = 'Đã xong hết';
  if (list.length && !workday) finishText = 'Thứ 2';
  else if (list.length) {
    const plan = planToday(list, now.min);
    finishText = plan.finish !== null ? hhmm(plan.finish) : 'Không kịp hôm nay';
  }

  let focusText = 'Chưa bắt đầu';
  let focusLabel = 'Đang đo việc hiện tại';
  if (focus) {
    const t = tasks.find(x => String(x.id) === String(focus.id));
    const secs = Math.max(0, Math.floor((Date.now() - focus.start) / 1000));
    focusText = String(Math.floor(secs / 60)).padStart(2, '0') + ':' + String(secs % 60).padStart(2, '0');
    focusLabel = t ? 'Đang đo: ' + t.name.slice(0, 30) : 'Đang đo việc hiện tại';
  }

  $('#wcStatus').textContent = status;
  $('#wcLeft').textContent = left + ' phút';
  $('#wcFinish').textContent = finishText;
  $('#wcFocus').textContent = focusText;
  $('#wcFocusLabel').textContent = focusLabel;
  renderNudge();
}

/* ---------- 5c. NHẮC TIẾN ĐỘ TRONG NGÀY ---------- */
const DAILY_VIDEO_TARGET = 5;
let lastNudgeSlot = '';

function videosDoneToday() {
  return tasks.filter(t => t.done && t.cat === 'Edit Video' && t.date === TODAY).length;
}

function inWorkBlock(now) {
  return now.dow >= 1 && now.dow <= 5 && WORK_BLOCKS.some(([s, e]) => now.min >= s && now.min < e);
}

/* Nội dung nhắc: còn bao nhiêu việc, cần bao lâu theo thời gian đo, còn bao nhiêu phút giờ làm, và tiến độ video. */
function nudgeText() {
  const now = vnNow();
  if (!(now.dow >= 1 && now.dow <= 5)) return '';
  const list = mustDoList();
  const videos = videosDoneToday();
  const videoText = `Video hôm nay: ${videos}/${DAILY_VIDEO_TARGET}.`;
  if (!list.length) {
    return videos < DAILY_VIDEO_TARGET
      ? `Việc trong hàng đợi đã xong. ${videoText} Kiểm tra lại xem còn video nào chưa tạo task.`
      : `Đã xong hàng đợi. ${videoText}`;
  }
  const focus = focusState();
  const current = list[0];
  let needed = list.reduce((sum, t) => sum + estimateMinutes(t.cat), 0);
  let currentNote = '';
  if (focus && String(focus.id) === String(current.id)) {
    const elapsed = Math.floor((Date.now() - focus.start) / 60000);
    const currentLeft = Math.max(0, estimateMinutes(current.cat) - elapsed);
    needed = needed - estimateMinutes(current.cat) + currentLeft;
    currentNote = ` Việc đỏ còn khoảng ${currentLeft} phút.`;
  }
  const left = remainingWorkMinutes(now.min);
  const plan = planToday(list, now.min);
  if (plan.overflow > 0) {
    return `Còn ${list.length} việc, cần khoảng ${needed} phút nhưng giờ làm chỉ còn ${left} phút. Sẽ thiếu ${plan.overflow} việc, làm việc đỏ trước.${currentNote} ${videoText}`;
  }
  return `Còn ${list.length} việc, cần khoảng ${needed} phút, giờ làm còn ${left} phút. Dự kiến xong lúc ${hhmm(plan.finish)}.${currentNote} ${videoText}`;
}

function renderNudge() {
  const el = $('#wcNudge');
  if (!el) return;
  const now = vnNow();
  const text = nudgeText();
  el.textContent = text;
  el.hidden = !text;
  el.classList.toggle('is-warn', text.includes('Sẽ thiếu'));
  if (!text || !inWorkBlock(now)) return;
  const slot = TODAY + '-' + Math.floor(now.min / 30);
  if (slot !== lastNudgeSlot) {
    lastNudgeSlot = slot;
    toast(text);
  }
}

window.pwCompleteFocusTask = async function (id) {
  const t = tasks.find(x => String(x.id) === String(id));
  if (!t) return { ok: false, message: 'Không tìm thấy task' };
  if (t.done) return { ok: true, already: true, message: 'Task đã hoàn thành' };
  const { error } = await db.from('tasks').update({ done: true, updated_at: new Date().toISOString() }).eq('id', t.id);
  if (error) return { ok: false, message: error.message || 'Không thể đồng bộ' };
  t.done = true;
  renderTasks();
  window.dispatchEvent(new CustomEvent('pw-task-updated', { detail: { id: t.id, done: true } }));
  const count = tasks.filter(x => x.done && x.cat === 'Edit Video' && x.date.startsWith(TODAY.slice(0, 7))).length;
  return { ok: true, message: `Đã xong · KPI ${count}/${KPI_TARGET} video tháng này` };
};

/* ---------- 10. MODAL TASK ---------- */
function renderCatChoices() {
  const box = $('#catChoices');
  if (!box) return;
  box.innerHTML = CATS.map(c =>
    `<button class="catChip" type="button" data-cat="${esc(c)}" aria-pressed="${selectedCat === c}" style="--c:${COLORS[c]}"
      onclick="chooseCat(this)"><span class="dot"></span>${esc(c)}</button>`
  ).join('');
}

function renderPriority() {
  $$('#prioChips .prioChip').forEach(chip => {
    chip.setAttribute('aria-pressed', String(chip.dataset.priority === selectedPriority));
  });
}

function choosePriority(el) {
  selectedPriority = el.dataset.priority || 'normal';
  renderPriority();
}

function setPriority(p = 'normal') {
  selectedPriority = p || 'normal';
  renderPriority();
}

function chooseCat(el) {
  selectedCat = el.dataset.cat;
  renderCatChoices();
  renderPlatformChips();
}

function setCat(c) {
  selectedCat = c;
  renderCatChoices();
  renderPlatformChips();
}

function renderPlatformChips() {
  const isPosting = selectedCat === 'Đăng Bài';
  const field = $('#platformField');
  if (field) field.hidden = !isPosting;
  const box = $('#platformChips');
  if (!box) return;
  box.innerHTML = PLATFORM_OPTIONS.map(p =>
    `<button class="platChip" type="button" aria-pressed="${selectedPlatforms.includes(p)}" onclick="togglePlatform('${p}')">${selectedPlatforms.includes(p) ? '✓ ' : ''}${p}</button>`
  ).join('');
}

function togglePlatform(p) {
  selectedPlatforms = selectedPlatforms.includes(p)
    ? selectedPlatforms.filter(x => x !== p)
    : [...selectedPlatforms, p];
  renderPlatformChips();
}

function openModal() {
  editingId = null;
  editingBrandId = '';
  selectedPlatforms = [];
  selectedDate = TODAY;
  calendarCursor = new Date(TODAY + 'T00:00:00');
  $('#modalTitle').textContent = 'Thêm công việc';
  $('#saveBtn').textContent = 'Thêm task';
  $('#deleteBtn').hidden = true;
  $('#name').value = '';
  $('#note').value = '';
  $('#sourceUrl').value = '';
  $('#voiceScript').value = '';
  $('#dateDisplay').textContent = dateLabel(TODAY);
  setCat('Edit Video');
  setPriority('normal');
  renderBrandSelect();
  renderCalendar();
  $('#taskOverlay').hidden = false;
  setTimeout(() => $('#name').focus(), 180);
}

function editTask(id) {
  const t = tasks.find(x => String(x.id) === String(id));
  if (!t) return;
  editingId = t.id;
  editingBrandId = t.brandId ? String(t.brandId) : '';
  selectedPlatforms = [...(t.platforms || [])];
  selectedDate = t.date;
  calendarCursor = new Date(t.date + 'T00:00:00');
  $('#modalTitle').textContent = 'Chỉnh sửa công việc';
  $('#saveBtn').textContent = 'Lưu thay đổi';
  $('#deleteBtn').hidden = false;
  $('#name').value = t.name;
  $('#note').value = t.note || '';
  $('#sourceUrl').value = t.sourceUrl || '';
  $('#voiceScript').value = t.voiceScript || '';
  $('#dateDisplay').textContent = dateLabel(t.date);
  setCat(t.cat);
  setPriority(t.priority || 'normal');
  renderBrandSelect();
  renderCalendar();
  $('#taskOverlay').hidden = false;
  closePickers();
}

function closeModal() {
  $('#taskOverlay').hidden = true;
  closePickers();
}

async function saveTask() {
  const name = $('#name').value.trim();
  if (!name) { $('#name').focus(); return; }
  setSaveState('Đang lưu…', 'saving');
  const originalDue = editingId ? (tasks.find(t => t.id === editingId)?.originalDue || '') : '';
  const payload = {
    name,
    task_date: selectedDate,
    category: selectedCat,
    note: packMeta($('#note').value, $('#sourceUrl').value, $('#voiceScript').value, selectedPriority, originalDue),
    brand_id: editingBrandId ? Number(editingBrandId) : null,
    platforms: selectedCat === 'Đăng Bài' ? selectedPlatforms : []
  };
  const res = editingId
    ? await db.from('tasks').update(payload).eq('id', editingId).select().single()
    : await db.from('tasks').insert({ ...payload, done: false }).select().single();
  if (res.error) {
    console.error(res.error);
    setSaveState('Lỗi đồng bộ', 'error');
    toast('Không lưu được task');
    return;
  }
  closeModal();
  setSaveState('Đã đồng bộ', 'ok');
  toast(editingId ? '✓ Đã cập nhật task' : '✓ Đã thêm task mới');
  await loadTasks();
}

async function deleteEditing() {
  if (editingId === null) return;
  const taskId = editingId;
  const accepted = await showConfirmDialog({
    title: 'Xóa task này?',
    message: 'Thao tác này không thể hoàn tác. Task sẽ bị xóa vĩnh viễn.',
    confirmLabel: 'Xóa task'
  });
  if (!accepted || editingId !== taskId) return;
  setSaveState('Đang lưu…', 'saving');
  const { error } = await db.from('tasks').delete().eq('id', taskId);
  if (error) {
    console.error(error);
    setSaveState('Lỗi đồng bộ', 'error');
    toast('Không xóa được task');
    return;
  }
  closeModal();
  setSaveState('Đã đồng bộ', 'ok');
  toast('Đã xóa task');
  await loadTasks();
}

/* ---------- 11. LỊCH ---------- */
function calBtn(d, dim) {
  const k = iso(d);
  const cls = [dim ? 'is-dim' : '', k === TODAY ? 'is-today' : ''].filter(Boolean).join(' ');
  return `<button type="button" class="${cls}" ${k === selectedDate ? 'aria-current="date"' : ''}
    onclick="pickDate('${k}')">${d.getDate()}</button>`;
}

function renderCalendar() {
  const y = calendarCursor.getFullYear(), m = calendarCursor.getMonth();
  const first = new Date(y, m, 1);
  const start = (first.getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const prev = new Date(y, m, 0).getDate();
  let out = '';
  for (let i = start - 1; i >= 0; i--) out += calBtn(new Date(y, m - 1, prev - i), true);
  for (let d = 1; d <= days; d++) out += calBtn(new Date(y, m, d), false);
  const tail = (7 - (start + days) % 7) % 7;
  for (let d = 1; d <= tail; d++) out += calBtn(new Date(y, m + 1, d), true);
  $('#calMonth').textContent = new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric' }).format(first);
  $('#calDays').innerHTML = out;
}

function toggleCalendar(e) {
  if (e) e.stopPropagation();
  renderCalendar();
  togglePicker($('#datePicker'));
}

function pickDate(k) {
  selectedDate = k;
  calendarCursor = new Date(k + 'T00:00:00');
  $('#dateDisplay').textContent = dateLabel(k);
  closePickers();
  renderCalendar();
}

function changeMonth(n) {
  calendarCursor = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth() + n, 1);
  renderCalendar();
}

/* ---------- 12. NHẬP NHIỀU TASK ---------- */
function openBulk() {
  bulkItems = [];
  bulkBrandId = '';
  bulkCat = 'Edit Video';
  bulkPlatforms = [];
  $('#bulkPaste').value = '';
  $('#bulkDate').value = TODAY;
  $('#bulkAutoSchedule').checked = true;
  $('#bulkStepPaste').hidden = false;
  $('#bulkStepSetup').hidden = true;
  $('#bulkBack').hidden = true;
  $('#bulkNext').textContent = 'Xem trước →';
  $('#bulkNext').disabled = false;
  $('#bulkCount').textContent = '0 task';
  $('#bulkPreview').innerHTML = '';
  renderBulkBrandMenu();
  renderBulkCatMenu();
  renderBulkPlatforms();
  $('#bulkOverlay').hidden = false;
  setTimeout(() => $('#bulkPaste').focus(), 120);
}

function closeBulk() {
  $('#bulkOverlay').hidden = true;
  closePickers();
}

function captureBulkPaste(e) {
  const html = e.clipboardData?.getData('text/html') || '';
  const plain = e.clipboardData?.getData('text/plain') || '';
  if (!plain) return;
  e.preventDefault();
  $('#bulkPaste').value = plain;
  bulkItems = parseBulkClipboard(plain, html);
  $('#bulkCount').textContent = bulkItems.length + ' task';
}

function renderBulkBrandMenu() {
  const menu = $('#bulkBrandMenu');
  if (!menu) return;
  menu.innerHTML = `<button class="menuOption" type="button" onclick="pickBulkBrand('')">Không chọn brand</button>` +
    brands.filter(b => b.active !== false).map(b => `<button class="menuOption" type="button" onclick="pickBulkBrand('${b.id}')">${esc(b.name)}</button>`).join('');
  $('#bulkBrandBtnText').textContent = brands.find(b => String(b.id) === String(bulkBrandId))?.name || 'Không chọn brand';
}
function renderBulkCatMenu() {
  const menu = $('#bulkCatMenu');
  if (!menu) return;
  menu.innerHTML = CATS.map(c => `<button class="menuOption" type="button" onclick="pickBulkCat('${esc(c)}')">${esc(c)}</button>`).join('');
  $('#bulkCatBtnText').textContent = bulkCat;
}
function renderBulkPlatforms() {
  const field = $('#bulkPlatformField');
  if (!field) return;
  field.hidden = bulkCat !== 'Đăng Bài';
  $('#bulkPlatformChips').innerHTML = PLATFORM_OPTIONS.map(p => `<button class="platChip" type="button" aria-pressed="${bulkPlatforms.includes(p)}" onclick="toggleBulkPlatform('${p}')">${bulkPlatforms.includes(p) ? '✓ ' : ''}${p}</button>`).join('');
}
function toggleBulkBrandMenu(e) { e.stopPropagation(); togglePicker($('#bulkBrandPicker')); }
function toggleBulkCatMenu(e) { e.stopPropagation(); togglePicker($('#bulkCatPicker')); }
function pickBulkBrand(id) { bulkBrandId = id || ''; renderBulkBrandMenu(); closePickers(); }
function pickBulkCat(cat) { bulkCat = CATS.includes(cat) ? cat : CATS[0]; renderBulkCatMenu(); renderBulkPlatforms(); closePickers(); }
function toggleBulkPlatform(p) { bulkPlatforms = bulkPlatforms.includes(p) ? bulkPlatforms.filter(x => x !== p) : [...bulkPlatforms, p]; renderBulkPlatforms(); }
function currentBulkItems() {
  const text = $('#bulkPaste')?.value || '';
  const plainItems = parseBulkClipboard(text, '');
  const namesMatch = bulkItems.length === plainItems.length &&
    bulkItems.every((item, i) => item.name === plainItems[i].name);
  return namesMatch ? bulkItems : plainItems;
}

function renderBulkPreview() {
  const date = $('#bulkDate')?.value || TODAY;
  const auto = $('#bulkAutoSchedule')?.checked;
  const items = currentBulkItems();
  const rows = items.map((item,i) => {
    let d = new Date(date + 'T12:00:00');
    if (auto) {
      if (d.getDay() === 0) d.setDate(d.getDate() + 1);
      if (d.getDay() === 6) d.setDate(d.getDate() + 2);
      let weekdays = 0;
      while (weekdays < i) { d.setDate(d.getDate()+1); if (d.getDay()>0 && d.getDay()<6) weekdays++; }
    }
    const due = iso(d);
    return {...item,date:due};
  });
  $('#bulkPreview').innerHTML = '<div class="bulkRow isHead"><span>#</span><span>Task</span><span>Ngày</span></div>' + rows.map((x,i)=>`<div class="bulkRow"><span class="bNum">${i+1}</span><span>${esc(x.name)}${x.url ? ` · ${esc(x.url)}` : ''}</span><span class="bDate">${dateLabel(x.date)}</span></div>`).join('');
  $('#bulkCount').textContent = `${rows.length} task`;
  $('#bulkScheduleHint').textContent = auto ? 'Tự xếp theo ngày làm việc T2–T6.' : 'Tất cả task dùng ngày bắt đầu đã chọn.';
  return rows;
}
async function bulkNext() {
  if ($('#bulkStepPaste').hidden) {
    const rows = renderBulkPreview();
    if (!rows.length) return toast('Chưa có task để thêm');
    bulkItems = rows;
    const payload = rows.map(x => ({name:x.name,task_date:x.date,category:bulkCat,brand_id:bulkBrandId ? Number(bulkBrandId) : null,platforms:bulkCat === 'Đăng Bài' ? bulkPlatforms : [],note:packMeta('',x.url)}));
    $('#bulkNext').disabled = true;
    try {
      const { error } = await db.from('tasks').insert(payload);
      if (error) throw error;
      closeBulk();
      setSaveState('Đã đồng bộ', 'ok');
      toast(`Đã thêm ${payload.length} task`);
      await loadTasks();
    } catch (error) {
      console.error('Could not create bulk tasks', error);
      setSaveState('Lỗi đồng bộ', 'error');
      toast(error.message ? `Không thêm được task: ${error.message}` : 'Không thêm được danh sách task');
    } finally {
      $('#bulkNext').disabled = false;
    }
    return;
  }
  bulkItems = currentBulkItems();
  if (!bulkItems.length) return toast('Dán hoặc nhập ít nhất một task');
  $('#bulkStepPaste').hidden = true; $('#bulkStepSetup').hidden = false; $('#bulkBack').hidden = false; $('#bulkNext').textContent = 'Thêm task';
  renderBulkPreview(); renderBulkPlatforms();
}
function bulkBack() { $('#bulkStepPaste').hidden = false; $('#bulkStepSetup').hidden = true; $('#bulkBack').hidden = true; $('#bulkNext').textContent = 'Xem trước →'; }

/* ---------- 13. XẾP LẠI LỊCH ---------- */
function closeExistingPlan() {
  $('#planOverlay').hidden = true;
  existingPlan = [];
  planSaving = false;
}

function previewExistingPlan() {
  planSaving = false;
  existingPlan = tasks
    .filter(t => !t.done && t.cat === 'Edit Video' && t.date < TODAY)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.createdAt).localeCompare(String(b.createdAt)))
    .map(t => ({ id: t.id, name: t.name, fromDate: t.date, date: t.date }));

  if (!existingPlan.length) {
    toast('Không có task Edit Video chưa xong nào để xếp lại');
    return;
  }

  const firstWorkday = new Date(TODAY + 'T12:00:00');
  while (firstWorkday.getDay() === 0 || firstWorkday.getDay() === 6) firstWorkday.setDate(firstWorkday.getDate() + 1);
  const firstDate = iso(firstWorkday);
  $('#planStats').textContent = `Đang có ${existingPlan.length} task Edit Video chưa xong tới hôm nay. Ngày mới sẽ rơi vào các ngày làm việc T2–T6, bắt đầu từ ${dateLabel(firstDate)}.`;
  $('#planTable').innerHTML =
    '<div class="planRow isHead"><span>Task</span><span>Hiện tại</span><span>Ngày mới</span></div>' +
    existingPlan.map((row, index) => {
      const d = new Date(firstDate + 'T12:00:00');
      let businessDays = 0;
      while (businessDays < index) {
        d.setDate(d.getDate() + 1);
        if (d.getDay() > 0 && d.getDay() < 6) businessDays += 1;
      }
      row.date = iso(d);
      return `<div class="planRow"><strong>${esc(row.name)}</strong><span>${dateLabel(row.fromDate)}</span><span class="bDate">${dateLabel(row.date)}</span></div>`;
    }).join('');

  if (!existingPlan.some(row => row.date !== row.fromDate)) {
    toast('Các task đã nằm đúng lịch hiện tại');
    $('#planOverlay').hidden = true;
    return;
  }

  $('#planConfirm').disabled = false;
  $('#planOverlay').hidden = false;
}

async function applyExistingPlan() {
  if (planSaving || !existingPlan.length) return;
  const changes = existingPlan.filter(row => row.date !== row.fromDate);
  if (!changes.length) {
    toast('Không có ngày nào cần thay đổi');
    return;
  }
  planSaving = true;
  $('#planConfirm').disabled = true;
  try {
    const results = await Promise.all(changes.map(row =>
      db.from('tasks').update({ task_date: row.date, updated_at: new Date().toISOString() }).eq('id', row.id)
    ));
    const failed = results.filter(result => result.error).length;
    if (failed) {
      console.error('Could not reschedule some tasks', results.filter(result => result.error).map(result => result.error));
      setSaveState('Lỗi đồng bộ', 'error');
      toast(`Không lưu được ${failed}/${changes.length} task`);
      return;
    }
  } catch (error) {
    console.error('Could not reschedule tasks', error);
    setSaveState('Lỗi đồng bộ', 'error');
    toast(error.message ? `Không lưu được lịch: ${error.message}` : 'Không thể lưu lịch mới');
    return;
  } finally {
    planSaving = false;
    $('#planConfirm').disabled = false;
  }
  setSaveState('Đã đồng bộ', 'ok');
  toast(`Đã xếp lại ${changes.length} task`);
  await loadTasks();
  $('#planOverlay').hidden = true;
  existingPlan = [];
}

function parseBulkClipboard(plain, html) {
  const lines = plain.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  const links = [];
  if (html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('a[href]').forEach(a => {
      const text = (a.textContent || '').trim(), href = a.getAttribute('href') || '';
      if (text && validHttpUrl(href)) links.push({ text, href });
    });
  }
  return lines.map(line => {
    let name = line, url = '';
    const raw = line.match(/https?:\/\/[^\s>)\]]+/i);
    if (raw) {
      url = raw[0];
      name = line.replace(raw[0], '').trim().replace(/^[|\-\s]+|[|\-\s]+$/g, '');
    }
    if (!url) {
      const exact = links.find(x => x.text === line) || links.find(x => line.includes(x.text) || x.text.includes(line));
      if (exact) url = exact.href;
    }
    return { name: name || line, url };
  });
}

/* ---------- 15. SESSION + KHỞI ĐỘNG ---------- */
async function startApp() {
  try {
    if (!db) throw new Error('Không tải được thư viện Supabase. Kiểm tra mạng rồi tải lại trang.');
    const { data, error } = await db.auth.getSession();
    if (error) throw error;
    if (!data.session) {
      setSaveState('Đang tạo phiên đồng bộ…', 'saving');
      const { error: signInError } = await db.auth.signInAnonymously();
      if (signInError) throw signInError;
    }
    const loaded = await loadTasks({ retries: 2, retryWhenEmpty: false });
    if (!loaded) return;
    if (!document.getElementById('pwRemindersScript')) {
      const script = document.createElement('script');
      script.id = 'pwRemindersScript';
      script.src = 'js/reminders.js?v=5';
      script.onerror = () => console.warn('Could not load reminders.js');
      document.body.appendChild(script);
    }
  } catch (error) {
    console.error('Could not start app session', error);
    const message = error.message || 'thử tải lại trang';
    setSaveState('Lỗi kết nối · ' + message, 'error');
    toast('Không kết nối được Supabase: ' + message);
  }
}
/* ---------- 16. KHỞI TẠO ---------- */
function updateClock() {
  const now = new Date();
  const newToday = iso(now);
  const clock = $('#todayClock');
  if (clock) {
    clock.textContent = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Asia/Ho_Chi_Minh' }).format(now);
    clock.dateTime = now.toISOString();
  }
  if (newToday !== TODAY) {
    const previousMonth = TODAY.slice(0, 7);
    const nextMonth = newToday.slice(0, 7);
    TODAY = newToday;
    if (monthFilter === previousMonth) monthFilter = nextMonth;
    if (reportMonth === previousMonth) reportMonth = nextMonth;
    monthMenuYear = Number(nextMonth.slice(0, 4));
    reportMenuYear = monthMenuYear;
    syncMonthLabels();
    renderTasks();
  }
}

window.pwStartAfterUnlock = () => startApp();

function init() {
  // Task chỉ được tải khi màn hình PIN gọi window.pwStartAfterUnlock() (xem index.html).
  try {
    renderCategoryMenu();
    renderBrandFilter();
    syncMonthLabels();
    updateClock();
    setInterval(updateClock, 1000);
    setInterval(updateWorkClock, 1000);
    $('#bulkDate').addEventListener('change', renderBulkPreview);
    $('#bulkAutoSchedule').addEventListener('change', renderBulkPreview);
    document.addEventListener('click', e => {
      if (!e.target.closest('.picker')) closePickers();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (confirmResolver) {
          e.preventDefault();
          e.stopPropagation();
          closeConfirmDialog(false);
          return;
        }
        closePickers();
        closeModal();
        closeBulk();
        closeExistingPlan();
        closeBrandManager();
      }
    });
  } catch (error) {
    console.error('Could not initialize optional app UI', error);
  }
}

document.addEventListener('DOMContentLoaded', init);
