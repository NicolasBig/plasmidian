/* ---------- Événements ---------- */
$('#addbtn')?.addEventListener('click',e=>{e.stopPropagation();toggleAddMenu()});
document.addEventListener('click',e=>{
  if(!e.target.closest?.('#addbtn')&&!e.target.closest?.('#addmenu'))closeAddMenu();
  if(!e.target.closest?.('#savebtn')&&!e.target.closest?.('#savemenu'))closeSaveMenu();
});
addEventListener('resize',closeMenus);
addEventListener('scroll',closeMenus,true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(PROP){closePropose();return}closeMenus()}});
document.addEventListener('click',e=>{
  const inCtx=e.target.closest?.('#ctx');if(!inCtx)hideCtx();
  if(panned&&e.target.closest?.('#map')){panned=false;return}
  if(e.target.closest?.('#overview'))return;
  const t=e.target.closest('[data-doc],[data-close],[data-view],[data-rail],[data-mapview],[data-esort],[data-fsort],[data-fdir],[data-fhide],[data-ohide],[data-zoom],[data-cp],[data-tool],[data-act],[data-f],[data-p],[data-o],[data-e]');
  if(!t||t.disabled)return;const d=t.dataset;
  if(!S&&!['open-file','write-seq','closetool','aln-vide'].includes(d.act)&&d.tool!=='prefs'&&!(sansDoc()&&/^(aln|ma|tool)-/.test(d.act)))return;
  if(d.doc){activate(docById(d.doc));return}
  if(d.close){const doc=docById(d.close);DOCS=DOCS.filter(x=>x!==doc);if(!DOCS.length){S=null;TAB='map';renderAll();saveSession();return}if(doc===S)activate(DOCS[DOCS.length-1]);else renderDocTabs();saveSession();return}
  if(d.view){TAB=d.view;renderViewTabs();renderDocTabs();renderView();renderOverview();if(showsSeq()&&S.sel)scrollSeqTo(S.sel.start);return}
  if(d.rail==='showEnz'){showEnzPop(t);return}
  if(d.rail==='orf'){showOrfPop(t);return}
  if(d.rail){const k=d.rail;if(k==='orf')S.showOrfs=!S.showOrfs;else if(k==='trans'){if(VIEW.trans==='none')VIEW.trans=VIEW.lastTrans||'cds';else{VIEW.lastTrans=VIEW.trans;VIEW.trans='none'}}else VIEW[k]=!VIEW[k];saveView();renderView();renderOverview();return}
  if(d.mapview){S.mapView=d.mapview;S.zoom={k:1,x:0,y:0};renderView();return}
  if(d.esort){S.enzSort=[d.esort,S.enzSort[0]===d.esort?-S.enzSort[1]:1];rerenderTable();return}
  if(d.fsort){S.featSort=[d.fsort,S.featSort[0]===d.fsort?-S.featSort[1]:1];rerenderTable();return}
  if(d.fdir!=null){const i=+d.fdir,f=S.features[i],nd=f.dir>0?-1:f.dir<0?0:1;mutate(x=>{x.features[i].dir=nd;return x},`Sens de « ${f.name} » modifié`);return}
  if(d.fhide!=null){const i=+d.fhide,f=S.features[i];mutate(x=>{x.features[i].hidden=!f.hidden;return x},`« ${f.name} » ${f.hidden?'affiché':'masqué'}`);return}
  if(d.ohide!=null){const o=S.orfs[+d.ohide],k=okey(o);if(!S.showOrfs){S.showOrfs=true;S.orfHide=new Set(S.orfs.map(okey))}S.orfFrames.add(frameOf(o));S.orfHide.has(k)?S.orfHide.delete(k):S.orfHide.add(k);rerenderTable();return}
  if(d.zoom){if(d.zoom==='fit'){S.zoom={k:1,x:0,y:0};zoomRedraw()}else zoomAt(d.zoom==='in'?1.6:1/1.6);return}
  if(d.cp!=null){if(e.shiftKey&&S.sel&&extendSel(+d.cp,3))return;select(+d.cp,3,d.cl,'',{scroll:false});return}
  if(d.tool){let k=d.tool;
    if(k==='clone'||CLONE_M[k]){if(!S)return toast('Ouvrez un plasmide avant de cloner');if(CLONE_M[k])TS.cl_m=k;k='clone'}
    if(DIALOGS.has(k)){TOOL=TOOL===k?null:k;if(S&&TOOL!=='fedit')S.edit=null;renderTool();return}
    // un atelier ouvre son onglet, ou le ramène devant ; c'est sa croix qui le ferme
    if(!S)return toast('Ouvrez un plasmide d’abord');
    TOOL=k;TAB='tool';S.edit=null;renderTool();renderDocTabs();renderViewTabs();renderView();return}
  if(d.act){act(d.act,t);if(inCtx)hideCtx();return}
  const k2=d.f!=null?'f'+d.f:d.p!=null?'p'+d.p:'',now=Date.now(),dbl=k2&&!e.shiftKey&&LASTCLICK.k===k2&&now-LASTCLICK.t<450;LASTCLICK={k:k2,t:dbl?0:now};
  const ext=(s,l,site)=>e.shiftKey&&!!S.sel&&extendSel(s,l,site);
  if(dbl&&d.p!=null)return openPrimerForm(+d.p);
  if(dbl&&d.f!=null){if(t.closest('#map'))return goSeq(S.features[+d.f].start);return openFeatureForm(+d.f)}
  if(d.f!=null){const f=S.features[+d.f];if(ext(f.start,f.len))return;select(f.start,f.len,f.name,'f'+d.f,{cds:f.type==='CDS',dir:f.dir});return}
  if(d.p!=null){const p=S.primers[+d.p];if(ext(p.start,p.len))return;select(p.start,p.len,p.name,'p'+d.p);return}
  if(d.o!=null){const o=S.orfs[+d.o];if(ext(o.start,o.len))return;select(o.start,o.len,`ORF ${+d.o+1} · ${fmt(o.len/3-1)} aa`,'o'+d.o,{cds:true,dir:o.dir});return}
  if(d.e){const en=S.sites.find(x=>x.name===d.e);if(!en||!en.sites.length)return;
    S.eIdx=d.s!=null?+d.s:(S.eLast===en.name?(S.eIdx+1)%en.sites.length:0);S.eLast=en.name;
    const s=en.sites[S.eIdx],site={name:en.name,t:s.cut,d:s.d};if(ext(s.start,en.site.length,site))return;select(s.start,en.site.length,`${en.name} · site ${S.eIdx+1}/${en.sites.length}`,'',{site});S.hlEnz=en.name}
});
// une ligne de tableau sélectionne la région : le tableau, la carte et la séquence restent liés dans les deux sens
document.addEventListener('click',e=>{if(e.target.closest?.('input,select,button,a,label'))return;
  const tr=e.target.closest?.('#v-feat tr[data-fr],#v-primers tr[data-pr],#v-orf tr[data-or]');if(!tr)return;
  if(tr.dataset.fr!=null){const f=S.features[+tr.dataset.fr];if(f)select(f.start,f.len,f.name,'f'+tr.dataset.fr,{cds:f.type==='CDS',dir:f.dir})}
  else if(tr.dataset.pr!=null){const p=S.primers[+tr.dataset.pr];if(p)select(p.start,p.len,p.name,'p'+tr.dataset.pr)}
  else{const o=S.orfs[+tr.dataset.or];if(o)select(o.start,o.len,`ORF ${+tr.dataset.or+1} · ${fmt(o.len/3-1)} aa`,'o'+tr.dataset.or,{cds:true,dir:o.dir})}});
