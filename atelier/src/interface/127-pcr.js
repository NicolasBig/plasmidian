/* --- Atelier PCR : simulation d'un couple, et conception d'amorces --- */
function toolPd(){
  const sel=S.sel,o=pdOpts();
  return`<p class="sub">Conception de couples d’amorces sur « ${esc(S.name)} », notés sur les règles d’usage : Tm proches de la cible et entre elles, GC, pince GC, épingles, dimères (dont le dimère croisé entre les deux amorces), taille du produit. La spécificité est vérifiée par PCR virtuelle sur les documents cochés.</p>
  <div class="form two">${field('pd-app','Application',`<select id="pd-app" data-k="pd_app" data-rerender>${Object.entries(PD_APP).map(([k,v])=>opt(k,v.name,k===(TS.pd_app||'qpcr'))).join('')}</select>`)}
   ${field('pd-reg','Où chercher',`<select id="pd-reg" data-k="pd_reg" data-live>${opt('all','Document entier',TS.pd_reg!=='in'&&TS.pd_reg!=='around'||!sel)}${sel?opt('in',`Dans la sélection ${range1(sel.start,sel.len)}`,TS.pd_reg==='in')+opt('around',`Produit contenant la sélection (± ${fmt(+TS.pd_win||300)} pb)`,TS.pd_reg==='around'):''}</select>`)}</div>
  <div class="form">${field('pd-tm','Tm visée (°C)',`<input id="pd-tm" type="number" min="50" max="72" data-k="pd_tm" data-live value="${esc(TS.pd_tm||o.tm)}">`)}
   ${field('pd-dtm','Écart de Tm toléré (°C)',`<input id="pd-dtm" type="number" min="0" max="5" step="0.5" data-k="pd_dtm" data-live value="${esc(TS.pd_dtm||'1.5')}">`)}
   ${field('pd-min','Produit : minimum (pb)',`<input id="pd-min" type="number" min="50" max="5000" data-k="pd_min" data-live value="${esc(TS.pd_min||o.ampMin)}">`)}
   ${field('pd-max','Produit : maximum (pb)',`<input id="pd-max" type="number" min="60" max="5000" data-k="pd_max" data-live value="${esc(TS.pd_max||o.ampMax)}">`)}
   ${field('pd-lmin','Amorce : longueur minimale',`<input id="pd-lmin" type="number" min="15" max="30" data-k="pd_lmin" data-live value="${esc(TS.pd_lmin||'18')}">`)}
   ${field('pd-lmax','Amorce : longueur maximale',`<input id="pd-lmax" type="number" min="18" max="35" data-k="pd_lmax" data-live value="${esc(TS.pd_lmax||'25')}">`)}
   ${TS.pd_reg==='around'?field('pd-win','Fenêtre autour de la sélection (pb)',`<input id="pd-win" type="number" min="50" max="2000" data-k="pd_win" data-live value="${esc(TS.pd_win||'300')}">`):''}</div>
  <div class="field"><span class="lbl">Vérifier la spécificité sur${hint('Chaque couple retenu est passé en PCR virtuelle sur ces documents : un deuxième produit est signalé. Ce n’est pas une vérification sur un génome entier.')}</span>
   <div class="radios col">${DOCS.map(d=>`<label><input type="checkbox" data-pds="${d.id}"${(TS.pd_scan||[]).includes(d.id)?' checked':''}> ${esc(d.name)} <span class="muted">(${fmt(d.seq.length)} pb)</span></label>`).join('')}</div></div>
  <div id="toolout" class="out"></div>`;
}
function pdOut(){
  const o=pdOpts(),L=S.seq.length,sel=S.sel;
  let reg={start:0,len:L},span=null;
  if(TS.pd_reg==='in'&&sel)reg={start:sel.start,len:sel.len};
  else if(TS.pd_reg==='around'&&sel){const w=Math.max(50,Math.min(2000,+TS.pd_win||300));
    reg={start:cpos(sel.start-w,L),len:Math.min(L,sel.len+2*w)};span=sel}
  const r=designPairs(S,reg,{...o,span,top:12});
  if(!r.pairs.length)return`<p class="bad" style="margin:0">Aucun couple ne respecte ces critères (${fmt(r.nF)} amorces sens et ${fmt(r.nR)} antisens retenues). Élargissez la plage de Tm, la taille du produit ou la région.</p>`;
  const scan=(TS.pd_scan||[]).map(id=>DOCS.find(d=>d.id===id)).filter(Boolean);
  r.pairs.forEach(p=>{p.prod=scan.map(d=>({doc:d.name,n:pcr(d,{name:'F',seq:p.f.seq},{name:'R',seq:p.r.seq},Math.max(20000,o.ampMax*20)).length}));
    p.extra=p.prod.reduce((s,x)=>s+Math.max(0,x.n-(x.doc===S.name?1:0)),0)});
  r.pairs.sort((a,b)=>(a.extra-b.extra)||(a.pen-b.pen));
  r.pairs.forEach(p=>{p.score=Math.max(0,Math.min(100,Math.round(100-p.pen-p.extra*15)))});
  LAST.pd={r,o};const pick=Math.min(+TS.pd_pick||0,r.pairs.length-1),P=r.pairs[pick];
  const rows=r.pairs.map((p,i)=>`<tr${i===pick?' class="on"':''}><td><button class="link" data-act="pd-pick" data-pi="${i}">${i+1}</button></td>
   <td class="pseq">${p.f.seq}<div class="sub">${p.r.seq}</div></td><td class="mono">${fmt(p.start+1)}<div class="sub">${fmt(p.end)}</div></td>
   <td class="num">${n1(p.f.tm)}<div class="sub">${n1(p.r.tm)}</div></td><td class="num">${pct(p.f.gc)}<div class="sub">${pct(p.r.gc)}</div></td>
   <td class="num">${fmt(p.size)}</td><td class="num${p.score<60?' warn':''}">${p.score}</td>
   <td class="num${p.extra?' warn':''}">${scan.length?(p.extra||'—'):'–'}</td></tr>`).join('');
  const w=[];
  if(Math.abs(P.f.tm-P.r.tm)>o.dTm)w.push(`Écart de Tm de ${n1(Math.abs(P.f.tm-P.r.tm))} °C entre les deux amorces.`);
  if(P.cross>=4)w.push(`Dimère croisé de ${P.cross} nt entre les extrémités 3′ : risque d’amplification parasite.`);
  if(P.f.st.clamp===0||P.r.st.clamp===0)w.push('Une amorce n’a pas de G ou C dans ses 5 dernières bases (pince GC).');
  if(P.extra)w.push(`${P.extra} produit${P.extra>1?'s':''} en trop dans les documents cochés : la spécificité n’est pas acquise.`);
  const line=(nm,p,dir)=>`<tr><td>${nm}</td><td class="pseq">${p.seq}</td><td>${p.len} nt</td><td>${n1(p.tm)} °C</td><td>${pct(p.gc)}</td><td>pince ${p.st.clamp}/5</td><td>épingle ${p.st.hairpin} nt</td><td>dimère 3′ ${p.st.dimer3} nt</td></tr>`;
  return`<div class="kv"><span>${fmt(r.nPairs)} couples possibles</span><span>${fmt(r.nF)} amorces sens, ${fmt(r.nR)} antisens</span><span>${esc(o.name||'')} · Tm visée ${n1(o.tm)} °C</span></div>
  <div class="tscroll"><table class="t"><thead><tr><th>#</th><th>Sens (haut) et antisens (bas)</th><th>Position</th><th>Tm</th><th>GC</th><th>Produit</th><th>Note${hint('100 moins les pénalités : écart à la Tm visée, écart entre les deux amorces, GC, pince GC, épingle, dimères, dimère croisé, taille du produit, et 15 points par produit en trop.')}</th><th>Produits en trop</th></tr></thead><tbody>${rows}</tbody></table></div>
  <div class="pv"><div class="pvhead"><b>Couple ${pick+1}</b><span class="muted">produit de ${fmt(P.size)} pb · ${range1(P.start,P.size)} · note ${P.score}</span></div>
   <div class="tscroll"><table class="t"><tbody>${line('sens',P.f,1)}${line('antisens',P.r,-1)}</tbody></table></div>
   ${w.length?`<ul class="plain">${w.map(x=>`<li class="bad">${esc(x)}</li>`).join('')}</ul>`:'<p class="ok" style="margin:0">Aucun défaut relevé sur ce couple.</p>'}
   ${P.prod&&P.prod.length?`<div class="kv">${P.prod.map(x=>`<span>${esc(trunc(x.doc,20))} : ${x.n} produit${x.n>1?'s':''}</span>`).join('')}</div>`:''}
   <div class="inline"><button class="btn primary" data-act="pd-add">Ajouter les deux amorces au document</button><button class="btn" data-act="pd-copy">Copier (FASTA)</button><button class="btn" data-act="pd-prod">Créer le produit</button></div></div>`;
}
function toolPcr(){
  const md=TS.pc_mode==='design'?'design':'sim';
  const head=`<div class="field"><span class="lbl">Mode</span><div class="radios">${[['sim','Simuler une PCR'],['design','Concevoir des amorces']].map(([v,l])=>`<label><input type="radio" name="pc_mode" value="${v}" data-k="pc_mode" data-rerender${md===v?' checked':''}> ${l}</label>`).join('')}</div></div>`;
  if(md==='design')return head+toolPd();
  const pick=k=>S.primers.length?`<select data-k="${k}" aria-label="Choisir une amorce du document"><option value="">Choisir parmi les amorces du document…</option>${S.primers.map((p,i)=>opt(i,p.name,false)).join('')}</select>`:'';
  const side=(n,k)=>`<fieldset class="fs"><legend>Amorce ${n}</legend>${field('pcr-'+k+'n','Nom',`<input id="pcr-${k}n" data-k="pcr_${k}n" data-live value="${esc(TS['pcr_'+k+'n']||'')}" placeholder="Amorce ${n}">`)}${pick('pcr_p'+k)}${field('pcr-'+k,'Séquence 5′→3′',`<textarea id="pcr-${k}" data-k="pcr_${k}" data-live rows="2" spellcheck="false">${esc(TS['pcr_'+k]||'')}</textarea>`)}</fieldset>`;
  return head+`<p class="sub">Matrice : <b>${esc(S.name)}</b>. L’extrémité 3′ doit s’hybrider exactement sur 15 bases ; une queue 5′ (site de restriction, chevauchement) est ajoutée au produit.</p><div class="form two">${side(1,'f')}${side(2,'r')}</div><div id="toolout" class="out"></div>`;
}
function pcrOut(){
  if(TS.pc_mode==='design')return pdOut();
  const cl=s=>(s||'').toUpperCase().replace(/[^ACGT]/g,''),f=cl(TS.pcr_f),r=cl(TS.pcr_r);
  if(f.length<15||r.length<15)return'<p class="muted">Saisissez deux amorces d’au moins 15 bases.</p>';
  const P=[{name:TS.pcr_fn||'Amorce 1',seq:f},{name:TS.pcr_rn||'Amorce 2',seq:r}];
  const info=P.map(p=>{const b=bindPrimer(S.seq,S.circular,p.seq),best=b.reduce((m,x)=>x.len>(m?.len||0)?x:m,null);
    return`<li><b>${esc(p.name)}</b> · ${p.seq.length} nt · Tm totale ${tmTxt(p.seq)} · ${b.length?`${b.length} site${b.length>1?'s':''}, hybridation ${best.len} nt (Tm ${tmTxt(p.seq.slice(-best.len))}), brin ${best.strand>0?'+':'−'} à ${fmt(best.start+1)}`:'<span class="bad">aucun site d’hybridation</span>'}</li>`}).join('');
  const prods=pcr(S,P[0],P[1]);LAST.pcr={P,prods};
  return`<ul class="plain">${info}</ul>`+(prods.length?`<div class="tscroll"><table class="t"><thead><tr><th>Produit</th><th>Taille</th><th>Région de la matrice</th><th></th></tr></thead><tbody>${prods.slice(0,6).map((p,i)=>`<tr><td>${i+1}</td><td><b>${fmt(p.seq.length)} pb</b></td><td class="mono">${range1(p.a.start,p.span)}</td><td><button class="mini" data-act="pcr-make" data-pi="${i}">Ouvrir le produit</button></td></tr>`).join('')}</tbody></table></div>${prods.length>1?'<p class="bad" style="margin:0">Plusieurs produits possibles : vérifiez la spécificité des amorces.</p>':''}`
    :'<p class="bad" style="margin:0">Pas de produit : les deux amorces doivent s’hybrider sur des brins opposés, orientées l’une vers l’autre.</p>');
}
const CLONE_M={rc:'Restriction et ligation',gib:'Chevauchement (Gibson, NEBuilder, In-Fusion, LIC…)',gg:'Golden Gate',gw:'Gateway',ta:'TA et TOPO'};
