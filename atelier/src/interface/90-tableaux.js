/* ---------- Tableaux ---------- */
const sortTh=(attr,k,cur,lab)=>`<th><button class="sort" ${attr}="${k}" title="Trier par cette colonne (cliquer de nouveau pour inverser)">${lab}${cur[0]===k?(cur[1]>0?' ↑':' ↓'):''}</button></th>`;
const siteTxt=e=>e.pal&&e.c<=e.site.length?e.site.slice(0,e.c)+'^'+e.site.slice(e.c):`${e.site} (${e.c-e.site.length}/${e.c2-e.site.length})`;
// site seul, deux brins : coupures (avant) puis fragments écartés (après)
function cutMini(e){
  const n=e.site.length,lo=Math.min(0,e.c,e.c2),hi=Math.max(n,e.c,e.c2),top='N'.repeat(-lo)+e.site+'N'.repeat(hi-n),bot=complement(top),t=e.c-lo,b=e.c2-lo,m=Math.min(t,b),Lw=Math.max(t,b);
  const mark=(s,c,o)=>{let r='';for(let i=0;i<=s.length;i++){if(i===c)r+='<span class="cutm">|</span>';else if(i===o)r+=' ';if(i<s.length)r+=`<span class="${i<c?'cl':'cr'}">${s[i]}</span>`}return r};
  const after=`<span class="cl">${top.slice(0,t)}</span>${' '.repeat(Lw-t)}  ${' '.repeat(t-m)}<span class="cr">${top.slice(t)}</span>\n<span class="cl">${bot.slice(0,b)}</span>${' '.repeat(Lw-b)}  ${' '.repeat(b-m)}<span class="cr">${bot.slice(b)}</span>`;
  return`<div class="cutmini" aria-label="Coupure de ${e.name}"><pre>${mark(top,t,b)}\n${mark(bot,b,t)}</pre><span>→</span><pre>${after}</pre></div>`;
}
/* Un site que la méthylation bloque reste visible dans le tableau et sur la carte : il est
   bien là dans la séquence. Mais il ne coupe pas, donc il ne compte ni pour la digestion, ni
   pour le gel, ni pour le choix d'une coupure de clonage. */
const coupe=x=>x.cut!=null&&!x.blk;
const METH_TXT={B:'bloquée',Bol:'bloquée',Bsc:'parfois bloquée',I:'ralentie',Iol:'ralentie',Isc:'parfois ralentie'};
const METH_TXT_EN={B:'blocked',Bol:'blocked',Bsc:'sometimes blocked',I:'slowed',Iol:'slowed',Isc:'sometimes slowed'};
const methTxt=b=>PREF.lang==='en'
  ?`${METH_TXT_EN[b.code]} by ${b.src==='dam'?'Dam (GATC)':'Dcm (CCWGG)'} methylation`
  :`${METH_TXT[b.code]} par la méthylation ${b.src==='dam'?'Dam (GATC)':'Dcm (CCWGG)'}`;
