/* --- Clonage par restriction et ligation : coupures, pièces, ordre --- */
function toolRc(){
  const v=docById(TS.rc_v);
  const side=(lab,k,d,fa,fb)=>`<fieldset class="fs"><legend>${lab}</legend><div class="form">${field(k+'-doc','Document',`<select id="${k}-doc" data-k="${k}" data-rerender>${docOptions(d.id)}</select>`)}
   ${field(k+'-a','Coupure 1',`<select id="${k}-a" data-k="${k}a" data-live>${cutOptions(d,TS[k+'a'],fa)}</select>`)}${field(k+'-b','Coupure 2',`<select id="${k}-b" data-k="${k}b" data-live>${cutOptions(d,TS[k+'b'],fb)}</select>`)}</div></fieldset>`;
  return`<p class="sub">Chaque pièce va de sa coupure 1 à sa coupure 2 ; vous choisissez ensuite lequel des deux fragments garder. Les pièces sont liguées dans l’ordre, après le vecteur. Les extrémités de chaque jonction doivent être compatibles : même extrémité cohésive (5′ ou 3′ sortante) ou deux extrémités franches.</p>
  ${side('Vecteur','rc_v',v,0,1)}
  <div class="lanes"><span class="lbl">Fragments à liguer, dans l’ordre du construit${hint('Un fragment par ligne : le plasmide dont il vient et ses deux coupures. Chaque jonction est vérifiée séparément ; en « orientation automatique », l’outil essaie les deux sens de chaque pièce et retient la combinaison qui ferme toutes les jonctions. Trois pièces et plus : c’est la ligation ordonnée classique, où chaque extrémité interne doit être unique pour que l’ordre soit imposé.')}</span>
   ${TS.rc_parts.map((q,i)=>{const d=docById(q.doc);
     return`<div class="lane rc"><b>${i+1}</b><select data-rcp="${i}:doc" aria-label="Document, fragment ${i+1}">${docOptions(d.id)}</select>
      <select data-rcp="${i}:a" aria-label="Coupure 1, fragment ${i+1}">${cutOptions(d,q.a,0)}</select>
      <select data-rcp="${i}:b" aria-label="Coupure 2, fragment ${i+1}">${cutOptions(d,q.b,1)}</select>
      <select data-rcp="${i}:or" aria-label="Orientation, fragment ${i+1}">${opt('auto','orientation automatique',(q.or||'auto')==='auto')}${opt('fwd','sens',q.or==='fwd')}${opt('rev','antisens',q.or==='rev')}</select>
      <button class="icon" data-act="rc-del" data-i="${i}" title="Retirer ce fragment" aria-label="Retirer le fragment ${i+1}"${TS.rc_parts.length<2?' disabled':''}>×</button></div>`}).join('')}
   <div><button class="mini" data-act="rc-add"${TS.rc_parts.length>=4?' disabled':''}>+ Ajouter un fragment</button></div></div>
  <div id="toolmap">${cloneMap()}</div><div id="toolout" class="out"></div>`;
}
function arcs(d,a,b){const out=[],tryF=(x,y,lab)=>{try{out.push({...makeFragment(d,x,y),lab})}catch{}};tryF(a,b,'coupure 1 → 2');if(!d.circular||a.t!==b.t)tryF(b,a,'coupure 2 → 1');return out}
const endTxt=x=>x.d>0?`5′ ${x.oh}`:x.d<0?`3′ ${x.oh}`:'franche';
// jonction A|B sur le brin + après ligation, et enzymes qui recoupent ce site hybride (d'après les sites seuls)
function hyb(A,B){
  if(isIIS(A)||isIIS(B))return'';
  const rec=j=>ENZYMES.filter(e=>e.site.length<=j.length&&findAll(j,e.site,false).length).map(e=>e.name);
  const one=(X,Y)=>{const j=X.site.slice(0,X.c)+Y.site.slice(Y.c),r=rec(j);return`${X.name}|${Y.name} → ${j}${r.length?` recoupé par ${r.slice(0,4).join(', ')}`:' non recoupé'}`};
  return A.name===B.name?`Même enzyme : le site ${A.site} est reformé et recoupé par ${A.name}`:`Sites hybrides : ${one(A,B)} ; ${one(B,A)}`;
}
const ohKey=e=>{const d=e.c2-e.c,oh=ohOf(e);return d===0?'franches':oh&&!/[^ACGT]/.test(oh)?(d>0?'5′ ':'3′ ')+oh:null};
// pour chaque coupure du vecteur faite par une enzyme : enzymes de l'insert qui laissent une extrémité compatible
function rcCompat(v,ins){
  const rows=[['rc_va','a',1],['rc_vb','b',2]].map(([vk,slot,n])=>{const x=TS[vk];if(!x||!x.includes('|'))return'';const E=v.sites.find(e=>e.name===x.split('|')[0]);if(!E)return'';const key=ohKey(E);
    if(!key)return`<li>Coupure ${n} du vecteur : <b>${E.name}</b>, extrémité variable (type IIS) : compatibilité selon la séquence du site.</li>`;
    const comp=ins.sites.filter(X=>X.sites.some(s=>s.cut!=null)&&ohKey(X)===key).sort((a,b)=>(b.name===E.name)-(a.name===E.name)||a.sites.length-b.sites.length);
    return`<li>Coupure ${n} du vecteur : <b style="color:${enzColor(E)}">${E.name}</b> <span class="muted">(extrémités ${key})</span>${comp.length?` · compatibles dans « ${esc(ins.name)} » : ${comp.slice(0,16).map(X=>`<button class="mini" data-act="rcpick" data-slot="${slot}" data-en="${X.name}" title="${esc(hyb(E,X))}. Cliquer pour l’utiliser comme coupure ${n} de l’insert.">${X.name} · ${X.sites.length} site${X.sites.length>1?'s':''}</button>`).join(' ')}${comp.length>16?' …':''}`:` · <span class="bad">aucune enzyme compatible ne coupe « ${esc(ins.name)} »</span>`}</li>`}).join('');
  return rows?`<details class="box" open><summary>Enzymes aux extrémités compatibles${hint('Pour chaque coupure du vecteur, les enzymes qui coupent l’insert en laissant la même extrémité cohésive (même séquence sortante, même côté 5′ ou 3′) ou une extrémité franche. Survolez une enzyme pour savoir si le site hybride formé après ligation est recoupé. Un clic la place comme coupure de l’insert.')}</summary><div><ul class="plain">${rows}</ul></div></details>`:'';
}
function rcOut(){
  const h=rcCore();
  if(TS.cl_tab==='mont')return h;
  // les enzymes compatibles sont listées pour le premier fragment, celui qui suit le vecteur
  const d=TS.rc_parts&&TS.rc_parts[0]&&docById(TS.rc_parts[0].doc);
  return(d?rcCompat(docById(TS.rc_v),d):'')+h;
}
function compatGroupsHTML(){
  const g={};for(const e of S.sites){if(!e.sites.length)continue;const k=ohKey(e);if(k)(g[k]??=[]).push(e)}
  const ks=Object.keys(g).filter(k=>g[k].length>1).sort((a,b)=>(a==='franches')-(b==='franches')||a.localeCompare(b));
  return`<details class="box"><summary>Extrémités compatibles entre enzymes (${ks.length} groupe${ks.length>1?'s':''})</summary><div><p class="sub">Les enzymes d’un même groupe laissent la même extrémité : un fragment coupé par l’une se lie à un fragment coupé par l’autre (par exemple BamHI avec BglII). Le site hybride formé n’est souvent recoupé par aucune des deux : survolez une enzyme dans l’outil de clonage pour le vérifier. Seules les enzymes qui coupent ce document sont listées, avec leur nombre de sites.</p>
    <ul class="plain">${ks.map(k=>`<li><b class="mono">${k}</b> : ${g[k].sort((a,b)=>a.sites.length-b.sites.length).map(e=>`<button class="link enz" style="color:${enzColor(e)}" data-e="${e.name}">${e.name}</button> <span class="muted">(${e.sites.length})</span>`).join(', ')}</li>`).join('')||'<li class="muted">Aucun groupe d’enzymes compatibles dans ce document.</li>'}</ul></div></details>`;
}
/* La chaîne à liguer : le fragment gardé du vecteur, puis chaque pièce dans l'ordre. Pour les
   pièces laissées en « orientation automatique », on essaie les deux sens et on retient la
   combinaison qui ferme le plus de jonctions — au plus 16 essais, la liste étant bornée à 4. */
