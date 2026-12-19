/* --- Clonage Golden Gate : enzyme de type IIS, extrémités choisies --- */
function toolGg(){
  const m=TS.gg_mode==='sim'?'sim':'design',v=docById(TS.gg_v),e=ggE();
  const radio=(val,lab)=>`<label><input type="radio" name="gg_mode" value="${val}" data-k="gg_mode" data-rerender${m===val?' checked':''}> ${lab}</label>`;
  let h=`<p class="sub">Assemblage en une seule réaction par une enzyme de type IIS : elle coupe hors de son site, laisse des extrémités cohésives choisies et ne reste pas dans le construit.</p>
  <div class="form two"><div class="field"><span class="lbl">Étape${hint('Concevoir : l’outil choisit les extrémités et dessine les amorces qui ajoutent les sites à chaque partie. Simuler : digère les documents cochés et assemble les pièces dont les extrémités correspondent.')}</span><div class="radios">${radio('design','Concevoir les amorces')}${radio('sim','Simuler l’assemblage')}</div></div>
   ${field('gg-e','Enzyme',`<select id="gg-e" data-k="gg_e" data-rerender data-search>${ggEnz().map(x=>opt(x.name,`${x.name} (${x.site}, ${x.c2-x.c} nt)`,x===e)).join('')}</select>`)}</div>
  <div class="form">${field('gg-v','Vecteur de destination',`<select id="gg-v" data-k="gg_v" data-rerender>${docOptions(v.id)}</select>`)}</div>`;
  if(m==='design')h+=`<div class="lanes"><span class="lbl">Parties, dans l’ordre du construit${hint('Une partie par ligne : document, région (séquence entière ou sélection en cours) et orientation. La première partie suit l’extrémité amont du vecteur, la dernière précède l’extrémité aval. Jusqu’à 8 parties de 40 pb ou plus.')}</span>${TS.gg_parts.map((p,i)=>{const d=docById(p.doc);
    return`<div class="lane gg"><b>${i+1}</b><select data-ggp="${i}:doc" aria-label="Document, partie ${i+1}">${docOptions(d.id)}</select><select data-ggp="${i}:r" aria-label="Région, partie ${i+1}">${opt('all','entière',p.r==='all'||(p.r!=='sel'&&p.r!=='zone'))}${d.sel?opt('sel',`sélection ${range1(d.sel.start,d.sel.len,d.seq.length)}`,p.r==='sel'):''}${opt('zone','zone choisie',p.r==='zone')}${d.features.some(f=>!f.hidden)?`<optgroup label="Élément annoté">${d.features.map((f,k)=>f.hidden?'':opt('f'+k,`${trunc(f.name,22)} · ${range1(f.start,f.len,d.seq.length)}`,false)).join('')}</optgroup>`:''}</select><select data-ggp="${i}:flip" aria-label="Orientation, partie ${i+1}">${opt('0','sens',p.flip!=='1')}${opt('1','antisens',p.flip==='1')}</select><button class="mini" data-act="gg-del" data-li="${i}" aria-label="Retirer la partie ${i+1}"${TS.gg_parts.length<2?' disabled':''}>×</button></div>`}).join('')}
   <div><button class="mini" data-act="gg-add"${TS.gg_parts.length>=8?' disabled':''}>+ Ajouter une partie</button></div></div>
  <div class="form">${field('gg-pad','Bases d’appui avant le site',`<input id="gg-pad" data-k="gg_pad" data-live value="${esc(TS.gg_pad)}" spellcheck="false" autocomplete="off">`)}${field('gg-tm','Tm visée de la partie hybridée (°C)',`<input id="gg-tm" type="number" min="50" max="72" data-k="gg_tm" data-live value="${esc(TS.gg_tm)}">`)}</div>`;
  else{const others=DOCS.filter(d=>d!==v),ns=d=>{const n=findSites(d.seq,d.circular,e).length;return`${n} site${n>1?'s':''}`};
    h+=`<div class="field"><span class="lbl">Avec le vecteur, dans la réaction${hint('Cochez les plasmides donneurs ou les produits PCR mis dans la réaction. Chacun est digéré par l’enzyme ; seules les pièces sans site restent.')}</span>${others.length?`<div class="radios">${others.map(d=>`<label><input type="checkbox" data-ggs="${d.id}"${TS.gg_sim.includes(d.id)?' checked':''}> ${esc(d.name)} <span class="muted">(${fmt(d.seq.length)} pb${d.circular?', circ.':''}, ${ns(d)})</span></label>`).join('')}</div>`:'<p class="muted" style="margin:0">Ouvrez ou créez d’abord les documents à assembler.</p>'}</div>`}
  return h+`<details class="help"><summary aria-label="Comment l’assemblage est conçu" title="Comment l’assemblage est conçu">?</summary><div class="helpbox">${PREF.lang==='en'?GG_HELP_EN:GG_HELP}</div></details><div id="toolmap">${cloneMap()}</div><div id="toolout" class="out"></div>`;
}
function ggOut(){const v=docById(TS.gg_v),e=ggE();return TS.gg_mode==='sim'?ggSimOut(v,e):ggDesignOut(v,e)}
function ggDesignOut(v,e){
  const parts=ggParts(),key=[e.name,v.id,...parts.map(p=>[p.doc.id,p.r.start,p.r.len,p.flip].join(':'))].join('|');
  if(TS.gg_key!==key){TS.gg_key=key;TS.gg_oh=[]}
  const g=ggDesign(v,e,parts,{pad:TS.gg_pad,tmT:Math.max(50,Math.min(72,+TS.gg_tm||60)),choice:TS.gg_oh}),k=g.k,N=parts.length;LAST.gg={g,v,e,parts};
  const nm=i=>`${i+1} · ${esc(trunc(parts[i].name,24))}`,fixed=oh=>`<td class="pseq"><b>${oh}</b> <span class="muted">fixée par le vecteur</span></td>`;
  const rows=[`<tr><td>vecteur → ${nm(0)}</td>${fixed(g.Oa)}</tr>`,
    ...g.junctions.map((j,x)=>`<tr><td>${nm(x)} → ${nm(x+1)}</td><td><select data-ggoh="${x}" aria-label="Extrémité de la jonction ${x+1}">${j.cands.map(c=>opt(c.ws,`${c.oh} (${c.off>0?'+':c.off<0?'−':''}${Math.abs(c.off)})${c.w>=100?' · à éviter':c.w>=10?' · proche d’une autre':c.w?' · sans G ni C':''}`,c.ws===j.ws)).join('')}</select></td></tr>`),
    `<tr><td>${nm(N-1)} → vecteur</td>${fixed(g.Ob)}</tr>`].join('');
  const notes=[...g.check.map(x=>`<li${x.bad?' class="bad"':''}>${esc(x.msg)}</li>`),
    ...g.internal.map((x,i)=>x>0?`<li class="bad">Partie ${nm(i)} : ${x} site${x>1?'s':''} ${e.name} interne${x>1?'s':''}, la partie serait recoupée. Supprimez-le${x>1?'s':''} par une mutation silencieuse (outil Mutagenèse).</li>`:'')].filter(Boolean);
  if(g.inProduct>g.internal.reduce((s,x)=>s+Math.max(0,x),0))notes.push(`<li class="bad">Une jonction recrée un site ${e.name} : choisissez une autre extrémité.</li>`);
  if(g.bbLen<1500)notes.push(`<li>Le squelette gardé ne fait que ${fmt(g.bbLen)} pb : est-ce bien le vecteur de destination ?</li>`);
  const pr=g.list.map(p=>{const r=p.seq.slice(g.head.length);return`<tr><td>${p.name}</td><td class="pseq"><i>${g.head.toLowerCase()}</i><b>${r.slice(0,k)}</b>${r.slice(k)}</td><td>${p.seq.length}</td><td>${Math.round(p.tm)} °C (${p.anneal} nt)</td></tr>`}).join('');
  return`<div class="kv"><span>Squelette du vecteur : ${fmt(g.bbLen)} pb</span><span>Extrémités : ${g.ohs.join(' → ')}</span><span>Construit : <b>${fmt(g.seq.length)} pb</b></span></div>
  <div class="tscroll"><table class="t"><thead><tr><th>Jonction</th><th>Extrémité cohésive${hint('Entre parenthèses : position du début de l’extrémité par rapport à la jonction (0 : premières bases de la partie suivante, −4 : dernières bases de la précédente). Les extrémités sont classées de la meilleure à la moins bonne.')}</th></tr></thead><tbody>${rows}</tbody></table></div>
  ${notes.length?`<ul class="plain">${notes.join('')}</ul>`:`<p class="ok" style="margin:0">Aucun conflit entre les ${g.ohs.length} extrémités, pas de site interne.</p>`}
  <div class="tscroll"><table class="t"><thead><tr><th>Amorce</th><th>Séquence 5′→3′ (appui, site et espaceur en minuscules ; extrémité en gras)</th><th>Long.</th><th>Tm hybridée</th></tr></thead><tbody>${pr}</tbody></table></div>
  <div class="kv">${g.amplicons.map((a,i)=>`<span>PCR partie ${i+1} : ${fmt(a.seq.length)} pb</span>`).join('')}</div>
  <div class="inline"><button class="btn" data-act="gg-copy">Copier les amorces</button></div>
  ${CUT}<div class="inline"><button class="btn primary" data-act="gg-make">Créer le construit</button><button class="btn" data-act="gg-pcr">Créer les produits PCR</button></div>${previewHTML(PROD.gg())}`;
}
function ggSimOut(v,e){
  const donors=TS.gg_sim.map(id=>DOCS.find(d=>d.id===id)).filter(d=>d&&d!==v);
  if(!donors.length)return'<p class="muted" style="margin:0">Cochez les documents mis dans la réaction avec le vecteur.</p>';
  const r=ggSimulate(v,donors,e),bb=r.chain[0];LAST.ggs={r,v,e,donors};
  const end=x=>x?`<span class="pseq">${x}</span>`:'<span class="muted">franche</span>';
  const rows=[`<tr><td>${esc(v.name)} <span class="muted">(squelette)</span></td><td>${fmt(bb.seq.length)} pb</td><td>${end(bb.left.oh)}</td><td>${end(bb.right.oh)}</td><td>oui</td></tr>`,
    ...r.pool.map((f,i)=>`<tr><td>${esc(f.src)}</td><td>${fmt(f.seq.length)} pb</td><td>${end(f.left.oh)}</td><td>${end(f.right.oh)}</td><td>${r.used.has(i)?'oui':'<span class="muted">non</span>'}</td></tr>`)].join('');
  const empty=donors.filter(d=>!r.pool.some(f=>f.src===d.name)),notes=[...r.notes,...empty.map(d=>`« ${d.name} » ne libère aucune pièce sans site ${e.name}`)];
  return`<div class="tscroll"><table class="t"><thead><tr><th>Pièce libérée</th><th>Taille</th><th>Extrémité gauche</th><th>Extrémité droite</th><th>Utilisée</th></tr></thead><tbody>${rows}</tbody></table></div>
  ${notes.length?`<ul class="plain">${notes.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
  ${r.status==='closed'?`<p class="ok" style="margin:0">Assemblage fermé : vecteur → ${r.chain.slice(1).map(f=>esc(f.src)+(f.flip?' (inversée)':'')).join(' → ')} → vecteur, plasmide de <b>${fmt(r.seq.length)} pb</b>.</p>
  ${CUT}<div class="inline"><button class="btn primary" data-act="gg-sim-make">Créer le plasmide</button></div>${previewHTML(PROD.ggs())}`
  :`<p class="bad" style="margin:0">L’assemblage ne se referme pas : aucune pièce ne porte l’extrémité <b>${r.need}</b> qui doit suivre « ${esc(r.after)} ».</p>`}`;
}
// Formulaires POST relevés sur les sites eux-mêmes (champs, noms et valeurs vérifiés le 23 octobre 2026).
// [libellé, code CHOPCHOP, code CRISPOR] ; '' = pas de code chez ce service.
const GENOMES=[['Choisir le génome sur place',''  ,''],
 ['Aucun génome : efficacité seule (CRISPOR)','','noGenome'],
 ['Homo sapiens (GRCh38 / hg38)','hg38','hg38'],
 ['Homo sapiens (GRCh37 / hg19)','hg19','hg19'],
 ['Mus musculus (mm10)','mm10','mm10'],
 ['Mus musculus (GRCm39)','Mus_musculus_GRCm39','mm39'],
 ['Rattus norvegicus (rn6)','rn6','rn6'],
 ['CHO-K1 (Cricetulus griseus)','CHOK1_Dec2020','GCF_003668045.3'],
 ['Danio rerio (danRer11)','danRer11','danRer11'],
 ['Drosophila melanogaster (dm6)','dm6','dm6'],
 ['Caenorhabditis elegans (ce11)','ce11','ce11'],
 ['Saccharomyces cerevisiae (sacCer3)','sacCer3','sacCer3'],
 ['Pichia pastoris (Komagataella)','Ppastoris_Dec2020','GCA_001708105.1'],
 ['Arabidopsis thaliana (TAIR10)','Athaliana','ensAraTha'],
 ['Escherichia coli BL21(DE3)','Escherichia_coli_BL21','GCA_000022665.2'],
 ['Spodoptera frugiperda (Sf9)','','faSfru31']];
const genome=()=>GENOMES[+TS.cr_gen||0]||GENOMES[0];
const CC_PAM=new Set(['NGG','NAG','NGA','NRG','NNAGAAW','NNGRRT']);
// PAM de CRISPOR correspondant au nôtre ; 1 = correspondance approchée (PAM ou longueur de guide différents)
const CR_PAM={NGG:['NGG'],NG:['NGN',1],NGA:['NGA'],NNGRRT:['NNGRRT'],NNAGAAW:['NNAGAA',1],NNNNGATT:['NNNNGMTT',1],TTTV:['TTTV']};
// champs envoyés à CHOPCHOP, remplis avec les réglages de l'outil
function chopFields(nuc,seq,name){
  const o=TS.cr_gc&&/^\s*(\d+)\s*[-–]\s*(\d+)/.exec(TS.cr_gc),cpf1=nuc.side===5,g=genome()[1];
  const f={fastaInput:`>${(name||'region').replace(/[^\w.-]+/g,'_')}\n${seq.replace(/(.{60})/g,'$1\n')}`,
    targetRadio:'WHOLE',forSelect:'knock-out',typeSelect:cpf1?'CPF1':'CRISPR',
    GC_MIN:o?o[1]:'30',GC_MAX:o?o[2]:'80'};
  if(g)f.genomeSelect=g;
  if(cpf1){f.gLengthCpf1=String(nuc.len);f.pamRadioCpf1='nonstandard';f.nonstandardCpf1=nuc.pam}
  else{f.gLengthCas9=String(nuc.len);
    if(CC_PAM.has(nuc.pam))f.pamRadioCas9=nuc.pam;else{f.pamRadioCas9='nonstandard';f.nonstandardCas9=nuc.pam}}
  return f;
}
// champs envoyés à CRISPOR : leur formulaire veut la séquence nue, un nom libre et un génome obligatoire
function crisporFields(nuc,seq,name){
  return{name:(name||'region').replace(/[^\w .-]+/g,'_').slice(0,60),seq,org:genome()[2]||'noGenome',pam:(CR_PAM[nuc.pam]||['NGG',1])[0],submit:'SUBMIT'};
}
// envoie un formulaire caché dans un nouvel onglet ; rien ne part avant ce clic
function postTo(url,fields){
  const f=document.createElement('form');f.method='post';f.action=url;f.target='_blank';f.rel='noopener';f.style.display='none';
  for(const[k,v]of Object.entries(fields)){const i=document.createElement(/\n/.test(v)?'textarea':'input');if(i.tagName==='INPUT')i.type='hidden';i.name=k;i.value=v;f.append(i)}
  // un champ nommé « submit » (CRISPOR) masque f.submit : passer par le prototype
  document.body.append(f);HTMLFormElement.prototype.submit.call(f);setTimeout(()=>f.remove(),2000);
}
const CR_CLONE={px330:{name:'pX330 / pSpCas9 (BbsI) : CACC… / AAAC…',f:'CACC',r:'AAAC'},
  lenti:{name:'lentiCRISPRv2, lentiGuide (BsmBI) : CACC… / AAAC…',f:'CACC',r:'AAAC'},
  bsai:{name:'Vecteur à BsaI : AGAT… / AAAC…',f:'AGAT',r:'AAAC'},none:{name:'Sans extension',f:'',r:''}};
// oligos à hybrider : le G initial, utile au promoteur U6, est ajouté s'il manque
function crOligos(sp,kind){
  const k=CR_CLONE[kind]||CR_CLONE.none,g=/^G/.test(sp)||!k.f?'':'G';
  return{f:k.f+g+sp,r:k.r+revcomp(g+sp),addedG:!!g};
}
const CR_HELP=`<b>Ce que fait l’outil, et ce qu’il ne fait pas</b>
<p>Il liste tous les protospacers de la nucléase choisie dans la région demandée, sur les deux brins, avec leur site de coupure. Il note chaque guide sur des <b>règles d’usage</b> et cherche les <b>sites proches dans les séquences que vous lui donnez</b>.</p>
<ul><li><b>Qualité</b> : GC entre 40 et 70 % (pénalité au-delà), pas de TTTT (terminateur de l’ARN polymérase III), pas de série de 5 bases identiques, pas d’épingle de 5 nt ou plus dans le guide, petit bonus pour un G en 3′ et un G en 5′ (transcription U6).</li>
<li><b>Spécificité</b> : score de Hsu et al. 2013, qui pondère chaque mésappariement selon sa position (ceux proches du PAM comptent beaucoup plus). 100 = aucun site proche trouvé.</li>
<li><b>Coupure</b> : Cas9 coupe à bouts francs 3 pb avant le PAM. Cas12a coupe en quinconce après la 18ᵉ base du protospacer et la 23ᵉ de l’autre brin, laissant 5 nt sortants en 5′.</li></ul>
<p><b>Limite importante.</b> Les hors-cibles ne sont cherchés que dans les documents que vous cochez : votre plasmide, votre amplicon, le fragment génomique que vous avez ouvert. Ce n’est <b>pas</b> une recherche sur un génome entier. Avant de commander un guide, passez la séquence dans un outil qui interroge le génome de votre espèce : CRISPOR (crispor.org), CHOPCHOP (chopchop.cbu.uib.no), Benchling ou IDT. Le bouton « Copier pour un outil en ligne » copie la région dans le presse-papiers ; rien n’est envoyé par le logiciel.</p>
<p>Le score d’efficacité sur cible de type Doench (Rule Set 2) n’est pas calculé : il demande un modèle appris que ce fichier n’embarque pas. La note de qualité ci-dessus ne le remplace pas.</p>`;
const CR_HELP_EN=`<b>What the tool does, and what it does not</b>
<p>It lists every protospacer of the chosen nuclease in the requested region, on both strands, with its cut site. It scores each guide on <b>rules of thumb</b> and looks for <b>close sites in the sequences you give it</b>.</p>
<ul><li><b>Quality</b>: GC between 40 and 70 % (penalty beyond), no TTTT (RNA polymerase III terminator), no run of 5 identical bases, no hairpin of 5 nt or more in the guide, a small bonus for a G at the 3′ end and a G at the 5′ end (U6 transcription).</li>
<li><b>Specificity</b>: Hsu et al. 2013 score, which weights each mismatch by its position (those close to the PAM count far more). 100 = no close site found.</li>
<li><b>Cut</b>: Cas9 cuts blunt 3 bp before the PAM. Cas12a cuts staggered after the 18th base of the protospacer and the 23rd of the other strand, leaving 5 nt 5′ overhangs.</li></ul>
<p><b>An important limit.</b> Off-targets are only looked for in the documents you tick: your plasmid, your amplicon, the genomic fragment you have opened. This is <b>not</b> a whole-genome search. Before ordering a guide, run the sequence through a tool that queries your species’ genome: CRISPOR (crispor.org), CHOPCHOP (chopchop.cbu.uib.no), Benchling or IDT. The “Copy for an online tool” button copies the region to the clipboard; the software sends nothing.</p>
<p>The Doench-type on-target efficiency score (Rule Set 2) is not computed: it needs a trained model this file does not carry. The quality score above is no substitute for it.</p>`;
