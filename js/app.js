/* ==========================================================================
   PHONG WORK · js/app.js
   Một file duy nhất: config, state, helpers, task, brand, báo cáo.
   index.html nạp: Chart.js, chartjs-plugin-datalabels, supabase-js, css/app.css.
   ========================================================================== */

/* ---------- 1. CONFIG ---------- */
const SUPABASE_URL = 'https://ojjzdhkdmvgegdvlvmrm.supabase.co';
const SUPABASE_KEY = 'sb_publishable_JoCupAY95g3R_SylOnu2JA_h0405dY_';

const COLORS = { 'Edit Video': '#98C96E', 'Design': '#CDDF82', 'Đăng Bài': '#EF7F7A', 'Feedback': '#32463B' };
const CATS = Object.keys(COLORS);
const PLATFORM_OPTIONS = ['FB/IG', 'Pinterest', 'YouTube', 'TikTok'];
const PLATFORM_COLORS = ['#98C96E', '#CDDF82', '#EF7F7A', '#32463B'];
const MONTH_NAMES = ['Thg 1', 'Thg 2', 'Thg 3', 'Thg 4', 'Thg 5', 'Thg 6', 'Thg 7', 'Thg 8', 'Thg 9', 'Thg 10', 'Thg 11', 'Thg 12'];
const MODES = ['today', 'week', 'all', 'unfinished', 'done'];
const KPI_TARGET = 70;

const db = window.supabase?.createClient
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

/* ---------- 2. STATE ---------- */
let TODAY = iso(new Date());
let tasks = [], brands = [];
let mode = 'all', filter = '', brandFilter = '', monthFilter = '', reportMonth = iso(new Date()).slice(0, 7);
let monthMenuYear = new Date().getFullYear(), reportMenuYear = new Date().getFullYear();
let selectedCat = 'Edit Video', selectedPriority = 'normal';
let selectedDate = TODAY, calendarCursor = new Date();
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
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 10);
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
  return b?.color || '#B8BEC6';
}