function rcChain(){
  const v=docById(TS.rc_v),va=cutFrom(v,TS.rc_va),vb=cutFrom(v,TS.rc_vb);
  if(!va||!vb)return{err:'Choisissez deux coupures pour le vecteur.'};
  const vf=arcs(v,va,vb);if(!vf.length)return{err:'Fragment de vecteur vide : vérifiez les coupures.'};
  const big=a=>a.reduce((m,x,i)=>x.seq.length>a[m].seq.length?i:m,0);
  const vk=TS.rc_vk!=null&&vf[+TS.rc_vk]?+TS.rc_vk:big(vf),V=vf[vk];
  const parts=[];
  for(const q of TS.rc_parts){const d=docById(q.doc),a=cutFrom(d,q.a),b=cutFrom(d,q.b),n=parts.length+1;
    if(!a||!b)return{err:`Choisissez deux coupures pour le fragment ${n}.`};
    const fs=arcs(d,a,b);if(!fs.length)return{err:`Fragment ${n} vide : vérifiez ses coupures.`};
    const k=q.k!=null&&fs[+q.k]?+q.k:fs.reduce((m,x,i)=>x.seq.length<fs[m].seq.length?i:m,0);
    parts.push({q,d,fs,k,F:fs[k]})}
  const auto=parts.map((p,i)=>i).filter(i=>(parts[i].q.or||'auto')==='auto').slice(0,4);
  const fixe=parts.map(p=>p.q.or==='rev'?1:0);
  let best=null;
  for(let m=0;m<(1<<auto.length);m++){
    const or=[...fixe];auto.forEach((i,b)=>or[i]=(m>>b)&1);
    const P=ligate([V,...parts.map((p,i)=>or[i]?flipFragment(p.F):p.F)]);
    const n=P.junctions.filter(j=>j.ok).length;
    if(!best||n>best.n){best={or,P,n};if(n===P.junctions.length)break}
  }
  return{v,V,vf,vk,parts,...best,ok:best.n===best.P.junctions.length};
}
// Les rivaux de la ligation : le squelette refermé sur lui-même, et l'insert retourné s'il est seul.
function rcVerif(c,cuts){
  const{V,parts,or,P}=c;
  const rivaux=[{nom:'vecteur religué',doc:{seq:V.seq,circular:true,features:[]}}];
  if(parts.length===1){
    const e=ligate([V,or[0]?parts[0].F:flipFragment(parts[0].F)]);
    if(e.junctions.every(j=>j.ok))rivaux.push({nom:'insert à l’envers',doc:{seq:e.seq,circular:true,features:[]}});
  }
  return verifHTML({seq:P.seq,circular:true,features:P.features},rivaux,cuts);
}
function rcCore(){
  const c=rcChain();
  if(c.err)return`<p class="muted">${esc(c.err)}</p>`;
  const{v,V,vf,vk,parts,P,or,ok}=c;
  const noms=['Vecteur',...parts.map((p,i)=>parts.length>1?`Fragment ${i+1}`:'Insert')];
  const tailles=[V.seq.length,...parts.map(p=>p.F.seq.length)];
  LAST.rc=ok&&{P,v,parts,or,tailles,noms};
  const radios=(k,a,sel)=>`<div class="radios">${a.map((f,i)=>`<label><input type="radio" name="${k}" value="${i}" data-k="${k}" data-live${i===sel?' checked':''}> ${fmt(f.seq.length)} pb <span class="muted">(${f.lab})</span></label>`).join('')}</div>`;
  if(TS.cl_tab==='mont'){
    const pc=(cls,nom,sub)=>`<div class="pc ${cls}"><b>${esc(trunc(nom,22))}</b><span>${sub}</span></div>`;
    const jn=j=>`<div class="jn"${j.ok?'':' style="color:var(--bad)"'} title="${esc(endTxt(j.a))} / ${esc(endTxt(j.b))}">${j.ok?'✓':'✗'}</div>`;
    let h=`<div class="asm">`+pc('v',v.name,`vecteur · ${fmt(V.seq.length)} pb`);
    parts.forEach((p,i)=>{h+=jn(P.junctions[i])+pc('',p.d.name,`${fmt(p.F.seq.length)} pb · ${or[i]?'antisens':'sens'}`)});
    h+=jn(P.junctions[P.junctions.length-1])+`<div class="pc v"><b>↺</b><span>refermé sur le vecteur</span></div></div>`;
    return h+`<div class="kv"><span>${parts.length} fragment${parts.length>1?'s':''} ligué${parts.length>1?'s':''}</span><span>Construit : <b>${fmt(P.seq.length)} pb</b></span><span>${ok?'Toutes les jonctions ferment':`<span class="bad">${P.junctions.length-c.n} jonction(s) incompatible(s)</span>`}</span></div>
    <div class="form two"><div class="field"><span class="lbl">Fragment du vecteur conservé${hint('Un plasmide coupé en deux points donne deux fragments : on garde en général le plus grand (le squelette) pour le vecteur.')}</span>${radios('rc_vk',vf,vk)}</div>
     ${parts.map((p,i)=>p.fs.length>1?`<div class="field"><span class="lbl">Fragment gardé — ${esc(trunc(p.d.name,20))}</span><div class="radios">${p.fs.map((f,k)=>`<label><input type="radio" name="rcp${i}k" value="${k}" data-rcp="${i}:k"${k===p.k?' checked':''}> ${fmt(f.seq.length)} pb <span class="muted">(${f.lab})</span></label>`).join('')}</div></div>`:'').join('')}</div>
    <p class="sub" style="margin:0">Les pièces sont liguées dans l’ordre des lignes. Passez à <b>Jonctions</b> pour le détail des extrémités et les enzymes compatibles, puis à <b>Produit</b> pour créer le construit.</p>`;
  }
  const cuts=[0];for(const t of tailles.slice(0,-1))cuts.push(cuts[cuts.length-1]+t);
  const ch=ok?frameCheck(P.seq,P.features,cuts):[];
  return`<div class="tscroll"><table class="t"><thead><tr><th>Jonction</th><th>Extrémité</th><th>Extrémité</th><th></th></tr></thead><tbody>${P.junctions.map((j,i)=>`<tr><td>${esc(noms[i])} → ${esc(noms[(i+1)%noms.length])}</td><td class="mono">${esc(endTxt(j.a))}</td><td class="mono">${esc(endTxt(j.b))}</td><td>${j.ok?'<span class="ok">compatibles</span>':'<span class="bad">incompatibles</span>'}</td></tr>`).join('')}</tbody></table></div>
  ${checkList(ch,'Cadre de lecture du construit')}
  ${CUT}${ok?`<div class="inline"><span>Construit : <b>${fmt(P.seq.length)} pb</b>, ${parts.length} fragment${parts.length>1?'s':''}</span><button class="btn primary" data-act="rc-make">Créer le construit</button></div>${rcVerif(c,cuts)}`:'<p class="bad" style="margin:0">Aucune combinaison d’orientations ne rend toutes les jonctions compatibles : changez d’enzymes, de fragment gardé, ou retirez une pièce.</p>'}`;
}
const GIB_PRESETS={hifi:{name:'NEBuilder HiFi (20–30 pb, Tm ≥ 48 °C)',ovmin:20,ovmax:30,tmov:48},gibson:{name:'Gibson Assembly (20–40 pb, Tm ≥ 50 °C)',ovmin:20,ovmax:40,tmov:50},
  infusion:{name:'In-Fusion (15 pb)',ovmin:15,ovmax:15,tmov:0},lic:{name:'LIC, T4 pol (12–15 nt)',ovmin:12,ovmax:15,tmov:0},
  slic:{name:'SLIC (25–30 pb)',ovmin:25,ovmax:30,tmov:0},cpec:{name:'CPEC (20–25 pb, Tm ≥ 55 °C)',ovmin:20,ovmax:25,tmov:55},custom:{name:'Personnalisée'}};
