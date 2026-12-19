/* --- Atelier Codons : code génétique, acides aminés, usage et table de référence --- */
function toolGen(){
  const m=GEN_M[TS.gn_m]?TS.gn_m:'code',tabs=cuTables(),src=genSrc();
  return`<div class="field"><span class="lbl">Section</span><div class="radios">${Object.entries(GEN_M).map(([k,l])=>`<label><input type="radio" name="gn_m" value="${k}" data-k="gn_m" data-rerender${k===m?' checked':''}> ${l}</label>`).join('')}</div></div>
  ${m==='aa'?'<p class="sub">Masse du résidu dans une chaîne (une molécule d’eau en moins par liaison), pKa de la chaîne latérale quand elle est ionisable, hydropathie selon Kyte et Doolittle (1982) : positif = hydrophobe.</p>':''}
  ${m==='code'?`<div class="form"><div class="field"><label for="gn-code">Code génétique${hint('Tableau affiché. Les codes non standard ne changent que ce tableau : la traduction des documents, les ORF et les outils continuent d’utiliser le code standard. Les écarts sont rappelés sous le tableau.')}</label><select id="gn-code" data-k="gn_code" data-nofilter data-live>${Object.entries(GCODES).map(([k,v])=>opt(k,v.n,String(k)===String(TS.gn_code||1))).join('')}</select></div>
   ${field('gn-fmt','Écriture',`<select id="gn-fmt" data-k="gn_fmt" data-live>${opt('rna','ARNm (U)',TS.gn_fmt!=='dna')}${opt('dna','ADN (T)',TS.gn_fmt==='dna')}</select>`)}
   ${field('gn-show','Acide aminé',`<select id="gn-show" data-k="gn_show" data-live>${opt('both','Ala (A)',(TS.gn_show||'both')==='both')}${opt('three','Ala',TS.gn_show==='three')}${opt('one','A',TS.gn_show==='one')}</select>`)}</div>`:''}
  ${m!=='aa'?`<div class="form two">${field('gn-src','Séquence comptée',`<select id="gn-src" data-k="gn_src" data-live>${m==='use'?'':opt('none','Aucune : table générique',src==='none')}${opt('cds','Tous les CDS du document',src==='cds')}${S.sel?opt('sel',`Sélection ${range1(S.sel.start,S.sel.len)}`,src==='sel'):''}${opt('all','Document entier, cadre 1',src==='all')}</select>`)}
   ${field('gn-tab','Table d’usage de référence',`<select id="gn-tab" data-k="gn_tab" data-live>${opt('','Aucune (comptage seul)',!TS.gn_tab)}${tabs.map(t=>opt(t.name,t.name+(t.builtin?' (intégrée)':''),t.name===TS.gn_tab)).join('')}</select>`)}</div>`:''}
  ${m==='use'?`<details class="box"><summary>Bibliothèque de tables d’usage des codons (${tabs.length})</summary><div>
    <p class="sub">${fmt(Object.keys(CU_REL).length)} tables sont intégrées : <b>${Object.keys(CU_REL).join('</b>, <b>')}</b>. Elles donnent la proportion de chaque codon à l’intérieur de sa famille d’acide aminé, en valeurs publiées usuelles arrondies au centième. C’est exactement ce dont dépendent les poids, le CAI et le repérage des codons rares. Pour des fréquences pour mille exactes, ou pour une autre espèce, ajoutez la table de la base de votre choix ci-dessous.</p>
    <p class="sub">Pour une autre espèce, ou pour des valeurs exactes. Les tables ajoutées restent dans ce navigateur.</p>
    <div class="field"><span class="lbl">1. Depuis une espèce${hint('Ouvre la table d’usage des codons de cette espèce chez Kazusa, calculée sur les séquences publiées de GenBank. Copiez le bloc des 64 codons affiché, revenez ici et collez-le dans le cadre ci-dessous. Vous pouvez aussi utiliser HIVE-CUT ou toute autre source : la lecture accepte les formats courants.')}</span>
     <div class="inline"><select id="gn-sp" data-k="gn_sp" data-live>${SPECIES.map(([n,id])=>opt(id,n,String(id)===String(TS.gn_sp))).join('')}</select>
      <a class="btn" href="${esc(kazusa(TS.gn_sp||83333))}" target="_blank" rel="noopener noreferrer">Ouvrir la table Kazusa</a>
      <button class="mini" data-act="cu-url">Copier l’adresse</button></div></div>
    <span class="lbl">2. Coller la table, ou construire depuis vos propres CDS</span>
    ${field('gn-name','Nom de la table',`<input id="gn-name" data-k="gn_name" data-live value="${esc(TS.gn_name||'')}" placeholder="E. coli K-12, Homo sapiens…">`)}
    <textarea id="gn-txt" data-k="gn_txt" rows="4" spellcheck="false" placeholder="UUU 17.6( 714298)  UCU 15.2( 618711) …"></textarea>
    <div class="inline"><button class="mini" data-act="cu-imp">Ajouter la table collée</button>
     <label class="mini" for="cufile">Choisir un fichier…</label><input id="cufile" type="file" accept=".txt,.csv,.tsv" hidden>
     <select data-k="gn_from" data-live aria-label="Document source">${docOptions(TS.gn_from)}</select>
     <button class="mini" data-act="cu-build">Construire depuis les CDS de ce document</button>
     ${TS.gn_tab&&!CU_REL[TS.gn_tab]?`<button class="mini" data-act="cu-del">Retirer « ${esc(trunc(TS.gn_tab,18))} »</button>`:''}</div></div></details>`:''}
  <div id="toolout" class="out"></div>`;
}
// « aucune » n'a de sens que pour le tableau du code : la section Usage compte toujours quelque chose
const genSrc=()=>{const m=GEN_M[TS.gn_m]?TS.gn_m:'code',v=TS.gn_src==='sel'&&S.sel?'sel':['none','cds','all'].includes(TS.gn_src)?TS.gn_src:'cds';return m==='use'&&v==='none'?'cds':v};
function genSeq(){
  const src=genSrc();
  if(src==='none')return{seq:'',name:'aucune séquence'};
  if(src==='sel')return{seq:region(S.seq,S.sel.start,S.sel.len),name:`sélection ${range1(S.sel.start,S.sel.len)}`};
  if(src==='all')return{seq:S.seq,name:S.name};
  const cds=S.features.filter(f=>f.type==='CDS'&&f.dir);
  return{seq:cds.map(f=>featureSeq(S,f)).join(''),name:`${cds.length} CDS de ${S.name}`,n:cds.length};
}
function genOut(){
  const m=GEN_M[TS.gn_m]?TS.gn_m:'code';
  if(m==='aa')return aaTableHTML();
  const g=genSeq(),cc={...countCodons(g.seq),src:g.name},tab=cuCur(),w=tab?codonWeights(tab.counts):null;
  if(m==='use')return usageHTML(g,cc,tab,w);
  return codeGridHTML(cc,tab,w);
}
function aaTableHTML(){
  const bar=hy=>{const x=(hy+4.5)/9*100;return`<svg class="hybar" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><line x1="50" y1="0" x2="50" y2="10" stroke="var(--line-strong)"/><rect x="${Math.min(50,x)}" y="2.5" width="${Math.abs(x-50)}" height="5" fill="${hy>0?'var(--enz2)':'var(--primer)'}"/></svg>`};
  const row=a=>`<tr><td><b>${a.l}</b> <span class="muted">${a.t}</span><div class="sub">${esc(a.n)}</div></td>
   <td class="aacell">${aaSVG(a.l)}${AA_SK[a.l]&&AA_SK[a.l].note?`<div class="sub">${esc(AA_SK[a.l].note)}</div>`:''}</td>
   <td class="pseq">${a.s}</td><td class="num">${n1(a.m)}</td><td class="num">${a.pk==null?'<span class="muted">–</span>':n1(a.pk)}</td>
   <td class="num">${a.hy>0?'+':''}${n1(a.hy)}</td><td>${bar(a.hy)}</td>
   <td class="mono">${codonsOf(a.l).join(' ')}</td></tr>`;
  const groups=Object.entries(AA_CLASS).map(([k,[nm,col]])=>{const as=AAS.filter(a=>a.c===k);
    return`<tr class="aahead"><td colspan="8" style="background:${col}33;border-left:4px solid ${col}"><b>${esc(nm)}</b> <span class="muted">${as.map(a=>a.l).join(' ')}${AA_CLASS_NOTE[k]?' · '+esc(AA_CLASS_NOTE[k]):''}</span></td></tr>`+as.map(row).join('')}).join('');
  return`<div class="tscroll"><table class="t"><thead><tr><th>Code</th><th>Chaîne latérale${hint('Squelette de la chaîne latérale, à partir du carbone α (la liaison ouverte à gauche). Les traits sont les liaisons carbone-carbone, les hétéroatomes sont écrits, les doubles liaisons doublées et le cercle marque l’aromaticité.')}</th><th>Formule</th>
   <th>Masse du résidu${hint('Masse moyenne du résidu dans une chaîne, c’est-à-dire l’acide aminé libre moins une molécule d’eau, en g/mol. Pour une protéine : somme des résidus + 18,02 pour les extrémités.')}</th>
   <th>pKa${hint('pKa de la chaîne latérale ionisable, dans une protéine repliée les valeurs réelles s’en écartent. En dessous de son pKa la fonction est protonée, au-dessus déprotonée : Asp et Glu sont chargés − au pH du cytoplasme, Lys et Arg chargés +, et His, dont le pKa est proche de 6, bascule dans la plage physiologique, ce qui en fait un résidu catalytique fréquent.')}</th>
   <th>Hydropathie${hint('Échelle de Kyte et Doolittle (1982), de −4,5 à +4,5 : positif = hydrophobe, qui a tendance à se trouver enfoui ou dans un segment transmembranaire ; négatif = hydrophile, plutôt en surface.')}</th>
   <th>hydrophile ← → hydrophobe</th><th>Codons${hint('Codons de l’ADN qui donnent cet acide aminé dans le code génétique standard. Leur usage relatif dépend de l’espèce : voir la section Usage des codons.')}</th></tr></thead><tbody>${groups}
   <tr class="aahead"><td colspan="8" style="background:var(--bad-soft);border-left:4px solid var(--bad)"><b>Codons stop</b> <span class="muted">fin de la traduction</span></td></tr>
   <tr><td><b>*</b> <span class="muted">Stop</span></td><td colspan="6" class="muted">ocre (TAA), ambre (TAG), opale (TGA)</td><td class="mono">${codonsOf('*').join(' ')}</td></tr></tbody></table></div>`;
}
const AA_CLASS_NOTE={np:'chaînes carbonées, cœur hydrophobe des protéines',ar:'cycles, absorbent à 280 nm (Trp et Tyr)',pol:'liaisons hydrogène, souvent en surface ou en site actif',ac:'chargés − au pH physiologique',ba:'chargés + au pH physiologique (His partiellement)'};
// tableau classique : première position en lignes, deuxième en colonnes, troisième à droite
function codeGridHTML(cc,tab,w){
  const id=+TS.gn_code||1,rna=TS.gn_fmt!=='dna',fm=TS.gn_show||'both';
  const B=[...'TCAG'],L=x=>rna?x.replace(/T/g,'U'):x;
  const line=c=>{const aa=trCodon(c,id),a=AAS.find(x=>x.l===aa),st=aa==='*';
    const name=st?'Stop':fm==='one'?aa:a.t+(fm==='both'?` (${aa})`:'');
    const extra=cc.n?` <span class="muted">${fmt(cc.counts[c]||0)}</span>`:'';
    return`<div class="gcl${st?' stop':''}"><span class="mono">${L(c)}</span> <span class="arr">→</span> <span class="aa">${st?'<b class="stopmark">*</b>':esc(name)}</span>${extra}</div>`};
  const rows=B.map(b1=>`<tr><th class="pos">${L(b1)}</th>${B.map(b2=>`<td>${B.map(b3=>line(b1+b2+b3)).join('')}</td>`).join('')}<th class="pos3">${B.map(b3=>`<div>${L(b3)}</div>`).join('')}</th></tr>`).join('');
  const ov=Object.entries(gcode(id).ov);
  return`<div class="gcwrap"><div class="gchead">Deuxième position</div>
   <table class="gcode"><thead><tr><th></th>${B.map(b=>`<th>${L(b)}</th>`).join('')}<th></th></tr></thead><tbody>${rows}</tbody></table>
   <div class="gcside gcleft">Première position</div><div class="gcside gcright">Troisième position</div></div>
  ${ov.length?`<p class="sub" style="margin:0">Écarts au code standard : ${ov.map(([c,a])=>`<b class="mono">${L(c)}</b> → ${a==='*'?'Stop':(AAS.find(x=>x.l===a)||{t:a}).t}`).join(', ')}.</p>`
   :`<p class="sub" style="margin:0">${id===11?'Mêmes codons que le code standard ; ce sont les codons d’initiation qui diffèrent (GTG et TTG sont fréquents).':'Code standard.'}</p>`}
  ${cc.n?`<p class="sub" style="margin:0">Le nombre gris après chaque codon est son comptage dans ${esc(cc.src||'la séquence choisie')} (${fmt(cc.n)} codons).</p>`:''}`;
}
function usageHTML(g,cc,tab,w){
  if(!cc.n)return'<p class="muted" style="margin:0">Aucun codon à compter : choisissez une autre séquence (le document n’a peut-être pas de CDS annoté).</p>';
  const c2=w?cai(g.seq,w):null;
  const rare=w?CODONS.filter(c=>(cc.counts[c]||0)>0&&w[c]<.1&&translate(c)!=='*'):[];
  const rows=[...'ACDEFGHIKLMNPQRSTVWY*'].map(aa=>{const f=codonsOf(aa),tot=f.reduce((s,c)=>s+(cc.counts[c]||0),0);
    return`<tr><td><b>${aa}</b> ${aa==='*'?'Stop':AAS.find(x=>x.l===aa).t}</td><td class="num">${fmt(tot)}</td>
     <td>${f.map(c=>{const n=cc.counts[c]||0,p=tot?n/tot:0,ww=w?w[c]:null;
      return`<span class="cod${ww!=null&&ww<.1&&n?' bad':''}"><b class="mono">${c}</b> ${fmt(n)} <span class="muted">${pct(p)}</span>${ww!=null?` <span class="muted">w ${n2(ww)}</span>`:''}</span>`}).join('')}</td></tr>`}).join('');
  return`<div class="kv"><span>${esc(g.name)}</span><span><b>${fmt(cc.n)}</b> codons</span>
   ${tab&&tab.builtin?`<span class="muted">table intégrée : proportions publiées arrondies</span>`:''}
   ${c2?`<span>CAI <b>${n2(c2.cai)}</b> <span class="muted">(${fmt(c2.n)} codons notés, table « ${esc(tab.name)} »)</span></span>`:'<span class="muted">Choisissez une table de référence pour obtenir le CAI et les codons rares.</span>'}</div>
  ${rare.length?`<p class="bad" style="margin:0">Codons rares pour cette table (poids < 0,1) présents dans la séquence : ${rare.map(c=>`${c} (${fmt(cc.counts[c])})`).join(', ')}.</p>`:w?'<p class="ok" style="margin:0">Aucun codon rare pour cette table.</p>':''}
  <div class="tscroll"><table class="t"><thead><tr><th>Acide aminé</th><th>Total</th><th>Codons</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
