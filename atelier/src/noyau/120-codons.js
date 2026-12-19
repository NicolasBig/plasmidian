/* --- Code génétique, acides aminés, usage des codons --- */
// codes génétiques : seuls les écarts au code standard sont listés (numéros du NCBI)
const GCODES={
 1:{n:'1 · Standard',ov:{}},
 11:{n:'11 · Bactéries, archées, plastes',ov:{}},
 2:{n:'2 · Mitochondrie des vertébrés',ov:{AGA:'*',AGG:'*',ATA:'M',TGA:'W'}},
 5:{n:'5 · Mitochondrie des invertébrés',ov:{AGA:'S',AGG:'S',ATA:'M',TGA:'W'}},
 3:{n:'3 · Mitochondrie des levures',ov:{ATA:'M',CTT:'T',CTC:'T',CTA:'T',CTG:'T',TGA:'W'}},
 4:{n:'4 · Mitochondrie des moisissures et protozoaires, mycoplasmes',ov:{TGA:'W'}},
 9:{n:'9 · Mitochondrie des échinodermes et plathelminthes',ov:{AAA:'N',AGA:'S',AGG:'S',TGA:'W'}},
 13:{n:'13 · Mitochondrie des ascidies',ov:{AGA:'G',AGG:'G',ATA:'M',TGA:'W'}},
 14:{n:'14 · Mitochondrie des plathelminthes (variante)',ov:{AAA:'N',AGA:'S',AGG:'S',TAA:'Y',TGA:'W'}},
 6:{n:'6 · Noyau des ciliés et dasycladales',ov:{TAA:'Q',TAG:'Q'}},
 12:{n:'12 · Noyau de certaines levures (CTG = Ser)',ov:{CTG:'S'}},
 16:{n:'16 · Mitochondrie des chlorophycées',ov:{TAG:'L'}},
 25:{n:'25 · Division candidate SR1 et Gracilibacteria',ov:{TGA:'G'}}};
const gcode=id=>GCODES[id]||GCODES[1];
const trCodon=(c,id)=>gcode(id).ov[c]??translate(c);
const CODONS=(()=>{const o=[];for(const a of'TCAG')for(const b of'TCAG')for(const c of'TCAG')o.push(a+b+c);return o})();
// propriétés usuelles : masse du résidu (moyenne), pKa de la chaîne latérale, hydropathie (Kyte et Doolittle 1982)
const AAS=[
 ['G','Gly','glycine','np','–H',57.05,null,-0.4],['A','Ala','alanine','np','–CH₃',71.08,null,1.8],
 ['V','Val','valine','np','–CH(CH₃)₂',99.13,null,4.2],['L','Leu','leucine','np','–CH₂–CH(CH₃)₂',113.16,null,3.8],
 ['I','Ile','isoleucine','np','–CH(CH₃)–CH₂–CH₃',113.16,null,4.5],['P','Pro','proline','np','cycle sur l’azote',97.12,null,-1.6],
 ['M','Met','méthionine','np','–CH₂–CH₂–S–CH₃',131.19,null,1.9],['F','Phe','phénylalanine','ar','–CH₂–C₆H₅',147.18,null,2.8],
 ['W','Trp','tryptophane','ar','–CH₂–indole',186.21,null,-0.9],['Y','Tyr','tyrosine','ar','–CH₂–C₆H₄–OH',163.18,10.07,-1.3],
 ['S','Ser','sérine','pol','–CH₂–OH',87.08,null,-0.8],['T','Thr','thréonine','pol','–CH(OH)–CH₃',101.10,null,-0.7],
 ['C','Cys','cystéine','pol','–CH₂–SH',103.14,8.18,2.5],['N','Asn','asparagine','pol','–CH₂–CO–NH₂',114.10,null,-3.5],
 ['Q','Gln','glutamine','pol','–CH₂–CH₂–CO–NH₂',128.13,null,-3.5],['D','Asp','acide aspartique','ac','–CH₂–COOH',115.09,3.65,-3.5],
 ['E','Glu','acide glutamique','ac','–CH₂–CH₂–COOH',129.12,4.25,-3.5],['K','Lys','lysine','ba','–(CH₂)₄–NH₂',128.17,10.53,-3.9],
 ['R','Arg','arginine','ba','–(CH₂)₃–NH–C(=NH)–NH₂',156.19,12.48,-4.5],['H','His','histidine','ba','–CH₂–imidazole',137.14,6.00,-3.2]]
 .map(([l,t,n,c,s,m,pk,hy])=>({l,t,n,c,s,m,pk,hy}));
