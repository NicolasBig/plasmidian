/* --- Alignement multiple progressif : des séquences entre elles, sans référence --- */
// Trois temps, la méthode de ClustalW et de MUSCLE dans leur forme la plus simple : toutes les paires,
// un arbre guide, puis la fusion des groupes du plus proche au plus éloigné. Une brèche posée tôt reste.
// ponytail: pas de poids par séquence ni de raffinement itératif ; au-delà de quelques dizaines de
// séquences éloignées, MUSCLE ou Clustal Omega font mieux, et leurs fichiers se relisent ici.
//
// Tout tient dans une fonction qui ne se sert de rien d'extérieur : son texte est envoyé tel quel à un
// Web Worker, pour que l'interface ne fige pas pendant le calcul.
function msaMoteur(){
  // BLOSUM62, en demi-bits : fichier de NCBI distribué par Biopython
  // (Bio/Align/substitution_matrices/data/BLOSUM62), relu ligne à ligne.
  const AA='ARNDCQEGHILKMFPSTWYV',B62=`
 4 -1 -2 -2  0 -1 -1  0 -2 -1 -1 -1 -1 -2 -1  1  0 -3 -2  0
-1  5  0 -2 -3  1  0 -2  0 -3 -2  2 -1 -3 -2 -1 -1 -3 -2 -3
-2  0  6  1 -3  0  0  0  1 -3 -3  0 -2 -3 -2  1  0 -4 -2 -3
-2 -2  1  6 -3  0  2 -1 -1 -3 -4 -1 -3 -3 -1  0 -1 -4 -3 -3
 0 -3 -3 -3  9 -3 -4 -3 -3 -1 -1 -3 -1 -2 -3 -1 -1 -2 -2 -1
-1  1  0  0 -3  5  2 -2  0 -3 -2  1  0 -3 -1  0 -1 -2 -1 -2
-1  0  0  2 -4  2  5 -2  0 -3 -3  1 -2 -3 -1  0 -1 -3 -2 -2
 0 -2  0 -1 -3 -2 -2  6 -2 -4 -4 -2 -3 -3 -2  0 -2 -2 -3 -3
-2  0  1 -1 -3  0  0 -2  8 -3 -3 -1 -2 -1 -2 -1 -2 -2  2 -3
-1 -3 -3 -3 -1 -3 -3 -4 -3  4  2 -3  1  0 -3 -2 -1 -3 -1  3
-1 -2 -3 -4 -1 -2 -3 -4 -3  2  4 -2  2  0 -3 -2 -1 -2 -1  1
-1  2  0 -1 -3  1  1 -2 -1 -3 -2  5 -1 -3 -1  0 -1 -3 -2 -2
-1 -1 -2 -3 -1  0 -2 -3 -2  1  2 -1  5  0 -2 -1 -1 -1 -1  1
-2 -3 -3 -3 -2 -3 -3 -3 -1  0  0 -3  0  6 -4 -2 -2  1  3 -1
-1 -2 -2 -1 -3 -1 -1 -2 -2 -3 -3 -1 -2 -4  7 -1 -1 -4 -3 -2
 1 -1  1  0 -1  0  0  0 -1 -2 -2  0 -1 -2 -1  4  1 -3 -2 -2
 0 -1  0 -1 -1 -1 -1 -2 -2 -1 -1 -1 -1 -2 -1  1  5 -2 -2  0
-3 -3 -4 -4 -2 -2 -3 -2 -2 -3 -2 -3 -1  1 -4 -3 -2 11  2 -3
-2 -2 -2 -3 -2 -1 -2 -3  2 -1 -1 -2 -1  3 -3 -2 -2  2  7 -1
 0 -3 -3 -3 -1 -2 -2 -3 -3  3  1 -2  1 -1 -2 -2  0 -3 -1  4`.trim().split('\n').map(l=>l.trim().split(/\s+/).map(Number));
  // ADN : les valeurs de l'alignement sur référence. Protéines : 11 pour ouvrir puis 1 par résidu,
  // les valeurs par défaut de blastp avec BLOSUM62 (BLAST_GAP_OPEN_PROT et BLAST_GAP_EXTN_PROT, blast_options.h, NCBI).
  const DNA={al:'ACGT',S:[0,1,2,3].map(i=>[0,1,2,3].map(j=>i===j?2:-3)),go:9,ge:1};
  const PROT={al:AA,S:B62,go:12,ge:1};
  const CAP=1.2e8;            // cases d'une matrice : 120 Mo, soit deux séquences de 11 kb
  const rc=s=>{const C={A:'T',C:'G',G:'C',T:'A',R:'Y',Y:'R',K:'M',M:'K',B:'V',V:'B',D:'H',H:'D'};let o='';for(let i=s.length-1;i>=0;i--)o+=C[s[i]]||s[i];return o};
  const mots=(s,k)=>{const m=new Set();for(let i=0;i+k<=s.length;i++)m.add(s.substr(i,k));return m};
  // un groupe déjà aligné, vu comme une suite de colonnes : la part de chaque lettre, et celle des brèches
  function profil(rows,P){const K=P.al.length,n=rows[0].length,f=new Float32Array(n*K),occ=new Float32Array(n),u=1/rows.length;
    for(const r of rows)for(let c=0;c<n;c++){if(r[c]==='-')continue;occ[c]+=u;const a=P.al.indexOf(r[c]);if(a>=0)f[c*K+a]+=u}
    return{n,f,occ}}
  // Needleman-Wunsch entre deux groupes. Ouvrir une brèche face à une colonne coûte en proportion des
  // séquences qui y ont une lettre, et rien aux deux bouts : une séquence partielle n'est pas une délétion.
  function fusion(A,B,P){
    const a=profil(A,P),b=profil(B,P),K=P.al.length,m=a.n,n=b.n,W=n+1;
    if((m+1)*W>CAP)throw new Error('séquences trop longues pour un alignement multiple');
    const g=new Float32Array(n*K);for(let j=0;j<n;j++)for(let x=0;x<K;x++){let s=0;for(let y=0;y<K;y++)s+=P.S[x][y]*b.f[j*K+y];g[j*K+x]=s}
    const tb=new Uint8Array((m+1)*W),NEG=-1e9;
    let pm=new Float32Array(W).fill(NEG),px=new Float32Array(W).fill(NEG),py=new Float32Array(W),cm=new Float32Array(W),cx=new Float32Array(W),cy=new Float32Array(W);
    pm[0]=0;py[0]=NEG;for(let j=1;j<=n;j++)tb[j]=2<<4;
    const let1=new Int32Array(K);
    for(let i=1;i<=m;i++){
      let nl=0;for(let x=0;x<K;x++)if(a.f[(i-1)*K+x]>0)let1[nl++]=x;
      const oa=a.occ[i-1];cm[0]=NEG;cy[0]=NEG;cx[0]=0;tb[i*W]=1<<2;
      for(let j=1;j<=n;j++){
        let sc=0;for(let t=0;t<nl;t++){const x=let1[t];sc+=a.f[(i-1)*K+x]*g[(j-1)*K+x]}
        let v=pm[j-1],s=0;if(px[j-1]>v){v=px[j-1];s=1}if(py[j-1]>v){v=py[j-1];s=2}cm[j]=v+sc;
        const xo=j===n?0:P.go*oa,xe=j===n?0:P.ge*oa;              // colonne de A face à une brèche de B
        let vx=px[j]-xe,sx=1;if(pm[j]-xo>vx){vx=pm[j]-xo;sx=0}if(py[j]-xo>vx){vx=py[j]-xo;sx=2}cx[j]=vx;
        const ob=b.occ[j-1],yo=i===m?0:P.go*ob,ye=i===m?0:P.ge*ob;
        let vy=cy[j-1]-ye,sy=2;if(cm[j-1]-yo>vy){vy=cm[j-1]-yo;sy=0}if(cx[j-1]-yo>vy){vy=cx[j-1]-yo;sy=1}cy[j]=vy;
        tb[i*W+j]=s|(sx<<2)|(sy<<4);
      }
      let t=pm;pm=cm;cm=t;t=px;px=cx;cx=t;t=py;py=cy;cy=t;
    }
    let st=0,best=pm[n];if(px[n]>best){best=px[n];st=1}if(py[n]>best)st=2;
    const ia=[],ib=[];let i=m,j=n;
    while(i||j){const t=tb[i*W+j];
      if(i&&j&&st===0){ia.push(--i);ib.push(--j);st=t&3}
      else if(i&&(st===1||!j)){ia.push(--i);ib.push(-1);st=j?(t>>2)&3:1}
      else{ia.push(-1);ib.push(--j);st=i?(t>>4)&3:2}}
    const pose=(rows,ix)=>rows.map(r=>{let o='';for(let k=ix.length-1;k>=0;k--)o+=ix[k]<0?'-':r[ix[k]];return o});
    return[pose(A,ia),pose(B,ib)];
  }
  const ident=(x,y)=>{let n=0,m=0;for(let c=0;c<x.length;c++)if(x[c]!=='-'&&y[c]!=='-'){n++;if(x[c]===y[c])m++}return n?m/n:0};
  // UPGMA : on réunit toujours les deux groupes les plus proches, à la moyenne de leurs distances
  function arbre(D){
    let g=D.map((_,i)=>({i,h:0,t:1})),d=D.map(l=>[...l]);
    while(g.length>1){let bi=0,bj=1;for(let i=0;i<g.length;i++)for(let j=i+1;j<g.length;j++)if(d[i][j]<d[bi][bj]){bi=i;bj=j}
      const A=g[bi],B=g[bj],keep=g.map((_,k)=>k).filter(k=>k!==bi&&k!==bj),N={a:A,b:B,h:Math.max(A.h,B.h,d[bi][bj]/2),t:A.t+B.t};
      const l=keep.map(k=>(d[bi][k]*A.t+d[bj][k]*B.t)/N.t);
      d=keep.map((k,x)=>[...keep.map(q=>d[k][q]),l[x]]);d.push([...l,0]);g=[...keep.map(k=>g[k]),N]}
    return g[0]}
  // seqs : [{name,seq}] ; la première garde son sens, les autres suivent
  function aligne(seqs,prot){
    const P=prot?PROT:DNA,s=seqs.map(x=>x.seq),sens=s.map(()=>1),n=s.length;
    if(!prot){ // brin : celui qui partage le plus de mots de 8 bases avec les séquences déjà orientées
      const vu=mots(s[0],8);
      for(let i=1;i<n;i++){const c=x=>{let k=0;for(const w of mots(x,8))if(vu.has(w))k++;return k},r=rc(s[i]);
        if(c(r)>c(s[i])){s[i]=r;sens[i]=-1}for(const w of mots(s[i],8))vu.add(w)}}
    const D=s.map(()=>new Array(n).fill(0));
    let cases=0;for(let i=0;i<n;i++)for(let j=0;j<i;j++)cases+=s[i].length*s[j].length;
    // au-delà de 300 millions de cases, la part de mots communs remplace l'alignement de chaque paire
    const k=prot?3:6,M=cases>3e8?s.map(x=>mots(x,k)):null;
    for(let i=0;i<n;i++)for(let j=0;j<i;j++){let v;
      if(M){let c=0;for(const w of M[i])if(M[j].has(w))c++;v=1-c/Math.max(1,Math.min(M[i].size,M[j].size))}
      else{const[x,y]=fusion([s[i]],[s[j]],P);v=1-ident(x[0],y[0])}
      D[i][j]=D[j][i]=v}
    const T=arbre(D);
    const monte=t=>{if(t.i!=null)return{ix:[t.i],rows:[s[t.i]]};const a=monte(t.a),b=monte(t.b),[x,y]=fusion(a.rows,b.rows,P);return{ix:[...a.ix,...b.ix],rows:[...x,...y]}};
    const r=monte(T),rows=[];r.ix.forEach((i,q)=>rows[i]=r.rows[q]);
    return{rows,sens,arbre:T};
  }
  return{aligne,arbre,AA,B62};
}
/* --- Lire et écrire des alignements --- */
// FASTA (aligné ou non), Clustal et ses cousins, Stockholm. Rend les lignes telles quelles, et dit si
// elles sont déjà alignées : même longueur partout, et un format ou une brèche qui le prouve.
function msaLit(txt){
  const t=(txt||'').replace(/\r\n?/g,'\n'),m=new Map();let sur=false;
  const add=(n,s)=>m.set(n,(m.get(n)||'')+s);
  if(/^\s*#\s*STOCKHOLM/i.test(t)){sur=true;for(const l of t.split('\n')){if(/^\/\//.test(l))break;if(!l.trim()||l[0]==='#')continue;const q=l.match(/^(\S+)\s+(\S+)/);if(q)add(q[1],q[2])}}
  else if(/^\s*(CLUSTAL|MUSCLE|PROBCONS|KALIGN)/i.test(t)){sur=true;for(const l of t.trim().split('\n').slice(1)){const q=l.match(/^(\S+)\s+([A-Za-z.*-]+)(\s+\d+)?\s*$/);if(q)add(q[1],q[2])}}
  else if(/^\s*>/.test(t)){for(const b of t.trim().slice(1).split(/\n>/)){const i=b.indexOf('\n'),n0=(i<0?b:b.slice(0,i)).trim().slice(0,80)||'séquence';let n=n0,k=2;while(m.has(n))n=`${n0} (${k++})`;m.set(n,i<0?'':b.slice(i+1))}}
  else if(t.trim())m.set('séquence',t);
  const rows=[...m].map(([name,s])=>({name,s:s.toUpperCase().replace(/[.~]/g,'-').replace(/[^A-Z-]/g,'')})).filter(r=>/[A-Z]/.test(r.s));
  const egal=rows.length>1&&rows.every(r=>r.s.length===rows[0].s.length);
  if(sur&&rows.length&&!egal)throw new Error('alignement illisible : les lignes n’ont pas toutes la même longueur');
  return{rows,aligne:egal&&(sur||rows.some(r=>r.s.includes('-')))};
}
// protéine dès qu'une lettre n'existe pas dans le code de l'ADN, ambiguïtés comprises
const msaProt=rows=>rows.some(r=>/[^ACGTURYSWKMBDHVN-]/.test(r.s));
/* Des lignes déjà alignées deviennent la grille de msaBuild, la première servant de référence pour
   marquer les différences. Les brèches des deux bouts sont une zone non lue, pas une délétion. */
function msaGrille(rows,prot){
  const C=rows[0].s.length,W=rows.map(r=>{let a=0,b=C;const s=prot?r.s:r.s.replace(/U/g,'T');while(a<C&&s[a]==='-')a++;while(b>a&&s[b-1]==='-')b--;
    return{s:' '.repeat(a)+s.slice(a,b)+' '.repeat(C-b),c0:a,n:b-a}}),R=W[0].s;
  const refCol=[];for(let c=0;c<C;c++)if(R[c]!=='-'&&R[c]!==' ')refCol.push(c);
  const vide=prot?'X':'N';
  for(const w of W.slice(1)){w.diffs=[];w.dcol=[];let p=0,q=0,last=null;
    for(let c=0;c<C;c++){const x=R[c],y=w.s[c],rx=x!=='-'&&x!==' ';
      if(x===' '||y===' '||(x==='-'&&y==='-')){if(y!=='-'&&y!==' ')q++;if(rx)p++;if(x===' '||y===' ')last=null;continue}
      const ty=x==='-'?'ins':y==='-'?'del':x!==y&&y!==vide&&x!==vide?'sub':'';
      if(!ty)last=null;
      else if(last&&ty!=='sub'&&last.type===ty){last.ref+=rx?x:'';last.qry+=y==='-'?'':y}
      else{last={pos:p,type:ty,ref:rx?x:'',qry:y==='-'?'':y,k:c,q:y==='-'?null:q};w.diffs.push(last);w.dcol.push(c)}
      if(rx)p++;if(y!=='-')q++}}
  return{L:refCol.length,C,refCol,ref:W[0],rows:W.slice(1),prot,...msaCons(W,prot)};
}
// le contenu en information d'une colonne, en bits, et la part de chaque lettre : R = log2(K) − (H + e),
// e = (K − 1) / (2 n ln 2) pour n séquences (Schneider et Stephens, 1990, doi:10.1093/nar/18.20.6097)
function msaLogo(all,c,prot){
  const n={};let t=0;for(const w of all){const x=w.s[c];if(prot?/[A-WYZ]/.test(x)&&!/[BJOUZ]/.test(x):'ACGT'.includes(x)){n[x]=(n[x]||0)+1;t++}}
  if(!t)return{R:0,l:[]};
  const K=prot?20:4,l=Object.entries(n).map(([a,k])=>({a,f:k/t})).sort((x,y)=>x.f-y.f);
  const H=-l.reduce((s,x)=>s+x.f*Math.log2(x.f),0);
  return{R:Math.max(0,Math.log2(K)-H-(K-1)/(2*t*Math.LN2)),l};
}
const msaNewick=(t,noms)=>{const q=n=>/[\s(),:;'[\]]/.test(n)?`'${n.replace(/'/g,"''")}'`:n,f=(t,h)=>(t.i!=null?q(noms[t.i]):`(${f(t.a,t.h)},${f(t.b,t.h)})`)+(h==null?'':':'+(h-t.h).toFixed(4));return f(t)+';'};
