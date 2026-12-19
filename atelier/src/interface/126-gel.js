/* --- Atelier Gel : pistes, marqueur, tampon, migration --- */
function toolGel(){
  return`<div class="form">${field('gel-agar','Agarose',`<select id="gel-agar" data-k="gel_agar" data-live>${Object.keys(AGAR).map(k=>opt(k,k.replace('.',',')+' %',k===TS.gel_agar)).join('')}</select>`)}
   ${field('gel-lad','Marqueur de taille',`<select id="gel-lad" data-k="gel_ladder" data-live>${Object.entries(ladders()).map(([k,v])=>opt(k,v.name,k===TS.gel_ladder)).join('')}</select>`)}
   ${field('gel-buf','Tampon',`<select id="gel-buf" data-k="gel_buf" data-live>${Object.entries(BUFS).map(([k,v])=>opt(k,v.name,k===(TS.gel_buf||'tae'))).join('')}</select>`)}
   ${field('gel-run','Migration : '+fmt(+TS.gel_run||70)+' %',`<input id="gel-run" type="range" min="15" max="100" step="5" data-k="gel_run" data-live value="${esc(TS.gel_run||'70')}">`)}</div>
  <p class="sub">Pour ajouter un marqueur de taille, passez par l’outil <b>Importer</b>, onglet « Enzymes et marqueurs ».</p>
  <div class="lanes"><span class="lbl">Pistes${hint('Une piste par ligne. Choisissez le document, puis ce qu’on y dépose : le plasmide non digéré, une digestion (tapez les enzymes séparées par des espaces, ex. EcoRI XhoI), ou un produit PCR obtenu avec deux amorces du document. Un produit PCR non spécifique donne plusieurs bandes, comme sur un vrai gel.')}</span>${TS.gel_lanes.map((l,i)=>{const d=docById(l.doc),md=laneMode(l),pr=(k,v)=>`<select data-lane="${i}:${k}" aria-label="Amorce ${k==='pf'?'sens':'antisens'}, piste ${i+1}"${d.primers.length?'':' disabled'}>${d.primers.length?d.primers.map((p,j)=>opt(j,trunc(p.name,22),+v===j)).join(''):'<option>aucune amorce</option>'}</select>`;
   if(md==='sizes')return`<div class="lane l3"><b>${i+1}</b><span class="muted" style="grid-column:2/5">${esc(l.label||'profil')} · ${(l.sizes||[]).map(x=>fmt(x)).join(' + ')} pb</span><button class="mini" data-act="lane-del" data-li="${i}" aria-label="Retirer la piste ${i+1}">×</button></div>`;
   return`<div class="lane l3"><b>${i+1}</b><select data-lane="${i}:doc" aria-label="Document, piste ${i+1}">${docOptions(l.doc)}</select>
    <select data-lane="${i}:mode" aria-label="Contenu, piste ${i+1}">${opt('uncut','non digéré',md==='uncut')}${opt('cut','digéré',md==='cut')}${opt('pcr','produit PCR',md==='pcr')}</select>
    ${md==='cut'?`<input data-lane="${i}:enz" value="${esc(l.enz||'')}" placeholder="EcoRI XhoI" aria-label="Enzymes, piste ${i+1}">`
      :md==='pcr'?`<span class="inline">${pr('pf',l.pf??0)}${pr('pr',l.pr??Math.min(1,d.primers.length-1))}</span>`
      :`<span class="muted">plasmide entier</span>`}
    <button class="mini" data-act="lane-del" data-li="${i}" aria-label="Retirer la piste ${i+1}">×</button></div>`}).join('')}
   <div><button class="mini" data-act="lane-add"${TS.gel_lanes.length>=10?' disabled':''}>+ Ajouter une piste</button></div></div><div id="toolout" class="out"></div>`;
}
const laneMode=l=>l.mode||(l.enz?'cut':'uncut');
function laneBands(doc,l){
  const md=laneMode(l),names=(l.enz||'').split(/[\s,+;]+/).filter(Boolean),L=doc.seq.length;
  // piste déposée telle quelle : des tailles et un nom, sans document derrière
  if(md==='sizes')return{label:l.label||'profil',solo:true,bands:(l.sizes||[]).map(x=>({size:x,w:1}))};
  const uncut=lab=>({label:lab,bands:doc.circular?[{size:Math.round(L*.7),note:'superenroulé ≈',w:1},{size:Math.round(L*1.6),note:'circulaire relâché ≈',w:.35}]:[{size:L,w:1}]});
  if(md==='pcr'){
    const f=doc.primers[+(l.pf??0)],r=doc.primers[+(l.pr??1)];
    if(!f||!r)return{err:'produit PCR : choisissez deux amorces de ce document'};
    const prods=pcr(doc,{name:f.name,seq:primerSeqIn(doc,f)},{name:r.name,seq:primerSeqIn(doc,r)});
    if(!prods.length)return{err:`aucun produit avec ${f.name} et ${r.name}`};
    const mx=Math.max(...prods.map(p=>p.seq.length));
    return{label:`PCR ${f.name} × ${r.name}`,bands:prods.map(p=>({size:p.seq.length,w:+(.35+.65*p.seq.length/mx).toFixed(2)}))};
  }
  if(md==='uncut'||!names.length)return uncut('non digéré');
  const es=names.map(n=>doc.sites.find(e=>e.name.toLowerCase()===n.toLowerCase())),bad=names.filter((n,i)=>!es[i]);
  if(bad.length)return{err:`enzyme inconnue : ${bad.join(', ')}`};
  const cuts=es.flatMap(e=>e.sites.filter(coupe).map(s=>s.cut)),lab=es.map(e=>e.name).join(' + ');
  if(!cuts.length)return uncut(lab+' (ne coupe pas)');
  const fr=digest(L,doc.circular,cuts),mx=Math.max(...fr.map(f=>f.size));
  return{label:lab,bands:fr.map(f=>({size:f.size,w:.3+.7*f.size/mx}))};
}
function gelOut(){
  const[lo0,hi0]=AGAR[TS.gel_agar]||AGAR['1'],buf=BUFS[TS.gel_buf]||BUFS.tae,run=Math.max(.15,Math.min(1,(+TS.gel_run||70)/100));
  const lo=lo0*buf.lo,hi=hi0*buf.hi,lad=ladders()[TS.gel_ladder]||LADDERS['1kb'],LW=46,G0=64,H=380,top=40,bot=H-16,W=G0+11*(LW+12)+10;
  // le front de bleu descend selon la durée de migration et la vitesse du tampon ; une bande se place à sa part de ce trajet
  const front=top+(bot-top)*run*buf.k;
  const y=s=>{const t=(Math.log(hi)-Math.log(s))/(Math.log(hi)-Math.log(lo));return top+Math.max(-.03,Math.min(1,t))*(front-top)};
  const well=(x,t)=>`<rect x="${x}" y="24" width="${LW}" height="7" rx="1" fill="var(--gel-well)"/><text x="${x+LW/2}" y="16" text-anchor="middle" fill="var(--gel-ink)" font-size="10">${t}</text>`;
  const lanes=TS.gel_lanes.map(l=>{const d=docById(l.doc);return{d,...laneBands(d,l)}});
  let g=`<svg class="gelbig" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gel d’agarose simulé"><rect width="${W}" height="${H}" rx="8" fill="var(--gel)"/>`+well(G0,'M');
  lad.bands.forEach(s=>g+=`<rect x="${G0}" y="${(y(s)-1.6).toFixed(1)}" width="${LW}" height="3.2" rx="1" fill="var(--gel-band)" opacity="${lad.bold.includes(s)?.95:.55}"><title>${fmt(s)} pb</title></rect><text x="${G0-6}" y="${(y(s)+3).toFixed(1)}" text-anchor="end" fill="var(--gel-ink)" font-size="9">${s>=1000?(s/1000).toLocaleString('fr-FR')+' kb':s}</text>`);
  lanes.forEach((l,i)=>{const x=G0+(i+1)*(LW+12);g+=well(x,String(i+1));(l.bands||[]).forEach(b=>g+=`<rect x="${x}" y="${(y(b.size)-2).toFixed(1)}" width="${LW}" height="4" rx="1.2" fill="var(--gel-band)" opacity="${b.w.toFixed(2)}"><title>${fmt(b.size)} pb${b.note?' · '+b.note:''}</title></rect>`)});
  for(let i=lanes.length;i<10;i++)g+=well(G0+(i+1)*(LW+12),String(i+1));
  g+=`<line x1="10" y1="${front.toFixed(1)}" x2="${W-10}" y2="${front.toFixed(1)}" stroke="var(--gel-ink)" stroke-width="1" stroke-dasharray="4 4" opacity=".55"/><text x="${W-12}" y="${(front-4).toFixed(1)}" text-anchor="end" fill="var(--gel-ink)" font-size="9" opacity=".8">front de migration</text>`;
  const leg=lanes.map((l,i)=>`<li><b>${i+1}</b> · ${l.solo?'':esc(l.d.name)+' · '}${l.err?`<span class="bad">${esc(l.err)}</span>`:`${esc(l.label)} : ${l.bands.map(b=>fmt(b.size)+(b.note?' ('+b.note+')':'')).join(' · ')} pb`}</li>`).join('');
  return`<div class="gelbox">${g}</svg><ol class="legend"><li><b>M</b> · ${esc(lad.name)}</li>${leg}</ol></div><p class="sub">${PREF.lang==='en'
    ?`Migration estimated on a logarithmic scale: ${esc(trStr(buf.name))}, ${esc(TS.gel_agar)} % agarose, ${fmt(run*100)} % run. Well-separated window here: ${fmt(lo)} to ${fmt(hi)} bp. In TBE the bands run more slowly and small fragments separate better; in TAE everything runs faster and large fragments separate better. The undigested forms of a circular plasmid are approximations.`
    :`Migration estimée sur une échelle logarithmique : ${esc(buf.name)}, ${esc(TS.gel_agar.replace('.',','))} % d’agarose, migration ${fmt(run*100)} %. Fenêtre bien séparée ici : ${fmt(lo)} à ${fmt(hi)} pb. En TBE les bandes migrent plus lentement et les petits fragments se séparent mieux ; en TAE tout migre plus vite et les grands fragments se séparent mieux. Les formes non digérées d’un plasmide circulaire sont des approximations.`}</p>`;
}
const PD_APP={qpcr:{name:'qPCR (produit de 70 à 200 pb)',ampMin:70,ampMax:200,tm:60},
  pcr:{name:'PCR classique (200 à 1 200 pb)',ampMin:200,ampMax:1200,tm:58},
  seq:{name:'Séquençage (400 à 900 pb)',ampMin:400,ampMax:900,tm:58},custom:{name:'Personnalisée'}};
function pdOpts(){
  const a=PD_APP[TS.pd_app]||PD_APP.qpcr;
  return{...PD_DEF,...(TS.pd_app==='custom'?{}:a),tm:+TS.pd_tm||a.tm||60,
    ampMin:Math.max(50,+TS.pd_min||a.ampMin||70),ampMax:Math.max(60,+TS.pd_max||a.ampMax||200),
    lenMin:Math.max(15,+TS.pd_lmin||18),lenMax:Math.min(35,+TS.pd_lmax||25),dTm:+TS.pd_dtm||1.5,name:a.name};
}