/* Masse et point isoélectrique d'une protéine. La masse est la somme des masses de résidus du
   tableau des acides aminés, plus une molécule d'eau pour les extrémités. Le pI est le pH où la
   charge nette s'annule, trouvé par dichotomie, avec les pKa de Bjellqvist (1993) : ce sont ceux
   d'ExPASy et de Biopython, que les biologistes prennent pour référence. Les pKa du tableau, ceux
   d'un acide aminé libre, donneraient plus d'une unité d'écart sur l'ubiquitine. Les extrémités
   dépendent du premier et du dernier résidu, comme chez ExPASy. */
const AA_PAR=Object.fromEntries(AAS.map(a=>[a.l,a]));
function protMasse(p){let m=18.02;for(const c of p)m+=AA_PAR[c]?.m||0;return m}
const PKA_POS={K:10,R:12,H:5.98},PKA_NEG={D:4.05,E:4.45,C:9,Y:10},
  PKA_NT={A:7.59,M:7,S:6.93,P:8.36,T:6.82,V:7.44,E:7.7},PKA_CT={D:4.55,E:4.75};
function protPI(p){
  if(!p)return null;
  const nt=PKA_NT[p[0]]??7.5,ct=PKA_CT[p[p.length-1]]??3.55;
  const charge=pH=>{let z=1/(1+10**(pH-nt))-1/(1+10**(ct-pH));
    for(const c of p){if(PKA_POS[c])z+=1/(1+10**(pH-PKA_POS[c]));else if(PKA_NEG[c])z-=1/(1+10**(PKA_NEG[c]-pH))}
    return z};
  let lo=0,hi=14;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(charge(m)>0)lo=m;else hi=m}
  return(lo+hi)/2;
}
// squelettes : p = ligne brisée, b = liaisons en plus, l = étiquettes d'hétéroatomes, r = cycles [cx,cy,rayon,côtés,rotation,aromatique], d = liaisons doubles
const A0=[6,26],B0=[18,14],C0=[30,26],D0=[42,14],E0=[54,26];
const AA_SK={
 G:{p:[A0,[16,16]],l:[[17,13,'H']]},
 A:{p:[A0,B0]},
 V:{p:[A0,B0],b:[[B0,C0],[B0,[30,4]]]},
 L:{p:[A0,B0,C0],b:[[C0,D0],[C0,[42,36]]]},
 I:{p:[A0,B0,C0,D0],b:[[B0,[30,4]]]},
 M:{p:[A0,B0,C0],b:[[[36,30],[48,24]]],l:[[29,33,'S']]},
 P:{r:[[26,20,11,5,-18]],l:[[12,24,'N']],note:'cycle refermé sur l’azote du squelette'},
 F:{p:[A0,B0],r:[[40,19,12,6,0,1]]},
 Y:{p:[A0,B0],r:[[38,19,12,6,0,1]],b:[[[50,19],[58,19]]],l:[[59,23,'OH']]},
 W:{p:[A0,B0],r:[[34,20,9,5,0],[50,19,11,6,0,1]],l:[[26,27,'N']]},
 H:{p:[A0,B0],r:[[38,20,11,5,-18,1]],l:[[29,15,'N'],[41,33,'N']]},
 S:{p:[A0,B0,[27,22]],l:[[28,26,'OH']]},
 T:{p:[A0,B0,[27,22]],b:[[B0,[30,4]]],l:[[28,26,'OH']]},
 C:{p:[A0,B0,[27,22]],l:[[28,26,'SH']]},
 N:{p:[A0,B0,C0],d:[[C0,[40,16]]],b:[[C0,[39,34]]],l:[[41,13,'O'],[40,38,'NH₂']]},
 D:{p:[A0,B0,C0],d:[[C0,[40,16]]],b:[[C0,[39,34]]],l:[[41,13,'O'],[40,38,'OH']]},
 Q:{p:[A0,B0,C0,D0],d:[[D0,[52,4]]],b:[[D0,[51,22]]],l:[[53,4,'O'],[52,26,'NH₂']]},
 E:{p:[A0,B0,C0,D0],d:[[D0,[52,4]]],b:[[D0,[51,22]]],l:[[53,4,'O'],[52,26,'OH']]},
 K:{p:[A0,B0,C0,D0,[52,22]],l:[[53,26,'NH₂']]},
 R:{p:[A0,B0,C0,[40,18]],l:[[41,22,'NH'],[52,14,'C(NH₂)=NH₂']],b:[[[48,18],[52,16]]],note:'guanidinium, chargé + à pH physiologique'}};
