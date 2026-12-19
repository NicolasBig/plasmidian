/* ---------- Outils (tiroir) ---------- */
// tailles d'après les notices des fabricants
const LADDERS={'1kb':{name:'GeneRuler 1 kb (Thermo Scientific)',bands:[10000,8000,6000,5000,4000,3500,3000,2500,2000,1500,1000,750,500,250],bold:[6000,3000,1000]},
  '1kbp':{name:'GeneRuler 1 kb Plus (Thermo Scientific)',bands:[20000,10000,7000,5000,4000,3000,2000,1500,1000,700,500,400,300,200,75],bold:[5000,1500,500]},
  '100':{name:'GeneRuler 100 bp Plus (Thermo Scientific)',bands:[3000,2000,1500,1200,1000,900,800,700,600,500,400,300,200,100],bold:[1000,500]},
  'mix':{name:'GeneRuler DNA Ladder Mix (Thermo Scientific)',bands:[10000,8000,6000,5000,4000,3500,3000,2500,2000,1500,1200,1000,900,800,700,600,500,400,300,200,100],bold:[3000,1000,500]},
  'neb1kb':{name:'NEB 1 kb DNA Ladder',bands:[10000,8000,6000,5000,4000,3000,2000,1500,1000,500],bold:[3000]},
  'neb1kbp':{name:'NEB 1 kb Plus DNA Ladder',bands:[10000,8000,6000,5000,4000,3000,2000,1500,1200,1000,900,800,700,600,500,400,300,200,100],bold:[3000,1000]},
  'neb100':{name:'NEB 100 bp DNA Ladder',bands:[1517,1200,1000,900,800,700,600,517,500,400,300,200,100],bold:[1000,500]},
  'lhind':{name:'λ ADN / HindIII',bands:[23130,9416,6557,4361,2322,2027,564,125],bold:[]}};
const AGAR={'0.7':[500,20000],'1':[300,12000],'1.5':[150,6000],'2':[80,3000]};
// tampon : k = vitesse relative, lo/hi = déplacement de la fenêtre de résolution (TBE sépare mieux en bas, TAE en haut)
const BUFS={tae:{name:'TAE (Tris-acétate)',k:1,lo:1,hi:1.25},tbe:{name:'TBE (Tris-borate)',k:.87,lo:.7,hi:.8}};
const TOOLS={pedit:'Amorce',clone:'Clonage',bank:'Importer : séquences, enzymes, amorces',gen:'Code génétique et acides aminés',cr:'Guides CRISPR',gel:'Gel d’agarose virtuel',pcr:'PCR virtuelle',mix:'Mélanges réactionnels',rc:'Clonage par restriction et ligation',gib:'Assemblage Gibson',gg:'Assemblage Golden Gate',mut:'Mutagenèse dirigée',aln:'Alignement et recherche',exp:'Exporter',prefs:'Réglages',new:'Nouvelle séquence',fedit:'Élément'};
function initTool(){
  if(!S)return;
  const ok=id=>DOCS.some(d=>d.id===+id),other=(DOCS.find(d=>d!==S)||S).id;
  if(!TS.gel_lanes||!TS.gel_lanes.length){const u=S.sites.filter(e=>e.sites.length===1).slice(0,2).map(e=>e.name).join(' ');TS.gel_lanes=[{doc:S.id,mode:'uncut',enz:''},{doc:S.id,mode:'cut',enz:[...S.digest].join(' ')||u}]}
  TS.gel_lanes.forEach(l=>{if(!ok(l.doc))l.doc=S.id});
  for(const k of['rc_v','gb_v'])if(!ok(TS[k]))TS[k]=S.id;
  for(const k of['rc_i','gb_i','ta_i'])if(!ok(TS[k]))TS[k]=other;
  for(const k of['gw_v','ta_v'])if(!ok(TS[k]))TS[k]=S.id;
  if(!ok(TS.gw_d))TS.gw_d=other;
  if(!ok(TS.gn_from))TS.gn_from=S.id;
  TS.cr_scan=(TS.cr_scan||[]).filter(ok);if(!TS.cr_scan.length)TS.cr_scan=[S.id];
  TS.pd_scan=(TS.pd_scan||[]).filter(ok);if(!TS.pd_scan.length)TS.pd_scan=[S.id];
  TS.fd_scan=(TS.fd_scan||[]).filter(ok);if(!TS.fd_scan.length)TS.fd_scan=DOCS.map(d=>d.id);if(!ok(TS.fd_doc))TS.fd_doc=other;
  if(!ok(TS.gg_v)){const e=ggE(),d=DOCS.find(d=>{try{return ggBackbone(d,e)}catch{return false}});TS.gg_v=(d||S).id}
  const gp=(DOCS.find(d=>d.id!==+TS.gg_v)||S).id;
  if(!TS.rc_parts?.length)TS.rc_parts=[{doc:gp,a:'',b:'',k:null,or:'auto'}];
  TS.rc_parts.forEach(q=>{if(!ok(q.doc))q.doc=gp});
  if(!TS.gb_parts?.length)TS.gb_parts=[{doc:gp,r:'all',flip:'0',i1:'',i2:''}];
  TS.gb_parts.forEach(q=>{if(!ok(q.doc))q.doc=gp});
  if(!TS.gg_parts?.length)TS.gg_parts=[{doc:gp,r:'all',flip:'0'}];
  TS.gg_parts.forEach(p=>{if(!ok(p.doc))p.doc=gp});TS.gg_sim=TS.gg_sim.filter(ok);
  if(!ok(TS.al_ref))TS.al_ref=String(S.id);
  TS.al_qs=(TS.al_qs||DOCS.filter(d=>d.read).map(d=>d.id)).filter(id=>ok(id)&&id!==+TS.al_ref);
}
const WIDE=new Set(['clone','rc','gib','gg','gw','ta','aln','cr','gen','new']);
/* Deux familles d'outils. Les ateliers — clonage, CRISPR, alignement, gel, PCR, mutagenèse,
   codons, mélanges, banque — ouvrent chacun un onglet de travail pleine largeur, dans la barre
   des plasmides, avec sa croix. Les dialogues — réglages, nouvelle séquence, élément, amorce,
   export — restent des tiroirs : on les ouvre, on règle, on referme. */
