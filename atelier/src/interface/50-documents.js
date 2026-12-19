/* ---------- Documents et historique ---------- */
function addDoc(d){
  if(!d.demo&&!d.origin&&DOCS.length===1&&DOCS[0].demo&&!DOCS[0].hist.length)DOCS=[];
  d.primers.forEach(p=>{if(p.show==null)p.show=d.primers.length<=12});
  if(d.origin&&!d.origin.product)d.origin.product={name:d.name,seq:d.seq,circular:d.circular,features:d.features.map(f=>({...f}))};
  const doc={...d,marks:d.marks||[],id:nextId++,demo:!!d.demo,hist:[],redo:[],sel:null,selLabel:'',selKey:'',prot:null,enzSrc:'all',meth:d.meth||'dam+dcm+',enzCounts:new Set(['1']),orfFrames:new Set(['+1','+2','+3','−1','−2','−3']),orfHide:new Set(),enzPin:{},enzSort:['name',1],featSort:['start',1],enzQ:'',featQ:'',
    fchk:new Set(),pchk:new Set(),pexp:null,digest:new Set(),showOrfs:false,orfMin:100,hits:[],hit:0,eLast:'',eIdx:0,edit:null,sedit:null,zoom:{k:1,x:0,y:0},mapView:d.circular?'circ':'lin',created:Date.now()};
  refresh(doc);DOCS.push(doc);activate(doc);saveSession();return doc;
}
function refresh(d){
  assignTracks(d.features.filter(f=>!f.hidden&&!GUIDEY(f)),d.seq.length);assignTracks(d.features.filter(f=>!f.hidden&&GUIDEY(f)),d.seq.length);assignTracks(d.primers,d.seq.length);
  d.damPos=findAll(d.seq,'GATC',d.circular);d.dcmPos=findAll(d.seq,'CCWGG',d.circular);
  d.sites=ENZYMES.map(e=>{const ss=findSites(d.seq,d.circular,e);
    for(const x of ss){const b=methBloc(d,e,x);if(b)x.blk=b}
    return{...e,sites:ss}});
  d.orfs=findOrfs(d.seq,d.circular,d.orfMin);assignTracks(d.orfs,d.seq.length);
}
// compteur compact à droite du champ : masqué sans requête, sinon nombre de trouvailles
function setQCount(n){
  const el=$('#qcount');if(!el)return;
  if(n==null){el.hidden=true;el.textContent='';return}
  el.textContent=`${fmt(n)} trouvaille${n>1?'s':''}`;el.hidden=false;
}
function activate(doc){S=doc;$('#q').value='';$('#qinfo').textContent='';S.hits=[];S.hit=0;setQCount(null);renderAll();saveSession()}
// l'écran d'accueil tient la place quand rien n'est ouvert, sauf pendant un alignement de séquences collées
function coqueVide(){const v=!S&&!sansDoc(),app=$('.app'),em=$('#empty');if(em)em.hidden=!v;if(app)app.classList.toggle('empty-mode',v);if(!S)$('#v-tool').hidden=v}
function renderAll(){
  renderDocTabs();
  coqueVide();
  if(!S){
    if(TOOL&&!['new','prefs'].includes(TOOL)&&!sansDoc()){TOOL=null;const t=$('#tool');if(t){t.hidden=true;t.innerHTML=''}}
    renderHeader();renderViewTabs();if(TOOL)renderTool();trAll();return
  }
  renderHeader();renderViewTabs();renderView();renderOverview();renderStatus();renderSeqEdit();renderProt();renderTool();trAll()}
