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
    const color = normalizeHex(brand.color) || '#5578F6';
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
  if (swatch) swatch.style.background = normalizeHex(value) || '#D9DDEA';
}

async function saveBrandHex(id, value) {
  const color = normalizeHex(value);
  if (!color) {
    toast('Mã màu chưa hợp lệ (ví dụ #5578F6)');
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
  updateReport();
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
  if (!color) return toast('Mã màu chưa hợp lệ (ví dụ #5578F6)');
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


