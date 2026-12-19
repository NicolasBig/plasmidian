/* ---------- Actions ---------- */
function openFeatureForm(i){
  const L=S.seq.length;
  if(i>=0){const f=S.features[i];if(!f)return;S.edit={i,name:f.name,type:f.type,dir:f.dir,color:f.color,s:f.start+1,e:(f.start+f.len-1)%L+1}}
  else{if(!S.sel)return;S.edit={i:-1,name:S.selLabel&&!S.selKey.startsWith('f')?S.selLabel:'Nouvel élément',type:'misc_feature',dir:1,color:'#7fb2e5',s:S.sel.start+1,e:(S.sel.start+S.sel.len-1)%L+1}}
  TOOL='fedit';renderTool();$('#f-name')?.focus();
}
function armDestructive(el){
  document.querySelectorAll('[data-armed]').forEach(x=>{if(x!==el){delete x.dataset.armed;x.classList.remove('danger')}});
  if(el.dataset.armed){delete el.dataset.armed;el.classList.remove('danger');return true}
  el.dataset.armed='1';el.classList.add('danger');
  clearTimeout(armDestructive.h);
  armDestructive.h=setTimeout(()=>{if(document.contains(el)){delete el.dataset.armed;el.classList.remove('danger')}},4000);
  toast('Cliquez à nouveau pour confirmer.');
  return false;
}
function act(a,el){
  if(!S&&!['open-file','write-seq','closetool','aln-vide'].includes(a)&&!(sansDoc()&&/^(aln|ma|tool)-/.test(a)))return toast('Ouvrez un fichier ou écrivez une séquence pour commencer.');
  if(el&&el.dataset&&el.dataset.confirm!=null&&!el.disabled&&!armDestructive(el))return;
  const sub=S?.sel?region(S.seq,S.sel.start,S.sel.len):'',L=S?.seq.length||0,safe=n=>n.replace(/[\\/:*?"<>|]+/g,'_');
  switch(a){
  case'copy':if(!S.sel)return toast('Sélectionnez d’abord une région.');if(S.selCut)return askCopy();return copyText(sub,'Séquence');
  case'pexp':S.pexp={f:'txt',c:'min'};return rerenderTable();
  case'pexp-close':S.pexp=null;return rerenderTable();
  case'pexp-save':case'pexp-copy':{const idx=[...S.pchk].filter(i=>i<S.primers.length).sort((x,y)=>x-y);if(!idx.length)return toast('Cochez d’abord des amorces dans la première colonne.');
    const csv=S.pexp?.f==='csv',txt=primerTable(idx,S.pexp?.c==='all',csv?';':'\t'),what=`${idx.length} amorce${idx.length>1?'s':''}`;
    return a==='pexp-copy'?copyText(txt,what):saveFile(`${safe(S.name)} amorces.${csv?'csv':'txt'}`,(csv?'﻿':'')+txt)}
  case'copy-all':return copyText(sub,'Séquence');
  case'copy-rc':{if(!S.sel)return toast('Sélectionnez d’abord une région.');return copyText(revcomp(sub),'Brin complémentaire (5′→3′ entre guillemets)')}
  case'copy-c':{if(!S.sel)return toast('Sélectionnez d’abord une région.');return copyText(complement(sub),'Brin complémentaire (3′→5′)')}
  case'copy-aa':case'copy-aa-':{if(!S.sel)return toast('Sélectionnez d’abord une région.');const aa=translate(a==='copy-aa'?sub:revcomp(sub));
    if(!aa)return toast('Trois bases au minimum pour traduire.');return copyText(aa,`Protéine (brin ${a==='copy-aa'?'+':'−'})`)}
  case'copy-fa':{if(!S.sel)return toast('Sélectionnez d’abord une région.');
    return copyText(`>${safe(S.name)}${S.selLabel?' '+safe(S.selLabel):''} ${fmt(S.sel.start+1)}-${fmt(S.sel.start+S.sel.len)}\n${sub.replace(/(.{60})/g,'$1\n')}\n`,'Séquence en FASTA')}
  case'copy-frag':{const c=S.selCut;if(!c)return;return copyText(region(S.seq,c.a.t,c.b.t-c.a.t),`Fragment ${c.a.name}–${c.b.name}`)}
  case'rc':return copyText(revcomp(sub),'Rev. comp.');
  case'cut':{if(!S.sel)return toast('Sélectionnez d’abord une région.');if(S.sel.start+S.sel.len>L)return toast('La sélection traverse l’origine : déplacez d’abord l’origine.');
    const s={...S.sel};navigator.clipboard?.writeText(sub).catch(()=>{});try{return mutate(d=>splice(d,s.start,s.len,''),`${fmt(s.len)} pb coupées`)}catch(err){return toast(err.message)}}
  case'tr1':case'tr-1':{if(!S.sel)return;const dir=a==='tr1'?1:-1;S.prot={dir,aa:translate(dir>0?sub:revcomp(sub))};return renderProt()}
  case'copyprot':return copyText(S.prot.aa,S.prot.raw?'Texte':'Protéine');
  case'closeprot':S.prot=null;return renderProt();
  case'clear':resetSel();renderSeqEdit();return schedule();
  case'gotoseq':return S.sel&&goSeq(S.sel.start);
  case'save-menu':return toggleSaveMenu();
  case'closetool':if(S&&TOOL==='fedit')S.edit=null;if(S&&TOOL==='pedit')S.pedit=null;TOOL=TAB==='tool'?FRONT:null;return renderTool();
  case'fadd':return openFeatureForm(-1);
  case'fedit':return openFeatureForm(el.dataset.fi!=null?+el.dataset.fi:+S.selKey.slice(1));
  case'fdel':{const i=S.edit.i;S.edit=null;TOOL=null;return mutate(d=>{d.features.splice(i,1);return d},'Élément supprimé')}
  case'fdelchk':{const ks=new Set(S.fchk);return mutate(d=>({...d,features:d.features.filter((f,i)=>!ks.has(i))}),`${ks.size} élément${ks.size>1?'s':''} supprimé${ks.size>1?'s':''}`)}
  case'impdoc':{const src=docById($('#impdoc').value);S.impOpen=true;
    const add=annotateFrom(S,src.features.map(f=>({name:f.name,type:f.type,color:f.color,seq:featureSeq(src,f),dir:f.dir?1:0})));
    if(!add.length){rerenderTable();return toast(`Aucun élément de « ${src.name} » retrouvé dans cette séquence.`)}
    return mutate(d=>({...d,features:[...d.features,...add]}),`${add.length} élément${add.length>1?'s':''} importé${add.length>1?'s':''} depuis « ${src.name} »`)}
  case'detect':{S.impOpen=true;const add=annotateFrom(S,libEntries());if(!add.length){rerenderTable();return toast('Aucun élément de la bibliothèque retrouvé.')}
    rerenderTable();return proposeAnnot(S,add)}
  case'prop-add':{if(!PROP)return;const doc=docById(PROP.docId),sel=PROP.items.filter(i=>i.checked);if(!sel.length)return toast('Rien de coché : choisissez des éléments, ou « Ignorer ».');
    closePropose();if(doc!==S)activate(doc);return mutate(d=>({...d,features:[...d.features,...sel.map(({checked,...f})=>f)]}),`${sel.length} élément${sel.length>1?'s':''} inséré${sel.length>1?'s':''} depuis la base de signatures`)}
  case'prop-all':if(PROP){PROP.items.forEach(i=>i.checked=true);return renderPropose()}break;
  case'prop-none':if(PROP){PROP.items.forEach(i=>i.checked=false);return renderPropose()}break;
  case'prop-close':closePropose();return;
  case'prop-go':{if(!PROP)return;const f=PROP.items[+el.dataset.pi],doc=docById(PROP.docId);closePropose();if(doc&&doc!==S)activate(doc);TAB='seq';renderViewTabs();renderView();select(f.start,f.len,f.name,'',{cds:f.type==='CDS',dir:f.dir});scrollSeqTo(f.start);return}
  case'libadd':{const lib=libLoad(),have=new Set(lib.map(x=>x.seq));let n=0;
    for(const f of S.features){if(f.len<15)continue;const s=featureSeq(S,f);if(have.has(s))continue;have.add(s);lib.push({name:f.name,type:f.type,color:f.color,seq:s,dir:f.dir?1:0,source:'ajouté depuis « '+S.name+' »'});n++}
    S.impOpen=true;rerenderTable();return toast(libSave(lib)?`${n} élément${n>1?'s':''} ajouté${n>1?'s':''} à la bibliothèque`:'Stockage du navigateur indisponible : bibliothèque non enregistrée.')}
  case'libclear':S.impOpen=true;libSave(null);rerenderTable();return toast('Bibliothèque remise à zéro');
  case'orf2cds':{const i=+el.dataset.oi,o=S.orfs[i];return mutate(d=>({...d,features:[...d.features,{name:`ORF ${i+1} (${fmt(o.len/3-1)} aa)`,type:'CDS',start:o.start,len:o.len,dir:o.dir,color:typeColor('CDS')}]}),'ORF ajouté comme CDS')}
  case'histgo':{const k=+el.dataset.hk;let n=0;while(S.hist.length>k&&undoStep())n++;resetSel();refresh(S);renderAll();return toast(`${n} modification${n>1?'s':''} annulée${n>1?'s':''}`)}
  case'digest2gel':TS.gel_lanes=[{doc:S.id,mode:'uncut',enz:''},{doc:S.id,mode:'cut',enz:[...S.digest].join(' ')}];TOOL='gel';return renderTool();
  case'zz':{const k=el.dataset.zk,z=(TS.zz[k]||1);
    TS.zz[k]=el.dataset.zd==='fit'?1:el.dataset.zd==='in'?Math.min(256,z*2):Math.max(1,z/2);
    return renderTool()}
  case'mttab':TS.mt_tab=el.dataset.mttab;return renderTool();
  case'tm-preset':{const c=TM_PRESETS[el.dataset.tmp][1];
    PREF.tmMono=c.mono;PREF.tmMg=c.mg;PREF.tmDntp=c.dntp;PREF.tmOligo=c.oligo;prefSave();pushTm();
    for(const d of DOCS)refresh(d);renderAll();return toast(`Conditions de Tm : ${tmPresetNom(el.dataset.tmp)}`)}
  case'journal':{const j=$('#journal'),b=$('#journalbtn');j.hidden=!j.hidden;b.setAttribute('aria-expanded',String(!j.hidden));if(!j.hidden)renderJournal();return}
  case'journal-clear':JOURNAL.length=0;renderJournal();{const b=$('#journalbtn');if(b)b.textContent='Messages'}return;
  case'tool-tab':{const k=el.dataset.k;if(!WORK.includes(k))WORK.push(k);TOOL=k;FRONT=k;TAB='tool';
    renderTool();renderDocTabs();renderViewTabs();renderView();return}
  case'tool-close':{const k=el.dataset.k;WORK=WORK.filter(x=>x!==k);
    if(FRONT===k)FRONT=WORK[WORK.length-1]||null;
    if(TOOL===k)TOOL=FRONT;
    if(!FRONT){$('#v-tool').innerHTML='';if(TAB==='tool')TAB='map'}
    renderTool();renderDocTabs();renderViewTabs();renderView();return}
  case'cltab':TS.cl_tab=el.dataset.cltab;return renderTool();
  case'rc-add':TS.rc_parts.push({doc:S.id,a:'',b:'',k:null,or:'auto'});return renderTool();
  case'rc-del':if(TS.rc_parts.length>1)TS.rc_parts.splice(+el.dataset.i,1);return renderTool();
  case'gb-seq':{const q=TS.gb_parts[+el.dataset.i],d=docById(q.doc);if(!d)return;
    TOOL=null;activate(d);TAB='seq';renderViewTabs();renderView();renderTool();
    return toast('Sélectionnez la zone dans la séquence, puis rouvrez Clonage et cliquez « Prendre la sélection »',5000)}
  case'gb-take':{const q=TS.gb_parts[+el.dataset.i],d=docById(q.doc);if(!d||!d.sel)return;
    const dl=d.seq.length;q.i1=String(d.sel.start+1);q.i2=String((d.sel.start+d.sel.len-1)%dl+1);q.r='zone';
    renderTool();return toast(`Zone ${range1(d.sel.start,d.sel.len,dl)} prise pour le fragment ${+el.dataset.i+1}`)}
  case'gbv-seq':{const d=docById(TS.gb_v);if(!d)return;
    TOOL=null;activate(d);TAB='seq';renderViewTabs();renderView();renderTool();
    return toast('Sélectionnez la zone dans la séquence, puis rouvrez Clonage et cliquez « Prendre la sélection »',5000)}
  case'gbv-take':{const d=docById(TS.gb_v);if(!d||!d.sel)return;
    const dl=d.seq.length;TS.gb_z1=String(d.sel.start+1);TS.gb_z2=String((d.sel.start+d.sel.len-1)%dl+1);TS.gb_src='';
    renderTool();return toast(`Zone ${range1(d.sel.start,d.sel.len,dl)} prise pour le vecteur`)}
  case'gb-add':TS.gb_parts.push({doc:S.id,r:'all',flip:'0',i1:'',i2:''});return renderTool();
  case'gb-del':if(TS.gb_parts.length>1)TS.gb_parts.splice(+el.dataset.i,1);return renderTool();
  case'gg-add':TS.gg_parts.push({doc:S.id,r:'all',flip:'0'});return renderTool();
  case'gg-del':TS.gg_parts.splice(+el.dataset.li,1);return renderTool();
  case'gg-copy':return copyText(LAST.gg.g.list.map(p=>`>${p.name.replace(/ /g,'_')}\n${p.seq}\n`).join(''),'Amorces');
  case'gg-make':return addDoc(PROD.gg());
  case'gg-pcr':{const{g,e,parts}=LAST.gg,ids=g.amplicons.map((a,i)=>addDoc({origin:{text:`PCR de la partie ${i+1} sur « ${parts[i].doc.name} » avec ${a.primers[0].name} et ${a.primers[1].name} : ${fmt(a.seq.length)} pb, sites ${e.name} ajoutés aux deux bouts (extrémités ${g.ohs[i]} et ${g.ohs[i+1]}).`,parents:[parentOf(parts[i].doc)]},name:a.name,seq:a.seq,circular:false,features:a.features,primers:a.primers.map(x=>({...x}))}).id);
    TS.gg_sim=ids;TS.gg_mode='sim';renderTool();return toast(`${ids.length} produit${ids.length>1?'s':''} PCR créé${ids.length>1?'s':''} : la simulation est prête`)}
  case'gg-sim-make':return addDoc(PROD.ggs());
  case'diag2gel':{const x=LAST.verif&&LAST.verif.dd.find(y=>y.name===el.dataset.enz);if(!x)return;
    TS.gel_lanes=[{mode:'sizes',doc:S.id,label:`construit attendu · ${x.name}`,sizes:x.bandes},
      ...x.rivaux.map(r=>({mode:'sizes',doc:S.id,label:`${r.nom} · ${x.name}`,sizes:r.bandes}))];
    TOOL='gel';renderTool();return toast(`Profils ${x.name} déposés sur le gel`)}
  case'lane-add':TS.gel_lanes.push({doc:S.id,mode:'uncut',enz:''});return renderTool();
  case'lane-del':TS.gel_lanes.splice(+el.dataset.li,1);return renderTool();
  case'pcr-make':{const{P,prods}=LAST.pcr,p=prods[+el.dataset.pi];
    return addDoc({origin:{text:`PCR sur « ${S.name} » avec ${P[0].name} et ${P[1].name} : produit de ${fmt(p.seq.length)} pb (matrice ${range1(p.a.start,p.span)}${p.seq.length>p.span?`, queues 5′ ajoutées`:''}).`,parents:[parentOf(S)]},name:`PCR ${P[0].name} × ${P[1].name}`,seq:p.seq,circular:false,features:p.features,primers:[{name:P[p.a.i].name,seq:P[p.a.i].seq,desc:'',start:0,len:P[p.a.i].seq.length,dir:1},{name:P[p.b.i].name,seq:P[p.b.i].seq,desc:'',start:p.seq.length-P[p.b.i].seq.length,len:P[p.b.i].seq.length,dir:-1}].map(x=>({...x,tm:Math.round(tm(x.seq)),show:true}))})}
  case'rc-make':return addDoc(PROD.rc());
  case'gib-make':return addDoc(PROD.gib());
  case'hdr-copy':{const{d}=LAST.hdr;return copyText(`>${safe(S.name)}_ssODN_${d.sense>0?'sens':'antisens'}\n${d.seq}\n`,'Donneur')}
  case'hdr-make':{const{d,g,nuc,edit}=LAST.hdr;
    return addDoc({origin:{text:`Réparation HDR attendue sur « ${S.name} » : ${edit.del?`${fmt(edit.del)} pb remplacées ou retirées`:''}${edit.ins?`${edit.del?', ':''}insertion de ${fmt(edit.ins.length)} pb`:''} à la position ${fmt(edit.a+1)}, guide ${g.sp} (${nuc.name.split(' ')[0]})${d.block?`, ${d.block.kind==='PAM'?'PAM':'graine'} muté ${d.block.from}→${d.block.to}${d.block.silent?' (silencieux)':''}`:''}.`,parents:[parentOf(S)]},
      name:S.name+' (HDR)',seq:d.edited,circular:S.circular,
      features:(()=>{let x=splice(S,edit.a,edit.del,edit.ins);return x.features})(),primers:[]})}
  case'pd-pick':TS.pd_pick=+el.dataset.pi;return updateToolOut();
  case'pd-add':{const P=LAST.pd.r.pairs[+TS.pd_pick||0],n=(S.primers.length||0)+1;
    const mk=(p,dir,k)=>({name:`${S.name.slice(0,12)} ${k}${n}`,seq:p.seq,desc:`conçue (${fmt(P.size)} pb, Tm ${n1(p.tm)} °C)`,start:dir>0?P.start:cpos(P.end-p.len,S.seq.length),len:p.len,dir,tm:Math.round(p.tm),show:true});
    return mutate(d=>({...d,primers:[...d.primers,mk(P.f,1,'F'),mk(P.r,-1,'R')]}),'Couple d’amorces ajouté au document')}
  case'pd-copy':{const P=LAST.pd.r.pairs[+TS.pd_pick||0];return copyText(`>${safe(S.name)}_F\n${P.f.seq}\n>${safe(S.name)}_R\n${P.r.seq}\n`,'Amorces')}
  case'pd-prod':{const P=LAST.pd.r.pairs[+TS.pd_pick||0],ps=pcr(S,{name:'F',seq:P.f.seq},{name:'R',seq:P.r.seq});
    if(!ps.length)return toast('Aucun produit sur ce document.');const p=ps[0];
    return addDoc({origin:{text:`Amorces conçues sur « ${S.name} » : produit de ${fmt(p.seq.length)} pb (${range1(p.a.start,p.span)}), Tm ${n1(P.f.tm)} et ${n1(P.r.tm)} °C, note ${P.score}.`,parents:[parentOf(S)]},
      name:`Produit ${fmt(p.seq.length)} pb`,seq:p.seq,circular:false,features:p.features,primers:[{name:'F',seq:P.f.seq,desc:'',start:0,len:P.f.len,dir:1,tm:Math.round(P.f.tm),show:true},{name:'R',seq:P.r.seq,desc:'',start:p.seq.length-P.r.len,len:P.r.len,dir:-1,tm:Math.round(P.r.tm),show:true}]})}
  case'cu-url':return copyText(kazusa(TS.gn_sp||83333),'Adresse');
  case'cu-imp':{try{const t=parseCodonTable(TS.gn_txt||'',(TS.gn_name||'').trim()||'table importée');
      saveList(CUKEY,[...cuMine().filter(x=>x.name!==t.name),t]);TS.gn_tab=t.name;TS.gn_txt='';renderTool();
      return toast(`Table « ${t.name} » ajoutée (${fmt(Object.keys(t.counts).length)} codons)`)}catch(e){return toast(e.message)}}
  case'cu-build':{const d=docById(TS.gn_from),cds=d.features.filter(f=>f.type==='CDS'&&f.dir);
    if(!cds.length)return toast(`« ${d.name} » n’a aucun CDS annoté.`);
    const{counts,n}=countCodons(cds.map(f=>featureSeq(d,f)).join('')),nm=(TS.gn_name||'').trim()||`${d.name} (${cds.length} CDS)`;
    saveList(CUKEY,[...cuMine().filter(x=>x.name!==nm),{name:nm,counts}]);TS.gn_tab=nm;renderTool();
    return toast(`Table « ${nm} » construite : ${fmt(n)} codons`)}
  case'cu-del':{const nm=TS.gn_tab;if(!nm||CU_REL[nm])return toast('Les tables intégrées ne se retirent pas.');saveList(CUKEY,cuMine().filter(x=>x.name!==nm));TS.gn_tab='';renderTool();return toast(`Table « ${nm} » retirée`)}
  case'bank-copy':{const b=BANKS[TS.bk_src]||BANKS.ncbi,id=bankId(TS.bk_id),u=b.file(id);return u?copyText(u,'Adresse'):toast('Cette banque ne fournit pas d’adresse directe : passez par sa fiche.')}
  case'bank-paste':{const t=TS.bk_txt||'',k=BANKS[TS.bk_src]?TS.bk_src:'ncbi';if(!t.trim())return toast('Collez d’abord un enregistrement.');
    const info=classifyImport(t,'séquence collée');
    if(info.kind==='protein'||info.kind==='unknown'){LAST.imp={...info,bank:k,raw:t.slice(0,40000)};TS.bk_open=true;renderTool();return toast(info.kind==='protein'?PROT_MSG:'Contenu non reconnu comme ADN : choisissez une interprétation.')}
    LAST.imp=null;
    try{const d=parseText(t,'séquence collée');TS.bk_txt='';const doc=addDoc(d);autoAnnotate(doc);return toast(`« ${d.name} » ouvert (${fmt(d.seq.length)} pb)`)}
    catch(e){return toast('Texte non reconnu : '+e.message+'.')}}
  case'bank-get':{const k=BANKS[TS.bk_src]?TS.bk_src:'ncbi',b=BANKS[k],id=bankId(TS.bk_id);
    if(!id)return toast('Saisissez un identifiant.');
    if(!b.file(id))return toast('Cette banque ne livre pas le fichier directement : ouvrez sa fiche, téléchargez l’enregistrement GenBank, puis collez-le ci-dessous.');
    LAST.bank={state:'load',bank:b.name.split(' (')[0]};LAST.imp=null;updateToolOut();
    const fail=(msg,hint)=>{LAST.bank={state:'err',msg,hint};TS.bk_open=true;renderTool()};
    fetch(b.file(id),{redirect:'follow'}).then(r=>r.ok?r.text():Promise.reject(new Error('réponse '+r.status+' de la banque')))
      .then(t=>{const info=classifyImport(t,id);
        if(info.kind!=='dna'){LAST.imp={...info,bank:k,raw:t.slice(0,40000)};LAST.bank=null;TS.bk_open=true;renderTool();
          return toast(info.kind==='protein'?PROT_MSG:'Contenu non reconnu comme ADN : choisissez une interprétation.')}
        LAST.imp=null;const d=parseText(t,id);LAST.bank={state:'ok',name:d.name,len:d.seq.length};const doc=addDoc(d);autoAnnotate(doc);toast(`« ${d.name} » importé (${fmt(d.seq.length)} pb)`)})
      .catch(e=>fail(/fetch|network|Failed|load|CORS|blocked|refus/i.test(e.message||'')?'le navigateur a bloqué l’appel à la banque':(e.message||'requête refusée'),
        /fetch|network|Failed|load|CORS|blocked|refus/i.test(e.message||'')
          ?'C’est la sécurité de la page publiée, pas votre identifiant : une page d’artefact n’a pas le droit d’appeler un autre site. Utilisez « Ouvrir la fiche » ci-dessus, récupérez le fichier, puis collez-le ou déposez-le sur la fenêtre. Le même import fonctionne si vous enregistrez cette page en fichier .html et que vous l’ouvrez depuis votre disque.'
          :'Vérifiez l’identifiant, ou récupérez l’enregistrement depuis la fiche et collez-le ci-dessous.'));
    return}
  case'cr-pick':TS.cr_pick=+el.dataset.gi;return updateToolOut();
  case'cr-copyg':{const{list}=LAST.cr,sel=crPicked(),out=sel.length?sel:list;if(!out.length)return toast('Aucun guide à copier.');
    return copyText(out.map(g=>`${g.sp}\t${g.pam}\t${g.dir>0?'+':'-'}\t${fmt(g.start+1)}\t${g.score}${g.spec==null?'':'\t'+g.spec}`).join('\n')+'\n',`${out.length} guide${out.length>1?'s':''}`)}
  case'cr-chop':{const{n}=LAST.cr,r=crRegion();postTo('https://chopchop.cbu.uib.no/',chopFields(n,r.seq,r.name));
    return toast(`Envoyé à CHOPCHOP : ${fmt(r.seq.length)} pb, ${n.name.split(' ')[0]}.${genome()[1]?'':' Génome à choisir sur leur page.'}${r.seq.length>5000?' Région large : ils y chercheront tous les guides, pas seulement les vôtres.':''} Si rien ne s’ouvre, le navigateur a bloqué la fenêtre : utilisez « Copier la région ».`)}
  case'cr-crispor':{const{n}=LAST.cr,r=crRegion(),g=genome()[2]||'noGenome',p=CR_PAM[n.pam]||['NGG',1],max=g==='noGenome'?25000:2300;
    if(r.seq.length>max)return toast(`CRISPOR accepte ${fmt(max)} pb au plus${g==='noGenome'?' sans génome':' avec un génome'} ; la région en fait ${fmt(r.seq.length)}. Cochez moins de guides, ou choisissez « Aucun génome ».`);
    postTo('https://crispor.gi.ucsc.edu/crispor.py',crisporFields(n,r.seq,r.name));
    return toast(`Envoyé à CRISPOR : ${fmt(r.seq.length)} pb, PAM ${p[0]}${p[1]?` (le plus proche de ${n.pam} chez eux)`:''}${g==='noGenome'?', sans génome : efficacité seule, pas de hors-cibles':''}. Si rien ne s’ouvre, le navigateur a bloqué la fenêtre : utilisez « Copier la région ».`)}
  case'cr-copyreg':{const r=crRegion();return copyText(`>${safe(r.name)}\n${r.seq.replace(/(.{60})/g,'$1\n')}\n`,'Région')}
  case'cr-feat':{const{list,n}=LAST.cr,g=list[+TS.cr_pick||0];return grShow(g,n,grIndex(g,n)<0)}
  case'cr-sel':{const g=LAST.cr.list[+TS.cr_pick||0];return select(g.start,g.len,'guide '+g.sp,'')}
  case'cr-copy':{const g=LAST.cr.list[+TS.cr_pick||0];return copyText(g.sp,'Protospacer')}
  case'cr-oligos':{const g=LAST.cr.list[+TS.cr_pick||0],o=crOligos(g.sp,TS.cr_clone);
    return copyText(`>${safe(S.name)}_guide_F\n${o.f}\n>${safe(S.name)}_guide_R\n${o.r}\n`,'Oligos')}
  case'gw-make':return addDoc(PROD.gw());
  case'gw-by':return addDoc(PROD.gwby());
  case'ta-make':return addDoc(PROD.ta());
  case'gib-copy':{const{g}=LAST.gib;return copyText(`>Gibson_F\n${g.fwd}\n>Gibson_R\n${g.rev}\n`,'Amorces')}
  case'fd-copy':{const q=findQuery();if(!q||!q.seq)return toast('Aucune séquence à copier.');
    return copyText(`>${safe(q.name)}\n${q.seq.replace(/(.{60})/g,'$1\n')}\n`,'Requête')}
  case'fd-go':{const i=+el.dataset.hi;TS.fd_pick=i;const x=LAST.fd.r.hits[i],d=DOCS.find(y=>y.id===x.id);
    if(!d)return;if(d!==S)activate(d);select(x.start,x.len,`Recherche ${pct(x.ident)}`,'');return updateToolOut()}
  case'aln-run':{const ref=docById(TS.al_ref),qs=TS.al_qs.map(id=>DOCS.find(d=>d.id===id)).filter(d=>d&&d!==ref).map(d=>({name:d.name,seq:d.seq,qid:d.id}));
    if(TS.al_paste){try{const q=parseText(TS.al_txt||'','séquence collée');qs.push({name:q.name,seq:q.seq})}catch(e){return toast('Séquence collée : '+trStr(e.message)+'.')}}
    if(!qs.length)return toast('Cochez au moins une séquence à aligner.');
    TS.al_busy=qs.length;TS.al_res=null;updateToolOut();   // afficher d'abord, calculer ensuite
    setTimeout(()=>{
      const list=qs.map(q=>{try{const r=alignTo(ref.seq,ref.circular,q.seq);return{...r,qname:q.name,qid:q.qid,effects:codonEffects(ref,r.diffs)}}catch(e){return{qname:q.name,err:e.message}}});
      TS.al_busy=0;TS.al_res={refId:ref.id,seq:ref.seq,list,msa:alnMake(ref,list)};TS.al_diff=0;TS.al_col=null;TS.al_hit=-1;TS.al_c=Math.max(0,Math.min(TS.al_res.msa.C,...TS.al_res.msa.rows.map(w=>w.c0))-5);
      const ok=list.map((x,i)=>x.err?-1:i).filter(i=>i>=0);TS.al_pick=ok.length===1?ok[0]:-1;updateToolOut();
    },16);
    return}
  case'aln-pick':{const k=+el.dataset.alk;TS.al_pick=k===TS.al_pick?-1:k;TS.al_diff=0;return updateToolOut()}
  case'aln-diff':{const A=alnCur(),i=+el.dataset.di,c=A?.M.rows[A.M.ids.indexOf(TS.al_pick)]?.dcol[i];TS.al_diff=i;if(!(c>=0))return updateToolOut();
    TS.al_col=c;updateToolOut();return alnGo(c)}
  case'ma-bar':{const b=el.dataset.b;TS.al_bar=TS.al_bar===b?'':b;
    // ouvrir « Traduction » sans rien de déplié n'afficherait rien : le consensus s'ouvre
    if(TS.al_bar==='tr'&&!TS.al_open?.length)TS.al_open=['c'];
    updateToolOut();return(TS.al_bar==='find'?$('#ma-q'):TS.al_bar==='go'?$('#ma-g'):$(`#toolout [data-b="${b}"]`))?.focus()}
  case'ma-open':{const r=el.dataset.r,o=TS.al_open||[];TS.al_open=o.includes(r)?o.filter(x=>x!==r):[...o,r];updateToolOut();return $(`#toolout .macar[data-r="${r}"]`)?.focus()}
  case'ma-fr':{const f=el.dataset.cf;TS.al_fr=AL_FR.filter(x=>x===f?!alFr().includes(x):alFr().includes(x));updateToolOut();return $(`#toolout [data-act="ma-fr"][data-cf="${f}"]`)?.focus()}
  case'ma-diff':{const d=el.dataset.d;alnStep(+d);return $(`#toolout [data-act="ma-diff"][data-d="${d}"]`)?.focus()}
  case'ma-hit':return alnHit(+el.dataset.d);
  case'ma-go':return alnGoto();
  case'aln-vide':TS.al_mode='multi';TOOL='aln';return renderTool();
  case'aln-multi':return alnMultiRun();
  case'aln-stop':return alnStop();
  case'aln-copy':case'aln-save':{const A=alnCur(),[nom,ext,f]=AL_FMT[TS.al_xf]||AL_FMT.fasta;
    if(!A)return toast(a==='aln-copy'?'Aucun alignement à copier.':'Aucun alignement à enregistrer.');
    return a==='aln-copy'?copyText(f(A),nom):saveFile(safe(A.R.titre||A.ref.name)+'-alignement'+ext,f(A))}
  case'aln-bloc':{const A=alnCur();return A?copyText(alnBlocTexte(A),'Bloc pour une note'):toast('Aucun alignement à copier.')}
  case'aln-nwk':{const A=alnCur();return A?copyText(alnNewick(A),'Arbre'):toast('Aucun alignement à copier.')}
  case'aln-sel':{const R=TS.al_res,r=R.list[TS.al_pick],ref=docById(R.refId);if(ref!==S)activate(ref);return select(r.refStart,r.len,'Alignement '+r.qname,'')}
  case'aln-feat':{const R=TS.al_res,r=R.list[TS.al_pick],ref=docById(R.refId);if(ref!==S)activate(ref);return mutate(d=>({...d,features:[...d.features,{name:'lecture '+r.qname,type:'misc_feature',start:r.refStart,len:r.len,dir:r.strand,color:'#7fb2e5'}]}),'Région alignée ajoutée comme élément')}
  case'sedit':if(!S.sel)return;if(S.sel.start+S.sel.len>L)return toast('La sélection traverse l’origine : déplacez d’abord l’origine.');
    S.sedit={mode:'replace',a:S.sel.start,del:S.sel.len,txt:sub};renderSeqEdit();return $('#se-txt').focus();
  case'insert':S.sedit={mode:'insert',pos:S.sel?Math.min(L,S.sel.start+S.sel.len):L,txt:''};renderSeqEdit();return $('#se-txt').focus();
  case'seqcancel':S.sedit=null;return renderSeqEdit();
  case'seqapply':case'seqdel':{const m=S.sedit,txt=a==='seqdel'?'':$('#se-txt').value.toUpperCase().replace(/[\s\d]/g,'');
    if(/[^ACGTURYSWKMBDHVN]/.test(txt))return toast('Seules les bases (ACGT et codes IUPAC) sont acceptées.');
    const X=txt.replace(/U/g,'T');let at,del;
    if(m.mode==='insert'){at=Math.round(+$('#se-pos').value);del=0;if(!(at>=0&&at<=L))return toast(`Position entre 0 et ${fmt(L)}.`);if(!X)return toast('Saisissez les bases à insérer.')}else{at=m.a;del=m.del}
    try{mutate(d=>splice(d,at,del,X),m.mode==='insert'?`${fmt(X.length)} pb insérées après la base ${fmt(at)}`:X?`Séquence ${range1(at,del)} remplacée par ${fmt(X.length)} pb`:`${fmt(del)} pb supprimées (${range1(at,del)})`)}catch(err){return toast('Modification impossible : '+err.message+'.')}
    if(X)select(at,X.length,m.mode==='insert'?'Séquence insérée':'Séquence modifiée','');return}
  case'mark':{if(!S.sel)return;const c=$('#selcol')?.value||S.lastColor||'#d62f6e',s={...S.sel};S.lastColor=c;
    mutate(d=>({...d,marks:[...d.marks.filter(m=>!(m.start===s.start&&m.len===s.len)),{start:s.start,len:s.len,color:c}]}),'Sélection colorée');return select(s.start,s.len,'','',{scroll:false})}
  case'unmark':{if(!S.sel)return;const ss=segs(S.sel.start,S.sel.len,L),hit=m=>segs(m.start,m.len,L).some(([a1,b1])=>ss.some(([a2,b2])=>a1<b2&&a2<b1));
    if(!S.marks.some(hit))return toast('Aucune couleur dans la sélection.');return mutate(d=>({...d,marks:d.marks.filter(m=>!hit(m))}),'Couleur retirée')}
  case'originsel':return $('#origin').click();
  case'toggle-topo':return mutate(d=>{d.circular=!d.circular;d.mapView=d.circular?'circ':'lin';return d},'Topologie modifiée');
  case'mut':TOOL='mut';return renderTool();
  case'mut-make':{const m=LAST.mut.mut;return addDoc({origin:{text:`Mutagenèse dirigée de « ${S.name} » : ${LAST.mut.desc}`,parents:[parentOf(S)]},name:S.name+' (muté)',seq:m.seq,circular:true,features:m.features,primers:m.primers,marks:m.marks})}
  case'pedit':return openPrimerForm(+el.dataset.pi2);
  case'padd':return openPrimerForm(-1);
  case'pdel':{const i=S.pedit.i,nm=S.primers[i].name;S.pedit=null;TOOL=null;return mutate(d=>{d.primers.splice(i,1);return d},`Amorce « ${nm} » supprimée`)}
  case'pbind':{const b=bindPrimer(S.seq,S.circular,TS.pe_seq||'');if(!b.length)return toast('Aucun site d’hybridation trouvé : il faut 15 bases exactes côté 3′.');
    const best=b.reduce((m,x)=>x.len>m.len?x:m);TS.pe_s=String(best.start+1);TS.pe_e=String((best.start+best.len-1)%L+1);TS.pe_dir=String(best.strand);renderTool();return toast(`Site trouvé : ${range1(best.start,best.len)}, brin ${best.strand>0?'+':'−'}${b.length>1?` (${b.length} sites possibles)`:''}`)}
  case'orfall':S.showOrfs=true;S.orfHide=new Set();S.orfFrames=new Set(FRAMES);return rerenderTable();
  case'orfnone':S.orfHide=new Set(S.orfs.map(okey));return rerenderTable();
  case'libdel':{const lib=libLoad().filter((x,k)=>k!==+el.dataset.li);libSave(lib);S.impOpen=true;return rerenderTable()}
  case'setsave':{const nm=($('#setname')?.value||'').trim().slice(0,40);if(!nm)return toast('Donnez un nom au jeu.');if(BUILTIN_SETS.some(s=>s.name.toLowerCase()===nm.toLowerCase()))return toast('Ce nom est réservé aux catalogues fournis NEB et Thermo Scientific.');const q=S.enzQ.trim().toLowerCase(),names=S.sites.filter(enzPass).filter(e=>!q||e.name.toLowerCase().includes(q)||e.site.toLowerCase().includes(q)).map(e=>e.name);
    saveList(SETKEY,[...loadList(SETKEY).filter(x=>x.name!==nm),{name:nm,enzymes:names}]);S.enzSrc='set:'+nm;S.enzCounts=new Set(['0','1','2','3','4']);rerenderTable();renderStatus();return toast(`Jeu « ${nm} » enregistré (${names.length} enzymes)`)}
  case'setdel':{const nm=S.enzSrc.slice(4);if(isBuiltinSet(nm))return toast('Les catalogues NEB et Thermo Scientific sont fournis et ne peuvent pas être supprimés.');saveList(SETKEY,loadList(SETKEY).filter(x=>x.name!==nm));S.enzSrc='all';rerenderTable();renderStatus();return toast(`Jeu « ${nm} » supprimé`)}
  case'setimp':{const nm=($('#setimpname')?.value||'').trim().slice(0,40),words=($('#settxt')?.value||'').split(/[\s,;]+/).filter(Boolean);if(!nm||!words.length)return toast('Donnez un nom au jeu et au moins un nom d’enzyme.');if(BUILTIN_SETS.some(s=>s.name.toLowerCase()===nm.toLowerCase()))return toast('Ce nom est réservé aux catalogues fournis NEB et Thermo Scientific.');
    const known=words.map(w=>ENZYMES.find(e=>e.name.toLowerCase()===w.toLowerCase())?.name).filter(Boolean),unknown=words.filter(w=>!ENZYMES.some(e=>e.name.toLowerCase()===w.toLowerCase()));
    if(!known.length)return toast('Aucune de ces enzymes n’est dans la liste : importez-les d’abord comme enzymes.');saveList(SETKEY,[...loadList(SETKEY).filter(x=>x.name!==nm),{name:nm,enzymes:[...new Set(known)]}]);S.enzSrc='set:'+nm;S.enzCounts=new Set(['0','1','2','3','4']);rerenderTable();renderStatus();
    return toast(`Jeu « ${nm} » créé (${new Set(known).size} enzymes)${unknown.length?` · inconnues : ${unknown.slice(0,6).join(', ')}${unknown.length>6?'…':''}`:''}`)}
  case'ctxpedit':return openPrimerForm(S.ctxP);
  case'ctxphide':{const i=S.ctxP;S.primers[i].show=false;renderAll();return toast(`Amorce « ${S.primers[i].name} » masquée (onglet Amorces pour la réafficher)`)}
  case'ctxpdel':{const i=S.ctxP,nm=S.primers[i].name;return mutate(d=>{d.primers.splice(i,1);return d},`Amorce « ${nm} » supprimée`)}
  case'rcpick':{const q=TS.rc_parts[0],ins=docById(q.doc),X=ins.sites.find(e=>e.name===el.dataset.en),k=X?X.sites.findIndex(s=>s.cut!=null):-1;if(k<0)return;
    q[el.dataset.slot]=`${X.name}|${k}`;renderTool();return toast(`${X.name} choisie comme coupure ${el.dataset.slot==='a'?1:2} du premier fragment`)}
  case'mut-place':{const{c}=LAST.mut,lab='mutagenèse : bases non appariées en rouge',m=v=>cpos(v,L);
    const pf={name:'SDM F',seq:c.fwd,desc:lab,start:m(c.tEnd-c.fwd.length),len:c.fwd.length,dir:1,tm:Math.round(c.tmF),show:true},pr={name:'SDM R',seq:c.rev,desc:lab,start:m(c.tRev),len:c.rev.length,dir:-1,tm:Math.round(c.tmR),show:true};
    VIEW.showPrimers=true;saveView();return mutate(d=>({...d,primers:[...d.primers,pf,pr]}),'Amorces placées sur ce plasmide : voyez la séquence')}
  case'imptab':TS.imp_tab=el.dataset.imptab;return renderTool();
  case'pr-imp':{const{primers,skipped}=parsePrimers($('#prtxt').value);
    if(!primers.length)return toast('Aucune amorce reconnue. Une par ligne : un nom et une séquence, séparés par une virgule, un point-virgule ou une tabulation.');
    const lib=prLib(),cles=new Set(lib.map(x=>x.name.toLowerCase()));
    const neuves=primers.filter(x=>!cles.has(x.name.toLowerCase()));
    prSave([...lib,...neuves]);$('#prtxt').value='';renderTool();
    return toast(`${neuves.length} amorce${neuves.length>1?'s':''} ajoutée${neuves.length>1?'s':''}${primers.length>neuves.length?` · ${primers.length-neuves.length} déjà connue${primers.length-neuves.length>1?'s':''}`:''}${skipped.length?` · ${skipped.length} ligne${skipped.length>1?'s':''} écartée${skipped.length>1?'s':''} : ${skipped.slice(0,3).join(', ')}`:''}`)}
  case'pr-fromdoc':{if(!S||!S.primers.length)return toast('Ce document n’a pas d’amorce.');
    const lib=prLib(),cles=new Set(lib.map(x=>x.name.toLowerCase()));
    const neuves=S.primers.filter(p=>!cles.has(p.name.toLowerCase())).map(p=>({name:p.name,seq:p.seq,desc:p.desc||''}));
    if(!neuves.length)return toast('Ces amorces sont déjà dans la bibliothèque.');
    prSave([...lib,...neuves]);renderTool();
    return toast(`${neuves.length} amorce${neuves.length>1?'s':''} reprise${neuves.length>1?'s':''} de « ${trunc(S.name,24)} »`)}
  case'pr-place':{const p=prLib()[+el.dataset.pri];if(!p)return;
    if(!S)return toast('Ouvrez un plasmide d’abord');
    const h=placePrimer(S,p.seq);
    if(!h)return toast(`« ${p.name} » ne s’hybride nulle part sur « ${trunc(S.name,24)} » : il faut 15 bases exactes côté 3′.`);
    if(S.primers.some(x=>x.seq===p.seq&&x.start===h.start))return toast(`« ${p.name} » est déjà posée ici.`);
    mutate(d=>({...d,primers:[...d.primers,{name:p.name,seq:p.seq,desc:p.desc||'',start:h.start,len:h.len,dir:h.strand,show:true}]}),`Amorce « ${p.name} » posée`);
    renderTool();
    return h.n>1?toast(`« ${p.name} » posée en ${range1(h.start,h.len,S.seq.length)}, mais elle s’hybride à ${h.n} endroits : la PCR donnera plusieurs produits.`):undefined}
  case'pr-copy':{const p=prLib()[+el.dataset.pri];return p?copyText(p.seq,`Séquence de ${p.name}`):undefined}
  case'pr-del':{const i=+el.dataset.pri,lib=prLib(),p=lib[i];if(!p)return;
    prSave(lib.filter((_,k)=>k!==i));renderTool();return toast(`« ${p.name} » retirée de la bibliothèque`)}
  case'pr-clear':prSave([]);renderTool();return toast('Bibliothèque d’amorces vidée');
  case'pr-exp':{const lib=prLib();if(!lib.length)return;
    const csv=lib.map(p=>[p.name,p.seq,p.desc||''].map(x=>/[",;]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x).join(';')).join('\n')+'\n';
    return saveFile('amorces-du-laboratoire.csv',csv,'text/csv')}
  case'ladimp':return importLadder($('#ladtxt').value);
  case'ladclear':saveList(LADKEY,[]);TS.gel_ladder='1kb';renderTool();return toast('Marqueurs importés retirés');
  case'enzimp':return importEnzymes($('#enztxt').value);
  case'enzclear':{for(let k=ENZYMES.length-1;k>=0;k--)if(ENZYMES[k].user)ENZYMES.splice(k,1);saveList(ENZKEY,[]);DOCS.forEach(d=>{d.digest=new Set([...d.digest].filter(n=>ENZYMES.some(x=>x.name===n)));refresh(d)});renderAll();return toast('Enzymes importées retirées')}
  case'mu-pick':TS.mu_pick=+el.dataset.mi;return updateToolOut();
  case'mut-copy':{const c=LAST.mut.c;return copyText(`>SDM_F\n${c.fwd}\n>SDM_R\n${c.rev}\n`,'Amorces')}
  case'exp-gb':closeSaveMenu();return saveFile(safe(S.name)+'.gb',toGenBank(S));
  case'exp-dna':closeSaveMenu();return saveFile(safe(S.name)+'.dna',toSnapGene(S),'application/octet-stream');
  case'exp-gb-copy':return copyText(toGenBank(S),'GenBank');
  case'exp-fa':closeSaveMenu();return saveFile(safe(S.name)+'.fasta',toFasta(S));
  case'exp-fa-copy':return copyText(toFasta(S),'FASTA');
  case'exp-svg':closeSaveMenu();if(!showsMap()){TAB='map';renderViewTabs();renderView()}return saveFile(safe(S.name)+'-carte.svg',mapSVG())
  case'exp-png':closeSaveMenu();if(!showsMap()){TAB='map';renderViewTabs();renderView()}return exportMapPNG()
  case'exp-pdf':closeSaveMenu();if(!showsMap()){TAB='map';renderViewTabs();renderView()}return exportMapPDF()
  case'open-file':closeAddMenu();$('#file').click();return;
  case'write-seq':closeAddMenu();LAST.nwOut=null;TOOL='new';renderTool();return;
  case'nw-clear':nwReset();return renderTool();
  case'nw-switch':TS.nw_type=el.dataset.kind||'dna';LAST.nwOut=null;return renderTool();
  case'nw-create':{const p=nwParse();if(!p.seq||p.bad.length)return toast('Séquence incomplète ou invalide.');
    const name=p.name||'Séquence écrite',doc=addDoc({name,seq:p.seq,circular:!!TS.nw_circ,features:[],primers:[]});
    const n=TS.nw_annot!==false?autoAnnotate(doc):0;
    TOOL=null;nwReset();renderTool();
    return toast(`« ${doc.name} » créé : ${fmt(doc.seq.length)} pb${n?` · ${n} élément${n>1?'s':''} reconnu${n>1?'s':''}`:''}.`)}
  case'nw-cdna':{const p=nwParse();if(!p.seq||p.bad.length)return;
    const dna=p.seq.replace(/U/g,'T'),name=`${p.name||'ARN écrit'} (ADN)`;
    addDoc({name,seq:dna,circular:false,features:[],primers:[],origin:{text:`Copie ADN de l’ARN écrit « ${p.name||'ARN'} » : ${fmt(p.seq.length)} nt, U remplacé par T (${fmt(dna.length)} pb).`,parents:[]}});
    TOOL=null;nwReset();renderTool();return toast(`« ${name} » créé : ${fmt(dna.length)} pb (copie ADN de l’ARN).`)}
  case'nw-rprot':{const p=nwParse();if(!p.seq||p.bad.length)return;
    const aa=translate(p.seq.replace(/U/g,'T'));LAST.nwOut={kind:'protein',aa,name:p.name||'traduction'};renderTool();return toast(`Traduction : ${fmt(aa.length)} acides aminés.`)}
  case'nw-pdna':{const p=nwParse();if(!p.seq||p.bad.length)return;
    const tab=cuTables().find(t=>t.name===(TS.nw_tab||PREF.codonTable))||cuDefault(),dna=backTranslate(p.seq,tab?tab.counts:null),name=`${p.name||'Protéine écrite'} (ADN)`;
    addDoc({name,seq:dna,circular:false,features:[{name:p.name||'CDS',type:'CDS',start:0,len:dna.length,dir:1,color:'#2b7bba'}],primers:[],origin:{text:`Traduction inverse de la protéine écrite « ${p.name||'protéine'} » (${fmt(p.seq.length)} aa) avec la table « ${tab?tab.name:'codons'} » : ${fmt(dna.length)} pb. Séquence de synthèse, pas le gène naturel.`,parents:[]}});
    TOOL=null;nwReset();renderTool();return toast(`« ${name} » créé : ${fmt(dna.length)} pb (traduction inverse, table « ${tab?tab.name:'codons'} »).`)}
  case'nw-copy':{const p=nwParse();if(!p.seq)return;const lab=p.type==='protein'?'Protéine':p.type==='rna'?'ARN':'ADN';return copyText(`>${nwSafe(p.name||lab)}\n${p.seq.replace(/(.{60})/g,'$1\n')}\n`,lab)}
  case'nw-pcopy':{const o=LAST.nwOut;if(!o||!o.aa)return;return copyText(`>${nwSafe(o.name||'protéine')}\n${o.aa.replace(/(.{60})/g,'$1\n')}\n`,'Protéine')}
  case'imp-dna':{const imp=LAST.imp;if(!imp||!imp.seq)return;
    const tab=cuTables().find(t=>t.name===(TS.imp_tab||PREF.codonTable))||cuDefault(),dna=backTranslate(imp.seq,tab?tab.counts:null);
    const doc=addDoc({name:`${imp.name||'protéine'} (ADN)`,seq:dna,circular:false,features:[{name:imp.name||'CDS traduit',type:'CDS',start:0,len:dna.length,dir:1,color:'#2b7bba'}],primers:[],origin:{text:`Traduction inverse de « ${imp.name||'protéine'} » (${fmt(imp.seq.length)} aa) avec la table « ${tab?tab.name:'codons'} » : ${fmt(dna.length)} pb. Un codon par acide aminé, le plus fréquent de sa famille ; séquence de synthèse, pas le gène naturel.`,parents:[]}});
    LAST.imp=null;renderTool();
    return toast(`« ${doc.name} » créé : ${fmt(dna.length)} pb (traduction inverse, table « ${tab?tab.name:'codons'} »)`)}
  case'imp-copy':{const imp=LAST.imp;if(!imp)return;return copyText(`>${safe(imp.name||'protéine')}\n${(imp.seq||'').replace(/(.{60})/g,'$1\n')}\n`,'Protéine')}
  case'imp-force':{const imp=LAST.imp;if(!imp)return;
    try{const d=parseText(imp.raw||imp.seq,imp.name||'séquence importée');LAST.imp=null;const doc=addDoc(d);autoAnnotate(doc);renderTool();return toast(`« ${d.name} » ouvert (${fmt(d.seq.length)} pb)`)}catch(e){return toast('Toujours illisible comme ADN : '+e.message+'.')}}
  case'mix-copy':return copyText(mixText(),'Mélange réactionnel')
  case'pref-accent':PREF.accent=el.dataset.accent||'';prefSave();applyAppearance();return renderTool();
  case'pref-accent-reset':PREF.accent='';prefSave();applyAppearance();return renderTool();
  case'pref-export':return saveFile('atelier-plasmide-donnees.json',JSON.stringify(buildPack(),null,2));
  case'pref-sync':return syncPack(false);
  case'lib-sync':syncLib(false);return;
  case'pref-session-forget':try{localStorage.removeItem(SESSIONKEY)}catch{}renderTool();return toast('Session enregistrée oubliée : le prochain démarrage ouvrira l’exemple.');
  case'pref-reset':PREF={...PREFD};prefSave();pushTm();try{localStorage.removeItem(SESSIONKEY)}catch{}document.documentElement.lang='fr';applyAppearance();renderAll();return toast('Réglages rétablis.');
  case'bank-search':return bankSearch(TS.bk_q);
  case'bank-open':TS.bk_id=el.dataset.bid||'';renderTool();return act('bank-get',el);
  }
}

