/* Brand management extracted from index.html */

function renderBrandRows(){
  $('#brandRows').innerHTML=brands.filter(b=>b.active).map(b=>`<div class="brandRow">
    <input id="brand-${b.id}" value="${esc(b.name)}">
    <div class="hexWrap"><span class="hexSwatch" id="swatch-${b.id}" style="background:${b.color||'#7FA4D6'}"></span><input class="hexInput" id="brandHex-${b.id}" value="${(b.color||'#7FA4D6').toUpperCase()}" maxlength="7" placeholder="#7FA4D6" oninput="previewBrandHex(${b.id},this.value)" onchange="saveBrandHex(${b.id},this.value)"></div>
    <button class="brandSave" onclick="renameBrand(${b.id})">Lưu</button>
    <button class="brandRemove" onclick="removeBrand(${b.id})">Xóa</button>
  </div>`).join('')||'<div class="empty">Chưa có brand.</div>'
}

function normalizeHex(v){
  v=(v||'').trim().replace(/^#/,'');
  if(/^[0-9a-fA-F]{3}$/.test(v))v=v.split('').map(x=>x+x).join('');
  if(!/^[0-9a-fA-F]{6}$/.test(v))return null;
  return '#'+v.toUpperCase();
}

function previewBrandHex(id,v){
  const c=normalizeHex(v),sw=$('#swatch-'+id);
  if(sw)sw.style.background=c||'#D9DDE3';
}

async function saveBrandHex(id,v){
  const color=normalizeHex(v);if(!color)return;
  const {error}=await db.from('brands').update({color}).eq('id',id);
  if(error){setSaveState('● Sync error');return}
  const b=brands.find(x=>x.id===id);if(b)b.color=color;
  const inp=$('#brandHex-'+id);if(inp)inp.value=color;
  previewBrandHex(id,color);renderBrandSelect();updateBrandChart();renderTasks();setSaveState('● Synced');
}

async function addBrand(){
  const name=$('#newBrandName').value.trim();if(!name)return;
  const {error}=await db.from('brands').insert({name});
  if(error){alert(error.code==='23505'?'Brand này đã có rồi.':'Không thêm được brand.');return}
  $('#newBrandName').value='';
  loadTasks();renderBrandRows()
}

async function renameBrand(id){
  const name=$('#brand-'+id).value.trim();if(!name)return;
  const color=normalizeHex($('#brandHex-'+id).value); if(!color){alert('Mã màu chưa đúng. Ví dụ: #7FA4D6 hoặc #FFF');return}
  const {error}=await db.from('brands').update({name,color}).eq('id',id);
  if(error){alert(error.code==='23505'?'Tên brand bị trùng.':'Không sửa được brand.');return}
  await loadTasks();renderBrandRows()
}

async function removeBrand(id){
  const used=tasks.some(t=>t.brandId===id);
  const msg=used?'Brand này đã có task cũ. Xóa khỏi danh sách chọn nhưng vẫn giữ nguyên task và báo cáo cũ?':'Xóa brand này khỏi danh sách?';
  if(!confirm(msg))return;
  const {error}=await db.from('brands').update({active:false}).eq('id',id);
  if(error){alert('Không xóa được brand.');return}
  await loadTasks();renderBrandRows()
}