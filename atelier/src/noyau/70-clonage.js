/* --- Clonage : fragments entre deux coupures {t,d} (t = coupure brin +, d = décalage du brin −) --- */
const overhang=(seq,t,d)=>d>0?region(seq,t,d):d<0?region(seq,t+d,-d):'';
function makeFragment(doc,lc,rc){
  const L=doc.seq.length,lt=lc.t,rt=rc.t,len=doc.circular?(clen(lt,rt,L)||L):rt-lt;
  if(len<=0)throw new Error('fragment vide');
  return{seq:region(doc.seq,lt,len),bot:region(doc.seq,lt+lc.d,len-lc.d+rc.d),ld:lc.d,from:lt,
    left:{d:lc.d,oh:overhang(doc.seq,lt,lc.d)},right:{d:rc.d,oh:overhang(doc.seq,rt,rc.d)},features:subFeatures(doc.features,L,lt%L,len)};
}
// retourne le fragment : son brin + devient le brin − lu à l'envers
function flipFragment(f){
  const n2=f.bot.length;
  return{seq:revcomp(f.bot),bot:revcomp(f.seq),ld:f.right.d,left:{d:f.right.d,oh:revcomp(f.right.oh)},right:{d:f.left.d,oh:revcomp(f.left.oh)},
    features:f.features.map(x=>({...x,start:Math.max(0,n2-x.start+f.ld-x.len),dir:-x.dir}))};
}
function ligate(frs){
  const junctions=frs.map((f,i)=>{const g=frs[(i+1)%frs.length];return{ok:Math.sign(f.right.d)===Math.sign(g.left.d)&&f.right.oh===g.left.oh,a:f.right,b:g.left}});
  let seq='';const features=[];for(const f of frs){features.push(...f.features.map(x=>({...x,start:x.start+seq.length})));seq+=f.seq}
  return{seq,features,junctions};
}
// Gibson : vecteur ouvert entre les coupures a (amont) et b (aval), insert amplifié avec des chevauchements de ov pb
/* Assemblage par chevauchement, à n fragments.
   Le construit est le squelette du vecteur (de b à a) suivi des fragments, dans l'ordre donné.
   À chaque jonction, l'homologie est portée par une seule des deux amorces, celle du fragment
   amplifié en aval ; le vecteur ne porte jamais de queue, qu'il soit digeré ou amplifié.
   La dernière jonction se referme sur le squelette : c'est l'amorce R du dernier fragment qui
   porte cette homologie-là. */
