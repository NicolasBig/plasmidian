/* ---------- Mélanges réactionnels : PCR, digestion, ligature ---------- */
const MIX_KIND={pcr:'PCR',digest:'Digestion',lig:'Ligature'};
const MIX_DATA={
 pcr:[
  {id:'q5',name:'Q5 High-Fidelity',sup:'NEB',buf:'5X Q5 Reaction Buffer',temp:'98 °C → 72 °C',vol:50,note:'Hautefidélité ; dénaturation 98 °C 30 s, 25–35 cycles (98 °C 10 s, 60–72 °C 20 s, 72 °C 20–30 s/kb), extension finale 72 °C 2 min.',recipe:[['Eau',32.5],['Tampon 5X',10],['dNTP 10 mM',1],['Amorce F 10 µM',2.5],['Amorce R 10 µM',2.5],['Matrice',1],['Q5',0.5]]},
  {id:'phusion',name:'Phusion High-Fidelity',sup:'NEB / Thermo',buf:'5X Phusion HF',temp:'98 °C → 72 °C',vol:50,note:'Tampon HF par défaut ; GC buffer pour les matrices riches en GC. 98 °C 30 s, 25–35 cycles (98 °C 10 s, 60–72 °C 20 s, 72 °C 20–30 s/kb).',recipe:[['Eau',32.5],['Tampon 5X',10],['dNTP 10 mM',1],['Amorce F 10 µM',2.5],['Amorce R 10 µM',2.5],['Matrice',1],['Phusion',0.5]]},
  {id:'primestar',name:'PrimeSTAR HS',sup:'Takara',buf:'5X PrimeSTAR Buffer',temp:'98 °C → 68 °C',vol:50,note:'Haute fidélité ; extension à 68 °C, 5 s/kb. 25–30 cycles.',recipe:[['Eau',32.5],['Tampon 5X',10],['dNTP 10 mM',1],['Amorce F 10 µM',2.5],['Amorce R 10 µM',2.5],['Matrice',1],['PrimeSTAR HS',0.5]]},
  {id:'taq',name:'Taq DNA Polymerase',sup:'NEB',buf:'10X Standard Taq Buffer',temp:'95 °C → 68 °C',vol:50,note:'PCR de routine, ajoute un A en 3′ (clonage TA). 95 °C 30 s, 25–35 cycles (95 °C 30 s, 55–68 °C 30 s, 68 °C 1 min/kb).',recipe:[['Eau',37.75],['Tampon 10X',5],['dNTP 10 mM',1],['Amorce F 10 µM',2.5],['Amorce R 10 µM',2.5],['Matrice',1],['Taq',0.25]]},
  {id:'dreamtaq',name:'DreamTaq Green',sup:'Thermo',buf:'10X DreamTaq Green Buffer',temp:'95 °C → 72 °C',vol:50,note:'Tampon chargé en colorant : dépôt direct sur gel. 95 °C 30 s, 25–35 cycles (95 °C 30 s, 55–65 °C 30 s, 72 °C 1 min/kb).',recipe:[['Eau',37.75],['Tampon 10X',5],['dNTP 10 mM',1],['Amorce F 10 µM',2.5],['Amorce R 10 µM',2.5],['Matrice',1],['DreamTaq',0.25]]},
  {id:'pfu',name:'Pfu DNA Polymerase',sup:'Promega',buf:'10X Pfu Buffer',temp:'95 °C → 75 °C',vol:50,note:'Correction de lecture ; extension à 75 °C, 2 min/kb. 30 cycles.',recipe:[['Eau',37],['Tampon 10X',5],['dNTP 10 mM',1],['Amorce F 10 µM',2.5],['Amorce R 10 µM',2.5],['Matrice',1],['Pfu',1]]}],
 digest:[
  {id:'ecori-hf',name:'EcoRI-HF',sup:'NEB',buf:'rCutSmart 10X',temp:'37 °C',vol:20,note:'100 % dans rCutSmart (NEB) ; HF, 5–15 min. Inactivation 65 °C 20 min.',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'bamhi-hf',name:'BamHI-HF',sup:'NEB',buf:'rCutSmart 10X',temp:'37 °C',vol:20,note:'100 % dans rCutSmart (NEB) ; HF, 5–15 min.',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'hindiii-hf',name:'HindIII-HF',sup:'NEB',buf:'rCutSmart 10X',temp:'37 °C',vol:20,note:'100 % dans rCutSmart (NEB) ; HF, 5–15 min.',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'xhoi',name:'XhoI',sup:'NEB',buf:'rCutSmart 10X',temp:'37 °C',vol:20,note:'100 % dans rCutSmart (NEB).',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'xbai',name:'XbaI',sup:'NEB',buf:'rCutSmart 10X',temp:'37 °C',vol:20,note:'100 % dans rCutSmart (NEB).',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'sali-hf',name:'SalI-HF',sup:'NEB',buf:'rCutSmart 10X',temp:'37 °C',vol:20,note:'100 % dans rCutSmart (NEB) ; la SalI native exige r3.1.',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'psti-hf',name:'PstI-HF',sup:'NEB',buf:'rCutSmart 10X',temp:'37 °C',vol:20,note:'100 % dans rCutSmart (NEB).',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'noti-hf',name:'NotI-HF',sup:'NEB',buf:'rCutSmart 10X',temp:'37 °C',vol:20,note:'100 % dans rCutSmart (NEB) ; HF, 5–15 min.',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'ncoi-hf',name:'NcoI-HF',sup:'NEB',buf:'rCutSmart 10X',temp:'37 °C',vol:20,note:'100 % dans rCutSmart (NEB).',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'ndei',name:'NdeI',sup:'NEB',buf:'rCutSmart 10X',temp:'37 °C',vol:20,note:'100 % dans rCutSmart (NEB).',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'ecorv-hf',name:'EcoRV-HF',sup:'NEB',buf:'rCutSmart 10X',temp:'37 °C',vol:20,note:'100 % dans rCutSmart (NEB) ; extrémité franche.',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'kpnI-hf',name:'KpnI-HF',sup:'NEB',buf:'rCutSmart 10X',temp:'37 °C',vol:20,note:'100 % dans rCutSmart (NEB) ; extrémité 3′ sortante.',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'saci-hf',name:'SacI-HF',sup:'NEB',buf:'rCutSmart 10X',temp:'37 °C',vol:20,note:'100 % dans rCutSmart (NEB).',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'smai',name:'SmaI',sup:'NEB',buf:'rCutSmart 10X',temp:'37 °C',vol:20,note:'100 % dans rCutSmart (NEB) ; extrémité franche.',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'agei-hf',name:'AgeI-HF',sup:'NEB',buf:'rCutSmart 10X',temp:'37 °C',vol:20,note:'100 % dans rCutSmart (NEB).',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'bsai-hfv2',name:'BsaI-HFv2',sup:'NEB',buf:'rCutSmart 10X',temp:'37 °C',vol:20,note:'Type IIS, Golden Gate ; 100 % dans rCutSmart (NEB).',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'bsmbi-v2',name:'BsmBI-v2',sup:'NEB',buf:'rCutSmart 10X',temp:'55 °C',vol:20,note:'Type IIS ; 100 % dans rCutSmart (NEB), incubation à 55 °C.',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'bbsi-hf',name:'BbsI-HF',sup:'NEB',buf:'rCutSmart 10X',temp:'37 °C',vol:20,note:'Type IIS ; 100 % dans rCutSmart (NEB).',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'spei-hf',name:'SpeI-HF',sup:'NEB',buf:'rCutSmart 10X',temp:'37 °C',vol:20,note:'100 % dans rCutSmart (NEB).',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'mlui-hf',name:'MluI-HF',sup:'NEB',buf:'rCutSmart 10X',temp:'37 °C',vol:20,note:'100 % dans rCutSmart (NEB).',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'nhei-hf',name:'NheI-HF',sup:'NEB',buf:'rCutSmart 10X',temp:'37 °C',vol:20,note:'100 % dans rCutSmart (NEB).',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'sbfi-hf',name:'SbfI-HF',sup:'NEB',buf:'rCutSmart 10X',temp:'37 °C',vol:20,note:'100 % dans rCutSmart (NEB).',recipe:[['Eau',16],['Tampon 10X',2],['ADN',1],['Enzyme',1]]},
  {id:'fd-ecori',name:'EcoRI (FastDigest)',sup:'Thermo',buf:'10X FastDigest',temp:'37 °C',vol:20,note:'100 % dans FastDigest ou FastDigest Green ; 5–15 min, dépôt direct avec le tampon Green.',recipe:[['Eau',15],['Tampon 10X',2],['ADN',2],['Enzyme',1]]},
  {id:'fd-bamhi',name:'BamHI (FastDigest)',sup:'Thermo',buf:'10X FastDigest',temp:'37 °C',vol:20,note:'100 % dans FastDigest ou FastDigest Green ; 5–15 min.',recipe:[['Eau',15],['Tampon 10X',2],['ADN',2],['Enzyme',1]]},
  {id:'fd-hindiii',name:'HindIII (FastDigest)',sup:'Thermo',buf:'10X FastDigest',temp:'37 °C',vol:20,note:'100 % dans FastDigest ou FastDigest Green ; 5–15 min.',recipe:[['Eau',15],['Tampon 10X',2],['ADN',2],['Enzyme',1]]},
  {id:'fd-xhoi',name:'XhoI (FastDigest)',sup:'Thermo',buf:'10X FastDigest',temp:'37 °C',vol:20,note:'100 % dans FastDigest ou FastDigest Green ; 5–15 min.',recipe:[['Eau',15],['Tampon 10X',2],['ADN',2],['Enzyme',1]]},
  {id:'fd-xbai',name:'XbaI (FastDigest)',sup:'Thermo',buf:'10X FastDigest',temp:'37 °C',vol:20,note:'100 % dans FastDigest ou FastDigest Green ; 5–15 min.',recipe:[['Eau',15],['Tampon 10X',2],['ADN',2],['Enzyme',1]]},
  {id:'fd-sali',name:'SalI (FastDigest)',sup:'Thermo',buf:'10X FastDigest',temp:'37 °C',vol:20,note:'100 % dans FastDigest ou FastDigest Green ; 5–15 min.',recipe:[['Eau',15],['Tampon 10X',2],['ADN',2],['Enzyme',1]]},
  {id:'fd-psti',name:'PstI (FastDigest)',sup:'Thermo',buf:'10X FastDigest',temp:'37 °C',vol:20,note:'100 % dans FastDigest ou FastDigest Green ; 5–15 min.',recipe:[['Eau',15],['Tampon 10X',2],['ADN',2],['Enzyme',1]]},
  {id:'fd-noti',name:'NotI (FastDigest)',sup:'Thermo',buf:'10X FastDigest',temp:'37 °C',vol:20,note:'100 % dans FastDigest ou FastDigest Green ; 5–15 min.',recipe:[['Eau',15],['Tampon 10X',2],['ADN',2],['Enzyme',1]]},
  {id:'fd-ncoi',name:'NcoI (FastDigest)',sup:'Thermo',buf:'10X FastDigest',temp:'37 °C',vol:20,note:'100 % dans FastDigest ou FastDigest Green ; 5–15 min.',recipe:[['Eau',15],['Tampon 10X',2],['ADN',2],['Enzyme',1]]},
  {id:'fd-ecorv',name:'EcoRV (FastDigest)',sup:'Thermo',buf:'10X FastDigest',temp:'37 °C',vol:20,note:'100 % dans FastDigest ou FastDigest Green ; extrémité franche.',recipe:[['Eau',15],['Tampon 10X',2],['ADN',2],['Enzyme',1]]},
  {id:'fd-kpni',name:'KpnI (FastDigest)',sup:'Thermo',buf:'10X FastDigest',temp:'37 °C',vol:20,note:'100 % dans FastDigest ou FastDigest Green.',recipe:[['Eau',15],['Tampon 10X',2],['ADN',2],['Enzyme',1]]},
  {id:'fd-saci',name:'SacI (FastDigest)',sup:'Thermo',buf:'10X FastDigest',temp:'37 °C',vol:20,note:'100 % dans FastDigest ou FastDigest Green.',recipe:[['Eau',15],['Tampon 10X',2],['ADN',2],['Enzyme',1]]},
  {id:'fd-smai',name:'SmaI (FastDigest)',sup:'Thermo',buf:'10X FastDigest',temp:'37 °C',vol:20,note:'100 % dans FastDigest ou FastDigest Green ; extrémité franche.',recipe:[['Eau',15],['Tampon 10X',2],['ADN',2],['Enzyme',1]]}],
 lig:[
  {id:'t4-neb',name:'T4 DNA Ligase',sup:'NEB',buf:'10X T4 DNA Ligase Buffer',temp:'16 °C sur la nuit ou 25 °C 10 min',vol:20,note:'Le tampon fournit l’ATP. Rapport insert:vecteur 3:1 ; 50 ng de vecteur dans 20 µL.',recipe:[['Eau',12],['Tampon 10X',2],['Vecteur + insert',5],['T4 ligase',1]]},
  {id:'rapid-thermo',name:'Rapid DNA Ligation',sup:'Thermo',buf:'5X Rapid Ligation Buffer',temp:'22 °C 5 min',vol:20,note:'Kit rapide pour extrémités cohésives ; 5 min suffisent. Le tampon contient l’ATP.',recipe:[['Eau',10],['Tampon 5X',4],['Vecteur + insert',5],['T4 ligase',1]]},
  {id:'t4-promega',name:'T4 DNA Ligase',sup:'Promega',buf:'10X Ligase Buffer',temp:'4 °C sur la nuit',vol:20,note:'Ligature lente mais fidèle ; rapport insert:vecteur 3:1.',recipe:[['Eau',12],['Tampon 10X',2],['Vecteur + insert',5],['T4 ligase',1]]}]
};
function mixDef(kind,id){const list=MIX_DATA[kind]||MIX_DATA.pcr;return list.find(x=>x.id===id)||list[0]}
function mixDnaHint(kind,d){
  if(kind==='pcr')return['q5','phusion','primestar'].includes(d.id)?'1 pg–10 ng de plasmide, ou 50–250 ng d’ADN génomique':'1–100 ng d’ADN';
  if(kind==='digest')return d.sup==='Thermo'?'jusqu’à 1 µg (2 µL)':'jusqu’à 1 µg (1 µL)';
  return '50 ng de vecteur, insert 3:1';
}
function mixRecipe(kind,id,n=1,extra=10,vol=null){
  const d=mixDef(kind,id),rx=Math.max(1,Math.min(96,Math.round(+n||1))),ex=Math.max(0,Math.min(50,+extra||0)),target=Math.max(1,Math.min(500,+vol||d.vol)),f=target/d.vol,mult=rx*(1+ex/100);
  return {def:d,n:rx,extra:ex,vol:target,factor:f,mult,rows:d.recipe.map(([name,v])=>[name,v*f,v*f*mult]),total:target*mult};
}
const vfmt=v=>{const r=Math.round((+v||0)*100)/100;return(Number.isInteger(r)?String(r):r.toFixed(2).replace(/0+$/,'').replace(/\.$/,'')).replace('.',',')};
function mixText(kind=TS.mix_kind,id=TS.mix_id,n=TS.mix_n,ex=TS.mix_ex){
  const r=mixRecipe(kind,id,n,ex,TS.mix_vol),d=r.def;
  return [`Mélange ${MIX_KIND[kind]||kind} — ${d.name} (${d.sup})`,`${d.buf} · ${d.temp}`,`${r.n} réaction${r.n>1?'s':''}, excédent ${vfmt(r.extra)} % (×${vfmt(r.mult)})`,`Volume par tube : ${vfmt(r.vol)} µL${r.factor!==1?` (protocole constructeur ${vfmt(d.vol)} µL, ×${vfmt(r.factor)})`:''}`,'',...r.rows.map(x=>`${x[0]}${/^(Matrice|ADN|Vecteur \+ insert)$/.test(x[0])?` (${mixDnaHint(kind,d)})`:''} : ${vfmt(x[2])} µL`),'',`Total préparé : ${vfmt(r.total)} µL`].join('\n');
}
function toolMix(){
  const kind=MIX_KIND[TS.mix_kind]?TS.mix_kind:'pcr',list=MIX_DATA[kind],id=list.some(x=>x.id===TS.mix_id)?TS.mix_id:list[0].id;TS.mix_id=id;
  const key=`${kind}:${id}`;if(TS.mix_vol_key!==key){TS.mix_vol='';TS.mix_vol_key=key}
  const d=mixDef(kind,id),n=Math.max(1,Math.min(96,Math.round(+TS.mix_n||1))),ex=Math.max(0,Math.min(50,+TS.mix_ex||0)),vol=Math.max(1,Math.min(500,+TS.mix_vol||d.vol));
  return`<div class="field"><span class="lbl">Réaction</span><div class="radios">${Object.entries(MIX_KIND).map(([k,l])=>`<label><input type="radio" name="mix_kind" value="${k}" data-k="mix_kind" data-rerender${k===kind?' checked':''}> ${l}</label>`).join('')}</div></div>
  <div class="form two">${field('mix-id','Enzyme ou polymérase',`<select id="mix-id" data-k="mix_id" data-rerender data-search>${list.map(x=>opt(x.id,`${x.name} — ${x.sup}`,x.id===id)).join('')}</select>`)}
   ${field('mix-n','Nombre de réactions',`<input id="mix-n" type="number" min="1" max="96" step="1" data-k="mix_n" data-live value="${n}">`)}</div>
  <div class="form two">${field('mix-ex','Excédent de pipetage (%)',`<input id="mix-ex" type="number" min="0" max="50" step="1" data-k="mix_ex" data-live value="${ex}">`)}${field('mix-vol','Volume réactionnel par tube (µL)',`<input id="mix-vol" type="number" min="1" max="500" step="1" data-k="mix_vol" data-live value="${vol}">`)}</div>
  <p class="sub" style="margin:0">Protocole constructeur : <b>${d.vol} µL</b>. Modifiez le volume de travail : tous les volumes du tableau sont recalculés proportionnellement.</p>
  <div id="toolout" class="out"></div>`;
}
function mixOut(){
  const kind=MIX_KIND[TS.mix_kind]?TS.mix_kind:'pcr',d=mixDef(kind,TS.mix_id),r=mixRecipe(kind,d.id,TS.mix_n,TS.mix_ex,TS.mix_vol),dna=mixDnaHint(kind,d);
  const rows=r.rows.map(x=>`<tr><td>${esc(x[0])}${/^(Matrice|ADN|Vecteur \+ insert)$/.test(x[0])?` <span class="muted">(${esc(dna)})</span>`:''}</td><td class="num">${vfmt(x[1])} µL</td><td class="num"><b>${vfmt(x[2])} µL</b></td></tr>`).join('');
  return`<div class="kv"><span><b>${esc(d.name)}</b> · ${esc(d.sup)}</span><span>Tampon : ${esc(d.buf)}</span><span>${esc(d.temp)}</span><span>Volume : ${vfmt(r.vol)} µL / tube${r.factor!==1?` (×${vfmt(r.factor)})`:''}</span><span>${r.n} réaction${r.n>1?'s':''} + ${vfmt(r.extra)} %</span></div>
  <p class="sub" style="margin:0">${esc(d.note)}</p>
  <p class="sub" style="margin:0">Quantité d’ADN par réaction : <b>${esc(dna)}</b>.</p>
  <div class="tscroll"><table class="t"><thead><tr><th>Composant</th><th class="num">1 réaction</th><th class="num">Total préparé (${vfmt(r.mult)}×)</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><th>Total</th><th class="num">${vfmt(d.vol)} µL</th><th class="num">${vfmt(r.total)} µL</th></tr></tfoot></table></div>
  <p class="sub">Distribuez ${vfmt(d.vol)} µL par tube. Le volume d’ADN est indicatif (1 µL ≈ 1 µg pour la digestion, 1 µL de matrice pour la PCR) : adaptez-le à votre dosage et compensez avec l’eau. Volumes de départ tirés des notices NEB, Thermo Scientific, Takara et Promega ; vérifiez la notice de votre lot et l’activité de chaque enzyme dans le tampon choisi.</p>
  <div class="inline"><button class="btn primary" data-act="mix-copy">Copier le mélange</button></div>
  <details class="box"><summary>Sources des tampons et des volumes</summary><div><ul class="plain"><li><a href="https://www.neb.com/en/tools-and-resources/usage-guidelines/nebuffer-performance-chart-with-restriction-enzymes" target="_blank" rel="noopener noreferrer">NEB — activité des enzymes dans rCutSmart, r1.1, r2.1 et r3.1</a></li><li><a href="https://documents.thermofisher.com/TFS-Assets/BID/Reference-Materials/fastdigest-restriction-enzymes-labaid.pdf" target="_blank" rel="noopener noreferrer">Thermo Scientific — FastDigest, tampon universel et mélange pour n + 1</a></li><li><a href="https://www.neb.com/en/protocols/pcr-protocol-m0530" target="_blank" rel="noopener noreferrer">NEB — protocole Phusion/Q5</a></li></ul></div></details>`;
}
function toolExp(){
  return`<p class="sub">Le GenBank garde la séquence, la topologie, les éléments (avec leur couleur), les amorces et les couleurs posées : SnapGene, Benchling et ApE l’ouvrent. ${DL?'Ici, GenBank et FASTA sont proposés avec l’extension .txt : retirez-la après l’enregistrement.':''}</p>
  <div class="inline"><button class="btn primary" data-act="exp-gb">Enregistrer en GenBank</button><button class="btn" data-act="exp-gb-copy">Copier le GenBank</button><button class="btn" data-act="exp-fa">Enregistrer en FASTA</button><button class="btn" data-act="exp-fa-copy">Copier le FASTA</button><button class="btn" data-act="exp-svg">Enregistrer la carte (SVG)</button><button class="btn" data-act="exp-png">Enregistrer la carte (PNG)</button><button class="btn" data-act="exp-pdf">Enregistrer la carte (PDF)</button></div>`;
}

