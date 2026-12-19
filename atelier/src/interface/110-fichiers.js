/* ---------- Copie, fichiers, menu contextuel ---------- */
function copyText(text,what){
  navigator.clipboard.writeText(text).then(()=>toast(what+' copié ('+fmt(text.length)+' caractères)')).catch(()=>{if(S){S.prot={raw:true,aa:text};renderProt()}toast('Copie refusée par le navigateur : sélectionnez le texte affiché.')});
}
async function saveFile(name,data,type='text/plain'){
  const binary=typeof data!=='string',ok=/\.(txt|json|md|csv|html|svg|dna|png|pdf)$/i.test(name),fn=ok?name:name+'.txt';
  if(DL){
    try{await DL.save({filename:fn,data:binary?new Blob([data],{type}):data});toast(ok?`Enregistré : ${fn}`:`Enregistré : ${fn} (retirez « .txt » pour l’ouvrir dans un autre logiciel)`);return}
    catch(e){if(e?.code==='declined'||!binary){if(e?.code!=='declined')toast('Enregistrement impossible ici : utilisez « Copier ».');return}}
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
}
// carte en SVG autonome : couleurs, polices et traits calculés par le navigateur recopiés en attributs SVG simples
// (ni CSS, ni variables, ni color-mix) pour qu'Inkscape, Illustrator, PowerPoint ou Word l'ouvrent ; toujours en thème clair, sur fond blanc
function mapSVG(){
  const root=document.documentElement,prev=root.getAttribute('data-theme');root.setAttribute('data-theme','light');
  try{return mapSVGNow()}finally{prev==null?root.removeAttribute('data-theme'):root.setAttribute('data-theme',prev)}
}
function mapSVGNow(){
  const src=$('#map'),W=S.mapW,H=S.mapH,out=src.cloneNode(true),cv=document.createElement('canvas').getContext?.('2d',{willReadFrequently:true}),memo={};
  // toute couleur CSS → rgb() + opacité, en la peignant sur un pixel
  const rgb=v=>{if(!cv)return[v,1];if(memo[v])return memo[v];cv.clearRect(0,0,1,1);cv.fillStyle='#000';cv.fillStyle=v;cv.fillRect(0,0,1,1);const[r,g,b,a]=cv.getImageData(0,0,1,1).data;return memo[v]=[`rgb(${r},${g},${b})`,a/255]};
  const num=v=>String(parseFloat(v)),A=[src,...src.querySelectorAll('*')],B=[out,...out.querySelectorAll('*')];
  A.forEach((a,i)=>{const b=B[i],st=getComputedStyle(a),tag=a.tagName.toLowerCase();
    for(const at of[...b.attributes])if(/^(class|style|tabindex|role|aria-|data-)/.test(at.name)&&!(i===0&&at.name==='role'))b.removeAttribute(at.name);
    if(i&&(st.display==='none'||st.visibility==='hidden'))return b.remove();
    if(tag==='title'||tag==='svg'||tag==='defs')return;
    for(const p of['fill','stroke']){const v=st.getPropertyValue(p);
      if(!v||v==='none'||v.startsWith('url('))b.setAttribute(p,v||'none');
      else{const[c,al]=rgb(v),o=al*(parseFloat(st.getPropertyValue(p+'-opacity'))||1);b.setAttribute(p,c);if(o<1)b.setAttribute(p+'-opacity',o.toFixed(3));else b.removeAttribute(p+'-opacity')}}
    if(st.getPropertyValue('stroke')!=='none')b.setAttribute('stroke-width',num(st.getPropertyValue('stroke-width')));
    const da=st.getPropertyValue('stroke-dasharray');if(da&&da!=='none')b.setAttribute('stroke-dasharray',da.replace(/px/g,''));
    if(+st.opacity<1)b.setAttribute('opacity',st.opacity);
    if(tag==='text'||tag==='tspan'){b.setAttribute('font-family',st.fontFamily.replace(/"/g,"'"));b.setAttribute('font-size',num(st.fontSize));
      if(+st.fontWeight>=600)b.setAttribute('font-weight','bold');if(st.fontStyle==='italic')b.setAttribute('font-style','italic');
      if(/underline/.test(st.textDecorationLine))b.setAttribute('text-decoration','underline')}});
  out.setAttribute('width',W);out.setAttribute('height',H);out.setAttribute('viewBox',`0 0 ${W} ${H}`);out.setAttribute('xmlns','http://www.w3.org/2000/svg');
  const bg=document.createElementNS('http://www.w3.org/2000/svg','rect');bg.setAttribute('width',W);bg.setAttribute('height',H);bg.setAttribute('fill',rgb(getComputedStyle(document.documentElement).getPropertyValue('--panel').trim())[0]);out.prepend(bg);
  return'<?xml version="1.0" encoding="UTF-8"?>\n'+new XMLSerializer().serializeToString(out);
}
// rasterisation de la carte (2×) puis PNG, ou PDF d’une page avec l’image JPEG incorporée
function mapImage(scale=2){
  return new Promise(async(resolve,reject)=>{
    const url=URL.createObjectURL(new Blob([mapSVG()],{type:'image/svg+xml;charset=utf-8'}));
    try{
      const img=new Image();
      await new Promise((res,rej)=>{img.onload=res;img.onerror=()=>rej(new Error('le navigateur n’a pas pu rendre la carte'));img.src=url});
      const canvas=document.createElement('canvas'),w=Math.max(1,Math.round(S.mapW*scale)),h=Math.max(1,Math.round(S.mapH*scale));
      canvas.width=w;canvas.height=h;const g=canvas.getContext('2d');
      if(!g)throw new Error('canvas indisponible');
      g.fillStyle='#fff';g.fillRect(0,0,w,h);g.drawImage(img,0,0,w,h);
      resolve({canvas,w,h});
    }catch(e){reject(e)}finally{URL.revokeObjectURL(url)}
  });
}
async function exportMapPNG(){
  try{const{canvas}=await mapImage(2);const blob=await new Promise((res,rej)=>canvas.toBlob(b=>b?res(b):rej(new Error('PNG impossible')),'image/png'));return saveFile(safe(S.name)+'-carte.png',blob,'image/png')}
  catch(e){return toast('Export PNG impossible : '+e.message)}
}
const pdfBytes=s=>{const a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i)&255;return a};
function pdfFromJPEG(jpg,w,h){
  const pw=Math.max(1,Math.round(w/2)),ph=Math.max(1,Math.round(h/2)),chunks=[],offs=[],put=b=>chunks.push(b),str=s=>put(pdfBytes(s));let len=0;
  const add=b=>{put(b);len+=b.length},adds=s=>add(pdfBytes(s));
  adds('%PDF-1.4\n');
  const obj=(n,dict,bin)=>{offs[n]=len;adds(`${n} 0 obj\n${dict}\n`);if(bin){add(bin);adds('\n')}adds('endobj\n')};
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
  obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`);
  const content=`q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
  obj(4,`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  obj(5,`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream`,jpg);
  const xref=len;adds(`xref\n0 6\n0000000000 65535 f \n${offs.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n ').join('\n')}\ntrailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out=new Uint8Array(len);let p=0;for(const c of chunks){out.set(c,p);p+=c.length}return out;
}
async function exportMapPDF(){
  try{const{canvas,w,h}=await mapImage(2),url=canvas.toDataURL('image/jpeg',.92),b64=url.slice(url.indexOf(',')+1),bin=atob(b64),jpg=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++)jpg[i]=bin.charCodeAt(i);
    return saveFile(safe(S.name)+'-carte.pdf',pdfFromJPEG(jpg,w,h),'application/pdf')}
  catch(e){return toast('Export PDF impossible : '+e.message)}
}
/* Une notification brève passe en quatre secondes ; le journal garde les deux cents dernières,
   avec l'heure, pour qu'on puisse relire ce qui a été dit — « enregistré », « format non reconnu »,
   « zone prise » — sans l'avoir attrapé au vol. */
const JOURNAL=[];
function toast(msg,ms){const t=$('#toast'),txt=PREF.lang==='en'?trStr(msg):msg;
  t.textContent=txt;t.hidden=false;clearTimeout(toast.h);toast.h=setTimeout(()=>t.hidden=true,ms||4000);
  JOURNAL.push({t:Date.now(),msg:txt});if(JOURNAL.length>200)JOURNAL.shift();
  const b=$('#journalbtn');if(b)b.textContent=`Messages (${JOURNAL.length})`;
  const j=$('#journal');if(j&&!j.hidden)renderJournal()}
function renderJournal(){
  const l=$('#jlist'),c=$('#jcount');if(!l)return;
  const h=x=>new Date(x).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  l.innerHTML=JOURNAL.length?[...JOURNAL].reverse().map(x=>`<li><time>${h(x.t)}</time>${esc(x.msg)}</li>`).join(''):'<li class="muted">Aucun message pour l’instant.</li>';
  if(c)c.textContent=JOURNAL.length?`${JOURNAL.length} message${JOURNAL.length>1?'s':''}`:'';
}
function showCtx(x,y){
  const m=$('#ctx'),has=!!S.sel,f=S.selKey.startsWith('f');
  const b=(a,lab,dis)=>`<button role="menuitem" data-act="${a}"${dis?' disabled':''}>${lab}</button>`;
  const pp=S.ctxP!=null?S.primers[S.ctxP]:null,ff=S.ctxF!=null?S.features[S.ctxF]:null;
  const head=pp?`<div class="ctxhead">Amorce « ${esc(trunc(pp.name,30))} »</div>${b('ctxpedit','Voir ou modifier l’amorce…')}<label class="ctxcol">Couleur de l’amorce <input type="color" id="ctxpcol" value="${hex6(pp.color||'#2f5fb3')}"></label>${b('ctxphide','Masquer cette amorce')}${b('ctxpdel','Supprimer cette amorce')}<hr>`
    :ff?`<div class="ctxhead">Élément « ${esc(trunc(ff.name,30))} »</div><label class="ctxcol">Couleur de l’élément <input type="color" id="ctxfcol" value="${hex6(ff.color)}"></label><hr>`:'';
  m.innerHTML=head+`<div class="ctxhead">Copier${has?` la sélection (${fmt(S.sel.len)} pb)`:''}</div>`
    +b('copy','Séquence 5′→3′',!has)
    +b('copy-rc','Brin complémentaire, 5′→3′',!has)
    +b('copy-c','Brin complémentaire, 3′→5′',!has)
    +b('copy-aa','Traduction en protéine (brin +)',!has)
    +b('copy-aa-','Traduction en protéine (brin −)',!has)
    +b('copy-fa','Séquence en FASTA, avec en-tête',!has)+'<hr>'
    +b('tr1','Afficher la traduction (brin +)',!has)+b('tr-1','Afficher la traduction (brin −)',!has)+(TAB!=='seq'?b('gotoseq','Voir dans la séquence',!has):'')+'<hr>'
    +b('fadd','Créer un élément depuis la sélection',!has)+(f?b('fedit','Modifier l’élément (nom, type, couleur)'):'')+b('mark','Colorer la sélection',!has)+b('unmark','Retirer la couleur',!has)+'<hr>'
    +b('sedit','Modifier la séquence…',!has)+b('insert','Insérer une séquence…')+b('cut','Couper la sélection',!has)+b('mut','Mutagenèse dirigée…',!has)+'<hr>'
    +b('originsel','Placer l’origine ici',!has||!S.circular);
  m.hidden=false;const w=m.offsetWidth||260,hh=m.offsetHeight||420;
  m.style.left=Math.max(8,Math.min(x,innerWidth-w-8))+'px';m.style.top=Math.max(8,Math.min(y,innerHeight-hh-8))+'px';m.querySelector('button:not(:disabled)')?.focus();
}
function showEnzPop(btn){
  const m=$('#ctx'),sw=k=>k==='1'?'var(--enz)':k==='2'?'var(--enz2)':k==='0'?'transparent':'var(--enz3)';
  m.innerHTML=`<label class="popi"><input type="checkbox" id="showEnzPop"${VIEW.showEnz?' checked':''}> <b>Afficher les enzymes</b> (carte et séquence)</label><hr>
  <div class="ctxhead">Nombre de sites dans ce document</div>${COUNTS.map(([k,l])=>`<label class="popi"><input type="checkbox" data-ecnt="${k}"${S.enzCounts.has(k)?' checked':''}> <span class="esw" style="background:${sw(k)}"></span> ${l}</label>`).join('')}<hr>
  <label class="popi">Jeu <select id="enzSrcPop">${Object.entries(ENZSRC).map(([k,l])=>opt(k,l,k===S.enzSrc)).join('')}${enzSets().map(s=>opt('set:'+s.name,'Jeu : '+s.name+(s.builtin?' (fourni)':''),'set:'+s.name===S.enzSrc)).join('')}</select></label>
  <div class="ctxhead" style="font-weight:400;max-width:280px">Plusieurs cases se combinent. Couleurs : 1 site en bordeaux, 2 sites en orange, 3 ou plus en gris. Les jeux se créent dans l’onglet Enzymes.</div>`;
  openPop(btn);
}
// menu ouvert à droite d'un bouton de la colonne d'affichage
function openPop(btn){const m=$('#ctx'),r=btn.getBoundingClientRect();m.hidden=false;const hh=m.offsetHeight||360;m.style.left=Math.round(r.right+6)+'px';m.style.top=Math.max(8,Math.min(r.top,innerHeight-hh-8))+'px';m.querySelector('input')?.focus()}
function showOrfPop(btn){
  $('#ctx').innerHTML=`<label class="popi"><input type="checkbox" id="showOrfsPop"${S.showOrfs?' checked':''}> <b>Afficher les ORF</b> (carte et séquence)</label><hr>
  <div class="ctxhead">Cadres de lecture</div><div class="popgrid">${FRAMES.map(f=>`<label class="popi"><input type="checkbox" data-ofr="${f}"${S.orfFrames.has(f)?' checked':''}> ${f}</label>`).join('')}</div><hr>
  <label class="popi">Longueur minimale <select id="orfMinPop">${[30,50,75,100,150,200,300].map(n=>opt(n,n+' aa',n===S.orfMin)).join('')}</select></label>
  <div class="ctxhead" style="font-weight:400;max-width:280px">Cadres +1 à +3 sur le brin +, −1 à −3 sur le brin −. Un ORF va d’un ATG au premier codon stop. La liste complète est dans l’onglet ORF.</div>`;
  openPop(btn);
}
const hideCtx=()=>{const m=$('#ctx');if(m&&!m.hidden)m.hidden=true};