function gibsonMulti(vec,a,b,parts,opt={}){
  const L=vec.seq.length,blen=clen(b,a,L)||L,backbone=region(vec.seq,b,blen);
  const ov=opt.ov??20,ovMin=opt.ovMin??ov,ovMax=Math.max(ovMin,opt.ovMax??ov),tmOv=opt.tmOv??0,tmTarget=opt.tm??60;
  const pick=s=>{for(let k=18;k<=Math.min(40,s.length);k++)if(tm(s.slice(0,k))>=tmTarget)return k;return Math.min(40,s.length)};
  // chevauchement : le plus court entre ovMin et ovMax qui atteint la Tm demandée
  const pickOv=f=>{for(let k=ovMin;k<=ovMax;k++)if(!tmOv||tm(f(k))>=tmOv)return k;return ovMax};
  const ps=parts.map(q=>{const d=q.doc,dl=d.seq.length;
    let seq=region(d.seq,q.start,q.len),feat=subFeatures(d.features,dl,q.start,q.len);
    if(q.flip){seq=revcomp(seq);feat=feat.map(x=>({...x,start:q.len-x.start-x.len,dir:-x.dir}))}
    return{doc:d,name:d.name,len:q.len,flip:!!q.flip,seq,feat}});
  const seq=backbone+ps.map(x=>x.seq).join('');
  let off=blen;for(const x of ps){x.off=off;off+=x.seq.length}
  const features=[...subFeatures(vec.features,L,b,blen)];
  for(const x of ps){features.push(...x.feat.map(y=>({...y,start:y.start+x.off})),
    {name:(ps.length>1?'fragment ':'insert ')+'('+x.name+')',type:'misc_feature',start:x.off,len:x.len,dir:x.flip?-1:1,color:'#c7d0d8'});}
  // jonction n : le dernier fragment se referme sur le début du squelette
  const od=pickOv(k=>backbone.slice(0,k)),down=backbone.slice(0,od);
  const primers=[],junctions=[];
  ps.forEach((x,k)=>{
    const amont=k===0?backbone:ps[k-1].seq,ou=pickOv(q=>amont.slice(-q)),up=amont.slice(-ou);
    const last=k===ps.length-1,tail=last?down:'';
    const kf=pick(x.seq),kr=pick(revcomp(x.seq));
    x.ovUp=ou;x.kf=kf;x.kr=kr;x.fwd=up+x.seq.slice(0,kf);x.rev=revcomp(x.seq.slice(x.seq.length-kr)+tail);
    x.tmF=tm(x.seq.slice(0,kf));x.tmR=tm(revcomp(x.seq).slice(0,kr));x.tmUp=tm(up);
    x.nom=ps.length>1?'Fragment '+(k+1):'Gibson';
    junctions.push({k,amont:k===0?vec.name:ps[k-1].name,aval:x.name,ov:ou,tm:tm(up),seq:up});
    primers.push({name:x.nom+' F',seq:x.fwd,desc:(k===0?'chevauchement vecteur':'chevauchement fragment '+k)+' + '+(ps.length>1?'fragment '+(k+1):'insert'),
      start:x.off-ou,len:ou+kf,dir:1,tm:Math.round(x.tmF),show:true},
      {name:x.nom+' R',seq:x.rev,desc:(ps.length>1?'fragment '+(k+1):'insert')+(last?' + chevauchement vecteur':''),
      start:x.off+x.len-kr,len:kr+tail.length,dir:-1,tm:Math.round(x.tmR),show:true});
  });
  junctions.push({k:ps.length,amont:ps.length?ps[ps.length-1].name:vec.name,aval:vec.name,ov:od,tm:tm(down),seq:down});
  const f0=ps[0]||{};
  const out={seq,features,primers,parts:ps,junctions,blen,backbone,ovDown:od,tmDown:tm(down),
    fwd:f0.fwd,rev:f0.rev,kf:f0.kf,kr:f0.kr,ov:f0.ovUp,ovUp:f0.ovUp,tmF:f0.tmF,tmR:f0.tmR,tmUp:f0.tmUp};
  // Ouverture par PCR : le squelette est amplifié tel quel, dos à dos. Ses amorces n'ont pas de
  // queue, ce sont celles des fragments qui portent l'homologie ; le reste n'est pas amplifié.
  if(opt.pcr){const kvf=pick(backbone),kvr=pick(revcomp(backbone));
    const pf=backbone.slice(0,kvf),pr=revcomp(backbone.slice(-kvr));
    Object.assign(out,{pcrF:pf,pcrR:pr,kvf,kvr,tmVF:tm(pf),tmVR:tm(pr),cut:clen(b,a,L)===0?0:L-blen});
    primers.unshift({name:'Vecteur F',seq:pf,desc:'ouverture du vecteur par PCR',start:0,len:kvf,dir:1,tm:Math.round(tm(pf)),show:true},
                    {name:'Vecteur R',seq:pr,desc:'ouverture du vecteur par PCR',start:blen-kvr,len:kvr,dir:-1,tm:Math.round(tm(pr)),show:true});}
  return out;
}
// Un seul insert : la forme historique, qui passe par le même calcul.
function gibson(vec,a,b,ins,iStart,iLen,flip,ov=20,tmTarget=60,opt={}){
  return gibsonMulti(vec,a,b,[{doc:ins,start:iStart,len:iLen,flip}],{...opt,ov,tm:tmTarget});
}

/* Fidélité de l'assemblage par chevauchement. Deux chevauchements qui se ressemblent font
   s'assembler les pièces dans le désordre, et un chevauchement qui existe ailleurs dans le
   construit peut s'y apparier : avec six fragments, ces cas cessent d'être théoriques.
   Ce contrôle est au chevauchement ce que ggCheck est aux extrémités du Golden Gate. */
