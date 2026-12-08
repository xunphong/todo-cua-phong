/* App initialization & global event listeners extracted from index.html */

window.addEventListener('resize',closePortalDropdown);
// Listen only for page/window scrolling; do not capture scrolls from dropdowns.
window.addEventListener('scroll',closePortalDropdown);
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    document.querySelectorAll('.customSelect.open').forEach(x=>x.classList.remove('open'));
    const b=document.querySelector('#bulkOverlay'); if(b&&b.classList.contains('show')) closeBulk();
  }
});

loadTasks();renderBrandRows()

function toggleMonthMenu(e){e.stopPropagation();document.querySelector('.monthPicker').classList.toggle('open');renderMonthMenu()}
function renderMonthMenu(){
  let months=['Thg 1','Thg 2','Thg 3','Thg 4','Thg 5','Thg 6','Thg 7','Thg 8','Thg 9','Thg 10','Thg 11','Thg 12'];
  $('#monthMenu').innerHTML=`<div class="monthMenuHead"><button type="button" onclick="event.stopPropagation();changeMonthYear(-1)">‹</button><strong>${monthMenuYear}</strong><button type="button" onclick="event.stopPropagation();changeMonthYear(1)">›</button></div><div class="monthGrid">${months.map((m,i)=>{let v=monthMenuYear+'-'+String(i+1).padStart(2,'0');return `<button type="button" class="${monthFilter===v?'selected':''}" onclick="event.stopPropagation();pickMonth('${v}','${m} ${monthMenuYear}')">${m}</button>`}).join('')}</div><button class="monthAll" type="button" onclick="event.stopPropagation();pickMonth('','Tất cả tháng')">Tất cả tháng</button>`;
}
function changeMonthYear(n){monthMenuYear+=n;renderMonthMenu()}
function pickMonth(v,label){
  monthFilter=v;
  mode='all';document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x.dataset.mode==='all'));
  if(v) reportMonth=v;
  $('#monthFilterText').textContent=label;
  $('#reportMonthFilterText').textContent=label;
  $('#postingMonthFilterText').textContent=label;
  document.querySelector('.monthPicker').classList.remove('open');
  if(v){
    const [y,m]=v.split('-').map(Number);
    const d=new Date(y,m-1,1);
    const reportLabel=new Intl.DateTimeFormat('en-US',{month:'long',year:'numeric'}).format(d);
    $('#monthText').textContent=reportLabel;
    $('#brandMonthText').textContent='Completed Edit Video by brand · '+reportLabel;
    $('#postingMonthText').textContent='Completed Đăng Bài by platform · '+reportLabel;
  }
  renderTasks();const vBox=$('#tasksViewport');if(vBox)vBox.scrollTop=0
  updateDashboard();
}

