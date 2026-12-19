/* --- Conception d'amorces : candidats, couples, note --- */
const PD_DEF={lenMin:18,lenMax:25,tm:60,tmTol:3,dTm:1.5,gcMin:.4,gcMax:.6,ampMin:70,ampMax:200,keep:4000};
// un candidat au plus par position de départ (la meilleure longueur), pour garder des amorces réparties sur toute la région
function primerCands(seq,o){
  const out=[];
  for(let i=0;i+o.lenMin<=seq.length;i++){
    let best=null,bestRank=1/0;
    for(let n=o.lenMin;n<=o.lenMax&&i+n<=seq.length;n++){
      const s=seq.substr(i,n);if(/[^ACGT]/.test(s))continue;
      const t=tm(s);if(t<o.tm-o.tmTol||t>o.tm+o.tmTol)continue;
      const gc=gcPct(s)/100;if(gc<o.gcMin||gc>o.gcMax)continue;
      if(maxRun(s)>=5)continue;
      const st=primerStats(s);if(st.hairpin>=5||st.dimer3>=5)continue;
      const pen=primerPenalty(s,n,st),rank=pen+Math.abs(t-o.tm)*2;
      if(rank<bestRank){bestRank=rank;best={seq:s,at:i,len:n,tm:t,gc,st,pen}}
    }
    if(best)out.push(best);
  }
  if(out.length<=o.keep)return out;
  const th=[],step=out.length/o.keep;for(let k=0;k<o.keep;k++)th.push(out[Math.floor(k*step)]);return th;
}
// pénalité d'un couple : écart à la Tm visée, écart entre les deux, structures, dimère croisé, taille du produit
function pairPenalty(f,r,size,o){
  let p=f.pen+r.pen+Math.abs(f.tm-o.tm)*2+Math.abs(r.tm-o.tm)*2;
  const d=Math.abs(f.tm-r.tm);if(d>o.dTm)p+=(d-o.dTm)*6;
  const x=cross3(f.seq,r.seq);if(x>=4)p+=(x-3)*5;
  const mid=(o.ampMin+o.ampMax)/2,span=Math.max(1,o.ampMax-o.ampMin);
  return{pen:p+Math.abs(size-mid)/span*6,cross:x};
}
// reg : région fouillée (coordonnées du document) ; span : région que le produit doit contenir
function designPairs(doc,reg,opt={}){
  const o={...PD_DEF,...opt},L=doc.seq.length;
  if(o.ampMin<2*o.lenMin)throw new Error('taille de produit trop petite pour ces amorces');
  if(reg.len<o.ampMin)throw new Error(`région trop courte : ${fmtn(reg.len)} pb pour un produit d’au moins ${fmtn(o.ampMin)} pb`);
  const seq=region(doc.seq,reg.start,reg.len),F=primerCands(seq,o),R=primerCands(revcomp(seq),o).map(p=>({...p,at:reg.len-p.at-p.len}));
  R.sort((a,b)=>a.at-b.at);
  const sp=opt.span?{a:clen(reg.start,opt.span.start,L),b:clen(reg.start,opt.span.start,L)+opt.span.len}:null;
  // première passe sans dimère croisé (coûteux), puis affinage des meilleurs couples
  const mid=(o.ampMin+o.ampMax)/2,span=Math.max(1,o.ampMax-o.ampMin),rough=[];let j0=0,n=0;
  for(const f of F){
    if(sp&&f.at>sp.a)break;
    while(j0<R.length&&R[j0].at+R[j0].len-f.at<o.ampMin)j0++;
    for(let j=j0;j<R.length;j++){
      const end=R[j].at+R[j].len,size=end-f.at;
      if(size>o.ampMax)break;
      if(sp&&end<sp.b)continue;
      const dt=Math.abs(f.tm-R[j].tm);
      const p0=f.pen+R[j].pen+Math.abs(f.tm-o.tm)*2+Math.abs(R[j].tm-o.tm)*2+(dt>o.dTm?(dt-o.dTm)*6:0)+Math.abs(size-mid)/span*6;
      n++;rough.push({f,r:R[j],size,p0,end});
    }
  }
  rough.sort((a,b)=>a.p0-b.p0);
  const out=rough.slice(0,200).map(x=>{const{pen,cross}=pairPenalty(x.f,x.r,x.size,o);
    return{f:x.f,r:x.r,size:x.size,pen,cross,start:(reg.start+x.f.at)%L,end:(reg.start+x.end)%L}}).sort((a,b)=>a.pen-b.pen);
  return{pairs:out.slice(0,opt.top??12).map(x=>({...x,score:Math.max(0,Math.min(100,Math.round(100-x.pen)))})),nF:F.length,nR:R.length,nPairs:n};
}
const fmtn=n=>String(Math.round(n));

