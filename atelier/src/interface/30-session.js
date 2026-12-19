/* ---------- Session : rouvrir le dernier travail ---------- */
const packDoc=d=>({name:d.name,label:d.label||'',seq:d.seq,circular:d.circular,features:d.features.map(f=>({...f})),primers:d.primers.map(p=>({...p})),marks:(d.marks||[]).map(m=>({...m})),origin:d.origin||null,read:!!d.read});
let sesT=0;
function saveSession(){if(!PREF.reopen)return;clearTimeout(sesT);sesT=setTimeout(()=>{
  try{const saved=DOCS.filter(d=>!d.demo),payload=JSON.stringify({v:1,t:Date.now(),active:Math.max(0,saved.indexOf(S)),tab:TAB,docs:saved.map(packDoc)});
    if(payload.length>4.2e6){localStorage.removeItem(SESSIONKEY);return}localStorage.setItem(SESSIONKEY,payload)}catch{}},600)}
function sessionInfo(){try{const s=JSON.parse(localStorage.getItem(SESSIONKEY)||'null');return s&&Array.isArray(s.docs)&&s.docs.length?{n:s.docs.length,t:s.t}:null}catch{return null}}
function restoreSession(){if(!PREF.reopen)return false;
  let s;try{s=JSON.parse(localStorage.getItem(SESSIONKEY)||'null')}catch{return false}
  if(!s||s.v!==1||!Array.isArray(s.docs)||!s.docs.length)return false;
  DOCS=[];for(const d of s.docs){try{if(d&&d.seq)addDoc({...d,demo:false})}catch(err){}}
  if(!DOCS.length)return false
  const ref=s.docs[s.active];if(ref){const d=DOCS.find(x=>x.name===ref.name);if(d)activate(d)}
  if(s.tab&&s.tab!=='tool'&&VIEWS.some(([k])=>k===s.tab)){TAB=s.tab;renderViewTabs();renderView();renderOverview()}
  return true}

