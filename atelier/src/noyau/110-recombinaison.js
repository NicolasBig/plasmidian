/* --- Gateway : recombinaison entre les sites att annotés du document --- */
const ATT=/^\s*att\s*([BPLR])\s*([12])\b/i;
// sites att du document (éléments nommés attB1, attP2, attL1, attR2…), dans l'ordre de la séquence
function attSites(doc){
  const L=doc.seq.length,out=[];
  for(const f of doc.features){const m=ATT.exec(f.name||'');if(m)out.push({type:m[1].toUpperCase(),n:+m[2],name:f.name,start:f.start,len:f.len,mid:(f.start+(f.len>>1))%L})}
  return out.sort((a,b)=>a.start-b.start);
}
const GW_RX={BP:{a:'B',b:'P',out:'L',by:'R',name:'BP : attB × attP → clone d’entrée (attL)'},
             LR:{a:'L',b:'R',out:'B',by:'P',name:'LR : attL × attR → clone d’expression (attB)'}};
// le segment entre les deux sites de l'entrée prend la place de celui de la destination ; échange au milieu de chaque site
function gateway(donor,dest,rx){
  const R=GW_RX[rx];if(!R)throw new Error('réaction inconnue');
  const pick=(doc,t,lab)=>{const s=attSites(doc).filter(x=>x.type===t),a=s.find(x=>x.n===1),b=s.find(x=>x.n===2);
    if(!a||!b)throw new Error(`« ${doc.name} » (${lab}) : il faut deux éléments annotés att${t}1 et att${t}2${s.length?` (sites att${t} trouvés : ${s.map(x=>x.name).join(', ')})`:''}`);
    return[a,b]};
  const[d1,d2]=pick(donor,R.a,'entrée'),[v1,v2]=pick(dest,R.b,'destination'),cut=x=>({t:x.mid,d:0});
  const gene=makeFragment(donor,cut(d1),cut(d2)),bb=makeFragment(dest,cut(v2),cut(v1)),P=ligate([bb,gene]);
  const B=donor.circular&&dest.circular?ligate([makeFragment(donor,cut(d2),cut(d1)),makeFragment(dest,cut(v1),cut(v2))]):null;
  // les deux moitiés qui se rejoignent forment le site recombiné : on le nomme sur le produit
  const half=(x,first)=>first?clen(x.start,x.mid,donor.seq.length):x.len-(clen(x.start,x.mid,dest.seq.length));
  const la=bb.seq.length-clen(v1.start,v1.mid,dest.seq.length),lb=d1.len-(clen(d1.start,d1.mid,donor.seq.length));
  const n2=bb.seq.length+gene.seq.length,ca=clen(d2.start,d2.mid,donor.seq.length),cb=v2.len-(clen(v2.start,v2.mid,dest.seq.length));
  const att=(nm,st,len)=>({name:nm,type:'protein_bind',start:cpos(st,P.seq.length),len:Math.max(1,len),dir:0,color:'#8fc1d4'});
  const features=[...P.features,att(`att${R.out}1`,la,clen(v1.start,v1.mid,dest.seq.length)+lb),att(`att${R.out}2`,n2-ca,ca+cb)];
  return{seq:P.seq,features,junctions:P.junctions,gene,bb,by:B&&{seq:B.seq,features:B.features},sites:{d1,d2,v1,v2},rx:R};
}

/* --- TA / TOPO : produit PCR à extrémités 3′-A dans un vecteur T ouvert --- */
// le T du vecteur et l'A de l'insert forment une paire : une base s'ajoute à chaque jonction (sauf TOPO directionnel, bouts francs)
function taClone(vec,cut,ins,iStart,iLen,flip,topoD){
  const L=vec.seq.length,bb=vec.circular?region(vec.seq,cut,L):vec.seq;
  let I=region(ins.seq,iStart,iLen),ifeat=subFeatures(ins.features,ins.seq.length,iStart,iLen);
  if(flip){I=revcomp(I);ifeat=ifeat.map(x=>({...x,start:iLen-x.start-x.len,dir:-x.dir}))}
  if(I.length<20)throw new Error('insert trop court (20 pb minimum)');
  const pad=topoD?'':'T',tail=topoD?'':'A',off=bb.length+pad.length,seq=bb+pad+I+tail;
  const features=[...subFeatures(vec.features,L,vec.circular?cut:0,bb.length),...ifeat.map(x=>({...x,start:x.start+off})),
    {name:'insert ('+ins.name+')',type:'misc_feature',start:off,len:iLen,dir:flip?-1:1,color:'#c7d0d8'}];
  return{seq,features,bbLen:bb.length,ilen:iLen,cacc:/^CACC/.test(I),topoD:!!topoD};
}

