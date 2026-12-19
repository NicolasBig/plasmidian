/* --- Clonage par chevauchement : Gibson, NEBuilder HiFi, In-Fusion, LIC --- */
function toolGib(){
  const v=docById(TS.gb_v),pcr=TS.gb_open==='pcr',L=v.seq.length;
  if(TS.gb_zdoc!==v.id||!TS.gb_z1){TS.gb_zdoc=v.id;TS.gb_z1='1';TS.gb_z2=String(L);TS.gb_src=''}
  const z1=zb(v,TS.gb_z1),z2=zb(v,TS.gb_z2);
  const cut=gibCut(v),vz=cut.err?null:cut;
  const src=(d,pre)=>{const ll=d.seq.length,o=[];
    if(d.sel)o.push([pre+'sel',`La sélection · ${range1(d.sel.start,d.sel.len,ll)}`,pre+'!sel','Tout sauf la sélection']);
    d.features.forEach((f,i)=>{if(!f.hidden)o.push([pre+'f'+i,`${trunc(f.name,26)} · ${range1(f.start,f.len,ll)}`,pre+'!f'+i,`Tout sauf ${trunc(f.name,22)}`])});
    return o};
  const vo=src(v,'v');
  return`<p class="sub">Vous montez le construit pièce par pièce : le plasmide qui donne le <b>vecteur</b> et la zone qui en servira de squelette, puis un ou plusieurs <b>fragments</b>, chacun pris sur le plasmide donneur de votre choix. L’application fournit le jeu d’amorces qui ouvre le vecteur et ceux qui amplifient les fragments, avec les chevauchements qui les font s’assembler dans l’ordre.</p>
  <fieldset class="fs"><legend>Vecteur</legend><div class="form two">${field('gb-v','Plasmide',`<select id="gb-v" data-k="gb_v" data-rerender>${docOptions(v.id)}</select>`)}
    ${field('gb-open','Ouverture',`<select id="gb-open" data-k="gb_open" data-rerender>${opt('enz','Par coupure (enzymes de restriction)',!pcr)}${opt('pcr','Par PCR (zone choisie, amplifiée)',pcr)}</select>`)}
    ${pcr?`${field('gb-mode','Les bornes désignent',`<select id="gb-mode" data-k="gb_mode" data-rerender>${opt('keep','la zone gardée comme vecteur',TS.gb_mode!=='drop')}${opt('drop','le segment à remplacer',TS.gb_mode==='drop')}</select>`)}
      ${field('gb-src',TS.gb_mode==='drop'?'Segment à remplacer':'Zone du vecteur',`<select id="gb-src" data-k="gb_src" data-rerender><option value=""${TS.gb_src?'':' selected'}>Bornes ci-dessous</option>${vo.length?`<optgroup label="${TS.gb_mode==='drop'?'Remplacer cette zone':'Prendre cette zone'}">${vo.map(x=>opt(x[0],x[1],TS.gb_src===x[0])).join('')}</optgroup><optgroup label="${TS.gb_mode==='drop'?'Remplacer tout sauf':'Prendre tout sauf'}">${vo.map(x=>opt(x[2],x[3],TS.gb_src===x[2])).join('')}</optgroup>`:''}</select>`)}
      ${field('gb-z1',TS.gb_mode==='drop'?'Première base remplacée':'Première base du vecteur',`<input id="gb-z1" type="number" min="1" max="${L}" data-k="gb_z1" data-live value="${z1}">`)}
      ${field('gb-z2',TS.gb_mode==='drop'?'Dernière base remplacée':'Dernière base du vecteur',`<input id="gb-z2" type="number" min="1" max="${L}" data-k="gb_z2" data-live value="${z2}">`)}
      <div class="field" style="grid-column:1/-1"><div class="inline"><button class="mini" data-act="gbv-seq" title="Ouvrir le vecteur dans la vue Séquence pour y choisir la zone avec les éléments, les enzymes et la traduction">Séquence…</button><button class="mini" data-act="gbv-take"${v.sel?'':' disabled'} title="${v.sel?`Prendre la sélection ${range1(v.sel.start,v.sel.len,L)}`:'Aucune sélection dans ce plasmide'}">Prendre la sélection</button></div></div>`
      :`${field('gb-va','Coupure amont',`<select id="gb-va" data-k="gb_va" data-live>${cutOptions(v,TS.gb_va,0)}</select>`)}${field('gb-vb','Coupure aval',`<select id="gb-vb" data-k="gb_vb" data-live>${cutOptions(v,TS.gb_vb,1)}</select>`)}`}</div></fieldset>
  <div class="lanes"><span class="lbl">Fragments, dans l’ordre du construit${hint('Un fragment par ligne : le plasmide donneur, la zone à amplifier et son orientation. Ils sont assemblés dans cet ordre après le squelette du vecteur, et chaque jonction reçoit son propre chevauchement. Le donneur peut être le vecteur lui-même : on déplace alors une région ailleurs dans le plasmide.')}</span>
   ${TS.gb_parts.map((q,i)=>{const d=docById(q.doc),dl=d.seq.length,[a1,a2]=zget(d,'gbp'+i);
     return`<div class="lane gb${q.r==='zone'?' z':''}"><b>${i+1}</b><select data-gbp="${i}:doc" aria-label="Plasmide donneur, fragment ${i+1}">${docOptions(d.id)}</select>
      <select data-gbp="${i}:r" aria-label="Zone, fragment ${i+1}">${opt('all','Séquence entière',q.r==='all')}${d.sel?opt('sel',`Sélection ${range1(d.sel.start,d.sel.len,dl)}`,q.r==='sel'):''}${opt('zone','Zone choisie sur la carte',q.r==='zone')}${d.features.some(f=>!f.hidden)?`<optgroup label="Élément annoté du donneur">${d.features.map((f,k)=>f.hidden?'':opt('f'+k,`${trunc(f.name,24)} · ${range1(f.start,f.len,dl)}`,false)).join('')}</optgroup>`:''}</select>
      ${q.r==='zone'?`<input type="number" min="1" max="${dl}" data-gbp="${i}:i1" value="${a1}" aria-label="Première base, fragment ${i+1}"><input type="number" min="1" max="${dl}" data-gbp="${i}:i2" value="${a2}" aria-label="Dernière base, fragment ${i+1}">`:''}
      <select data-gbp="${i}:flip" aria-label="Orientation, fragment ${i+1}">${opt('0','sens',q.flip!=='1')}${opt('1','antisens',q.flip==='1')}</select>
      <button class="mini" data-act="gb-seq" data-i="${i}" title="Ouvrir ce plasmide dans la vue Séquence pour y choisir la zone avec les éléments, les enzymes et la traduction">Séquence…</button>
      <button class="mini" data-act="gb-take" data-i="${i}"${d.sel?'':' disabled'} title="${d.sel?`Prendre la sélection ${range1(d.sel.start,d.sel.len,dl)} comme zone de ce fragment`:'Aucune sélection dans ce plasmide'}">Prendre la sélection</button>
      <button class="icon" data-act="gb-del" data-i="${i}" title="Retirer ce fragment" aria-label="Retirer le fragment ${i+1}"${TS.gb_parts.length<2?' disabled':''}>×</button></div>`}).join('')}
   <div><button class="mini" data-act="gb-add"${TS.gb_parts.length>=6?' disabled':''}>+ Ajouter un fragment</button></div></div>
  <div class="form">${field('gb-meth','Méthode',`<select id="gb-meth" data-k="gb_meth" data-rerender>${Object.entries(GIB_PRESETS).map(([k,x])=>opt(k,x.name,k===TS.gb_meth)).join('')}</select>`)}
   ${field('gb-ovmin','Chevauchement minimal (pb)',`<input id="gb-ovmin" type="number" min="10" max="60" data-k="gb_ovmin" data-live value="${esc(TS.gb_ovmin)}">`)}${field('gb-ovmax','Chevauchement maximal (pb)',`<input id="gb-ovmax" type="number" min="10" max="80" data-k="gb_ovmax" data-live value="${esc(TS.gb_ovmax)}">`)}
   ${field('gb-tmov','Tm minimale du chevauchement (°C)',`<input id="gb-tmov" type="number" min="0" max="75" data-k="gb_tmov" data-live value="${esc(TS.gb_tmov)}">`)}${field('gb-tm','Tm visée de la partie hybridée (°C)',`<input id="gb-tm" type="number" min="50" max="72" data-k="gb_tm" data-live value="${esc(TS.gb_tm)}">`)}
   ${field('gb-maxlen','Longueur maximale d’amorce (nt)',`<input id="gb-maxlen" type="number" min="30" max="200" data-k="gb_maxlen" data-live value="${esc(TS.gb_maxlen)}">`)}</div>
  <div id="toolmap">${cloneMap()}</div><div id="toolout" class="out"></div>`;
}
// Les cartes de la zone Montage, refaites depuis l'état : un changement de coupure les met à jour
// sans reconstruire le panneau, ce qui ferait perdre le champ de filtre et le focus.
function cloneMap(){
  if(TS.cl_tab!=='mont')return'';
  if(TS.cl_m==='gib'){const v=docById(TS.gb_v),pcr=TS.gb_open==='pcr',cut=gibCut(v);
    return gibMaps(v,{z1:zb(v,TS.gb_z1),z2:zb(v,TS.gb_z2),pcr,vz:cut.err?null:cut})}
  if(TS.cl_m==='rc')return rcMaps();
  if(TS.cl_m==='gg'&&TS.gg_mode==='design')return ggMaps();
  return'';
}
/* Les cartes du Golden Gate : le vecteur de destination, dont les deux sites définissent le
   squelette, puis chaque partie. Les parties se délimitent comme ailleurs ; le vecteur non,
   ses bornes venant des sites de l'enzyme. */
