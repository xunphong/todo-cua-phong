/* Task management extracted from index.html.
   Biến toàn cục (tasks, brands, mode, db, v.v.) được định nghĩa trong inline <script> của index.html.
   File này chỉ chứa các hàm xử lý task. */

function openTaskSource(id){
  const t=tasks.find(x=>x.id===id);
  if(t?.sourceUrl&&validHttpUrl(t.sourceUrl))window.open(t.sourceUrl,'_blank','noopener,noreferrer');
}

async function loadTasks(){
  setSaveState('● Syncing...');
  const [taskRes,brandRes]=await Promise.all([
    db.from('tasks').select('*,brands(id,name)').order('task_date',{ascending:true}),
    db.from('brands').select('*').order('name',{ascending:true})
  ]);
  if(taskRes.error||brandRes.error){setSaveState('● Sync error');console.error(taskRes.error||brandRes.error);return}
  brands=brandRes.data||[];
  tasks=(taskRes.data||[]).map(r=>{const m=unpackMeta(r.note||'');return {id:r.id,name:r.name,date:r.task_date,cat:r.category,note:m.note,sourceUrl:m.sourceUrl,voiceScript:m.voiceScript,priority:m.priority||'normal',originalDue:m.originalDue||'',createdAt:r.created_at||'',done:r.done,brandId:r.brand_id||null,brand:r.brands?.name||'',platforms:Array.isArray(r.platforms)?r.platforms:[]}});
  renderBrandSelect();
  renderTaskBrandFilter();
  if(typeof renderBrandRows==='function')renderBrandRows();
  setSaveState('● Synced');renderTasks()
}

function currentMonthDone(){return tasks.filter(t=>t.done&&t.date.startsWith(reportMonth))}

function renderTaskBrandFilter(){
  const select=$('#taskBrandFilter');if(!select)return;
  const current=select.value;
  const options=brands.map(b=>`<option value="${esc(String(b.id))}">${esc(b.name)}</option>`).join('');
  select.innerHTML='<option value="">Tất cả brand</option><option value="__none__">Không có brand</option>'+options;
  if([...select.options].some(o=>o.value===current))select.value=current;
}

function setMode(el){
  mode=el.dataset.mode;
  if(mode==='posting'||mode==='edit'||mode==='design'){
    filter='';
    $('#filterText').textContent='Tất cả';
    const categoryBtn=$('#categoryFilterBtn');
    categoryBtn.style.background='#eee8f8';
    categoryBtn.style.color='#75579b';
  }
  document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));
  el.classList.add('active');
  renderTasks();
  const v=$('#tasksViewport');if(v)v.scrollTop=0
}

function renderBrandSelect(){
  const hidden=$('#brandSelect'),btn=$('#brandBtn'),menu=$('#brandMenu');if(!hidden||!btn||!menu)return;
  const current=hidden.value;
  const active=brands.filter(b=>b.active);
  menu.innerHTML=`<div class="brandOption" onclick="pickBrand('')"><span class="brandDot" style="background:#d7d9dc"></span>Không chọn brand</div>`+
  active.map(b=>`<div class="brandOption" onclick="pickBrand('${b.id}')"><span class="brandDot" style="background:${b.color||'#7FA4D6'}"></span>${esc(b.name)}</div>`).join('');
  const b=brands.find(x=>String(x.id)===String(current));
  if(b){
    const c=b.color||'#7FA4D6';
    btn.innerHTML=`<span class="brandDot"></span>${esc(b.name)}`;
    btn.classList.add('hasBrandColor');
    btn.style.setProperty('--brand-color',c);
  }else{
    btn.innerHTML='Chọn brand (không bắt buộc)';
    btn.classList.remove('hasBrandColor');
    btn.style.removeProperty('--brand-color');
  }
}
function toggleBrandPicker(){
  const menu=$('#brandMenu');
  menu.classList.toggle('show');
}
function pickBrand(id){
  $('#brandSelect').value=id;
  $('#brandMenu').classList.remove('show');
  renderBrandSelect();
}

