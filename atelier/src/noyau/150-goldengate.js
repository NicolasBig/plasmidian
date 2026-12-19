/* --- Golden Gate : enzyme de type IIS, extrémités cohésives choisies aux jonctions --- */
// pièces libérées par l'enzyme qui ne portent plus de site (celles qui en portent sont recoupées pendant la réaction)
function ggPieces(doc,e){
  const L=doc.seq.length,n=e.site.length,sites=findSites(doc.seq,doc.circular,e),cuts=[...new Map(sites.filter(s=>s.cut!=null).map(s=>[s.cut,{t:s.cut,d:s.d}])).values()].sort((a,b)=>a.t-b.t);
  if(!cuts.length)return[];
  if(!doc.circular){cuts.unshift({t:0,d:0});cuts.push({t:L,d:0})}
  const pairs=doc.circular?cuts.map((c,i)=>[c,cuts[(i+1)%cuts.length]]):cuts.slice(0,-1).map((c,i)=>[c,cuts[i+1]]);
  return pairs.map(([a,b])=>makeFragment(doc,a,b)).filter(f=>!sites.some(s=>clen(f.from,s.start,L)+n<=f.seq.length));
}
function ggBackbone(vec,e){
  if(!vec.circular)throw new Error('le vecteur de destination doit être circulaire');
  const n=findSites(vec.seq,true,e).length;if(!n)throw new Error(`« ${vec.name} » n’a pas de site ${e.name}`);
  const bb=ggPieces(vec,e);
  if(bb.length!==1||!bb[0].left.oh||!bb[0].right.oh)throw new Error(`le vecteur doit porter deux sites ${e.name} qui partent avec la cassette à remplacer (sites trouvés : ${n})`);
  return bb[0];
}
// fidélité : palindromes, extrémités identiques ou complémentaires, une seule base de différence, aucune G/C (w = poids pour le choix)
function ggCheck(ohs){
  const hd=(a,b)=>[...a].filter((c,i)=>c!==b[i]).length,out=[];
  ohs.forEach((x,i)=>{
    if(x===revcomp(x))out.push({i,w:100,bad:true,msg:`${x} est palindromique : la pièce peut se liguer à elle-même`});
    if(!/[GC]/.test(x))out.push({i,w:3,msg:`${x} ne contient ni G ni C : ligation moins efficace`});
    for(let j=i+1;j<ohs.length;j++){const y=ohs[j],m=Math.min(hd(x,y),hd(x,revcomp(y)));
      if(m===0)out.push({i,j,w:100,bad:true,msg:`${x} et ${y} sont ${x===y?'identiques':'complémentaires'} : assemblage ambigu`});
      else if(m===1)out.push({i,j,w:10,msg:`${x} et ${y}${hd(x,y)===1?'':' (complément)'} ne diffèrent que d’une base : risque de mauvaise ligation`})}});
  return out;
}
// parts = [{name,seq,features}] déjà orientées ; assemblage sans cicatrice, extrémité interne prise à ±GG_WIN pb de chaque jonction
const GG_WIN=8;
function ggDesign(vec,e,parts,o={}){
  const k=e.c2-e.c,n=e.site.length;
  if(e.c<n||k<2)throw new Error(`${e.name} ne convient pas au Golden Gate (coupure hors du site, extrémité de 2 nt ou plus)`);
  if(!parts.length)throw new Error('ajoutez au moins une partie');
  parts.forEach((p,i)=>{if(p.seq.length<40)throw new Error(`partie ${i+1} trop courte (40 pb minimum)`)});
  const bb=ggBackbone(vec,e),Oa=bb.right.oh,Ob=bb.left.oh,N=parts.length,C=parts.map(p=>p.seq).join(''),b=[0];
  parts.forEach(p=>b.push(b[b.length-1]+p.seq.length));
  const pad=(o.pad??'CGTAGT').toUpperCase().replace(/[^ACGT]/g,''),head=pad+e.site.replace(/[^ACGT]/g,'A')+'A'.repeat(e.c-n),tmT=o.tmT??60;
  // jonctions internes : candidats notés par rapport aux extrémités déjà fixées, le meilleur par défaut
  const used=[Oa,Ob],junctions=[];
  for(let j=1;j<N;j++){
    const cands=[];
    for(let ws=b[j]-GG_WIN;ws<=b[j]+GG_WIN-k;ws++){const oh=C.slice(ws,ws+k),w=ggCheck([...used,oh]).filter(x=>x.i===used.length||x.j===used.length).reduce((s,x)=>s+x.w,0);
      cands.push({ws,oh,w,off:ws-b[j],score:w+Math.abs(ws+k/2-b[j])*.1})}
    cands.sort((x,y)=>x.score-y.score);
    const c=cands.find(x=>x.ws===o.choice?.[j-1])||cands[0];used.push(c.oh);junctions.push({...c,cands});
  }
  const ws=[null,...junctions.map(x=>x.ws)],ohs=[Oa,...junctions.map(x=>x.oh),Ob];
  const pick=s=>{for(let x=18;x<=Math.min(40,s.length);x++)if(tm(s.slice(0,x))>=tmT)return x;return Math.min(40,s.length)};
  const B=bb.seq.length,P0=B+k,primers=[],amplicons=[],pprimers=[];
  for(let i=0;i<N;i++){
    const s0=b[i],s1=b[i+1],last=i===N-1,pl=i?ws[i]:s0,zEnd=last?s1:ws[i+1]+k,a=Math.max(pl,s0),z=Math.min(zEnd,s1);
    const kF=pick(C.slice(a,s1)),kR=pick(revcomp(C.slice(s0,z)));
    const fwd=head+(i?'':Oa)+C.slice(pl,a+kF),rev=head+revcomp(C.slice(z-kR,zEnd)+(last?Ob:''));
    const payload=(i?'':Oa)+C.slice(pl,zEnd)+(last?Ob:''),amp=head+payload+revcomp(head),shift=head.length+(i?0:k)-pl;
    const nm=`GG${i+1}`,tF=tm(C.slice(a,a+kF)),tR=tm(C.slice(z-kR,z));
    primers.push({name:nm+' F',seq:fwd,tm:tF,anneal:kF,part:i},{name:nm+' R',seq:rev,tm:tR,anneal:kR,part:i});
    amplicons.push({name:`PCR ${nm} (${parts[i].name})`,seq:amp,part:i,
      features:parts[i].features.map(f=>({...f,start:f.start+s0+shift})).filter(f=>f.start>=head.length&&f.start+f.len<=amp.length-head.length),
      primers:[{name:nm+' F',seq:fwd,start:0,len:fwd.length,dir:1},{name:nm+' R',seq:rev,start:amp.length-rev.length,len:rev.length,dir:-1}].map(x=>({...x,desc:'Golden Gate',tm:Math.round(x.dir>0?tF:tR),show:true}))});
    // portion de chaque amorce présente dans le construit (sans pad, site ni espaceur)
    const fs=i?P0+pl:B,fl=i?a+kF-pl:k+kF,rs=P0+z-kR,rl=zEnd-(z-kR)+(last?k:0);
    pprimers.push({name:nm+' F',seq:fwd,desc:`Golden Gate, partie ${i+1}`,start:fs,len:fl,dir:1,tm:Math.round(tF),show:true},
                  {name:nm+' R',seq:rev,desc:`Golden Gate, partie ${i+1}`,start:rs,len:rl,dir:-1,tm:Math.round(tR),show:true});
  }
  const seq=bb.seq+Oa+C,features=[...bb.features];
  parts.forEach((p,i)=>{features.push(...p.features.map(f=>({...f,start:f.start+P0+b[i]})),{name:p.name,type:'misc_feature',start:P0+b[i],len:p.seq.length,dir:p.flip?-1:1,color:'#c7d0d8'})});
  const internal=amplicons.map(x=>findSites(x.seq,false,e).length-2),inProduct=findSites(seq,true,e).length;
  return{seq,features,primers:pprimers,list:primers,amplicons,junctions,ohs,Oa,Ob,k,head,pad,bbLen:B,bounds:b,check:ggCheck(ohs),internal,inProduct};
}
// digestion de tous les documents puis enchaînement des pièces compatibles à partir du squelette du vecteur
function ggSimulate(vec,donors,e){
  const bb={...ggBackbone(vec,e),src:vec.name},pool=donors.flatMap(d=>ggPieces(d,e).map(f=>({...f,src:d.name}))),used=new Set(),notes=[],chain=[bb];
  const fits=(f,g)=>!!g.left.oh&&Math.sign(f.right.d)===Math.sign(g.left.d)&&f.right.oh===g.left.oh;
  for(;;){
    const cur=chain[chain.length-1];
    if(chain.length>1&&fits(cur,bb))return{status:'closed',chain,pool,used,notes,...ligate(chain)};
    const c=[];pool.forEach((f,i)=>{if(used.has(i))return;if(fits(cur,f))c.push({i,f});const r=flipFragment(f);if(fits(cur,r))c.push({i,f:{...r,src:f.src,flip:true}})});
    if(!c.length)return{status:'missing',need:cur.right.oh,after:cur.src,chain,pool,used,notes};
    if(c.length>1)notes.push(`${c.length} pièces portent l’extrémité ${cur.right.oh} (${c.map(x=>x.f.src+(x.f.flip?' inversée':'')).join(', ')}) : mélange de produits possible, la première est utilisée`);
    used.add(c[0].i);chain.push(c[0].f);
  }
}

