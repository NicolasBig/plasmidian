/* ---------- Données partagées : pack local + pack en ligne ---------- */
function buildPack(){return{format:PACKFMT,version:1,exported:new Date().toISOString(),enzymes:loadList(ENZKEY),ladders:loadList(LADKEY),enzymeSets:loadList(SETKEY),codonTables:loadList(CUKEY),features:libLoad(),preferences:{lang:PREF.lang,theme:PREF.theme,accent:PREF.accent,codonTable:PREF.codonTable}}}
function mergePack(p,silent){
  if(!p||p.format!==PACKFMT)throw new Error('ce fichier n’est pas un pack Atelier Plasmide');
  let nE=0,nL=0,nS=0,nT=0,nF=0;
  if(Array.isArray(p.enzymes)&&p.enzymes.length){const before=loadList(ENZKEY),known=new Set(before.map(x=>String(x.name).toLowerCase())),add=p.enzymes.filter(x=>x&&x.name&&!known.has(String(x.name).toLowerCase()));
    if(add.length){try{addEnzymes(add)}catch{}saveList(ENZKEY,[...before,...add]);nE=add.length}}
  if(Array.isArray(p.ladders)&&p.ladders.length){const before=loadList(LADKEY),add=p.ladders.filter(x=>x&&x.name&&!before.some(y=>y.name===x.name));if(add.length){saveList(LADKEY,[...before,...add]);nL=add.length}}
  if(Array.isArray(p.enzymeSets)&&p.enzymeSets.length){const before=loadList(SETKEY),add=p.enzymeSets.filter(x=>x&&x.name&&!BUILTIN_SETS.some(b=>b.name===x.name)&&!before.some(y=>y.name===x.name));if(add.length){saveList(SETKEY,[...before,...add]);nS=add.length}}
  if(Array.isArray(p.codonTables)&&p.codonTables.length){const before=loadList(CUKEY),add=p.codonTables.filter(x=>x&&x.name&&!CU_REL[x.name]&&!before.some(y=>y.name===x.name));if(add.length){saveList(CUKEY,[...before,...add]);nT=add.length}}
  if(Array.isArray(p.features)&&p.features.length){const before=libLoad(),key=x=>x.name+'|'+x.seq,add=p.features.filter(x=>x&&x.seq&&!before.some(y=>key(y)===key(x)));if(add.length){libSave([...before,...add]);nF=add.length}}
  DOCS.forEach(refresh);renderAll();saveSession();
  if(!silent)toast(`Pack fusionné : ${nE} enzymes, ${nL} marqueurs, ${nS} jeux, ${nT} tables, ${nF} éléments ajoutés.`);
  return{enzymes:nE,ladders:nL,sets:nS,tables:nT,features:nF}}
