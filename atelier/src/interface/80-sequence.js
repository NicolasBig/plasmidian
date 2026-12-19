/* ---------- Séquence ---------- */
// ponytail: rendu complet de la vue à chaque sélection ; virtualiser les lignes si les BAC (>100 kb) deviennent lents
function measureCh(){const s=document.createElement('span');s.className='top';s.style.cssText='position:absolute;visibility:hidden';s.textContent='A'.repeat(100);$('#seq').appendChild(s);const w=s.getBoundingClientRect().width/100;s.remove();return w||7.8}
function renderSeq(S=DOC(),box=$('#seq'),view=$('#v-seq'),VIEW=VW()){
  const L=S.seq.length,cw=S.chPx=measureCh();
  S.per=Math.max(20,Math.min(150,Math.floor(((view.clientWidth||900)-32-14*cw-24)/cw/10)*10));
  const rngs=[];if(S.sel)for(const[a,b]of segs(S.sel.start,S.sel.len,L))rngs.push({a,b,sel:1});
  if(VIEW.showMarks)for(const m of S.marks)for(const[a,b]of segs(m.start,m.len,L))rngs.push({a,b,color:col(m.color)});
  const botR=rngs.filter(x=>x.sel),hz=hlEnz(S);
  // toutes les trouvailles restent visibles, même quand le brin complémentaire est masqué ; le brin − est aussi marqué en bas
  if(S.hits.length)for(const h of S.hits)for(const[a,b]of segs(h.start,h.len,L)){rngs.push({a,b,cls:'hit'});if(h.strand<0)botR.push({a,b,cls:'hit'})}

  if(hz){const n=hz.site.length,d=hz.c2-hz.c;
    for(const s of hz.sites){const t=Math.max(0,Math.min(n,s.strand>0?hz.c:n-hz.c2)),b=Math.max(0,Math.min(n,(s.strand>0?hz.c:n-hz.c2)+d));
      const add=(arr,a0,len,cls)=>{if(len>0)for(const[a,bb]of segs((s.start+a0)%L,len,L))arr.push({a,b:bb,cls})};
      add(rngs,0,t,'cl');add(rngs,t,n-t,'cr');add(botR,0,b,'cl');add(botR,b,n-b,'cr')}}
  const vf=visFeat(),selR=botR,fs=vf.filter(x=>!GUIDEY(x.f)).map(x=>({...x,sg:segs(x.f.start,x.f.len,L),end:(x.f.start+x.f.len-1)%L+1})),nT=maxTrack(fs.map(x=>x.f));
  // guides : rendus comme les amorces, bases écrites, protospacer et PAM dans deux couleurs
  const gds=vf.filter(x=>GUIDEY(x.f)).map(x=>({...x,sg:segs(x.f.start,x.f.len,L),pm:pamOf(x.f,L)})),nG=maxTrack(gds.map(x=>x.f));
  const ors=visOrfs().map(x=>({...x,sg:segs(x.o.start,x.o.len,L),end:(x.o.start+x.o.len-1)%L+1}));assignTracks(ors.map(x=>x.o),L);const nO=maxTrack(ors.map(x=>x.o));
  const prs=VIEW.showPrimers?S.primers.map((p,i)=>{const lay=primerLayout(S.seq,p),n=lay?lay.length:p.len,st=lay?lay[0].pos:p.start;return{p,i,lay,box:{start:cpos(st,L),len:Math.min(n,L)}}}).filter(x=>x.p.show):[];
  const prsF=prs.filter(x=>x.p.dir>=0),prsR=prs.filter(x=>x.p.dir<0);
  assignTracks(prsF.map(x=>x.box),L);assignTracks(prsR.map(x=>x.box),L);
  const nPF=maxTrack(prsF.map(x=>x.box)),nPR=maxTrack(prsR.map(x=>x.box));
  const sites=VIEW.showEnz?visibleEnzymes().flatMap(e=>e.sites.map((s,j)=>({name:e.name,c:enzColor(e),w:enzWeight(e),p:s.cut??s.start,j}))).sort((a,b)=>a.p-b.p):[];
  const tracks=transTracks(S,VIEW),px=n=>(n*cw).toFixed(1)+'px';
  const rul=VIEW.ruler?`background:linear-gradient(var(--tick),var(--tick)) 0 50%/100% 1px no-repeat,linear-gradient(to right,var(--tick) 1px,transparent 1px) ${cw/2}px 50%/${cw}px 5px repeat-x,linear-gradient(to right,var(--muted) 1px,transparent 1px) ${cw*9.5}px 50%/${cw*10}px 9px repeat-x`:'';
  let h='',si=0;
  for(let r=0;r<L;r+=S.per){
    const e=Math.min(L,r+S.per),top=S.seq.slice(r,e),lineW=(e-r)*cw;let enz='',fb='',tr='',ob='',gb='',pf='',pr='';
    if(sites.length){const rows=[];while(si<sites.length&&sites[si].p<r)si++;
      for(let k=si;k<sites.length&&sites[k].p<e;k++){const s=sites[k],x=(s.p-r)*cw,w=textW(s.name,11,true,600)+8;
        // près du bord droit, l'étiquette passe à gauche de son repère : positionnée par la droite, le trait reste sur le site
        const fl=x+w+6>lineW,a=fl?x-w:x;let ln=0;while(rows[ln]!=null&&rows[ln]>a)ln++;rows[ln]=fl?x:x+w;
        enz+=`<span class="ez${fl?' ezf':''}" data-e="${s.name}" data-s="${s.j}" style="${fl?`right:${(lineW-x).toFixed(1)}px`:`left:${x.toFixed(1)}px`};bottom:${ln*14}px;color:${s.c};border-color:${s.c};font-weight:${s.w}">${s.name}</span>`}
      if(enz)enz=`<div class="ezl" style="height:${rows.length*14+2}px">${enz}</div>`}
    for(const{f,i,sg,end}of fs)for(const[a,b]of sg){const x=Math.max(a,r),y=Math.min(b,e);if(x>=y)continue;const w=(y-x)*cw,cls=f.dir>0&&y===end?' ar':f.dir<0&&x===f.start?' al':'';
      fb+=`<span class="fb${cls}" data-f="${i}" title="${esc(f.name)} · ${range1(f.start,f.len)}" style="left:${px(x-r)};width:${w.toFixed(1)}px;top:${f.track*18}px;background:${col(f.color)};color:${ink(f.color)}">${w>f.name.length*6+20?esc(f.name):''}</span>`}
    for(const{o,i,sg,end}of ors)for(const[a,b]of sg){const x=Math.max(a,r),y=Math.min(b,e);if(x>=y)continue;const w=(y-x)*cw,cls=o.dir>0&&y===end?' ar':o.dir<0&&x===o.start?' al':'',lab=`ORF ${i+1} · ${frameOf(o)} · ${fmt(o.len/3-1)} aa`;
      ob+=`<span class="fb orfb${cls}" data-o="${i}" title="${lab}" style="left:${px(x-r)};width:${w.toFixed(1)}px;top:${o.track*18}px">${w>lab.length*6+20?lab:''}</span>`}
    for(const{f,i,sg,pm}of gds){const gt=f.track*30+14,c=col(f.color);
      for(const[a,b]of sg){const x=Math.max(a,r),y=Math.min(b,e);if(x>=y)continue;let s='';
        for(let q=x;q<y;q++){const bs=f.dir>0?S.seq[q]:COMP[S.seq[q]],inP=pm&&cdans(q,pm.start,pm.len,L);s+=inP?`<i class="pam">${bs}</i>`:bs}
        gb+=`<span class="gq" data-f="${i}" title="${esc(f.name)} · ${range1(f.start,f.len)}" style="left:${px(x-r)};top:${gt}px;border-color:${c};background:color-mix(in srgb,${c} 18%,var(--panel))">${s}</span>`}
      const st=f.start,ep=f.dir>0?(f.start+f.len-1)%L:f.start;
      if(st>=r&&st<e){const nm=trunc(f.name,24),xg=(st-r)*cw,fl=xg+nm.length*6+22>lineW;
        gb+=`<span class="pnm${fl?' pnmf':''}" data-f="${i}" style="color:${c};${fl?`right:${(lineW-xg).toFixed(1)}px`:`left:${xg.toFixed(1)}px`};top:${f.track*30}px">${esc(nm)} ${arrow(f.dir)}</span>`}
      if(ep>=r&&ep<e){const x=f.dir>0?Math.min(lineW-10,(ep+1-r)*cw):Math.max(0,(ep-r)*cw-10);
        gb+=`<span class="parw ${f.dir>0?'r':'l'}" data-f="${i}" style="border-${f.dir>0?'left':'right'}-color:${c};left:${x.toFixed(1)}px;top:${gt}px"></span>`}}
    const primerHTML=(p,i,lay,box)=>{const tpos=box.track*30+14,pc=p.color?col(p.color):'',pst=pc?`border-color:${pc};background:color-mix(in srgb,${pc} 16%,var(--panel));`:'';
      const nm=(x)=>{const xp=(x-r)*cw,fl=xp+p.name.length*6+22>lineW;
        return `<span class="pnm${fl?' pnmf':''}" data-p="${i}" style="${pc?`color:${pc};`:''}${fl?`right:${(lineW-xp).toFixed(1)}px`:`left:${xp.toFixed(1)}px`};top:${box.track*30}px">${esc(p.name)} ${arrow(p.dir)}</span>`};
      let s='';if(!lay){for(const[a,b]of segs(p.start,p.len,L)){const x=Math.max(a,r),y=Math.min(b,e);if(x<y){s+=`<span class="pb" data-p="${i}" title="${esc(p.name)} ${arrow(p.dir)}" style="left:${px(x-r)};width:${px(y-x)};top:${tpos}px"><i></i></span>`;if(x===a)s+=nm(x)}}return s}
      const here=lay.map((q,k)=>({...q,k,at:S.circular?cpos(q.pos,L):q.pos})).filter(q=>q.at>=r&&q.at<e).sort((u,v)=>u.at-v.at);if(!here.length)return s;
      let run=[];const flush=()=>{if(!run.length)return;const q0=run[0];s+=`<span class="pq${q0.tail?' tl':''}" data-p="${i}" style="${pst}left:${px(q0.at-r)};top:${tpos}px">${run.map(q=>{const c=p.dir>0?q.top:COMP[q.top];return q.mm?`<i class="mm">${c}</i>`:c}).join('')}</span>`;run=[]};
      for(const q of here){const prev=run[run.length-1];if(prev&&(q.at!==prev.at+1||q.tail!==prev.tail))flush();run.push(q)}flush();
      if(here[0].at===box.start||here[0].at===r)s+=nm(here[0].at);
      const end3=p.dir>0?here.find(q=>q.k===lay.length-1):here.find(q=>q.k===0);
      if(end3){const x=p.dir>0?Math.min(lineW-10,(end3.at+1-r)*cw):Math.max(0,(end3.at-r)*cw-10);s+=`<span class="parw ${p.dir>0?'r':'l'}" data-p="${i}" style="${pc?`border-${p.dir>0?'left':'right'}-color:${pc};`:''}left:${x.toFixed(1)}px;top:${tpos}px"></span>`}return s}
    for(const{p,i,lay,box}of prsF)pf+=primerHTML(p,i,lay,box);
    for(const{p,i,lay,box}of prsR)pr+=primerHTML(p,i,lay,box);
    for(const t of tracks){const c=transRow(t,r,e,cw);if(c)tr+=`<div class="tr" data-l="${esc(t.label)}">${c}</div>`}
    h+=`<div class="srow" data-r="${r}"><span class="pos">${fmt(r+1)}</span><div class="st">${enz}${pf?`<div class="pl" style="height:${nPF*30+16}px">${pf}</div>`:''}<div class="top">${paint(top,r,rngs)}</div>${VIEW.comp?`${rul?`<div class="rul" style="width:${px(e-r)};${rul}"></div>`:''}<div class="bot">${paint(complement(top),r,selR)}</div>`:''}${fb?`<div class="fl" style="height:${nT*18}px">${fb}</div>`:''}${ob?`<div class="fl" style="height:${nO*18}px">${ob}</div>`:''}${gb?`<div class="pl" style="height:${nG*30+16}px">${gb}</div>`:''}${pr?`<div class="pl" style="height:${nPR*30+16}px">${pr}</div>`:''}${tr}</div><span class="pos2">${fmt(e)}</span></div>`;
  }
  const st=view.scrollTop;box.innerHTML=h;view.scrollTop=st;if(box.id==='seq')seqWindow();
}
// sélection (fond) et couleurs posées par l'utilisateur (texte) sur une ligne de bases
function paint(str,r,rngs){
  const e=r+str.length,rs=rngs.filter(x=>x.b>r&&x.a<e);if(!rs.length)return str;
  const pts=[...new Set([r,e,...rs.flatMap(x=>[Math.max(r,x.a),Math.min(e,x.b)])])].sort((p,q)=>p-q);let o='';
  for(let i=0;i<pts.length-1;i++){const x=pts[i],y=pts[i+1],t=str.slice(x-r,y-r),act=rs.filter(z=>z.a<=x&&z.b>=y);
    if(!act.length){o+=t;continue}const mk=act.filter(z=>z.color).pop(),cl=[act.some(z=>z.sel)?'s':'',...new Set(act.map(z=>z.cls).filter(Boolean))].filter(Boolean).join(' ');
    o+=`<span${cl?` class="${cl}"`:''}${mk?` style="color:${mk.color};font-weight:650"`:''}>${t}</span>`}
  return o;
}
// pistes de traduction : CDS (+ ORF sélectionné), 3 ou 6 cadres ; un bloc par codon, positionné en pixels mesurés
function transTracks(S=DOC(),VIEW=VW()){
  const L=S.seq.length,m=VIEW.trans,tr=[];if(m==='none')return tr;
  const mk=(label,start,len,dir)=>{const cod=[];
    for(let k=0;k<Math.floor(len/3);k++){const pos=start+(dir>0?3*k:len-3-3*k),c=region(S.seq,pos,3),codon=dir>0?c:revcomp(c);cod.push({pos:cpos(pos,L),k,aa:translate(codon),codon})}
    return{label,cod:cod.sort((x,y)=>x.pos-y.pos)}};
  if(m==='cds'){S.features.forEach(f=>{if(f.type==='CDS'&&f.dir&&!f.hidden)tr.push(mk(trunc(f.name,9),f.start,f.len,f.dir))});
    if(S.selKey.startsWith('o')){const o=S.orfs[+S.selKey.slice(1)];if(o)tr.push(mk('ORF '+(+S.selKey.slice(1)+1),o.start,o.len,o.dir))}}
  else{for(let f=0;f<3;f++){const len=L-f-(L-f)%3;tr.push(mk('+'+(f+1),f,len,1))}
    if(m==='f6')for(let f=0;f<3;f++){const len=L-f-(L-f)%3;tr.push(mk('−'+(f+1),L-f-len,len,-1))}}
  return tr;
}
function transRow(t,r,e,cw){
  let lo=0,hi=t.cod.length;while(lo<hi){const m=(lo+hi)>>1;if(t.cod[m].pos<r-2)lo=m+1;else hi=m}
  let h='';
  for(let i=lo;i<t.cod.length&&t.cod[i].pos<e;i++){const c=t.cod[i],x=Math.max(c.pos,r),y=Math.min(c.pos+3,e);if(x>=y)continue;
    const lab=`${t.label} · codon ${c.k+1} : ${c.codon} → ${c.aa}`;
    h+=`<span class="cd ${c.aa==='*'?'stop':c.aa==='M'?'met':c.k%2?'b':'a'}" style="left:${((x-r)*cw).toFixed(1)}px;width:${((y-x)*cw).toFixed(1)}px" data-cp="${c.pos}" data-cl="${esc(lab)}" title="${esc(lab)}">${c.pos+1>=r&&c.pos+1<e?c.aa:''}</span>`}
  return h;
}
function scrollSeqTo(p){requestAnimationFrame(()=>{const v=$('#v-seq'),row=v.querySelector(`.srow[data-r="${Math.floor(p/S.per)*S.per}"]`);if(row)v.scrollTop=row.offsetTop-12})}
function seqWindow(){const v=$('#v-seq'),rows=$$('#seq .srow');if(!rows.length||!S.per){S.seqWin=null;return}
  const top=v.scrollTop,bot=top+v.clientHeight;let a=null,b=null;for(const r of rows){const y=r.offsetTop;if(y+r.offsetHeight>=top&&a==null)a=+r.dataset.r;if(y<=bot)b=Math.min(S.seq.length,+r.dataset.r+S.per)}
  S.seqWin=a==null?null:[a,b]}
