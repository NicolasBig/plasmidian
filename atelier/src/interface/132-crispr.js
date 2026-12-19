/* --- Atelier CRISPR : guides, hors-cibles, donneur HDR, envoi aux outils en ligne --- */
function toolCr(){
  const n=nucById(TS.cr_nuc),sel=S.sel;
  return`<p class="sub">Conception de guides sur le document courant, plasmide ou non (fragment génomique, amplicon, séquence collée). Choisissez la nucléase et la région, puis cochez les séquences où chercher les sites proches.</p>
  <div class="form two">${field('cr-nuc','Nucléase',`<select id="cr-nuc" data-k="cr_nuc" data-live>${NUCLEASES.map(x=>opt(x.id,x.name,x.id===n.id)).join('')}</select>`)}
   ${field('cr-reg','Région ciblée',`<select id="cr-reg" data-k="cr_reg" data-live>${opt('all','Document entier',!/^(sel|near)$/.test(TS.cr_reg)||!sel)}${sel?opt('sel',`Sélection ${range1(sel.start,sel.len)} (${fmt(sel.len)} pb)`,TS.cr_reg==='sel')+opt('near',`Autour de la sélection (± ${fmt(+TS.cr_win||30)} pb)`,TS.cr_reg==='near'):''}</select>`)}</div>
  <div class="form">${field('cr-gc','GC acceptée (%)',`<input id="cr-gc" data-k="cr_gc" data-live value="${esc(TS.cr_gc||'30-80')}" placeholder="30-80">`)}
   ${TS.cr_reg==='near'?field('cr-win','Fenêtre autour de la sélection (pb)',`<input id="cr-win" type="number" min="5" max="200" data-k="cr_win" data-live value="${esc(TS.cr_win||'30')}">`):''}
   ${field('cr-mm','Mésappariements cherchés',`<select id="cr-mm" data-k="cr_mm" data-live>${[0,1,2,3,4].map(k=>opt(k,k+(k>1?' au plus':''),k===+TS.cr_mm)).join('')}</select>`)}
   ${field('cr-clone','Oligos pour le vecteur',`<select id="cr-clone" data-k="cr_clone" data-live>${Object.entries(CR_CLONE).map(([k,v])=>opt(k,v.name,k===TS.cr_clone)).join('')}</select>`)}</div>
  <label class="inline"><input type="checkbox" data-k="cr_tttt" data-live${TS.cr_tttt?' checked':''}> Écarter les guides contenant TTTT</label>
  <div class="field"><span class="lbl">Chercher les sites proches dans${hint('Les hors-cibles ne sont cherchés que dans ces documents. Ce n’est pas une recherche sur un génome entier : vérifiez vos guides dans un outil qui interroge le génome de votre espèce.')}</span>
   <div class="radios col">${DOCS.map(d=>`<label><input type="checkbox" data-crs="${d.id}"${(TS.cr_scan||[]).includes(d.id)?' checked':''}> ${esc(d.name)} <span class="muted">(${fmt(d.seq.length)} pb)</span></label>`).join('')}</div></div>
  <label class="inline"><input type="checkbox" data-k="hd_on" data-rerender${TS.hd_on?' checked':''}> Concevoir un donneur ssODN (HDR) sur la sélection${hint('Oligo simple brin qui sert de matrice de réparation après la coupure : bras d’homologie de part et d’autre, modification au centre, et mutation qui empêche la nucléase de recouper le produit.')}</label>
  ${TS.hd_on?`<fieldset class="fs"><legend>Donneur ssODN</legend>
   ${sel?`<p class="sub">Modification sur la sélection <b>${range1(sel.start,sel.len)}</b> (${fmt(sel.len)} pb) : <span class="mono">${esc(trunc(region(S.seq,sel.start,sel.len),40))}</span></p>
   <div class="field"><span class="lbl">Modification</span><div class="radios">${[['sub','Substitution'],['ins','Insertion'],['del','Délétion']].map(([v,l])=>`<label><input type="radio" name="hd_type" value="${v}" data-k="hd_type" data-rerender${(TS.hd_type||'sub')===v?' checked':''}> ${l}</label>`).join('')}</div></div>
   ${(TS.hd_type||'sub')!=='del'?field('hd-x',(TS.hd_type||'sub')==='sub'?'Nouvelle séquence à la place de la sélection':'Bases à insérer au début de la sélection',`<input id="hd-x" data-k="hd_x" data-live value="${esc(TS.hd_x||'')}" spellcheck="false" autocomplete="off">`):''}
   <div class="form">${field('hd-arm','Bras d’homologie (nt de chaque côté)',`<input id="hd-arm" type="number" min="10" max="150" data-k="hd_arm" data-live value="${esc(TS.hd_arm||'40')}">`)}
    ${field('hd-strand','Brin de l’oligo',`<select id="hd-strand" data-k="hd_strand" data-live>${opt('auto','opposé au protospacer',TS.hd_strand!=='+'&&TS.hd_strand!=='-')}${opt('+','brin +',TS.hd_strand==='+')}${opt('-','brin −',TS.hd_strand==='-')}</select>`)}</div>
   <label class="inline"><input type="checkbox" data-k="hd_block" data-live${TS.hd_block!==false?' checked':''}> Empêcher une nouvelle coupure (mutation du PAM ou de la graine, silencieuse dans un CDS)</label>`
   :'<p class="muted" style="margin:0">Sélectionnez d’abord la région à modifier dans la séquence ou sur la carte.</p>'}</fieldset>`:''}
  <details class="help"><summary aria-label="Comment les guides sont notés" title="Comment les guides sont notés">?</summary><div class="helpbox">${PREF.lang==='en'?CR_HELP_EN:CR_HELP}</div></details>
  <details class="box" open><summary>Vérifier ces guides dans un outil de référence</summary><div>
   <p class="sub">Cet outil ne cherche les hors-cibles que dans vos documents cochés. Pour un génome entier, passez par un service dédié : <b>CHOPCHOP</b> et <b>CRISPOR</b> prennent une séquence ou un gène et rendent les hors-cibles à l’échelle du génome, un score de spécificité CFD et un score d’efficacité sur cible de type Doench ; CHOPCHOP ajoute le choix de l’espèce et des nucléases, CRISPOR le détail des amorces de validation. Les vérificateurs d’IDT et de Benchling acceptent une liste de protospacers.</p>
   <div class="form two">${field('cr-gen','Génome de référence',`<select id="cr-gen" data-k="cr_gen" data-live data-nofilter>${GENOMES.map((g,i)=>opt(i,g[0],i===(+TS.cr_gen||0))).join('')}</select>`)}</div>
   <div class="inline"><button class="btn primary" data-act="cr-chop">Envoyer à CHOPCHOP</button><button class="btn primary" data-act="cr-crispor">Envoyer à CRISPOR</button><button class="btn" data-act="cr-copyreg">Copier la région (FASTA)</button><button class="btn" data-act="cr-copyg">Copier les guides${crPicked().length?` cochés (${crPicked().length})`:' listés'}</button>
    <a class="btn" href="https://www.idtdna.com/site/order/designtool/index/CRISPR_SEQUENCE" target="_blank" rel="noopener noreferrer">Ouvrir IDT</a></div>
   <p class="sub">Les deux boutons « Envoyer » ouvrent le site avec son formulaire déjà rempli : la séquence${crPicked().length?' autour des guides cochés':' de la région cherchée'}, la nucléase et son PAM, la longueur de guide, le génome choisi ci-dessus, et pour CHOPCHOP votre plage de GC. <b>La séquence part alors chez eux</b> ; c’est le but, mais c’est votre clic qui l’envoie, rien n’est transmis avant. Deux réserves, dites franchement. CRISPOR n’a pas tous nos PAM : pour SpCas9-NG, St1Cas9 et NmeCas9 je prends le plus proche de leur liste (NGN, NNAGAA, NNNNGMTT) et le message d’envoi vous le signale ; leur formulaire plafonne à 2 300 pb, ou 25 kb sans génome. IDT reste un lien simple, leur outil étant une application qui n’accepte pas de formulaire pré-rempli : passez par « Copier la région » ou « Copier les guides ».</p>
   <p class="sub">Rien n’est envoyé par le logiciel : vous collez vous-même ce que vous voulez. Ce qui est comparable d’un outil à l’autre : la position de la coupure (3 pb avant le PAM pour Cas9), le GC, les structures, et le compte des hors-cibles par nombre de mésappariements. Ce qui ne l’est pas : mon score de spécificité suit Hsu et al. 2013 sur vos seules séquences, là où CHOPCHOP et CRISPOR interrogent le génome, et je ne calcule aucun score d’efficacité appris.</p></div></details>
  <div id="toolout" class="out"></div>`;
}
// élément dessiné pour un guide : protospacer et PAM, dans le sens du guide
const GR_PAM='#f0a868';
const grName=(g,nuc)=>`guide ${g.sp.slice(0,8)}… (${nuc.name.split(' ')[0]})`;
// protospacer et PAM d'un seul tenant : pamEnd dit de quel côté est le PAM sur le brin +
const grFeat=(g,nuc)=>{const L=S.seq.length,pl=nuc.pam.length,pamEnd=(nuc.side===3)===(g.dir>0),s=pamEnd?g.start:(g.pamAt??g.start-pl);
  return{name:grName(g,nuc),type:'guide_RNA',start:cpos(s,L),len:nuc.len+pl,dir:g.dir,color:typeColor('guide_RNA'),pam:pl,pamEnd}};