// alignement : glisser sur la vue d'ensemble déplace la grille ; un clic près d'une différence la repère
document.addEventListener('pointerdown',e=>{const z=e.target.closest?.('.maovt');if(!z)return;e.preventDefault();
  const rc=z.getBoundingClientRect(),C=alnCur()?.M.C||1,at=x=>Math.max(0,Math.min(.9999,(x-rc.left)/Math.max(1,rc.width)))*C;
  const x0=e.clientX;let moved=false;alnGo(at(x0));
  const mv=ev=>{if(Math.abs(ev.clientX-x0)>3)moved=true;if(moved)alnGo(at(ev.clientX))};
  const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);if(moved)return;
    const c=at(x0),near=(alnCur()?.M.ev||[]).reduce((b,v)=>!b||Math.abs(v.c-c)<Math.abs(b.c-c)?v:b,null);
    if(near&&Math.abs(near.c-c)/C*rc.width<=5){alnPickCol(near.c);alnGo(near.c)}};
  addEventListener('pointermove',mv);addEventListener('pointerup',up)});
document.addEventListener('click',e=>{const t=e.target.closest?.('.matrk');if(!t)return;
  const g=alnGeo(),c=g?.cw?Math.floor((e.clientX-t.getBoundingClientRect().left)/g.cw):-1;
  if(c>=0&&c<g.C)alnPickCol(c,/^\d+$/.test(t.dataset.r)?+t.dataset.r:undefined)});
document.addEventListener('scroll',e=>{if(e.target.classList?.contains('mabox'))alnScroll()},true);
document.addEventListener('input',e=>{if(e.target.id==='ma-q'){TS.al_q=e.target.value;TS.al_hit=-1;alnFind()}});
document.addEventListener('change',e=>{const k=e.target.dataset?.ma;if(k){TS[k]=e.target.checked;updateToolOut();$(`#toolout [data-ma="${k}"]`)?.focus()}});
// le champ actif, pas e.target : dans la vue d'Obsidian, un écouteur clavier posé sur document ne voit que l'hôte
document.addEventListener('keydown',e=>{if(e.key!=='Enter')return;const id=document.activeElement?.id;
  if(id==='ma-q'){e.preventDefault();alnHit(e.shiftKey?-1:1)}else if(id==='ma-g'){e.preventDefault();alnGoto()}});
