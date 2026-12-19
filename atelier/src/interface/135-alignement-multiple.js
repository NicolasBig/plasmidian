/* --- Alignement de plusieurs séquences entre elles, et bloc d'alignement pour les notes --- */
const AA_TEINTE=Object.fromEntries(AAS.map(a=>[a.l,'p'+a.c]));
const alnTeinte=(s,prot)=>prot?AA_TEINTE[s]||'':'ACGT'.includes(s)?'n'+s:'';
// numéro affiché d'une base de la référence : un extrait garde la numérotation de la séquence entière
const alnPos=(M,p)=>p+1+(M.off||0);
function toolAlnMulti(){
  TS.al_ms=(TS.al_ms||[]).filter(id=>DOCS.some(d=>d.id===id));
  return`<p class="sub">Aligne plusieurs séquences entre elles, d’ADN ou de protéines, sans choisir de référence. La première de la liste sert seulement de repère pour marquer les différences.</p>
  ${DOCS.length?`<div class="field"><span class="lbl">Séquences ouvertes</span><div class="radios col">${DOCS.map(d=>`<label><input type="checkbox" data-alm="${d.id}"${TS.al_ms.includes(d.id)?' checked':''}> ${esc(d.name)} <span class="muted">(${fmt(d.seq.length)} pb)</span></label>`).join('')}</div></div>`:''}
  ${field('al-mt','Séquences collées (FASTA, CLUSTAL ou Stockholm)',`<textarea id="al-mt" data-k="al_mt" rows="8" spellcheck="false" placeholder=">A&#10;ACGT…&#10;>B&#10;ACGT…">${esc(TS.al_mt||'')}</textarea>`)}
  <div class="form">${field('al-type','Type',`<select id="al-type" data-k="al_type">${opt('auto','Reconnu tout seul',!TS.al_type||TS.al_type==='auto')}${opt('dna','ADN',TS.al_type==='dna')}${opt('prot','Protéine',TS.al_type==='prot')}</select>`)}</div>
  <div class="radios"><label><input type="checkbox" data-k="al_re"${TS.al_re?' checked':''}> Réaligner un texte déjà aligné${hint('Décoché, un fichier déjà aligné par un autre logiciel s’affiche tel quel, avec ses brèches. Coché, les brèches sont retirées et l’alignement est refait ici.')}</label></div>
  <div class="inline"><label class="btn" for="al-mf">Lire un fichier…</label><input id="al-mf" type="file" hidden accept=".fasta,.fa,.faa,.fna,.afa,.aln,.clustal,.sto,.stk,.txt"><button class="btn primary" data-act="aln-multi">Aligner</button></div><div id="toolout" class="out"></div>`;
}
// Le calcul part dans un Web Worker, pour que l'interface ne fige pas. Sans Worker, il se fait ici.
let alWk=null;
function alnCalcule(seqs,prot){return new Promise((ok,ko)=>{
  const ici=()=>setTimeout(()=>{try{ok(msaMoteur().aligne(seqs,prot))}catch(e){ko(e)}},16);
  let u,w;
  try{u=URL.createObjectURL(new Blob([`const M=(${msaMoteur})();onmessage=e=>{try{postMessage({ok:M.aligne(...e.data)})}catch(x){postMessage({ko:x.message})}}`],{type:'text/javascript'}));w=new Worker(u)}catch{return ici()}
  const fin=()=>{w.terminate();URL.revokeObjectURL(u);if(alWk===w)alWk=null};
  w.onmessage=e=>{fin();e.data.ko?ko(new Error(e.data.ko)):ok(e.data.ok)};
  w.onerror=()=>{fin();ici()};
  alWk=w;w.postMessage([seqs,prot])})}
// des lignes alignées deviennent un résultat affichable par la même grille que les lectures sur référence
function alnMulti(rows,{prot=msaProt(rows),titre='',off=0,sens=[],ids=[]}={}){
  const M=msaGrille(rows,prot);M.off=off;
  const list=M.rows.map((w,i)=>({qname:rows[i+1].name,qid:ids[i+1],strand:sens[i+1]||1,identity:msaIdent(M.ref,w)??0,len:w.s.replace(/[- ]/g,'').length,refStart:0,diffs:w.diffs,effects:[]}));
  return{kind:'multi',titre,ref:{name:rows[0].name,seq:M.ref.s.replace(/[- ]/g,''),features:[],circular:false},list,msa:alnGrille(M,list.map((_,i)=>i))}}
