/* --- Recherche de similarité : graines exactes puis extension sans trou (principe de BLAST) --- */
// +2 par identité, −3 par différence ; l'extension s'arrête quand le score retombe de X sous son maximum
const BL_MA=2,BL_MI=-3,BL_LAMBDA=0.625,BL_K=0.41;
function blastSearch(query,subjects,opt={}){
  const q=(query||'').toUpperCase().replace(/[^ACGT]/g,'');
  const k=Math.max(6,Math.min(opt.k||11,q.length)),X=opt.x??20,minSc=opt.minScore??24,cap=opt.max??50;
  if(q.length<12)throw new Error('séquence trop courte : 12 bases au minimum (pour un motif plus court, utilisez la recherche de la barre d’outils)');
  const idx=new Map();
  for(let i=0;i+k<=q.length;i++){const s=q.substr(i,k);let a=idx.get(s);if(!a)idx.set(s,a=[]);a.push(i)}
  const hits=[],tot=subjects.reduce((s,x)=>s+x.seq.length,0)||1;
  for(const sub of subjects){
    const L=sub.seq.length;
    for(const strand of[1,-1]){
      const base=strand>0?sub.seq:revcomp(sub.seq),t=sub.circular?base+base.slice(0,Math.min(L,q.length)):base,N=t.length,cov=new Map();
      for(let j=0;j+k<=N;j++){
        const pos=idx.get(t.substr(j,k));if(!pos)continue;
        for(const i of pos){
          const d=j-i;if((cov.get(d)??-1)>=i)continue;
          let x=i,y=j,s2=0,bs=0,be=i-1;
          while(x<q.length&&y<N){s2+=q[x]===t[y]?BL_MA:BL_MI;if(s2>bs){bs=s2;be=x}if(s2<bs-X)break;x++;y++}
          let x2=i-1,y2=j-1,s3=0,bs2=0,bb=i;
          while(x2>=0&&y2>=0){s3+=q[x2]===t[y2]?BL_MA:BL_MI;if(s3>bs2){bs2=s3;bb=x2}if(s3<bs2-X)break;x2--;y2--}
          const qs=bb,qe=be+1,ss=j-(i-qs),se=ss+(qe-qs),score=bs+bs2;
          cov.set(d,qe);
          if(score<minSc||qe<=qs||ss>=L)continue;
          let m=0;for(let z=0;z<qe-qs;z++)if(q[qs+z]===t[ss+z])m++;
          const len=qe-qs,s0=strand>0?ss%L:cpos(L-se,L);
          hits.push({doc:sub.name,id:sub.id,strand,score,len,ident:m/len,mism:len-m,
            qs,qe,start:s0,end:(s0+len)%L||L,
            e:BL_K*q.length*tot*Math.exp(-BL_LAMBDA*score)});
        }
      }
    }
  }
  // un seul résultat par région : on garde le meilleur score des chevauchants
  hits.sort((a,b)=>b.score-a.score||a.e-b.e);
  const keep=[];
  for(const x of hits){
    if(keep.some(y=>y.doc===x.doc&&y.strand===x.strand&&Math.abs(y.start-x.start)<Math.max(20,x.len*.5)))continue;
    keep.push(x);if(keep.length>=cap)break;
  }
  return{hits:keep,qlen:q.length,k,total:hits.length};
}

