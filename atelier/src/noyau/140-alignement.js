/* --- Alignement local (Smith-Waterman, gap linéaire) --- */
// Alignement par programmation dynamique, pénalités affines (Gotoh) : ouvrir une brèche coûte cher,
// la prolonger coûte peu. Sans cela, une délétion de 30 pb ressort en dix petites délétions — le calcul
// gagne des points en attrapant au passage des bases identiques par hasard entre les morceaux.
// ponytail: matrice de retour pleine (taille réf × requête), bornée par AL_CAP ; les séquences plus
// longues passent par les ancres, qui ne gardent que les intervalles en mémoire.
const AL_MA=2,AL_MI=-3,AL_GO=-9,AL_GE=-1,AL_NEG=-1e9;
// Trois états : M (bases face à face), X (brèche dans la référence), Y (brèche dans la séquence alignée).
// L'octet de retour garde, pour chaque état, d'où il venait : 2 bits pour M, 1 pour X, 1 pour Y.
function dp(r,q,local){
  const n=r.length,m=q.length,W=n+1,tb=new Uint8Array((m+1)*W);
  let pm=new Int32Array(W),cm=new Int32Array(W),px=new Int32Array(W),cx=new Int32Array(W),py=new Int32Array(W),cy=new Int32Array(W);
  px.fill(AL_NEG);cx.fill(AL_NEG);py.fill(AL_NEG);cy.fill(AL_NEG);
  if(!local){pm[0]=0;for(let j=1;j<=n;j++){pm[j]=AL_NEG;py[j]=AL_GO+(j-1)*AL_GE}}
  let best=0,bi=0,bj=0;
  for(let i=1;i<=m;i++){
    const qc=q.charCodeAt(i-1),nq=qc===78;
    cm[0]=local?0:AL_NEG;cx[0]=local?AL_NEG:AL_GO+(i-1)*AL_GE;cy[0]=AL_NEG;
    for(let j=1;j<=n;j++){
      const xo=pm[j]+AL_GO,xe=px[j]+AL_GE,xs=xe>xo?1:0,xv=xs?xe:xo;          // brèche dans la référence
      const yo=cm[j-1]+AL_GO,ye=cy[j-1]+AL_GE,ys=ye>yo?1:0,yv=ys?ye:yo;      // brèche dans la séquence alignée
      const sc=nq?0:qc===r.charCodeAt(j-1)?AL_MA:AL_MI;
      let mv=pm[j-1]+sc,ms=0;
      const a=px[j-1]+sc;if(a>mv){mv=a;ms=1}
      const b=py[j-1]+sc;if(b>mv){mv=b;ms=2}
      if(local&&mv<0){mv=0;ms=3}
      cm[j]=mv;cx[j]=xv;cy[j]=yv;tb[i*W+j]=ms|(xs<<2)|(ys<<3);
      if(mv>best){best=mv;bi=i;bj=j}
    }
    let t=pm;pm=cm;cm=t;t=px;px=cx;cx=t;t=py;py=cy;cy=t;
  }
  if(local)return{...alTrace(r,q,tb,W,bi,bj,0,true),score:best};
  let st=0;best=pm[n];                                   // global : on repart du coin, dans l'état le mieux noté
  if(px[n]>best){best=px[n];st=1}
  if(py[n]>best){best=py[n];st=2}
  return{...alTrace(r,q,tb,W,m,n,st,false),score:best};
}
// remontée : on suit l'état d'où venait chaque case
function alTrace(r,q,tb,W,bi,bj,st,local){
  let i=bi,j=bj;const ar=[],aq=[];
  while(i>0||j>0){
    if(local&&(i===0||j===0))break;        // local : le bout d'une séquence arrête l'alignement, il n'ouvre pas de brèche
    if(i===0){ar.push(r[j-1]);aq.push('-');j--;continue}
    if(j===0){ar.push('-');aq.push(q[i-1]);i--;continue}
    const t=tb[i*W+j];
    if(st===0){const ms=t&3;if(local&&ms===3)break;ar.push(r[j-1]);aq.push(q[i-1]);i--;j--;st=ms&3}
    else if(st===1){ar.push('-');aq.push(q[i-1]);st=(t>>2)&1;i--}
    else{ar.push(r[j-1]);aq.push('-');st=((t>>3)&1)?2:0;j--}
  }
  return{rStart:j,rEnd:bj,qStart:i,qEnd:bi,ar:ar.reverse().join(''),aq:aq.reverse().join('')};
}
const sw=(r,q)=>dp(r,q,true);
const nw=(r,q)=>dp(r,q,false);
// Ancres exactes : segments identiques entre les deux séquences, trouvés par graines de k bases
// puis étendus des deux côtés. Un motif présent plus de AL_REP fois dans la référence est écarté
// (répétition sans valeur d'ancrage) ; en deçà, toutes ses positions sont proposées et c'est le
// chaînage qui tranche. Exiger l'unicité stricte privait d'ancres tout plasmide portant une
// duplication : la même paire s'alignait alors dans un sens et pas dans l'autre.
const AL_REP=4;
function alAnchors(r,q,k){
  const seen=new Map();
  for(let i=0;i+k<=r.length;i++){const s=r.substr(i,k),a=seen.get(s);
    if(a===undefined)seen.set(s,i);
    else if(typeof a==='number')seen.set(s,[a,i]);
    else if(a===null){}
    else if(a.length<AL_REP)a.push(i);
    else seen.set(s,null);}
  const out=[],cov=new Map();
  for(let i=0;i+k<=q.length;i++){
    const a=seen.get(q.substr(i,k));if(a==null)continue;
    for(const j of (typeof a==='number'?[a]:a)){
      const d=j-i;if((cov.get(d)??-1)>=i)continue;        // déjà dans une ancre de la même diagonale
      let s=0;while(i-s>0&&j-s>0&&q[i-s-1]===r[j-s-1])s++;
      let e=k;while(i+e<q.length&&j+e<r.length&&q[i+e]===r[j+e])e++;
      cov.set(d,i+e-1);
      out.push({q:i-s,r:j-s,len:s+e});
    }
  }
  return out.sort((x,y)=>x.q-y.q||x.r-y.r);
}
// meilleure suite d'ancres compatibles : positions croissantes dans les deux séquences. Changer de
// diagonale se paie comme une brèche, jusqu'à un plafond : sans ce prix, une graine de 9 bases trouvée
// par hasard à 3 kb de là s'ajoutait à la suite, et une lecture bruitée était refusée. Le plafond
// laisse passer une vraie grande délétion, qui a de longues ancres des deux côtés.
const AL_SAUT=40;
// le chaînage est quadratique : au-delà de 3000 ancres, on garde les plus longues
const alTop=an=>an.length>3000?[...an].sort((a,b)=>b.len-a.len).slice(0,3000).sort((a,b)=>a.q-b.q):an;
function alChain(an){
  if(!an.length)return[];
  const best=an.map(a=>AL_MA*a.len),prev=an.map(()=>-1);
  for(let i=0;i<an.length;i++)for(let j=0;j<i;j++)if(an[j].q<an[i].q&&an[j].r<an[i].r){
    const d=Math.abs((an[i].r-an[i].q)-(an[j].r-an[j].q)),v=best[j]+AL_MA*an[i].len-(d?Math.min(AL_SAUT,d-AL_GO):0);
    if(v>best[i]){best[i]=v;prev[i]=j}}
  let bi=0;for(let i=1;i<an.length;i++)if(best[i]>best[bi])bi=i;
  const out=[];for(let i=bi;i>=0;i=prev[i])out.push(an[i]);
  return out.reverse();
}
const AL_CAP=3e7;      // au-delà, la matrice complète coûte trop cher
const AL_GAP=600;      // trou plus grand des deux côtés : signalé en bloc au lieu d'être aligné
const AL_TAIL=800;     // longueur maximale d'un bout aligné avant la première ancre ou après la dernière
const AL_MARGE=60;     // place laissée à une délétion entre un bout de lecture et l'ancre voisine
const AL_K=[16,12,9];  // tailles de graine essayées : 16 pour des séquences proches, 9 pour des homologues
// Deux longues séquences proches (plasmide contre plasmide) : on ancre, on chaîne, et on ne fait
// de la programmation dynamique que dans les trous. Même sortie que sw(), coordonnées de ref.
function alignAnchored(ref,circular,q){
  const L=ref.length;
  const cover=a=>{const u=new Uint8Array(q.length);for(const x of a)u.fill(1,x.q,Math.min(q.length,x.q+x.len));
    let n=0;for(let i=0;i<u.length;i++)n+=u[i];return n};
  // graines de plus en plus courtes tant que les ancres ne couvrent pas l'essentiel de la séquence
  const get=s=>{let b=[];for(const k of AL_K){const a=alAnchors(s,q,k);if(cover(a)>cover(b))b=a;if(cover(b)>=q.length*.6)break}return b};
  let an=get(ref);if(!an.length)return null;
  let rot=0,r=ref;
  if(circular){ // on fait tourner la référence pour que la plus longue ancre ne soit plus à cheval sur l'origine
    const tourne=n=>{rot=cpos(n,L);r=ref.slice(rot)+ref.slice(0,rot);an=get(r)};
    const big=an.reduce((a,b)=>b.len>a.len?b:a);tourne(big.r-big.q);
    // puis sur la première ancre de la suite, pour que la lecture commence au bord de la référence : une
    // délétion avant la plus longue ancre rejetait sinon ses premières bases de l'autre côté, sans le dire.
    // Une marge devant, sauf si la lecture fait presque tout le tour : il n'y a plus de place.
    const f=alChain(alTop(an))[0];
    if(f)tourne(rot+f.r-f.q-(L-q.length>=2*AL_MARGE?AL_MARGE:0));
    if(!an.length)return null;
  }
  const ch=alChain(alTop(an));if(!ch.length)return null;
  let ar='',aq='',score=0,rp=ch[0].r,qp=ch[0].q,rStart=rp,qStart=qp;
  if(qStart>0&&rStart>0){ // bout avant la première ancre : aligné aussi, sinon ses différences passeraient à la trappe
    const qt=q.slice(Math.max(0,qStart-AL_TAIL),qStart),rs=Math.max(0,rStart-qt.length-AL_MARGE),rt=r.slice(rs,rStart);
    if(qt.length&&rt.length){const g=nw(rt,qt);
      // la fenêtre de référence est volontairement plus longue que le bout, pour laisser place à un indel :
      // les brèches de tête qu'elle impose ne sont pas des différences, on les retire
      let c=0;while(c<g.aq.length&&g.aq[c]==='-')c++;
      ar=g.ar.slice(c);aq=g.aq.slice(c);score+=g.score;rStart=rs+c;qStart-=qt.length}
  }
  for(let i=0;i<ch.length;i++){
    let a=ch[i];
    if(i){ // une ancre peut déborder sur la suivante : on la raccourcit le long de sa diagonale
      const ov=Math.max(rp-a.r,qp-a.q,0);if(ov>=a.len)continue;
      if(ov)a={q:a.q+ov,r:a.r+ov,len:a.len-ov};
      const gr=r.slice(rp,a.r),gq=q.slice(qp,a.q);
      if(gr.length&&gq.length&&(gr.length<=AL_GAP||gq.length<=AL_GAP)){const g=nw(gr,gq);ar+=g.ar;aq+=g.aq;score+=g.score}
      else{ar+=gr+'-'.repeat(gq.length);aq+='-'.repeat(gr.length)+gq;score+=2*AL_GO+AL_GE*(gr.length+gq.length-2)}}
    ar+=r.substr(a.r,a.len);aq+=q.substr(a.q,a.len);score+=2*a.len;
    rp=a.r+a.len;qp=a.q+a.len;
  }
  if(qp<q.length&&rp<r.length){ // et le bout après la dernière ancre, élagué de même
    const qt=q.slice(qp,Math.min(q.length,qp+AL_TAIL)),rt=r.slice(rp,Math.min(r.length,rp+qt.length+AL_MARGE));
    if(qt.length&&rt.length){const g=nw(rt,qt);
      let c=g.aq.length;while(c>0&&g.aq[c-1]==='-')c--;
      ar+=g.ar.slice(0,c);aq+=g.aq.slice(0,c);score+=g.score;
      rp+=[...g.ar.slice(0,c)].filter(x=>x!=='-').length;qp+=qt.length}
  }
  return{score,rStart:rot+rStart,rEnd:rot+rp,qStart,qEnd:qp,ar,aq,anchored:true};
}
function alignTo(ref,circular,query){
  const q0=(query||'').toUpperCase().replace(/[^A-Z]/g,'').replace(/U/g,'T'),L=ref.length,m=q0.length;
  if(m<15)throw new Error('séquence à aligner trop courte (15 pb minimum)');
  const r=circular?ref+ref.slice(0,Math.min(L,m)):ref;
  const fits=r.length*m<=AL_CAP;   // au-delà, la matrice complète demanderait trop de mémoire
  // Les ancres, coût linéaire, servent d'abord sur les deux brins : elles désignent le bon brin pour trois fois rien.
  let best=null;
  for(const strand of[1,-1]){const a=alignAnchored(ref,circular,strand>0?q0:revcomp(q0));
    if(a&&a.score>0&&(!best||a.score>best.score))best={...a,strand}}
  // La matrice complète ne tourne que là où elle peut encore gagner : sur le brin retenu quand les ancres
  // le couvrent mal ou imparfaitement (lecture bruitée, bords sales, délétion), ou sur les deux quand il
  // n'y a pas d'ancre du tout. Jamais sur un brin déjà écarté : c'était l'essentiel du temps perdu.
  const net=best&&best.qEnd-best.qStart>=m*.9&&best.score>=1.9*(best.qEnd-best.qStart);
  if(fits&&!net)for(const strand of(best?[best.strand]:[1,-1])){
    const b=sw(r,strand>0?q0:revcomp(q0));
    if(b.score>(best?best.score:0))best={...b,strand};
  }
  if(!best)throw new Error(fits?'aucune similarité trouvée'
    :'aucune similarité trouvée entre ces deux séquences : pas un seul segment de 9 bases identique à une position cohérente');
  // k : colonne de l'alignement où la différence commence ; q : base lue en face (null pour une délétion).
  const diffs=[];let rp=best.rStart,qp=best.qStart||0,matches=0;
  for(let k=0;k<best.ar.length;k++){
    const x=best.ar[k],y=best.aq[k],last=diffs[diffs.length-1],pos=rp%L;
    if(x==='-'){if(last&&last.type==='ins'&&last.pos===pos)last.qry+=y;else diffs.push({pos,type:'ins',ref:'',qry:y,k,q:qp});qp++;continue}
    if(y==='-'){if(last&&last.type==='del'&&(last.pos+last.ref.length)%L===pos)last.ref+=x;else diffs.push({pos,type:'del',ref:x,qry:'',k,q:null})}
    else if(x===y)matches++;else if(y!=='N')diffs.push({pos,type:'sub',ref:x,qry:y,k,q:qp});
    rp++;if(y!=='-')qp++;
  }
  const identity=matches/best.ar.length;
  // Deux séquences sans rapport s'alignent toujours un peu : des ancres de 9 bases se trouvent par hasard,
  // et la matrice locale trouve toujours une poignée de bases. Mesuré sur des séquences tirées au sort,
  // ce bruit tourne autour de 20 % d'identité, là où deux homologues restent au-dessus de 65 %.
  if(best.ar.length<Math.min(25,m*.8)||identity<.5)throw new Error('aucune similarité trouvée entre ces deux séquences');
  return{...best,refStart:best.rStart%L,len:best.rEnd-best.rStart,identity,diffs,refAln:best.ar,qryAln:best.aq};
}
// effet des substitutions sur les codons des CDS de la référence
function codonEffects(doc,diffs){
  const L=doc.seq.length,subs=new Map(diffs.filter(d=>d.type==='sub').map(d=>[d.pos,d.qry])),out=[];
  for(const f of doc.features){if(f.type!=='CDS'||!f.dir)continue;const seen=new Set();
    for(const[pos]of subs){const rel=clen(f.start,pos,L);if(rel>=f.len)continue;
      const ci=Math.floor((f.dir>0?rel:f.len-1-rel)/3);if(seen.has(ci))continue;seen.add(ci);
      let a='',b='';
      for(let k=0;k<3;k++){const rr=ci*3+k,tp=f.dir>0?(f.start+rr)%L:(f.start+f.len-1-rr)%L;let ra=doc.seq[tp],qa=subs.get(tp)??ra;if(f.dir<0){ra=COMP[ra];qa=COMP[qa]}a+=ra;b+=qa}
      out.push({feature:f.name,codon:ci+1,from:a,to:b,aaFrom:translate(a),aaTo:translate(b)})}}
  for(const d of diffs)if(d.type!=='sub')for(const f of doc.features){if(f.type!=='CDS')continue;const rel=clen(f.start,d.pos,L);
    if(rel<f.len&&Math.abs(d.qry.length-d.ref.length)%3)out.push({feature:f.name,frameshift:true,pos:d.pos})}
  return out;
}
/* --- Plusieurs séquences sur une même référence : une grille de colonnes commune --- */
// Chaque séquence a été alignée seule sur la référence. La référence sert donc de règle : une
// colonne par base, plus, devant chaque base, autant de colonnes que la plus longue insertion.
// ponytail: deux lectures qui insèrent des bases au même endroit sont calées à gauche, pas réalignées
// entre elles ; pour des familles de séquences éloignées, msaMoteur aligne sans référence.
// Une ligne est { s, c0, n } : s porte un caractère par colonne (espace hors de la zone lue), et la
// zone lue part de c0 sur n colonnes, en repassant par la première si elle traverse l'origine.
const MSA_MIX=Object.fromEntries(Object.entries(IUPAC).filter(([k])=>k!=='U').map(([k,v])=>[v.replace(/[[\]]/g,''),k]));
function msaBuild(ref,circular,list){
  const L=ref.length,ins=new Int32Array(L+1);
  // parcourt une séquence alignée : f(indice, position de référence, rang dans l'insertion ou −1)
  const walk=(r,f)=>{let p=r.refStart,n=0,run=0;
    for(let k=0;k<r.ar.length&&n<L;k++){
      if(r.ar[k]==='-')f(k,circular?p%L:p,run++);else{f(k,p%L,-1);run=0;p++;n++}}};
  for(const r of list)walk(r,(k,p,j)=>{if(j>=ins[p])ins[p]=j+1});
  const refCol=new Int32Array(L);let C=0;
  for(let p=0;p<L;p++){C+=ins[p];refCol[p]=C++}
  C+=ins[L];
  const line=new Array(C).fill('-');for(let p=0;p<L;p++)line[refCol[p]]=ref[p];
  const refRow={s:line.join(''),c0:0,n:C};
  const rows=list.map(r=>{const a=new Array(C).fill(' '),colOf=new Int32Array(r.ar.length).fill(-1);let c0=-1,c1=0;
    walk(r,(k,p,j)=>{const c=j<0?refCol[p]:(p<L?refCol[p]-ins[p]:C-ins[L])+j;a[c]=r.aq[k];colOf[k]=c;if(c0<0)c0=c;c1=c});
    const n=(c1-c0+C)%C+1;for(let i=0;i<n;i++){const c=(c0+i)%C;if(a[c]===' ')a[c]='-'}
    return{s:a.join(''),c0,n,dcol:r.diffs.map(d=>colOf[d.k])}});
  return{L,C,refCol,ref:refRow,rows,...msaCons([refRow,...rows])};
}
// consensus à la majorité, référence comprise. Une lettre l'emporte sur une brèche à égalité ; deux
// bases à égalité donnent le code IUPAC, deux acides aminés donnent X : rien ne permet de choisir.
function msaCons(all,prot){
  const C=all[0].s.length,al=prot?'ACDEFGHIKLMNPQRSTVWY':'ACGT';let s='',same=0,cover=0;
  for(let c=0;c<C;c++){const n={};let seen=0,diff=false,un;
    for(const w of all){const x=w.s[c];if(x===' ')continue;seen++;un??=x;if(x!==un)diff=true;if(x==='-'||al.includes(x))n[x]=(n[x]||0)+1}
    if(seen>1){cover++;if(!diff)same++}
    const m=Math.max(0,...Object.values(n)),b=[...al].filter(x=>m&&n[x]===m).join('');
    s+=b?(prot?(b.length>1?'X':b):MSA_MIX[b]):m?'-':prot?'X':'N'}
  return{cons:{s,c0:0,n:C},same,cover};
}
// les bases d'une ligne dans l'ordre de lecture, sans les brèches, et la colonne de chacune
function msaBases(w){const C=w.s.length,cols=[];let g='';
  for(let i=0;i<w.n;i++){const c=(w.c0+i)%C,x=w.s[c];if(x!=='-'){g+=x;cols.push(c)}}return{g,cols}}