const nCoupe=e=>e.sites.filter(coupe).length,nBloc=e=>e.sites.filter(x=>x.blk).length;
const endsTxt=e=>{const d=e.c2-e.c;return d>0?`5′ sortante, ${d} nt`:d<0?`3′ sortante, ${-d} nt`:'franche'};
function viewEnz(){
  const q=S.enzQ.trim().toLowerCase(),[k,dir]=S.enzSort;
  const key={name:e=>e.name.toLowerCase(),sites:e=>e.sites.length,pos:e=>e.sites[0]?(e.sites[0].cut??e.sites[0].start):1e9};
  const list=S.sites.filter(enzPass).filter(e=>!q||e.name.toLowerCase().includes(q)||e.site.toLowerCase().includes(q))
    .sort((a,b)=>{const x=key[k](a),y=key[k](b);return(x<y?-1:x>y?1:0)*dir});
  const bl=list.filter(e=>nBloc(e)),nd=S.damPos.length,nc=S.dcmPos.length,st=methEtat(S);
  const banMeth=`<div class="methbar"><label for="methsrc">Provenance de l’ADN</label>
    <select id="methsrc" data-meth aria-label="Provenance de l’ADN, qui décide de sa méthylation">${
      [['dam+dcm+','Souche de clonage dam+ dcm+ (DH5α, TOP10, XL1-Blue…)'],['dam-dcm-','Souche dam− dcm− (JM110, SCS110, INV110)'],['nue','Produit de PCR ou ADN synthétisé (non méthylé)']]
      .map(([v,l])=>`<option value="${v}"${S.meth===v?' selected':''}>${l}</option>`).join('')}</select>
    ${hint(aide('meth-src'))}
    <span class="muted">${st.dam||st.dcm
      ?(PREF.lang==='en'?`${fmt(nd)} GATC site${nd>1?'s':''} (Dam) · ${fmt(nc)} CCWGG site${nc>1?'s':''} (Dcm)`:`${fmt(nd)} site${nd>1?'s':''} GATC (Dam) · ${fmt(nc)} site${nc>1?'s':''} CCWGG (Dcm)`)
      :(PREF.lang==='en'?'No methylation: every enzyme cuts.':'Aucune méthylation : toutes les enzymes coupent.')}</span></div>
    ${bl.length?`<p class="warn methwarn" role="alert">${bl.map(e=>PREF.lang==='en'
      ?`<b>${esc(e.name)}</b>: ${nBloc(e)} site${nBloc(e)>1?'s':''} of ${e.sites.length} — ${methTxt(e.sites.find(x=>x.blk).blk)}`
      :`<b>${esc(e.name)}</b> : ${nBloc(e)} site${nBloc(e)>1?'s':''} sur ${e.sites.length} — ${methTxt(e.sites.find(x=>x.blk).blk)}`).join(' · ')}</p>`:''}`;
  return banMeth+`<div class="tablebar"><b>${list.length} enzyme${list.length>1?'s':''}</b><span class="muted">« Carte » affiche l’enzyme sur la carte et la séquence ; « Digérer » l’ajoute à la digestion virtuelle. Position = coupure après la base indiquée (brin +).</span>
  <span class="inline"><input id="setname" placeholder="Nom du jeu" maxlength="40" style="height:28px;padding:0 8px;border:1px solid var(--line-strong);border-radius:5px;background:var(--panel)" aria-label="Nom du nouveau jeu"><button class="mini" data-act="setsave"${list.length?'':' disabled'} title="Garder la liste affichée comme jeu d’enzymes réutilisable">Enregistrer ces ${list.length} enzymes comme jeu</button>${S.enzSrc.startsWith('set:')&&!isBuiltinSet(S.enzSrc.slice(4))?'<button class="mini" data-act="setdel" data-confirm="1" title="Supprimer le jeu sélectionné">Supprimer ce jeu</button>':''}</span></div>
  <div class="tscroll"><table class="grid"><thead><tr><th class="c">Carte</th>${sortTh('data-esort','name',S.enzSort,'Enzyme')}${sortTh('data-esort','sites',S.enzSort,'Sites')}${sortTh('data-esort','pos',S.enzSort,'Positions')}<th>Site de reconnaissance</th><th>Avant / après coupure</th><th>Extrémités</th><th class="c">Digérer</th></tr></thead><tbody>
  ${list.map(e=>`<tr><td class="c"><input type="checkbox" data-epin="${e.name}"${enzOn(e)?' checked':''}${e.sites.length?'':' disabled'} aria-label="Afficher ${e.name}"></td><td><button class="link enz" style="color:${e.sites.length?enzColor(e):'var(--muted)'};font-weight:${enzWeight(e)}" data-e="${e.name}"${e.sites.length?'':' disabled'}>${e.name}</button></td><td class="num"${nBloc(e)?` title="${esc(methTxt(e.sites.find(x=>x.blk).blk))}"`:''}>${e.sites.length}${nBloc(e)?` <span class="bad">(${PREF.lang==='en'?`${nCoupe(e)} cut${nCoupe(e)===1?'':'s'}`:`${nCoupe(e)} coupure${nCoupe(e)>1?'s':''}`})</span>`:''}</td><td class="mono">${e.sites.slice(0,8).map(x=>x.blk?`<s title="${esc(methTxt(x.blk))}">${posTxt(x)}</s>`:posTxt(x)).join(', ')}${e.sites.length>8?'…':''}</td><td class="mono">${siteTxt(e)}</td><td>${cutMini(e)}</td><td>${endsTxt(e)}</td><td class="c"><input type="checkbox" data-dg="${e.name}"${S.digest.has(e.name)?' checked':''}${e.sites.length?'':' disabled'} aria-label="Digérer avec ${e.name}"></td></tr>`).join('')||'<tr><td colspan="8" class="muted">Aucune enzyme ne correspond à ces filtres.</td></tr>'}
  </tbody></table></div><div id="digest" class="digestbox">${digestHTML()}</div>
  <div class="vpad">${compatGroupsHTML()}<p class="sub">Vos enzymes, vos jeux et vos marqueurs de taille s’importent dans l’outil <b>Importer</b>, onglet « Enzymes et marqueurs ».</p></div>`;
}
function digestHTML(){
  const es=S.sites.filter(e=>S.digest.has(e.name));if(!es.length)return'';
  const L=S.seq.length,cuts=[],at={};
  es.forEach(e=>e.sites.forEach(s=>{if(coupe(s)){cuts.push(s.cut);(at[s.cut]??=[]).push(e.name)}}));
  const bloques=es.flatMap(e=>e.sites.filter(x=>x.blk).map(x=>({e,x})));
  const fr=digest(L,S.circular,cuts),nm=p=>!S.circular&&p===0?'début':!S.circular&&p===L?'fin':(at[p]||[]).join('/');
  return`<h3>Digestion ${es.map(e=>e.name).join(' + ')}</h3><div class="dg"><ol class="frags">${fr.map(f=>`<li><b>${fmt(f.size)} pb</b><span>${nm(f.from)} → ${nm(f.to)}</span></li>`).join('')}</ol>${gelSVG(fr)}</div>
  ${bloques.length?`<p class="warn" style="margin:6px 0 0" role="alert">${bloques.map(({e,x})=>PREF.lang==='en'
    ?`<b>${esc(e.name)}</b> at ${fmt((x.cut??x.start)+1)}: cleavage ${methTxt(x.blk)}`
    :`<b>${esc(e.name)}</b> en ${fmt((x.cut??x.start)+1)} : coupure ${methTxt(x.blk)}`).join(' · ')}. ${PREF.lang==='en'
    ?(bloques.length>1?'These sites are not cut':'This site is not cut')+' in this digest.'
    :(bloques.length>1?'Ces sites ne sont pas coupés':'Ce site n’est pas coupé')+' dans cette digestion.'}</p>`:''}
  <p><button class="mini" data-act="digest2gel">Ouvrir dans le gel virtuel</button></p>`;
}
function gelSVG(fr){
  const H=300,top=36,bot=H-12,lo=Math.log10(150),hi=Math.log10(13000);
  const y=s=>top+(hi-Math.log10(Math.max(150,Math.min(13000,s))))/(hi-lo)*(bot-top);
  const LAD=LADDERS['1kb'].bands,mx=Math.max(...fr.map(f=>f.size));
  let g=`<svg class="gel" viewBox="0 0 200 ${H}" role="img" aria-label="Gel d’agarose simulé"><rect width="200" height="${H}" rx="6" fill="var(--gel)"/><text x="78" y="16" text-anchor="middle" fill="var(--gel-ink)" font-size="9">Échelle 1 kb</text><text x="140" y="16" text-anchor="middle" fill="var(--gel-ink)" font-size="9">Digestion</text><rect x="56" y="22" width="44" height="6" fill="var(--gel-well)"/><rect x="118" y="22" width="44" height="6" fill="var(--gel-well)"/>`;
  LAD.forEach(s=>g+=`<rect x="56" y="${(y(s)-1.5).toFixed(1)}" width="44" height="3" rx="1" fill="var(--gel-band)" opacity="${s===3000||s===1000?.95:.55}"/><text x="50" y="${(y(s)+3).toFixed(1)}" text-anchor="end" fill="var(--gel-ink)" font-size="8.5">${s>=1000?s/1000+' kb':s}</text>`);
  fr.forEach(f=>g+=`<rect x="118" y="${(y(f.size)-1.8).toFixed(1)}" width="44" height="3.6" rx="1" fill="var(--gel-band)" opacity="${(.35+.65*f.size/mx).toFixed(2)}"><title>${fmt(f.size)} pb</title></rect>`);
  return g+'</svg>';
}
function viewFeat(){
  const L=S.seq.length,q=S.featQ.trim().toLowerCase(),[k,dir]=S.featSort,others=DOCS.filter(d=>d!==S&&d.features.length),lib=libLoad(),on=onlineLib();
  const key={name:f=>f.name.toLowerCase(),start:f=>f.start,len:f=>f.len,type:f=>f.type};
  const rows=S.features.map((f,i)=>({f,i})).filter(({f})=>!q||f.name.toLowerCase().includes(q)||f.type.toLowerCase().includes(q)).sort((a,b)=>{const x=key[k](a.f),y=key[k](b.f);return(x<y?-1:x>y?1:0)*dir});
  const types=t=>[...new Set([...FTYPES,t])].map(x=>`<option${x===t?' selected':''}>${esc(x)}</option>`).join('');
  return`<div class="tablebar"><b>${S.features.length} élément${S.features.length>1?'s':''}</b><button class="mini" data-act="fadd"${S.sel?'':' disabled title="Sélectionnez d’abord une région"'}>+ Élément depuis la sélection</button><button class="mini" data-act="fdelchk"${S.fchk.size?'':' disabled'}>Supprimer les éléments cochés (${S.fchk.size})</button><span class="muted">Couleur, sens, type et visibilité se changent directement dans le tableau ; ✎ ouvre la fiche complète.</span></div>
  <div class="tscroll"><table class="grid"><thead><tr><th class="c"><input type="checkbox" id="fchkall" aria-label="Tout cocher"${S.fchk.size&&S.fchk.size===S.features.length?' checked':''}></th>${sortTh('data-fsort','name',S.featSort,'Élément')}${sortTh('data-fsort','start',S.featSort,'Position')}${sortTh('data-fsort','len',S.featSort,'Taille')}<th>Couleur</th><th class="c">Sens</th>${sortTh('data-fsort','type',S.featSort,'Type')}<th class="c">Visible</th><th></th></tr></thead><tbody>
  ${rows.map(({f,i})=>`<tr data-fr="${i}"${f.hidden?' class="dim"':''}><td class="c"><input type="checkbox" data-fchk="${i}"${S.fchk.has(i)?' checked':''} aria-label="Cocher ${esc(f.name)}"></td><td><button class="link" data-f="${i}">${esc(f.name)}</button></td><td class="mono">${fmt(f.start+1)} .. ${fmt((f.start+f.len-1)%L+1)}</td><td class="num mono">${fmt(f.len)} pb</td><td><input type="color" class="swatch" data-fcol="${i}" value="${hex6(f.color)}" aria-label="Couleur de ${esc(f.name)}"></td><td class="c"><button class="dirbtn" data-fdir="${i}" title="Changer le sens" aria-label="Sens de ${esc(f.name)} : ${f.dir>0?'brin +':f.dir<0?'brin −':'aucun'}">${arrow(f.dir)}</button></td><td><select data-ftype="${i}" aria-label="Type de ${esc(f.name)}">${types(f.type)}</select></td><td class="c"><button class="eye" data-fhide="${i}" aria-pressed="${!f.hidden}" title="${f.hidden?'Afficher':'Masquer'} sur la carte et la séquence">${f.hidden?'masqué':'visible'}</button></td><td class="c"><button class="mini" data-act="fedit" data-fi="${i}" aria-label="Modifier ${esc(f.name)}">✎</button></td></tr>`).join('')||'<tr><td colspan="9" class="muted">Aucun élément. Sélectionnez une région puis « + Élément », ou importez-en ci-dessous.</td></tr>'}
  </tbody></table></div>
  <div class="vpad" style="padding-top:12px"><details class="box" id="impdet"${S.impOpen?' open':''}><summary>Importer des éléments</summary><div>
    <div class="field"><label for="impdoc">Depuis un autre document ouvert</label><div class="inline"><select id="impdoc"${others.length?'':' disabled'}>${others.map(d=>`<option value="${d.id}">${esc(d.name)} (${d.features.length})</option>`).join('')||'<option>Ouvrez un autre fichier annoté</option>'}</select><button class="mini" data-act="impdoc"${others.length?'':' disabled'}>Importer</button></div></div>
    <div class="inline"><button class="mini" data-act="detect">Détecter les éléments connus</button><span class="muted">Bibliothèque : ${lib.length} élément${lib.length>1?'s':''}${on.length?` + ${on.length} en ligne`:''}</span>${hint('La base intégrée contient 18 signatures de référence publiées : promoteurs T7, SP6 et T3, terminateur T7, opérateur lac, sites d’amorces M13 et BGH, loxP, FRT, attB1 et attB2, étiquettes 6×His, FLAG, HA, Myc et V5. Elle s’enrichit des éléments que vous y ajoutez, et d’une bibliothèque en ligne si vous en indiquez une dans les Réglages (chargée au démarrage quand la connexion le permet, sinon la base locale seule est utilisée). La détection cherche chaque séquence à l’identique (15 pb au moins) sur les deux brins ; rien n’est envoyé : la bibliothèque en ligne est téléchargée puis le scan reste local.')}</div>
    <details class="box" id="libdet"><summary>Voir la bibliothèque (${lib.length})</summary><div><div class="tscroll"><table class="t"><thead><tr><th>Élément</th><th>Type</th><th>Taille</th><th>Provenance</th><th></th></tr></thead><tbody>${lib.map((x,k)=>`<tr><td>${esc(x.name)}</td><td>${esc(x.type)}</td><td>${fmt(x.seq.length)} pb</td><td class="muted">${esc(x.source||'référence intégrée')}</td><td><button class="mini" data-act="libdel" data-confirm="1" data-li="${k}" aria-label="Retirer ${esc(x.name)}">×</button></td></tr>`).join('')}</tbody></table></div></div></details>
    <div class="inline"><button class="mini" data-act="libadd"${S.features.length?'':' disabled'}>Ajouter les éléments de ce document à la bibliothèque</button><button class="mini" data-act="libclear" data-confirm="1">Réinitialiser (références intégrées)</button></div>
    <p class="sub">Un élément est reconnu quand sa séquence exacte (15 pb au moins) est retrouvée, sur l’un ou l’autre brin. Les éléments reconnus sont proposés dans une fenêtre : vous choisissez ceux à insérer. La bibliothèque reste dans ce navigateur.</p></div></details></div>`;
}
function viewPrimers(){
  if(!S.primers.length)return`<div class="tablebar"><button class="mini" data-act="padd"${S.sel?'':' disabled'}>+ Amorce depuis la sélection</button><span class="muted">Aucune amorce dans ce document. Celles d’un fichier SnapGene apparaissent ici ; les outils Gibson, PCR et Mutagenèse en ajoutent.</span></div>`;
  const nOn=S.primers.filter(p=>p.show).length,C=k=>PCOLS.has(k);
  const nSel=[...S.pchk].filter(i=>i<S.primers.length).length;
  const head=`<th class="c"><input type="checkbox" id="pchkall"${nSel&&nSel===S.primers.length?' checked':''} aria-label="Tout sélectionner" title="Tout sélectionner (pour exporter)"></th><th></th><th class="c"><label class="thcb" title="Afficher toutes les amorces sur la carte et la séquence"><input type="checkbox" id="showPrimers"${nOn===S.primers.length?' checked':''} aria-label="Toutes sur la carte"> Carte</label></th><th>Amorce</th><th>Séquence 5′→3′</th><th>Position</th><th class="c">Sens</th>${C('len')?'<th class="num">Long.</th>':''}${C('tm')?'<th class="num">Tm</th><th class="num">Tm hyb.</th>':''}${C('gc')?'<th class="num">GC</th>':''}${C('clamp')?'<th class="num">Pince GC</th>':''}${C('mw')?'<th class="num">Masse</th>':''}${C('struct')?'<th class="num">Épingle</th><th class="num">Dimère 3′</th><th class="num">Auto-dimère</th>':''}`;
  const w=(v,bad,x='')=>`<td class="num${bad?' warn':''}"${x}>${v}</td>`;
  const body=S.primers.map((p,i)=>{const ps=primerSeqOf(p),tail=Math.max(0,ps.length-p.len),st=primerStats(ps,Math.min(p.len,ps.length)),t=tail?st.tmA:st.tm;
    return`<tr data-pr="${i}"><td class="c"><input type="checkbox" data-pchk="${i}"${S.pchk.has(i)?' checked':''} aria-label="Sélectionner ${esc(p.name)}"></td><td><button class="mini" data-act="pedit" data-pi2="${i}" title="Voir ou modifier l’amorce" aria-label="Modifier ${esc(p.name)}">✎</button></td><td class="c"><input type="checkbox" data-pshow="${i}"${p.show?' checked':''} aria-label="Afficher ${esc(p.name)}"></td><td><button class="link" data-p="${i}">${esc(p.name)}</button>${p.desc?`<div class="sub">${esc(trunc(p.desc,60))}</div>`:''}</td><td class="pseq">${tail?`<i>${ps.slice(0,tail).toLowerCase()}</i>`:''}${ps.slice(tail)}</td><td class="mono">${range1(p.start,p.len)}</td><td class="c">${arrow(p.dir)}</td>`
      +(C('len')?w(st.len,!tail&&(st.len<18||st.len>30)):'')+(C('tm')?w(n1(st.tm)+' °C',!tail&&(t<52||t>65))+w(tail?n1(st.tmA)+' °C':'–',tail&&(t<52||t>65)):'')+(C('gc')?w(pct(st.gc),st.gc<.4||st.gc>.6):'')
      +(C('clamp')?w(st.clamp+'/5',st.clamp===0||st.clamp>3):'')+(C('mw')?w(fmt(st.mw)+' g/mol'):'')+(C('struct')?w(st.hairpin+' nt',st.hairpin>=4,` data-ps="${i}:hp" tabindex="0"`)+w(st.dimer3+' nt',st.dimer3>=4,` data-ps="${i}:d3" tabindex="0"`)+w(st.dimer+' nt',st.dimer>=6,` data-ps="${i}:dim" tabindex="0"`):'')+'</tr>'}).join('');
  const x=S.pexp,rb=(nm,v,lab)=>`<label><input type="radio" name="${nm}" value="${v}"${x&&x[nm==='pexf'?'f':'c']===v?' checked':''}> ${lab}</label>`;
  const exp=x?`<div class="expbox"><b>Exporter ${nSel} amorce${nSel>1?'s':''} sélectionnée${nSel>1?'s':''}</b>
    <div class="radios"><span class="lbl">Format</span>${rb('pexf','txt','Texte (colonnes séparées par des tabulations)')}${rb('pexf','csv','CSV (séparateur « ; », s’ouvre dans Excel)')}</div>
    <div class="radios"><span class="lbl">Partager</span>${rb('pexc','min','le nom et la séquence')}${rb('pexc','all','toutes les valeurs affichées (position, sens et colonnes cochées : '+PSTATS.filter(([k])=>PCOLS.has(k)).map(([,l])=>l).join(', ')+')')}</div>
    <div class="inline"><button class="btn primary" data-act="pexp-save"${nSel?'':' disabled'}>Télécharger</button><button class="btn" data-act="pexp-copy"${nSel?'':' disabled'}>Copier</button><button class="btn" data-act="pexp-close">Fermer</button></div></div>`:'';
  return`<div class="tablebar"><b>${S.primers.length} amorce${S.primers.length>1?'s':''}</b><button class="mini" data-act="padd"${S.sel?'':' disabled'} title="Créer une amorce sur la région sélectionnée">+ Amorce depuis la sélection</button><button class="mini" data-act="pexp"${nSel?'':' disabled'} title="Exporter les amorces cochées dans la première colonne, en texte ou en CSV">Exporter la sélection (${nSel})…</button><span class="muted">${nOn} affichée${nOn>1?'s':''} sur la carte.</span> <span class="muted">Tm : ${tmCondTxt()}.</span> <span class="muted">Queue 5′ non hybridée en minuscules. En rouge, hors des repères usuels (Tm 52–65 °C, GC 40–60 %, pince 1 à 3, structures de 4 nt ou plus). Survolez une structure pour la voir dessinée.</span></div>${exp}<div class="tscroll"><table class="grid"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}
// tableau des amorces choisies : nom et séquence, ou toutes les valeurs affichées
function primerTable(idx,all,sep){
  const C=k=>all&&PCOLS.has(k),cols=[['Nom',p=>p.name],['Séquence 5′→3′',(p,ps)=>ps]];
  if(all){cols.push(['Début',p=>p.start+1],['Fin',p=>(p.start+p.len-1)%S.seq.length+1],['Brin',p=>p.dir>0?'+':'−']);
    if(C('len'))cols.push(['Longueur (nt)',(p,ps,st)=>st.len]);
    if(C('tm'))cols.push(['Tm (°C)',(p,ps,st)=>n1(st.tm)],['Tm hybridée (°C)',(p,ps,st,tail)=>tail?n1(st.tmA):'']);
    if(C('gc'))cols.push(['GC (%)',(p,ps,st)=>n1(st.gc*100)]);
    if(C('clamp'))cols.push(['Pince GC (sur 5)',(p,ps,st)=>st.clamp]);
    if(C('mw'))cols.push(['Masse (g/mol)',(p,ps,st)=>Math.round(st.mw)]);
    if(C('struct'))cols.push(['Épingle (nt)',(p,ps,st)=>st.hairpin],['Dimère 3′ (nt)',(p,ps,st)=>st.dimer3],['Auto-dimère (nt)',(p,ps,st)=>st.dimer]);
    cols.push(['Description',p=>p.desc||''])}
  const cell=v=>{v=String(v??'');return sep===';'?(/[;"\r\n]/.test(v)?`"${v.replace(/"/g,'""')}"`:v):v.replace(/[\t\r\n]+/g,' ')};
  const rows=idx.map(i=>{const p=S.primers[i],ps=primerSeqOf(p),tail=Math.max(0,ps.length-p.len),st=primerStats(ps,Math.min(p.len,ps.length));return cols.map(c=>cell(c[1](p,ps,st,tail))).join(sep)});
  return[cols.map(c=>cell(c[0])).join(sep),...rows].join('\r\n')+'\r\n';
}
function structCard(v){
  const[i,kind]=v.split(':'),p=S.primers[+i];if(!p)return'';const f=primerFolds(primerSeqOf(p)),x=f[kind];
  const title={hp:'Épingle la plus longue',d3:'Dimère par l’extrémité 3′',dim:'Auto-dimère le plus long'}[kind];
  if(!x)return`<b>${esc(p.name)}</b> · ${title} : aucun appariement de ${kind==='hp'?'1':'3'} nt ou plus.`;
  return`<b>${esc(p.name)}</b> · ${title} : ${x.k} nt<pre class="fold">${esc(drawFold(f.s,kind,x))}</pre><div class="muted">${kind==='hp'?'Le brin se replie sur lui-même ; les bases reliées par | s’apparient, la boucle est à droite.':'Deux copies de l’amorce s’apparient tête-bêche ; les bases reliées par | s’apparient.'}${kind==='d3'?' Une extrémité 3′ appariée peut être allongée par la polymérase (dimères d’amorces).':''}</div>`;
}
const primerSeqIn=(d,p)=>p.seq||(p.dir<0?revcomp(region(d.seq,p.start,p.len)):region(d.seq,p.start,p.len));
const primerSeqOf=p=>primerSeqIn(S,p);
function viewOrf(){
  const L=S.seq.length,fr=frameOf;
  return`<div class="tablebar"><b>${S.orfs.length} ORF</b><span class="muted">ATG → stop sur les 6 cadres de lecture, du plus long au plus court. Cliquez un ORF pour voir sa traduction.</span><button class="mini" data-act="orfall" title="Afficher tous les ORF sur la carte et la séquence">Tout afficher</button><button class="mini" data-act="orfnone" title="Masquer tous les ORF">Tout masquer</button></div>
  <div class="tscroll"><table class="grid"><thead><tr><th>ORF</th><th>Cadre</th><th>Position</th><th class="num">Longueur</th><th class="c">Sens</th><th class="c">Affiché</th><th></th></tr></thead><tbody>
  ${S.orfs.slice(0,200).map((o,i)=>`<tr data-or="${i}"><td><button class="link" data-o="${i}">ORF ${i+1}</button></td><td class="mono">${fr(o)}</td><td class="mono">${range1(o.start,o.len)}</td><td class="num">${fmt(o.len/3-1)} aa</td><td class="c">${arrow(o.dir)}</td><td class="c"><button class="eye" data-ohide="${i}" aria-pressed="${S.showOrfs&&S.orfFrames.has(frameOf(o))&&!S.orfHide.has(okey(o))}" title="Afficher ou masquer cet ORF sur la carte et la séquence">${S.showOrfs&&S.orfFrames.has(frameOf(o))&&!S.orfHide.has(okey(o))?'visible':'masqué'}</button></td><td><button class="mini" data-act="orf2cds" data-oi="${i}">Ajouter comme CDS</button></td></tr>`).join('')||'<tr><td colspan="7" class="muted">Aucun ORF à cette longueur minimale.</td></tr>'}</tbody></table></div>`;
}
// documents produits par les outils de clonage : servent à l'aperçu et au bouton « Créer »
const PROD={
  rc:()=>{const{P,v,parts,or,tailles}=LAST.rc;
    const frs=parts.map((p,i)=>`« ${p.d.name} » ${fmt(p.F.seq.length)} pb (${cutName(p.q.a)} / ${cutName(p.q.b)}${or[i]?', antisens':''})`).join(' + ');
    const noms=[...new Set(parts.map(p=>p.d.id))].map(id=>parentOf(docById(id)));
    let off=tailles[0];const feats=P.features.concat(parts.map((p,i)=>{const f={name:(parts.length>1?'fragment ':'insert ')+'('+p.d.name+')',type:'misc_feature',start:off,len:p.F.seq.length,dir:or[i]?-1:1,color:'#c7d0d8'};off+=p.F.seq.length;return f}));
    return{origin:{text:`Clonage par restriction : « ${v.name} » coupé par ${cutName(TS.rc_va)} et ${cutName(TS.rc_vb)} (fragment gardé : ${fmt(tailles[0])} pb) + ${frs}, ligués : construit de ${fmt(P.seq.length)} pb.`,parents:[parentOf(v),...noms]},
      name:`${v.name}+${parts.map(p=>p.d.name).join('+')}`,seq:P.seq,circular:true,features:feats,primers:[]}},
  gib:()=>{const{g,v,cut,regs}=LAST.gib;
    const ouv=TS.gb_open==='pcr'?`squelette ${fmt(cut.zone[0])}–${fmt(cut.zone[1])} (${fmt(cut.blen)} pb) amplifié par PCR${cut.drop?`, ${fmt(cut.drop)} pb laissées de côté`:''}`:`ouvert entre ${cutName(TS.gb_va)} et ${cutName(TS.gb_vb)}`;
    const frs=g.parts.map((x,i)=>`« ${x.name} » ${fmt(x.len)} pb${x.flip?', antisens':''}`).join(', puis ');
    const noms=[...new Set(regs.map(r=>r.doc.id))].map(id=>parentOf(docById(id)));
    return{origin:{text:`Assemblage ${(GIB_PRESETS[TS.gb_meth]?.name||'Gibson').replace(/ \(.*\)$/,'')} : « ${v.name} » ${ouv}, puis ${g.parts.length} fragment${g.parts.length>1?'s':''} (${frs}), chevauchements ${g.junctions.map(j=>j.ov).join('/')} pb : construit de ${fmt(g.seq.length)} pb.`,parents:[parentOf(v),...noms]},
      name:`${v.name}+${g.parts.map(x=>x.name).join('+')} (${g.parts.length>1?'assemblage':'Gibson'})`,seq:g.seq,circular:true,features:g.features,primers:g.primers}},
  gg:()=>{const{g,v,e,parts}=LAST.gg;return{origin:{text:`Assemblage Golden Gate (${e.name}) : « ${v.name} » + ${parts.map(p=>`« ${p.name} »${p.flip?' (antisens)':''}`).join(' + ')}, extrémités ${g.ohs.join(', ')}, amorces GG1 F à GG${parts.length} R : construit de ${fmt(g.seq.length)} pb.`,parents:[...new Set([v,...parts.map(p=>p.doc)])].map(parentOf)},name:`${v.name}+${parts.map(p=>p.name).join('+')} (GG)`,seq:g.seq,circular:true,features:g.features,primers:g.primers}},
  gw:()=>{const{g,d,v,rx}=LAST.gw;return{origin:{text:`Gateway ${rx} : « ${d.name} » (segment de ${fmt(g.gene.seq.length)} pb entre ${g.sites.d1.name} et ${g.sites.d2.name}) recombiné dans « ${v.name} » entre ${g.sites.v1.name} et ${g.sites.v2.name} : produit de ${fmt(g.seq.length)} pb, sites att${g.rx.out}.`,parents:[parentOf(d),parentOf(v)]},name:`${v.name}+${d.name} (Gateway ${rx})`,seq:g.seq,circular:true,features:g.features,primers:[]}},
  gwby:()=>{const{g,d,v,rx}=LAST.gw;return{origin:{text:`Sous-produit de la réaction Gateway ${rx} entre « ${d.name} » et « ${v.name} » : ${fmt(g.by.seq.length)} pb, sites att${g.rx.by}.`,parents:[parentOf(d),parentOf(v)]},name:`sous-produit (Gateway ${rx})`,seq:g.by.seq,circular:true,features:g.by.features,primers:[]}},
  ta:()=>{const{t,v,ins}=LAST.ta;return{origin:{text:`Clonage ${t.topoD?'TOPO directionnel':'TA'} : « ${ins.name} » (${fmt(t.ilen)} pb${TS.ta_flip==='1'?', antisens':''}) dans « ${v.name} » ouvert${v.circular?` à ${cutName(TS.ta_cut)}`:''} (${fmt(t.bbLen)} pb)${t.topoD?'':', avec une paire T·A à chaque jonction'} : construit de ${fmt(t.seq.length)} pb.`,parents:[parentOf(v),parentOf(ins)]},name:`${v.name}+${ins.name}${t.topoD?' (TOPO)':' (TA)'}`,seq:t.seq,circular:true,features:t.features,primers:[]}},
  ggs:()=>{const{r,v,e,donors}=LAST.ggs;return{origin:{text:`Golden Gate simulé (${e.name}) : « ${v.name} » + ${r.chain.slice(1).map(f=>`« ${f.src} »${f.flip?' (inversée)':''}`).join(' + ')} : plasmide de ${fmt(r.seq.length)} pb.`,parents:[v,...donors].map(parentOf)},name:`${v.name} (Golden Gate)`,seq:r.seq,circular:true,features:r.features,primers:[]}}
};
// aperçu d'un construit dans la fenêtre de clonage : carte avec les éléments nommés, liste des éléments, séquence
function previewSVG(d){
  const L=d.seq.length,fs=d.features.filter(f=>!f.hidden&&f.len<L*.999);
  if(d.circular){const W=560,c=[W/2,170],R=105,ang=q=>q/L*2*Math.PI-Math.PI/2,pt=(r,q)=>[c[0]+r*Math.cos(ang(q)),c[1]+r*Math.sin(ang(q))];
    let g=`<circle cx="${c[0]}" cy="${c[1]}" r="${R}" fill="none" stroke="var(--fg)" stroke-width="1.2"/>`;const labs=[];
    for(const f of fs){const r=R+(f.dir<0?-8:8),[x0,y0]=pt(r,f.start),[x1,y1]=pt(r,f.start+f.len),m=f.start+f.len/2,[ax,ay]=pt(R+14,m),[lx,ly]=pt(R+36,m);
      g+=`<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 ${f.len>L/2?1:0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${col(f.color)}" stroke-width="9"><title>${esc(f.name)}</title></path>`;
      labs.push({ax,ay,x:lx,y:ly,right:lx>=c[0],t:f.name})}
    // étiquettes : par côté, triées en hauteur, au moins 13 px entre deux
    let H=340;for(const side of[true,false]){const a=labs.filter(l=>l.right===side).sort((u,v)=>u.y-v.y);for(let k=1;k<a.length;k++)if(a[k].y-a[k-1].y<13)a[k].y=a[k-1].y+13;if(a.length)H=Math.max(H,a[a.length-1].y+12)}
    g+=labs.map(l=>`<line x1="${l.ax.toFixed(1)}" y1="${l.ay.toFixed(1)}" x2="${(l.x+(l.right?-3:3)).toFixed(1)}" y2="${(l.y-4).toFixed(1)}" stroke="var(--line-strong)"/><text x="${l.x.toFixed(1)}" y="${l.y.toFixed(1)}" text-anchor="${l.right?'start':'end'}" fill="var(--fg)" style="font:11px var(--ui)">${esc(trunc(l.t,22))}</text>`).join('');
    return`<svg class="pvmap" viewBox="0 0 ${W} ${H}" role="img" aria-label="Carte de ${esc(d.name)}">${g}<text x="${c[0]}" y="${c[1]-4}" text-anchor="middle" fill="var(--fg)" style="font:600 13px var(--ui)">${esc(trunc(d.name,28))}</text><text x="${c[0]}" y="${c[1]+14}" text-anchor="middle" fill="var(--muted)" style="font:12px var(--mono)">${fmt(L)} pb</text></svg>`}
  const W=600,X=q=>10+q/L*(W-20);let g=`<line x1="10" y1="60" x2="${W-10}" y2="60" stroke="var(--fg)" stroke-width="1.5"/>`,row=[0,0];
  fs.forEach(f=>{for(const[a,b]of segs(f.start,f.len,L))g+=`<rect x="${X(a).toFixed(1)}" y="${f.dir<0?62:50}" width="${Math.max(1,X(b)-X(a)).toFixed(1)}" height="8" fill="${col(f.color)}"><title>${esc(f.name)}</title></rect>`;
    const up=f.dir>=0,k=row[up?0:1]++%3;g+=`<text x="${X(f.start+f.len/2).toFixed(1)}" y="${up?42-k*12:84+k*12}" text-anchor="middle" fill="var(--fg)" style="font:10px var(--ui)">${esc(trunc(f.name,18))}</text>`});
  return`<svg class="pvmap" viewBox="0 0 ${W} 120" role="img" aria-label="Carte de ${esc(d.name)}">${g}<text x="${W-10}" y="114" text-anchor="end" fill="var(--muted)" style="font:11px var(--mono)">${fmt(L)} pb, linéaire</text></svg>`;
}
const pvSeq=s=>{let o='';for(let i=0;i<s.length;i+=60)o+=String(i+1).padStart(7)+'  '+s.slice(i,i+60).replace(/(.{10})(?=.)/g,'$1 ')+'\n';return o};
function previewHTML(d){
  const L=d.seq.length,fs=d.features.filter(f=>!f.hidden);
  return`<section class="pv" aria-label="Aperçu du construit"><div class="pvhead"><b>Aperçu : ${esc(trunc(d.name,60))}</b><span class="muted">${fmt(L)} pb · ${d.circular?'circulaire':'linéaire'} · ${fs.length} élément${fs.length>1?'s':''}${d.primers?.length?` · ${d.primers.length} amorce${d.primers.length>1?'s':''}`:''}</span></div>
  <div class="pvgrid">${previewSVG(d)}<div class="tscroll pvfeat"><table class="t"><thead><tr><th>Élément</th><th>Position</th><th>Taille</th></tr></thead><tbody>${fs.map(f=>`<tr><td><span class="esw" style="background:${col(f.color)}"></span> ${esc(trunc(f.name,32))}</td><td class="mono">${range1(f.start,f.len,L)}</td><td>${fmt(f.len)} pb ${arrow(f.dir)}</td></tr>`).join('')||'<tr><td colspan="3" class="muted">Aucun élément.</td></tr>'}</tbody></table></div></div>
  <details class="box" open><summary>Séquence (${fmt(L)} pb)</summary><pre class="pvseq">${pvSeq(d.seq)}</pre></details></section>`;
}
/* Carte-reglette : le plasmide a plat, la zone choisie en clair, le reste estompe.
   On y glisse pour choisir la zone sans quitter l'outil ; les deux champs de bornes restent la
   reference, la reglette ne fait que les ecrire. */
