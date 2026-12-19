/* --- CRISPR : guides, site de coupure, hors-cibles --- */
// side 3 : PAM en 3′ du protospacer (Cas9) ; side 5 : en 5′ (Cas12a). cut = bases du protospacer gardées avant la coupure,
// comptées depuis l'extrémité PAM-proximale (side 3) ou PAM-distale (side 5) ; ov = 5′ sortantes laissées (0 = bouts francs)
const NUCLEASES=[
 {id:'spcas9',name:'SpCas9 (PAM NGG)',pam:'NGG',side:3,len:20,cut:3,ov:0},
 {id:'spcas9ng',name:'SpCas9-NG (PAM NG)',pam:'NG',side:3,len:20,cut:3,ov:0},
 {id:'vqr',name:'SpCas9-VQR (PAM NGA)',pam:'NGA',side:3,len:20,cut:3,ov:0},
 {id:'sacas9',name:'SaCas9 (PAM NNGRRT)',pam:'NNGRRT',side:3,len:21,cut:3,ov:0},
 {id:'st1',name:'St1Cas9 (PAM NNAGAAW)',pam:'NNAGAAW',side:3,len:20,cut:3,ov:0},
 {id:'nme',name:'NmeCas9 (PAM NNNNGATT)',pam:'NNNNGATT',side:3,len:24,cut:3,ov:0},
 {id:'cas12a',name:'Cas12a / Cpf1 (PAM TTTV)',pam:'TTTV',side:5,len:23,cut:18,ov:5}];
const nucById=id=>NUCLEASES.find(n=>n.id===id)||NUCLEASES[0];
// protospacers des deux brins ; t = coupure sur le brin +, d = décalage du brin − (comme pour les enzymes)
function findGuides(doc,nuc){
  const L=doc.seq.length,pl=nuc.pam.length,n=nuc.len,c=doc.circular,out=[];
  const ok=(a,b)=>c||(a>=0&&b<=L),R=(s,k)=>region(doc.seq,s,k);
  for(const p of findAll(doc.seq,nuc.pam,c)){
    if(nuc.side===3){const s=p-n;if(!ok(s,p))continue;out.push({sp:R(s,n),pam:R(p,pl),start:cpos(s,L),len:n,dir:1,t:clen(nuc.cut,p,L),d:nuc.ov,pamAt:p})}
    else{const s=p+pl;if(!ok(p,s+n))continue;out.push({sp:R(s,n),pam:R(p,pl),start:s%L,len:n,dir:1,t:(s+nuc.cut)%L,d:nuc.ov,pamAt:p})}}
  for(const q of findAll(doc.seq,revcomp(nuc.pam),c)){
    if(nuc.side===3){const s=q+pl;if(!ok(q,s+n))continue;out.push({sp:revcomp(R(s,n)),pam:revcomp(R(q,pl)),start:s%L,len:n,dir:-1,t:(s+nuc.cut)%L,d:nuc.ov,pamAt:q})}
    else{const s=q-n;if(!ok(s,q))continue;out.push({sp:revcomp(R(s,n)),pam:revcomp(R(q,pl)),start:cpos(s,L),len:n,dir:-1,t:cpos(q-nuc.cut-nuc.ov,L),d:nuc.ov,pamAt:q})}}
  return out.filter(g=>!/[^ACGT]/.test(g.sp)).sort((a,b)=>a.start-b.start);
}
// règles d'usage : GC, terminateur TTTT de l'ARN pol III, répétitions, épingle, base en 3′
function guideStats(sp){
  const gc=gcPct(sp)/100,tttt=/TTTT/.test(sp),run=maxRun(sp),hp=primerFolds(sp).hp?.k||0;let s=95;
  if(gc<.3)s-=(.3-gc)*150;else if(gc<.4)s-=(.4-gc)*50;
  if(gc>.8)s-=(gc-.8)*150;else if(gc>.7)s-=(gc-.7)*50;
  if(tttt)s-=30;if(run>=5)s-=(run-4)*8;if(hp>=5)s-=(hp-4)*6;if(/G$/.test(sp))s+=3;if(/^G/.test(sp))s+=2;
  return{gc,tttt,run,hairpin:hp,score:Math.max(0,Math.min(100,Math.round(s)))};
}
// score de spécificité (Hsu et al. 2013) : poids du mésappariement selon sa position, 1 = extrémité éloignée du PAM
const MIT_W=[0,0,0.014,0,0,0.395,0.317,0,0.389,0.079,0.445,0.508,0.613,0.851,0.732,0.828,0.615,0.804,0.685,0.583];
function mitHit(pos,n){
  if(!pos.length)return 1;
  let prod=1;for(const x of pos)prod*=1-(MIT_W[x-1]??0.583);
  const d=pos.length>1?(pos[pos.length-1]-pos[0])/(pos.length-1):n;
  return prod/(((n-d)/n)*4+1)/(pos.length*pos.length);
}
const mitScore=hits=>Math.round(10000/(100+hits.reduce((s,x)=>s+mitHit(x.pos,20)*100,0)));
// sites proches dans les séquences fournies (pool = guides déjà listés par document)
function offTargets(g,pool,maxMm,cap=60){
  const out=[];
  for(const{doc,list}of pool)for(const x of list){
    if(x.sp.length!==g.sp.length)continue;
    const pos=[];for(let i=0;i<x.sp.length;i++)if(x.sp[i]!==g.sp[i]){pos.push(i+1);if(pos.length>maxMm)break}
    if(pos.length>maxMm)continue;
    if(!pos.length&&doc===g.doc&&x.start===g.start&&x.dir===g.dir)continue; // le guide lui-même
    out.push({doc,sp:x.sp,pam:x.pam,start:x.start,dir:x.dir,mm:pos.length,pos});
    if(out.length>=cap)return out;
  }
  return out;
}