function alnMontre(R){alWk?.terminate();alWk=null;Object.assign(TS,{al_busy:0,al_res:R,al_diff:0,al_col:null,al_hit:-1,al_c:0,al_pick:-1});updateToolOut()}
async function alnMultiRun(){
  let lu;try{lu=msaLit(TS.al_mt||'')}catch(e){return toast(e.message)}
  const docs=(TS.al_ms||[]).map(id=>DOCS.find(d=>d.id===id)).filter(Boolean);
  const ty=TS.al_type,prot=ty==='prot'||(ty!=='dna'&&msaProt(lu.rows));
  if(prot&&docs.length)return toast('Les séquences ouvertes sont de l’ADN : elles ne s’alignent pas avec des protéines.');
  if(docs.length+lu.rows.length<2)return toast('Il faut au moins deux séquences.');
  if(lu.aligne&&!TS.al_re&&!docs.length)return alnMontre(alnMulti(lu.rows,{prot}));
  const q=[...docs.map(d=>({name:d.name,seq:d.seq,qid:d.id})),...lu.rows.map(r=>({name:r.name,seq:r.s.replace(/-/g,'')}))].map(x=>prot?x:{...x,seq:x.seq.replace(/U/g,'T')});
  alWk?.terminate();TS.al_busy=q.length;TS.al_res=null;updateToolOut();
  const jeton=TS.al_jeton={};
  try{const r=await alnCalcule(q.map(x=>({seq:x.seq})),prot);if(TS.al_jeton!==jeton)return;
    alnMontre(alnMulti(q.map((x,i)=>({name:x.name,s:r.rows[i]})),{prot,sens:r.sens,ids:q.map(x=>x.qid)}))}
  catch(e){if(TS.al_jeton!==jeton)return;TS.al_busy=0;updateToolOut();toast(e.message)}
}
function alnStop(){TS.al_jeton=null;alnMontre(null)}
// logo : une pile de lettres par colonne, haute de son contenu en information
function alnLogo(M,x,y){
  const all=[M.ref,...M.rows],mx=M.prot?Math.log2(20):2,H=50;let h='';
  for(let c=x;c<y;c++){let v=H;const{R,l}=msaLogo(all,c,M.prot);
    for(const{a,f}of l){const e=R*f/mx*H;if(e<.5)continue;h+=`<text class="${alnTeinte(a,M.prot)}" transform="translate(${c-x} ${v.toFixed(1)}) scale(.1666 ${(e/7.3).toFixed(3)})">${a}</text>`;v-=e}}
  return`<svg class="malogo" viewBox="0 0 ${y-x} ${H}" preserveAspectRatio="none" style="left:calc(var(--mc)*${x});width:calc(var(--mc)*${y-x})" aria-hidden="true">${h}</svg>`}
// arbre des ressemblances, tiré de la matrice d'identité
function alnArbre(M,noms){
  const D=M.ident.map(l=>l.map(v=>1-(v??0))),T=msaMoteur().arbre(D),n=noms.length,X=300,pas=18,k=(X-8)/(T.h||1);let y=0,h='';
  const f=t=>{const x=X-t.h*k;if(t.i!=null){const v=y++*pas+9;h+=`<text x="${X+6}" y="${v+4}">${esc(trunc(noms[t.i],40))}</text>`;return{x,v}}
    const a=f(t.a),b=f(t.b);h+=`<path d="M${a.x.toFixed(1)} ${a.v}H${x.toFixed(1)}V${b.v}H${b.x.toFixed(1)}"/>`;return{x,v:(a.v+b.v)/2}};
  f(T);return{T,svg:`<svg class="maarb" width="620" height="${n*pas}" viewBox="0 0 620 ${n*pas}" role="img" aria-label="Arbre des ressemblances">${h}</svg>`}}
const alnArbreHTML=A=>{const n=alnLines(A).map(x=>x.name);return n.length<3?'':`<details class="mamat" data-ma-arb${TS.al_arb?' open':''}><summary>Arbre des ressemblances</summary><div class="tscroll">${alnArbre(A.M,n).svg}</div>
  <p class="sub">Les séquences sont réunies de la plus semblable à la moins semblable, d’après la matrice d’identité (méthode UPGMA). C’est un aperçu, pas une phylogénie. <button class="mini" data-act="aln-nwk">Copier en Newick</button></p></details>`};
const alnNewick=A=>{const n=alnLines(A).map(x=>x.name);return msaNewick(alnArbre(A.M,n).T,n)};
function alnStockholmText(A){const ls=alnLines(A).map(x=>({n:x.name.replace(/\s+/g,'_'),s:x.s})),w=Math.max(...ls.map(x=>x.n.length))+2;
  return'# STOCKHOLM 1.0\n'+ls.map(x=>x.n.padEnd(w)+x.s+'\n').join('')+'//\n'}
