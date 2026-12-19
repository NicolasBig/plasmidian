/* --- Édition du document (toujours sur une copie) --- */
const clone=d=>({name:d.name,seq:d.seq,circular:d.circular,features:d.features.map(f=>({...f})),primers:d.primers.map(p=>({...p})),marks:(d.marks||[]).map(m=>({...m})),chrom:d.chrom});
function flipDoc(d){const L=d.seq.length,m=x=>({...x,start:cpos(L-x.start-x.len,L),dir:-x.dir});return{...clone(d),seq:revcomp(d.seq),features:d.features.map(m),primers:d.primers.map(m),marks:(d.marks||[]).map(m)}}
function rotateDoc(d,p){const L=d.seq.length,m=x=>({...x,start:clen(p,x.start,L)});return{...clone(d),seq:d.seq.slice(p)+d.seq.slice(0,p),features:d.features.map(m),primers:d.primers.map(m),marks:(d.marks||[]).map(m)}}
// remplace [a, a+del) par ins ; éléments, amorces et couleurs suivent (supprimés s'ils disparaissent entièrement)
function splice(d,a,del,ins){
  const L=d.seq.length,X=(ins||'').toUpperCase().replace(/[^A-Z]/g,'');
  if(!(a>=0&&del>=0&&a+del<=L))throw new Error('région hors séquence');
  const seq=d.seq.slice(0,a)+X+d.seq.slice(a+del),NL=seq.length,sh=X.length-del;
  if(!NL)throw new Error('la séquence serait vide');
  const ms=s=>s<a?s:s>=a+del?s+sh:a,me=e=>e<=a?e:e>a+del?e+sh:a+X.length;
  const fix=arr=>arr.map(x=>{const e=x.start+x.len,ns=ms(x.start),len=e<=L?me(e)-ns:me(e-L)+NL-ns;
    return len>0?{...x,start:ns%NL,len:Math.min(len,NL)}:null}).filter(Boolean);
  return{...clone(d),seq,features:fix(d.features),primers:fix(d.primers),marks:fix(d.marks||[])};
}
// éléments entièrement contenus dans [start, start+len) ramenés aux coordonnées du fragment
function subFeatures(fs,L,start,len,offset=0){
  const out=[];for(const f of fs){const rel=clen(start,f.start,L);if(rel+f.len<=len)out.push({...f,start:offset+rel})}return out;
}
const featureSeq=(d,f)=>{const s=region(d.seq,f.start,f.len);return f.dir<0?revcomp(s):s};
// annote doc avec les entrées {name,type,color,seq (sens),dir} retrouvées à l'identique (deux brins)
function annotateFrom(doc,entries){
  const L=doc.seq.length,have=new Set(doc.features.map(f=>f.name+'|'+f.start+'|'+f.len)),add=[];
  const push=f=>{const k=f.name+'|'+f.start+'|'+f.len;if(!have.has(k)){have.add(k);add.push(f)}};
  for(const e of entries){
    const q=(e.seq||'').toUpperCase().replace(/[^ACGTN]/g,'');if(q.length<15||q.length>L)continue;
    for(const pos of findAll(doc.seq,q,doc.circular))push({name:e.name,type:e.type,start:pos,len:q.length,dir:e.dir===0?0:1,color:e.color||typeColor(e.type)});
    const rc=revcomp(q);if(rc!==q)for(const pos of findAll(doc.seq,rc,doc.circular))push({name:e.name,type:e.type,start:pos,len:q.length,dir:e.dir===0?0:-1,color:e.color||typeColor(e.type)});
  }
  return add;
}

