/* --- Importer : séquences, enzymes, amorces ------------------------------------------------
   Les imports étaient dispersés — les enzymes au bas de l'onglet Enzymes, les marqueurs dans
   le gel, les séquences dans leur propre outil, les amorces nulle part. Ils sont réunis ici,
   un onglet par sorte, parce que ce qu'on importe vient d'un même endroit : le laboratoire. */
const IMP_TABS=[['seq','Séquences'],['enz','Enzymes et marqueurs'],['pr','Amorces']];
const impTab=()=>IMP_TABS.some(([k])=>k===TS.imp_tab)?TS.imp_tab:'seq';
function toolBank(){
  const t=impTab();
  const barre=`<div class="subtabs" role="tablist" aria-label="Ce que vous importez">${IMP_TABS.map(([k,l])=>`<button role="tab" data-act="imptab" data-imptab="${k}" aria-selected="${k===t}">${l}</button>`).join('')}</div>`;
  return barre+({seq:impSeq,enz:impEnz,pr:impPr})[t]();
}
function bankOut(){
  return({seq:impSeqOut,enz:impEnzOut,pr:impPrOut})[impTab()]();
}

/* --- Import adaptatif : reconnaître ce que la banque a réellement rendu --- */
const DNA_ALPHA=/^[ACGTURYSWKMBDHVN]+$/,AA_ALPHA=/^[ACDEFGHIKLMNPQRSTVWYXBZJUO*]+$/;
function uniprotRecord(raw){
  const sq=raw.match(/^SQ\s+SEQUENCE\s+\d+\s+AA\b[^\n]*$/m);
  if(!sq)return null;
  let body=raw.slice(raw.indexOf(sq[0])+sq[0].length);
  const end=body.indexOf('//');if(end>=0)body=body.slice(0,end);
  const seq=body.replace(/[\s\d]/g,'').toUpperCase();
  if(!seq||/[^ACDEFGHIKLMNPQRSTVWYXBZJUO*]/.test(seq))return null;
  const id=(raw.match(/^ID\s+(\S+)/m)||[])[1]||'';
  const acc=(raw.match(/^AC\s+([^;\s]+)/m)||[])[1]||id.split('_')[0];
  const de=(raw.match(/^DE\s+(.+)$/m)||[])[1]||'';
  return{kind:'protein',format:'uniprot',name:acc||'protéine',seq,header:[id,de].filter(Boolean).join(' · ')};
}
const PROT_MSG='Pas de séquence d’ADN, mais une protéine a été détectée : copiez-la ou traduisez-la en ADN.';
function classifyImport(text,fname){
  const raw=String(text||'').trim();
  if(!raw)return{kind:'unknown',why:'texte vide'};
  if(/^LOCUS\b/m.test(raw))return{kind:'dna',format:'genbank'};
  const uni=uniprotRecord(raw);if(uni)return uni;
  if(/^ID\s+\S+/m.test(raw)&&/^SQ\s/m.test(raw))return{kind:'dna',format:'embl'};
  let header='',body=raw;
  if(raw[0]==='>'){const i=raw.indexOf('\n');header=(i<0?raw.slice(1):raw.slice(1,i)).trim();body=i<0?'':raw.slice(i+1);const j=body.search(/\n>/);if(j>=0)body=body.slice(0,j)}
  const clean=body.toUpperCase().replace(/[\s\d.-]/g,'');
  if(!clean)return{kind:'unknown',why:'aucune séquence'}
  const tok=(header.split(/\s+/)[0]||'').split('|'),acc=(tok.length>=3?tok[1]:tok[0])||'';
  const name=acc||String(fname||'').replace(/^.*\//,'').replace(/\.(fasta|fa|faa|txt)$/i,'')||'séquence';
  const dna=DNA_ALPHA.test(clean),prot=AA_ALPHA.test(clean);
  const acgt=(clean.match(/[ACGTU]/g)||[]).length/clean.length;
  const std=(clean.match(/[ACDEFGHIKLMNPQRSTVWY]/g)||[]).length/clean.length;
  if(/^(?:sp|tr)\|/i.test(header)&&prot&&clean.length>=4)return{kind:'protein',name,seq:clean,header};
  if(dna&&acgt>=.9&&(/[TU]/.test(clean)||clean.length>=30))return{kind:'dna',name,seq:clean,header};
  if(prot&&std>=.75&&clean.length>=10)return{kind:'protein',name,seq:clean,header};
  return{kind:'unknown',name,seq:clean,header,why:`alphabet mixte (${fmt(clean.length)} caractères)`};
}
function proteinImport(imp){
  const seq=imp.seq||'',shown=seq.length>3000?seq.slice(0,3000):seq;
  return`<div class="pv"><div class="pvhead"><b>Aucune séquence d’ADN — protéine détectée</b><span class="muted">${esc(imp.name||'protéine')} · ${fmt(seq.length)} aa</span></div>
   <p class="sub" style="margin:0">Cette entrée ne contient pas d’ADN exploitable comme plasmide. Sa séquence protéique, elle, est importable : copiez-la en FASTA ou traduisez-la en ADN avec la table de codons de votre choix.</p>
   <pre class="pvseq">${esc(shown.replace(/(.{60})/g,'$1\n'))}${seq.length>3000?'\n…':''}</pre>
   <div class="form">${field('imp-tab','Table de codons',`<select id="imp-tab" data-k="imp_tab">${cuTables().map(t=>opt(t.name,t.name,t.name===(TS.imp_tab||PREF.codonTable))).join('')}</select>`)}</div>
   <div class="inline"><button class="btn primary" data-act="imp-dna">Traduire en ADN</button><button class="btn" data-act="imp-copy">Copier la protéine (FASTA)</button></div>
   <p class="sub" style="margin:0">La traduction inverse choisit pour chaque acide aminé le codon le plus fréquent de la table : c’est une séquence de synthèse pour le clonage, pas le gène naturel. Vérifiez les sites de restriction et le contexte d’expression avant de commander.</p></div>`;
}
function importPanel(){
  const imp=LAST.imp;if(!imp||imp.kind==='dna')return'';
  const k=BANKS[TS.bk_src]?TS.bk_src:'ncbi';if(imp.bank&&imp.bank!==k)return'';
  return imp.kind==='protein'?proteinImport(imp)
   :`<div class="pv"><div class="pvhead"><b>Contenu non reconnu comme ADN</b><span class="muted">${esc(imp.name||'')}</span></div><p class="sub" style="margin:0">${esc(imp.why||'')}${imp.header?` — en-tête : ${esc(trunc(imp.header,120))}`:''}. Choisissez comment l’interpréter.</p><pre class="pvseq">${esc((imp.seq||'').slice(0,600))}</pre><div class="inline"><button class="btn primary" data-act="imp-force">Ouvrir comme ADN</button><button class="btn" data-act="imp-copy">Copier en FASTA</button></div></div>`;
}
/* --- Atelier d'écriture : ADN, ARN ou protéine --- */
const NW_TYPES={dna:['ADN','Document complet : carte, enzymes, clonage.'],rna:['ARN','Traduction et copie ADN ; pas de carte plasmidique.'],protein:['Protéine','Traduction inverse en ADN ; pas de carte plasmidique.']};
const NW_ALPHA={dna:'ACGTRYSWKMBDHVN',rna:'ACGURYSWKMBDHVN',protein:'ACDEFGHIKLMNPQRSTVWYXBZJUO*'};
const nwSafe=n=>String(n||'').replace(/[\\/:*?"<>|]+/g,'_');
function nwParse(){
  const type=TS.nw_type||'dna',raw=String(TS.nw_seq||'');
  let header='',body=raw;
  const s=raw.replace(/\r/g,''),t=s.trimStart();
  if(t[0]==='>'){const i=t.indexOf('\n');header=(i<0?t.slice(1):t.slice(1,i)).trim();body=i<0?'':t.slice(i+1);const j=body.indexOf('\n>');if(j>=0)body=body.slice(0,j)}
  const clean=body.toUpperCase().replace(/[\s\d.-]/g,'');
  const allowed=NW_ALPHA[type]||NW_ALPHA.dna;
  const bad=[...new Set([...clean].filter(c=>!allowed.includes(c)))];
  const tok=(header.split(/\s+/)[0]||'').split('|'),hn=(tok.length>=3?tok[1]:tok[0])||'';
  const name=(TS.nw_name||'').trim()||hn;
  const gc=clean.length?Math.round(100*(clean.match(/[GC]/g)||[]).length/clean.length):0;
  const stops=(clean.match(/\*/g)||[]).length;
  let suggest=null;
  if(type!=='protein'&&!/[^ACGTRYSWKMBDHVNU]/.test(clean)){
    if(bad.includes('U')&&!bad.includes('T'))suggest='rna';
    else if(bad.includes('T')&&!bad.includes('U'))suggest='dna';
  }
  const proteinLike=/^[ACDEFGHIKLMNPQRSTVWYXBZJUO*]+$/.test(clean);
  if(!suggest&&type!=='protein'&&proteinLike&&clean.length>=4&&(bad.length||classifyImport(raw,'').kind==='protein'))suggest='protein';
  if(!suggest&&type==='protein'&&classifyImport(raw,'').kind==='dna'&&clean.length>=10)suggest='dna';
  return{type,header,seq:clean,bad,name,gc,stops,suggest};
}
function nwSuggest(p){
  if(!p.suggest||p.suggest===p.type)return'';
  const l=NW_TYPES[p.suggest][0],word=p.suggest==='protein'?'une protéine':p.suggest==='rna'?'de l’ARN':'de l’ADN';
  return`<p class="sub" style="margin:0">Cette séquence ressemble à ${word}. <button class="mini" data-act="nw-switch" data-kind="${p.suggest}">Passer en ${l}</button></p>`;
}
function nwStatsHTML(p){
  const type=p.type,meta=NW_TYPES[type]||NW_TYPES.dna;
  const stats=p.seq?`<span>${type==='protein'?`${fmt(p.seq.length)} acides aminés`:`${fmt(p.seq.length)} ${type==='rna'?'nucléotides':'pb'}`}</span>${type==='protein'?`<span>${fmt(p.stops)} codon${p.stops>1?'s':''} stop</span>`:`<span>GC ${p.gc} %</span>`}${p.header?`<span>En-tête : ${esc(p.header.slice(0,60))}</span>`:''}`:'<span class="muted">Saisissez une séquence, ou collez un FASTA.</span>';
  const msg=`${p.bad.length?`<p class="bad" style="margin:0">Caractères non valides pour ${meta[0]} : <b class="mono">${esc(p.bad.slice(0,12).join(' '))}</b></p>`:''}${nwSuggest(p)}${p.seq&&!p.bad.length?`<p class="ok" style="margin:0">Séquence valide : ${fmt(p.seq.length)} ${type==='protein'?'acides aminés':type==='rna'?'nucléotides':'bases'}.</p>`:''}`;
  return{stats,msg};
}
function nwStats(){
  const p=nwParse(),h=nwStatsHTML(p),st=$('#nw-stats'),msg=$('#nw-msg');
  if(st)st.innerHTML=h.stats;if(msg)msg.innerHTML=h.msg;
  $$('.nw-act').forEach(b=>{const a=b.dataset.act;if(a==='nw-copy')b.disabled=!p.seq;else b.disabled=!p.seq||p.bad.length>0});
  if(LAST.nwOut){LAST.nwOut=null;const o=$('#toolout');if(o)o.innerHTML=''}
}
function nwOut(){
  const o=LAST.nwOut;if(!o||o.kind!=='protein')return'';
  return`<div class="pv"><div class="pvhead"><b>Traduction</b><span class="muted">${fmt(o.aa.length)} aa</span></div><pre class="pvseq">>${esc(nwSafe(o.name||'traduction'))}\n${esc(o.aa.replace(/(.{60})/g,'$1\n'))}</pre><div class="inline"><button class="btn" data-act="nw-pcopy">Copier la protéine</button></div><p class="sub" style="margin:0">Code standard, cadre 1 ; * = codon stop.</p></div>`;
}
function nwReset(){TS.nw_type='dna';TS.nw_name='';TS.nw_seq='';TS.nw_circ=false;TS.nw_annot=true;TS.nw_tab='';LAST.nwOut=null}
function toolNew(){
  const type=TS.nw_type||'dna',meta=NW_TYPES[type]||NW_TYPES.dna,p=nwParse(),h=nwStatsHTML(p),dis=!p.seq||p.bad.length?' disabled':'';
  return`<p class="sub" style="margin:0">Écrivez une séquence ou <label class="link" for="file">ouvrez un fichier</label>. ${meta[1]}</p>
  <div class="field"><span class="lbl">Molécule</span><div class="radios">${Object.entries(NW_TYPES).map(([k,v])=>`<label><input type="radio" name="nw_type" value="${k}" data-k="nw_type" data-rerender${k===type?' checked':''}> ${v[0]}</label>`).join('')}</div></div>
  <div class="form">${field('nw-name','Nom',`<input id="nw-name" data-k="nw_name" value="${esc(TS.nw_name||'')}" placeholder="${type==='protein'?'Protéine écrite':type==='rna'?'ARN écrit':'Séquence écrite'}" autocomplete="off">`)}</div>
  ${field('nw-seq',type==='protein'?'Séquence protéique':type==='rna'?'Séquence ARN':'Séquence ADN',`<textarea id="nw-seq" data-k="nw_seq" rows="9" spellcheck="false" autocomplete="off" placeholder="${type==='protein'?'MSTN… (une lettre par acide aminé)':type==='rna'?'AUGGCU… (FASTA accepté)':'ATGCGT… (FASTA accepté)'}">${esc(TS.nw_seq||'')}</textarea>`)}
  <div id="nw-stats" class="kv">${h.stats}</div>
  <div id="nw-msg">${h.msg}</div>
  ${type==='dna'?`<div class="inline"><label><input type="checkbox" id="nw-circ" data-k="nw_circ"${TS.nw_circ?' checked':''}> Circulaire</label><label><input type="checkbox" id="nw-annot" data-k="nw_annot"${TS.nw_annot!==false?' checked':''}> Reconnaître les éléments de la bibliothèque</label></div>`:''}
  ${type==='protein'?`<div class="form">${field('nw-tab','Table de codons',`<select id="nw-tab" data-k="nw_tab">${cuTables().map(t=>opt(t.name,t.name,t.name===(TS.nw_tab||PREF.codonTable))).join('')}</select>`)}</div>`:''}
  <div class="inline">
    ${type==='dna'?`<button class="btn primary nw-act" data-act="nw-create"${dis}>Créer le document</button><button class="btn nw-act" data-act="nw-copy"${!p.seq?' disabled':''}>Copier l’ADN</button>`:''}
    ${type==='rna'?`<button class="btn primary nw-act" data-act="nw-cdna"${dis}>Créer la copie ADN</button><button class="btn nw-act" data-act="nw-rprot"${dis}>Traduire en protéine</button><button class="btn nw-act" data-act="nw-copy"${!p.seq?' disabled':''}>Copier l’ARN</button>`:''}
    ${type==='protein'?`<button class="btn primary nw-act" data-act="nw-pdna"${dis}>Traduire en ADN</button><button class="btn nw-act" data-act="nw-copy"${!p.seq?' disabled':''}>Copier la protéine</button>`:''}
    <button class="btn" data-act="nw-clear">Effacer</button>
  </div>
  <div id="toolout" class="out"></div>`;
}
function bankSearch(q){q=(q||'').trim();if(!q)return toast('Saisissez un mot-clé (nom de plasmide, gène, protéine).');
  const k=BANKS[TS.bk_src]?TS.bk_src:'ncbi',b=BANKS[k],web={addgene:'Addgene',uniprot:'UniProt',ensembl:'Ensembl'}[k];
  if(web){LAST.bankSearch={state:'web',q,src:k,bank:web,url:b.search(q)};try{window.open(b.search(q),'_blank','noopener')}catch{}return updateToolOut()}
  const db=k==='ncbiprot'?'protein':'nuccore',base='https://eutils.ncbi.nlm.nih.gov/entrez/eutils/';
  const bank=k==='ncbiprot'?'NCBI Protein':'NCBI Nucleotide',unit=k==='ncbiprot'?'aa':'pb';
  LAST.bankSearch={state:'load',q,src:k,bank,unit,web:b.search(q)};updateToolOut();
  fetch(base+`esearch.fcgi?db=${db}&term=${encodeURIComponent(q)}&retmode=json&retmax=15`,{cache:'no-store'})
    .then(r=>r.ok?r.json():Promise.reject(new Error('réponse '+r.status+' de NCBI')))
    .then(j=>{const ids=(j.esearchresult&&j.esearchresult.idlist)||[];if(!ids.length)throw new Error('aucun résultat');
      return fetch(base+`esummary.fcgi?db=${db}&id=${ids.join(',')}&retmode=json`,{cache:'no-store'}).then(r=>r.json()).then(sj=>{
        LAST.bankSearch={state:'ok',q,src:k,bank,unit,web:b.search(q),list:ids.map(id=>{const x=(sj.result&&sj.result[id])||{};return{id,acc:x.accessionversion||id,title:(x.title||'').slice(0,160),len:+x.slen||0}})};
        updateToolOut()})})
    .catch(e=>{LAST.bankSearch={state:'err',q,src:k,bank,web:b.search(q),msg:/fetch|network|Failed|CORS|bloqu/i.test(e.message||'')?'le navigateur a bloqué l’appel à NCBI':e.message};updateToolOut()})}
function impSeq(){
  const k=BANKS[TS.bk_src]?TS.bk_src:'ncbi',b=BANKS[k],id=bankId(TS.bk_id),u=id?b.file(id):'';
  const searchable=['ncbi','ncbiprot','ensembl','uniprot','addgene'].includes(k);
  const sl=k==='uniprot'?'Chercher une protéine':k==='ensembl'?'Chercher un gène':k==='addgene'?'Chercher sur Addgene':'Chercher par nom';
  const sp=k==='ensembl'?`<select id="bk-sp" data-k="bk_sp" data-rerender aria-label="Espèce">${ENS_SPECIES.map(([v,n])=>opt(v,n,v===(TS.bk_sp||'homo_sapiens'))).join('')}</select>`:'';
  return`<p class="sub">Deux chemins. <b>Import direct</b> : il ne marche que si la page a le droit d’appeler la banque, ce que le navigateur refuse souvent à une page publiée comme celle-ci. <b>Chemin sûr</b> : « Ouvrir la fiche », vous récupérez le fichier chez la banque, puis vous le collez ci-dessous ou vous le déposez n’importe où sur la fenêtre. Rien n’est envoyé ailleurs : la demande va à la banque choisie, avec le seul identifiant que vous tapez.</p>
  ${k==='uniprot'||k==='ncbiprot'?`<p class="sub" style="margin:0">Cette banque rend une protéine : l’import propose de la prévisualiser, de la copier ou de la <b>traduire en ADN</b> avec la table de codons de votre choix.</p>`:''}
  <div class="form">${field('bk-src','Banque',`<select id="bk-src" data-k="bk_src" data-rerender>${Object.entries(BANKS).map(([x,v])=>opt(x,v.name,x===k)).join('')}</select>`)}
   ${field('bk-id',k==='url'?'Adresse du fichier':'Identifiant',`<input id="bk-id" data-k="bk_id" data-live value="${esc(TS.bk_id||'')}" placeholder="${esc(b.ph)}" spellcheck="false" autocomplete="off">`)}</div>
  ${searchable?`<div class="form">${field('bk-q',sl,`<div class="inline"><input id="bk-q" data-k="bk_q" value="${esc(TS.bk_q||'')}" placeholder="${esc(k==='addgene'?'GFP, Cas9, pUC19…':k==='uniprot'?'p53, GFP…':k==='ensembl'?'BRCA2, TP53…':'pUC19, GFP, Cas9…')}" spellcheck="false" autocomplete="off">${sp}<button class="mini" data-act="bank-search">Chercher</button></div>`)}</div>
   ${k==='addgene'?`<p class="sub" style="margin:0">Addgene n’ouvre pas son catalogue à une page locale (connexion et licence) : « Chercher » ouvre ses résultats dans un nouvel onglet. Revenez avec le numéro du plasmide, ou collez l’adresse de sa fiche dans le champ Identifiant.</p>`:''}
   ${k==='ensembl'?`<p class="sub" style="margin:0">Utilisez le symbole officiel du gène. La recherche en texte libre reste sur ensembl.org.</p>`:''}`:''}
  <div id="toolout" class="out"></div>
  <details class="box"${TS.bk_open===false?'':' open'}><summary>Coller un enregistrement (GenBank, FASTA, EMBL…)</summary><div>
   <p class="sub">Chez NCBI : « Send to » → « Complete Record » → « File » → format <b>GenBank (full)</b>, puis ouvrez le fichier et copiez tout, ou déposez-le directement sur cette fenêtre. Chez Ensembl et UniProt, le bouton de téléchargement donne du FASTA. Le collage accepte GenBank, FASTA et EMBL.</p>
   <textarea id="bk-txt" data-k="bk_txt" rows="6" spellcheck="false" placeholder="LOCUS       ...   ou   >NM_000249.4 ..."></textarea>
   <div class="inline"><button class="btn primary" data-act="bank-paste">Ouvrir la séquence collée</button></div></div></details>`;
}
function impSeqOut(){
  const k=BANKS[TS.bk_src]?TS.bk_src:'ncbi',b=BANKS[k],id=bankId(TS.bk_id),st=LAST.bank,file=id?b.file(id):'';
  const sr=LAST.bankSearch&&LAST.bankSearch.src===k?LAST.bankSearch:null;
  const lab=k.startsWith('ncbi')?'NCBI':k==='ensembl'?'Ensembl':k==='uniprot'?'UniProt':k==='addgene'?'Addgene':'';
  const act=`<div class="inline"><button class="btn primary" data-act="bank-get"${id&&file?'':' disabled'}>Importer</button>
   ${id&&lab?`<a class="btn" href="${esc(b.page(id))}" target="_blank" rel="noopener noreferrer">Ouvrir la fiche ${lab}</a>`:''}
   ${id&&b.seqPage?`<a class="btn" href="${esc(b.seqPage(id))}" target="_blank" rel="noopener noreferrer">Voir les séquences</a>`:''}
   ${id&&file?`<button class="btn" data-act="bank-copy">Copier l’adresse du fichier</button>`:''}</div>
   ${id&&file?`<p class="sub mono" style="margin:0;overflow-wrap:anywhere">${esc(file)}</p>`:''}
   ${id&&!file?`<p class="sub" style="margin:0">Cette banque demande une connexion : ouvrez la fiche, téléchargez l’enregistrement GenBank, puis collez-le ci-dessous.</p>`:''}`;
  const search=!sr?'':sr.state==='load'?`<div class="pv"><b>Recherche « ${esc(sr.q)} » sur ${esc(sr.bank)}…</b></div>`
   :sr.state==='web'?`<div class="pv"><div class="pvhead"><b>Recherche ${esc(sr.bank||'')}</b><span class="muted">nouvel onglet</span></div><p class="sub" style="margin:4px 0 8px">La recherche « ${esc(sr.q)} » s’est ouverte sur ${esc(sr.bank||'le site')}. Revenez avec l’identifiant trouvé, ou collez l’enregistrement ci-dessous.</p><a class="btn" href="${esc(sr.url||'#')}" target="_blank" rel="noopener noreferrer">Rouvrir la recherche ${esc(sr.bank||'')}</a></div>`
   :sr.state==='err'?`<div class="pv"><b class="bad">Recherche impossible</b><p class="sub" style="margin:4px 0 0">${esc(sr.msg)}.</p><p style="margin:6px 0 0"><a class="btn" href="${esc(sr.web||'#')}" target="_blank" rel="noopener noreferrer">Chercher sur ${esc(sr.bank||'le site')}</a></p></div>`
   :`<div class="pv"><div class="pvhead"><b>Résultats pour « ${esc(sr.q)} »</b><span class="muted">${sr.list.length} sur ${esc(sr.bank)}</span></div><div class="tscroll pvfeat"><table class="t"><thead><tr><th>Référence</th><th>Titre</th><th class="num">Taille</th><th></th></tr></thead><tbody>${sr.list.map(x=>`<tr><td class="mono">${esc(x.acc)}</td><td><b>${esc(trunc(x.title,72))}</b>${x.sub?`<div class="sub">${esc(x.sub)}</div>`:''}</td><td class="num">${x.len?fmt(x.len)+' '+sr.unit:'–'}</td><td><button class="mini" data-act="bank-open" data-bid="${esc(x.id)}">Ouvrir</button></td></tr>`).join('')}</tbody></table></div></div>`;
  const msg=!st?`<p class="muted" style="margin:0">${k==='addgene'?'Collez le numéro du plasmide ou l’adresse de sa fiche, puis « Importer » : la séquence se télécharge sur Addgene après connexion.':'Saisissez un identifiant, puis « Importer ».'}</p>`
   :st.state==='load'?`<p class="muted" style="margin:0">Demande en cours auprès de ${esc(st.bank)}…</p>`
   :st.state==='ok'?`<p class="ok" style="margin:0">« ${esc(st.name)} » importé : ${fmt(st.len)} pb.</p>`
   :`<div><p class="bad" style="margin:0 0 6px">Import impossible : ${esc(st.msg)}</p><p class="sub" style="margin:0">${esc(st.hint||'')}</p></div>`;
  const imp=importPanel();
  return search+act+(imp||msg);
}