function ggMaps(){
  const v=docById(TS.gg_v),e=ggE(),n=TS.gg_parts.length;
  const pieces=[['v','Vecteur'],...TS.gg_parts.map((q,i)=>[String(i),n>1?`Partie ${i+1}`:'Partie'])];
  if(!pieces.some(x=>x[0]===TS.mt_tab))TS.mt_tab='v';
  const barre=`<div class="subtabs piece" role="tablist" aria-label="Pièces du montage">${pieces.map(([k,lab])=>`<button role="tab" data-act="mttab" data-mttab="${k}" aria-selected="${k===TS.mt_tab}">${esc(lab)}</button>`).join('')}</div>`;
  if(TS.mt_tab==='v'){let b=null;try{b=ggBackbone(v,e)}catch{}
    if(!b)return barre+`<p class="sub">Le vecteur doit porter deux sites ${esc(e.name)} pour donner un squelette.</p>`;
    const L=v.seq.length,a=cpos(b.from,L);
    return barre+zonePick(v,a+1,((a+b.seq.length-1)%L)+1,'gg_v',`Vecteur de destination — squelette obtenu entre les deux sites ${esc(e.name)}`,true)}
  const i=+TS.mt_tab,q=TS.gg_parts[i];if(!q)return barre;
  const d=docById(q.doc),dl=d.seq.length,nom=n>1?`Partie ${i+1}`:'Partie';
  const[b1,b2]=q.r==='zone'?zget(d,'ggp'+i):(q.r==='sel'&&d.sel?[d.sel.start+1,(d.sel.start+d.sel.len-1)%dl+1]:[1,dl]);
  return barre+zonePick(d,b1,b2,'ggp'+i,`${nom} — ${q.r==='all'?'toute la séquence pour l’instant : ':''}glissez sur la carte ou la séquence, ou cliquez un élément, pour choisir la zone${q.flip==='1'?' · antisens dans le construit':''}`,false);
}
/* Les cartes de la restriction. Les bornes viennent des coupures, pas du glisser : on ne tire
   donc pas dessus, mais on y voit ce que les deux coupures retiennent — et le zoom permet
   d'aller vérifier une jonction à la base près. */