const DIALOGS=new Set(['fedit','pedit','new','prefs','exp']);
const TOOL_COURT={clone:'Clonage',cr:'CRISPR',aln:'Alignement',gel:'Gel',pcr:'PCR',mut:'Mutagenèse',gen:'Codons',mix:'Mélanges',bank:'Importer'};
const isWide=()=>WIDE.has(TOOL)||(TOOL==='pcr'&&TS.pc_mode==='design');
/* Finitions communes à un panneau d'outil, dans le tiroir comme dans l'onglet : valeurs des
   champs relues, menus enrichis, filtres de longues listes, colonnes et glisseur, résultat. */
function toolPost(t,enOnglet){
  t.querySelectorAll('[data-k]').forEach(el=>{if(el.type==='radio'){if(el.checked)TS[el.dataset.k]=el.value}else if(el.type!=='checkbox')TS[el.dataset.k]=el.value});
  t.querySelectorAll('select[data-rcp]').forEach(el=>{const[i,k]=el.dataset.rcp.split(':'),q=TS.rc_parts&&TS.rc_parts[+i];if(q)q[k]=k==='doc'?+el.value:el.value});
  t.querySelectorAll('select[data-search]').forEach(s=>enhancePick(s,t));
  t.querySelectorAll('select').forEach(s=>{if(!s.dataset.search&&s.options.length>12&&s.dataset.rerender==null&&s.dataset.nofilter==null&&!s.closest('.lane')){
    const i=document.createElement('input');i.type='search';i.className='sfilt';i.placeholder='Taper pour filtrer (ex. Eco)';i.setAttribute('aria-label','Filtrer '+(s.getAttribute('aria-label')||'la liste'));s.before(i)}});
  const clonage=TOOL==='clone';
  if(clonage)requestAnimationFrame(()=>{sqPaint();trAll();
    for(const sc of $$('.zscroll.on')){const sv=sc.querySelector('.zpick[data-z]');if(!sv)continue;
      const d=docById(+sv.dataset.doc);if(!d)continue;
      const[p1]=zget(d,sv.dataset.z),PX=+sv.dataset.w;
      sc.scrollLeft=Math.max(0,(p1-1)/d.seq.length*PX-sc.clientWidth/2)}});
  if(clonage){const body=t.querySelector('.dbody'),o=body&&body.querySelector('#toolout');let m=body&&body.querySelector('#toolmap');
    if(o&&!m){m=document.createElement('div');m.id='toolmap';o.before(m)}
    // refait après la relecture des menus : les cartes dépendent de valeurs que le rendu vient de poser
    if(m)m.innerHTML=cloneTabs()+cloneMap();}
  const body=t.querySelector('.dbody');
  if(body&&(enOnglet||isWide())){const o=body.querySelector('#toolout'),m=body.querySelector('#toolmap'),l=document.createElement('div'),r=document.createElement('div'),sp=document.createElement('div');
    l.className='wleft';r.className='wright';sp.className='dsplit';sp.setAttribute('role','separator');sp.setAttribute('aria-orientation','vertical');
    sp.title='Glisser pour partager la largeur entre les réglages et le résultat';sp.setAttribute('aria-label',sp.title);
    [...body.children].forEach(x=>{if(x!==o&&x!==m)l.append(x)});if(m)r.append(m);if(o)r.append(o);
    body.append(l,sp,r);if(TS.dw)body.style.setProperty('--dw',TS.dw+'px')}
  const o=t.querySelector('#toolout');if(o)o.innerHTML=toolOut();
  trAll();
}
const toolBody=()=>({clone:toolClone,gen:toolGen,bank:toolBank,cr:toolCr,gel:toolGel,pcr:toolPcr,mut:toolMut,aln:toolAln,exp:toolExp,fedit:toolFedit,pedit:toolPedit,prefs:toolPrefs,new:toolNew,mix:toolMix})[TOOL]();
// des séquences collées s'alignent entre elles même quand aucun document n'est ouvert
const sansDoc=()=>TOOL==='aln'&&TS.al_mode==='multi';
function renderTool(){
  const t=$('#tool'),v=$('#v-tool');
  $$('[data-tool]').forEach(b=>{const k=b.dataset.tool,on=TOOL&&(k===TOOL||(TOOL==='clone'&&(k==='clone'||CLONE_M[k])));b.setAttribute('aria-pressed',String(!!on))});
  if(TOOL!==lastTool){
    if(TOOL){const a=document.activeElement;toolInvoker=a&&a!==document.body&&!t.contains(a)?a:null}
    else if(toolInvoker&&document.contains(toolInvoker)){try{toolInvoker.focus({preventScroll:true})}catch{}toolInvoker=null}
    lastTool=TOOL;
  }
  coqueVide();
  if(!TOOL){t.hidden=true;t.innerHTML='';if(v&&!FRONT)v.innerHTML='';return}
  if(!S&&!['new','prefs'].includes(TOOL)&&!sansDoc()){TOOL=null;t.hidden=true;t.innerHTML='';return}
  initTool();
  if(DIALOGS.has(TOOL)){
    // un seul panneau d'outil à la fois dans le document : les identifiants (#toolout, #toolmap)
    // doivent rester uniques. L'atelier est reconstruit depuis TS quand le dialogue se referme.
    if(v)v.innerHTML='';
    t.hidden=false;
    t.innerHTML=`<div class="dhead"><b>${TOOLS[TOOL]}${!['fedit','pedit','new','prefs'].includes(TOOL)?` <span class="muted" style="font-weight:400">· ${esc(trunc(S.name,30))}</span>`:''}</b><button class="icon" data-act="closetool" aria-label="Fermer l’outil" title="Fermer (Échap)">×</button></div><div class="dbody">${toolBody()}</div>`;
    t.classList.toggle('wide',isWide());
    toolPost(t);
    if(TOOL==='fedit'){const fd=$('#f-dir');if(fd)fd.value=String(S.edit?.dir??1)}
    return;
  }
  // atelier : son onglet de travail, pleine largeur ; le tiroir se range
  t.hidden=true;t.innerHTML='';
  if(!WORK.includes(TOOL))WORK.push(TOOL);
  FRONT=TOOL;
  if(TAB!=='tool'){TAB='tool';renderViewTabs();renderDocTabs();renderView();coqueVide()}
  if(!v)return;
  v.innerHTML=`<div class="dbody wide"><div class="dhead"><b>${TOOLS[TOOL]} <span class="muted" style="font-weight:400">${S?'· '+esc(trunc(S.name,40)):''}</span></b></div>${toolBody()}</div>`;
  toolPost(v,true);
  if(TOOL==='aln')alnInit();
}
let pickUid=0;
function enhancePick(s,root=document){
  if(s._pick)return;s._pick=true;
  const opts=[...s.options].map(o=>({v:o.value,t:o.text,d:(o.value+' '+o.text).toLowerCase()}));
  if(!opts.length)return;
  const wrap=document.createElement('div');wrap.className='pick';
  s.before(wrap);wrap.append(s);s.classList.add('pick-native');s.tabIndex=-1;s.setAttribute('aria-hidden','true');
  const inp=document.createElement('input');inp.type='text';inp.className='pick-input';inp.id=(s.id||('pick-'+(++pickUid)))+'-search';
  inp.placeholder='Taper pour rechercher…';inp.autocomplete='off';inp.spellcheck=false;
  inp.setAttribute('role','combobox');inp.setAttribute('aria-autocomplete','list');inp.setAttribute('aria-expanded','false');
  const menu=document.createElement('ul');menu.className='pick-menu';menu.id=inp.id+'-menu';menu.hidden=true;menu.setAttribute('role','listbox');inp.setAttribute('aria-controls',menu.id);
  wrap.append(inp,menu);
  const lab=s.id&&root.querySelector('label[for="'+s.id+'"]');
  if(lab){inp.setAttribute('aria-label',lab.textContent.trim());lab.htmlFor=inp.id}
  const empty=document.createElement('li');empty.className='pick-empty';empty.textContent='Aucun résultat';empty.hidden=true;menu.append(empty);
  let activeEl=null;
  const mark=el=>{if(activeEl)activeEl.classList.remove('on');activeEl=el;if(el){el.classList.add('on');inp.setAttribute('aria-activedescendant',el.id);el.scrollIntoView?.({block:'nearest'})}else inp.removeAttribute('aria-activedescendant')};
  const close=()=>{menu.hidden=true;inp.setAttribute('aria-expanded','false');mark(null)};
  const show=v=>{
    const q=String(v||'').trim().toLowerCase();let first=null,n=0;
    for(const o of opts){const hit=!q||o.d.includes(q);o.el.hidden=!hit;if(hit){n++;first=first||o.el}}
    empty.hidden=!!n;menu.hidden=false;inp.setAttribute('aria-expanded','true');
    const cur=opts.find(o=>o.v===s.value&&!o.el.hidden);mark(cur?cur.el:first);
  };
  const move=dir=>{if(menu.hidden){show('');return}const vis=opts.filter(o=>!o.el.hidden).map(o=>o.el);if(!vis.length)return;let i=vis.indexOf(activeEl);i=(i+dir+vis.length)%vis.length;mark(vis[i])};
  const sync=()=>{const cur=s.options[s.selectedIndex];inp.value=cur?cur.text:'';opts.forEach(o=>o.el.setAttribute('aria-selected',String(o.v===s.value)))};
  const choose=v=>{const o=opts.find(x=>x.v===v);if(!o)return;s.value=o.v;sync();close();s.dispatchEvent(new Event('change',{bubbles:true}))};
  opts.forEach((o,i)=>{const li=document.createElement('li');li.id=inp.id+'-o'+i;li.className='pick-opt';li.setAttribute('role','option');li.dataset.v=o.v;li.textContent=o.t;li.hidden=true;o.el=li;
    li.addEventListener('mousedown',e=>e.preventDefault());li.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();choose(o.v)});menu.append(li)});
  menu.append(empty);
  inp.addEventListener('focus',()=>{show('');inp.select()});
  inp.addEventListener('click',()=>{if(menu.hidden)show('')});
  inp.addEventListener('input',()=>show(inp.value));
  inp.addEventListener('keydown',e=>{
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();move(e.key==='ArrowDown'?1:-1)}
    else if(e.key==='Enter'&&!menu.hidden&&activeEl){e.preventDefault();choose(activeEl.dataset.v)}
    else if(e.key==='Escape'){e.preventDefault();close();sync()}
  });
  inp.addEventListener('blur',()=>{close();sync()});
  s.addEventListener('change',sync);sync();
}
function filterSel(inp){
  const s=inp.nextElementSibling;if(!s||s.tagName!=='SELECT')return;
  s._all??=[...s.options].map(o=>[o.value,o.text]);const q=inp.value.trim().toLowerCase(),cur=s.value,m=s._all.filter(x=>!q||x[1].toLowerCase().includes(q));
  inp.classList.toggle('none',!m.length);if(!m.length)return;
  s.innerHTML=m.map(([v,x])=>opt(v,x,v===cur)).join('');if(s.value!==cur)s.dispatchEvent(new Event('change',{bubbles:true}));
}
function updateToolOut(){const o=$('#toolout');if(o)o.innerHTML=toolOut();
  // pendant un glisser sur une carte, on ne la reconstruit pas sous le pointeur
  if(TOOL==='clone'&&!zdrag){const m=$('#toolmap');if(m)m.innerHTML=cloneTabs()+cloneMap()}if(PREF.lang==='en'&&o)translateDOM(o);if(TOOL==='aln')alnInit()}