const AL_FMT={fasta:['FASTA','.fasta',alnFastaText],clustal:['CLUSTAL','.aln',alnClustalText],sto:['Stockholm','.sto',alnStockholmText]};
/* Le bloc ```alignement d'une note. Son contenu se lit sans le plugin : quelques lignes d'en-tête,
   puis un FASTA aligné. Sur une référence, seules les colonnes couvertes par une lecture partent dans
   la note, et « position » garde leur numéro d'origine.
   ponytail: une lecture à cheval sur l'origine garde tout le plasmide ; déplacer l'origine avant. */
function alnBlocTexte(A){
  const M=A.M,ls=alnLines(A);let a=0,b=M.C;
  if(A.R.kind!=='multi'){const lu=c=>M.rows.some(w=>w.s[c]!==' ');while(a<b&&!lu(a))a++;while(b>a&&!lu(b-1))b--}
  let p=0;while(p<M.L&&M.refCol[p]<a)p++;
  return'```alignement\ntitre: '+(A.R.titre||A.ref.name).replace(/\s+/g,' ')+'\n'+(M.prot?'type: protéine\n':'')+(alnPos(M,p)>1?`position: ${alnPos(M,p)}\n`:'')
    +ls.map(x=>`>${x.name}\n${x.s.slice(a,b).replace(/(.{60})(?=.)/g,'$1\n')}\n`).join('')+'```\n'}
function alnBlocLit(txt){
  const o={titre:'',type:'',position:'',fichier:''},l=String(txt||'').replace(/\r\n?/g,'\n').split('\n');
  // les clés s'écrivent en français ou en anglais : title, file
  const CLE={titre:'titre',title:'titre',type:'type',position:'position',fichier:'fichier',file:'fichier'};
  for(;l.length;l.shift()){const m=l[0].match(/^\s*(titre|title|type|position|fichier|file)\s*:\s*(.*)$/i);if(m)o[CLE[m[1].toLowerCase()]]=m[2].trim();else if(l[0].trim())break}
  return{...o,corps:l.join('\n')}}
// le contenu d'un bloc → un résultat ; corps : le texte du fichier quand le bloc en nomme un
function alnBlocRes(txt,corps){
  const o=alnBlocLit(txt),lu=msaLit(corps??o.corps),r=lu.rows;
  if(r.length<2)throw new Error('il faut au moins deux séquences');
  if(!r.every(x=>x.s.length===r[0].s.length))throw new Error('les séquences ne sont pas alignées : alignez-les d’abord dans Plasmidian, puis copiez le bloc');
  return alnMulti(r,{titre:o.titre,off:Math.max(0,(parseInt(o.position.replace(/\s/g,''),10)||1)-1),prot:/^prot/i.test(o.type)||(!/^(adn|dna|arn|rna)/i.test(o.type)&&msaProt(r))})}
const AL_BLOC_MAX=3e5;
// dessin complet et immobile, pour une note : pas de fenêtre glissante, donc une taille limite
function alnBlocHTML(R){
  const A={R,ref:R.ref,M:R.msa},M=A.M,rows=alnRows(A),n=M.n+1,T=s=>esc(trStr(s));
  const tete=`<div class="mahead"><b>${esc(R.titre||R.ref.name)}</b> <span class="sub">${T(`${n} séquences · ${fmt(M.C)} colonnes · ${alPct(M.cover?M.same/M.cover:1)} des colonnes lues sont identiques partout`)}</span></div>`;
  const pied=`<div><button class="mini" data-bloc-ouvrir>${T('Ouvrir dans Plasmidian')}</button></div>`;
  if(M.C*n>AL_BLOC_MAX)return`<div class="ma">${tete}<p class="sub">${T('Alignement trop grand pour être dessiné dans une note.')}</p>${pied}</div>`;
  const o={bases:M.C*n<3e4},lig=(id,nom,sub,html)=>`<div class="marow${id==='c'?' cons':id==='ruler'?' ruler':''}"><div class="malab"><span class="manm"><b title="${esc(nom)}">${esc(nom)}</b>${sub?`<span class="sub">${sub}</span>`:''}</span></div><div class="matrk">${html}</div></div>`;
  return`<div class="ma" style="--mw:${M.C}">${tete}<div class="mabox" tabindex="0" role="region" aria-label="${T('Alignement')}">${lig('ruler',trStr('Position'),'',alnRuler(M,0,M.C))}${rows.map(x=>lig(x.id,x.id==='c'?trStr('Consensus'):x.name,x.r?`${esc(trStr(`${fmt(x.r.len)} ${M.prot?'aa':'pb'}`))} · ${alPct(x.r.identity)}`:x.id==='r'?T('repère'):'',alnCases(M,x.id,x.w,null,0,M.C,o))).join('')}</div>${pied}</div>`}