function aaSVG(a){
  const k=AA_SK[a];if(!k)return'';
  const ln=q=>`<polyline points="${q.map(x=>x.join(',')).join(' ')}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  const poly=([cx,cy,r,n,rot,ar])=>{const pts=[];for(let i=0;i<n;i++){const t=(rot*Math.PI/180)+i*2*Math.PI/n;pts.push([(cx+r*Math.cos(t)).toFixed(1),(cy+r*Math.sin(t)).toFixed(1)])}
    return`<polygon points="${pts.map(x=>x.join(',')).join(' ')}" fill="none" stroke="currentColor" stroke-width="1.5"/>`+(ar?`<circle cx="${cx}" cy="${cy}" r="${(r*.55).toFixed(1)}" fill="none" stroke="currentColor" stroke-width="1.1" opacity=".7"/>`:'')};
  const dbl=([[x1,y1],[x2,y2]])=>{const dx=x2-x1,dy=y2-y1,m=Math.hypot(dx,dy)||1,ox=-dy/m*1.6,oy=dx/m*1.6;
    return`<line x1="${x1+ox}" y1="${y1+oy}" x2="${x2+ox}" y2="${y2+oy}" stroke="currentColor" stroke-width="1.4"/><line x1="${x1-ox}" y1="${y1-oy}" x2="${x2-ox}" y2="${y2-oy}" stroke="currentColor" stroke-width="1.4"/>`};
  let g=k.p?ln(k.p):'';
  for(const b of k.b||[])g+=ln(b);
  for(const d of k.d||[])g+=dbl(d);
  for(const r of k.r||[])g+=poly(r);
  for(const[x,y,t]of k.l||[])g+=`<text x="${x}" y="${y}" font-size="9.5" fill="currentColor">${t}</text>`;
  return`<svg class="aask" viewBox="0 0 76 42" role="img" aria-label="Chaîne latérale">${g}</svg>`;
}
const AA_CLASS={np:['Apolaire','#cdd6df'],ar:['Aromatique','#c9b28f'],pol:['Polaire non chargé','#a8d5c7'],ac:['Acide (−)','#e5a0a0'],ba:['Basique (+)','#9fb8e0']};
const codonsOf=aa=>CODONS.filter(c=>translate(c)===aa);
// traduction inverse : pour chaque acide aminé, le codon le plus fréquent de la table fournie
function backTranslate(aa,counts){
  const w=counts||{};
  let out='';
  for(const a of String(aa||'').toUpperCase().replace(/[^A-Z*]/g,'')){
    const cs=codonsOf(a);
    if(!cs.length){out+='NNN';continue}
    let best=cs[0],bv=-1;
    for(const c of cs){const v=+w[c]||0;if(v>bv){bv=v;best=c}}
    out+=best;
  }
  return out;
}
// table d'usage : {name, counts:{codon:nombre}} ; poids w = fréquence relative dans la famille de l'acide aminé
function codonWeights(counts){
  const w={};
  for(const aa of[...'ACDEFGHIKLMNPQRSTVWY*']){const f=codonsOf(aa),mx=Math.max(...f.map(c=>counts[c]||0));
    for(const c of f)w[c]=mx>0?(counts[c]||0)/mx:0}
  return w;
}
// indice d'adaptation des codons (Sharp et Li 1987) : moyenne géométrique des poids, sans Met, Trp ni stop
function cai(seq,w){
  let s=0,n=0;
  for(let i=0;i+3<=seq.length;i+=3){const c=seq.substr(i,3),aa=translate(c);
    if(aa==='*'||aa==='M'||aa==='W'||aa==='X')continue;const x=w[c];if(!x)continue;s+=Math.log(x);n++}
  return n?{cai:Math.exp(s/n),n}:null;
}
function countCodons(seq){
  const t={},n=Math.floor(seq.length/3);
  for(let i=0;i+3<=seq.length;i+=3){const c=seq.substr(i,3);if(!/[^ACGT]/.test(c))t[c]=(t[c]||0)+1}
  return{counts:t,n};
}
// Tables intégrées : proportion de chaque codon à l'intérieur de sa famille d'acide aminé (somme = 1 par acide aminé).
// Valeurs publiées usuelles, arrondies au centième : elles suffisent aux poids, au CAI et au repérage des codons rares,
// qui ne dépendent que de ces proportions. Pour des fréquences exactes pour /1000, importez la table de la base de votre choix.
const CU_REL={
 'Escherichia coli K-12':{GCT:.16,GCC:.27,GCA:.21,GCG:.36, CGT:.38,CGC:.40,CGA:.06,CGG:.10,AGA:.04,AGG:.02,
  AAT:.45,AAC:.55, GAT:.63,GAC:.37, TGT:.45,TGC:.55, CAA:.35,CAG:.65, GAA:.69,GAG:.31,
  GGT:.34,GGC:.40,GGA:.11,GGG:.15, CAT:.57,CAC:.43, ATT:.51,ATC:.42,ATA:.07,
  TTA:.13,TTG:.13,CTT:.10,CTC:.10,CTA:.04,CTG:.50, AAA:.76,AAG:.24, ATG:1, TTT:.57,TTC:.43,
  CCT:.16,CCC:.12,CCA:.19,CCG:.53, TCT:.15,TCC:.15,TCA:.12,TCG:.15,AGT:.15,AGC:.28,
  ACT:.17,ACC:.44,ACA:.13,ACG:.27, TGG:1, TAT:.57,TAC:.43, GTT:.26,GTC:.22,GTA:.15,GTG:.37,
  TAA:.64,TAG:.07,TGA:.29},
 'Homo sapiens':{GCT:.26,GCC:.40,GCA:.23,GCG:.11, CGT:.08,CGC:.19,CGA:.11,CGG:.21,AGA:.20,AGG:.21,
  AAT:.46,AAC:.54, GAT:.46,GAC:.54, TGT:.45,TGC:.55, CAA:.25,CAG:.75, GAA:.42,GAG:.58,
  GGT:.16,GGC:.34,GGA:.25,GGG:.25, CAT:.41,CAC:.59, ATT:.36,ATC:.48,ATA:.16,
  TTA:.07,TTG:.13,CTT:.13,CTC:.20,CTA:.07,CTG:.40, AAA:.42,AAG:.58, ATG:1, TTT:.45,TTC:.55,
  CCT:.28,CCC:.33,CCA:.27,CCG:.12, TCT:.18,TCC:.22,TCA:.15,TCG:.06,AGT:.15,AGC:.24,
  ACT:.24,ACC:.36,ACA:.28,ACG:.12, TGG:1, TAT:.43,TAC:.57, GTT:.18,GTC:.24,GTA:.11,GTG:.47,
  TAA:.30,TAG:.24,TGA:.46},
 'Saccharomyces cerevisiae':{GCT:.38,GCC:.22,GCA:.29,GCG:.11, CGT:.14,CGC:.06,CGA:.07,CGG:.04,AGA:.48,AGG:.21,
  AAT:.59,AAC:.41, GAT:.65,GAC:.35, TGT:.63,TGC:.37, CAA:.69,CAG:.31, GAA:.70,GAG:.30,
  GGT:.47,GGC:.19,GGA:.22,GGG:.12, CAT:.64,CAC:.36, ATT:.46,ATC:.26,ATA:.28,
  TTA:.28,TTG:.29,CTT:.13,CTC:.06,CTA:.14,CTG:.10, AAA:.58,AAG:.42, ATG:1, TTT:.59,TTC:.41,
  CCT:.31,CCC:.15,CCA:.42,CCG:.12, TCT:.26,TCC:.16,TCA:.21,TCG:.10,AGT:.16,AGC:.11,
  ACT:.35,ACC:.22,ACA:.30,ACG:.13, TGG:1, TAT:.56,TAC:.44, GTT:.39,GTC:.21,GTA:.21,GTG:.19,
  TAA:.47,TAG:.23,TGA:.30},
 'Pichia pastoris (Komagataella phaffii)':{GCT:.43,GCC:.26,GCA:.24,GCG:.07, CGT:.16,CGC:.06,CGA:.09,CGG:.05,AGA:.48,AGG:.16,
  AAT:.49,AAC:.51, GAT:.60,GAC:.40, TGT:.59,TGC:.41, CAA:.62,CAG:.38, GAA:.58,GAG:.42,
  GGT:.42,GGC:.18,GGA:.29,GGG:.11, CAT:.55,CAC:.45, ATT:.50,ATC:.31,ATA:.19,
  TTA:.15,TTG:.33,CTT:.17,CTC:.08,CTA:.11,CTG:.16, AAA:.46,AAG:.54, ATG:1, TTT:.54,TTC:.46,
  CCT:.33,CCC:.15,CCA:.40,CCG:.12, TCT:.29,TCC:.20,TCA:.17,TCG:.10,AGT:.14,AGC:.10,
  ACT:.37,ACC:.27,ACA:.24,ACG:.12, TGG:1, TAT:.52,TAC:.48, GTT:.38,GTC:.23,GTA:.16,GTG:.23,
  TAA:.48,TAG:.22,TGA:.30},
 'Cricetulus griseus (CHO)':{GCT:.29,GCC:.38,GCA:.23,GCG:.10, CGT:.11,CGC:.18,CGA:.12,CGG:.20,AGA:.20,AGG:.19,
  AAT:.46,AAC:.54, GAT:.47,GAC:.53, TGT:.46,TGC:.54, CAA:.25,CAG:.75, GAA:.42,GAG:.58,
  GGT:.19,GGC:.32,GGA:.26,GGG:.23, CAT:.43,CAC:.57, ATT:.34,ATC:.50,ATA:.16,
  TTA:.07,TTG:.13,CTT:.13,CTC:.20,CTA:.08,CTG:.39, AAA:.40,AAG:.60, ATG:1, TTT:.46,TTC:.54,
  CCT:.30,CCC:.31,CCA:.29,CCG:.10, TCT:.20,TCC:.22,TCA:.14,TCG:.06,AGT:.15,AGC:.23,
  ACT:.25,ACC:.36,ACA:.29,ACG:.10, TGG:1, TAT:.43,TAC:.57, GTT:.19,GTC:.23,GTA:.12,GTG:.46,
  TAA:.26,TAG:.22,TGA:.52},
 'Spodoptera frugiperda (Sf9)':{GCT:.32,GCC:.31,GCA:.26,GCG:.11, CGT:.21,CGC:.19,CGA:.13,CGG:.10,AGA:.21,AGG:.16,
  AAT:.45,AAC:.55, GAT:.57,GAC:.43, TGT:.52,TGC:.48, CAA:.50,CAG:.50, GAA:.52,GAG:.48,
  GGT:.27,GGC:.26,GGA:.32,GGG:.15, CAT:.53,CAC:.47, ATT:.42,ATC:.37,ATA:.21,
  TTA:.11,TTG:.22,CTT:.15,CTC:.16,CTA:.10,CTG:.26, AAA:.44,AAG:.56, ATG:1, TTT:.52,TTC:.48,
  CCT:.29,CCC:.25,CCA:.32,CCG:.14, TCT:.21,TCC:.17,TCA:.18,TCG:.09,AGT:.15,AGC:.20,
  ACT:.30,ACC:.29,ACA:.29,ACG:.12, TGG:1, TAT:.52,TAC:.48, GTT:.27,GTC:.23,GTA:.19,GTG:.31,
  TAA:.44,TAG:.24,TGA:.32},
 'Arabidopsis thaliana':{GCT:.44,GCC:.16,GCA:.27,GCG:.13, CGT:.17,CGC:.07,CGA:.12,CGG:.09,AGA:.35,AGG:.20,
  AAT:.52,AAC:.48, GAT:.68,GAC:.32, TGT:.60,TGC:.40, CAA:.56,CAG:.44, GAA:.52,GAG:.48,
  GGT:.34,GGC:.14,GGA:.37,GGG:.15, CAT:.61,CAC:.39, ATT:.41,ATC:.35,ATA:.24,
  TTA:.13,TTG:.22,CTT:.26,CTC:.17,CTA:.11,CTG:.11, AAA:.48,AAG:.52, ATG:1, TTT:.51,TTC:.49,
  CCT:.38,CCC:.11,CCA:.33,CCG:.18, TCT:.28,TCC:.13,TCA:.20,TCG:.10,AGT:.16,AGC:.13,
  ACT:.34,ACC:.20,ACA:.31,ACG:.15, TGG:1, TAT:.52,TAC:.48, GTT:.41,GTC:.19,GTA:.15,GTG:.25,
  TAA:.36,TAG:.20,TGA:.44}};
// une proportion vaut un comptage pour tout ce que l'outil calcule : les poids sont relatifs à la famille
const CU_BUILTIN=Object.entries(CU_REL).map(([name,rel])=>({name,builtin:true,
  counts:Object.fromEntries(Object.entries(rel).map(([c,v])=>[c,Math.round(v*1000)]))}));

// lit une table d'usage collée (format Kazusa, HIVE-CUT, CSV…) : pour chaque codon, le dernier nombre de la ligne
function parseCodonTable(txt,name){
  const counts={},tok=(txt||'').toUpperCase().replace(/U/g,'T').split(/[^A-Z0-9.]+/).filter(Boolean);
  let cur=null,nums=[],n=0;
  const flush=()=>{if(cur&&nums.length){counts[cur]=(counts[cur]||0)+nums[nums.length-1];n++}cur=null;nums=[]};
  for(const t of tok){
    if(/^[ACGT]{3}$/.test(t)){flush();cur=t;continue}
    if(!cur)continue;
    if(/^[\d.]+$/.test(t)&&isFinite(+t))nums.push(+t);else if(!/^[A-Z*]{1,3}$/.test(t))flush();
  }
  flush();
  if(n<20)throw new Error(`table non reconnue : ${n} codons lus, il en faut au moins 20`);
  return{name:name||'table importée',counts};
}