function rcMaps(){
  const c=rcChain();
  if(c.err)return`<p class="sub">${esc(c.err)}</p>`;
  const n=c.parts.length;
  const pieces=[['v','Vecteur'],...c.parts.map((q,i)=>[String(i),n>1?`Fragment ${i+1}`:'Insert'])];
  if(!pieces.some(x=>x[0]===TS.mt_tab))TS.mt_tab='v';
  const barre=`<div class="subtabs piece" role="tablist" aria-label="Pièces du montage">${pieces.map(([k,lab])=>`<button role="tab" data-act="mttab" data-mttab="${k}" aria-selected="${k===TS.mt_tab}">${esc(lab)}</button>`).join('')}</div>`;
  const vue=(d,F,lab,key)=>{const L=d.seq.length,a=cpos(F.from,L),b=(a+F.seq.length-1)%L;
    return zonePick(d,a+1,b+1,key,lab,true)};
  if(TS.mt_tab==='v')return barre+vue(c.v,c.V,(PREF.lang==='en'?`Vector — fragment kept between ${esc(cutName(TS.rc_va))} and ${esc(cutName(TS.rc_vb))}`:`Vecteur — fragment gardé entre ${esc(cutName(TS.rc_va))} et ${esc(cutName(TS.rc_vb))}`),'rc_v');
  const i=+TS.mt_tab,q=c.parts[i];if(!q)return barre;
  return barre+vue(q.d,q.F,`${n>1?`Fragment ${i+1}`:'Insert'} — ${esc(cutName(q.q.a))} → ${esc(cutName(q.q.b))}${c.or[i]?', antisens dans le construit':''}`,'rc_p'+i);
}
// Les cartes de droite : le vecteur, puis un fragment par ligne. Interactives quand la zone se
// choisit à la main, simple illustration sinon.
function gibMaps(v,o){
  const L=v.seq.length,n=TS.gb_parts.length;
  // Une pièce à la fois, et en grand : empiler cinq cartes côte à côte ne se lit plus.
  const pieces=[['v','Vecteur'],...TS.gb_parts.map((q,i)=>[String(i),n>1?`Insert ${i+1}`:'Insert'])];
  if(!pieces.some(x=>x[0]===TS.mt_tab))TS.mt_tab='v';
  const barre=`<div class="subtabs piece" role="tablist" aria-label="Pièces du montage">${pieces.map(([k,lab])=>`<button role="tab" data-act="mttab" data-mttab="${k}" aria-selected="${k===TS.mt_tab}">${esc(lab)}</button>`).join('')}</div>`;
  if(TS.mt_tab==='v')return barre+(o.pcr
    ?zonePick(v,o.z1,o.z2,'gb_z',TS.gb_mode==='drop'
      ?'Vecteur — la zone en clair est le segment remplacé : il n’est pas amplifié, et l’insert prend sa place. Glissez sur la carte ou la séquence pour le choisir'
      :'Vecteur — la zone en clair sert de squelette ; le reste n’est pas amplifié, donc retiré du construit. Glissez sur la carte ou la séquence pour la choisir',false,'#gb-z')
    :(o.vz?zonePick(v,(o.vz.b%L)+1,o.vz.a===0?L:o.vz.a,'','Vecteur — squelette obtenu entre les deux coupures choisies',true):'<p class="sub">Choisissez les deux coupures du vecteur.</p>'));
  const i=+TS.mt_tab,q=TS.gb_parts[i],d=docById(q.doc),dl=d.seq.length,nom=n>1?`Insert ${i+1}`:'Insert';
  const[b1,b2]=q.r==='zone'?zget(d,'gbp'+i):(q.r==='sel'&&d.sel?[d.sel.start+1,(d.sel.start+d.sel.len-1)%dl+1]:[1,dl]);
  return barre+zonePick(d,b1,b2,'gbp'+i,`${nom} — ${q.r==='all'?'toute la séquence du donneur pour l’instant : ':''}glissez sur la carte ou la séquence, ou cliquez un élément, pour choisir la zone à amplifier`,false,`[data-gbp="${i}:i`);
}
// La zone de chaque fragment, telle qu'elle sera amplifiée.
function gibReg(q){
  const d=docById(q.doc),L=d.seq.length;
  if(q.r==='sel'&&d.sel)return{doc:d,start:d.sel.start,len:d.sel.len,flip:q.flip==='1'};
  if(q.r==='zone'){const[a,b]=zget(d,'gbp'+TS.gb_parts.indexOf(q));
    return{doc:d,start:a-1,len:d.circular?clen(a,b,L)+1:Math.max(1,b-a+1),flip:q.flip==='1'}}
  return{doc:d,start:0,len:L,flip:q.flip==='1'};
}
function gibCut(v){
  const L=v.seq.length;
  if(TS.gb_open!=='pcr'){const a=cutFrom(v,TS.gb_va),b=cutFrom(v,TS.gb_vb);
    return a&&b?{a:a.t,b:b.t}:{err:'Choisissez où ouvrir le vecteur.'}}
  const z1=zb(v,TS.gb_z1),z2=zb(v,TS.gb_z2),len=clen(z1,z2,L)+1;
  // les deux bornes désignent soit le squelette gardé, soit le segment remplacé : c'est le
  // complément l'un de l'autre, et on raisonne plus naturellement dans un sens ou dans l'autre
  const drop=TS.gb_mode==='drop';
  const blen=drop?L-len:len;
  if(blen<100)return{err:drop
    ?`Il ne resterait que ${fmt(blen)} pb de vecteur : le segment remplacé est presque tout le plasmide.`
    :`La zone choisie ne fait que ${fmt(blen)} pb : trop court pour servir de vecteur.`};
  if(drop)return{a:z1-1,b:z2%L,blen,zone:[z2%L+1,cpos(z1-2,L)+1],drop:len,repl:[z1,z2]};
  return{a:z2%L,b:z1-1,blen,zone:[z1,z2],drop:L-blen};
}
/* Le montage, dans l'ordre du construit : le squelette du vecteur, puis chaque fragment, avec
   entre eux le chevauchement qui les soude. La dernière jonction referme sur le squelette. */