async function toggle(id){
  const t=tasks.find(x=>x.id===id);if(!t)return;
  const previous=t.done;
  t.done=!previous;
  renderTasks();
  setSaveState('● Saving...');
  const {error}=await db.from('tasks').update({done:t.done,updated_at:new Date().toISOString()}).eq('id',id);
  if(error){
    t.done=previous;
    console.error(error);
    renderTasks();
    setSaveState('● Sync error');
  }else{window.dispatchEvent(new CustomEvent('pw-task-updated',{detail:{id,done:t.done}}));if(t.cat==='Edit Video'){const n=tasks.filter(x=>x.done&&x.cat==='Edit Video'&&x.date.startsWith(TODAY.slice(0,7))).length;setSaveState('✓ KPI: '+n+'/70 · '+Math.min(100,Math.round(n/70*100))+'% · Còn '+Math.max(0,70-n)+' video');}else setSaveState('● Synced');}
}
window.pwCompleteFocusTask=async function(id){
  const t=tasks.find(x=>String(x.id)===String(id));if(!t)return {ok:false,message:'Không tìm thấy task'};
  if(t.done)return {ok:true,already:true,message:'Task đã hoàn thành'};
  const {error}=await db.from('tasks').update({done:true,updated_at:new Date().toISOString()}).eq('id',t.id);
  if(error)return {ok:false,message:error.message||'Không thể đồng bộ'};
  t.done=true;renderTasks();window.dispatchEvent(new CustomEvent('pw-task-updated',{detail:{id:t.id,done:true}}));
  const count=tasks.filter(x=>x.done&&x.cat==='Edit Video'&&x.date.startsWith(TODAY.slice(0,7))).length;
  return {ok:true,message:t.cat==='Edit Video'?'KPI: '+count+'/70 video · '+Math.min(100,Math.round(count/70*100))+'% · Còn '+Math.max(0,70-count)+' video':'Đã đồng bộ vào Tasks'};
};
function quickFilter(c){mode='all';filter=c;document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x.dataset.mode==='all'));$('#filterText').textContent=c;$('#categoryFilterBtn').style.background=COLORS[c]+'22';$('#categoryFilterBtn').style.color=COLORS[c];renderTasks();const v=$('#tasksViewport');if(v)v.scrollTop=0;document.querySelector('.tasksCard').scrollIntoView({behavior:'smooth'})}
function toggleMenu(){document.querySelector('.filter').classList.toggle('open');$('#menu').classList.toggle('open')}
function chooseFilter(v,el){
  mode='all';document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x.dataset.mode==='all'));
  filter=v;$('#filterText').textContent=el.textContent;$('#menu').classList.remove('open');document.querySelector('.filter').classList.remove('open');
  let b=$('#categoryFilterBtn');
  if(v){b.style.background=COLORS[v]+'22';b.style.color=COLORS[v];}else{b.style.background='#eee8f8';b.style.color='#75579b'}
  renderTasks();const vBox=$('#tasksViewport');if(vBox)vBox.scrollTop=0
}

function editTask(id){let t=tasks.find(x=>x.id===id);editingId=id;selectedPlatforms=[...(t.platforms||[])];selectedDate=t.date;calendarCursor=new Date(t.date+'T00:00:00');$('#modalTitle').textContent='Chỉnh sửa công việc';$('#saveBtn').textContent='Lưu thay đổi';$('#deleteBtn').style.display='block';$('#name').value=t.name;$('#note').value=t.note||'';$('#sourceUrl').value=t.sourceUrl||'';$('#voiceScript').value=t.voiceScript||'';$('#brandSelect').value=t.brandId||'';renderBrandSelect();$('#dateDisplay').textContent=dateLabel(t.date);setCat(t.cat);setPriority(t.priority||'normal');renderCalendar();$('#overlay').classList.add('show');autoGrowTaskAreas()}
function closeModal(){$('#overlay').classList.remove('show');$('#calendarPopup').classList.remove('open')}
async function saveTask(){
  let name=$('#name').value.trim();if(!name)return $('#name').focus();
  setSaveState('● Saving...');
  const payload={name,task_date:selectedDate,category:selectedCat,note:packMeta($('#note').value,$('#sourceUrl').value,$('#voiceScript').value,selectedPriority,editingId?(tasks.find(t=>t.id===editingId)?.originalDue||''):''),brand_id:$('#brandSelect').value?Number($('#brandSelect').value):null,platforms:selectedCat==='Đăng Bài'?selectedPlatforms:[]};
  let res;
  if(editingId) res=await db.from('tasks').update(payload).eq('id',editingId).select().single();
  else res=await db.from('tasks').insert({...payload,done:false}).select().single();
  if(res.error){console.error(res.error);setSaveState('● Sync error');return}
  closeModal();await loadTasks()
}
async function deleteEditing(){
  if(editingId===null)return;
  setSaveState('● Saving...');
  const {error}=await db.from('tasks').delete().eq('id',editingId);
  if(error){console.error(error);setSaveState('● Sync error');return}
  closeModal();await loadTasks()
}