document.addEventListener('toggle',e=>{if(e.target.matches?.('[data-ma-det]'))TS.al_mat=e.target.open;if(e.target.matches?.('[data-ma-arb]'))TS.al_arb=e.target.open},true);
document.addEventListener('dblclick',e=>{const el=e.target.closest?.('[data-p]');if(el&&S&&TOOL!=='pedit'){e.preventDefault();openPrimerForm(+el.dataset.p)}});
document.addEventListener('submit',e=>{
  if(e.target.id==='pform'){e.preventDefault();const L=S.seq.length,sq=(TS.pe_seq||'').toUpperCase().replace(/[^ACGTRYSWKMBDHVN]/g,''),s=+TS.pe_s,en=+TS.pe_e;
    if(sq.length<6)return toast('Séquence d’amorce trop courte.');if(!(s>=1&&s<=L&&en>=1&&en<=L))return toast(`Positions entre 1 et ${fmt(L)}.`);
    const len=((en-(s-1))%L+L)%L||L,i=S.pedit.i,pr={...(i>=0?S.primers[i]:{}),name:(TS.pe_name||'amorce').trim()||'amorce',seq:sq,desc:TS.pe_desc||'',start:s-1,len,dir:TS.pe_dir==='-1'?-1:1,show:!!TS.pe_show,color:TS.pe_col||undefined,tm:Math.round(tm(sq.slice(-Math.min(len,sq.length))))};
    S.pedit=null;TOOL=null;return mutate(d=>{if(i>=0)d.primers[i]=pr;else d.primers.push(pr);return d},i>=0?`Amorce « ${pr.name} » modifiée`:`Amorce « ${pr.name} » ajoutée`)}
  if(e.target.id!=='fform')return;e.preventDefault();
  const L=S.seq.length,s=+$('#f-s').value,en=+$('#f-e').value,name=$('#f-name').value.trim()||'élément';
  if(!(s>=1&&s<=L&&en>=1&&en<=L))return toast(`Positions entre 1 et ${fmt(L)}.`);
  if(en<s&&!S.circular)return toast('Sur une séquence linéaire, la fin doit suivre le début.');
  const f={...(S.edit.i>=0?S.features[S.edit.i]:{}),name,type:$('#f-type').value.trim().replace(/\s+/g,'_').slice(0,30)||'misc_feature',start:s-1,len:((en-(s-1))%L+L)%L||L,dir:+$('#f-dir').value,color:$('#f-col').value},i=S.edit.i;
  S.edit=null;TOOL=null;mutate(d=>{if(i>=0)d.features[i]=f;else d.features.push(f);return d},i>=0?'Élément modifié':'Élément ajouté');
});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.id==='file'&&t.files.length){[...t.files].forEach(openFile);t.value='';return}
  if(!S&&!sansDoc())return;
  if((t.id==='ladfile'||t.id==='enzfile')&&t.files[0]){const f=t.files[0],id=t.id;f.text().then(x=>id==='ladfile'?importLadder(x,f.name.replace(/\.[^.]+$/,'')):importEnzymes(x));t.value=''}
  else if(t.id==='cufile'&&t.files[0]){const f=t.files[0];f.text().then(x=>{TS.gn_txt=x;TS.gn_name=(TS.gn_name||'').trim()||f.name.replace(/\.[^.]+$/,'');act('cu-imp')});t.value=''}
  else if(t.dataset.dg){t.checked?S.digest.add(t.dataset.dg):S.digest.delete(t.dataset.dg);$('#digest').innerHTML=digestHTML()}
  else if(t.dataset.epin){S.enzPin[t.dataset.epin]=t.checked}
  else if(t.id==='showEnzPop'){VIEW.showEnz=t.checked;saveView();renderView();renderOverview()}
  else if(t.id==='enzSrc'||t.id==='enzSrcPop'){S.enzSrc=t.value;S.enzPin={};rerenderTable();renderStatus()}
  else if(t.dataset.ecnt){t.checked?S.enzCounts.add(t.dataset.ecnt):S.enzCounts.delete(t.dataset.ecnt);S.enzPin={};rerenderTable();renderStatus()}
  else if(t.id==='ctxpcol'&&S.ctxP!=null){const i=S.ctxP,v=t.value;hideCtx();mutate(x=>{x.primers[i].color=v;return x},`Couleur de l’amorce « ${S.primers[i].name} » modifiée`)}
  else if(t.id==='ctxfcol'&&S.ctxF!=null){const i=S.ctxF,v=t.value;hideCtx();mutate(x=>{x.features[i].color=v;return x},`Couleur de « ${S.features[i].name} » modifiée`)}
  else if(t.dataset.fcol!=null){const i=+t.dataset.fcol,v=t.value;mutate(x=>{x.features[i].color=v;return x},`Couleur de « ${S.features[i].name} » modifiée`)}
  else if(t.dataset.ftype!=null){const i=+t.dataset.ftype,v=t.value;mutate(x=>{x.features[i].type=v;return x},`Type de « ${S.features[i].name} » : ${v}`)}
  else if(t.dataset.fchk!=null){t.checked?S.fchk.add(+t.dataset.fchk):S.fchk.delete(+t.dataset.fchk);rerenderTable()}
  else if(t.id==='fchkall'){S.fchk=t.checked?new Set(S.features.map((f,i)=>i)):new Set();rerenderTable()}
  else if(t.dataset.pshow!=null){S.primers[+t.dataset.pshow].show=t.checked;rerenderTable()}
  else if(t.id==='showPrimers'){S.primers.forEach(p=>p.show=t.checked);rerenderTable()}
  else if(t.dataset.pchk!=null){t.checked?S.pchk.add(+t.dataset.pchk):S.pchk.delete(+t.dataset.pchk);rerenderTable()}
  else if(t.id==='pchkall'){S.pchk=t.checked?new Set(S.primers.map((p,i)=>i)):new Set();rerenderTable()}
  else if((t.name==='pexf'||t.name==='pexc')&&S.pexp){S.pexp[t.name==='pexf'?'f':'c']=t.value}
  else if(t.dataset.pcol){t.checked?PCOLS.add(t.dataset.pcol):PCOLS.delete(t.dataset.pcol);rerenderTable()}
  else if(t.id==='showOrfs'||t.id==='showOrfsPop'){S.showOrfs=t.checked;rerenderTable();renderOverview()}
  else if(t.dataset.ofr){t.checked?S.orfFrames.add(t.dataset.ofr):S.orfFrames.delete(t.dataset.ofr);rerenderTable()}
  else if(t.id==='orfMin'||t.id==='orfMinPop'){S.orfMin=+t.value;refresh(S);if(S.selKey.startsWith('o'))resetSel();rerenderTable()}
  else if(t.id==='qmode'){VIEW.qmode=t.value;saveView();$('#q').placeholder=QPH[t.value];runSearch(0)}
  else if(t.id==='vtrans'){VIEW.trans=t.value;if(t.value!=='none')VIEW.lastTrans=t.value;saveView();renderView()}
  else if(t.dataset.rcp!=null){const[i,k]=t.dataset.rcp.split(':'),q=TS.rc_parts[+i];
    if(q){q[k]=k==='doc'?+t.value:k==='k'?(t.value===''?null:+t.value):t.value;TS.mt_tab=String(i);
      if(k==='doc'){q.a='';q.b='';q.k=null}
      if(k==='doc'||k==='a'||k==='b')renderTool();else updateToolOut()}}
  else if(t.dataset.gbp!=null){const[i,k]=t.dataset.gbp.split(':'),q=TS.gb_parts[+i];
    if(q){q[k]=k==='doc'?+t.value:t.value;if(k==='doc'){q.r='all';q.i1='';q.i2=''}
      TS.mt_tab=String(i);
      // un élément annoté est un raccourci : il remplit les bornes, qui restent modifiables
      if(k==='r'&&/^f\d+$/.test(t.value)){const d=docById(q.doc),dl=d.seq.length,f=d.features[+t.value.slice(1)];
        if(f){q.i1=String(f.start+1);q.i2=String((f.start+f.len-1)%dl+1)}q.r='zone'}
      if(k==='doc'||k==='r')renderTool();else{zpaint();updateToolOut()}}}
  else if(t.dataset.ggp!=null){const[i,k]=t.dataset.ggp.split(':'),p=TS.gg_parts[+i];
    if(p){p[k]=k==='doc'?+t.value:t.value;if(k==='doc'){p.r='all';p.i1='';p.i2=''}
      TS.mt_tab=String(i);
      // un élément annoté remplit les bornes, qui restent modifiables
      if(k==='r'&&/^f\d+$/.test(t.value)){const d=docById(p.doc),dl=d.seq.length,f=d.features[+t.value.slice(1)];
        if(f){p.i1=String(f.start+1);p.i2=String((f.start+f.len-1)%dl+1)}p.r='zone'}
      if(k==='doc'||k==='r')renderTool();else updateToolOut()}}
  else if(t.dataset.ggoh!=null){TS.gg_oh[+t.dataset.ggoh]=+t.value;updateToolOut()}
  else if(t.dataset.ggs!=null){const id=+t.dataset.ggs;TS.gg_sim=t.checked?[...TS.gg_sim,id]:TS.gg_sim.filter(x=>x!==id);updateToolOut()}
  else if(t.dataset.crg!=null){const{list,n}=LAST.cr;grShow(list[+t.dataset.crg],n,t.checked)}
  else if(t.id==='crgall'){const{list,n}=LAST.cr;
    if(t.checked){if(!VIEW.showGuides){VIEW.showGuides=true;saveView()}
      mutate(d=>{const have=new Set(d.features.filter(GUIDEY).map(f=>f.start+':'+f.len+':'+f.dir));
        for(const g of list){const f=grFeat(g,n),k=f.start+':'+f.len+':'+f.dir;if(!have.has(k)){have.add(k);d.features.push(f)}}return d},`${list.length} guide${list.length>1?'s':''} affiché${list.length>1?'s':''} sur la carte`)}
    else mutate(d=>({...d,features:d.features.filter(f=>f.type!=='guide_RNA')}),'Guides retirés de la carte')}
  else if(t.dataset.pds!=null){const id=+t.dataset.pds;TS.pd_scan=t.checked?[...(TS.pd_scan||[]),id]:(TS.pd_scan||[]).filter(x=>x!==id);updateToolOut()}
  else if(t.dataset.crs!=null){const id=+t.dataset.crs;TS.cr_scan=t.checked?[...(TS.cr_scan||[]),id]:(TS.cr_scan||[]).filter(x=>x!==id);updateToolOut()}
  else if(t.dataset.fds!=null){const id=+t.dataset.fds;TS.fd_scan=t.checked?[...(TS.fd_scan||[]),id]:(TS.fd_scan||[]).filter(x=>x!==id);updateToolOut()}
  else if(t.dataset.alq!=null){const id=+t.dataset.alq;TS.al_qs=t.checked?[...TS.al_qs,id]:TS.al_qs.filter(x=>x!==id)}
  else if(t.dataset.alm!=null){const id=+t.dataset.alm;TS.al_ms=t.checked?[...TS.al_ms,id]:TS.al_ms.filter(x=>x!==id)}
  else if(t.id==='al-mf'&&t.files[0]){const f=t.files[0];t.value='';if(f.size>5e6)return toast('Fichier trop gros pour un alignement multiple : 5 Mo au plus.');f.text().then(x=>{TS.al_mt=x;renderTool()})}
  else if(t.dataset.alpaste!=null){TS.al_paste=t.checked;renderTool()}
  else if(t.id==='packfile'&&t.files[0]){const f=t.files[0];f.text().then(x=>{try{const c=mergePack(JSON.parse(x));renderTool();toast(`Pack importé : ${c.enzymes} enzymes, ${c.ladders} marqueurs, ${c.sets} jeux, ${c.tables} tables, ${c.features} éléments.`)}catch(e){toast('Pack illisible : '+e.message+'.')}});t.value=''}
  else if(t.dataset.prop!=null&&PROP){PROP.items[+t.dataset.prop].checked=t.checked;const n=PROP.items.filter(i=>i.checked).length,b=$('#propose [data-act="prop-add"]');if(b){b.disabled=!n;b.textContent=`Insérer la sélection (${n})`}}
  else if(t.dataset.meth!=null){S.meth=t.value;refresh(S);renderAll();saveSession();return}
  else if(t.dataset.pref!=null)prefField(t,true);
  else if(t.dataset.k)toolField(t,true);
  else if(t.dataset.lane!=null)laneField(t);
});
document.addEventListener('input',e=>{const t=e.target;if(!S&&!sansDoc())return;
  if(t.dataset.pref!=null){prefField(t,false);return}
  if(t.classList?.contains('sfilt'))return filterSel(t);
  if(t.id==='enzQ'||t.id==='featQ'){S[t.id]=t.value;const el=$('#v-'+TAB);el.innerHTML=TAB==='enz'?viewEnz():viewFeat();markRows();trAll();return}
  if(t.dataset.k&&t.type!=='radio'&&t.tagName!=='SELECT'){toolField(t,false);if(t.id==='nw-seq'||t.id==='nw-name')nwStats()}else if(t.dataset.lane!=null&&t.tagName==='INPUT')laneField(t)});
