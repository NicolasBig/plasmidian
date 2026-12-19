/* ---------- Carte ---------- */
const cntKey=e=>e.sites.length>3?'4':String(e.sites.length);
const isIIS=e=>e.c>e.site.length||e.c2>e.site.length||e.c<0||e.c2<0;
const effLen=e=>[...e.site].filter(c=>c!=='N').length;
const SETKEY='atelier-plasmide.jeux';
// Catalogues fournis avec l'application : toujours présents, même sans stockage local.
const BUILTIN_SETS=[
  {name:'NEB',builtin:true,enzymes:'AatII AflII AgeI ApaI ApaLI AscI AvrII BamHI BglII BsrGI BstBI ClaI DraI EcoRI EcoRV FseI HindIII HpaI KpnI MfeI MluI NcoI NdeI NheI NotI NruI NsiI PacI PmeI PstI PvuI PvuII SacI SacII SalI SbfI ScaI SmaI SpeI SphI StuI SwaI XbaI XhoI XmaI BglI SfiI BsaI BsmBI BbsI SapI BsmAI BspQI PaqCI BfuAI BtgZI FokI BsmFI HgaI SfaNI PleI MlyI AluI DpnII HaeIII HhaI HincII HpaII MboI MseI MspI NlaIII RsaI Sau3AI TaqI'.split(' ')},
  {name:'Thermo Scientific',builtin:true,enzymes:'AatII AgeI ApaI ApaLI AscI AvrII BamHI BglII BsrGI BstBI ClaI DraI EcoRI EcoRV HindIII HpaI KpnI MfeI MluI NcoI NdeI NheI NotI NruI NsiI PacI PmeI PstI PvuI PvuII SacI SacII SalI SbfI ScaI SmaI SpeI SphI StuI SwaI XbaI XhoI XmaI BglI SfiI BsaI BsmBI BbsI SapI AluI DpnII HaeIII HhaI HincII HpaII MboI MseI MspI NlaIII RsaI Sau3AI TaqI'.split(' ')}
];
const isBuiltinSet=name=>BUILTIN_SETS.some(s=>s.name===name);
const enzSets=()=>{const user=loadList(SETKEY);return[...BUILTIN_SETS,...user.filter(s=>!isBuiltinSet(s.name))]};
function inSource(e){const s=S.enzSrc;if(s==='six')return effLen(e)>=6;if(s==='four')return effLen(e)<6;if(s==='iis')return isIIS(e);if(s==='user')return!!e.user;
  if(s.startsWith('set:')){const set=enzSets().find(x=>x.name===s.slice(4));return!!set&&set.enzymes.includes(e.name)}return true}