function toggleCalendar(e){e.stopPropagation();$('#calendarPopup').classList.toggle('open');renderCalendar()}
function renderCalendar(){let y=calendarCursor.getFullYear(),m=calendarCursor.getMonth(),first=new Date(y,m,1),start=(first.getDay()+6)%7,days=new Date(y,m+1,0).getDate(),prev=new Date(y,m,0).getDate(),out='';$('#calMonth').textContent=new Intl.DateTimeFormat('vi-VN',{month:'long',year:'numeric'}).format(first);for(let i=start-1;i>=0;i--)out+=calBtn(new Date(y,m-1,prev-i),true);for(let d=1;d<=days;d++)out+=calBtn(new Date(y,m,d),false);let tail=(7-(start+days)%7)%7;for(let d=1;d<=tail;d++)out+=calBtn(new Date(y,m+1,d),true);$('#calDays').innerHTML=out}
function calBtn(d,dim){let k=iso(d);return `<button type="button" class="${dim?'dim ':''}${k===selectedDate?'selected ':''}${k===TODAY?'today':''}" onclick="pickDate('${k}')">${d.getDate()}</button>`}
function pickDate(k){selectedDate=k;calendarCursor=new Date(k+'T00:00:00');$('#dateDisplay').textContent=dateLabel(k);$('#calendarPopup').classList.remove('open');renderCalendar()}
function changeMonth(n){calendarCursor=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth()+n,1);renderCalendar()}

function closePortalDropdown(){const p=$('#pwDropdownPortal');if(p){p.classList.remove('show');p.innerHTML=''}}

function closeBulk(){$('#bulkOverlay').classList.remove('show')}

function setCat(c){selectedCat=c;document.querySelectorAll('.choice').forEach(x=>x.classList.toggle('active',x.dataset.cat===c));$('#saveBtn').style.background=COLORS[c];renderPlatformChoices()}

function setPriority(p='normal'){selectedPriority=p||'normal';document.querySelectorAll('.priorityChoice').forEach(x=>x.classList.toggle('active',x.dataset.priority===selectedPriority));}

function renderPlatformChoices(){const block=$('#platformBlock'),box=$('#platformChoices');if(!block||!box)return;block.classList.toggle('show',selectedCat==='Đăng Bài');box.innerHTML=PLATFORM_OPTIONS.map(p=>`<button type="button" class="platformChoice ${selectedPlatforms.includes(p)?'active':''}" onclick="togglePlatform('${p}')">${selectedPlatforms.includes(p)?'✓ ':''}${p}</button>`).join('')}

function togglePlatform(p){selectedPlatforms=selectedPlatforms.includes(p)?selectedPlatforms.filter(x=>x!==p):[...selectedPlatforms,p];renderPlatformChoices()}

function choosePriority(el){selectedPriority=el.dataset.priority;document.querySelectorAll('.priorityChoice').forEach(x=>x.classList.toggle('active',x.dataset.priority===selectedPriority));}

function chooseCat(el){selectedCat=el.dataset.cat;document.querySelectorAll('.choice').forEach(x=>x.classList.remove('active'));el.classList.add('active');$('#saveBtn').style.background=COLORS[selectedCat];renderPlatformChoices()}

function openModal(){editingId=null;selectedPlatforms=[];selectedDate=TODAY;calendarCursor=new Date();$('#modalTitle').textContent='Thêm công việc';$('#saveBtn').textContent='Thêm task';$('#deleteBtn').style.display='none';$('#name').value='';$('#note').value='';$('#sourceUrl').value='';$('#voiceScript').value='';$('#brandSelect').value='';renderBrandSelect();$('#dateDisplay').textContent=dateLabel(TODAY);setCat('Edit Video');setPriority('normal');renderCalendar();$('#overlay').classList.add('show');autoGrowTaskAreas();setTimeout(()=>$('#name').focus(),180)}