document.addEventListener('toggle',e=>{if(e.target.id==='impdet'&&S)S.impOpen=e.target.open},true);
function toolField(t,isChange){
  const k=t.dataset.k;TS[k]=t.type==='checkbox'?t.checked:t.value;
  // le curseur de migration affiche sa valeur sans redessiner tout le panneau
  if(k==='gel_run'){const l=$('label[for="gel-run"]');if(l&&l.firstChild)l.firstChild.textContent='Migration : '+fmt(+t.value)+' % '}if(k.startsWith('mu_'))TS.mu_pick=0;if(k==='cr_nuc'||k==='cr_reg'||k==='cr_gc'||k==='cr_win')TS.cr_pick=0;if(k.startsWith('pd_')&&k!=='pd_pick')TS.pd_pick=0;if(k.startsWith('fd_')&&k!=='fd_pick')TS.fd_pick=0;
  if(k==='pd_app'&&PD_APP[t.value]&&t.value!=='custom'){const a=PD_APP[t.value];TS.pd_min=String(a.ampMin);TS.pd_max=String(a.ampMax);TS.pd_tm=String(a.tm)}
  // changer le plasmide ou l'ouverture d'un vecteur ramène sur sa carte
  if(k==='gb_v'||k==='gb_open'||k==='gb_src'||k==='rc_v'||k==='gg_v')TS.mt_tab='v';
  if(k==='gb_meth'&&GIB_PRESETS[t.value]?.ovmin!=null){const g=GIB_PRESETS[t.value];TS.gb_ovmin=String(g.ovmin);TS.gb_ovmax=String(g.ovmax);TS.gb_tmov=String(g.tmov)}
  // la zone choisie dans le menu remplit les deux bornes, qui restent modifiables à la main
  if(k==='gb_z1'||k==='gb_z2'){TS.gb_src='';zpaint()}
  if(k==='gb_i1'||k==='gb_i2')zpaint();
  if(k==='gb_src'&&t.value){const d=docById(TS.gb_v),L=d.seq.length,v=t.value.slice(1),inv=v[0]==='!',w=inv?v.slice(1):v;
    const z=w==='sel'?d.sel:d.features[+String(w).slice(1)];
    if(z){const a=z.start,b=(z.start+z.len-1)%L;
      // « tout sauf » : la zone du vecteur est le complément, qui passe alors par l'origine
      TS.gb_z1=String((inv?(b+1)%L:a)+1);TS.gb_z2=String((inv?cpos(a-1,L):b)+1)}}
  if(k==='pcr_pf'||k==='pcr_pr'){const p=S.primers[+t.value];if(p){const s=k==='pcr_pf'?'f':'r';TS['pcr_'+s]=primerSeqOf(p);TS['pcr_'+s+'n']=p.name}TS[k]='';return renderTool()}
  if(isChange&&t.dataset.rerender!=null){if(k==='al_ref')TS.al_res=null;return renderTool()}
  if(t.dataset.live!=null)updateToolOut();
}
function laneField(t){const[i,k]=t.dataset.lane.split(':');const l=TS.gel_lanes[+i];if(!l)return;
  l[k]=k==='doc'?+t.value:t.value;if(k==='doc'||k==='mode')renderTool();else updateToolOut()}