const Z_W=560,Z_CH=340,Z_LH=138;let zUid=0;
const zb=(d,v)=>Math.max(1,Math.min(d.seq.length,+v||1));
const zH=(d,win)=>d.circular&&!win?Z_CH:Z_LH;
// La carte du plasmide sur laquelle on choisit la zone : circulaire ou linéaire selon le document,
// la zone retenue en clair, le reste estompé. On y glisse pour la délimiter.
/* Fenêtre affichée par la carte. Au zoom 1 un plasmide circulaire se montre en rond ; dès qu'on
   s'approche, on le déroule sur la fenêtre courante — un secteur de cercle agrandi ne se lit pas,
   et ce qu'on veut en zoomant c'est viser une base. La fenêtre se centre sur la zone choisie,
   de sorte que « + » rapproche de ce qu'on est en train de délimiter. */
const zfac=key=>Math.max(1,Math.min(256,(TS.zz&&TS.zz[key])||1));
function zoneInner(d,p1,p2,win){
  // `win` vaut {z} : au-delà de 1 le plasmide est déroulé et étiré, le cadre qui le porte défile
  const L=d.seq.length,fs=d.features.filter(f=>!f.hidden&&f.len<L*.999);
  const span=((p2-(p1-1))%L+L)%L||L,dans=q=>((q-(p1-1))%L+L)%L<span;
  const nom=(y,t)=>`<text x="${Z_W/2}" y="${y}" text-anchor="middle" fill="var(--fg)" style="font:600 12.5px var(--ui)">${esc(trunc(t,30))}</text>`;
  const bilan=y=>`<text x="${Z_W/2}" y="${y}" text-anchor="middle" fill="var(--muted)" style="font:11px var(--mono)">${fmt(p1)}–${fmt(p2)} · ${PREF.lang==='en'?`${fmt(span)} bp of ${fmt(L)}`:`${fmt(span)} pb sur ${fmt(L)}`}</text>`;
  if(d.circular&&!win){
    const c=[Z_W/2,170],R=105,ang=q=>q/L*2*Math.PI-Math.PI/2,pt=(r,q)=>[c[0]+r*Math.cos(ang(q)),c[1]+r*Math.sin(ang(q))];
    const arc=(r,a,b,w,col2,op)=>{const[x0,y0]=pt(r,a),[x1,y1]=pt(r,b),sp=clen(a,b,L);
      return`<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 ${sp>L/2?1:0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${col2}" stroke-width="${w}" opacity="${op}" stroke-linecap="butt"/>`};
    let g=`<circle cx="${c[0]}" cy="${c[1]}" r="${R}" fill="none" stroke="var(--line)" stroke-width="7"/>`;
    g+=span>=L?`<circle cx="${c[0]}" cy="${c[1]}" r="${R}" fill="none" stroke="var(--accent)" stroke-width="7"/>`:arc(R,p1-1,p2%L,7,'var(--accent)',1);
    const labs=[];
    for(const f of fs){const r=R+(f.dir<0?-9:9),op=dans(f.start)||dans((f.start+f.len-1)%L)?1:.22;
      g+=arc(r,f.start,(f.start+f.len)%L,9,col(f.color),op);
      g+=arc(r,f.start,(f.start+f.len)%L,18,'transparent',1).replace('<path',`<path data-zf="${f.start}:${f.len}" style="cursor:pointer;pointer-events:stroke"`).replace('/>',`><title>${esc(f.name)} · ${range1(f.start,f.len,L)} — ${PREF.lang==='en'?'click to take it as the region, Shift + click to extend':'cliquer pour le prendre comme zone, Maj + clic pour étendre'}</title></path>`);
      const m=f.start+f.len/2,[ax,ay]=pt(R+16,m),[lx,ly]=pt(R+38,m);
      labs.push({ax,ay,x:lx,y:ly,right:lx>=c[0],t:f.name,op})}
    for(const side of[true,false]){const a=labs.filter(l=>l.right===side).sort((u,v)=>u.y-v.y);
      for(let k=1;k<a.length;k++)if(a[k].y-a[k-1].y<13)a[k].y=a[k-1].y+13}
    g+=labs.map(l=>`<line x1="${l.ax.toFixed(1)}" y1="${l.ay.toFixed(1)}" x2="${(l.x+(l.right?-3:3)).toFixed(1)}" y2="${(l.y-4).toFixed(1)}" stroke="var(--line-strong)" opacity="${l.op}"/><text x="${l.x.toFixed(1)}" y="${l.y.toFixed(1)}" text-anchor="${l.right?'start':'end'}" fill="var(--fg)" opacity="${l.op}" style="font:11px var(--ui)">${esc(trunc(l.t,20))}</text>`).join('');
    for(const q of [p1-1,p2%L]){const[x0,y0]=pt(R-13,q),[x1,y1]=pt(R+13,q);
      g+=`<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="var(--accent)" stroke-width="2"/>`}
    return g+nom(166,d.name)+bilan(184);
  }
  // vue déroulée : la fenêtre entière au zoom 1, un morceau dès qu'on s'approche
  const PX=Z_W*((win&&win.z)||1),X=o=>14+o/L*(PX-28),Y=62;
  const clip=(st,len)=>{const o=cpos(st,L),b=o+len,out=[];
    out.push([o,Math.min(b,L)]);
    if(b>L)out.push([0,b-L]);
    return out.filter(([x,y])=>y>x)};
  let g=`<line x1="14" y1="${Y}" x2="${Z_W-14}" y2="${Y}" stroke="var(--line)" stroke-width="7"/>`;
  for(const[a,b]of clip(p1-1,span))g+=`<line x1="${X(a).toFixed(1)}" y1="${Y}" x2="${X(b).toFixed(1)}" y2="${Y}" stroke="var(--accent)" stroke-width="7"/>`;
  // les noms sont posés sur la première rangée libre, largeur mesurée : sans cela ils se recouvrent
  const labs=[];
  for(const f of fs){const vis=clip(f.start,f.len);if(!vis.length)continue;
    const op=dans(f.start)||dans((f.start+f.len-1)%L)?1:.22;
    for(const[a,b]of vis)g+=`<rect data-zf="${f.start}:${f.len}" x="${X(a).toFixed(1)}" y="${f.dir<0?Y+3:Y-11}" width="${Math.max(1.5,X(b)-X(a)).toFixed(1)}" height="8" rx="2" fill="${col(f.color)}" opacity="${op}"><title>${esc(f.name)} · ${range1(f.start,f.len,L)} — cliquer pour le prendre comme zone</title></rect>`;
    const t=trunc(f.name,18),w=textW(t,10,false,400)+8;
    labs.push({up:f.dir>=0,t,w,op,cx:Math.min(Z_W-6-w/2,Math.max(6+w/2,(X(vis[0][0])+X(vis[0][1]))/2))})}
  for(const up of[true,false]){const a=labs.filter(l=>l.up===up).sort((x,y)=>x.cx-y.cx),rows=[];
    for(const l of a){let r=0;while(rows[r]!=null&&rows[r]>l.cx-l.w/2)r++;
      if(r>2){l.skip=1;continue}rows[r]=l.cx+l.w/2;l.r=r}}
  for(const l of labs){if(l.skip)continue;
    g+=`<text x="${l.cx.toFixed(1)}" y="${l.up?Y-16-l.r*11:Y+22+l.r*11}" text-anchor="middle" fill="var(--fg)" opacity="${l.op}" style="font:10px var(--ui)">${esc(l.t)}</text>`}
  for(const q of [p1-1,p2]){const o=cpos(q,L);if(o<=L)
    g+=`<line x1="${X(o).toFixed(1)}" y1="${Y-14}" x2="${X(o).toFixed(1)}" y2="${Y+14}" stroke="var(--accent)" stroke-width="2"/>`}
  g+=`<text x="14" y="${Z_LH-6}" fill="var(--muted)" style="font:10px var(--mono)">1</text>`;
  g+=`<text x="${PX-14}" y="${Z_LH-6}" text-anchor="end" fill="var(--muted)" style="font:10px var(--mono)">${fmt(L)}</text>`;
  return g+`<text x="${PX/2}" y="12" text-anchor="middle" fill="var(--fg)" style="font:600 12.5px var(--ui)">${esc(trunc(d.name,30))}</text><text x="${PX/2}" y="${Z_LH-6}" text-anchor="middle" fill="var(--muted)" style="font:11px var(--mono)">${fmt(p1)}–${fmt(p2)} · ${PREF.lang==='en'?`${fmt(span)} bp of ${fmt(L)}`:`${fmt(span)} pb sur ${fmt(L)}`}</text>`;
}
/* La carte donne la vue d'ensemble/* La carte donne la vue d'ensemble, la séquence donne la précision : une vignette de 560 px
   pour 5 000 pb, c'est 9 bases par pixel, on ne vise pas une base dessus. Le bloc ci-dessous
   montre la séquence entière, la zone en clair, et se laisse parcourir au glisser comme la carte.
   Au-delà de 60 000 pb il n'est pas rendu : la page n'y gagnerait rien. */
