/* --- Statistiques d'amorce --- */
function primerStats(seq,anneal){
  const s=(seq||'').toUpperCase().replace(/[^ACGT]/g,''),n=s.length,MW={A:313.21,C:289.18,G:329.21,T:304.2};
  let g=0,mw=-61.96;for(const c of s){if(c==='G'||c==='C')g++;mw+=MW[c]}
  const clamp=[...s.slice(-5)].filter(c=>c==='G'||c==='C').length;
  // dimère 3′ : plus longue extrémité 3′ dont le complément inverse existe dans l'amorce
  let d3=0;for(let k=3;k<=n;k++){if(s.includes(revcomp(s.slice(-k))))d3=k;else break}
  let dimer=0;for(let i=0;i<n;i++)for(let k=Math.max(dimer+1,3);i+k<=n;k++){if(s.includes(revcomp(s.substr(i,k))))dimer=k;else break}
  // épingle : plus longue tige appariée avec une boucle d'au moins 3 bases
  let hp=0;for(let i=0;i<n;i++)for(let j=n-1;j>i+3;j--){let k=0;while(i+k<j-k-3&&COMP[s[i+k]]===s[j-k])k++;if(k>hp)hp=k}
  return{len:n,gc:n?g/n:0,tm:tm(s),tmA:tm(anneal&&anneal<n?s.slice(-anneal):s),clamp,mw:n?mw:0,dimer3:d3,dimer,hairpin:hp};
}

