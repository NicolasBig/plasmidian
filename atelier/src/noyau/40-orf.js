/* --- ORF : ATG → stop, 6 cadres, ORF traversant l'origine compris --- */
function findOrfs(seq,circular,minAA){
  const L=seq.length,out=[];
  for(const strand of[1,-1]){
    const s0=strand>0?seq:revcomp(seq),s=circular?s0+s0:s0,N=s.length;
    for(let f=0;f<3;f++){let open=-1;
      for(let i=f;i+3<=N;i+=3){
        if(open<0&&i>=L)break;
        const c=s.substr(i,3);
        if(open<0){if(c==='ATG')open=i}
        else if(c==='TAA'||c==='TAG'||c==='TGA'){const len=i+3-open;
          if(len/3-1>=minAA&&len<=L)out.push(strand>0?{start:open,len,dir:1}:{start:cpos(L-open-len,L),len,dir:-1});open=-1}
      }}
  }
  return out.sort((a,b)=>b.len-a.len);
}