/* Sous la carte, la vue séquence de l'application elle-même : mêmes éléments colorés, mêmes
   sites d'enzymes, même brin complémentaire, même graduation que l'onglet « Carte + séquence ».
   Ce n'est pas une copie — c'est renderSeq, appelé sur un autre document et dans un autre
   conteneur ; ce qu'on ajoutera là-bas apparaîtra ici sans rien faire.
   Au-delà de 60 000 pb on s'abstient : la vue entière deviendrait lourde à redessiner. */
const SQ_MAX=60000;
const SQ_VIEW={showEnz:true,showFeat:true,showPrimers:false,showGuides:false,showMarks:false,comp:true,ruler:true,trans:'none'};
function seqPick(d,p1,p2,key,ro){
  if(d.seq.length>SQ_MAX)return`<p class="sub" style="margin:0">Séquence trop longue pour être affichée ici (${fmt(d.seq.length)} pb) : servez-vous des deux champs de bornes.</p>`;
  return`<div class="seqview${ro?' ro':''}"${ro?'':` data-z="${key}"`} data-doc="${d.id}" data-p1="${p1}" data-p2="${p2}"${ro?'':' tabindex="0" role="application"'}
    aria-label="Séquence de ${esc(d.name)}, zone ${fmt(p1)} à ${fmt(p2)}${ro?'':' ; glisser pour choisir la zone à la base près'}"><div class="seqinner"></div></div>`;
}
/* Les vues séquence du panneau sont peintes après coup : renderSeq mesure la largeur du
   conteneur, il doit donc être dans le document. La zone choisie y est passée comme sélection,
   sur une copie du document — celle du plasmide lui-même n'est pas touchée. */
