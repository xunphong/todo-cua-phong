/* Helper utilities extracted from index.html */

const $=s=>document.querySelector(s);
const iso=d=>{let x=new Date(d);x.setMinutes(x.getMinutes()-x.getTimezoneOffset());return x.toISOString().slice(0,10)};
const shift=n=>{let d=new Date();d.setDate(d.getDate()+n);return iso(d)};

function esc(s=''){
  return String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]));
}

function setSaveState(t){$('#saveState').textContent=t;}

function packMeta(note='',sourceUrl='',voiceScript='',priority='normal',originalDue=''){
  const cleanNote=String(note||'').trim(),u=String(sourceUrl||'').trim(),v=String(voiceScript||'').trim(),p=priority||'normal';
  if(!u&&!v&&p==='normal'&&!originalDue)return cleanNote;
  return '[[PW_META]]'+JSON.stringify({note:cleanNote,sourceUrl:u,voiceScript:v,priority:p,originalDue});
}

function unpackMeta(raw=''){
  const x=String(raw||'');
  if(!x.startsWith('[[PW_META]]'))return {note:x,sourceUrl:'',voiceScript:'',priority:'normal'};
  try{const o=JSON.parse(x.slice(11));return {note:o.note||'',sourceUrl:o.sourceUrl||'',voiceScript:o.voiceScript||'',priority:o.priority||'normal',originalDue:o.originalDue||''}}catch(e){return {note:x,sourceUrl:'',voiceScript:'',priority:'normal'}}
}

function validHttpUrl(v=''){
  try{const u=new URL(v);return /^https?:$/.test(u.protocol)}catch(e){return false}
}

function autoGrowArea(el){
  if(!el)return;
  el.style.height='auto';
  el.style.height=Math.max(el.id==='voiceScript'?130:82, el.scrollHeight)+'px';
}

function autoGrowTaskAreas(){
  requestAnimationFrame(()=>{
    autoGrowArea(document.querySelector('#voiceScript'));
    autoGrowArea(document.querySelector('#note'));
  });
}

document.addEventListener('input',e=>{
  if(e.target && (e.target.id==='voiceScript'||e.target.id==='note')) autoGrowArea(e.target);
});

function openCurrentSource(){
  const u=$('#sourceUrl').value.trim();
  if(validHttpUrl(u))window.open(u,'_blank','noopener,noreferrer');
}

function dateLabel(v){return new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(v+'T00:00:00'))}