function gibCheck(junctions,seq){
  const out=[],n=junctions.length;
  // identité maximale du plus court glissé sur le plus long, les deux brins
  const idmax=(x,y)=>{let a=x,b=y;if(a.length>b.length){a=y;b=x}
    let best=0;
    for(const z of[b,revcomp(b)])for(let o=0;o+a.length<=z.length;o++){
      let m=0;for(let k=0;k<a.length;k++)if(a[k]===z[o+k])m++;
      if(m>best)best=m}
    return a.length?best/a.length:0};
  const compte=(hay,x)=>{let n=0,i=0;while((i=hay.indexOf(x,i))>=0){n++;i++}return n};
  junctions.forEach((j,i)=>{
    const x=j.seq,gc=(x.match(/[GC]/g)||[]).length/(x.length||1);
    if(x.length<10)out.push({i,bad:true,msg:`jonction ${i+1} : chevauchement de ${x.length} pb, trop court pour un assemblage fiable`});
    if(gc<.25)out.push({i,msg:`jonction ${i+1} : ${Math.round(gc*100)} % de GC, hybridation peu stable`});
    if(gc>.8)out.push({i,msg:`jonction ${i+1} : ${Math.round(gc*100)} % de GC, structures secondaires probables`});
    if(x===revcomp(x))out.push({i,bad:true,msg:`jonction ${i+1} : le chevauchement est palindromique, la pièce peut se replier sur elle-même`});
    // présent ailleurs dans le construit, qui est circulaire
    if(seq&&x.length){const dbl=seq+seq.slice(0,x.length-1),k=compte(dbl,x)+compte(dbl,revcomp(x));
      if(k>1)out.push({i,bad:true,msg:`jonction ${i+1} : ce chevauchement apparaît ${k} fois dans le construit, l'assemblage peut se faire au mauvais endroit`})}
    for(let k=i+1;k<n;k++){const id=idmax(x,junctions[k].seq);
      if(id>=.9)out.push({i,j:k,bad:true,msg:`jonctions ${i+1} et ${k+1} : chevauchements identiques à ${Math.round(id*100)} %, assemblage ambigu`});
      else if(id>=.7)out.push({i,j:k,msg:`jonctions ${i+1} et ${k+1} : chevauchements semblables à ${Math.round(id*100)} %, risque de mauvais appariement`})}
  });
  return out;
}

/* Cadre de lecture du construit, là où l'assemblage a soudé. Un CDS entièrement contenu dans une
   pièce n'a pas changé : s'il était déjà annoté de travers dans le plasmide d'origine, ce n'est pas
   le clonage qui l'a cassé, et le dire serait une fausse alerte. On ne regarde donc que les CDS
   qu'une jonction traverse, et les fusions où un CDS en prolonge un autre juste après une jonction
   — c'est là que se glisse le décalage d'une base, l'erreur de clonage la plus courante.
   `cuts` donne les positions des jonctions dans le construit. */
function frameCheck(seq,features,cuts){
  const out=[],cds=features.filter(f=>f.dir&&/CDS/i.test(f.type||'')),L=seq.length;
  const nom=f=>f.name.length>26?f.name.slice(0,25)+'…':f.name;
  const dedans=(p,f)=>{const d=clen(f.start,p,L);return d>0&&d<f.len};
  for(const f of cds){
    const traverse=cuts.filter(p=>dedans(p,f));
    if(!traverse.length)continue;                    // rien n'a été soudé dans ce CDS
    const n=traverse.length,j=`${n} jonction${n>1?'s':''}`;
    if(f.len%3){out.push({bad:true,msg:`« ${nom(f)} » traverse ${j} et fait ${f.len} pb, qui n'est pas un multiple de 3 : le cadre est rompu`});continue}
    const brin=region(seq,f.start,f.len),aa=translate(f.dir>0?brin:revcomp(brin)),stop=aa.slice(0,-1).indexOf('*');
    if(stop>=0){out.push({bad:true,msg:`« ${nom(f)} » traverse ${j} et porte un codon stop prématuré, au codon ${stop+1} sur ${aa.length}`});continue}
    out.push({ok:true,msg:`« ${nom(f)} » traverse ${j} et reste en phase, sans stop interne : ${aa.length} acides aminés`});
  }
  // fusions : un CDS reprend juste après la jonction où le précédent s'arrête
  for(const p of cuts){
    const u=cds.find(f=>f.dir>0&&f.start<p&&f.start+f.len>=p);
    const d=cds.find(f=>f.dir>0&&f!==u&&f.start>=p&&f.start-p<=3);
    // un élément coupé en deux par l'origine n'est pas une fusion : c'est le même
    if(!u||!d||u.name===d.name)continue;
    const dec=(((d.start-u.start)%3)+3)%3;
    out.push(dec?{bad:true,msg:`fusion « ${nom(u)} » → « ${nom(d)} » : décalage de ${dec} base${dec>1?'s':''}, la traduction change après la jonction`}
                :{ok:true,msg:`fusion « ${nom(u)} » → « ${nom(d)} » : en phase`});
  }
  const vus=new Set();
  return out.filter(x=>vus.has(x.msg)?false:(vus.add(x.msg),true));
}