function sqPaint(){
  for(const box of $$('.seqview')){
    const d=docById(+box.dataset.doc),inner=box.querySelector('.seqinner');
    if(!d||!inner||d.seq.length>SQ_MAX)continue;
    const L=d.seq.length,p1=+box.dataset.p1,p2=+box.dataset.p2;
    const dd={...d,sel:{start:p1-1,len:clen(p1,p2,L)+1}};
    renderSeq(dd,inner,box,SQ_VIEW);
    box.dataset.per=dd.per;box.dataset.chpx=dd.chPx;
    const row=inner.querySelector(`.srow[data-r="${Math.floor((p1-1)/dd.per)*dd.per}"]`);
    if(row)box.scrollTop=Math.max(0,row.offsetTop-10);
  }
}
function zonePick(d,p1,p2,key,aide,ro,sync){
  const z=key?zfac(key):1,win=z>1?{z}:null,H=zH(d,win),PX=Z_W*z;
  const zoom=!key?'':`<div class="zzoom"><button class="mini" data-act="zz" data-zk="${key}" data-zd="in" title="Zoomer sur la zone choisie" aria-label="Zoomer">+</button><button class="mini" data-act="zz" data-zk="${key}" data-zd="out" title="Dézoomer" aria-label="Dézoomer"${z<=1?' disabled':''}>−</button><button class="mini" data-act="zz" data-zk="${key}" data-zd="fit" title="Revenir au plasmide entier"${z<=1?' disabled':''}>Ajuster</button><span class="muted">${z>1?`×${z} · ${(d.seq.length/(Z_W*z)).toFixed(z>8?2:1)} pb par pixel · faites défiler pour chercher`:'plasmide entier'}</span></div>`;
  return`<figure class="zbox">${zoom}<div class="zscroll${z>1?' on':''}"><svg class="zpick${ro?' ro':''}"${ro?'':` data-z="${key}"`}${sync?` data-sync1="${sync}1" data-sync2="${sync}2"`:''} data-doc="${d.id}" data-w="${PX}" data-h="${H}"${z>1?` data-z-fac="${z}" style="width:${PX}px;max-width:none"`:''} role="img"
    aria-label="${esc(trStr(aide))} — ${PREF.lang==='en'?`${fmt(p1)} to ${fmt(p2)} of ${fmt(d.seq.length)} bp${ro?'':'; drag on the map to choose the region'}`:`${fmt(p1)} à ${fmt(p2)} sur ${fmt(d.seq.length)} pb${ro?'':' ; glisser sur la carte pour choisir la zone'}`}"
    viewBox="0 0 ${PX} ${H}">${zoneInner(d,p1,p2,win)}</svg></div>${seqPick(d,p1,p2,key,ro)}<figcaption>${esc(trStr(aide))}</figcaption></figure>`;
}
const zoneRO=(d,p1,p2,aide)=>zonePick(d,p1,p2,'',aide,true);
// redessine les reglettes depuis l'etat, quand les bornes changent au clavier
function zpaint(){
  for(const s of $$('.zpick[data-z]')){const d=docById(+s.dataset.doc);
    if(d)s.innerHTML=zoneInner(d,...zget(d,s.dataset.z),s.dataset.zFac?{z:+s.dataset.zFac}:null)}
  sqPaint();
}
let zdrag=null,dsp=null;
// Partage de la largeur entre reglages et resultat : la valeur est gardee d'un rendu a l'autre.
document.addEventListener('pointerdown',e=>{
  const sp=e.target.closest&&e.target.closest('.dsplit');if(!sp||e.button)return;
  const body=sp.parentElement,l=body.querySelector('.wleft');
  dsp={sp,body,x0:e.clientX,w0:l.getBoundingClientRect().width};
  sp.classList.add('on');try{sp.setPointerCapture(e.pointerId)}catch{}e.preventDefault();
});
document.addEventListener('pointermove',e=>{if(!dsp)return;
  const max=Math.max(300,dsp.body.getBoundingClientRect().width-320);
  const w=Math.round(Math.max(260,Math.min(max,dsp.w0+e.clientX-dsp.x0)));
  TS.dw=w;dsp.body.style.setProperty('--dw',w+'px')});