function bindShell(){
  $('#undo').addEventListener('click',undo);$('#redo').addEventListener('click',redo);
  $('#flip').addEventListener('click',()=>mutate(flipDoc,'Séquence inversée (brin complémentaire)'));
  $('#origin').addEventListener('click',()=>{if(S.sel&&S.circular){const p=S.sel.start;mutate(d=>rotateDoc(d,p),`Origine placée à l’ancienne position ${fmt(p+1)}`)}});
  $('#q').addEventListener('input',()=>runSearch(0));
  $('#q').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();runSearch(e.shiftKey?-1:1)}});
}
$('#seq').addEventListener('pointerdown',e=>{
  if(!e.target.closest('.top,.bot,.rul')||e.button!==0)return;const p=posFromEvent(e);if(p==null)return;
  if(e.shiftKey&&S.sel){extendSel(p,1);e.preventDefault();return}
  drag={a:p};select(p,1,'','',{scroll:false});e.preventDefault();
});
addEventListener('pointermove',e=>{if(!drag)return;const p=posFromEvent(e);if(p==null)return;const a=Math.min(drag.a,p);select(a,Math.max(drag.a,p)-a+1,'','',{scroll:false})});
addEventListener('pointerup',()=>{if(drag){drag=null;renderHeader()}if(pan){panned=pan.moved;pan=null}if(msel){if(msel.moved){panned=true;renderHeader()}msel=null}if(ovd){const d=ovd;ovd=null;if(d.moved){if(d.mode!=='view'&&showsSeq()&&S.sel)scrollSeqTo(S.sel.start)}else if(d.mode==='new'||d.mode==='view')navTo(d.p0)}});
let sraf=0;$('#v-seq').addEventListener('scroll',()=>{if(!sraf)sraf=requestAnimationFrame(()=>{sraf=0;seqWindow();renderOverview()})});
addEventListener('keydown',e=>{
  if(e.key==='Escape'){if(PROP){closePropose();return}hideCtx();if(TOOL&&DIALOGS.has(TOOL)){if(TOOL==='fedit')S.edit=null;TOOL=TAB==='tool'?FRONT:null;renderTool();return}}
  if((e.key==='Enter'||e.key===' ')&&e.target.matches?.('[role="button"]')){e.preventDefault();e.target.click();return}
  if(e.target.closest&&e.target.closest('input,textarea,select'))return;
  const mod=e.metaKey||e.ctrlKey;
  if(e.key==='Escape'&&S?.sel){resetSel();renderSeqEdit();schedule()}
  else if(mod&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo()}
  else if(mod&&/^Digit[1-8]$/.test(e.code)){e.preventDefault();TAB=VIEWS[+e.code.slice(5)-1][0];renderViewTabs();renderView();renderOverview()}
});
// presse-papiers : Ctrl/⌘C et Ctrl/⌘X sur la sélection, Ctrl/⌘V remplace la sélection (ou ouvre un nouveau document)
document.addEventListener('copy',e=>{if(!S?.sel||e.target.closest?.('input,textarea')||String(getSelection()))return;e.preventDefault();if(S.selCut)return askCopy();e.clipboardData.setData('text/plain',region(S.seq,S.sel.start,S.sel.len));toast('Séquence copiée')});
document.addEventListener('cut',e=>{if(!S?.sel||e.target.closest?.('input,textarea')||String(getSelection()))return;e.preventDefault();e.clipboardData.setData('text/plain',region(S.seq,S.sel.start,S.sel.len));act('cut')});
document.addEventListener('paste',e=>{
  if(e.target.closest&&e.target.closest('input,textarea'))return;
  const t=e.clipboardData?.getData('text');if(!t)return;
  if(S?.sel&&!/^\s*(>|LOCUS)/.test(t)){const X=t.toUpperCase().replace(/[\s\d]/g,'');
    if(X&&!/[^ACGTURYSWKMBDHVN]/.test(X)){if(S.sel.start+S.sel.len>S.seq.length)return toast('La sélection traverse l’origine : déplacez d’abord l’origine.');
      const s={...S.sel};mutate(d=>splice(d,s.start,s.len,X.replace(/U/g,'T')),`${fmt(X.length)} pb collées à la place de la sélection`);return select(s.start,X.length,'Séquence collée','')}}
  try{addDoc(parseText(t,'Séquence collée'));toast('Séquence collée ouverte comme nouveau document')}catch(err){toast('Collage ignoré : '+err.message+'.')}
});
function runSearch(step){
  const q=$('#q').value.trim(),info=$('#qinfo'),L=S.seq.length;
  if(!step){S.hits=[];S.hit=0;setQCount(null);
    if(!q){info.textContent='';schedule();return}
    const mm=q.match(/^(\d[\d\s]*)(?:\s*(?:[-–]|\.\.)\s*(\d[\d\s]*))?$/);
    if(mm){const a=+mm[1].replace(/\s/g,''),b=mm[2]?+mm[2].replace(/\s/g,''):a;
      if(a<1||a>L||b<1||b>L){info.textContent=`Positions entre 1 et ${fmt(L)}.`;schedule();return}
      info.textContent='';return select(a-1,clen(a,b,L)+1,'Positions '+fmt(a)+(b!==a?'–'+fmt(b):''),'')}
    const en=S.sites.find(x=>x.name.toLowerCase()===q.toLowerCase());
    if(en)S.hits=en.sites.map(s=>({start:s.start,len:en.site.length,strand:s.strand,label:en.name}));
    else if(VIEW.qmode==='aa'){const p=q.toUpperCase().replace(/[^A-Z*]/g,'');
      if(p.length<2){info.textContent='Au moins 2 acides aminés (code à une lettre ; X = n’importe lequel, * = stop).';schedule();return}
      S.hits=findProtein(S.seq,S.circular,p).map(h=>({...h,label:'Protéine '+trunc(p,20)}))}
    else{const p=q.toUpperCase().replace(/[^A-Z]/g,'').replace(/U/g,'T');
      if(p.length<3||/[^ACGTRYSWKMBDHVN]/.test(p)){info.textContent=`Au moins 3 bases (ACGT${VIEW.qmode==='rna'?'U':''} ou IUPAC), un nom d’enzyme ou des positions. Pour une protéine, choisissez « Protéine » à gauche.`;schedule();return}
      S.hits=findAll(S.seq,p,S.circular).map(s=>({start:s,len:p.length,strand:1}));
      const rc=revcomp(p);if(rc!==p)S.hits.push(...findAll(S.seq,rc,S.circular).map(s=>({start:s,len:p.length,strand:-1})));
      S.hits.sort((a,b)=>a.start-b.start);
      // pas de correspondance exacte pour une longue séquence : la région la plus proche (alignement local, deux brins)
      if(!S.hits.length&&p.length>=30){let a;try{a=alignTo(S.seq,S.circular,p)}catch(err){info.textContent=err.message;schedule();return}
        if(a.identity>=.8&&a.qEnd-a.qStart>=.8*p.length)S.hits=[{start:a.refStart,len:a.len,strand:a.strand,label:`Séquence proche (${pct(a.identity)})`,near:a}]}}
  }else if(S.hits.length)S.hit=(S.hit+step+S.hits.length)%S.hits.length;
  if(!S.hits.length){info.textContent='Aucun résultat.';if(!step)setQCount(0);schedule();return}
  setQCount(S.hits.length);
  const h=S.hits[S.hit];if(h.near){const n=h.near.diffs.length;info.textContent=`Pas de correspondance exacte · région la plus proche : ${pct(h.near.identity)} d’identité sur ${fmt(h.len)} pb, ${n} différence${n>1?'s':''}, brin ${h.strand>0?'+':'−'}`;return select(h.start,h.len,h.label,'')}
  info.textContent=`${S.hits.length} résultat${S.hits.length>1?'s':''} · ${S.hit+1}/${S.hits.length}, brin ${h.strand>0?'+':'−'}${S.hits.length>1?' · Entrée : suivant':''}`;
  select(h.start,h.len,h.label||'Recherche','');
}
function openFile(f){
  if(f.size>50e6){toast(`« ${f.name} » dépasse 50 Mo : trop gros pour ce visualiseur.`);return}
  f.arrayBuffer().then(b=>{const bytes=new Uint8Array(b),textLike=/\.(fasta|fa|faa|fna|seq|txt)$/i.test(f.name);let d;
    if(textLike){const info=classifyImport(new TextDecoder().decode(bytes),f.name);
      if(info.kind==='protein'){LAST.imp={...info,bank:'',raw:''};TOOL='bank';renderTool();toast(PROT_MSG);return}}
    try{d=addDoc(parseAny(bytes,f.name,true))}
    catch(err){const info=classifyImport(new TextDecoder().decode(bytes),f.name);
      if(info.kind==='protein'){LAST.imp={...info,bank:'',raw:''};TOOL='bank';renderTool();toast(PROT_MSG);return}
      throw err}
    autoAnnotate(d);if(TOOL==='aln'&&d.id!==+TS.al_ref){TS.al_qs.push(d.id);renderTool()}toast(`« ${f.name} » ouvert`)}).catch(err=>toast(`Impossible de lire « ${f.name} » : ${err.message}.`));
}
const inSel=p=>S.sel&&segs(S.sel.start,S.sel.len,S.seq.length).some(([a,b])=>p>=a&&p<b);
document.addEventListener('contextmenu',e=>{
  if(!S||!e.target.closest?.('#seq,#map,#v-feat,#v-primers,#v-orf'))return;e.preventDefault();hideTip();
  S.ctxP=null;S.ctxF=null;const pe=e.target.closest('[data-p],[data-pr]');
  if(pe){const i=+(pe.dataset.p??pe.dataset.pr),p=S.primers[i];if(p){S.ctxP=i;if(S.selKey!=='p'+i)select(p.start,p.len,p.name,'p'+i,{scroll:false})}requestAnimationFrame(()=>requestAnimationFrame(()=>showCtx(e.clientX,e.clientY)));return}
  const fe=e.target.closest('[data-f],[data-fr]');
  if(e.target.closest('#seq .top,#seq .bot')){const p=posFromEvent(e);if(p!=null&&!inSel(p))select(p,1,'','',{scroll:false})}
  else if(fe){const i=+(fe.dataset.f??fe.dataset.fr),f=S.features[i];if(f)S.ctxF=i;if(f&&S.selKey!=='f'+i)select(f.start,f.len,f.name,'f'+i,{cds:f.type==='CDS',dir:f.dir,scroll:false})}
  requestAnimationFrame(()=>requestAnimationFrame(()=>showCtx(e.clientX,e.clientY)));
});
addEventListener('scroll',hideCtx,true);
const mapEl=$('#map');
mapEl.addEventListener('wheel',e=>{if(!S||!(e.ctrlKey||e.metaKey))return;e.preventDefault();zoomAt(Math.exp(-e.deltaY*.01),svgPt(e))},{passive:false});
mapEl.addEventListener('dblclick',e=>{if(!S)return;const fe=e.target.closest('[data-f]');if(fe){const f=S.features[+fe.dataset.f];goSeq(f.start);return}if(!e.target.closest('[data-e],[data-p],[data-o]'))zoomAt(2,svgPt(e))});
let msel=null,ovd=null;
// glisser sur le squelette ou les éléments : sélection (répercutée sur la séquence) ; ailleurs, une fois zoomé : déplacement
mapEl.addEventListener('pointerdown',e=>{panned=false;if(!S||e.button!==0)return;const sp=mapPos(svgPt(e));
  if(sp!=null){if(e.shiftKey&&S.sel){extendSel(sp,1);return}msel={p0:sp,last:sp,tot:0,x:e.clientX,y:e.clientY,moved:false};return}
  if(S.zoom.k<=1)return;pan={x:e.clientX,y:e.clientY,zx:S.zoom.x,zy:S.zoom.y,moved:false}});