const grIndex=(g,nuc)=>{const f=grFeat(g,nuc);return S.features.findIndex(x=>GUIDEY(x)&&x.start===f.start&&x.len===f.len&&x.dir===f.dir)};
function grShow(g,nuc,on){
  const i=grIndex(g,nuc);if(on===(i>=0))return;
  if(on){if(!VIEW.showGuides){VIEW.showGuides=true;saveView()}return mutate(d=>({...d,features:[...d.features,grFeat(g,nuc)]}),`Guide ${g.sp} affiché sur la carte`)}
  return mutate(d=>{d.features.splice(i,1);return d},`Guide ${g.sp} retiré de la carte`);
}
// guides cochés (ceux posés sur la carte) ; la région envoyée les encadre, sinon c'est la région cherchée
function crPicked(){const c=LAST.cr;if(!c)return[];return c.list.filter(g=>grIndex(g,c.n)>=0)}
function crRegion(){
  const L=S.seq.length,sel=crPicked();
  if(sel.length){const st=Math.min(...sel.map(g=>g.start)),en=Math.max(...sel.map(g=>g.start+g.len));
    const a=Math.max(0,st-30),b=Math.min(L,en+30);return{seq:region(S.seq,a,b-a),name:`${S.name} ${range1(a,b-a)}`}}
  const r=TS.cr_reg==='sel'&&S.sel?S.sel:TS.cr_reg==='near'&&S.sel?{start:((S.sel.start-(+TS.cr_win||30))%L+L)%L,len:S.sel.len+2*(+TS.cr_win||30)}:{start:0,len:L};
  return{seq:region(S.seq,r.start,Math.min(r.len,L)),name:S.name};
}
function crOut(){
  const n=nucById(TS.cr_nuc),L=S.seq.length,sel=S.sel,reg=TS.cr_reg==='sel'&&sel?sel:{start:0,len:L};
  const m=/^\s*(\d+)\s*[-–]\s*(\d+)/.exec(TS.cr_gc||''),gmin=m?+m[1]/100:0,gmax=m?+m[2]/100:1;
  const w=TS.cr_reg==='near'&&sel?Math.max(5,Math.min(200,+TS.cr_win||30)):0;
  const r0=w?{start:cpos(sel.start-w,L),len:sel.len+2*w}:reg,inReg=t=>cdans(t,r0.start,r0.len,L);
  let list=findGuides(S,n).filter(g=>inReg(g.t)).map(g=>({...g,doc:S.name,...guideStats(g.sp)}));
  const total=list.length;
  list=list.filter(g=>g.gc>=gmin&&g.gc<=gmax&&!(TS.cr_tttt&&g.tttt));
  if(!list.length)return`<p class="muted" style="margin:0">Aucun protospacer ${esc(n.pam)} ne répond à ces critères dans cette région${total?` (${total} trouvés avant filtrage)`:''}.</p>`;
  const scan=(TS.cr_scan||[]).map(id=>DOCS.find(d=>d.id===id)).filter(Boolean);
  const pool=scan.map(d=>({doc:d.name,list:findGuides(d,n)}));
  const maxMm=Math.max(0,Math.min(4,+TS.cr_mm||0));
  list.forEach(g=>{g.off=pool.length?offTargets(g,pool,maxMm):null;g.spec=g.off&&n.side===3&&g.sp.length===20?mitScore(g.off):null});
  // pour un donneur HDR, la distance entre la coupure et la modification prime : c'est elle qui fixe le rendement
  const dEd=TS.hd_on&&sel?g=>{const e0=sel.start,e1=sel.start+sel.len;return g.t<e0?e0-g.t:g.t>e1?g.t-e1:0}:null;
  list.sort(dEd?(a,b)=>dEd(a)-dEd(b)||(b.spec??0)+b.score-((a.spec??0)+a.score):(a,b)=>(b.spec??0)+b.score-((a.spec??0)+a.score));
  const show=list.slice(0,80);LAST.cr={list:show,n,doc:S};
  const cut=g=>`${fmt((g.t%L)+1)}${g.d?` / ${fmt(((g.t+g.d)%L)+1)}`:''}`;
  const nOn=show.filter(g=>grIndex(g,n)>=0).length;
  const pick=Math.min(+TS.cr_pick||0,show.length-1),det=crDetail(show[pick],n,pick,cut,pool);
  const rows=show.map((g,i)=>`<tr${i===+TS.cr_pick?' class="on"':''}><td class="c"><input type="checkbox" data-crg="${i}"${grIndex(g,n)>=0?' checked':''} aria-label="Afficher le guide ${i+1} sur la carte"></td><td><button class="link" data-act="cr-pick" data-gi="${i}">${i+1}</button></td>
   <td class="pseq">${n.side===3?`${g.sp}<b class="cr">${g.pam}</b>`:`<b class="cr">${g.pam}</b>${g.sp}`}</td><td class="c">${arrow(g.dir)}</td><td class="mono">${range1(g.start,g.len)}</td><td class="mono">${cut(g)}</td>
   <td class="num${g.gc<.4||g.gc>.7?' warn':''}">${pct(g.gc)}</td><td class="num">${g.score}</td><td class="num">${g.spec==null?'–':g.spec}</td>
   <td class="mono${g.off&&g.off.some(x=>x.mm<=1)?' warn':''}">${g.off?[0,1,2,3].slice(0,maxMm+1).map(k=>g.off.filter(x=>x.mm===k).length).join(' · '):'–'}</td>
   <td>${[g.tttt?'TTTT':'',g.run>=5?`${g.run} identiques`:'',g.hairpin>=5?`épingle ${g.hairpin} nt`:''].filter(Boolean).join(', ')||'<span class="muted">–</span>'}</td></tr>${i===pick?det:''}`).join('');
  return`<div class="kv"><span>${fmt(list.length)} guide${list.length>1?'s':''} retenu${list.length>1?'s':''} sur ${fmt(total)}</span><span>${PREF.lang==='en'?`${nOn} on the map`:`${nOn} sur la carte`}${nOn?' <span class="muted">(bouton Guides à gauche pour les masquer)</span>':''}</span><span>Coupure ${n.ov?`en quinconce, ${n.ov} nt sortants en 5′`:'à bouts francs'}</span>${list.length>80?'<span class="muted">80 affichés</span>':''}</div>
  <div class="tscroll"><table class="t"><thead><tr><th class="c"><label class="thcb" title="Afficher tous les guides listés sur la carte et dans la séquence"><input type="checkbox" id="crgall"${nOn&&nOn===show.length?' checked':''} aria-label="Tout afficher sur la carte"></label></th><th>#</th><th>Protospacer<span class="esw" style="background:${typeColor('guide_RNA')};margin:0 3px"></span> et PAM<span class="esw" style="background:${GR_PAM};margin:0 3px"></span> (5′→3′)</th><th>Brin</th><th>Position</th><th>Coupure</th><th>GC</th><th>Qualité${hint('Note de règles d’usage : GC, TTTT, répétitions, épingle, bases en 5′ et 3′. Ce n’est pas un score d’efficacité appris.')}</th><th>Spécificité${hint('Score de Hsu et al. 2013 calculé sur les seules séquences cochées. 100 = aucun site proche trouvé parmi elles.')}</th><th>Sites proches${hint('Nombre de sites trouvés dans les séquences cochées, détaillé par nombre de mésappariements : 0 · 1 · 2 · 3, comme les colonnes MM0 à MM3 de CHOPCHOP. Un site à 0 mésappariement est une seconde cible exacte.')}</th><th>Remarques</th></tr></thead><tbody>${rows}</tbody></table></div>
  `;
}
// le détail du guide choisi se déplie juste sous sa ligne, dans le tableau lui-même
function crDetail(g,n,i,cut,pool){
  const ol=crOligos(g.sp,TS.cr_clone);
  const offs=g.off&&g.off.length?`<div class="tscroll"><table class="t"><thead><tr><th>Site proche</th><th>Document</th><th>Position</th><th>Mésapp.</th><th>Positions (1 = loin du PAM)</th></tr></thead><tbody>
    ${g.off.slice(0,20).map(x=>`<tr><td class="pseq">${[...x.sp].map((c,k)=>c===g.sp[k]?c:`<b class="bad">${c}</b>`).join('')}</td><td>${esc(trunc(x.doc,18))}</td><td class="mono">${fmt(x.start+1)} ${arrow(x.dir)}</td><td class="num">${x.mm}</td><td class="mono">${x.pos.join(', ')}</td></tr>`).join('')}</tbody></table></div>`
    :pool.length?'<p class="ok" style="margin:0">Aucun site proche dans les séquences cochées.</p>':'<p class="muted" style="margin:0">Cochez au moins une séquence pour chercher les sites proches.</p>';
  return`<tr class="crdet"><td colspan="11"><div class="pv"><div class="pvhead"><b>Guide ${i+1} : ${g.sp}</b><span class="muted">PAM ${g.pam} · brin ${g.dir>0?'+':'−'} · coupure ${cut(g)} · qualité ${g.score}${g.spec==null?'':` · spécificité ${g.spec}`}</span></div>
   <div class="kv"><span>Oligos à hybrider (${esc(CR_CLONE[TS.cr_clone]?.name||'sans extension')})${ol.addedG?' · G ajouté en 5′ pour le promoteur U6':''}</span></div>
   <div class="tscroll"><table class="t"><tbody><tr><td>sens</td><td class="pseq">${ol.f}</td><td>${ol.f.length} nt</td></tr><tr><td>antisens</td><td class="pseq">${ol.r}</td><td>${ol.r.length} nt</td></tr></tbody></table></div>
   ${offs}
   ${TS.hd_on?hdrOut(g,n):''}
   <div class="inline"><button class="btn primary" data-act="cr-feat">${grIndex(g,n)>=0?'Retirer de la carte':'Afficher sur la carte'}</button><button class="btn" data-act="cr-copy">Copier le protospacer</button><button class="btn" data-act="cr-oligos">Copier les oligos</button><button class="btn" data-act="cr-sel">Sélectionner dans la séquence</button></div></div></td></tr>`;
}
// séquence avec la modification et la mutation de blocage mises en évidence
function hdrSeqHTML(d){
  const marks=[];if(d.edit.e>d.edit.s)marks.push([d.edit.s,d.edit.e,'cr']);if(d.block)marks.push([d.block.at,d.block.at+1,'bad']);
  const n=d.top.length,to=d.sense>0?(x=>x):(x=>n-x);
  const m2=marks.map(([a,b,c])=>d.sense>0?[a,b,c]:[to(b),to(a),c]);
  let o='';for(let i=0;i<n;i++){const c=m2.find(([a,b])=>i>=a&&i<b);o+=c?`<b class="${c[2]}">${d.seq[i]}</b>`:d.seq[i]}
  return o;
}
function hdrOut(g,nuc){
  const sel=S.sel;if(!sel)return'';
  const t=TS.hd_type||'sub',X=(TS.hd_x||'').toUpperCase().replace(/[^ACGT]/g,'');
  const edit=t==='del'?{a:sel.start,del:sel.len,ins:''}:t==='ins'?{a:sel.start,del:0,ins:X}:{a:sel.start,del:sel.len,ins:X};
  if(t!=='del'&&!X)return'<p class="muted" style="margin:0">Donneur ssODN : saisissez la séquence à mettre en place (ACGT).</p>';
  let d;try{d=hdrDonor(S,g,nuc,edit,{arm:TS.hd_arm,strand:TS.hd_strand,block:TS.hd_block!==false})}catch(e){return`<p class="bad" style="margin:0">Donneur ssODN : ${esc(e.message)}</p>`}
  LAST.hdr={d,g,nuc,edit};
  const b=d.block;
  return`<div class="pv"><div class="pvhead"><b>Donneur ssODN</b><span class="muted">${fmt(d.seq.length)} nt · brin ${d.sense>0?'+':'−'} · bras ${fmt(d.arm5)} et ${fmt(d.arm3)} nt · coupure à ${fmt(d.dist)} nt de la modification</span></div>
  <pre class="pvseq" style="max-height:120px">${hdrSeqHTML(d)}</pre>
  <ul class="plain"><li>Modification : ${t==='del'?`délétion de ${fmt(edit.del)} pb`:t==='ins'?`insertion de ${fmt(X.length)} pb`:`${fmt(edit.del)} pb remplacées par ${fmt(X.length)} pb`} <b class="cr">en orange</b></li>
  ${b?`<li>Blocage : ${b.kind==='PAM'?'PAM':'graine du protospacer'} à la position ${fmt(b.pos+1)} du produit, ${b.from} → ${b.to} <b class="bad">en rouge</b>${b.silent?` <span class="ok">(silencieuse dans ${esc(trunc(b.cds,24))})</span>`:' <span class="bad">(hors CDS, ou aucune base synonyme : vérifiez l’effet)</span>'}</li>`
   :d.cutAgain?'<li class="bad">Le site reste intact : la nucléase peut recouper le produit. Cochez « Empêcher une nouvelle coupure », ou choisissez un autre guide.</li>'
   :'<li class="ok">La modification détruit déjà le site : pas de nouvelle coupure, aucune mutation ajoutée.</li>'}
  ${d.cutAgain&&b?'<li class="bad">Malgré la mutation, le site reste reconnaissable : choisissez un autre guide.</li>':''}
  ${d.dist>10?`<li>La coupure est à ${fmt(d.dist)} nt de la modification : au-delà d’une dizaine de bases, le rendement HDR chute vite. Un guide qui coupe plus près est préférable.</li>`:''}
  ${d.seq.length>200?`<li>${fmt(d.seq.length)} nt : au-delà de 200 nt, la synthèse en oligo simple brin devient coûteuse (ou impossible selon le fournisseur). Raccourcissez les bras.</li>`:''}
  ${d.arm5<20||d.arm3<20?'<li>Un bras de moins de 20 nt réduit beaucoup la recombinaison.</li>':''}</ul>
  <div class="inline"><button class="btn" data-act="hdr-copy">Copier le donneur</button><button class="btn" data-act="hdr-make">Créer la séquence corrigée</button></div></div>`;
}
const MUT_HELP=()=>`<b>Comment le couple est choisi</b>
<p>L’outil essaie toutes les amorces possibles autour de la modification, note chaque couple et propose celui qui a la meilleure note (pénalité la plus faible). Les 4 couples suivants restent proposés.</p>
<p><b>Dos à dos (type Q5 SDM).</b> Les deux amorces se touchent par leur extrémité 5′ ; la modification est portée par l’extrémité 5′ de l’une, ou partagée entre les deux pour les longues insertions. Positions de jonction essayées : jusqu’à 15 nt de part et d’autre de la modification ; partie hybridée : 15 à 40 nt ; amorce : 60 nt au plus.</p>
<ul><li>Tm de la partie hybridée proche de la cible (60 °C par défaut).</li><li>Écart de Tm entre les deux amorces : 2 °C ou moins, pénalisé au-delà.</li><li>GC entre 40 et 60 %.</li><li>Pince GC : 1 à 3 G ou C dans les 5 dernières bases, et une extrémité 3′ en G ou C.</li><li>Pas d’épingle de 4 nt ou plus, pas de dimère 3′ de 4 nt ou plus (sur elle-même ou avec l’autre amorce), pas d’auto-dimère de 6 nt ou plus.</li><li>Pas de série de 5 bases identiques ou plus.</li><li>Amorces courtes : pénalité au-delà de 30 nt.</li></ul>
<p><b>Chevauchantes (type QuikChange).</b> Deux amorces complémentaires portant la modification, avec 10 à 30 nt de chaque côté (25 à 45 nt au total).</p>
<ul><li>Tm ≥ 78 °C avec la formule QuikChange : 81,5 + 0,41 × %GC − 675/N − % de mésappariements (pour une insertion ou une délétion, N exclut les bases ajoutées).</li><li>GC ≥ 40 %, extrémités en G ou C.</li><li>Modification au centre, longueur la plus courte possible, pas d’épingle ni de série de 5 bases identiques.</li></ul>
<p>Tm des parties hybridées : ${tmCondTxt()}. Ces conditions se règlent dans les Réglages ; le calculateur du fabricant de votre polymérase peut donner quelques degrés de différence.</p>`;
const MUT_HELP_EN=()=>`<b>How the pair is chosen</b>
<p>The tool tries every possible primer around the change, scores each pair and offers the one with the best score (the lowest penalty). The next 4 pairs stay available.</p>
<p><b>Back-to-back (Q5 SDM type).</b> The two primers meet at their 5′ ends; the change is carried by the 5′ end of one of them, or shared between the two for long insertions. Junction positions tried: up to 15 nt either side of the change; annealing part: 15 to 40 nt; primer: 60 nt at most.</p>
<ul><li>Tm of the annealing part close to the target (60 °C by default).</li><li>Tm difference between the two primers: 2 °C or less, penalised beyond.</li><li>GC between 40 and 60 %.</li><li>GC clamp: 1 to 3 G or C in the last 5 bases, and a 3′ end on G or C.</li><li>No hairpin of 4 nt or more, no 3′ dimer of 4 nt or more (with itself or with the other primer), no self-dimer of 6 nt or more.</li><li>No run of 5 identical bases or more.</li><li>Short primers: penalty beyond 30 nt.</li></ul>
<p><b>Overlapping (QuikChange type).</b> Two complementary primers carrying the change, with 10 to 30 nt on each side (25 to 45 nt in all).</p>
<ul><li>Tm ≥ 78 °C with the QuikChange formula: 81.5 + 0.41 × %GC − 675/N − % mismatches (for an insertion or a deletion, N excludes the added bases).</li><li>GC ≥ 40 %, ends on G or C.</li><li>Change in the middle, the shortest length possible, no hairpin and no run of 5 identical bases.</li></ul>
<p>Tm of the annealing parts: ${tmCondTxt()}. These conditions are set in the Settings; your polymerase manufacturer’s calculator may differ by a few degrees.</p>`;