document.addEventListener('pointerup',()=>{if(dsp){dsp.sp.classList.remove('on');dsp=null;
  if(TOOL==='clone')requestAnimationFrame(sqPaint)}});
// une clé désigne soit deux champs de l'état, soit un fragment de la liste (gbp<i>)
function zput(k,p1,p2){
  const g=/^ggp(\d+)$/.exec(k);
  if(g){const q=TS.gg_parts&&TS.gg_parts[+g[1]];if(q){q.i1=String(p1);q.i2=String(p2);q.r='zone'}return}
  const m=/^gbp(\d+)$/.exec(k);
  if(m){const q=TS.gb_parts&&TS.gb_parts[+m[1]];if(q){q.i1=String(p1);q.i2=String(p2);q.r='zone'}return}
  TS[k+'1']=String(p1);TS[k+'2']=String(p2);if(k==='gb_z')TS.gb_src='';
}
function zget(d,k){
  const g=/^ggp(\d+)$/.exec(k);
  if(g){const q=TS.gg_parts&&TS.gg_parts[+g[1]];return q?[zb(d,q.i1),zb(d,q.i2)]:[1,d.seq.length]}
  const m=/^gbp(\d+)$/.exec(k);
  if(m){const q=TS.gb_parts&&TS.gb_parts[+m[1]];return q?[zb(d,q.i1),zb(d,q.i2)]:[1,d.seq.length]}
  return[zb(d,TS[k+'1']),zb(d,TS[k+'2'])];
}
function zset(p1,p2){
  const k=zdrag.k;zput(k,p1,p2);
  const fig=zdrag.s.closest('.zbox')||document;
  const sv=fig.querySelector(`.zpick[data-z="${k}"]`),sq=fig.querySelector(`.seqview[data-z="${k}"]`);
  if(sv)sv.innerHTML=zoneInner(zdrag.d,p1,p2,sv.dataset.zFac?{z:+sv.dataset.zFac}:null);
  if(sq){sq.dataset.p1=p1;sq.dataset.p2=p2;
    // on ne repeint que le surlignage : refaire toute la vue à chaque pixel la rendrait saccadée
    const L=zdrag.d.seq.length,a=p1-1,len=clen(p1,p2,L)+1,b=a+len;
    for(const sp of sq.querySelectorAll('.srow')){const r=+sp.dataset.r,per=+sq.dataset.per||60;
      for(const t of sp.querySelectorAll('.top,.bot')){const txt=t.textContent;
        let o='',on=false;
        for(let q=0;q<txt.length;q++){const i2=r+q,v=cdans(i2,a,len,L);
          if(v!==on){o+=on?'</span>':'<span class="s">';on=v}o+=txt[q]}
        if(on)o+='</span>';t.innerHTML=o}}}
  for(const n of ['1','2']){const sel=zdrag.s.dataset['sync'+n];if(sel){const f=$(sel);if(f)f.value=String(n==='1'?p1:p2)}}
  updateToolOut();
}
// Glisser sur la séquence : on lit la colonne sous le pointeur dans une police à chasse fixe,
// et on la ramène à un numéro de base (un espace tous les dix, d'où le pas de onze).
/* Cliquer un élément annoté le prend comme zone. Cela se décide dès le pointerdown : le glisser
   capture le pointeur, et l'événement « click » n'arrive jamais. L'élément visé n'est pas toujours
   la cible de l'événement — dans la vue séquence les blocs sont empilés — d'où la lecture de tout
   ce qui se trouve sous le pointeur. */