function toolOut(){try{return({clone:cloneOut,gen:genOut,bank:bankOut,cr:crOut,gel:gelOut,pcr:pcrOut,mut:mutOut,aln:alnOut,pedit:peditOut,new:nwOut,mix:mixOut})[TOOL]?.()??''}catch(e){return`<p class="bad" role="alert">${esc(e.message)}</p>`}}
const docOptions=sel=>DOCS.map(d=>`<option value="${d.id}"${d.id===+sel?' selected':''}>${esc(d.name)} (${fmt(d.seq.length)} pb${d.circular?', circ.':''})</option>`).join('');
const opt=(v,lab,sel)=>`<option value="${esc(v)}"${sel?' selected':''}>${esc(lab)}</option>`;
const aide=id=>(PREF.lang==='en'&&HELP_EN[id])||HELP[id];
const field=(id,lab,inner)=>`<div class="field"><label for="${id}">${lab}${aide(id)?hint(aide(id)):''}</label>${inner}</div>`;
function cutOptions(d,val,fallback){
  const L=d.seq.length,o=[];
  if(d.sel)o.push(['selS',`Début de la sélection (${fmt(d.sel.start+1)})`],['selE',`Fin de la sélection (${fmt((d.sel.start+d.sel.len-1)%L+1)})`]);
  if(!d.circular)o.push(['start','Extrémité gauche (base 1)'],['end',`Extrémité droite (base ${fmt(L)})`]);
  for(const e of d.sites.filter(e=>nCoupe(e)).sort((a,b)=>nCoupe(a)-nCoupe(b)||a.name.localeCompare(b.name)))
    e.sites.forEach((s,i)=>{if(coupe(s))o.push([`${e.name}|${i}`,`${e.name} · ${fmt(s.cut||L)}${nCoupe(e)===1?' · unique':` · site ${i+1}/${e.sites.length}`}`])});
  const has=o.some(x=>x[0]===val),fi=Math.min(fallback,o.length-1);
  return o.map((x,i)=>opt(x[0],x[1],has?x[0]===val:i===fi)).join('');
}
function cutFrom(d,v){
  const L=d.seq.length;if(!v)return null;
  if(v==='start')return{t:0,d:0};if(v==='end')return{t:L,d:0};
  if(v==='selS')return d.sel?{t:d.sel.start,d:0}:null;
  if(v==='selE')return d.sel?{t:d.circular?(d.sel.start+d.sel.len)%L:Math.min(L,d.sel.start+d.sel.len),d:0}:null;
  const[n,i]=v.split('|'),s=d.sites.find(x=>x.name===n)?.sites[+i];return s&&coupe(s)?{t:s.cut,d:s.d}:null;
}
