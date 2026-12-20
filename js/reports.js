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

function reportBrandMatches(t) {
  if (!reportBrandFilter) return true;
  if (reportBrandFilter === '__none__') return !t.brandId;
  return String(t.brandId) === reportBrandFilter;
}

function currentMonthDone() {
  return tasks.filter(t => t.done && t.date.startsWith(reportMonth) && reportBrandMatches(t));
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
          datalabels: { anchor: 'end', align: 'top', color: '#24263A', font: { size: 12, weight: '700' }, formatter: v => v },
          tooltip: { displayColors: false, callbacks: { label: c => c.raw + ' task' } }
        },
        scales: {
          y: { beginAtZero: true, ticks: { precision: 0, color: '#858AA1', font: { size: 9 } }, grid: { color: '#E7E9F2' }, border: { display: false } },
          x: { ticks: { color: '#555A73', font: { size: 9, weight: '600' } }, grid: { display: false }, border: { display: false } }
        }
      }
    });
  } catch (err) { console.warn('Monthly chart error:', err); }
}

function updateBrandChart() {
  const mount = $('#brandBarList');
  if (!mount) return;
  const done = tasks.filter(t => t.done && t.cat === 'Edit Video' && t.date.startsWith(reportMonth) && reportBrandMatches(t));
  const grouped = new Map();
  done.forEach(t => {
    const b = brands.find(x => String(x.id) === String(t.brandId));
    const name = b?.name || t.brand || 'Không rõ brand';
    const color = b?.color || '#A7ACC2';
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
  const posts = tasks.filter(t => t.done && t.cat === 'Đăng Bài' && t.date.startsWith(reportMonth) && reportBrandMatches(t));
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

function reportBrandColor(id) {
  const brand = brands.find(b => String(b.id) === String(id));
  return normalizeHex(brand?.color) || (id ? '#A7ACC2' : '#D9DDEA');
}

function reportBrandName(id) {
  if (!id) return 'Không có brand';
  const brand = brands.find(b => String(b.id) === String(id));
  return brand?.name || 'Không rõ brand';
}

function getBrandReportRows() {
  const monthTasks = tasks.filter(t => t.date.startsWith(reportMonth) && reportBrandMatches(t));
  const grouped = new Map();
  monthTasks.forEach(t => {
    const key = t.brandId ? String(t.brandId) : '__none__';
    const cur = grouped.get(key) || {
      id: t.brandId ? String(t.brandId) : '',
      name: reportBrandName(t.brandId ? String(t.brandId) : ''),
      color: reportBrandColor(t.brandId ? String(t.brandId) : ''),
      posts: 0, edits: 0, done: 0, total: 0
    };
    cur.total += 1;
    if (t.done) {
      cur.done += 1;
      if (t.cat === 'Đăng Bài') cur.posts += 1;
      if (t.cat === 'Edit Video') cur.edits += 1;
    }
    grouped.set(key, cur);
  });
  return [...grouped.values()].sort((a, b) =>
    b.done - a.done || b.posts - a.posts || a.name.localeCompare(b.name, 'vi'));
}

function updateBrandReport() {
  const mount = $('#brandReport');
  const caption = $('#brandReportCaption');
  if (!mount) return;
  const rows = getBrandReportRows();
  if (caption) caption.textContent = monthLabel(reportMonth);
  if (!rows.length) {
    mount.innerHTML = '<div class="brandReportEmpty">Chưa có task nào trong tháng này cho phạm vi đang chọn.</div>';
    return;
  }
  mount.innerHTML = `<div class="brandReportHead">
      <span>Brand</span><span>Đăng Bài</span><span>Edit Video</span><span>Tổng xong</span>
    </div>` + rows.map(r => `<div class="brandReportRow">
      <div class="brandReportName"><span class="brandDot" style="background:${r.color}"></span><span title="${esc(r.name)}">${esc(r.name)}</span></div>
      <div class="brandReportNum postNum"><b>${r.posts}</b></div>
      <div class="brandReportNum editNum"><b>${r.edits}</b></div>
      <div class="brandReportNum"><b>${r.done}</b><span class="muted">/${r.total}</span></div>
    </div>`).join('');
}

function getMonthHistory() {
  const byMonth = {};
  tasks.filter(reportBrandMatches).forEach(t => {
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
  const brandName = reportBrandFilter === '__none__'
    ? 'Không có brand'
    : (reportBrandFilter ? reportBrandName(reportBrandFilter) : '');
  $('#reportTotal').textContent = done.length;
  $('#reportCaption').textContent = `${monthLabel(reportMonth)}${brandName ? ` · ${brandName}` : ''} · ${done.length} task hoàn thành`;
  $('#legend').innerHTML = CATS.map((c, i) =>
    `<button class="legendTile" type="button" style="--c:${COLORS[c]}" onclick="quickFilter('${c}')"><b>${counts[i]}</b><span><i></i>${c}</span></button>`
  ).join('');
  drawChart(counts);
  updateBrandChart();
  updatePostingChart();
  updateBrandReport();
  renderMonthHistory();

  const brandLabel = $('#reportBrandFilterText');
  if (brandLabel) {
    brandLabel.innerHTML = brandName
      ? `<i class="brandDot" style="background:${reportBrandColor(reportBrandFilter === '__none__' ? '' : reportBrandFilter)}"></i><span>${esc(brandName)}</span>`
      : '<span>Tất cả brand</span>';
  }
  const scope = $('#reportScopeText');
  if (scope) scope.textContent = brandName ? `Số liệu tính theo tháng đang chọn · brand ${brandName}.` : 'Số liệu tính theo tháng đang chọn.';

  const [y, m] = reportMonth.split('-').map(Number);
  const reportLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1));
  $('#brandMonthText').textContent = 'Edit Video hoàn thành theo brand · ' + reportLabel;
  $('#postingMonthText').textContent = 'Đăng Bài hoàn thành theo nền tảng · ' + reportLabel;
  syncMonthLabels();
}