/* Vérifier le construit au labo.

   Digestion diagnostique : quelles enzymes donnent un profil de bandes qui distingue le bon
   construit de ce qu'on obtient quand le clonage a raté — vecteur religué sur lui-même, ou
   insert dans l'autre sens. Une enzyme n'est retenue que si son profil est lisible sur un gel
   (peu de bandes, aucune trop petite) ET séparable de celui de chaque rival à l'œil.
   Une enzyme qui ne coupe pas un rival est écartée : un plasmide non coupé migre de façon
   trompeuse (superenroulé), on ne peut pas conclure dessus. */
function diagDigest(bon,rivaux,enzymes,opt={}){
  const minB=opt.minBand??250,maxN=opt.maxBands??6,resol=opt.resol??.12,dmin=opt.dmin??100;
  const prof=(d,e)=>{const c=findSites(d.seq,d.circular,e).map(x=>x.cut).filter(x=>x!=null);
    if(!c.length)return null;
    return digest(d.seq.length,d.circular,c).map(f=>f.size).sort((x,y)=>y-x)};
  // deux profils se distinguent-ils à l'œil ? un nombre de bandes différent suffit ; sinon il faut
  // qu'une bande au moins s'écarte assez, en valeur absolue comme en proportion
  const ecart=(a,b)=>{if(a.length!==b.length)return Infinity;
    let m=0;for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);
      if(d>=dmin&&d/Math.max(a[i],b[i])>=resol&&d>m)m=d}return m};
  const out=[];
  for(const e of enzymes){
    const B=prof(bon,e);
    if(!B||B.length>maxN||B.some(x=>x<minB))continue;
    const R=[];let pire=Infinity,bon2=true;
    for(const r of rivaux){const P=prof(r.doc,e);
      if(!P){bon2=false;break}
      const w=ecart(B,P);if(!w){bon2=false;break}
      pire=Math.min(pire,w);R.push({nom:r.nom,bandes:P})}
    if(!bon2)continue;
    out.push({name:e.name,site:e.site,bandes:B,rivaux:R,n:B.length,ecart:pire});
  }
  // d'abord ce qui se voit le mieux, puis le profil le plus simple
  out.sort((a,b)=>Math.min(b.ecart,4000)-Math.min(a.ecart,4000)||a.n-b.n||a.name.localeCompare(b.name));
  // deux isoschizomères donnent le même gel : une seule ligne, les autres noms en second
  const vus=new Map();
  for(const x of out){const cle=x.bandes.join(',')+'|'+x.rivaux.map(r=>r.bandes.join(',')).join(';');
    const v=vus.get(cle);if(v)(v.aussi=v.aussi||[]).push(x.name);else vus.set(cle,x)}
  return[...vus.values()].slice(0,opt.keep??8);
}

/* Amorces de criblage : un couple à cheval sur une jonction. Sur une colonie qui porte le bon
   construit, il donne une bande de taille connue ; sur un vecteur religué, l'une des deux
   amorces n'a pas de site, donc pas de produit du tout. C'est ce qui rend la PCR de colonie
   concluante. */
function screenPrimers(doc,cuts,opt={}){
  const L=doc.seq.length,win=Math.min(L,opt.win??900),out=[];
  for(const p of cuts){
    const start=((Math.round(p-win/2)%L)+L)%L;
    try{
      const r=designPairs(doc,{start,len:win},{...PD_DEF,ampMin:opt.ampMin??250,ampMax:opt.ampMax??800,
        span:{start:((Math.round(p-1)%L)+L)%L,len:2},top:1});
      if(r.pairs&&r.pairs.length)out.push({at:p,...r.pairs[0]});
    }catch{}
  }
  return out;
}