/* --- Mutagenèse dirigée : [a, a+del) remplacé par X sur un plasmide circulaire --- */
const gcPct=s=>s.length?[...s].filter(c=>c==='G'||c==='C').length/s.length*100:0;
const qcTm=(p,mism,isIndel,excl)=>isIndel?81.5+0.41*gcPct(p)-675/(p.length-excl):81.5+0.41*gcPct(p)-675/p.length-100*mism/p.length;
const maxRun=s=>(s.match(/A+|C+|G+|T+/g)||['']).reduce((m,x)=>Math.max(m,x.length),0);
// complémentarité de l'extrémité 3′ d'une amorce avec l'autre (dimère croisé)
function cross3(a,b){const one=(x,y)=>{let k=0;for(let n=3;n<=Math.min(x.length,y.length);n++){if(y.includes(revcomp(x.slice(-n))))k=n;else break}return k};return Math.max(one(a,b),one(b,a))}
// pénalité d'une amorce seule : GC, pince GC, structures, répétitions, longueur
function primerPenalty(p,annealLen,st){
  const s=st||primerStats(p,annealLen);let x=0;
  if(s.gc<.4)x+=(.4-s.gc)*40;if(s.gc>.6)x+=(s.gc-.6)*40;
  if(s.clamp===0)x+=4;else if(s.clamp>3)x+=(s.clamp-3)*2;if(!/[GC]$/.test(p))x+=1;
  if(s.hairpin>=4)x+=(s.hairpin-3)*3;if(s.dimer3>=4)x+=(s.dimer3-3)*4;if(s.dimer>=6)x+=(s.dimer-5)*1.5;
  const r=maxRun(p);if(r>=5)x+=(r-4)*2;
  return x+Math.max(0,p.length-30)*.3;
}
// essaie toutes les positions d'amorces autour de la modification et garde les 5 meilleurs couples (score le plus bas)
function designMutagenesis(doc,a,del,X,method='b2b',tmT=60){
  X=(X||'').toUpperCase().replace(/[^ACGT]/g,'');
  if(!doc.circular)throw new Error('plasmide circulaire requis');
  if(!del&&!X)throw new Error('aucune modification');
  const base=splice(doc,a,del,X),M=base.seq,NL=M.length,mA=a,mB=a+X.length,cands=[],mod=v=>cpos(v,NL);
  if(method==='qc'){
    // amorces complémentaires centrées sur la modification, Tm ≥ 78 °C (formule QuikChange)
    const old=region(doc.seq,a,del),isIndel=X.length!==del,mism=isIndel?0:[...X].filter((c,i)=>c!==old[i]).length,excl=Math.max(0,X.length-del);
    for(let fl=10;fl<=30;fl++)for(let fr=10;fr<=30;fr++){
      const len=X.length+fl+fr;if(len<25||len>45)continue;
      const p=region(M,mA-fl,len),t=qcTm(p,mism,isIndel,excl),st=primerStats(p),g=gcPct(p)/100,r=maxRun(p);
      let x=t<78?(78-t)*3:Math.max(0,t-82)*.5;if(g<.4)x+=(.4-g)*40;if(!/^[GC]/.test(p))x+=1.5;if(!/[GC]$/.test(p))x+=1.5;
      x+=Math.abs(fl-fr)*.4+Math.max(0,len-35)*.2+(st.hairpin>=4?(st.hairpin-3)*2:0)+(r>=5?(r-4)*2:0);
      cands.push({score:x,fwd:p,rev:revcomp(p),lowF:[fl,fl+X.length],lowR:[fr,fr+X.length],tmF:t,tmR:t,fStart:mod(mA-fl),fLen:len,rStart:mod(mA-fl),rLen:len,x3:0,tEnd:a+del+fr,tRev:mA-fl});
    }
  }else{
    // dos à dos : les extrémités 5′ se touchent en j ; la modification est dans l'extrémité 5′ d'une amorce ou partagée
    for(let j=mA-15;j<=mB+15;j++){
      const F=[],R=[],fs=Math.max(j,mB),re=Math.min(j,mA);
      for(let fA=15;fA<=40;fA++){const lf=fs+fA-j;if(lf>60)break;const p=region(M,j,lf),t=tm(region(M,fs,fA));F.push({p,t,lf,x:primerPenalty(p,fA)+Math.abs(t-tmT)})}
      for(let rA=15;rA<=40;rA++){const lr=j-re+rA;if(lr>60)break;const p=revcomp(region(M,j-lr,lr)),t=tm(region(M,re-rA,rA));R.push({p,t,lr,x:primerPenalty(p,rA)+Math.abs(t-tmT)})}
      F.sort((u,v)=>u.x-v.x);R.sort((u,v)=>u.x-v.x);
      for(const f of F.slice(0,6))for(const r of R.slice(0,6)){const x3=cross3(f.p,r.p),dT=Math.abs(f.t-r.t);
        cands.push({score:f.x+r.x+Math.max(0,dT-2)*1.5+(x3>=4?(x3-3)*4:0),fwd:f.p,rev:r.p,lowF:[Math.max(0,mA-j),Math.max(0,mB-j)],lowR:[Math.max(0,j-mB),Math.max(0,j-mA)],
          tmF:f.t,tmR:r.t,fStart:mod(j),fLen:f.lf,rStart:mod(j-r.lr),rLen:r.lr,x3,tEnd:j+f.lf-(X.length-del),tRev:j-r.lr})}
    }
  }
  const seen=new Set(),top=[];
  for(const c of cands.sort((u,v)=>u.score-v.score)){const k=c.fwd+'|'+c.rev;if(seen.has(k))continue;seen.add(k);top.push(c);if(top.length>=5)break}
  if(!top.length)throw new Error('aucun couple d’amorces possible');
  const res={method,base,cands:top,...top[0]};res.mut=withPrimers(res,top[0]);return res;
}
function withPrimers(r,c){
  const lab=r.method==='qc'?'mutagenèse, amorces chevauchantes':'mutagenèse, amorces dos à dos';
  return{...r.base,primers:[...r.base.primers,{name:'SDM F',seq:c.fwd,desc:lab,start:c.fStart,len:c.fLen,dir:1,tm:Math.round(c.tmF),show:true},{name:'SDM R',seq:c.rev,desc:lab,start:c.rStart,len:c.rLen,dir:-1,tm:Math.round(c.tmR),show:true}]};
}

/* --- Amorce posée sur la matrice : ancrée par son extrémité 3′, bases non appariées repérées --- */
function primerLayout(seq,p){
  const L=seq.length,P=(p.seq||'').toUpperCase().replace(/[^A-Z]/g,'');if(!P)return null;
  const n=P.length,o=[],rc=p.dir<0?revcomp(P):P;
  for(let i=0;i<n;i++){const pos=p.dir>0?p.start+p.len-n+i:p.start+i,t=seq[cpos(pos,L)];o.push({pos,top:rc[i],mm:rc[i]!==t,tail:p.dir>0?pos<p.start:pos>=p.start+p.len})}
  return o;
}