const enzPass=e=>inSource(e)&&S.enzCounts.has(cntKey(e));
const enzOn=e=>e.sites.length>0&&(S.digest.has(e.name)||(S.enzPin[e.name]??enzPass(e)));
const enzSummary=()=>`${S.enzSrc.startsWith('set:')?'Jeu « '+S.enzSrc.slice(4)+' »':ENZSRC[S.enzSrc]||ENZSRC.all} · ${COUNTS.filter(([k])=>S.enzCounts.has(k)).map(([,l])=>l).join(', ')||'aucun filtre'}`;
function enzFilterOpts(full){
  return`<span class="muted">Sites :</span>${COUNTS.map(([k,l])=>`<label><input type="checkbox" data-ecnt="${k}"${S.enzCounts.has(k)?' checked':''}> <span class="esw" style="background:${k==='1'?'var(--enz)':k==='2'?'var(--enz2)':k==='0'?'transparent':'var(--enz3)'}"></span> ${l}</label>`).join('')}${hint('Enzymes listées et affichées sur la carte selon leur nombre de sites dans ce document. Par défaut : 1 site. Cochez plusieurs cases pour les combiner. Couleurs sur la carte, dans la séquence et dans le tableau : 1 site en bordeaux et gras, 2 sites en orange, 3 sites ou plus en gris.')}`
   +(full?`<label>Jeu <select id="enzSrc">${Object.entries(ENZSRC).map(([k,l])=>opt(k,l,k===S.enzSrc)).join('')}${enzSets().map(s=>opt('set:'+s.name,'Jeu : '+s.name+(s.builtin?' (fourni)':''),'set:'+s.name===S.enzSrc)).join('')}</select>${hint('Source des enzymes : toute la liste intégrée, une famille (6 pb et plus, 4–5 pb, type IIS), vos enzymes importées, un jeu que vous avez créé, ou les catalogues fournis NEB et Thermo Scientific. Ces deux catalogues sont toujours présents ; vous pouvez aussi importer le catalogue de votre fournisseur, en bas de cet onglet.')}</label>`:'');
}
const enzColor=e=>e.sites.length===1?'var(--enz)':e.sites.length===2?'var(--enz2)':'var(--enz3)',enzWeight=e=>e.sites.length===1?700:500;
const hlEnz=(d=DOC())=>{const n=d.hoverEnz||d.hlEnz;return n?d.sites.find(x=>x.name===n&&x.sites.length):null};
const visibleEnzymes=()=>S.sites.filter(enzOn);
const posTxt=s=>fmt(s.cut==null?s.start+1:(s.cut||S.seq.length));
function spread(arr,h,lo,hi){
  arr.sort((a,b)=>a.y-b.y);
  for(let i=0;i<arr.length;i++)arr[i].y=Math.max(arr[i].y,i?arr[i-1].y+h:lo);
  for(let i=arr.length-1;i>=0;i--)arr[i].y=Math.min(arr[i].y,i<arr.length-1?arr[i+1].y-h:hi);
  for(let i=0;i<arr.length;i++)arr[i].y=Math.max(arr[i].y,i?arr[i-1].y+h:lo);
}
const niceStep=L=>[50,100,200,250,500,1000,2000,2500,5000,10000,20000,25000,50000,100000].find(s=>L/s<=10)||Math.ceil(L/10);
const maxTrack=a=>a.reduce((m,x)=>Math.max(m,x.track+1),0);
const FRAMES=['+1','+2','+3','−1','−2','−3'],okey=o=>o.start+':'+o.len+':'+o.dir;
const frameOf=o=>{const L=S.seq.length;return o.dir>0?'+'+(o.start%3+1):'−'+(((L-o.start-o.len)%3+3)%3+1)};
const visOrfs=()=>S.showOrfs?S.orfs.map((o,i)=>({o,i})).filter(({o})=>S.orfFrames.has(frameOf(o))&&!S.orfHide.has(okey(o))):[];
const orfFrameBoxes=()=>`${FRAMES.map(f=>`<label><input type="checkbox" data-ofr="${f}"${S.orfFrames.has(f)?' checked':''}> ${f}</label>`).join('')}${hint('Cadres de lecture affichés : +1, +2, +3 sur le brin +, −1, −2, −3 sur le brin −. Par défaut : les six.')}`;
const GUIDEY=f=>f.type==='guide_RNA'||f.type==='probe';
// portion PAM d'un élément guide, sur le brin +
const pamOf=(f,L)=>f.pam?{start:(((f.pamEnd?f.start+f.len-f.pam:f.start)%L)+L)%L,len:f.pam}:null;
const visFeat=()=>VIEW.showFeat?S.features.map((f,i)=>({f,i})).filter(x=>!x.f.hidden&&(VIEW.showGuides||!GUIDEY(x.f))):[];
function renderMap(){(S.circular&&S.mapView!=='lin')?mapCircular():mapLinear()}
function applyZoom(){const z=S.zoom,W=S.mapW,H=S.mapH,w=W/z.k,h=H/z.k;z.x=Math.max(0,Math.min(W-w,z.x));z.y=Math.max(0,Math.min(H-h,z.y));
  const m=$('#map');m.setAttribute('viewBox',`${z.x.toFixed(1)} ${z.y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`);m.classList.toggle('zoomed',z.k>1);renderOverview()}