addEventListener('pointermove',e=>{if(!msel)return;if(Math.abs(e.clientX-msel.x)+Math.abs(e.clientY-msel.y)>4)msel.moved=true;if(!msel.moved)return;
  const p=mapPos(svgPt(e));if(p==null)return;const L=S.seq.length;
  if(S.mapGeom.type==='c'){let d=p-msel.last;if(d>L/2)d-=L;if(d<-L/2)d+=L;msel.tot+=d;msel.last=p;const t=msel.tot;select(t>=0?msel.p0:msel.p0+t,Math.abs(t)+1,'','',{scroll:false})}
  else select(Math.min(msel.p0,p),Math.abs(p-msel.p0)+1,'','',{scroll:false});
  if(showsSeq())scrollSeqTo(p)});
const ovEl=$('#overview'),ovPos=e=>{const r=ovEl.getBoundingClientRect();if(!r.width)return 0;return Math.max(0,Math.min(S.seq.length-1,Math.round((e.clientX-r.left-r.width*.008)/(r.width*.984)*S.seq.length)))};
function ovWindow(){if(showsSeq()&&S.seqWin)return S.seqWin;const g=S.mapGeom,z=S.zoom,L=S.seq.length;
  if(showsMap()&&z.k>1&&g?.type==='l')return[Math.max(0,(z.x-g.x0)/(g.x1-g.x0)*L),Math.min(L,(z.x+S.mapW/z.k-g.x0)/(g.x1-g.x0)*L)];return null}
// sur la barre : bords de la sélection = redimensionner, intérieur = déplacer, cadre de la vue = faire défiler, ailleurs = nouvelle sélection
function ovHit(p){const L=S.seq.length,tol=Math.max(2,L*.008);
  if(S.sel&&S.sel.start+S.sel.len<=L){const a=S.sel.start,b=a+S.sel.len;if(Math.abs(p-a)<=tol)return'resL';if(Math.abs(p-b)<=tol)return'resR';if(p>a&&p<b)return'move'}
  const w=ovWindow();return w&&p>=w[0]&&p<=w[1]?'view':'new'}