function posFromEvent(e,d=S){
  const row=document.elementFromPoint(e.clientX,e.clientY)?.closest('.srow');if(!row)return null;
  const r=+row.dataset.r,rect=row.querySelector('.top').getBoundingClientRect(),n=Math.min(d.per,d.seq.length-r);
  return r+Math.max(0,Math.min(n-1,Math.floor((e.clientX-rect.left)/d.chPx)));
}
function renderOverview(){
  const ov=$('#overview');if(!S){ov.hidden=true;ov.innerHTML='';return}ov.hidden=false;
  const L=S.seq.length,W=1000,X=p=>8+p/L*(W-16);
  let h=`<line x1="8" y1="12" x2="${W-8}" y2="12" stroke="var(--fg)" stroke-width="1.2"/>`;
  for(const{f}of visFeat())for(const[a,b]of segs(f.start,f.len,L))h+=`<rect x="${X(a)}" y="${18+Math.min(f.track,2)*8}" width="${Math.max(1,X(b)-X(a))}" height="6" rx="1" fill="${col(f.color)}"/>`;
  if(S.sel)for(const[a,b]of segs(S.sel.start,S.sel.len,L))h+=`<rect x="${X(a)}" y="3" width="${Math.max(2,X(b)-X(a))}" height="40" fill="var(--sel)" stroke="var(--sel-line)"/><rect x="${X(a)-1}" y="3" width="3" height="40" fill="var(--sel-line)"/><rect x="${X(b)-2}" y="3" width="3" height="40" fill="var(--sel-line)"/>`;
  const hz=hlEnz();if(hz)for(const s of hz.sites)h+=`<path d="M${X(s.cut??s.start).toFixed(1)} 13l-5-9h10z" fill="${enzColor(hz)}"/>`;
  if(showsMap()&&S.zoom.k>1&&S.mapGeom?.type==='l'){const g=S.mapGeom,z=S.zoom,pa=Math.max(0,(z.x-g.x0)/(g.x1-g.x0)*L),pb=Math.min(L,(z.x+S.mapW/z.k-g.x0)/(g.x1-g.x0)*L);if(pb>pa)h+=`<rect x="${X(pa)}" y="2" width="${Math.max(3,X(pb)-X(pa))}" height="42" fill="none" stroke="var(--enz)" stroke-width="2" stroke-dasharray="5 3" rx="2"/>`}
  if(showsSeq()&&S.seqWin){const[a,b]=S.seqWin;h+=`<rect x="${X(a)}" y="2" width="${Math.max(3,X(b)-X(a))}" height="42" fill="none" stroke="var(--accent)" stroke-width="2" rx="2"/>`}
  ov.innerHTML=`<svg class="ovsvg" viewBox="0 0 ${W} 46" preserveAspectRatio="none" role="img" aria-label="Barre de navigation : cliquez pour aller à une position, glissez pour sélectionner une région">${h}</svg>`;
  trAll();
}
const EXP='⁰¹²³⁴⁵⁶⁷⁸⁹';
function sci(n){const e=Math.floor(Math.log10(n)),m=n/10**e;
  return e<4?fmt(n):`${m.toLocaleString('fr-FR',{maximumFractionDigits:1})} × 10${String(e).replace(/\d/g,d=>EXP[d])}`}