function resetSel(){S.sel=null;S.selKey='';S.selLabel='';S.prot=null;S.sedit=null;S.anc=null;S.selCut=null}
// Maj + clic : étend la sélection depuis le premier clic (l'ancre) jusqu'à l'élément cliqué ; entre deux sites, garde les deux coupures
// ponytail: toujours de la plus petite à la plus grande position (pas de traversée de l'origine) ; placer l'origine ailleurs pour l'autre arc
function extendSel(start,len,site){
  const L=S.seq.length,a0=S.anc,a=a0&&S.sel&&cdans(a0.start,S.sel.start,S.sel.len,L)?a0:S.sel&&{start:S.sel.start,len:S.sel.len,site:null};if(!a)return false;
  const s=Math.min(a.start,start),e=Math.max(a.start+a.len,start+len);let cut=null;
  if(a.site&&site&&a.start!==start){const[x,y]=a.start<start?[a.site,site]:[site,a.site];if(x.t!=null&&y.t!=null&&y.t>x.t)cut={a:x,b:y}}
  select(s,e-s,cut?`${cut.a.name} (${fmt(cut.a.t)}) → ${cut.b.name} (${fmt(cut.b.t)})`:`Bases ${fmt(s+1)}–${fmt(Math.min(e,L))}`,'',{ext:true,cut,scroll:false});
  return true;
}
// copie d'une sélection entre deux sites : toute la sélection ou le fragment de coupure à coupure
function askCopy(){
  const c=S.selCut,m=$('#ctx'),b=(a,lab)=>`<button role="menuitem" data-act="${a}">${lab}</button>`;
  const end=x=>x.d>0?`5′ ${overhang(S.seq,x.t,x.d)}`:x.d<0?`3′ ${overhang(S.seq,x.t,x.d)}`:'franche';
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    m.innerHTML=`<div class="ctxhead">Copier entre ${esc(c.a.name)} et ${esc(c.b.name)}</div>${b('copy-all',`Toute la sélection, sites compris (${fmt(S.sel.len)} pb)`)}${b('copy-frag',`Le fragment après digestion, de coupure à coupure (${fmt(c.b.t-c.a.t)} pb)`)}
    <div class="ctxhead" style="font-weight:400">Fragment : brin + entre les deux coupures. Extrémités : ${esc(c.a.name)} ${end(c.a)}, ${esc(c.b.name)} ${end(c.b)}.</div>`;
    m.hidden=false;const w=m.offsetWidth||320;m.style.left=Math.max(8,(innerWidth-w)/2)+'px';m.style.top=Math.round(innerHeight*.3)+'px';m.querySelector('button')?.focus()}));
}
function mutate(fn,msg){
  const snap=clone(S),res=fn(clone(S));
  // modification qui ne touche pas la séquence (couleur, type, guide affiché) : la sélection reste en place
  const keep=res.seq===S.seq&&S.sel?{sel:{...S.sel},selLabel:S.selLabel,selKey:res.features.length===S.features.length?S.selKey:'',
    anc:S.anc&&{...S.anc},selCut:S.selCut,prot:S.prot}:null;
  S.hist.push({snap,label:msg||'Modification',t:Date.now()});if(S.hist.length>50)S.hist.shift();S.redo=[];
  Object.assign(S,res);S.demo=false;S.fchk=new Set();resetSel();if(keep)Object.assign(S,keep);refresh(S);renderAll();saveSession();if(msg)toast(msg);
}
function undoStep(){const h=S.hist.pop();if(!h)return null;S.redo.push({snap:clone(S),label:h.label,t:h.t});Object.assign(S,h.snap);return h}
function undo(){const h=undoStep();if(!h)return toast('Rien à annuler.');S.fchk=new Set();resetSel();refresh(S);renderAll();toast('Annulé : '+h.label)}
function redo(){const r=S.redo.pop();if(!r)return toast('Rien à rétablir.');S.hist.push({snap:clone(S),label:r.label,t:Date.now()});Object.assign(S,r.snap);resetSel();refresh(S);renderAll();toast('Rétabli : '+r.label)}
const cutName=v=>!v?'?':v==='start'||v==='end'?'extrémité':v==='selS'||v==='selE'?'bord de la sélection':v.split('|')[0];
const parentOf=d=>({name:d.name,seq:d.seq,circular:d.circular,features:d.features.map(f=>({...f}))});
const docById=id=>DOCS.find(d=>d.id===+id)||S;
function schedule(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;if(showsMap())renderMap();if(showsSeq())renderSeq();if(!showsMap()&&!showsSeq())markRows();renderOverview();renderStatus();renderProt();if(TOOL==='mut')renderTool()})}
function select(start,len,label,key,opt={}){
  const L=S.seq.length;S.hlEnz=null;S.sel={start:cpos(start,L),len:Math.min(len,L)};S.selLabel=label||'';S.selKey=key||'';
  if(!opt.ext)S.anc={start:S.sel.start,len:S.sel.len,site:opt.site||null};S.selCut=opt.cut||null;
  const sub=region(S.seq,S.sel.start,S.sel.len);
  S.prot=opt.cds?{dir:opt.dir<0?-1:1,aa:translate(opt.dir<0?revcomp(sub):sub)}:null;
  schedule();if(opt.scroll!==false&&showsSeq())scrollSeqTo(S.sel.start);
}
function goSeq(p){if(!showsSeq()){TAB='seq';renderViewTabs();renderView()}renderOverview();scrollSeqTo(p)}