/* --- Donneur ssODN pour une réparation dirigée par homologie (HDR) --- */
const HDR_SEED=10;
// edit : {a, del, ins} sur doc ; renvoie l'oligo, ses bras, la mutation qui empêche une nouvelle coupure et les contrôles
function hdrDonor(doc,g,nuc,edit,opt={}){
  const L=doc.seq.length,pl=nuc.pam.length,n=nuc.len,arm=Math.max(10,Math.min(150,+opt.arm||40));
  const a=edit.a,del=Math.max(0,edit.del|0),ins=(edit.ins||'').toUpperCase().replace(/[^ACGT]/g,'');
  if(!del&&!ins)throw new Error('aucune modification : saisissez la nouvelle séquence');
  const siteS=nuc.side===3?(g.dir>0?g.start:g.start-pl):(g.dir>0?g.start-pl:g.start);
  if(a<0||a+del>L||siteS<0||siteS+n+pl>L||g.t>L)throw new Error('la modification ou le guide traverse l’origine : déplacez d’abord l’origine (bouton « Origine »)');
  const shift=ins.length-del,mv=x=>x<=a?x:(x>=a+del?x+shift:a);
  let seq=doc.seq.slice(0,a)+ins+doc.seq.slice(a+del);
  const cut=mv(g.t),eS=a,eE=a+ins.length;
  const base=nuc.side===3?g.sp+g.pam:g.pam+g.sp,target=g.dir>0?base:revcomp(base);
  // position d'une base du protospacer (i, 5′→3′ du guide) ou du PAM, dans la chaîne du brin + du site
  const off=(i,isPam)=>{const k=isPam?(nuc.side===3?n+i:i):(nuc.side===3?i:pl+i);return g.dir>0?k:(n+pl-1-k)};
  const at=seq.indexOf(target);let cutAgain=at>=0,block=null;
  if(cutAgain&&opt.block!==false){
    // mutation silencieuse si la position tombe dans un CDS, n'importe quelle base sinon ; le PAM d'abord, puis la graine
    const cdsAt=p=>{for(const f of doc.features){if(f.type!=='CDS'||!f.dir||f.len%3)continue;const s=mv(f.start),e=mv(f.start+f.len);if(p>=s&&p<e)return{s,e,dir:f.dir,name:f.name}}return null};
    const alts=(s,p,c)=>{const all=['A','C','G','T'].filter(b=>b!==s[p]);if(!c)return all;
      const rel=p-c.s,idx=c.dir>0?rel:(c.e-c.s-1-rel),ci=Math.floor(idx/3),k=idx%3;
      const pos=[0,1,2].map(j=>c.dir>0?c.s+ci*3+j:c.e-1-(ci*3+j)),cur=pos.map(x=>c.dir>0?s[x]:COMP[s[x]]).join(''),aa=translate(cur);
      return all.filter(b=>{const nb=c.dir>0?b:COMP[b];return translate(cur.slice(0,k)+nb+cur.slice(k+1))===aa})};
    const pamRe=new RegExp('^'+nuc.pam.split('').map(ch=>IUPAC[ch]||ch).join('')+'$');
    const cands=[...Array(pl).keys()].map(j=>({o:off(j,true),kind:'PAM'}))
      .concat([...Array(Math.min(HDR_SEED,n)).keys()].map(j=>({o:off(nuc.side===3?n-1-j:j,false),kind:'graine'})));
    for(const c of cands){const p=at+c.o,cc=cdsAt(p);
      for(const b of alts(seq,p,cc)){
        const s2=seq.slice(0,p)+b+seq.slice(p+1);
        if(c.kind==='PAM'){const read=[...Array(pl).keys()].map(j=>{const x=s2[at+off(j,true)];return g.dir>0?x:COMP[x]}).join('');
          if(pamRe.test(read))continue} // PAM encore reconnu : essayer une autre base
        block={pos:p,from:seq[p],to:b,kind:c.kind,silent:!!cc,cds:cc?.name||''};seq=s2;break}
      if(block)break}
    cutAgain=seq.indexOf(target)>=0;
  }
  const lo=Math.min(cut,eS,block?block.pos:1/0),hi=Math.max(cut,eE,block?block.pos+1:0);
  const s=Math.max(0,lo-arm),e=Math.min(seq.length,hi+arm),top=seq.slice(s,e);
  const sense=opt.strand==='+'?1:opt.strand==='-'?-1:-g.dir;
  const dist=cut<eS?eS-cut:cut>eE?cut-eE:0;
  return{seq:sense>0?top:revcomp(top),top,from:s,to:e,sense,arm5:lo-s,arm3:e-hi,cut:cut-s,
    edit:{s:eS-s,e:eE-s,del,ins},block:block&&{...block,at:block.pos-s},cutAgain,dist,edited:seq,editAt:a};
}