function updateBrandChart(){
  const mount=$('#brandChartBars'); if(!mount)return;
  const done=tasks.filter(t=>t.done&&t.cat==='Edit Video'&&t.date.startsWith(reportMonth)&&(t.brandId||t.brand));
  const grouped=new Map();
  done.forEach(t=>{
    const b=brands.find(x=>String(x.id)===String(t.brandId)) || brands.find(x=>x.name===t.brand);
    const name=b?.name || t.brand || 'Không rõ brand';
    const color=b?.color || taskBrandColor(t) || '#98C96E';
    const current=grouped.get(name) || {count:0,color};
    current.count+=1; current.color=color;
    grouped.set(name,current);
  });
  const rows=[...grouped.entries()].sort((a,b)=>b[1].count-a[1].count);
  if(!rows.length){
    mount.innerHTML='<div class="outputEmpty">Chưa có Edit Video hoàn thành trong tháng này.</div>';
    return;
  }
  const max=Math.max(...rows.map(x=>x[1].count),1);
  mount.innerHTML='<div class="brandBarList">'+rows.map(([name,o])=>`
    <div class="brandBarRow">
      <div class="brandBarName" title="${esc(name)}">${esc(name)}</div>
      <div class="brandBarTrack"><div class="brandBarFill" style="width:${Math.max(8,o.count/max*100)}%;background:${o.color}"></div></div>
      <div class="brandBarValue">${o.count}</div>
    </div>`).join('')+'</div>';
}
function updatePostingChart(){
  const mount=$('#postingChartBars'); if(!mount)return;
  const posts=tasks.filter(t=>t.done&&t.cat==='Đăng Bài'&&t.date.startsWith(reportMonth));
  const labels=['FB/IG','Pinterest','YouTube','TikTok'];
  const colors=['#98C96E','#CDDF82','#EF7F7A','#32463B'];
  const values=labels.map(p=>posts.filter(t=>(t.platforms||[]).includes(p)).length);
  $('#postingTotal').textContent=posts.length;
  const max=Math.max(...values,1);
  mount.innerHTML=labels.map((label,i)=>{
    const value=values[i];
    const h=value===0?4:Math.max(18,Math.round(value/max*128));
    return `<div class="postCol">
      <div class="postValue">${value}</div>
      <div class="postBarStage"><div class="postBar" style="height:${h}px;background:${colors[i]}"></div></div>
      <div class="postLabel">${label}</div>
    </div>`;
  }).join('');
}

function weekRange(){
  const now=new Date(TODAY+'T00:00:00'),day=(now.getDay()+6)%7;
  const start=new Date(now);start.setDate(now.getDate()-day);
  const end=new Date(start);end.setDate(start.getDate()+6);
  return [iso(start),iso(end)];
}
function filtered(){
  let q=$('#search').value.toLowerCase(),mon=monthFilter,[weekStart,weekEnd]=weekRange();
  return tasks.filter(t=>{
    let scope=mode==='today'?t.date===TODAY:
              mode==='week'?t.date>=weekStart&&t.date<=weekEnd:
              mode==='posting'?t.cat==='Đăng Bài':
              mode==='edit'?t.cat==='Edit Video':
              mode==='design'?t.cat==='Design':
              mode==='done'?t.done:mode==='unfinished'?!t.done:true;
    const selectedBrand=$('#taskBrandFilter')?.value||'';
    const taskBrandId=t.brandId||brands.find(b=>b.name===t.brand)?.id||'';
    const brandMatch=!selectedBrand||(selectedBrand==='__none__'?!taskBrandId:String(taskBrandId)===selectedBrand);
    return scope&&brandMatch&&(!filter||t.cat===filter)&&(!mon||t.date.startsWith(mon))&&t.name.toLowerCase().includes(q)
  }).sort((a,b)=>b.date.localeCompare(a.date)||a.done-b.done)
}
function taskBrandColor(t){
  const b=brands.find(x=>String(x.id)===String(t.brandId))||
          brands.find(x=>x.name===t.brand);
  return b?.color||'#B8BEC6';
}

function updateDashboard(){
  let d=tasks.filter(t=>t.done&&t.cat==='Edit Video'&&t.date.startsWith(TODAY.slice(0,7))).length,p=Math.min(100,Math.round(d/70*100));
  $('#todayText').innerHTML=`<span class="kpiMetric"><strong>${tasks.filter(t=>t.date.startsWith(TODAY.slice(0,7))&&t.cat==='Edit Video').length}</strong><span>video tháng này</span></span><span class="kpiMetric"><strong>${tasks.filter(t=>t.date.startsWith(TODAY.slice(0,7))&&t.cat==='Design').length}</strong><span>design tháng này</span></span><span class="kpiMetric"><strong>${d}</strong><span>/ 70 video đã xong</span></span><span class="kpiMetric kpiRemaining"><strong>${Math.max(0,70-d)}</strong><span>video còn thiếu</span></span>`;
  $('#todayPct').textContent=p+'%';
  requestAnimationFrame(()=>$('#todayFill').style.width=p+'%');

  let cats=Object.keys(COLORS),month=currentMonthDone(),counts=cats.map(c=>month.filter(t=>t.cat===c).length);
  $('#monthTotal').textContent=month.length;
  $('#legend').innerHTML=cats.map((c,i)=>`<div class="legendItem" onclick="quickFilter('${c}')"><b>${counts[i]}</b><span><i style="background:${COLORS[c]}"></i>${c}</span></div>`).join('');

  updateBrandChart();
  updatePostingChart();

  try{
    if(chart)chart.destroy();
    chart=new Chart($('#chart'),{
      type:'bar',
      data:{labels:cats,datasets:[{data:counts,backgroundColor:cats.map(c=>COLORS[c]),borderRadius:10,borderSkipped:false,maxBarThickness:70}]},
      options:{
        animation:{duration:180,easing:'easeOutQuart'},
        layout:{padding:{top:24}},
        responsive:true,
        maintainAspectRatio:false,
        plugins:{
          legend:{display:false},
          datalabels:{anchor:'end',align:'top',color:'#303238',font:{size:12,weight:'700'},formatter:v=>v},
          tooltip:{displayColors:false,callbacks:{label:c=>c.raw+' tasks'}}
        },
        scales:{
          y:{beginAtZero:true,ticks:{precision:0,color:'#999',font:{size:9}},grid:{color:'#ededeb'},border:{display:false}},
          x:{ticks:{color:'#666',font:{size:9,weight:'600'}},grid:{display:false},border:{display:false}}
        }
      }
    });
  }catch(err){console.warn('Monthly chart error:',err)}
}