ovEl.addEventListener('pointerdown',e=>{if(!S||e.button!==0)return;const p=ovPos(e);ovd={p0:p,x:e.clientX,moved:false,mode:ovHit(p),s0:S.sel?{...S.sel}:null,lab:S.selLabel,key:S.selKey,w0:ovWindow()};e.preventDefault()});
ovEl.addEventListener('pointermove',e=>{if(ovd||!S)return;const m=ovHit(ovPos(e));ovEl.style.cursor=m==='resL'||m==='resR'?'ew-resize':m==='move'||m==='view'?'grab':'pointer'});
addEventListener('pointermove',e=>{if(!ovd)return;if(Math.abs(e.clientX-ovd.x)>3)ovd.moved=true;if(!ovd.moved)return;const p=ovPos(e),L=S.seq.length,dp=p-ovd.p0,s0=ovd.s0;
  if(ovd.mode==='move'){const st=Math.max(0,Math.min(L-s0.len,s0.start+dp));select(st,s0.len,ovd.lab,'',{scroll:false});if(showsSeq())scrollSeqTo(st)}
  else if(ovd.mode==='resL'){const b=s0.start+s0.len,a=Math.max(0,Math.min(b-1,p));select(a,b-a,'','',{scroll:false})}
  else if(ovd.mode==='resR'){const a=s0.start,b=Math.max(a+1,Math.min(L,p+1));select(a,b-a,'','',{scroll:false})}
  else if(ovd.mode==='view'){const w=ovd.w0;if(showsSeq())scrollSeqTo(Math.max(0,Math.round(w[0]+dp)));else panMapTo((w[0]+w[1])/2+dp)}
  else select(Math.min(ovd.p0,p),Math.abs(p-ovd.p0)+1,'','',{scroll:false})});
// séparateur entre carte et séquence
const spl=$('#splitter');let spd=null;
spl.addEventListener('pointerdown',e=>{spd=true;spl.classList.add('on');e.preventDefault()});
addEventListener('pointermove',e=>{if(!spd)return;const st=$('.stage').getBoundingClientRect(),rail=$('#rail').getBoundingClientRect().width||0,w=st.width-rail;if(!w)return;
  const pc=Math.max(20,Math.min(80,(e.clientX-st.left-rail)/w*100));$('.stage').style.setProperty('--mapw',pc.toFixed(1)+'%')});
addEventListener('pointerup',()=>{if(spd){spd=null;spl.classList.remove('on');renderSeq()}});
addEventListener('pointermove',e=>{if(!pan)return;const c=mapEl.getScreenCTM?.(),dx=e.clientX-pan.x,dy=e.clientY-pan.y;
  if(Math.abs(dx)+Math.abs(dy)>4)pan.moved=true;if(!pan.moved||!c||!c.a)return;S.zoom.x=pan.zx-dx/c.a;S.zoom.y=pan.zy-dy/c.d;zoomRedraw()});
let depth=0;
addEventListener('dragenter',e=>{if([...(e.dataTransfer?.types||[])].includes('Files')){depth++;$('#drop').hidden=false}});
addEventListener('dragleave',()=>{if(--depth<=0){depth=0;$('#drop').hidden=true}});
addEventListener('dragover',e=>e.preventDefault());
addEventListener('drop',e=>{e.preventDefault();depth=0;$('#drop').hidden=true;[...(e.dataTransfer?.files||[])].forEach(openFile)});
let lastW=0;new ResizeObserver(()=>{const w=$('#v-seq').clientWidth;if(S&&showsSeq()&&Math.abs(w-lastW)>8){lastW=w;renderSeq()}}).observe($('#v-seq'));
// fiche d'enzyme : site réel, points de coupure, extrémités après coupure, enzymes apparentées
const ohOf=e=>{const n=e.site.length,a=Math.min(e.c,e.c2),b=Math.max(e.c,e.c2);return a>=0&&b<=n&&a<b?e.site.slice(a,b):null};
const PROB={A:.25,C:.25,G:.25,T:.25,R:.5,Y:.5,S:.5,W:.5,K:.5,M:.5,B:.75,D:.75,H:.75,V:.75,N:1};
function enzCard(name){
  const e=S.sites.find(x=>x.name===name);if(!e)return'';
  const n=e.site.length,d=e.c2-e.c,s=e.sites[0],w=Math.max(4,e.c-n+2,e.c2-n+2),fwd=!s||s.strand>0,t=(fwd?e.c:n-e.c2)+w,b=t+d;
  const top=s?region(S.seq,s.start-w,n+2*w):'N'.repeat(w)+e.site+'N'.repeat(w),bot=complement(top);
  const line=(str,cut,other)=>{let o='';for(let i=0;i<=str.length;i++){if(i===cut)o+='<span class="cutm">|</span>';else if(i===other)o+=' ';if(i<str.length)o+=i>=w&&i<w+n?`<b class="${i<cut?'cl':'cr'}">${str[i]}</b>`:`<span class="${i<cut?'cl':'cr'}" style="opacity:.6">${str[i]}</span>`}return o};
  const m=Math.min(t,b),Lw=Math.max(t,b),gap='    ';
  const after=`5′ <span class="cl">${top.slice(0,t)}</span>${' '.repeat(Lw-t)}${gap}${' '.repeat(t-m)}<span class="cr">${top.slice(t)}</span> 3′\n3′ <span class="cl">${bot.slice(0,b)}</span>${' '.repeat(Lw-b)}${gap}${' '.repeat(b-m)}<span class="cr">${bot.slice(b)}</span> 5′`;
  const oh=ohOf(e),ends=d>0?`5′ sortantes${oh?' '+oh:''} (${d} nt)`:d<0?`3′ sortantes${oh?' '+oh:''} (${-d} nt)`:'franches';
  const sp=Math.round(1/[...e.site].reduce((q,c)=>q*(PROB[c]||1),1)/(e.pal?1:2));
  const iso=ENZYMES.filter(x=>x.name!==e.name&&x.site===e.site&&x.c===e.c&&x.c2===e.c2).map(x=>x.name);
  const neo=ENZYMES.filter(x=>x.name!==e.name&&x.site===e.site&&(x.c!==e.c||x.c2!==e.c2)).map(x=>x.name);
  const cmp=oh&&!/[^ACGT]/.test(oh)?ENZYMES.filter(x=>x.site!==e.site&&ohOf(x)===oh&&Math.sign(x.c2-x.c)===Math.sign(d)).map(x=>x.name):[];
  const iis=e.c>n||e.c2>n||e.c<0||e.c2<0;
  return`<b class="enzn">${esc(e.name)}</b> <span class="muted">${esc(siteTxt(e))} · ${n} pb · ${e.pal?'palindrome':'non palindromique (lu sur les deux brins)'}${e.user?' · importée':''}</span>
  <div class="lbl" style="margin-top:6px">${s?`Site à ${fmt(s.start+1)} dans cette séquence`:'Site de reconnaissance'} et points de coupure</div><pre>5′ ${line(top,t,b)} 3′\n3′ ${line(bot,b,t)} 5′</pre>
  <div class="lbl">Après coupure</div><pre>${after}</pre>
  <ul><li>Extrémités ${ends}${iis?' · type IIS : coupe en dehors du site, utile pour le Golden Gate':''}</li>
  <li>${e.sites.length?`${e.sites.length} site${e.sites.length>1?'s':''} dans cette séquence : coupure après ${e.sites.slice(0,6).map(posTxt).join(', ')}${e.sites.length>6?'…':''}`:'Ne coupe pas cette séquence'}</li>
  <li>Fréquence attendue au hasard : 1 site toutes les ${fmt(sp)} pb</li>
  ${iso.length?`<li>Isoschizomères (même site, même coupure) : ${esc(iso.join(', '))}</li>`:''}${neo.length?`<li>Même site, coupure différente : ${esc(neo.join(', '))}</li>`:''}${cmp.length?`<li>Extrémités compatibles, ligation possible avec : ${esc(cmp.join(', '))}</li>`:''}${d===0?'<li>Bouts francs : ligation possible avec toute autre extrémité franche</li>':''}</ul><div class="muted">Maj + clic sur un autre site : sélectionner tout ce qui se trouve entre les deux</div>`;
}
const tipEl=$('#tip');let tipT=0,tipFor=null;
function showTip(el){const html=el.dataset.tip!=null?esc(el.dataset.tip):el.dataset.ps!=null&&S?structCard(el.dataset.ps):el.dataset.e&&S?enzCard(el.dataset.e):el.dataset.p!=null&&S?primerCard(+el.dataset.p):'';if(!html)return;
  tipEl.innerHTML=html;tipEl.hidden=false;const r=el.getBoundingClientRect(),w=tipEl.offsetWidth,hh=tipEl.offsetHeight;let x=r.left,y=r.bottom+6;
  if(x+w>innerWidth-8)x=innerWidth-w-8;if(y+hh>innerHeight-8)y=r.top-hh-6;tipEl.style.left=Math.max(8,x)+'px';tipEl.style.top=Math.max(8,y)+'px'}