function renderStatus(){
  if(!S){$('#selinfo').textContent='';$('#selact').innerHTML='';$('#qinfo').textContent='';$('#setinfo').textContent='';return}
  const L=S.seq.length;
  if(S.sel){const sub=region(S.seq,S.sel.start,S.sel.len);
    $('#selinfo').innerHTML=`${S.selLabel?`<b>${esc(trunc(S.selLabel,40))}</b> · `:''}Sélection : <span class="mono">${fmt(S.sel.start+1)} .. ${fmt((S.sel.start+S.sel.len-1)%L+1)} = ${fmt(S.sel.len)} pb</span> <span class="mono">[GC ${pct(gc(sub))}]</span>${S.sel.len>=12&&S.sel.len<=60?` <span class="mono">Tm ${tmTxt(sub)}</span>`:''} <span class="mono" title="Copies de ce fragment double brin dans 1 ng d’ADN">${sci(copiesParNg(S.sel.len))} copies/ng</span>`;
    $('#selact').innerHTML=`<button class="mini" data-act="copy" title="Copier la séquence sélectionnée (${modKey('C')})">Copier</button><button class="mini" data-act="rc" title="Copier le complémentaire inverse de la sélection">Rev. comp.</button><button class="mini" data-act="tr1" title="Traduire la sélection en protéine (brin +)">Traduire</button><button class="mini" data-act="fadd" title="Créer un élément annoté sur la sélection">+ Élément</button>${S.selKey.startsWith('f')?'<button class="mini" data-act="fedit">Modifier l’élément</button>':''}<span class="inline" style="gap:4px"><input type="color" id="selcol" class="selcol" value="${S.lastColor||'#d62f6e'}" aria-label="Couleur à appliquer"><button class="mini" data-act="mark" title="Colorer les bases sélectionnées avec la couleur choisie">Colorer</button></span><button class="mini" data-act="sedit" title="Remplacer ou supprimer les bases sélectionnées">Modifier la séquence</button><button class="mini" data-act="mut" title="Concevoir des amorces de mutagenèse pour cette région">Mutagenèse…</button><button class="mini" data-act="clear" aria-label="Effacer la sélection" title="Effacer la sélection (Échap)">×</button>`}
  else{$('#selinfo').innerHTML=`<span class="muted">Aucune sélection · ${fmt(L)} pb · GC ${pct(gc(S.seq))} · <span title="Copies de cette séquence double brin dans 1 ng d’ADN">${sci(copiesParNg(L))} copies/ng</span></span>`;$('#selact').innerHTML=''}
  $('#setinfo').textContent=enzSummary();$('#origin').disabled=!S.sel||!S.circular;
}
function renderSeqEdit(){
  const box=$('#seqedit');if(!S){box.hidden=true;box.innerHTML='';return}
  const m=S.sedit,L=S.seq.length;if(!m){box.hidden=true;box.innerHTML='';return}
  box.hidden=false;
  box.innerHTML=m.mode==='insert'
    ?`<b>Insérer une séquence</b><div class="inline"><label for="se-pos">après la base</label><input id="se-pos" type="number" min="0" max="${L}" value="${m.pos}"><span class="muted">(0 = tout au début, ${fmt(L)} = à la fin)</span></div><textarea id="se-txt" rows="3" spellcheck="false" placeholder="Bases à insérer (ACGT, codes IUPAC)">${esc(m.txt||'')}</textarea><div class="inline"><button class="btn primary" data-act="seqapply">Insérer</button><button class="btn" data-act="seqcancel">Annuler</button></div>`
    :`<b>Modifier la séquence ${range1(m.a,m.del)} (${fmt(m.del)} pb)</b><textarea id="se-txt" rows="3" spellcheck="false">${esc(m.txt)}</textarea><div class="inline"><button class="btn primary" data-act="seqapply">Remplacer</button><button class="btn" data-act="seqdel">Supprimer ces bases</button><button class="btn" data-act="seqcancel">Annuler</button><span class="muted">Les éléments qui chevauchent la région sont ajustés ; ${modKey('Z')} annule.</span></div>`;
}
function renderProt(){
  const p=$('#prot');if(!S||!S.prot){p.hidden=true;return}p.hidden=false;
  const aa=S.prot.aa,core=aa.replace(/\*$/,''),stops=(core.match(/\*/g)||[]).length;
  p.innerHTML=`<div class="prothead"><span>${S.prot.raw?'Texte à copier':`Traduction, brin ${S.prot.dir>0?'+':'−'} · ${fmt(core.length)} aa${stops?` · ${stops} codon(s) stop internes`:core.length?` · ${(protMasse(core)/1000).toLocaleString('fr-FR',{maximumFractionDigits:1})} kDa · pI ${protPI(core).toLocaleString('fr-FR',{maximumFractionDigits:2})}`:''}`}</span><span class="inline"><button class="mini" data-act="copyprot">Copier</button><button class="mini" data-act="closeprot" aria-label="Fermer">×</button></span></div><div class="mono protseq">${esc(S.prot.raw?aa:aa.replace(/(.{10})/g,'$1 '))}</div>`;
}