function svgPt(e){const m=$('#map'),c=m.getScreenCTM?.();if(!c)return null;const p=m.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return p.matrixTransform(c.inverse())}
// position (pb) sous le pointeur, si le pointeur est sur le squelette ou les éléments
function mapPos(pt){const g=S.mapGeom,L=S.seq.length;if(!g||!pt)return null;
  if(g.type==='c'){const dx=pt.x-g.cx,dy=pt.y-g.cy,r=Math.hypot(dx,dy);if(r<g.R-40||r>g.outer+8)return null;let a=Math.atan2(dy,dx)+Math.PI/2;if(a<0)a+=2*Math.PI;return Math.floor(a/(2*Math.PI)*L)%L}
  if(pt.y<g.y-22||pt.y>g.yBot||pt.x<g.x0-4||pt.x>g.x1+4)return null;return Math.max(0,Math.min(L-1,Math.floor((pt.x-g.x0)/(g.x1-g.x0)*L)))}
function centerMap(p){const g=S.mapGeom;if(!g)return;const L=S.seq.length;let x,y;
  if(g.type==='c'){const a=p/L*2*Math.PI-Math.PI/2;x=g.cx+g.R*Math.cos(a);y=g.cy+g.R*Math.sin(a)}else{x=g.x0+p/L*(g.x1-g.x0);y=g.y}
  const z=S.zoom;z.k=Math.max(z.k,3);z.x=x-S.mapW/z.k/2;z.y=y-S.mapH/z.k/2;zoomRedraw()}
function panMapTo(p){const g=S.mapGeom;if(!g)return;const z=S.zoom,L=S.seq.length;if(g.type==='l'){z.x=g.x0+p/L*(g.x1-g.x0)-S.mapW/z.k/2}else{const a=p/L*2*Math.PI-Math.PI/2;z.x=g.cx+g.R*Math.cos(a)-S.mapW/z.k/2;z.y=g.cy+g.R*Math.sin(a)-S.mapH/z.k/2}zoomRedraw()}
function navTo(p){if(showsSeq())scrollSeqTo(p);if(showsMap())centerMap(p);if(!showsSeq()&&!showsMap())goSeq(p)}
function zoomAt(f,p){const z=S.zoom,nk=Math.max(1,Math.min(120,z.k*f));p=p||{x:z.x+S.mapW/z.k/2,y:z.y+S.mapH/z.k/2};
  const fx=(p.x-z.x)*z.k/S.mapW,fy=(p.y-z.y)*z.k/S.mapH;z.k=nk;z.x=p.x-fx*S.mapW/nk;z.y=p.y-fy*S.mapH/nk;zoomRedraw()}
// après un zoom ou un déplacement : fenêtre mise à jour tout de suite, carte redessinée à l'image suivante (bases visibles de près)
let zr=0;function zoomRedraw(){applyZoom();if(!zr)zr=requestAnimationFrame(()=>{zr=0;if(showsMap())renderMap()})}
function pxPerUnit(W){const m=$('#map'),c=m.getScreenCTM?.();if(c&&c.a)return c.a;return(m.clientWidth||0)/(W/S.zoom.k)}