// protéine (code à une lettre, X = tout acide aminé, * = stop) sur les 6 cadres ; positions en bases sur le brin +
function findProtein(seq,circular,q){
  const L=seq.length,n=q.length*3,re=new RegExp(q.replace(/\*/g,'\\*').replace(/X/g,'.'),'g'),out=[];
  for(const strand of[1,-1]){const s0=strand>0?seq:revcomp(seq),s=circular?s0+s0.slice(0,n+2):s0;
    for(let f=0;f<3;f++){const pr=translate(s.slice(f));let m;re.lastIndex=0;
      while((m=re.exec(pr))){const a=f+3*m.index;if(a<L)out.push({start:strand>0?a:cpos(L-a-n,L),len:n,strand});re.lastIndex=m.index+1}}}
  return out.sort((a,b)=>a.start-b.start);
}
// mêmes règles que primerStats, avec les positions : épingle {i,j,k}, auto-dimère et dimère 3′ {i,p,k}
function primerFolds(seq){
  const s=(seq||'').toUpperCase().replace(/[^ACGT]/g,''),n=s.length;let hp=null,dim=null,d3=null;
  for(let i=0;i<n;i++)for(let j=n-1;j>i+3;j--){let k=0;while(i+k<j-k-3&&COMP[s[i+k]]===s[j-k])k++;if(k>(hp?.k||0))hp={i,j,k}}
  for(let i=0;i<n;i++)for(let k=Math.max((dim?.k||0)+1,3);i+k<=n;k++){const p=s.indexOf(revcomp(s.substr(i,k)));if(p>=0)dim={i,p,k};else break}
  for(let k=3;k<=n;k++){const p=s.indexOf(revcomp(s.slice(-k)));if(p>=0)d3={i:n-k,p,k};else break}
  return{s,hp,dim,d3};
}
// deux brins en texte : haut 5′→3′, bas 3′→5′ décalé de off colonnes, | sous les k bases appariées à partir de la colonne a
// ASCII seulement : un ′ ou un trait de cadre absent de la police à chasse fixe est pris dans une autre police et décale la ligne
function drawPair(top,bot,off,a,k,loop){
  const sh=Math.max(0,-off),sp=x=>' '.repeat(Math.max(0,x));
  const L=[`5'-${sp(sh)}${top}`,`   ${sp(sh+a)}${'|'.repeat(k)}`,`3'-${sp(sh+off)}${bot}`];
  if(!loop)return`${L[0]}-3'\n${L[1]}\n${L[2]}-5'`;
  const w=Math.max(L[0].length,L[2].length);
  return`${L[0].padEnd(w)} \\\n${L[1].padEnd(w)}  )\n${L[2].padEnd(w)} /`;
}
function drawFold(s,kind,x){
  if(kind==='hp'){const m=x.j-x.i-2*x.k+1,h=Math.ceil(m/2);return drawPair(s.slice(0,x.i+x.k+h),[...s.slice(x.i+x.k+h)].reverse().join(''),x.i+x.j-s.length+1,x.i,x.k,true)}
  return drawPair(s,[...s].reverse().join(''),x.i-s.length+x.p+x.k,x.i,x.k);
}