function taskRow(t) {
  const overdue = !t.done && t.date < TODAY;
  const prio = t.priority && t.priority !== 'normal';
  const prioLabel = t.priority === 'urgent' ? 'Ưu tiên' : 'Linh hoạt';
  return `<div class="task ${t.done ? 'is-done' : ''}" onclick="editTask(${t.id})">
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
      <span class="taskCat" style="--c:${COLORS[t.cat] || '#9AA49B'}"><span class="dot"></span>${esc(t.cat)}</span>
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
  const list = filtered();
  const groups = {};
  list.forEach(t => (groups[t.date] ??= []).push(t));
  const html = list.length
    ? Object.entries(groups).map(([date, items]) =>
      `<div class="groupHead ${date === TODAY ? 'is-today' : ''}"><strong>${date === TODAY ? 'Hôm nay' : dateLabel(date)}</strong><span>${items.filter(x => x.done).length}/${items.length} xong</span></div>` +
      items.map(taskRow).join('')).join('')
    : `<div class="emptyState"><strong>Không có task phù hợp</strong><span>Thử đổi bộ lọc, chọn tháng khác hoặc thêm task mới.</span></div>`;
  $('#tasks').innerHTML = html;
  $$('#viewTabs .viewTab').forEach(tab => tab.setAttribute('aria-selected', tab.dataset.mode === mode));
  renderTabCounts();
  updateFilterStatus();
  updateDashboard();
  updateReport();
}

/* ---------- 6. DASHBOARD + BÁO CÁO ---------- */
function updateDashboard() {
  const monthTasks = tasks.filter(t => t.date.startsWith(TODAY.slice(0, 7)));
  const monthVideos = monthTasks.filter(t => t.cat === 'Edit Video').length;
  const monthDesign = monthTasks.filter(t => t.cat === 'Design').length;
  const completedVideos = monthTasks.filter(t => t.done && t.cat === 'Edit Video').length;
  const remaining = Math.max(0, KPI_TARGET - completedVideos);
  const pct = Math.min(100, Math.round(completedVideos / KPI_TARGET * 100));
  $('#kpiPct').textContent = pct + '%';
  $('#kpiVideo').textContent = monthVideos;
  $('#kpiDesign').textContent = monthDesign;
  $('#kpiDone').textContent = completedVideos;
  $('#kpiRemaining').textContent = remaining;
  $('#kpiProgress').setAttribute('aria-valuenow', String(Math.min(KPI_TARGET, completedVideos)));
  requestAnimationFrame(() => { $('#kpiFill').style.width = pct + '%'; });

  const todayTasks = tasks.filter(t => t.date === TODAY);
  const doneToday = todayTasks.filter(t => t.done).length;
  const overdue = tasks.filter(t => !t.done && t.date < TODAY).length;
  $('#kpiNote').textContent = `${completedVideos} trong ${KPI_TARGET} video hoàn thành`;
  $('#todayDate').textContent = longDate(TODAY);
  $('#todayLine').innerHTML = `<b>${Math.max(0, todayTasks.length - doneToday)}</b> việc cần làm` +
    `<span class="sep"></span><b>${doneToday}</b> đã xong` +
    `<span class="sep"></span><b>${overdue}</b> quá hạn`;
}

function currentMonthDone() {
  return tasks.filter(t => t.done && t.date.startsWith(reportMonth));
}

function drawChart(counts) {
  try {
    if (chart) chart.destroy();
    chart = new Chart($('#chart'), {
      type: 'bar',
      data: {
        labels: CATS,
        datasets: [{ data: counts, backgroundColor: CATS.map(c => COLORS[c]), borderRadius: 10, borderSkipped: false, maxBarThickness: 64 }]
      },
      options: {
        animation: { duration: 180, easing: 'easeOutQuart' },
        layout: { padding: { top: 26 } },
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          datalabels: { anchor: 'end', align: 'top', color: '#2B3630', font: { size: 12, weight: '700' }, formatter: v => v },
          tooltip: { displayColors: false, callbacks: { label: c => c.raw + ' task' } }
        },
        scales: {
          y: { beginAtZero: true, ticks: { precision: 0, color: '#7C877E', font: { size: 9 } }, grid: { color: '#EDEFE7' }, border: { display: false } },
          x: { ticks: { color: '#46564D', font: { size: 9, weight: '600' } }, grid: { display: false }, border: { display: false } }
        }
      }
    });
  } catch (err) { console.warn('Monthly chart error:', err); }
}

function updateBrandChart() {
  const mount = $('#brandBarList');
  if (!mount) return;
  const done = tasks.filter(t => t.done && t.cat === 'Edit Video' && t.date.startsWith(reportMonth));
  const grouped = new Map();
  done.forEach(t => {
    const b = brands.find(x => String(x.id) === String(t.brandId));
    const name = b?.name || t.brand || 'Không rõ brand';
    const color = b?.color || '#9AA49B';
    const cur = grouped.get(name) || { count: 0, color };
    cur.count += 1; cur.color = color;
    grouped.set(name, cur);
  });
  const rows = [...grouped.entries()].sort((a, b) => b[1].count - a[1].count);
  if (!rows.length) {
    mount.innerHTML = '<div class="muted">Chưa có Edit Video hoàn thành trong tháng này.</div>';
    return;
  }
  const max = Math.max(...rows.map(x => x[1].count), 1);
  mount.innerHTML = rows.map(([name, o]) => `<div class="barRow">
      <div class="barName" title="${esc(name)}">${esc(name)}</div>
      <div class="barTrack"><div class="barFill" style="width:${Math.max(8, Math.round(o.count / max * 100))}%;background:${o.color}"></div></div>
      <div class="barValue">${o.count}</div>
    </div>`).join('');
}

function updatePostingChart() {
  const mount = $('#postingBars');
  if (!mount) return;
  const posts = tasks.filter(t => t.done && t.cat === 'Đăng Bài' && t.date.startsWith(reportMonth));
  const values = PLATFORM_OPTIONS.map(p => posts.filter(t => (t.platforms || []).includes(p)).length);
  $('#postingTotal').textContent = posts.length;
  const max = Math.max(...values, 1);
  mount.innerHTML = PLATFORM_OPTIONS.map((label, i) => {
    const v = values[i];
    const h = v === 0 ? 4 : Math.max(18, Math.round(v / max * 88));
    return `<div class="colBar">
      <span class="colValue">${v}</span>
      <div class="colStage"><div class="colFill" style="height:${h}px;--c:${PLATFORM_COLORS[i]}"></div></div>
      <span class="colLabel">${label}</span>
    </div>`;
  }).join('');
}

function getMonthHistory() {
  const byMonth = {};
  tasks.forEach(t => {
    const ym = t.date.slice(0, 7);
    byMonth[ym] ??= { total: 0, done: 0 };
    byMonth[ym].total++;
    if (t.done) byMonth[ym].done++;
  });
  return Object.entries(byMonth).map(([ym, s]) => {
    const pct = s.total ? Math.round(s.done / s.total * 100) : 0;
    return { ym, label: monthLabel(ym), total: s.total, done: s.done, pct };
  }).sort((a, b) => b.ym.localeCompare(a.ym));
}

function renderMonthHistory() {
  const el = $('#monthHistory');
  if (!el) return;
  const rows = getMonthHistory();
  el.innerHTML = rows.length ? rows.map(h => `<button class="historyRow" type="button" aria-current="${reportMonth === h.ym}"
      onclick="pickMonth('${h.ym}','${esc(h.label)}')">
      <span><span class="hMon">${h.label}</span><span class="hSub">${h.done}/${h.total} task</span></span>
      <span class="hStat">${h.done}/${h.total}</span>
      <span class="hPct">${h.pct}%</span>
    </button>`).join('') : '<div class="muted">Chưa có dữ liệu tháng nào.</div>';
}

function updateReport() {
  const done = currentMonthDone();
  const counts = CATS.map(c => done.filter(t => t.cat === c).length);
  $('#reportTotal').textContent = done.length;
  $('#reportCaption').textContent = `${monthLabel(reportMonth)} · ${done.length} task hoàn thành`;
  $('#legend').innerHTML = CATS.map((c, i) =>
    `<button class="legendTile" type="button" style="--c:${COLORS[c]}" onclick="quickFilter('${c}')"><b>${counts[i]}</b><span><i></i>${c}</span></button>`
  ).join('');
  drawChart(counts);
  updateBrandChart();
  updatePostingChart();
  renderMonthHistory();

  const [y, m] = reportMonth.split('-').map(Number);
  const reportLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1));
  $('#brandMonthText').textContent = 'Edit Video hoàn thành theo brand · ' + reportLabel;
  $('#postingMonthText').textContent = 'Đăng Bài hoàn thành theo nền tảng · ' + reportLabel;
  syncMonthLabels();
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
  const activeCount = Number(!!filter) + Number(!!monthFilter) + Number(!!brandFilter);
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
  menu.innerHTML = `<div class="monthMenuHead">
      <button type="button" aria-label="Năm trước" onclick="event.stopPropagation();changeMonthYear(-1)">‹</button>
      <strong>${monthMenuYear}</strong>
      <button type="button" aria-label="Năm sau" onclick="event.stopPropagation();changeMonthYear(1)">›</button>
    </div>
    <div class="monthGrid">${MONTH_NAMES.map((m, i) => {
      const v = monthMenuYear + '-' + String(i + 1).padStart(2, '0');
      return `<button type="button" aria-current="${monthFilter === v}" onclick="event.stopPropagation();pickMonth('${v}','${m} ${monthMenuYear}')">${m}</button>`;
    }).join('')}</div>
    <button class="monthAll" type="button" onclick="event.stopPropagation();pickMonth('','Tất cả tháng')">Tất cả tháng</button>`;
}

function renderReportMonthMenu() {
  const menu = $('#reportMonthMenu');
  if (!menu) return;
  menu.innerHTML = `<div class="monthMenuHead">
      <button type="button" aria-label="Năm trước" onclick="event.stopPropagation();changeReportYear(-1)">‹</button>
      <strong>${reportMenuYear}</strong>
      <button type="button" aria-label="Năm sau" onclick="event.stopPropagation();changeReportYear(1)">›</button>
    </div>
    <div class="monthGrid">${MONTH_NAMES.map((m, i) => {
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

function changeMonthYear(n) { monthMenuYear += n; renderMonthMenu(); }
function changeReportYear(n) { reportMenuYear += n; renderReportMonthMenu(); }

function pickMonth(v, label) {
  monthFilter = v;
  reportMonth = v || reportMonth;
  if (v) {
    monthMenuYear = Number(v.slice(0, 4));
    reportMenuYear = monthMenuYear;
  }
  closePickers();
  if (label) {
    $('#monthFilterText').textContent = label;
    $('#reportMonthFilterText').textContent = label;
  }
  renderTasks();
  const vp = $('#listViewport');
  if (vp) vp.scrollTop = 0;
}

function pickReportMonth(v, label) {
  reportMonth = v;
  reportMenuYear = Number(v.slice(0, 4));
  closePickers();
  if (label) $('#reportMonthFilterText').textContent = label;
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
  monthFilter = '';
  const search = $('#search');
  if (search) search.value = '';
  const clear = $('#searchClear');
  if (clear) clear.hidden = true;
  closePickers();
  renderTasks();
}

/* ---------- BRAND MANAGER ---------- */
function openBrandManager() {
  renderBrandRows();
  $('#brandOverlay').hidden = false;
  setTimeout(() => $('#newBrandName')?.focus(), 100);
}

function closeBrandManager() {
  $('#brandOverlay').hidden = true;
  addBrandFromFilter = false;
}

function normalizeHex(value) {
  let hex = String(value || '').trim().replace(/^#/, '');
  if (/^[\da-f]{3}$/i.test(hex)) hex = [...hex].map(char => char + char).join('');
  return /^[\da-f]{6}$/i.test(hex) ? `#${hex.toUpperCase()}` : null;
}

function renderBrandRows() {
  const box = $('#brandRows');
  if (!box) return;
  const activeBrands = brands.filter(brand => brand.active !== false);
  box.innerHTML = activeBrands.map(brand => {
    const color = normalizeHex(brand.color) || '#9FCA72';
    return `<div class="brandRow">
      <input type="text" id="brand-${brand.id}" value="${esc(brand.name)}" aria-label="Tên brand">
      <div class="hexWrap">
        <span class="hexSwatch" id="swatch-${brand.id}" style="background:${color}"></span>
        <input class="hexInput" id="brandHex-${brand.id}" value="${color}" maxlength="7" aria-label="Màu brand"
          oninput="previewBrandHex(${brand.id},this.value)" onchange="saveBrandHex(${brand.id},this.value)">
      </div>
      <button class="btn btn-accent btn-sm" type="button" onclick="renameBrand(${brand.id})">Lưu</button>
      <button class="btn btn-danger btn-sm" type="button" onclick="removeBrand(${brand.id})">Xóa</button>
    </div>`;
  }).join('') || '<div class="brandEmpty">Chưa có brand. Thêm brand mới ở phía trên.</div>';
}

function previewBrandHex(id, value) {
  const swatch = $(`#swatch-${id}`);
  if (swatch) swatch.style.background = normalizeHex(value) || '#D9DDE3';
}

async function saveBrandHex(id, value) {
  const color = normalizeHex(value);
  if (!color) {
    toast('Mã màu chưa hợp lệ (ví dụ #98C96E)');
    return;
  }
  const { error } = await db.from('brands').update({ color }).eq('id', id);
  if (error) {
    console.error(error);
    toast('Không lưu được màu brand');
    return;
  }
  const brand = brands.find(item => String(item.id) === String(id));
  if (brand) brand.color = color;
  const input = $(`#brandHex-${id}`);
  if (input) input.value = color;
  previewBrandHex(id, color);
  renderBrandSelect();
  renderTasks();
  updateBrandChart();
}

async function addBrand() {
  const input = $('#newBrandName');
  const name = input.value.trim();
  if (!name) {
    input.focus();
    return;
  }
  const { error } = await db.from('brands').insert({ name });
  if (error) {
    console.error(error);
    toast(error.code === '23505' ? 'Tên brand đã tồn tại' : 'Không thêm được brand');
    return;
  }
  input.value = '';
  await loadTasks();
  renderBrandRows();
  if (addBrandFromFilter) {
    const created = brands.find(b => b.name.toLowerCase() === name.toLowerCase());
    if (created) brandFilter = String(created.id);
    addBrandFromFilter = false;
    closeBrandManager();
    renderBrandFilter();
    renderTasks();
    toast(`Đã thêm brand “${name}” và lọc danh sách`);
    return;
  }
  input.focus();
}

async function renameBrand(id) {
  const name = $(`#brand-${id}`)?.value.trim();
  const color = normalizeHex($(`#brandHex-${id}`)?.value);
  if (!name) return toast('Tên brand không được để trống');
  if (!color) return toast('Mã màu chưa hợp lệ (ví dụ #98C96E)');
  const { error } = await db.from('brands').update({ name, color }).eq('id', id);
  if (error) {
    console.error(error);
    toast(error.code === '23505' ? 'Tên brand đã tồn tại' : 'Không lưu được brand');
    return;
  }
  await loadTasks();
  renderBrandRows();
}

async function removeBrand(id) {
  const brand = brands.find(item => String(item.id) === String(id));
  if (!brand) return;
  const accepted = await showConfirmDialog({
    title: 'Ẩn brand này?',
    message: `Brand “${brand.name}” sẽ bị ẩn khỏi danh sách. Các task cũ vẫn được giữ nguyên.`,
    confirmLabel: 'Ẩn brand'
  });
  if (!accepted) return;
  const { error } = await db.from('brands').update({ active: false }).eq('id', id);
  if (error) {
    console.error(error);
    toast('Không xóa được brand');
    return;
  }
  await loadTasks();
  renderBrandRows();
}


/* ---------- 8. BRAND TRONG FORM ---------- */
function renderBrandFilter() {
  const menu = $('#brandFilterMenu');
  if (!menu) return;
  const active = brands.filter(b => b.active !== false);
  menu.innerHTML = `<button class="menuOption" type="button" aria-selected="${!brandFilter}" onclick="pickBrandFilter('')"><span class="brandDot" style="background:#9AA49B"></span>Tất cả brand</button>
    <button class="menuOption" type="button" aria-selected="${brandFilter === '__none__'}" onclick="pickBrandFilter('__none__')"><span class="brandDot" style="background:#D7D9DC"></span>Không có brand</button>
    <div class="brandFilterList">${active.map(b => `<button class="menuOption" type="button" aria-selected="${brandFilter === String(b.id)}" onclick="pickBrandFilter('${esc(String(b.id))}')"><span class="brandDot" style="background:${normalizeHex(b.color) || '#9FCA72'}"></span>${esc(b.name)}</button>`).join('')}</div>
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
  const active = brands.filter(b => b.active);
  menu.innerHTML =
    `<button class="menuOption" type="button" aria-selected="${!editingBrandId}" onclick="pickBrand('')">
      <span class="brandDot" style="background:#D7D9DC"></span>Không chọn brand
    </button>` +
    (active.map(b => `<button class="menuOption" type="button" aria-selected="${String(editingBrandId) === String(b.id)}" onclick="pickBrand('${b.id}')">
      <span class="brandDot" style="background:${b.color || '#9FCA72'}"></span>${esc(b.name)}
    </button>`).join('') || '<div class="muted" style="padding:8px 10px">Chưa có brand nào</div>');
  const cur = brands.find(x => String(x.id) === String(editingBrandId));
  label.innerHTML = cur
    ? `<i class="brandDot" style="background:${cur.color || '#9FCA72'}"></i>${esc(cur.name)}`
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
  window.dispatchEvent(new CustomEvent('pw-task-updated', { detail: { id: t.id, done: t.done } }));
  renderTasks();
  if (t.done) toast('✓ Đã hoàn thành: ' + t.name.slice(0, 40));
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
      script.src = 'reminders.js?v=4';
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
    clock.textContent = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(now);
    clock.dateTime = now.toISOString();
  }
  if (newToday !== TODAY) {
    TODAY = newToday;
    renderTasks();
  }
}

function init() {
  startApp();

  try {
    renderCategoryMenu();
    renderBrandFilter();
    syncMonthLabels();
    updateClock();
    setInterval(updateClock, 1000);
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