function primerCard(i){
  const p=S.primers[i];if(!p)return'';const ps=primerSeqOf(p),lay=primerLayout(S.seq,p),mm=lay?lay.filter(q=>q.mm&&!q.tail).length:0,tail=Math.max(0,ps.length-p.len),st=primerStats(ps,Math.min(p.len,ps.length));
  return`<b style="color:${p.color?col(p.color):'var(--primer)'}">${esc(p.name)}</b> <span class="muted">${p.dir>0?'brin +':'brin −'} · ${range1(p.start,p.len)}</span><pre>5′-${tail?`<span class="muted">${ps.slice(0,tail).toLowerCase()}</span>`:''}${ps.slice(tail)}-3′</pre>
  <ul><li>${st.len} nt · GC ${pct(st.gc)} · Tm ${n1(st.tm)} °C${tail?` · Tm hybridée ${n1(st.tmA)} °C`:''}</li><li>Pince GC ${st.clamp}/5 · épingle ${st.hairpin} nt · dimère 3′ ${st.dimer3} nt · auto-dimère ${st.dimer} nt</li>
  <li>${mm?`${mm} base${mm>1?'s':''} non appariée${mm>1?'s':''} sur la matrice`:'Appariement parfait sur le site'}${tail?` · queue 5′ de ${tail} nt`:''}</li><li>Masse ${fmt(st.mw)} g/mol</li>${p.desc?`<li>${esc(p.desc)}</li>`:''}</ul><div class="muted">Double-clic pour voir ou modifier l’amorce</div>`;
}
const hideTip=()=>{clearTimeout(tipT);tipEl.hidden=true;tipFor=null};
document.addEventListener('mouseover',e=>{const el=e.target.closest?.('[data-tip],[data-ps],[data-e],[data-p],[title]');
  // le titre natif devient une bulle immédiate et lisible ; on le retire pour éviter le double affichage
  if(el&&el.hasAttribute('title')){const t=el.getAttribute('title');el.removeAttribute('title');if(el.dataset.tip==null&&!el.dataset.e&&el.dataset.p==null&&t)el.dataset.tip=t}
  const he=el?.dataset.e||null;if(S&&he!==(S.hoverEnz||null)){S.hoverEnz=he;schedule()}
  if(el===tipFor)return;clearTimeout(tipT);tipFor=el;if(!el){tipEl.hidden=true;return}tipT=setTimeout(()=>showTip(el),el.dataset.tip!=null?200:350)});
document.addEventListener('focusin',e=>{const el=e.target.closest?.('[data-tip],[data-ps]');if(el){tipFor=el;showTip(el)}});
document.addEventListener('focusout',e=>{if(e.target.closest?.('[data-tip],[data-ps]'))hideTip()});
addEventListener('pointerdown',hideTip,true);addEventListener('scroll',hideTip,true);
// marqueurs et enzymes importés, gardés dans ce navigateur
const LADKEY='atelier-plasmide.marqueurs',ENZKEY='atelier-plasmide.enzymes';
const MEM={},loadList=k=>{if(MEM[k])return MEM[k];try{const v=JSON.parse(localStorage.getItem(k));if(Array.isArray(v))return MEM[k]=v}catch{}return MEM[k]=[]};
const saveList=(k,v)=>{MEM[k]=v;try{v.length?localStorage.setItem(k,JSON.stringify(v)):localStorage.removeItem(k);return true}catch{return false}};
const ladders=()=>{const o={...LADDERS};loadList(LADKEY).forEach((l,i)=>o['u'+i]={...l,name:l.name+' (importé)'});return o};
function importLadder(txt,fname){try{const l=parseLadder(txt,fname);const v=loadList(LADKEY);v.push(l);const ok=saveList(LADKEY,v);TS.gel_ladder='u'+(v.length-1);renderTool();toast(`Marqueur « ${l.name} » ajouté (${l.bands.length} bandes)${ok?'':' pour cette session seulement'}`)}catch(e){toast('Import impossible : '+e.message+'.')}}
function importEnzymes(txt){const{out,bad}=parseEnzymes(txt);if(!out.length)return toast('Aucune enzyme reconnue. Format : une ligne par enzyme, « nom, site » avec ^ au point de coupure (ex. EcoRI, G^AATTC) ou « nom, site(n/m) ».');
  const{n,skipped}=addEnzymes(out);const keep=loadList(ENZKEY).filter(x=>!out.some(y=>y.name.toLowerCase()===x.name.toLowerCase()));saveList(ENZKEY,[...keep,...out.filter(x=>!skipped.includes(x.name))]);
  DOCS.forEach(refresh);renderAll();toast(`${n} enzyme${n>1?'s':''} ajoutée${n>1?'s':''}${skipped.length?` · déjà dans la liste : ${skipped.join(', ')}`:''}${bad.length?` · ${bad.length} ligne(s) non comprise(s)`:''}`)}
addEnzymes(loadList(ENZKEY));
prefLoad();pushTm();applyAppearance();buildToolbar();bindShell();
if(!restoreSession())renderAll();
if(PREF.packAuto&&PREF.packUrl)syncPack(true);
if(PREF.libAuto&&PREF.libUrl)syncLib(true);