function renderTasks(){
  let a=filtered(),groups={};
  a.forEach(t=>(groups[t.date]??=[]).push(t));
  $('#tasks').innerHTML=a.length?Object.entries(groups).map(([date,items])=>
    `<div class="groupHead"><strong>${date===TODAY?'Hôm nay':dateLabel(date)}</strong><span>${items.filter(x=>x.done).length}/${items.length} done</span></div>`+
    items.map(t=>`<div class="task ${t.done?'done':''}" onclick="editTask(${t.id})">
      <span class="checkHit" role="checkbox" aria-checked="${t.done?'true':'false'}" tabindex="0"
        onclick="event.stopPropagation();toggle(${t.id})"
        onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();toggle(${t.id})}">
        <input class="check" type="checkbox" ${t.done?'checked':''} tabindex="-1" aria-hidden="true">
      </span>
      <div>
        <div class="taskTitle">${esc(t.name)}</div>
        ${t.note?`<div class="taskNote">${esc(t.note)}</div>`:''}${t.originalDue?`<div class="taskNote">Hạn gốc: ${dateLabel(t.originalDue)}</div>`:''}
        <div class="taskMetaLine">
          ${t.brand?`<div class="taskBrand"><span class="brandDot" style="background:${taskBrandColor(t)}"></span>${esc(t.brand)}</div>`:''}
          ${t.priority&&t.priority!=='normal'?`<span class="priorityBadge ${t.priority}">${t.priority==='urgent'?'Ưu tiên':'Linh hoạt'}</span>`:''}
          ${t.sourceUrl?`<button class="taskLink" type="button" onclick="event.stopPropagation();openTaskSource(${t.id})">Mở nguồn ↗</button>`:''}
        </div>
        ${t.cat==='Đăng Bài'&&t.platforms?.length?`<div class="taskPlatforms">${t.platforms.map(p=>`<span class="platformTag">${esc(p)}</span>`).join('')}</div>`:''}
      </div>
      <div class="cat"><span class="dot" style="background:${COLORS[t.cat]}"></span>${esc(t.cat)}</div>
      <div class="meta ${!t.done&&t.date<TODAY?'overdue':''}">${!t.done&&t.date<TODAY?'OVERDUE · ':''}${dateLabel(t.date)}</div>
      ${mode==='done'&&t.done?`<button class="markUnfinished" type="button" onclick="event.stopPropagation();toggle(${t.id})" title="Chuyển về chưa hoàn thành">↶ Chưa xong</button>`:'<button class="more" onclick="event.stopPropagation();editTask(${t.id})">⋯</button>'}
    </div>`).join('')
  ).join(''):'<div class="empty">Không có task phù hợp.</div>';
  updateDashboard();
   renderMonthHistory();
}

function getMonthHistory(){
  const byMonth={};
  tasks.forEach(t=>{
    const ym=t.date.slice(0,7);
    if(!byMonth[ym])byMonth[ym]={total:0,done:0};
    byMonth[ym].total++;
    if(t.done)byMonth[ym].done++;
  });
  return Object.entries(byMonth).map(([ym,s])=>{
    const pct=s.total?Math.round(s.done/s.total*100):0;
    const d=new Date(ym+'-01');
    const label=new Intl.DateTimeFormat('vi-VN',{month:'long',year:'numeric'}).format(d);
    return {ym,label,total:s.total,done:s.done,pct};
  }).sort((a,b)=>b.ym.localeCompare(a.ym));
}

function renderMonthHistory(){
  const list=getMonthHistory();
  const html=list.map(h=>{
    const active=monthFilter===h.ym?'selected': '';
    return `<div class="monthHistoryItem ${active}" onclick="event.stopPropagation();pickMonth('${h.ym}','${h.label}')">
      <div>
        <div class="mon">${h.label}</div>
        <div class="monSmall">${h.done}/${h.total} task</div>
      </div>
      <div class="stats">
        <div class="stat"><b>${h.total}</b><span>tổng</span></div>
        <div class="stat"><b>${h.done}</b><span>đã xong</span></div>
        <div class="pct ${h.pct===100?'done':''}">${h.pct}%</div>
        <span class="chev">›</span>
      </div>
    </div>`;
  }).join('');
  const el=$('#monthHistoryList');
  if(el)el.innerHTML=html||'<div class="empty">Chưa có dữ liệu tháng nào.</div>';
}