function zoneClick(e,holder){
  const box=holder.closest('.zbox');if(!box)return false;
  const d=docById(+holder.dataset.doc);if(!d)return false;
  const sous=document.elementsFromPoint?document.elementsFromPoint(e.clientX,e.clientY):[e.target];
  let fe=null;
  for(const el of sous){if(!box.contains(el))continue;const c=el.closest&&el.closest('[data-zf],[data-f]');if(c){fe=c;break}}
  if(!fe)return false;
  let start,len;
  if(fe.dataset.zf){const[a,b]=fe.dataset.zf.split(':');start=+a;len=+b}
  else{const f=d.features[+fe.dataset.f];if(!f)return false;start=f.start;len=f.len}
  const L=d.seq.length,f=d.features.find(x=>x.start===start&&x.len===len),fin=((start+len-1)%L)+1;
  // Maj + clic : la zone garde son début et s'étend jusqu'à la fin de l'élément cliqué, ce qui
  // permet de prendre plusieurs éléments voisins d'un coup. Une zone reste un seul morceau
  // d'ADN continu : deux régions séparées, ce sont deux fragments de la liste.
  if(e.shiftKey){const[d1]=zget(d,holder.dataset.z),n=clen(d1,fin,L)+1;
    zput(holder.dataset.z,d1,fin);renderTool();
    toast(`Zone étendue jusqu'à « ${f?trunc(f.name,24):'l’élément'} » : ${fmt(n)} pb`);return true}
  zput(holder.dataset.z,start+1,fin);
  renderTool();
  toast(`« ${f?trunc(f.name,30):'élément'} » pris comme zone (${fmt(len)} pb) · Maj + clic pour étendre`);
  return true;
}
document.addEventListener('pointerdown',e=>{
  const q=e.target.closest&&e.target.closest('.seqview');if(!q||e.button||!q.dataset.z)return;
  if(zoneClick(e,q)){e.preventDefault();return}
  if(!e.target.closest('.top,.bot,.rul'))return;
  const d=docById(+q.dataset.doc);if(!d)return;
  const L=d.seq.length,per=+q.dataset.per||60,cw=+q.dataset.chpx||7.8;
  const pos=(cx,cy)=>{
    const el=document.elementFromPoint(cx,cy),row=el&&el.closest&&el.closest('.srow');if(!row)return null;
    const r=+row.dataset.r,rect=row.querySelector('.top').getBoundingClientRect(),n=Math.min(per,L-r);
    return r+Math.max(0,Math.min(n-1,Math.floor((cx-rect.left)/cw)))+1};
  const a=pos(e.clientX,e.clientY);if(a==null)return;
  zdrag={s:q,d,k:q.dataset.z,pos,a};
  try{q.setPointerCapture(e.pointerId)}catch{}
  zset(a,a);e.preventDefault();
});
document.addEventListener('pointerdown',e=>{
  const s=e.target.closest&&e.target.closest('.zpick');if(!s||e.button||!s.dataset.z)return;
  if(zoneClick(e,s)){e.preventDefault();return}
  const d=docById(+s.dataset.doc);if(!d)return;
  const L=d.seq.length,W=+s.dataset.w,H=+s.dataset.h;
  const pos=(cx,cy)=>{const r=s.getBoundingClientRect(),vx=(cx-r.left)/r.width*W,vy=(cy-r.top)/r.height*H;
    if(d.circular&&!s.dataset.zFac){let a=Math.atan2(vy-170,vx-W/2)+Math.PI/2;a=(a%(2*Math.PI)+2*Math.PI)%(2*Math.PI);
      return Math.max(1,Math.min(L,Math.round(a/(2*Math.PI)*L)+1))}
    return Math.max(1,Math.min(L,Math.round((vx-14)/(W-28)*L)+1))};
  const a=pos(e.clientX,e.clientY);zdrag={s,d,k:s.dataset.z,pos,a};
  try{s.setPointerCapture(e.pointerId)}catch{}
  zset(a,a);e.preventDefault();
});
// sur un plasmide circulaire la zone suit le sens du tracé : partir à reculons la fait passer par l'origine
document.addEventListener('pointermove',e=>{if(!zdrag)return;const c=zdrag.pos(e.clientX,e.clientY);
  if(c==null)return;
  zset(...(zdrag.d.circular?[zdrag.a,c]:[Math.min(zdrag.a,c),Math.max(zdrag.a,c)]))});