function syncPack(quiet){const u=(PREF.packUrl||'').trim();
  if(!u){if(!quiet)toast('Indiquez d’abord l’adresse d’un pack partagé.');return}
  PKSTATE={state:'load'};if(TOOL==='prefs')renderTool();
  fetch(u,{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject(new Error('réponse '+r.status+' du serveur')))
    .then(j=>{const c=mergePack(j,true);PKSTATE={state:'ok',...c};if(TOOL==='prefs')renderTool();
      if(!quiet)toast(`Pack chargé : ${c.enzymes} enzymes, ${c.ladders} marqueurs, ${c.sets} jeux, ${c.tables} tables, ${c.features} éléments.`)})
    .catch(e=>{PKSTATE={state:'err',msg:/fetch|network|Failed|CORS|bloqu/i.test(e.message||'')?'le navigateur a bloqué l’appel (CORS ou hors ligne)':e.message};if(TOOL==='prefs')renderTool()})}
// banque d’éléments en ligne : JSON {features:[{name,type,seq,dir}]}, mise en mémoire, silencieuse hors ligne
const LIBURLKEY='atelier-plasmide.liburl';
let LKSTATE=null,LIBURLMEM=null;
function onlineLib(){if(LIBURLMEM)return LIBURLMEM.features;try{const c=JSON.parse(localStorage.getItem(LIBURLKEY));if(c&&Array.isArray(c.features))return(LIBURLMEM={at:c.at||0,url:c.url||'',features:c.features.filter(x=>x&&x.name&&x.seq)}).features}catch{}return[]}
function onlineInfo(){if(LIBURLMEM)return{at:LIBURLMEM.at,url:LIBURLMEM.url,n:LIBURLMEM.features.length};try{const c=JSON.parse(localStorage.getItem(LIBURLKEY));if(c&&Array.isArray(c.features))return{at:c.at||0,url:c.url||'',n:c.features.length}}catch{}return null}
function libEntries(){const base=libLoad(),seen=new Set(base.map(x=>x.name+'|'+x.seq)),out=[...base];
  for(const e of onlineLib()){const k=e.name+'|'+e.seq;if(!seen.has(k)){seen.add(k);out.push({...e,source:'bibliothèque en ligne'})}}return out}
function mergeLibJson(j){
  const arr=Array.isArray(j)?j:j&&j.format===PACKFMT?j.features:j&&Array.isArray(j.features)?j.features:null;
  if(!arr)throw new Error('ni un pack ni une bibliothèque d’éléments ({features:[…]})');
  const clean=[];for(const x of arr){if(!x||!x.seq||!x.name)continue;const s=String(x.seq).toUpperCase().replace(/[^ACGTN]/g,'');if(s.length<15)continue;
    clean.push({name:String(x.name),type:FTYPES.includes(x.type)?x.type:'misc_feature',seq:s,dir:x.dir===-1?-1:x.dir===0?0:1})}
  LIBURLMEM={at:Date.now(),url:(PREF.libUrl||'').trim(),features:clean};
  try{localStorage.setItem(LIBURLKEY,JSON.stringify(LIBURLMEM))}catch{}
  return clean.length}
function syncLib(quiet){const u=(PREF.libUrl||'').trim();
  if(!u){if(!quiet)toast('Indiquez d’abord l’adresse d’une bibliothèque en ligne.');return}
  if(typeof navigator!=='undefined'&&navigator&&navigator.onLine===false){LKSTATE={state:'off'};if(TOOL==='prefs')renderTool();return}
  LKSTATE={state:'load'};if(TOOL==='prefs')renderTool();
  fetch(u,{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject(new Error('réponse '+r.status+' du serveur')))
    .then(j=>{const n=mergeLibJson(j);LKSTATE={state:'ok',n,at:Date.now()};if(TOOL==='prefs')renderTool();
      if(!quiet)toast(`Bibliothèque en ligne chargée : ${n} élément${n>1?'s':''} utilisable${n>1?'s':''} pour la détection.`)})
    .catch(e=>{LKSTATE={state:'err',msg:/fetch|network|Failed|CORS|bloqu/i.test(e.message||'')?'le navigateur a bloqué l’appel (CORS ou hors ligne)':e.message};if(TOOL==='prefs')renderTool()})}
function autoAnnotate(d){if(!PREF.autodetect||!d||d.demo||!d.seq)return 0;
  let add=[];try{add=annotateFrom(d,libEntries())}catch{}
  if(!add.length)return 0;return proposeAnnot(d,add)}
function prefField(t,isChange){const k=t.dataset.pref;if(!k)return;
  const v=t.type==='checkbox'?t.checked:t.value;PREF[k]=v;prefSave();
  if(k.startsWith('tm')){pushTm();for(const d of DOCS)refresh(d);renderAll();return}
  if(k==='lang'){document.documentElement.lang=v==='en'?'en':'fr';if(v!=='en')untranslateDOM();buildToolbar();bindShell();renderAll();trAll();return}
  if(k==='theme'||k==='accent'){applyAppearance();if(isChange)renderTool();return}
  if(k==='reopen'&&!v){try{localStorage.removeItem(SESSIONKEY)}catch{}}
  if(isChange||t.type==='checkbox')renderTool()}
function toolPrefs(){const ses=sessionInfo(),pk=PKSTATE,lk=LKSTATE,li=onlineInfo();
  const counts=`${loadList(ENZKEY).length} enzymes importées · ${loadList(LADKEY).length} marqueurs · ${enzSets().length} jeux · ${loadList(CUKEY).length} tables · ${libLoad().length} éléments`;
  return`<p class="sub">Ces réglages restent dans ce navigateur. Le fichier <b>index.html</b> fonctionne à l’identique sous macOS, Windows et Ubuntu : aucun logiciel à installer.</p>
  <fieldset class="fs"><legend>Langue et apparence</legend>
   ${field('pref-lang','Langue',`<select id="pref-lang" data-pref="lang">${opt('fr','Français',PREF.lang!=='en')}${opt('en','Anglais (bêta)',PREF.lang==='en')}</select>`)}
   ${field('pref-theme','Thème',`<select id="pref-theme" data-pref="theme">${opt('system','Système',PREF.theme==='system')}${opt('light','Clair',PREF.theme==='light')}${opt('dark','Sombre',PREF.theme==='dark')}</select>`)}
   ${field('pref-codon','Table de codons par défaut',`<select id="pref-codon" data-pref="codonTable">${cuTables().map(t=>opt(t.name,t.name+(t.builtin?' (intégrée)':''),t.name===(PREF.codonTable||'Homo sapiens'))).join('')}</select>`)}
   <p class="sub">Sert à la traduction inverse (protéine → ADN) : chaque acide aminé reçoit le codon le plus fréquent de cette table. « Homo sapiens » par défaut ; les tables importées sont aussi proposées.</p>
   <div class="field"><span class="lbl">Couleur d’accent</span><div class="inline">${ACCENTS.map(([hex,lab])=>`<button class="mini" data-act="pref-accent" data-accent="${hex}">${lab}</button>`).join('')}</div></div>
   ${field('pref-accent','Couleur personnalisée',`<input id="pref-accent" type="color" data-pref="accent" value="${esc(PREF.accent||'#0d6a74')}">`)}
   <p class="sub">La version anglaise couvre toute l’interface : onglets, tableaux, outils, messages brefs et bulles d’aide.</p>
  </fieldset>
  <fieldset class="fs"><legend>Conditions de calcul de la Tm</legend>
   <div class="inline">${Object.entries(TM_PRESETS).map(([k,[,c]])=>`<button class="mini" data-act="tm-preset" data-tmp="${k}"${Object.keys(c).every(x=>Math.abs((+PREF['tm'+x[0].toUpperCase()+x.slice(1)]||0)-c[x])<1e-9)?' aria-pressed="true"':''}>${esc(tmPresetNom(k))}</button>`).join('')}</div>
   <div class="form two">
    ${field('pref-tmmono','Sel monovalent Na⁺ + K⁺ + Tris/2 (mM)',`<input id="pref-tmmono" type="number" min="0" max="1000" step="1" data-pref="tmMono" value="${PREF.tmMono}">`)}
    ${field('pref-tmmg','Mg²⁺ (mM)',`<input id="pref-tmmg" type="number" min="0" max="20" step="0.1" data-pref="tmMg" value="${PREF.tmMg}">`)}
    ${field('pref-tmdntp','dNTP totaux (mM)',`<input id="pref-tmdntp" type="number" min="0" max="20" step="0.1" data-pref="tmDntp" value="${PREF.tmDntp}">`)}
    ${field('pref-tmoligo','Amorce (nM)',`<input id="pref-tmoligo" type="number" min="1" max="10000" step="10" data-pref="tmOligo" value="${PREF.tmOligo}">`)}
   </div>
   <p class="sub">${PREF.lang==='en'
     ?`Every Tm in the software — primers, overlaps, mutagenesis, guides — is computed under these conditions, recalled under each table: ${tmCondTxt()}.`
     :`Toutes les Tm du logiciel — amorces, chevauchements, mutagenèse, guides — sont calculées dans ces conditions, rappelées sous chaque tableau : ${tmCondTxt()}.`}</p>
  </fieldset>
  <fieldset class="fs"><legend>Démarrage</legend>
   <label class="inline"><input type="checkbox" data-pref="reopen"${PREF.reopen?' checked':''}> Rouvrir le dernier travail au démarrage</label>
   <label class="inline"><input type="checkbox" data-pref="autodetect"${PREF.autodetect?' checked':''}> Proposer les éléments reconnus à l’ouverture d’un fichier</label>
   ${field('pref-liburl','Bibliothèque d’éléments en ligne (JSON)',`<input id="pref-liburl" data-pref="libUrl" value="${esc(PREF.libUrl||'')}" placeholder="https://…/bibliotheque-elements.json" spellcheck="false" autocomplete="off">`)}
   <label class="inline"><input type="checkbox" data-pref="libAuto"${PREF.libAuto?' checked':''}> Charger cette bibliothèque à chaque démarrage (silencieux hors ligne)</label>
   <div class="inline"><button class="mini" data-act="lib-sync"${PREF.libUrl?'':' disabled'}>Charger maintenant</button></div>
   ${lk&&lk.state==='err'?`<p class="bad" style="margin:0">${esc(lk.msg)}</p>`:lk&&lk.state==='ok'?`<p class="ok" style="margin:0">Bibliothèque en ligne : ${lk.n} élément${lk.n>1?'s':''} chargé${lk.n>1?'s':''}.</p>`:lk&&lk.state==='off'?'<p class="muted" style="margin:0">Hors ligne : détection sur la base locale uniquement.</p>':li?`<p class="muted" style="margin:0">Bibliothèque en ligne en mémoire : ${li.n} élément${li.n>1?'s':''} (chargés le ${new Date(li.at).toLocaleString('fr-FR')}).</p>`:''}
   <p class="sub">Le fichier JSON contient <span class="mono">{features:[{name, type, seq, dir}]}</span> (un pack partagé convient aussi). Au scan, chaque séquence est cherchée à l’identique avec la base locale ; sans connexion, la copie en mémoire est utilisée, sinon la base locale seule.</p>
   <p class="sub">${ses?`Dernière sauvegarde : ${new Date(ses.t).toLocaleString('fr-FR')} · ${ses.n} document(s).`:'Aucun travail enregistré pour le moment.'}</p>
   <div class="inline"><button class="mini" data-act="pref-session-forget" data-confirm="1"${ses?'':' disabled'}>Oublier la session enregistrée</button></div>
  </fieldset>
  <fieldset class="fs"><legend>Données partagées entre collaborateurs</legend>
   <p class="sub">Un « pack » rassemble vos enzymes importées, marqueurs de taille, jeux d’enzymes, tables de codons et éléments de bibliothèque. Envoyez-le avec le fichier HTML : tout le monde travaille alors avec les mêmes données.</p><p class="sub">${counts}.</p>
   <div class="inline"><button class="btn primary" data-act="pref-export">Enregistrer un pack</button><label class="btn" for="packfile">Importer un pack…</label><input id="packfile" type="file" accept=".json,application/json" hidden></div>
   ${field('pref-packurl','Pack partagé en ligne (JSON)',`<input id="pref-packurl" data-pref="packUrl" value="${esc(PREF.packUrl||'')}" placeholder="https://…/atelier-donnees.json" spellcheck="false" autocomplete="off">`)}
   <label class="inline"><input type="checkbox" data-pref="packAuto"${PREF.packAuto?' checked':''}> Charger ce pack à chaque démarrage (la première requête réseau est la vôtre)</label>
   <div class="inline"><button class="mini" data-act="pref-sync"${PREF.packUrl?'':' disabled'}>Charger maintenant</button></div>
   ${pk&&pk.state==='err'?`<p class="bad" style="margin:0">${esc(pk.msg)}</p>`:pk&&pk.state==='ok'?`<p class="ok" style="margin:0">Pack chargé : ${pk.enzymes} enzymes, ${pk.ladders} marqueurs, ${pk.sets} jeux, ${pk.tables} tables, ${pk.features} éléments.</p>`:''}
  </fieldset>
  <details class="box"><summary>Réinitialiser</summary><div><p class="sub">Efface les réglages d’affichage et de langue, pas vos données ni vos documents.</p><div class="inline"><button class="mini" data-act="pref-reset" data-confirm="1">Rétablir les réglages par défaut</button></div></div></details>`}

const VIEW={showGuides:true,comp:true,trans:'cds',lastTrans:'cds',showEnz:true,showFeat:true,showPrimers:true,showMarks:true,ruler:true};
try{Object.assign(VIEW,JSON.parse(localStorage.getItem('atelier-plasmide.vue'))||{})}catch{}
const saveView=()=>{try{localStorage.setItem('atelier-plasmide.vue',JSON.stringify(VIEW))}catch{}};
const PSTATS=[['tm','Tm'],['gc','% GC'],['len','Longueur'],['clamp','Pince GC'],['mw','Masse'],['struct','Structures']],PCOLS=new Set(['tm','gc','len','clamp','struct']);
const ENZSRC={all:'Toutes les enzymes de la liste',six:'Sites de 6 pb ou plus',four:'Sites de 4 et 5 pb',iis:'Type IIS (Golden Gate)',user:'Mes enzymes importées'};
const COUNTS=[['1','1 site'],['2','2 sites'],['3','3 sites'],['4','plus de 3'],['0','ne coupent pas']];
const showsMap=()=>TAB==='map'||TAB==='split',showsSeq=()=>TAB==='seq'||TAB==='split';
const DOC=()=>S,VW=()=>VIEW;
const hint=t=>`<span class="hint" tabindex="0" data-tip="${esc(t)}" aria-label="Aide : ${esc(t)}">?</span>`;
const HELP={
  'pref-tmmono':'Concentration en cations monovalents : Na⁺ + K⁺ + Tris/2, en millimoles par litre. Un tampon de PCR classique apporte environ 50 mM de KCl. C’est l’écrantage des charges du squelette phosphate : plus il y a de sel, plus le duplex est stable, et plus la Tm monte.',
  'pref-tmmg':'Mg²⁺ libre du tampon, en mM. Il stabilise bien plus qu’un ion monovalent : 1,5 mM remonte la Tm de plusieurs degrés. À 0, le calcul n’applique que la correction monovalente (Owczarzy 2004) ; au-dessus, la correction au magnésium (Owczarzy 2008).',
  'pref-tmdntp':'Concentration totale des quatre dNTP, en mM (0,2 mM chacun fait 0,8 mM). Les dNTP chélatent le Mg²⁺ : le calcul en déduit le magnésium réellement libre, seul actif sur la Tm. À dNTP égal ou supérieur au Mg²⁺, il n’en reste presque rien.',
  'pref-tmoligo':'Concentration de l’amorce, en nM, supposée en large excès sur la matrice comme en PCR. 250 nM est l’usage, et le réglage par défaut des calculateurs en ligne. Doubler la concentration monte la Tm d’environ 1 °C.',
  'meth-src':'D’où vient cet ADN, ce qui décide de sa méthylation. Une souche de clonage ordinaire (DH5α, TOP10, XL1-Blue, JM109, BL21) est <b>dam+ dcm+</b> : Dam méthyle l’adénine de chaque GATC, Dcm la seconde cytosine de chaque CCWGG. Une enzyme dont le site chevauche une de ces marques ne coupe plus — c’est la première cause d’une digestion qui échoue sans raison visible sur la carte. Les souches <b>dam− dcm−</b> (JM110, SCS110, INV110) donnent un ADN nu, comme un produit de PCR ou un fragment synthétisé. Les sites bloqués sont barrés dans le tableau et ne coupent ni dans la digestion, ni sur le gel, ni dans les outils de clonage. Sensibilités tirées du tableau Dam-Dcm de New England Biolabs.',
  'gel-agar':'Pourcentage d’agarose. Il fixe la plage de tailles bien séparées : 0,7 % (0,5–20 kb), 1 % (0,3–12 kb, par défaut), 1,5 % (0,15–6 kb), 2 % (80 pb–3 kb).',
  'gel-buf':'Tampon de migration. TAE (Tris-acétate-EDTA) : faible force ionique, migration plus rapide, meilleure séparation au-delà de 10 kb, mais pouvoir tampon faible qui s’épuise sur une migration longue ou à fort voltage. TBE (Tris-borate-EDTA) : force ionique plus élevée, migration d’environ 10 à 15 % plus lente, bandes plus nettes et meilleure séparation en dessous de 1 kb ; en revanche il résout moins bien les grands fragments et le borate gêne certaines extractions de gel et réactions enzymatiques ensuite.',
  'gel-run':'Durée de la migration, exprimée en part de la hauteur du gel atteinte par le front de bleu. Court : les bandes restent groupées en haut. Long : elles s’écartent, et les plus petits fragments finissent par migrer avec le front, puis sortir du gel. Le trait en pointillés marque ce front.',
  'gel-lad':'Marqueur de taille déposé en piste M. Tailles reprises des notices des fabricants : vérifiez celles de votre lot. Vous pouvez importer votre propre marqueur plus bas. Par défaut : GeneRuler 1 kb.',
  'pcr-fn':'Nom affiché sur le produit et dans l’onglet Amorces.','pcr-rn':'Nom affiché sur le produit et dans l’onglet Amorces.',
  'pcr-f':'Séquence 5′→3′. Les 15 dernières bases (côté 3′) doivent s’apparier exactement à la matrice ; la partie 5′ peut porter une queue (site de restriction, chevauchement).',
  'pcr-r':'Séquence 5′→3′ de l’amorce opposée. Mêmes règles : 15 bases exactes côté 3′, queue 5′ libre.',
  'rc_v-doc':'Plasmide qui reçoit l’insert.','rc_i-doc':'Document qui fournit l’insert : plasmide donneur ou produit de PCR.',
  'rc_v-a':'Premier point de coupure du vecteur. La même enzyme choisie deux fois ouvre le plasmide en un seul point.','rc_v-b':'Second point de coupure du vecteur.',
  'rc_i-a':'Premier point de coupure de l’insert. Pour un produit de PCR, « Extrémité » garde le bout tel quel (franc).','rc_i-b':'Second point de coupure de l’insert.',
  'gb-meth':'Préréglage des chevauchements : Gibson Assembly 20–40 pb (Tm ≥ 50 °C), NEBuilder HiFi 20–30 pb (Tm ≥ 48 °C, par défaut), In-Fusion 15 pb exactement. Valeurs courantes : vérifiez le protocole de votre kit. Vous pouvez ensuite modifier chaque valeur.',
  'gb-v':'Plasmide receveur.',
  'gb-open':'Comment le vecteur est linéarisé. <b>Par coupure</b> : il est digéré entre les deux sites choisis, les points d’ouverture possibles sont donc ceux qu’offrent les enzymes. <b>Par PCR</b> : vous désignez la zone du plasmide qui servira de squelette, et deux amorces l’amplifient telle quelle. Tout ce qui est en dehors n’est pas amplifié, donc absent du construit : c’est la façon de retirer un segment entier qu’aucun site utilisable ne borde. Le produit se digère ensuite par DpnI, qui coupe l’ADN méthylé et élimine ainsi la matrice plasmidique sans toucher au produit de PCR.',
  'gb-mode':'Le même choix, dit dans un sens ou dans l’autre. <b>La zone gardée</b> : vous délimitez le squelette, et tout le reste part. <b>Le segment à remplacer</b> : vous délimitez ce qui s’en va, et l’insert prend sa place — c’est la façon de penser d’un remplacement de cassette, et la carte surligne alors le morceau qui disparaît.',
  'gb-src':'Raccourci pour remplir les deux bornes. <b>Prendre cette zone</b> : la sélection ou l’élément annoté devient le vecteur. <b>Prendre tout sauf</b> : c’est le complément qui devient le vecteur, autrement dit l’élément choisi disparaît du construit. Les bornes restent modifiables ensuite, à la main ou en glissant sur la carte.',
  'gb-z1':'Première base amplifiée, numérotée comme dans la séquence. Sur un plasmide circulaire, une dernière base inférieure à la première est acceptée : la zone passe alors par l’origine, ce qui est le cas courant quand on retire un élément interne.',
  'gb-z2':'Dernière base amplifiée. La carte sous les deux champs montre en clair ce qui est gardé et en estompé ce qui ne l’est pas ; on peut y glisser pour choisir la zone.',
  'gb-i':'Plasmide d’où vient l’insert. Ce peut être le même document que le vecteur : on déplace alors une région d’un plasmide dans un autre endroit de lui-même.',
  'gb-ir':'Ce qui sera amplifié puis inséré : toute la séquence du donneur, la sélection en cours, ou une zone que vous délimitez sur la carte.',
  'gb-i1':'Première base de l’insert, numérotée comme dans la séquence du donneur.',
  'gb-i2':'Dernière base de l’insert. La carte sous les deux champs montre la zone amplifiée ; on peut y glisser pour la choisir.',
  'gb-va':'Fin du vecteur côté 5′ de l’insert : l’insert est placé juste après ce point.',
  'gb-vb':'Début du vecteur côté 3′ de l’insert. La région entre les deux coupures est retirée ; la même coupure deux fois ouvre simplement le plasmide.',
  'gb-i':'Document qui fournit l’insert.','gb-ir':'Séquence entière du document, ou sa sélection actuelle.','gb-flip':'Antisens : l’insert est placé en complémentaire inversé.',
  'gb-ovmin':'Longueur minimale du chevauchement homologue au vecteur, ajouté en 5′ de chaque amorce. Par défaut : 20 pb.',
  'gb-ovmax':'Longueur maximale du chevauchement. L’outil part du minimum et l’allonge jusqu’à atteindre la Tm minimale du chevauchement. Par défaut : 30 pb.',
  'gb-tmov':'Tm minimale du chevauchement (plus proches voisins). Par défaut : 48 °C. Mettez 0 pour garder la longueur minimale.',
  'pd-app':'Préréglages : qPCR (produit court, Tm 60 °C), PCR classique, séquençage. « Personnalisée » garde vos valeurs.',
  'pd-reg':'Document entier, à l’intérieur de la sélection, ou produit qui contient la sélection (utile pour encadrer une mutation ou une jonction).',
  'pd-dtm':'Écart de Tm accepté entre les deux amorces. Au-delà, le couple est pénalisé. 1 à 2 °C est l’usage.',
  'fd-k':'Longueur des graines exactes qui amorcent la recherche. Une graine courte trouve des régions plus éloignées mais prend plus de temps ; une graine longue va plus vite.',
  'fd-min':'Score minimal pour qu’une région soit listée. 24 correspond à une douzaine de bases identiques d’affilée.',
  'gn-src':'Séquence sur laquelle les codons sont comptés. « Aucune » donne la table générique, indépendante du document ouvert : le code génétique seul, ou la table d’usage de référence si vous en avez choisi une.',
  'cr-gen':'Génome servant de référence chez CHOPCHOP et chez CRISPOR : le bouton « Envoyer » y inscrit le code vérifié de ce génome. « Choisir le génome sur place » laisse leur formulaire sur son choix par défaut, à corriger chez eux. « Aucun génome » ne vaut que pour CRISPOR : il rend alors les scores d’efficacité sans chercher de hors-cibles, ce qui est le cas d’un plasmide qui n’appartient à aucun génome.',
  'gn-tab':'Table d’usage servant de référence pour les poids, le CAI et le repérage des codons rares. Sept tables sont intégrées (E. coli K-12, Homo sapiens, S. cerevisiae, P. pastoris, CHO, Sf9, A. thaliana) : elles portent la proportion de chaque codon dans sa famille, en valeurs publiées arrondies au centième, ce qui suffit à tout ce que l’outil calcule. Vous pouvez en ajouter d’autres, importées ou construites sur vos propres CDS.',
  'gn-name':'Nom sous lequel la table sera rangée dans la bibliothèque de ce navigateur.',
  'bk-src':'Banque interrogée. NCBI Nucleotide rend un enregistrement GenBank complet, avec les éléments annotés. Ensembl et UniProt rendent du FASTA, sans annotation.',
  'bk-id':'Numéro d’accession ou identifiant, par exemple NM_000249.4, NC_005816, ENSG00000139618 ou P04637. Une adresse complète de fichier est aussi acceptée avec « Adresse directe ».',
  'cr-nuc':'Nucléase et son PAM. Le PAM doit suivre (Cas9) ou précéder (Cas12a) le protospacer dans la séquence ; il n’est pas dans l’ARN guide.',
  'cr-reg':'Partie du document où chercher les coupures. Sélectionnez d’abord une région dans la séquence ou sur la carte pour la proposer ici.',
  'cr-gc':'Plage de GC acceptée pour le protospacer, en pourcentage, sous la forme 30-80.',
  'cr-mm':'Nombre de mésappariements toléré pour qu’un site des séquences cochées compte comme site proche. 3 est l’usage courant.',
  'cr-win':'Les guides gardés sont ceux dont la coupure tombe dans la sélection ou à moins de cette distance. Pour une réparation HDR, une coupure à moins de 10 pb de la modification donne les meilleurs rendements.',
  'hd-arm':'Longueur de chaque bras d’homologie, de part et d’autre de tout ce qui change. 40 nt est un bon point de départ ; en dessous de 20 nt la recombinaison chute.',
  'hd-strand':'Brin de l’oligo commandé. Par défaut, le brin opposé au protospacer, souvent plus efficace (Richardson et al. 2016). La séquence est la même, lue dans l’autre sens.',
  'hd-x':'Séquence qui remplace la sélection, ou qui est insérée. Seuls A, C, G et T sont gardés.',
  'cr-clone':'Extensions ajoutées aux deux oligos pour les cloner dans le vecteur choisi, après hybridation.',
  'gw-rx':'BP : un produit PCR ou un clone à sites attB recombine avec un vecteur donneur attP (pDONR) pour donner un clone d’entrée à sites attL. LR : un clone d’entrée attL recombine avec un vecteur de destination attR pour donner le clone d’expression, à sites attB.',
  'gw-d':'Document qui apporte l’insert : le segment compris entre ses deux sites att part dans le produit.',
  'gw-v':'Vecteur qui reçoit l’insert : le segment entre ses deux sites att (souvent ccdB) est remplacé.',
  'ta-cut':'Endroit où le vecteur circulaire est ouvert pour recevoir l’insert. Pour un vrai vecteur T du commerce, prenez le site de la cassette de clonage.',
  'ta-v':'Vecteur linéarisé à extrémités T sortantes.','ta-i':'Produit PCR à cloner, fait avec une polymérase qui ajoute un A (Taq).',
  'gg-e':'Enzyme de type IIS : elle coupe à distance de son site et laisse une extrémité cohésive dont la séquence est libre. Seules les enzymes qui laissent 3 nt ou plus sont proposées. BsaI (4 nt) est la plus courante ; BsmBI (Esp3I) et BbsI servent souvent à un second niveau d’assemblage.',
  'gg-v':'Plasmide qui reçoit les parties. Il doit porter deux sites de l’enzyme qui partent avec la cassette à remplacer (souvent lacZ ou un gène rapporteur) : le construit final n’a plus de site.',
  'gg-pad':'Bases ajoutées en 5′ du site : l’enzyme coupe mal un site trop proche de l’extrémité d’un produit PCR. 4 à 6 bases suffisent. Par défaut : CGTAGT.',
  'gg-tm':'Tm visée pour la partie de l’amorce qui s’hybride à la matrice (18 à 40 nt). Par défaut : 60 °C.',
  'gb-tm':'Tm visée pour la partie de l’amorce qui s’hybride à l’insert (18 à 40 nt). Par défaut : 60 °C.',
  'gb-maxlen':'Longueur maximale d’amorce acceptée par votre fournisseur d’oligos ; au-delà, l’outil vous prévient. Par défaut : 60 nt.',
  'mu-x':'Bases qui remplacent la sélection (substitution) ou qui sont ajoutées (insertion), lues 5′→3′ sur le brin +.',
  'mu-pos':'Position d’insertion : les bases sont ajoutées après la base indiquée (0 = tout au début). Par défaut : fin de la sélection.',
  'mu-tm':'Tm visée de la partie qui s’apparie au plasmide, pour les amorces dos à dos. Par défaut : 60 °C. Les amorces chevauchantes visent une Tm ≥ 78 °C (formule QuikChange).',
  'al-q':'Lecture ou séquence comparée au document actif (la référence). Ouvrez un .ab1 ou un FASTA pour qu’il apparaisse ici.','al-t':'Collez une séquence brute ou au format FASTA.',
  'f-name':'Nom affiché sur la carte et dans les listes.','f-type':'Type GenBank de l’élément (CDS, promoter, terminator…) : choisissez-le dans la liste ou saisissez-le.',
  'f-s':'Première base de l’élément (1 = première base de la séquence).','f-e':'Dernière base. Sur un plasmide circulaire, une fin plus petite que le début fait passer l’élément par l’origine.',
  'p-name':'Nom de l’amorce, affiché sur la carte, dans la séquence et dans l’onglet Amorces.','p-dir':'Brin sur lequel l’amorce s’hybride : → brin + (amorce sens), ← brin − (amorce antisens).',
  'p-s':'Première base du site d’hybridation sur le document (1 = première base). « Recalculer le site » le trouve automatiquement.','p-e':'Dernière base du site d’hybridation. Si l’amorce est plus longue que le site, la partie 5′ en trop est une queue.',
  'p-col':'Couleur de l’amorce sur la carte et dans la séquence. Aussi accessible par clic droit sur l’amorce.',
  'p-seq':'Séquence de l’amorce, 5′→3′, telle que commandée.','p-desc':'Note libre : usage, référence de commande…',
  'f-dir':'Sens de lecture : → brin +, ← brin −, ou aucun (élément non orienté).','f-col':'Couleur sur la carte et dans la séquence.'};
/* Les mêmes bulles, en anglais. Clé identique : c'est l'identifiant du champ, pas son texte. */
const HELP_EN={
  'pref-tmmono':'Concentration of monovalent cations: Na⁺ + K⁺ + Tris/2, in millimoles per litre. A standard PCR buffer brings about 50 mM KCl. This is the screening of the phosphate backbone’s charges: the more salt, the more stable the duplex, and the higher the Tm.',
  'pref-tmmg':'Free Mg²⁺ in the buffer, in mM. It stabilises far more than a monovalent ion: 1.5 mM raises the Tm by several degrees. At 0, the calculation applies only the monovalent correction (Owczarzy 2004); above it, the magnesium correction (Owczarzy 2008).',
  'pref-tmdntp':'Total concentration of the four dNTPs, in mM (0.2 mM each makes 0.8 mM). dNTPs chelate Mg²⁺: the calculation derives the magnesium actually free, the only kind that acts on the Tm. At dNTP equal to or above Mg²⁺, almost none is left.',
  'pref-tmoligo':'Primer concentration, in nM, assumed to be in large excess over the template as in PCR. 250 nM is the usual value, and the default of the online calculators. Doubling the concentration raises the Tm by about 1 °C.',
  'meth-src':'Where this DNA comes from, which decides how it is methylated. An ordinary cloning strain (DH5α, TOP10, XL1-Blue, JM109, BL21) is <b>dam+ dcm+</b>: Dam methylates the adenine of every GATC, Dcm the second cytosine of every CCWGG. An enzyme whose site overlaps one of those marks no longer cuts — this is the first cause of a digest that fails for no reason visible on the map. The <b>dam− dcm−</b> strains (JM110, SCS110, INV110) give bare DNA, like a PCR product or a synthesised fragment. Blocked sites are struck through in the table and cut neither in the digest, nor on the gel, nor in the cloning tools. Sensitivities taken from the New England Biolabs Dam-Dcm chart.',
  'gel-agar':'Agarose percentage. It sets the range of sizes that separate well: 0.7 % (0.5–20 kb), 1 % (0.3–12 kb, the default), 1.5 % (0.15–6 kb), 2 % (80 bp–3 kb).',
  'gel-buf':'Running buffer. TAE (Tris-acetate-EDTA): low ionic strength, faster migration, better separation above 10 kb, but weak buffering capacity that runs out on a long run or at high voltage. TBE (Tris-borate-EDTA): higher ionic strength, migration about 10 to 15 % slower, sharper bands and better separation below 1 kb; in exchange it resolves large fragments less well, and borate interferes with some gel extractions and downstream enzyme reactions.',
  'gel-run':'How long the gel runs, given as the fraction of the gel height reached by the dye front. Short: the bands stay bunched at the top. Long: they spread out, and the smallest fragments end up running with the front, then off the gel. The dashed line marks that front.',
  'gel-lad':'Size marker loaded in lane M. Sizes taken from the manufacturers’ datasheets: check those of your own lot. You can import your own ladder below. Default: GeneRuler 1 kb.',
  'pcr-fn':'Name shown on the product and in the Primers tab.','pcr-rn':'Name shown on the product and in the Primers tab.',
  'pcr-f':'Sequence 5′→3′. The last 15 bases (the 3′ end) must match the template exactly; the 5′ part may carry a tail (restriction site, overlap).',
  'pcr-r':'Sequence 5′→3′ of the opposite primer. Same rules: 15 exact bases at the 3′ end, 5′ tail free.',
  'rc_v-doc':'Plasmid that receives the insert.',
  'rc_i-doc':'Document that provides the insert: donor plasmid or PCR product.',
  'rc_v-a':'First cut in the vector. Choosing the same enzyme twice opens the plasmid at a single point.',
  'rc_v-b':'Second cut in the vector.',
  'rc_i-a':'First cut in the insert. For a PCR product, “End” keeps the end as it is (blunt).',
  'rc_i-b':'Second cut in the insert.',
  'gb-meth':'Overlap preset: Gibson Assembly 20–40 bp (Tm ≥ 50 °C), NEBuilder HiFi 20–30 bp (Tm ≥ 48 °C, the default), In-Fusion exactly 15 bp. Usual values: check your kit’s protocol. You can then change each value.',
  'gb-v':'Recipient plasmid.',
  'gb-open':'How the vector is linearised. <b>By cutting</b>: it is digested between the two chosen sites, so the possible opening points are the ones the enzymes offer. <b>By PCR</b>: you mark out the part of the plasmid that will serve as the backbone, and two primers amplify it as it is. Anything outside is not amplified, so it is absent from the construct: this is how you remove a whole segment that no usable site flanks. The product is then digested with DpnI, which cuts methylated DNA and so removes the plasmid template without touching the PCR product.',
  'gb-mode':'The same choice, said one way or the other. <b>The region kept</b>: you mark out the backbone, and everything else goes. <b>The segment replaced</b>: you mark out what leaves, and the insert takes its place — this is how a cassette swap is thought about, and the map then highlights the piece that disappears.',
  'gb-src':'A shortcut that fills both bounds. <b>Take this region</b>: the selection or the annotated feature becomes the vector. <b>Take everything but</b>: the complement becomes the vector, that is, the chosen feature disappears from the construct. The bounds stay editable afterwards, by hand or by dragging on the map.',
  'gb-z1':'First base amplified, numbered as in the sequence. On a circular plasmid, a last base smaller than the first is accepted: the region then runs through the origin, which is the usual case when removing an internal feature.',
  'gb-z2':'Last base amplified. The map under the two fields shows in full colour what is kept and faded what is not; you can drag on it to choose the region.',
  'gb-i':'Document that provides the insert.',
  'gb-ir':'Whole sequence of the document, or its current selection.',
  'gb-i1':'First base of the insert, numbered as in the donor’s sequence.',
  'gb-i2':'Last base of the insert. The map under the two fields shows the amplified region; you can drag on it to choose it.',
  'gb-va':'End of the vector on the 5′ side of the insert: the insert is placed just after this point.',
  'gb-vb':'Start of the vector on the 3′ side of the insert. The region between the two cuts is removed; the same cut twice simply opens the plasmid.',
  'gb-flip':'Antisense: the insert is placed as its reverse complement.',
  'gb-ovmin':'Minimum length of the overlap homologous to the vector, added at the 5′ end of each primer. Default: 20 bp.',
  'gb-ovmax':'Maximum length of the overlap. The tool starts at the minimum and lengthens it until the minimum overlap Tm is reached. Default: 30 bp.',
  'gb-tmov':'Minimum overlap Tm (nearest neighbours). Default: 48 °C. Set 0 to keep the minimum length.',
  'pd-app':'Presets: qPCR (short product, Tm 60 °C), standard PCR, sequencing. “Custom” keeps your own values.',
  'pd-reg':'Whole document, inside the selection, or a product that contains the selection (useful for bracketing a mutation or a junction).',
  'pd-dtm':'Tm difference accepted between the two primers. Beyond it, the pair is penalised. 1 to 2 °C is the usual practice.',
  'fd-k':'Length of the exact seeds that start the search. A short seed finds more distant regions but takes longer; a long seed is faster.',
  'fd-min':'Minimum score for a region to be listed. 24 corresponds to about a dozen identical bases in a row.',
  'gn-src':'Sequence the codons are counted on. “None” gives the generic table, independent of the open document: the genetic code alone, or the reference usage table if you have chosen one.',
  'cr-gen':'Genome used as the reference at CHOPCHOP and at CRISPOR: the “Send” button writes this genome’s checked code into their form. “Choose the genome there” leaves their form on its own default, to be corrected on their site. “No genome” only applies to CRISPOR: it then returns efficiency scores without looking for off-targets, which is the case for a plasmid that belongs to no genome.',
  'gn-tab':'Usage table used as the reference for the weights, the CAI and the spotting of rare codons. Seven tables are built in (E. coli K-12, Homo sapiens, S. cerevisiae, P. pastoris, CHO, Sf9, A. thaliana): they carry each codon’s share within its family, in published values rounded to the hundredth, which is enough for everything the tool computes. You can add others, imported or built from your own CDS.',
  'gn-name':'Name under which the table will be filed in this browser’s library.',
  'bk-src':'Database queried. NCBI Nucleotide returns a full GenBank record, with the annotated features. Ensembl and UniProt return FASTA, without annotation.',
  'bk-id':'Accession number or identifier, for example NM_000249.4, NC_005816, ENSG00000139618 or P04637. A full file URL is also accepted with “Direct URL”.',
  'cr-nuc':'Nuclease and its PAM. The PAM must follow (Cas9) or precede (Cas12a) the protospacer in the sequence; it is not part of the guide RNA.',
  'cr-reg':'Part of the document to search for cuts. Select a region in the sequence or on the map first for it to be offered here.',
  'cr-gc':'GC range accepted for the protospacer, as a percentage, written 30-80.',
  'cr-mm':'Number of mismatches tolerated for a site in the ticked sequences to count as a close site. 3 is common practice.',
  'cr-win':'The guides kept are those whose cut falls inside the selection or within this distance of it. For HDR repair, a cut less than 10 bp from the change gives the best yields.',
  'hd-arm':'Length of each homology arm, on either side of everything that changes. 40 nt is a good starting point; below 20 nt recombination drops.',
  'hd-strand':'Strand of the ordered oligo. By default, the strand opposite the protospacer, often more efficient (Richardson et al. 2016). The sequence is the same, read the other way round.',
  'hd-x':'Sequence that replaces the selection, or that is inserted. Only A, C, G and T are kept.',
  'cr-clone':'Extensions added to the two oligos so they can be cloned into the chosen vector, after annealing.',
  'gw-rx':'BP: a PCR product or a clone with attB sites recombines with an attP donor vector (pDONR) to give an entry clone with attL sites. LR: an attL entry clone recombines with an attR destination vector to give the expression clone, with attB sites.',
  'gw-d':'Document that brings the insert: the segment between its two att sites goes into the product.',
  'gw-v':'Vector that receives the insert: the segment between its two att sites (often ccdB) is replaced.',
  'ta-cut':'Where the circular vector is opened to receive the insert. For a real commercial T vector, take the site in the cloning cassette.',
  'ta-v':'Vector linearised with T overhangs.',
  'ta-i':'PCR product to clone, made with a polymerase that adds an A (Taq).',
  'gg-e':'Type IIS enzyme: it cuts at a distance from its site and leaves a sticky end whose sequence is free. Only enzymes that leave 3 nt or more are offered. BsaI (4 nt) is the most common; BsmBI (Esp3I) and BbsI often serve a second level of assembly.',
  'gg-v':'Plasmid that receives the parts. It must carry two sites of the enzyme that leave with the cassette being replaced (often lacZ or a reporter gene): the final construct has no site left.',
  'gg-pad':'Bases added 5′ of the site: the enzyme cuts a site poorly when it sits too close to the end of a PCR product. 4 to 6 bases are enough. Default: CGTAGT.',
  'gg-tm':'Target Tm for the part of the primer that anneals to the template (18 to 40 nt). Default: 60 °C.',
  'gb-tm':'Target Tm for the part of the primer that anneals to the insert (18 to 40 nt). Default: 60 °C.',
  'gb-maxlen':'Maximum primer length your oligo supplier accepts; beyond it, the tool warns you. Default: 60 nt.',
  'mu-x':'Bases that replace the selection (substitution) or that are added (insertion), read 5′→3′ on the + strand.',
  'mu-pos':'Insertion position: the bases are added after the base given (0 = right at the start). Default: end of the selection.',
  'mu-tm':'Target Tm for the part that pairs with the plasmid, for back-to-back primers. Default: 60 °C. Overlapping primers aim for a Tm ≥ 78 °C (QuikChange formula).',
  'al-q':'Read or sequence compared with the active document (the reference). Open an .ab1 or a FASTA for it to appear here.',
  'al-t':'Paste a raw sequence or one in FASTA format.',
  'f-name':'Name shown on the map and in the lists.',
  'f-type':'GenBank type of the feature (CDS, promoter, terminator…): pick it from the list or type it in.',
  'f-s':'First base of the feature (1 = first base of the sequence).',
  'f-e':'Last base. On a circular plasmid, an end smaller than the start makes the feature run through the origin.',
  'p-name':'Primer name, shown on the map, in the sequence and in the Primers tab.',
  'p-dir':'Strand the primer anneals to: → + strand (forward primer), ← − strand (reverse primer).',
  'p-s':'First base of the annealing site on the document (1 = first base). “Recompute the site” finds it automatically.',
  'p-e':'Last base of the annealing site. If the primer is longer than the site, the extra 5′ part is a tail.',
  'p-col':'Primer colour on the map and in the sequence. Also reachable by right-clicking the primer.',
  'p-seq':'Primer sequence, 5′→3′, as ordered.',
  'p-desc':'Free note: use, order reference…',
  'f-dir':'Reading direction: → + strand, ← − strand, or none (unoriented feature).',
  'f-col':'Colour on the map and in the sequence.'
};
const VIEWS=[['map','Carte'],['seq','Séquence'],['split','Carte + séquence'],['enz','Enzymes'],['feat','Éléments'],['primers','Amorces'],['orf','ORF'],['hist','Historique'],['tool','Outil']];

