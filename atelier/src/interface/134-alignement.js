/* --- Atelier Alignement et recherche de type BLAST --- */
function toolAln(){
  const md=!S||TS.al_mode==='multi'?'multi':TS.al_mode==='find'?'find':'ref';
  const head=`<div class="field"><span class="lbl">Mode${hint('Sur une référence : compare des lectures ou des séquences entières à une séquence choisie, base par base. Entre elles : aligne une famille de séquences, ADN ou protéines, sans référence. Recherche : retrouve les régions semblables à une courte séquence dans tous les documents cochés, comme un BLAST local.')}</span>
   <div class="radios">${[['ref','Aligner sur une référence'],['multi','Aligner plusieurs séquences entre elles'],['find','Rechercher une séquence (type BLAST)']].map(([v,l])=>`<label><input type="radio" name="al_mode" value="${v}" data-k="al_mode" data-rerender${md===v?' checked':''}${!S&&v!=='multi'?' disabled':''}> ${l}</label>`).join('')}</div></div>`;
  if(md==='multi')return head+toolAlnMulti();
  if(md==='find')return head+toolFind();
  return head+toolAlnRef();
}
function toolFind(){
  const src=TS.fd_src==='sel'&&S.sel?'sel':TS.fd_src==='doc'?'doc':'paste';
  return`<p class="sub">Retrouve les régions semblables à une séquence dans les documents cochés, sur les deux brins : graines exactes puis extension sans trou, le principe de BLAST. La recherche se fait sur vos seules séquences ouvertes, jamais sur une banque.</p>
  <div class="form">${field('fd-src','Séquence cherchée',`<select id="fd-src" data-k="fd_src" data-rerender>${opt('paste','Coller une séquence',src==='paste')}${S.sel?opt('sel',`Sélection ${range1(S.sel.start,S.sel.len)} (${fmt(S.sel.len)} pb)`,src==='sel'):''}${opt('doc','Un document ouvert',src==='doc')}</select>`)}
   ${src==='doc'?field('fd-doc','Document',`<select id="fd-doc" data-k="fd_doc" data-live>${docOptions(TS.fd_doc)}</select>`):''}
   ${field('fd-k','Longueur de graine',`<select id="fd-k" data-k="fd_k" data-live>${[8,11,15,20].map(n=>opt(n,n+' bases'+(n===11?' (par défaut)':n===8?' (plus sensible)':n>=15?' (plus rapide)':''),n===+(TS.fd_k||11))).join('')}</select>`)}
   ${field('fd-min','Score minimal',`<input id="fd-min" type="number" min="12" max="2000" data-k="fd_min" data-live value="${esc(TS.fd_min||'24')}">`)}</div>
  ${src==='paste'?field('fd-txt','Séquence (brute ou FASTA)',`<textarea id="fd-txt" data-k="fd_txt" data-live rows="3" spellcheck="false" placeholder="ACGT… ou >nom">${esc(TS.fd_txt||'')}</textarea>`):''}
  <div class="field"><span class="lbl">Chercher dans</span>
   <div class="radios col">${DOCS.map(d=>`<label><input type="checkbox" data-fds="${d.id}"${(TS.fd_scan||[]).includes(d.id)?' checked':''}> ${esc(d.name)} <span class="muted">(${fmt(d.seq.length)} pb)</span></label>`).join('')}</div></div>
  <div class="inline"><button class="btn" data-act="fd-copy">Copier la requête pour un BLAST en ligne</button><a class="btn" href="https://blast.ncbi.nlm.nih.gov/Blast.cgi" target="_blank" rel="noopener noreferrer">Ouvrir BLAST (NCBI)</a></div>
  <div id="toolout" class="out"></div>`;
}
function findQuery(){
  const src=TS.fd_src==='sel'&&S.sel?'sel':TS.fd_src==='doc'?'doc':'paste';
  if(src==='sel')return{seq:region(S.seq,S.sel.start,S.sel.len),name:`sélection ${range1(S.sel.start,S.sel.len)}`};
  if(src==='doc'){const d=docById(TS.fd_doc);return{seq:d.seq,name:d.name}}
  const t=(TS.fd_txt||'').trim();if(!t)return null;
  try{const d=parseText(t,'requête');return{seq:d.seq,name:d.name}}catch{return{seq:t.toUpperCase().replace(/[^ACGT]/g,''),name:'requête'}}
}
function findOut(){
  const q=findQuery();if(!q||!q.seq)return'<p class="muted" style="margin:0">Collez une séquence, ou choisissez une sélection ou un document.</p>';
  const subs=(TS.fd_scan||[]).map(id=>DOCS.find(d=>d.id===id)).filter(Boolean);
  if(!subs.length)return'<p class="muted" style="margin:0">Cochez au moins un document où chercher.</p>';
  const r=blastSearch(q.seq,subs,{k:+(TS.fd_k||11),minScore:Math.max(12,+TS.fd_min||24)});LAST.fd={r,q};
  if(!r.hits.length)return`<p class="bad" style="margin:0">Aucune région semblable à « ${esc(trunc(q.name,30))} » (${fmt(q.seq.length)} pb) dans les documents cochés, à ce score minimal.</p>`;
  const rows=r.hits.map((x,i)=>{const d=DOCS.find(y=>y.id===x.id),fs=d?d.features.filter(f=>{const L=d.seq.length;return cdans(x.start,f.start,f.len,L)||cdans(f.start,x.start,x.len,L)}).slice(0,3):[];
    return`<tr${i===+TS.fd_pick?' class="on"':''}><td><button class="link" data-act="fd-go" data-hi="${i}">${i+1}</button></td><td>${esc(trunc(x.doc,22))}</td>
    <td class="mono">${range1(x.start,x.len,d?d.seq.length:x.len)}</td><td class="c">${x.strand>0?'+':'−'}</td>
    <td class="mono">${fmt(x.qs+1)}–${fmt(x.qe)}</td><td class="num">${pct(x.len/r.qlen)}</td><td class="num${x.ident<.9?' warn':''}">${pct(x.ident)}</td>
    <td class="num">${fmt(x.score)}</td><td class="num">${x.e<1e-3?x.e.toExponential(0).replace('e','e'):n1(x.e)}</td>
    <td>${fs.map(f=>esc(trunc(f.name,18))).join(', ')||'<span class="muted">–</span>'}</td></tr>`}).join('');
  return`<div class="kv"><span>Requête : <b>${esc(trunc(q.name,30))}</b>, ${fmt(r.qlen)} pb</span><span>${fmt(r.hits.length)} région${r.hits.length>1?'s':''} retenue${r.hits.length>1?'s':''}</span><span>graine de ${r.k} bases</span></div>
  <div class="tscroll"><table class="t"><thead><tr><th>#</th><th>Document</th><th>Région</th><th>Brin</th><th>Dans la requête</th><th>Couverture</th><th>Identité</th><th>Score${hint('+2 par base identique, −3 par différence, sans trou. C’est le score brut, comme dans BLAST.')}</th><th>E${hint('Nombre de régions aussi bonnes attendues par hasard dans ce que vous avez cherché (Karlin et Altschul). Plus c’est petit, plus c’est significatif. Calculé sur vos seuls documents, pas sur une banque.')}</th><th>Éléments touchés</th></tr></thead><tbody>${rows}</tbody></table></div>
  <p class="sub" style="margin:0">Cliquez un numéro pour ouvrir la région dans son document. Pour chercher dans une banque, copiez la requête et utilisez BLAST du NCBI : le logiciel n’envoie rien de lui-même.</p>`;
}
function toolAlnRef(){
  const ref=docById(TS.al_ref),others=DOCS.filter(d=>d!==ref);
  return`<p class="sub">Choisissez la séquence de référence, puis cochez celles à aligner dessus : lectures de séquençage (.ab1, FASTA), autres documents ouverts ou séquence collée. Alignement local ; les deux brins sont testés et les différences sont traduites dans les CDS de la référence.</p>
  <div class="form">${field('al-ref','Séquence de référence',`<select id="al-ref" data-k="al_ref" data-rerender>${docOptions(ref.id)}</select>`)}</div>
  <div class="field"><span class="lbl">Séquences à aligner${hint('Cochez une ou plusieurs séquences ouvertes. « Ouvrir d’autres séquences » ajoute des fichiers (.ab1, FASTA, GenBank, .dna), cochés d’office.')}</span>
   ${others.length?`<div class="radios col">${others.map(d=>`<label><input type="checkbox" data-alq="${d.id}"${TS.al_qs.includes(d.id)?' checked':''}> ${esc(d.name)} <span class="muted">(${fmt(d.seq.length)} pb${d.read?', lecture':''})</span></label>`).join('')}</div>`:'<p class="muted" style="margin:0">Aucune autre séquence ouverte.</p>'}
   <div class="radios"><label><input type="checkbox" data-alpaste${TS.al_paste?' checked':''}> Coller une séquence</label></div></div>
  ${TS.al_paste?field('al-t','Séquence collée (FASTA ou brute)',`<textarea id="al-t" data-k="al_txt" rows="4" spellcheck="false">${esc(TS.al_txt||'')}</textarea>`):''}
  <div class="inline"><label class="btn" for="file">Ouvrir d’autres séquences…</label><button class="btn primary" data-act="aln-run">Aligner</button></div><div id="toolout" class="out"></div>`;
}
// le résultat affiché et sa grille ; null si la référence a été fermée ou modifiée depuis
function alnCur(){const R=TS.al_res;if(R?.kind==='multi')return TS.al_mode==='multi'?{R,ref:R.ref,M:R.msa}:null;if(TS.al_mode==='multi')return null;const ref=R&&DOCS.find(d=>d.id===R.refId);return ref&&R.msa.n&&ref.seq===R.seq?{R,ref,M:R.msa}:null}
// lignes de la grille : 'r' la référence, 'c' le consensus, un nombre pour une séquence de R.list
function alnRows({R,ref,M}){return[{id:'r',name:ref.name,w:M.ref},{id:'c',name:'Consensus',w:M.cons},...M.ids.map((k,i)=>({id:String(k),name:R.list[k].qname,w:M.rows[i],r:R.list[k]}))]}
function alnMake(ref,list){const ids=list.map((r,k)=>r.err?-1:k).filter(k=>k>=0),M=msaBuild(ref.seq,ref.circular,ids.map(k=>list[k]));return alnGrille(M,ids)}
function alnGrille(M,ids){M.ids=ids;M.n=ids.length;M.fr={};
  // une étape du bouton « différence suivante » par colonne, avec les séquences qui y diffèrent
  const ev=new Map();M.rows.forEach((w,i)=>w.dcol.forEach((c,di)=>{if(c>=0)ev.set(c,[...(ev.get(c)||[]),{k:ids[i],di}])}));
  M.ev=[...ev].map(([c,at])=>({c,at})).sort((x,y)=>x.c-y.c);
  const lines=[M.ref,...M.rows];M.ident=lines.map((x,i)=>lines.map((y,j)=>i===j?1:j<i?null:msaIdent(x,y)));
  M.ident.forEach((l,i)=>l.forEach((v,j)=>{if(j<i)l[j]=M.ident[j][i]}));
  return M}