function mapCircular(){
  const L=S.seq.length,W=940,H=760,cx=W/2,cy=H/2,TW=16,TG=3,fs=visFeat();
  const pr=VIEW.showPrimers?S.primers.filter(p=>p.show):[];assignTracks(pr,L);
  const nT=maxTrack(fs.map(x=>x.f)),nP=maxTrack(pr),orfs=visOrfs();assignTracks(orfs.map(x=>x.o),L);
  const R=Math.max(150,215-nT*8),outer=R+6+nT*(TW+TG),Rl=outer+22;
  const ang=p=>p/L*2*Math.PI-Math.PI/2,pt=(r,p)=>[cx+r*Math.cos(ang(p)),cy+r*Math.sin(ang(p))];
  const P=(r,p)=>pt(r,p).map(v=>v.toFixed(1)).join(' ');
  function band(r1,r2,start,len,dir){
    len=Math.min(len,L*.9995);const a=start,b=start+len,rm=(r1+r2)/2;
    const ah=dir?Math.min(len*.5,9/rm*L/(2*Math.PI)):0,t0=dir===-1?a+ah:a,t1=dir===1?b-ah:b,lg=(t1-t0)>L/2?1:0;
    return`M${P(r2,t0)}A${r2} ${r2} 0 ${lg} 1 ${P(r2,t1)}`+(dir===1?`L${P(rm,b)}`:'')+`L${P(r1,t1)}A${r1} ${r1} 0 ${lg} 0 ${P(r1,t0)}`+(dir===-1?`L${P(rm,a)}`:'')+'Z';
  }
  let h=`<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="var(--fg)" stroke-width="1.6"/><circle cx="${cx}" cy="${cy}" r="${R-3.5}" fill="none" stroke="var(--fg)" stroke-width=".8"/>`;
  const st=niceStep(L);
  for(let p=st;p<L-st*.3;p+=st){const[x1,y1]=pt(R-5,p),[x2,y2]=pt(R-10,p),[tx,ty]=pt(R-21,p);
    h+=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--line-strong)"/><text x="${tx}" y="${ty}" text-anchor="middle" dominant-baseline="middle" fill="var(--muted)" style="font:10px var(--mono)">${fmt(p)}</text>`}
  if(VIEW.showMarks)for(const m of S.marks)h+=`<path d="${band(R-2.5,R+2.5,m.start,m.len,0)}" fill="${col(m.color)}" pointer-events="none"/>`;
  const inside=new Set();
  for(const{f,i}of fs){const r1=R+6+f.track*(TW+TG),rm=r1+TW/2,nm=trunc(f.name,30),ah=f.dir?9/rm*L/(2*Math.PI):0,a0=f.start+(f.dir<0?ah:L*.002),a1=f.start+Math.min(f.len,L*.9995)-(f.dir>0?ah:L*.002);
    h+=`<path class="feat" data-f="${i}" d="${band(r1,r1+TW,f.start,f.len,f.dir)}" fill="${col(f.color)}"><title>${esc(f.name)} · ${esc(f.type)} · ${range1(f.start,f.len)} (${fmt(f.len)} pb)</title></path>`;
    if(f.pam){const pm=pamOf(f,L);h+=`<path d="${band(r1,r1+TW,pm.start,pm.len,0)}" fill="${GR_PAM}" pointer-events="none"/>`}
    // nom écrit le long de l'arc quand il tient ; retourné dans la moitié basse pour rester lisible
    if((a1-a0)/L*2*Math.PI*rm>nm.length*6.2+8){inside.add(i);const lower=Math.sin(ang(f.start+f.len/2))>.2,lg=(a1-a0)>L/2?1:0;
      h+=`<path id="lp${i}" d="${lower?`M${P(rm,a1)}A${rm} ${rm} 0 ${lg} 0 ${P(rm,a0)}`:`M${P(rm,a0)}A${rm} ${rm} 0 ${lg} 1 ${P(rm,a1)}`}" fill="none" stroke="none"/><text class="lab" data-f="${i}" fill="${ink(f.color)}" dominant-baseline="central" style="font-size:10.5px;font-weight:650"><textPath href="#lp${i}" startOffset="50%" text-anchor="middle">${esc(nm)}</textPath></text>`}}
  pr.forEach(p=>{const r1=R-38-p.track*10;if(r1>40)h+=`<path class="feat" data-p="${S.primers.indexOf(p)}" d="${band(r1,r1+7,p.start,p.len,p.dir)}" fill="${p.color?col(p.color):'var(--primer)'}" stroke="none"/>`});
  orfs.forEach(({o,i})=>{const r1=R-38-(nP?nP*10+5:0)-o.track*10;if(r1>40)h+=`<path class="feat" data-o="${i}" d="${band(r1,r1+7,o.start,o.len,o.dir)}" fill="var(--orf)" stroke="none"><title>ORF ${i+1} (${frameOf(o)}) · ${fmt(o.len/3-1)} aa · ${range1(o.start,o.len)}</title></path>`});
  const enz=VIEW.showEnz?visibleEnzymes():[];
  for(const e of enz)for(const s of e.sites){const[x1,y1]=pt(R-6,s.cut??s.start),[x2,y2]=pt(R+5,s.cut??s.start);h+=`<line data-e="${e.name}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${enzColor(e)}" stroke-width="${e.sites.length===1?1.8:1.2}"/>`}
  if(S.sel)h+=`<path d="${band(R-28,outer+4,S.sel.start,S.sel.len,0)}" fill="var(--sel)" stroke="var(--sel-line)" pointer-events="none"/>`;
  if(S.hits.length)for(const[i,q]of S.hits.entries())h+=`<path class="qhit" data-hit="${i}" d="${band(R-7,R+7,q.start,q.len,0)}" fill="var(--accent)" fill-opacity="${i===S.hit?.30:.18}" stroke="var(--accent)" stroke-width="${i===S.hit?2:1}" pointer-events="none"/>`;
  const hz=hlEnz();if(hz)for(const s of hz.sites){const[x,y]=pt(R,s.cut??s.start);h+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8" fill="var(--sel)" stroke="${enzColor(hz)}" stroke-width="2" pointer-events="none"/>`}
  const items=[...fs.filter(({i})=>!inside.has(i)).map(({f,i})=>({f,kind:'f',p:(f.start+f.len/2)%L,attr:`data-f="${i}"`,t:()=>trunc(f.name,28)})),
    ...enz.flatMap(e=>e.sites.map((s,j)=>({kind:'e',name:e.name,c:enzColor(e),w:enzWeight(e),p:s.cut??s.start,attr:`data-e="${e.name}" data-s="${j}"`,t:side=>side>0?`${e.name}${s.blk?' ⊘':''} (${posTxt(s)})`:`(${posTxt(s)}) ${s.blk?'⊘ ':''}${e.name}`})))]
    .map(l=>({...l,side:Math.cos(ang(l.p))>=0?1:-1,y:cy+Rl*Math.sin(ang(l.p))}));
  const yTop=Math.max(14,cy-Rl+14),yBot=Math.min(H-10,cy+Rl-14);   // bande où une étiquette reste à l'extérieur du cercle
  for(const side of[1,-1]){
    let arr=items.filter(l=>l.side===side);const cap=Math.floor((yBot-yTop)/14);
    if(arr.length>cap){const fe=arr.filter(l=>l.kind==='f');arr=[...fe.slice(0,cap),...arr.filter(l=>l.kind==='e').slice(0,Math.max(0,cap-fe.length))]}
    spread(arr,14,yTop,yBot);
    for(const l of arr){const dx=Math.max(40,Math.sqrt(Math.max(0,Rl*Rl-(l.y-cy)**2))),x=cx+side*(dx+6),r0=l.kind==='f'?R+6+l.f.track*(TW+TG)+TW+1:R+6,[ax,ay]=pt(r0,l.p);
      h+=`<line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${(x-side*3).toFixed(1)}" y2="${l.y.toFixed(1)}" stroke="var(--line-strong)" stroke-width=".7"/><text class="lab" ${l.attr} x="${x.toFixed(1)}" y="${l.y.toFixed(1)}" text-anchor="${side>0?'start':'end'}" dominant-baseline="middle" fill="${l.kind==='f'?'var(--fg)':l.c}" font-weight="${l.kind==='f'?650:l.w}"${l.kind==='e'&&hz&&l.name===hz.name?' text-decoration="underline"':''}${l.kind==='e'?' font-style="italic"':''}>${esc(l.t(side))}</text>`}
  }
  h+=`<text x="${cx}" y="${cy-8}" text-anchor="middle" fill="var(--fg)" style="font-size:${S.name.length>18?15:20}px;font-weight:650">${esc(trunc(S.name,30))}</text><text x="${cx}" y="${cy+16}" text-anchor="middle" fill="var(--muted)" style="font:13px var(--mono)">${fmt(L)} pb</text>`;
  {const ubp=2*Math.PI*R/L,pxu=pxPerUnit(W);
    if(ubp*pxu>=7){const z=S.zoom,x0=z.x-10,y0=z.y-10,x1=z.x+W/z.k+10,y1=z.y+H/z.k+10,fs2=Math.min(ubp*.8,13/Math.max(.2,pxu)).toFixed(2);let n=0;
      for(let q=0;q<L&&n<500;q++){const[x,y]=pt(R-9,q+.5);if(x<x0||x>x1||y<y0||y>y1)continue;n++;const deg=((q+.5)/L*360).toFixed(2),[xc,yc]=pt(R-9-ubp*1.15,q+.5);
        h+=`<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" transform="rotate(${deg} ${x.toFixed(2)} ${y.toFixed(2)})" text-anchor="middle" dominant-baseline="central" fill="var(--fg)" style="font:500 ${fs2}px var(--mono)">${S.seq[q]}</text><text x="${xc.toFixed(2)}" y="${yc.toFixed(2)}" transform="rotate(${deg} ${xc.toFixed(2)} ${yc.toFixed(2)})" text-anchor="middle" dominant-baseline="central" fill="var(--muted)" style="font:${fs2}px var(--mono)">${COMP[S.seq[q]]||'N'}</text>`}}}
  S.mapGeom={type:'c',cx,cy,R,outer};S.mapW=W;S.mapH=H;$('#map').innerHTML=h;applyZoom();
}
function mapLinear(){
  const L=S.seq.length,W=1000,x0=40,x1=960,X=p=>x0+p/L*(x1-x0),fs=visFeat();
  const pr=VIEW.showPrimers?S.primers.filter(p=>p.show):[];assignTracks(pr,L);
  const orfs=visOrfs();assignTracks(orfs.map(x=>x.o),L);const nP=maxTrack(pr),nO=maxTrack(orfs.map(x=>x.o)),nT=maxTrack(fs.map(x=>x.f));
  const labs=(VIEW.showEnz?visibleEnzymes():[]).flatMap(e=>e.sites.map((s,j)=>({name:e.name,c:enzColor(e),w:enzWeight(e),p:s.cut??s.start,text:`(${posTxt(s)}) ${s.blk?'⊘ ':''}${e.name}`,attr:`data-e="${e.name}" data-s="${j}"`}))).sort((a,b)=>a.p-b.p),rows=[];
  // Police resserrée quand les sites sont nombreux, largeur mesurée dans la vraie police, et
  // chaque étiquette poussée dans la première rangée libre — un plasmide dense reste lisible.
  const FSE=labs.length>70?9:labs.length>40?9.5:10.5,RH=FSE+3.5,TOP=36;
  for(const l of labs){l.x=X(l.p);l.tw=textW(l.text,FSE,true,l.w)+7;
    l.tx=Math.min(W-5-l.tw/2,Math.max(5+l.tw/2,l.x))}   // l'étiquette ne sort pas du cadre
  labs.sort((a,b)=>a.tx-b.tx);
  let caches=0;
  for(const l of labs){let r=0;while(r<rows.length&&rows[r]>l.tx-l.tw/2)r++;
    if(r>=18){l.skip=1;caches++;continue}rows[r]=l.tx+l.tw/2;l.r=r}
  const hzl=hlEnz(),yL=TOP+rows.length*RH+12,yP=yL+28,yO=yP+nP*11+(nP?4:0),yF=yO+nO*11+(nO?6:0)+6;
  // Étiquettes d'éléments : celles qui ne tiennent pas dans leur boîte sont empilées sous leur piste,
  // sans se chevaucher, reliées à leur boîte par un trait. La piste s'agrandit d'autant.
  const FSF=10.5,FRH=FSF+2.5,fbox=[];
  for(const{f,i}of fs){const sg=segs(f.start,f.len,L),[fa,fb]=sg[sg.length-1],nm=trunc(f.name,28);
    const tw=textW(nm,FSF,false,600);
    fbox.push({f,i,sg,nm,tw,cx:(X(fa)+X(fb))/2,inside:tw+14<X(fb)-X(fa)})}
  const nTr=Math.max(1,nT),tOff=[];let acc=0;
  for(let t=0;t<nTr;t++){
    const out=fbox.filter(x=>!x.inside&&x.f.track===t).sort((a,b)=>a.cx-b.cx),rw=[];
    for(const o of out){o.tx=Math.min(W-5-o.tw/2,Math.max(5+o.tw/2,o.cx));
      let r=0;while(r<rw.length&&rw[r]>o.tx-o.tw/2-4)r++;rw[r]=o.tx+o.tw/2;o.r=r}
    tOff[t]=acc;acc+=21+rw.length*FRH+(rw.length?4:0)}
  const yB=yF+acc+6;
  let h=`<line x1="${x0}" y1="${yL}" x2="${x1}" y2="${yL}" stroke="var(--fg)" stroke-width="1.6"/><line x1="${x0}" y1="${yL+3}" x2="${x1}" y2="${yL+3}" stroke="var(--fg)" stroke-width=".8"/>`;
  const st=niceStep(L);
  for(let p=st;p<L;p+=st)h+=`<line x1="${X(p)}" y1="${yL+3}" x2="${X(p)}" y2="${yL+9}" stroke="var(--line-strong)"/><text x="${X(p)}" y="${yL+20}" text-anchor="middle" fill="var(--muted)" style="font:10px var(--mono)">${fmt(p)}</text>`;
  if(VIEW.showMarks)for(const m of S.marks)for(const[a,b]of segs(m.start,m.len,L))h+=`<rect x="${X(a)}" y="${yL-2}" width="${Math.max(1.5,X(b)-X(a))}" height="7" fill="${col(m.color)}" pointer-events="none"/>`;
  for(const l of labs){if(l.skip)continue;const y=yL-12-l.r*RH;
    h+=`<line x1="${l.x.toFixed(1)}" y1="${yL-1}" x2="${l.tx.toFixed(1)}" y2="${(y+3).toFixed(1)}" stroke="var(--line-strong)" stroke-width=".6" opacity=".65"/><text class="lab" ${l.attr} x="${l.tx.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" fill="${l.c}" font-weight="${l.w}" font-style="italic" style="font-size:${FSE}px"${hzl&&l.name===hzl.name?' text-decoration="underline"':''}>${esc(l.text)}</text>`}
  if(caches)h+=`<text x="${W-6}" y="${TOP-10}" text-anchor="end" fill="var(--muted)" style="font-size:10px">${fmt(caches)} site${caches>1?'s':''} masqué${caches>1?'s':''} faute de place</text>`;
  if(hzl)for(const s of hzl.sites)h+=`<circle cx="${X(s.cut??s.start).toFixed(1)}" cy="${yL+1.5}" r="7" fill="var(--sel)" stroke="${enzColor(hzl)}" stroke-width="2" pointer-events="none"/>`;
  const box=(xa,xb,y,hh,dir)=>{const ah=dir?Math.min(9,(xb-xa)/2):0,m=y+hh/2;
    return dir>0?`${xa},${y} ${xb-ah},${y} ${xb},${m} ${xb-ah},${y+hh} ${xa},${y+hh}`:dir<0?`${xa+ah},${y} ${xb},${y} ${xb},${y+hh} ${xa+ah},${y+hh} ${xa},${m}`:`${xa},${y} ${xb},${y} ${xb},${y+hh} ${xa},${y+hh}`};
  pr.forEach(p=>{for(const[a,b]of segs(p.start,p.len,L))h+=`<polygon class="feat" data-p="${S.primers.indexOf(p)}" points="${box(X(a),X(b),yP+p.track*11,7,p.dir)}" fill="${p.color?col(p.color):'var(--primer)'}" stroke="none"/>`});
  orfs.forEach(({o,i})=>{for(const[a,b]of segs(o.start,o.len,L))h+=`<polygon class="feat" data-o="${i}" points="${box(X(a),X(b),yO+o.track*11,7,o.dir)}" fill="var(--orf)" stroke="none"><title>ORF ${i+1} (${frameOf(o)}) · ${fmt(o.len/3-1)} aa</title></polygon>`});
  for(const o of fbox){const{f,i,sg,nm}=o,y=yF+tOff[f.track];
    for(const[a,b]of sg)h+=`<polygon class="feat" data-f="${i}" points="${box(X(a),X(b),y,15,sg.length>1?0:f.dir)}" fill="${col(f.color)}"><title>${esc(f.name)} · ${range1(f.start,f.len)}</title></polygon>`;
    if(f.pam){const pm=pamOf(f,L);for(const[a,b]of segs(pm.start,pm.len,L))h+=`<polygon points="${box(X(a),X(b),y,15,0)}" fill="${GR_PAM}" pointer-events="none"/>`}
    if(o.inside){h+=`<text class="lab" data-f="${i}" x="${o.cx.toFixed(1)}" y="${y+11.5}" text-anchor="middle" fill="${ink(f.color)}" font-weight="600" style="font-size:${FSF}px">${esc(nm)}</text>`;continue}
    const ly=y+19+o.r*FRH+FSF;
    if(Math.abs(o.tx-o.cx)>1.5||o.r)h+=`<line x1="${o.cx.toFixed(1)}" y1="${y+15}" x2="${o.tx.toFixed(1)}" y2="${(ly-FSF+1).toFixed(1)}" stroke="var(--line-strong)" stroke-width=".6" opacity=".65"/>`;
    h+=`<text class="lab" data-f="${i}" x="${o.tx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" fill="var(--fg)" font-weight="600" style="font-size:${FSF}px">${esc(nm)}</text>`}
  if(S.sel)for(const[a,b]of segs(S.sel.start,S.sel.len,L))h+=`<rect x="${X(a)}" y="${yL-8}" width="${Math.max(1.5,X(b)-X(a))}" height="${yB-yL}" fill="var(--sel)" stroke="var(--sel-line)" pointer-events="none"/>`;
  if(S.hits.length)for(const[i,q]of S.hits.entries())for(const[a,b]of segs(q.start,q.len,L))h+=`<rect class="qhit" data-hit="${i}" x="${X(a)}" y="${yL-8}" width="${Math.max(1.5,X(b)-X(a))}" height="${yB-yL}" fill="var(--accent)" fill-opacity="${i===S.hit?.28:.16}" stroke="var(--accent)" stroke-width="${i===S.hit?2:1}" pointer-events="none"/>`;
  h+=`<text x="${x0}" y="14" fill="var(--fg)" style="font-size:12.5px;font-weight:650">${esc(trunc(S.name,46))}</text><text x="${x0}" y="31" fill="var(--muted)" style="font:10.5px var(--mono)">${fmt(L)} pb · ${S.circular?'circulaire':'linéaire'}</text>`;
  {const ubp=(x1-x0)/L,pxu=pxPerUnit(W);
    if(ubp*pxu>=7){const z=S.zoom,qa=Math.max(0,Math.floor((z.x-x0)/ubp)-2),qb=Math.min(L,Math.ceil((z.x+W/z.k-x0)/ubp)+2),fs2=Math.min(ubp*.85,13/Math.max(.2,pxu)).toFixed(2);
      for(let q=qa;q<qb&&q-qa<600;q++)h+=`<text x="${X(q+.5).toFixed(2)}" y="${(yL-1.5).toFixed(2)}" text-anchor="middle" fill="var(--fg)" style="font:500 ${fs2}px var(--mono)">${S.seq[q]}</text><text x="${X(q+.5).toFixed(2)}" y="${(yL+3+ubp*.95).toFixed(2)}" text-anchor="middle" fill="var(--muted)" style="font:${fs2}px var(--mono)">${COMP[S.seq[q]]||'N'}</text>`}}
  S.mapGeom={type:'l',x0,x1,y:yL,yBot:yB};S.mapW=W;S.mapH=yB+14;$('#map').innerHTML=h;applyZoom();
}