// Les contrôles d'un assemblage, tels qu'ils s'affichent : ce qui bloque d'abord, puis ce qui
// mérite un regard, puis ce qui est confirmé.
/* La vérification au labo, dans la zone Produit : par quelle digestion et par quelle PCR de
   colonie on reconnaîtra le bon clone. Le calcul balaie toutes les enzymes à site long, il est
   donc gardé en mémoire tant que le construit ne change pas. */
function verifHTML(bon,rivaux,cuts){
  const cle=bon.seq.length+':'+bon.seq.slice(0,60)+':'+rivaux.map(r=>r.doc.seq.length).join(',');
  if(!LAST.verif||LAST.verif.cle!==cle){
    const t0=performance.now();
    const enz=ENZYMES.filter(e=>e.site.length>=6&&!isIIS(e));
    LAST.verif={cle,dd:diagDigest(bon,rivaux,enz,{}),sc:screenPrimers(bon,cuts,{}),ms:Math.round(performance.now()-t0)};
  }
  const{dd,sc}=LAST.verif;
  const bandes=a=>a.map(x=>fmt(x)).join(' + ');
  const dig=dd.length
    ?`<div class="tscroll"><table class="t"><thead><tr><th>Enzyme</th><th>Construit attendu</th>${rivaux.map(r=>`<th>${esc(r.nom)}</th>`).join('')}</tr></thead><tbody>
       ${dd.map(x=>`<tr><td><button class="mini" data-act="diag2gel" data-enz="${esc(x.name)}" title="Déposer ces profils sur le gel simulé">${esc(x.name)}</button> <span class="muted">${esc(x.site)}</span>${x.aussi?` <span class="muted">ou ${x.aussi.slice(0,3).map(esc).join(', ')}</span>`:''}</td><td class="mono">${bandes(x.bandes)}</td>${x.rivaux.map(r=>`<td class="mono muted">${bandes(r.bandes)}</td>`).join('')}</tr>`).join('')}
      </tbody></table></div>
      <p class="sub" style="margin:0">Cliquez une enzyme pour déposer les trois profils sur le gel simulé, côte à côte. Tailles en pb. Chaque enzyme listée coupe les trois plasmides et laisse un profil séparable à l’œil : nombre de bandes différent, ou au moins une bande écartée de 100 pb et de 12 %. Les enzymes qui ne couperaient pas l’un des rivaux sont écartées : un plasmide non coupé migre de façon trompeuse.</p>`
    :`<p class="sub" style="margin:0">Aucune enzyme unique ne sépare proprement ces plasmides : passez par la PCR de colonie ci-dessous, ou par le séquençage.</p>`;
  const crib=sc.length
    ?`<div class="tscroll"><table class="t"><thead><tr><th>Jonction</th><th>Amorce F</th><th>Amorce R</th><th>Produit</th></tr></thead><tbody>
       ${sc.map((x,i)=>`<tr><td>position ${fmt(x.at||bon.seq.length)}</td><td class="pseq">${x.f.seq}</td><td class="pseq">${x.r.seq}</td><td>${fmt(x.size)} pb</td></tr>`).join('')}
      </tbody></table></div>
      <p class="sub" style="margin:0">Chaque couple enjambe une jonction : sur une colonie qui porte le bon construit il donne la bande annoncée, sur un vecteur religué l’une des deux amorces n’a pas de site et il ne donne rien du tout.</p>`
    :`<p class="sub" style="margin:0">Aucun couple satisfaisant n’a été trouvé autour des jonctions : élargissez la fenêtre avec l’outil Amorces, ou vérifiez par digestion.</p>`;
  return`<details class="box"><summary>Vérifier le construit au labo</summary>
   <h4 style="margin:8px 0 4px;font:600 12.5px var(--ui)">Digestion diagnostique</h4>${dig}
   <h4 style="margin:12px 0 4px;font:600 12.5px var(--ui)">PCR de colonie</h4>${crib}</details>`;
}
function checkList(items,titre){
  // rien à dire se dit aussi : un silence ne distingue pas « tout va bien » de « pas encore vérifié »
  if(!items.length)return`<p class="sub" style="margin:0">${esc(titre)} : <span class="ok">rien ne bloque</span>.</p>`;
  const ord=x=>x.bad?0:x.ok?2:1;
  const l=[...items].sort((a,b)=>ord(a)-ord(b));
  return`<details class="box" open><summary>${esc(titre)} · ${l.filter(x=>x.bad).length?`<span class="bad">${l.filter(x=>x.bad).length} à corriger</span>`:'<span class="ok">rien ne bloque</span>'}</summary>
   <ul class="chk">${l.map(x=>`<li class="${x.bad?'bad':x.ok?'ok':'warn'}">${x.bad?'✗':x.ok?'✓':'!'} ${esc(x.msg)}</li>`).join('')}</ul></details>`;
}
// Les contrôles d'un assemblage par chevauchement : fidélité des jonctions et cadre de lecture.
function gibChecks(g){
  const cuts=[0,...g.parts.map(x=>x.off)];
  return[...gibCheck(g.junctions,g.seq),...frameCheck(g.seq,g.features,cuts)];
}
function asmHTML(g,cut,v,tmOv){
  const pc=(cls,nom,sub)=>`<div class="pc ${cls}"><b>${esc(trunc(nom,22))}</b><span>${sub}</span></div>`;
  const jn=j=>`<div class="jn"${tmOv&&j.tm<tmOv?' style="color:var(--bad)"':''} title="Chevauchement ${esc(j.amont)} → ${esc(j.aval)} : ${j.ov} pb, Tm ${Math.round(j.tm)} °C">${j.ov}<br>pb</div>`;
  let h=`<div class="asm">`+pc('v',v.name,`squelette · ${fmt(g.blen)} pb`);
  g.parts.forEach((x,i)=>{h+=jn(g.junctions[i])+pc('',x.name,`${fmt(x.len)} pb · ${x.flip?'antisens':'sens'}`)});
  h+=jn(g.junctions[g.junctions.length-1])+`<div class="pc v"><b>↺</b><span>refermé sur le vecteur</span></div></div>`;
  const noms=[...new Set(g.parts.map(x=>x.name))];
  const ch=gibChecks(g),nb=ch.filter(x=>x.bad).length;
  return h+`<div class="kv"><span>${g.parts.length} fragment${g.parts.length>1?'s':''} sur ${noms.length} plasmide${noms.length>1?'s':''} donneur${noms.length>1?'s':''}</span>${nb?`<span class="bad">${nb} point${nb>1?'s':''} à corriger</span>`:'<span class="ok">contrôles passés</span>'}<span>Construit : <b>${fmt(g.seq.length)} pb</b></span><span>Chevauchements : ${g.junctions.map(j=>j.ov).join(' / ')} pb</span></div>
  <p class="sub" style="margin:0">${TS.gb_open==='pcr'?`Le squelette est amplifié par PCR entre les bases ${fmt(cut.zone[0])} et ${fmt(cut.zone[1])}${cut.drop?` : les ${fmt(cut.drop)} pb restantes ne sont pas amplifiées, donc absentes du construit`:''}.`:`Le vecteur est ouvert par digestion entre ${esc(cutName(TS.gb_va))} et ${esc(cutName(TS.gb_vb))}.`} Chaque fragment est amplifié avec une queue homologue à la pièce qui le précède ; passez à <b>Amorces</b> pour les séquences à commander, puis à <b>Produit</b> pour créer le construit.</p>`;
}
// Les plasmides auxquels on compare le bon construit : le vecteur religué sur lui-même, et,
// quand il n'y a qu'un fragment, le même construit avec l'insert retourné.
function gibVerif(g,v,cut,regs,o){
  const rivaux=[{nom:'vecteur religué',doc:{seq:g.backbone,circular:true,features:[]}}];
  if(regs.length===1){
    const e=gibsonMulti(v,cut.a,cut.b,[{...regs[0],flip:!regs[0].flip}],{ovMin:o.ovMin,ovMax:o.ovMax,tmOv:o.tmOv,tm:o.tt,pcr:o.pcr});
    rivaux.push({nom:'insert à l’envers',doc:{seq:e.seq,circular:true,features:[]}});
  }
  return verifHTML({seq:g.seq,circular:true,features:g.features},rivaux,[0,...g.parts.map(x=>x.off)]);
}
function gibOut(){
  const v=docById(TS.gb_v),cut=gibCut(v);
  if(cut.err)return`<p class="muted">${esc(cut.err)}</p>`;
  const regs=TS.gb_parts.map(gibReg);
  const ovMin=Math.max(10,Math.min(60,+TS.gb_ovmin||20)),ovMax=Math.max(ovMin,Math.min(80,+TS.gb_ovmax||30)),tmOv=Math.max(0,+TS.gb_tmov||0),tt=Math.max(50,Math.min(72,+TS.gb_tm||60)),maxLen=+TS.gb_maxlen||60;
  const pcr=TS.gb_open==='pcr';
  const g=gibsonMulti(v,cut.a,cut.b,regs,{ovMin,ovMax,tmOv,tm:tt,pcr});
  LAST.gib={g,v,cut,regs};
  if(TS.cl_tab==='mont')return asmHTML(g,cut,v,tmOv);
  const longues=g.primers.filter(x=>x.seq.length>maxLen);
  const faibles=tmOv?g.junctions.filter(j=>j.tm<tmOv):[];
  const ligne=(nom,seq,queue,tmh,k)=>`<tr><td>${nom}</td><td class="pseq">${queue?`<i>${seq.slice(0,queue).toLowerCase()}</i>`:''}${seq.slice(queue)}</td><td${seq.length>maxLen?' class="bad"':''}>${seq.length}</td><td>${Math.round(tmh)} °C (${k} nt)</td></tr>`;
  const rows=(pcr?ligne('Vecteur F',g.pcrF,0,g.tmVF,g.kvf)+ligne('Vecteur R',g.pcrR,0,g.tmVR,g.kvr):'')
    +g.parts.map((x,k)=>ligne(x.nom+' F',x.fwd,x.ovUp,x.tmF,x.kf)+ligne(x.nom+' R',x.rev,k===g.parts.length-1?g.ovDown:0,x.tmR,x.kr)).join('');
  return`<div class="tscroll"><table class="t"><thead><tr><th>Amorce</th><th>Séquence 5′→3′ (chevauchement en minuscules)</th><th>Long.</th><th>Tm hybridée</th></tr></thead><tbody>${rows}</tbody></table></div>
  <div class="tscroll"><table class="t"><thead><tr><th>Jonction</th><th>Chevauchement</th><th>Long.</th><th>Tm</th></tr></thead><tbody>
   ${g.junctions.map(j=>`<tr><td>${esc(trunc(j.amont,22))} → ${esc(trunc(j.aval,22))}</td><td class="pseq">${j.seq}</td><td>${j.ov} pb</td><td${tmOv&&j.tm<tmOv?' class="bad"':''}>${Math.round(j.tm)} °C</td></tr>`).join('')}
  </tbody></table></div>
  <div class="kv"><span>Fragments : <b>${g.parts.length}</b></span><span>Squelette : <b>${fmt(g.blen)} pb</b></span><span>Construit : <b>${fmt(g.seq.length)} pb</b></span></div>
  ${longues.length?`<p class="bad" style="margin:0">${longues.length===1?'Une amorce dépasse':`${longues.length} amorces dépassent`} ${maxLen} nt (${longues.map(x=>esc(x.name)).join(', ')}) : réduisez le chevauchement ou la Tm visée, ou vérifiez que votre fournisseur accepte cette longueur.</p>`:''}
  ${faibles.length?`<p class="bad" style="margin:0">${faibles.length===1?'Une jonction est':`${faibles.length} jonctions sont`} sous la Tm minimale de chevauchement (${fmt(tmOv)} °C) : allongez le chevauchement maximal, ou déplacez la borne vers une région plus riche en G et C.</p>`:''}
  ${checkList(gibChecks(g),'Contrôles de l’assemblage')}
  ${pcr?`<p class="sub" style="margin:0">« Vecteur F » et « Vecteur R » amplifient la zone ${fmt(cut.zone[0])}–${fmt(cut.zone[1])} du plasmide, soit ${fmt(cut.blen)} pb${cut.drop?` ; les ${fmt(cut.drop)} pb ${cut.repl?`du segment ${fmt(cut.repl[0])}–${fmt(cut.repl[1])}`:'restantes'} ne sont pas amplifiées, donc absentes du construit`:''}. Polymérase haute fidélité, puis digestion du produit par DpnI pour éliminer la matrice plasmidique avant l’assemblage.</p>`:''}
  <div class="inline"><button class="btn" data-act="gib-copy">Copier les amorces</button></div>
  ${CUT}<div class="inline"><button class="btn primary" data-act="gib-make">Créer le construit</button></div>
  ${gibVerif(g,v,cut,regs,{ovMin,ovMax,tmOv,tt,pcr})}${previewHTML(PROD.gib())}`;
}
const GG_HELP=`<b>Comment l’assemblage est conçu</b>
<p><b>Vecteur de destination.</b> Ses deux sites partent avec la cassette à remplacer : après digestion, le squelette garde deux extrémités cohésives. La première partie doit commencer par l’extrémité amont, la dernière finir par l’extrémité aval.</p>
<p><b>Amorces, de 5′ en 3′.</b> Bases d’appui (l’enzyme coupe mal tout près d’une extrémité), site de l’enzyme, espaceur jusqu’au point de coupure, extrémité cohésive, puis la partie qui s’hybride à la matrice (18 à 40 nt, la plus courte qui atteint la Tm visée).</p>
<p><b>Sans cicatrice.</b> Chaque extrémité interne est prise dans la séquence elle-même, jusqu’à ${GG_WIN} pb de part et d’autre de la jonction : le construit est exactement le squelette suivi des parties, sans base ajoutée. Le nombre affiché après l’extrémité donne sa position par rapport à la jonction (0 : premières bases de la partie suivante ; −4 : dernières bases de la précédente).</p>
<p><b>Choix par défaut et contrôles de fidélité.</b></p>
<ul><li>Pas d’extrémité palindromique : la pièce se liguerait à elle-même.</li><li>Toutes les extrémités différentes entre elles et de leur complément inverse.</li><li>Au moins deux bases de différence entre deux extrémités, complément compris.</li><li>Au moins un G ou un C.</li><li>À égalité, l’extrémité la plus proche de la jonction.</li></ul>
<p>Ces règles sont simplifiées. Pour plus d’une dizaine de pièces, appuyez-vous sur les données publiées de fidélité de ligation (Potapov et al., 2018).</p>
<p><b>Sites internes.</b> Un site de l’enzyme dans une partie la fait recouper pendant la réaction : supprimez-le d’abord par une mutation silencieuse (outil Mutagenèse).</p>
<p><b>Simulation.</b> Chaque document coché est digéré ; seules les pièces sans site restent (les autres sont recoupées pendant la réaction). Les pièces sont enchaînées à partir du squelette du vecteur, dans un sens ou dans l’autre, tant que les extrémités correspondent.</p>`;
const GG_HELP_EN=`<b>How the assembly is designed</b>
<p><b>Destination vector.</b> Its two sites leave with the cassette being replaced: after digestion the backbone keeps two sticky ends. The first part must begin with the upstream end, the last one finish with the downstream end.</p>
<p><b>Primers, 5′ to 3′.</b> Padding bases (the enzyme cuts a site poorly right at an end), enzyme site, spacer up to the cut point, sticky end, then the part that anneals to the template (18 to 40 nt, the shortest that reaches the target Tm).</p>
<p><b>Scarless.</b> Each internal end is taken from the sequence itself, within ${GG_WIN} bp either side of the junction: the construct is exactly the backbone followed by the parts, with no base added. The number shown after the end gives its position relative to the junction (0: first bases of the next part; −4: last bases of the previous one).</p>
<p><b>Defaults and fidelity checks.</b></p>
<ul><li>No palindromic end: the piece would ligate to itself.</li><li>All ends different from one another and from their reverse complement.</li><li>At least two bases of difference between any two ends, complement included.</li><li>At least one G or C.</li><li>All else equal, the end closest to the junction.</li></ul>
<p>These rules are simplified. Beyond about ten pieces, rely on the published ligation fidelity data (Potapov et al., 2018).</p>
<p><b>Internal sites.</b> An enzyme site inside a part makes it get cut again during the reaction: remove it first with a silent mutation (Mutagenesis tool).</p>
<p><b>Simulation.</b> Each ticked document is digested; only the pieces without a site remain (the others are cut again during the reaction). The pieces are chained from the vector backbone, one way or the other, as long as the ends match.</p>`;
const ggEnz=()=>ENZYMES.filter(e=>e.c>=e.site.length&&e.c2-e.c>=3);
const ggE=()=>ggEnz().find(e=>e.name===TS.gg_e)||ENZYMES.find(e=>e.name==='BsaI');
// parties orientées, telles qu'elles seront dans le construit
// la zone d'une partie : séquence entière, sélection, ou bornes choisies à la main
function ggReg(p,d){
  const L=d.seq.length;
  if(p.r==='sel'&&d.sel)return{start:d.sel.start,len:d.sel.len};
  if(p.r==='zone'){const a=zb(d,p.i1),b=zb(d,p.i2);
    return d.circular?{start:a-1,len:clen(a,b,L)+1}:{start:a-1,len:Math.max(1,b-a+1)}}
  return{start:0,len:L};
}
function ggParts(){
  return TS.gg_parts.map(p=>{const d=docById(p.doc),r=ggReg(p,d),fl=p.flip==='1';
    let seq=region(d.seq,r.start,r.len),features=subFeatures(d.features,d.seq.length,r.start,r.len);
    if(fl){seq=revcomp(seq);features=features.map(x=>({...x,start:r.len-x.start-x.len,dir:-x.dir}))}
    return{name:d.name,seq,features,flip:fl,doc:d,r}});
}