// identité de deux lignes sur les colonnes qu'elles partagent ; null si elles ne se recouvrent pas
function msaIdent(a,b){let n=0,m=0;
  for(let c=0;c<a.s.length;c++){const x=a.s[c],y=b.s[c];if(x===' '||y===' '||(x==='-'&&y==='-'))continue;n++;if(x===y)m++}
  return n?m/n:null}
// un cadre de lecture (±1 à ±3) : la lettre sur la base du milieu, et pour chaque colonne du codon
// sa teinte : a et b en alternance, m pour Met, s pour un stop
function msaFrame(w,f){
  const{g,cols}=msaBases(w),C=w.s.length,txt=new Array(C).fill(' '),cls=new Array(C).fill(' ');
  if(f<0)cols.reverse();
  const o=Math.abs(f)-1,p=translate((f<0?revcomp(g):g).slice(o));
  for(let i=0;i<p.length;i++)for(let k=0;k<3;k++){const c=cols[o+i*3+k];cls[c]=p[i]==='*'?'s':p[i]==='M'?'m':i%2?'b':'a';if(k===1)txt[c]=p[i]}
  return{s:txt.join(''),cls:cls.join('')};
}
// cherche un motif dans chaque ligne, par-dessus les brèches et, pour de l'ADN, sur les deux brins
function msaFind(rows,pat,prot){
  const q0=(pat||'').toUpperCase().replace(/\s/g,''),q=prot?q0:q0.replace(/U/g,'T'),out=[];
  if(prot){if(/^[A-Z*]+$/.test(q))rows.forEach((w,row)=>{const{g,cols}=msaBases(w);for(let i=g.indexOf(q);i>=0;i=g.indexOf(q,i+1))out.push({row,strand:1,cols:cols.slice(i,i+q.length)})});
    return out.sort((a,b)=>a.cols[0]-b.cols[0]||a.row-b.row)}
  if(!q||/[^ACGTRYSWKMBDHVN]/.test(q))return out;
  const rc=revcomp(q);
  rows.forEach((w,row)=>{const{g,cols}=msaBases(w);
    for(const[x,strand]of rc===q?[[q,1]]:[[q,1],[rc,-1]])for(const i of findAll(g,x,false))out.push({row,strand,cols:cols.slice(i,i+q.length)})});
  return out.sort((a,b)=>a.cols[0]-b.cols[0]||a.row-b.row);
}
