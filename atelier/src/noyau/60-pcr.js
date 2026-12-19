/* --- PCR : hybridation exacte des minA dernières bases 3′, queue 5′ libre --- */
function bindPrimer(seq,circular,primer,minA=15){
  const L=seq.length,P=(primer||'').toUpperCase().replace(/[^ACGT]/g,''),k=Math.min(minA,P.length),out=[];if(k<12)return out;
  const at=i=>seq[cpos(i,L)];
  for(const pos of findAll(seq,P.slice(-k),circular)){let n=k;while(n<P.length&&(circular||pos+k-n-1>=0)&&at(pos+k-n-1)===P[P.length-n-1])n++;
    out.push({strand:1,start:cpos(pos+k-n,L),len:n})}
  const R=revcomp(P);
  for(const pos of findAll(seq,R.slice(0,k),circular)){let n=k;while(n<P.length&&(circular||pos+n<L)&&at(pos+n)===R[n])n++;out.push({strand:-1,start:pos,len:n})}
  return out;
}
function pcr(doc,P1,P2,maxLen=30000){
  const L=doc.seq.length,c=doc.circular,ps=[P1,P2].map(p=>({...p,seq:(p.seq||'').toUpperCase().replace(/[^ACGT]/g,'')})),plus=[],minus=[];
  ps.forEach((p,i)=>bindPrimer(doc.seq,c,p.seq).forEach(b=>(b.strand>0?plus:minus).push({...b,i})));
  const prods=[];
  for(const a of plus)for(const b of minus){
    const span=c?(clen(a.start,b.start+b.len,L)||L):b.start+b.len-a.start;
    if(span<Math.max(a.len,b.len)||span>maxLen)continue;
    const pa=ps[a.i].seq,pb=ps[b.i].seq,tA=pa.slice(0,pa.length-a.len),tB=pb.slice(0,pb.length-b.len),seq=tA+region(doc.seq,a.start,span)+revcomp(tB);
    const features=subFeatures(doc.features,L,a.start,span,tA.length);
    features.push({name:ps[a.i].name,type:'primer_bind',start:0,len:pa.length,dir:1,color:typeColor('primer_bind')},
                  {name:ps[b.i].name,type:'primer_bind',start:seq.length-pb.length,len:pb.length,dir:-1,color:typeColor('primer_bind')});
    prods.push({a,b,span,seq,features});
  }
  return prods.sort((x,y)=>x.span-y.span);
}