const alnLines=A=>alnRows(A).filter(x=>x.id!=='c').map(x=>({name:x.name+(x.r?.strand<0?' (brin −)':''),s:x.w.s.replace(/ /g,'-')}));
const alnFastaText=A=>alnLines(A).map(x=>`>${x.name}\n${x.s.replace(/(.{60})(?=.)/g,'$1\n')}\n`).join('');
// un nom CLUSTAL ne contient pas d'espace : c'est ce qui le sépare de sa séquence
function alnClustalText(A){
  const ls=alnLines(A).map(x=>({n:x.name.replace(/\s+/g,'_').slice(0,40),s:x.s})),wd=Math.max(...ls.map(x=>x.n.length),12)+2;
  let t='CLUSTAL W (1.83) multiple sequence alignment\n\n';
  for(let i=0;i<A.M.C;i+=60){let st='';for(let c=i;c<Math.min(A.M.C,i+60);c++)st+=ls.every(x=>x.s[c]===ls[0].s[c])&&ls[0].s[c]!=='-'?'*':' ';
    t+=ls.map(x=>x.n.padEnd(wd)+x.s.slice(i,i+60)+'\n').join('')+' '.repeat(wd)+st+'\n\n'}
  return t}
const AL_FR=['1','2','3','-1','-2','-3'],alSgn=f=>f>0?'+'+f:'−'+Math.abs(f);
function alnOut(){
  if(TS.al_mode==='find')return findOut();
  const multi=TS.al_mode==='multi';
  if(TS.al_busy)return`<p class="muted" style="margin:0"><span>Alignement de ${fmt(TS.al_busy)} séquence${TS.al_busy>1?'s':''} en cours…</span>${multi?' <button class="mini" data-act="aln-stop">Arrêter</button>':''}</p>`;
  const R=TS.al_res&&(TS.al_res.kind==='multi')===multi?TS.al_res:null;if(!R)return multi?'<p class="muted" style="margin:0">Cochez ou collez au moins deux séquences, puis « Aligner ».</p>':'<p class="muted" style="margin:0">Cochez les séquences à aligner, puis « Aligner ».</p>';
  const errs=R.list.filter(r=>r.err).map(r=>`<p class="bad" style="margin:0"><b>${esc(r.qname)}</b> : <span>${esc(r.err)}</span></p>`).join('');
  const A=alnCur();if(!A)return errs||'<p class="muted" style="margin:0">La référence a changé depuis l’alignement : relancez « Aligner ».</p>';
  const{ref,M}=A,rows=alnRows(A),n=M.n+1,bar=TS.al_bar==='tr'&&M.prot?'':TS.al_bar||'',u=M.prot?'aa':'pb';
  const tab=(k,l,t)=>`<button class="mini" data-act="ma-bar" data-b="${k}" aria-pressed="${bar===k}" title="${t}">${l}</button>`;
  const chk=(k,l)=>`<label><input type="checkbox" data-ma="${k}"${TS[k]?' checked':''}> ${l}</label>`;
  const sub={
    find:`<input id="ma-q" type="text" spellcheck="false" autocomplete="off" placeholder="${M.prot?'MKT…':'ACGT…'}" aria-label="Motif à chercher dans l’alignement" value="${esc(TS.al_q||'')}"><button class="mini" data-act="ma-hit" data-d="-1" aria-label="Occurrence précédente">‹</button><button class="mini" data-act="ma-hit" data-d="1" aria-label="Occurrence suivante">›</button><span class="sub" id="ma-qn"></span>${M.prot?'':hint('Cherche dans la référence et dans chaque séquence, sur les deux brins et par-dessus les brèches. Les codes IUPAC sont compris : N vaut n’importe quelle base. Entrée passe à l’occurrence suivante.')}`,
    go:`<select id="ma-gk" aria-label="Aller à">${opt('p','Position de la référence',TS.al_gk!=='c')}${opt('c','Colonne',TS.al_gk==='c')}</select><input id="ma-g" type="number" min="1" aria-label="Numéro" value="${esc(TS.al_g||'')}"><button class="mini" data-act="ma-go">Aller</button>`,
    disp:(M.prot?chk('al_dots','Acides aminés identiques en points')+chk('al_bases','Colorer les acides aminés'):chk('al_dots','Bases identiques en points')+chk('al_bases','Colorer les bases'))+chk('al_cols','Numéroter les colonnes, brèches comprises')+chk('al_logo','Logo de séquence'),
    exp:`<select id="ma-xf" data-k="al_xf" aria-label="Format">${Object.entries(AL_FMT).map(([k,[l]])=>opt(k,l,k===(TS.al_xf||'fasta'))).join('')}</select><button class="mini" data-act="aln-copy">Copier</button><button class="mini" data-act="aln-save">Enregistrer</button>`,
    tr:`<span class="lbl">Cadres</span>${AL_FR.map(f=>`<button class="mini" data-act="ma-fr" data-cf="${f}" aria-pressed="${alFr().includes(f)}">${alSgn(+f)}</button>`).join('')}<span class="sub">La flèche devant un nom ouvre ou replie ses cadres.</span>`}[bar];
  const grid=rows.map(x=>{const open=!M.prot&&(TS.al_open||[]).includes(x.id),on=x.r&&+x.id===TS.al_pick;
    return`<div class="marow${x.id==='c'?' cons':''}${on?' on':''}"><div class="malab">${M.prot?'':`<button class="macar" data-act="ma-open" data-r="${x.id}" aria-expanded="${open}" aria-label="Cadres de lecture" title="Cadres de lecture">${open?'▾':'▸'}</button>`}<span class="manm">${x.r?`<button class="link" data-act="aln-pick" data-alk="${x.id}" title="${esc(x.name)}">${esc(x.name)}</button><span class="sub">${fmt(x.r.len)} ${u} · ${alPct(x.r.identity)}${M.prot?'':x.r.strand>0?' · +':' · −'}</span>`
      :x.id==='r'?`<b title="${esc(x.name)}">${esc(x.name)}</b><span class="sub">${multi?'repère':'référence'}</span>`:`<b>Consensus</b>${hint(M.prot?'L’acide aminé le plus fréquent de chaque colonne. À égalité entre deux, la lettre X.':'La base la plus fréquente de chaque colonne, référence comprise. À égalité entre deux bases, le code IUPAC qui les réunit : R pour A ou G, par exemple.')}`}</span></div><div class="matrk" data-r="${x.id}"></div></div>`
      +(open?alFr().map(f=>`<div class="marow fr"><div class="malab">Cadre ${alSgn(+f)}</div><div class="matrk" data-r="${x.id}" data-fr="${f}"></div></div>`).join(''):'')}).join('');
  const mat=`<details class="mamat" data-ma-det${TS.al_mat?' open':''}><summary>Matrice d’identité par paires (${n} × ${n})</summary><div class="tscroll"><table class="t"><thead><tr><th></th>${rows.filter(x=>x.id!=='c').map(x=>`<th title="${esc(x.name)}">${esc(trunc(x.name,14))}</th>`).join('')}</tr></thead><tbody>${rows.filter(x=>x.id!=='c').map((x,i)=>`<tr><th title="${esc(x.name)}">${esc(trunc(x.name,24))}</th>${M.ident[i].map((v,j)=>i===j?'<td class="num muted">–</td>':v==null?'<td class="num muted" title="Ces deux séquences ne se recouvrent pas">n. r.</td>':`<td class="num" style="background:color-mix(in srgb,var(--accent) ${Math.round(Math.max(0,v-.5)*70)}%,transparent)">${alPct(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
  const pk=A.R.list[TS.al_pick];
  return`<div class="ma" style="--mw:${M.C}"><div class="mahead"><b>${esc(R.titre||ref.name)}</b> <span class="sub">${n} séquences · ${fmt(M.C)} colonnes · ${alPct(M.cover?M.same/M.cover:1)} des colonnes lues sont identiques partout</span></div>
  <div class="mabar" role="toolbar" aria-label="Outils de l’alignement"><span class="inline" style="gap:4px"><span class="lbl">Différences</span><button class="mini" data-act="ma-diff" data-d="-1" aria-label="Différence précédente"${M.ev.length?'':' disabled'}>‹</button><button class="mini" data-act="ma-diff" data-d="1" aria-label="Différence suivante"${M.ev.length?'':' disabled'}>›</button><span class="sub" id="ma-dn"></span></span>
   ${tab('find','Chercher','Chercher un motif dans l’alignement')}${tab('go','Aller à','Aller à une position ou à une colonne')}${tab('disp','Affichage','Réglages d’affichage de la grille')}${M.prot?'':tab('tr','Traduction','Cadres de lecture sous les séquences')}${tab('exp','Exporter','Copier ou enregistrer l’alignement')}
   <span class="maexp"><button class="mini" data-act="aln-bloc" title="Copie un bloc à coller dans une note : l’alignement s’y affiche">Copier pour une note</button></span></div>
  ${sub?`<div class="masub">${sub}</div>`:''}
  <div class="mabox" tabindex="0" role="region" aria-label="Alignement : faites défiler, ou cliquez une base pour la repérer"><div class="marow ruler"><div class="malab">${TS.al_cols?'Colonne':'Position'}</div><div class="matrk" data-r="ruler"></div></div>${TS.al_logo?`<div class="marow"><div class="malab"><b>Logo</b>${hint('La hauteur d’une pile est l’information de la colonne : 2 bits au plus pour l’ADN, 4,3 pour les protéines (Schneider et Stephens, 1990). Une correction tient compte du nombre de séquences : avec quelques séquences seulement, les piles sont basses ou vides. Il en faut une dizaine pour l’ADN, plusieurs dizaines pour des protéines.')}</div><div class="matrk malogt" data-r="logo"></div></div>`:''}${grid}</div>
  ${alnOver(A,rows)}${mat}${alnArbreHTML(A)}</div>${errs}
  ${pk&&!pk.err?`<div class="madet">${alnDetail(pk,ref,M)}</div>`:M.n>1?'<p class="sub" style="margin:0">Cliquez le nom d’une séquence pour voir le détail de ses différences.</p>':''}`;
}
const alFr=()=>TS.al_fr||AL_FR;
// vue d'ensemble : les éléments de la référence, puis une barre par séquence, et le cadre de la zone affichée
function alnOver({ref,M},rows){
  const C=M.C,L=ref.seq.length,pc=v=>(v/C*100).toFixed(3)+'%',items=[];
  for(const f of ref.features){if(f.hidden)continue;for(const[a,b]of segs(f.start,f.len,L))if(b>a)items.push({f,a:M.refCol[a],b:M.refCol[b-1]+1})}
  items.sort((u,v)=>u.a-v.a);const ends=[];for(const it of items){let t=0;while(ends[t]>it.a)t++;it.t=t;ends[t]=it.b}
  const feats=items.map(({f,a,b,t})=>`<span style="left:${pc(a)};width:${pc(b-a)};top:${t*15}px;background:${col(f.color)};color:${ink(f.color)}" title="${esc(f.name)} · ${range1(f.start,f.len)}">${esc(f.name)}</span>`).join('');
  const ls=rows.filter(x=>x.id!=='c');
  const svg=ls.map((x,i)=>{const s=x.w.s,y=i*14+3;let h='',c=0;
    while(c<C){if(s[c]===' '||(s[c]==='-'&&M.ref.s[c]!=='-')){c++;continue}const a=c;while(c<C&&s[c]!==' '&&!(s[c]==='-'&&M.ref.s[c]!=='-'))c++;h+=`M${a} ${y}H${c}V${y+8}H${a}Z`}
    const d=x.r?[...new Set(x.w.dcol)].filter(c=>c>=0).map(c=>`M${c+.5} ${y-2}v12`).join(''):'';
    return`<path class="mok" d="${h}"/>${d?`<path class="mko" d="${d}"/>`:''}`}).join('');
  const st=[1,2,5].flatMap(k=>[1,10,100,1e3,1e4,1e5].map(e=>k*e)).sort((a,b)=>a-b).find(v=>v>=C/8)||C,ax=[];for(let v=st;v<C-st*.2;v+=st)ax.push(`<span style="left:${pc(v)}">${fmt(v)}</span>`);
  return`<div class="maov"><div class="malabs">${ends.length?`<div style="height:${ends.length*15+3}px">Éléments</div>`:''}${ls.map(x=>`<div title="${esc(x.name)}">${esc(x.name)}</div>`).join('')}<div>Colonne</div></div>
   <div class="maovt">${ends.length?`<div class="mafeat" style="height:${ends.length*15+3}px">${feats}</div>`:''}<svg viewBox="0 0 ${C} ${ls.length*14}" height="${ls.length*14}" preserveAspectRatio="none" role="img" aria-label="Vue d’ensemble : une barre par séquence, un trait rouge par différence">${svg}</svg><div class="maax">${ax.join('')}</div><div class="mawin"></div></div></div>
   <p class="sub" style="margin:0">Barre bleue : séquence alignée. Trait rouge : différence avec la référence. Vide : brèche, ou zone non lue. Cliquez ou glissez pour déplacer le cadre.</p>`;
}
/* La grille ne dessine que la fenêtre visible et une largeur de chaque côté : un plasmide de 10 kb
   et vingt lectures feraient sinon 200 000 lettres à l'écran. TS.al_c est la colonne de gauche,
   gardée à part parce que chaque redessin du panneau reconstruit la boîte. */
let alRO=null,alPaint=null;
function alnGeo(){const box=document.querySelector('#toolout .mabox');if(!box)return null;
  const t=box.querySelector('.matrk'),lab=box.querySelector('.malab'),A=alnCur();if(!A)return null;
  const cw=t.offsetWidth/A.M.C,vis=cw?Math.max(1,(box.clientWidth-lab.offsetWidth)/cw):120;return{box,A,C:A.M.C,cw,vis}}
function alnInit(){const g=alnGeo();if(!g)return;alPaint=null;
  if(g.cw)g.box.scrollLeft=(TS.al_c||0)*g.cw;
  alnDraw();alnFind();
  if(window.ResizeObserver){alRO?.disconnect?.();alRO=new ResizeObserver(()=>{const g=alnGeo();if(!g?.cw)return;g.box.scrollLeft=(TS.al_c||0)*g.cw;alnDraw()});alRO.observe?.(g.box)}}
function alnScroll(){const g=alnGeo();if(g?.cw){TS.al_c=g.box.scrollLeft/g.cw;alnDraw()}}
// amène une colonne au milieu de la grille
function alnGo(c){const g=alnGeo();if(!g)return;TS.al_c=Math.max(0,Math.min(g.C-g.vis,c-g.vis/2));
  if(g.cw)g.box.scrollLeft=TS.al_c*g.cw;alnDraw()}
function alnDraw(force){
  const g=alnGeo();if(!g)return;const{A,C,vis}=g,{M}=A,c0=Math.max(0,Math.min(C-1,TS.al_c||0));
  const win=document.querySelector('#toolout .mawin');if(win){win.style.left=c0/C*100+'%';win.style.width=Math.min(C-c0,vis)/C*100+'%'}
  const i=M.ev.findIndex(e=>e.c===TS.al_col),dn=$('#ma-dn');
  if(dn)dn.textContent=i>=0?`${i+1} / ${M.ev.length}`:fmt(M.ev.length);
  const a=Math.max(0,Math.floor(c0)),b=Math.min(C,Math.ceil(c0+vis));
  if(!force&&alPaint&&a>=alPaint[0]&&b<=alPaint[1])return;
  const x=Math.max(0,Math.floor(a-vis)),y=Math.min(C,Math.ceil(b+vis));alPaint=[x,y];
  const rows=new Map(alnRows(A).map(r=>[r.id,r])),hits=alnHitMap(),sel=TS.al_col;
  g.box.querySelectorAll('.matrk').forEach(t=>{
    const id=t.dataset.r;if(id==='ruler'){t.innerHTML=alnRuler(M,x,y);return}if(id==='logo'){t.innerHTML=alnLogo(M,x,y);return}
    const w=rows.get(id)?.w;if(!w)return;
    const fr=t.dataset.fr,f=fr&&(M.fr[id+fr]||=msaFrame(w,+fr)),hit=hits.get(id);
    t.innerHTML=alnCases(M,id,w,f,x,y,{hit,sel,dots:TS.al_dots,bases:TS.al_bases})});
}
// les cases x à y d'une ligne, regroupées par teinte ; f : un cadre de lecture à la place des bases
function alnCases(M,id,w,f,x,y,{hit,sel,dots,bases}){
    let h='',run='',cur='';const vide=M.prot?'X':'N',out=()=>{if(run)h+=cur?`<span class="${cur}">${run}</span>`:run;run=''};
    for(let c=x;c<y;c++){const s=f?f.s[c]:w.s[c],r=M.ref.s[c];let k='',ch=s;
      if(f){if(f.cls[c]!==' ')k='cod'+f.cls[c]}
      else{const dif=id!=='r'&&s!==' '&&r!==' '&&s!==r&&s!==vide;
        if(dif)k='mm';else{if(id!=='r'&&id!=='c'&&dots&&s===r&&s!=='-')ch='·';if(bases)k=alnTeinte(s,M.prot)}
        if(hit?.has(c))k+=hit.get(c)===TS.al_hit?' mh mhc':' mh'}
      if(c===sel)k+=' mmo';
      if(k!==cur){out();cur=k}run+=ch}
    out();return`<span style="left:calc(var(--mc)*${x})">${h}</span>`;
}
function alnRuler(M,x,y){let h='';const tick=(c,n)=>{h+=`<i style="left:calc(var(--mc)*${c})"><b>${fmt(n)}</b></i>`};
  if(TS.al_cols)for(let c=Math.ceil((x+1)/10)*10;c<=y;c+=10)tick(c-1,c);
  else for(let p=0;p<M.L;p++){const c=M.refCol[p],n=alnPos(M,p);if(c>=y)break;if(c>=x&&n%10===0)tick(c,n)}
  return h}
// --- recherche dans la grille
let alHits=[];
function alnFind(){const A=alnCur(),box=$('#ma-q');alHits=[];
  if(A&&box&&TS.al_q){const rows=alnRows(A).filter(x=>x.id!=='c');alHits=msaFind(rows.map(x=>x.w),TS.al_q,A.M.prot).map(h=>({...h,id:rows[h.row].id}))}
  if(!(TS.al_hit<alHits.length))TS.al_hit=-1;
  const n=$('#ma-qn');if(n){const q=(TS.al_q||'').trim(),t=!q?'':!alHits.length?'Aucune occurrence':TS.al_hit>=0?`${TS.al_hit+1} / ${alHits.length}`:alHits.length>1?`${fmt(alHits.length)} occurrences`:'1 occurrence';n.textContent=trStr(t)}
  alnDraw(true)}
function alnHitMap(){const m=new Map();alHits.forEach((h,i)=>{let s=m.get(h.id);if(!s)m.set(h.id,s=new Map());for(const c of h.cols)if(s.get(c)!==TS.al_hit)s.set(c,i)});return m}
function alnHit(d){if(!alHits.length)return;const n=alHits.length;TS.al_hit=TS.al_hit>=0?(TS.al_hit+d+n)%n:d>0?0:n-1;const c=alHits[TS.al_hit].cols;alnFind();alnGo(c[0])}
// --- repérer une colonne ; si une séquence y diffère, son détail suit (tableau, pic du chromatogramme)
function alnPickCol(c,k){const A=alnCur();if(!A)return;TS.al_col=c;
  const at=A.M.ev.find(e=>e.c===c)?.at,d=at&&(at.find(x=>x.k===(k??TS.al_pick))||(k==null?at[0]:null));
  if(d){TS.al_pick=d.k;TS.al_diff=d.di}
  updateToolOut()}
function alnStep(d){const A=alnCur(),ev=A?.M.ev;if(!ev?.length)return;
  // sans différence repérée, on part de ce qui est à l'écran
  const from=TS.al_col??(TS.al_c||0)-(d>0?.5:-.5),e=d>0?ev.find(x=>x.c>from)||ev[0]:ev.findLast(x=>x.c<from)||ev[ev.length-1];
  alnPickCol(e.c);alnGo(e.c)}
function alnGoto(){const A=alnCur(),v=Math.round(+$('#ma-g')?.value),k=$('#ma-gk')?.value;if(!A)return;
  const min=k==='c'?1:alnPos(A.M,0),max=k==='c'?A.M.C:alnPos(A.M,A.M.L-1);TS.al_g=String(v||'');TS.al_gk=k;
  if(!(v>=min&&v<=max))return toast(`Entrez un nombre entre ${fmt(min)} et ${fmt(max)}.`);
  const c=k==='c'?v-1:A.M.refCol[v-min];alnPickCol(c);alnGo(c)}
const qualTag=q=>`<span class="${q<20?'qb':q<30?'qm':'qg'}">Q${q}</span>`;
// chromatogramme Sanger : quatre traces, base appelée et qualité, autour d'une base lue
function chromSVG(doc,center,span=60,mark=null){
  const ch=doc&&doc.chrom;if(!ch||!ch.tr||!ch.tr.A)return'';
  const n=doc.seq.length,spb=ch.len/Math.max(1,n);
  const pos=i=>ch.idx&&ch.idx.length>i?ch.idx[i]:(i+.5)*spb;
  const a=Math.max(0,Math.round(center-span/2)),b=Math.min(n,a+span);
  if(b<=a)return'';
  const W=1000,H=154,x0=16,x1=W-16,top=10,mid=104;
  const sa=pos(a),sb=Math.max(sa+1,pos(Math.min(n-1,b))+spb*.6);
  const X=s=>x0+(s-sa)/(sb-sa)*(x1-x0);
  let mx=1;for(let s=Math.max(0,Math.floor(sa));s<Math.min(ch.len,Math.ceil(sb));s++)for(const c of'ACGT'){const v=ch.tr[c][s];if(v>mx)mx=v}
  const COL={A:'#2e9e5b',C:'#2a6fdb',G:'#b8860b',T:'#cf3b3b'};
  let h=`<svg class="chrom" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Chromatogramme Sanger : pics des quatre bases, base appelée et qualité des pics">`;
  for(let i=a;i<b;i++){const x=X(pos(i));h+=`<line x1="${x.toFixed(1)}" y1="${top}" x2="${x.toFixed(1)}" y2="${mid}" stroke="var(--line)" stroke-width=".5"/>`}
  for(const c of'ACGT'){const s0=Math.max(0,Math.floor(sa)),s1=Math.min(ch.len,Math.ceil(sb));let d='';
    for(let s=s0;s<s1;s++){const y=mid-ch.tr[c][s]/mx*(mid-top-3);d+=(s===s0?'M':'L')+X(s).toFixed(1)+' '+y.toFixed(1)}
    if(d)h+=`<path d="${d}" fill="none" stroke="${COL[c]}" stroke-width="1.05" stroke-linejoin="round" opacity=".95"/>`}
  for(let i=a;i<b;i++){const x=X(pos(i)),bs=doc.seq[i],q=ch.qual?ch.qual[i]:null;
    h+=`<text x="${x.toFixed(1)}" y="${mid+14}" text-anchor="middle" fill="${COL[bs]||'var(--fg)'}" style="font:600 10px var(--mono)">${bs}</text>`;
    if(q!=null)h+=`<rect x="${(x-2.5).toFixed(1)}" y="${(H-12-q/60*12).toFixed(1)}" width="5" height="${Math.max(.8,q/60*12).toFixed(1)}" fill="${q<20?'var(--bad)':q<30?'#c98a00':'#2e9e5b'}" opacity=".85"><title>${bs} · Q${q}</title></rect>`}
  if(mark!=null&&mark>=a&&mark<b){const x=X(pos(mark));
    h+=`<rect x="${(x-4).toFixed(1)}" y="${top-5}" width="8" height="${mid-top+24}" fill="var(--bad)" opacity=".1" pointer-events="none"/><polygon points="${x.toFixed(1)},${top-4} ${(x-4).toFixed(1)},${top-10} ${(x+4).toFixed(1)},${top-10}" fill="var(--bad)" pointer-events="none"/>`}
  h+=`<text x="${x0}" y="${H-1}" fill="var(--muted)" style="font:9px var(--mono)">${fmt(a+1)}</text><text x="${x1}" y="${H-1}" text-anchor="end" fill="var(--muted)" style="font:9px var(--mono)">${fmt(b)}</text>`;
  return h+'</svg>';
}
function chromBlock(r,qd,qi){
  const n=r.diffs.length;if(!n)return'';
  const i=Math.max(0,Math.min(n-1,TS.al_diff||0)),k=qi[i],d=r.diffs[i],bt={sub:'substitution',ins:'insertion',del:'délétion'};
  const center=k==null?(r.qStart||0):k,q=qd.chrom.qual&&k!=null?qd.chrom.qual[k]:null;
  return`<div style="margin-top:8px"><span class="lbl">Chromatogramme — qualité des pics autour de la différence</span>
  ${chromSVG(qd,center,60,k)}
  <div class="inline" style="justify-content:space-between;margin-top:3px;gap:8px">
    <span class="sub" style="margin:0">${bt[d.type]||'différence'} ${i+1}/${n} · position ${fmt(d.pos+1)}${q!=null?` · pic <b>${qualTag(q)}</b> — Q≥30 : pic sûr, Q&lt;20 : à vérifier`:''}${r.strand<0?' · <span>lecture du brin − : le tracé garde le sens du séquenceur, ses bases sont les complémentaires</span>':''}</span>
    <span class="inline" style="gap:4px"><button class="mini" data-act="aln-diff" data-di="${Math.max(0,i-1)}"${i===0?' disabled':''} aria-label="Différence précédente">◀</button><button class="mini" data-act="aln-diff" data-di="${Math.min(n-1,i+1)}"${i===n-1?' disabled':''} aria-label="Différence suivante">▶</button></span>
  </div></div>`;
}
function alnDetail(r,ref,M={}){
  const L=ref.seq.length,typ={sub:'substitution',ins:'insertion',del:'délétion'};
  const multi=TS.al_mode==='multi',qd=DOCS.find(d=>d.id===r.qid),chrom=qd&&qd.chrom?qd.chrom:null;
  // la base lue en face de chaque différence, pour la qualité du pic. Une lecture du brin − a été
  // alignée retournée, alors que ses pics restent dans l'ordre du séquenceur : on compte depuis la fin.
  const qi=r.diffs.map(d=>d.q==null||!qd||r.strand>0?d.q:qd.seq.length-1-d.q);
  const qAt=i=>{const k=qi[i];return chrom&&chrom.qual&&k!=null?chrom.qual[k]:null};
  const qualAvg=chrom&&chrom.qual&&chrom.qual.length?Math.round(chrom.qual.reduce((x,y)=>x+y,0)/chrom.qual.length):null;
  const rows=r.diffs.slice(0,200).map((d,i)=>{const q=qAt(i);
    return`<tr class="alnd${i===TS.al_diff?' on':''}" data-act="aln-diff" data-di="${i}"><td class="mono">${fmt(alnPos(M,d.pos))}</td><td>${typ[d.type]}</td><td class="mono">${esc(d.ref||'–')} → ${esc(d.qry||'–')}</td>${chrom?`<td class="mono">${q==null?'–':qualTag(q)}</td>`:''}</tr>`}).join('');
  const eff=r.effects.map(e=>e.frameshift?`<li><b>${esc(e.feature)}</b> : indel à ${fmt(e.pos+1)}, <span class="bad">décalage du cadre de lecture</span></li>`
    :`<li><b>${esc(e.feature)}</b> codon ${e.codon} : ${e.from} → ${e.to} <b>(${e.aaFrom}${e.codon}${e.aaTo})</b>${e.aaFrom===e.aaTo?' <span class="muted">silencieuse</span>':''}</li>`).join('');
  return`<div class="kv"><b>${esc(r.qname)}</b><span>Identité <b>${alPct(r.identity)}</b></span>${multi?`<span>${fmt(r.len)} ${M.prot?'aa':'pb'}</span>`:`<span>Référence ${range1(r.refStart,r.len,L)}</span><span>${fmt(r.len)} pb alignées</span>`}${M.prot?'':`<span>Brin ${r.strand>0?'+':'−'}</span>`}<span>${r.diffs.length} différence${r.diffs.length>1?'s':''}</span>${qualAvg!=null?`<span>Qualité moyenne <b>Q${qualAvg}</b></span>`:''}${r.anchored?`<span class="muted">aligné par ancres${hint('Les deux séquences sont trop longues pour une matrice complète de programmation dynamique (plus de 30 millions de cases). L’alignement part donc de segments identiques exacts, uniques dans la référence, qu’il met bout à bout ; seuls les intervalles entre ces ancres sont alignés base à base. Le résultat est le même pour deux séquences proches, comme un mutant et son plasmide d’origine. Deux séquences très différentes, elles, n’offrent pas d’ancre : l’alignement est alors refusé plutôt que bâclé.')}</span>`:''}</div>
  ${eff?`<div><span class="lbl">Effet sur les protéines</span><ul class="plain">${eff}</ul></div>`:''}
  ${rows?`<div class="tscroll"><table class="t"><thead><tr><th>Position</th><th>Type</th><th>Référence → lecture</th>${chrom?'<th>Qualité du pic</th>':''}</tr></thead><tbody>${rows}</tbody></table></div>`:'<p class="ok" style="margin:0">Aucune différence dans la région alignée.</p>'}
  ${multi?'':`<div class="inline"><button class="mini" data-act="aln-sel">Sélectionner la région dans la référence</button><button class="mini" data-act="aln-feat">Ajouter comme élément de la référence</button></div>`}
  ${chrom&&r.diffs.length?chromBlock(r,qd,qi):''}`;
}