document.addEventListener('pointerup',()=>{if(zdrag){zdrag=null;renderTool()}});
function thumbSVG(d){
  const L=d.seq.length;
  if(d.circular){const c=48,R=30;let g=`<circle cx="${c}" cy="${c}" r="${R}" fill="none" stroke="var(--fg)" stroke-width="1.2"/>`;
    for(const f of d.features){if(f.hidden||f.len>=L*.999)continue;const a0=f.start/L*2*Math.PI-Math.PI/2,a1=(f.start+f.len)/L*2*Math.PI-Math.PI/2,lg=f.len>L/2?1:0,r=R+5;
      g+=`<path d="M${(c+r*Math.cos(a0)).toFixed(1)} ${(c+r*Math.sin(a0)).toFixed(1)}A${r} ${r} 0 ${lg} 1 ${(c+r*Math.cos(a1)).toFixed(1)} ${(c+r*Math.sin(a1)).toFixed(1)}" fill="none" stroke="${col(f.color)}" stroke-width="5"/>`}
    return`<svg class="thumb" viewBox="0 0 96 96" role="img" aria-label="${esc(d.name)}, ${fmt(L)} pb">${g}<text x="${c}" y="${c+3}" text-anchor="middle" fill="var(--muted)" style="font:9px var(--mono)">${fmt(L)} pb</text></svg>`}
  const X=p=>8+p/L*134;let g=`<line x1="8" y1="28" x2="142" y2="28" stroke="var(--fg)" stroke-width="1.2"/>`;
  for(const f of d.features)if(!f.hidden)for(const[a,b]of segs(f.start,f.len,L))g+=`<rect x="${X(a).toFixed(1)}" y="${f.dir<0?30:21}" width="${Math.max(1,X(b)-X(a)).toFixed(1)}" height="5" fill="${col(f.color)}"/>`;
  return`<svg class="thumb lin" viewBox="0 0 150 60" role="img" aria-label="${esc(d.name)}, ${fmt(L)} pb">${g}<text x="75" y="52" text-anchor="middle" fill="var(--muted)" style="font:9px var(--mono)">${fmt(L)} pb</text></svg>`;
}
function viewHist(){
  const t=x=>new Date(x).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',second:'2-digit'}),H=S.hist,after=k=>k===H.length-1?S:H[k+1].snap;
  const fig=(d,cap)=>`<figure>${thumbSVG(d)}<figcaption>${esc(trunc(cap,26))}</figcaption></figure>`;
  const org=S.origin?`<div class="origin"><b>Origine de ce document</b><p>${esc(S.origin.text)}</p><div class="thumbs">${S.origin.parents.map(q=>fig(q,q.name)).join('<span class="plus">+</span>')}<span class="arrow">→</span>${fig(S.origin.product||S,S.name)}</div></div>`:'';
  return`<div class="tablebar"><span class="muted">Ce qui a été fait sur « ${esc(S.name)} » (50 modifications au plus), avec le plasmide avant et après chaque étape. Revenir à un état annule les modifications plus récentes ; « Rétablir » les refait.</span></div>${org}
  <ol class="hlist"><li class="now"><div class="hl"><b>État actuel</b><span class="muted">${fmt(S.seq.length)} pb · ${S.features.length} éléments · ${S.primers.length} amorces</span></div><div class="thumbs">${fig(S,S.name)}</div></li>
  ${H.map((h,k)=>({h,k})).reverse().map(({h,k})=>`<li><div class="hl"><b>${esc(h.label)}</b><span class="muted">${t(h.t)}</span></div><div class="thumbs">${fig(h.snap,'avant')}<span class="arrow">→</span>${fig(after(k),'après')}</div><button class="mini" data-act="histgo" data-confirm="1" data-hk="${k}" title="Annuler cette modification et toutes les suivantes">Revenir avant cette modification</button></li>`).join('')}
  <li><div class="hl"><b>Ouverture du document</b><span class="muted">${t(S.created)}</span></div></li></ol>${S.redo.length?`<p class="sub" style="padding:0 16px 16px">${S.redo.length} modification(s) annulée(s) peuvent être rétablies (${modKey('⇧','Z')}).</p>`:''}`;
}

