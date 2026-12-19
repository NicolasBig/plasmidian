/* ---------- Coque : onglets, barre d'outils, vues ---------- */
function renderDocTabs(){
  $('#doctabs').innerHTML=DOCS.map(d=>`<div class="dtab${d===S?' on':''}" role="tab" aria-selected="${d===S}"><button class="dt" data-doc="${d.id}" title="${esc(d.name)} · ${fmt(d.seq.length)} pb${d.label?` · nom inscrit dans le fichier : ${esc(d.label)}`:''}">${esc(trunc(d.name,30))}${d.read?' <span class="muted">· lecture</span>':''}</button><button class="dx" data-close="${d.id}" aria-label="Fermer ${esc(d.name)}" title="Fermer">×</button></div>`).join('')
   +WORK.map(k=>{const on=TAB==='tool'&&FRONT===k;
     return`<div class="dtab work${on?' on':''}" role="tab" aria-selected="${on}"><button class="dt" data-act="tool-tab" data-k="${k}" title="${esc(TOOLS[k]||k)}">${esc(TOOL_COURT[k]||TOOLS[k]||k)}</button><button class="dx" data-act="tool-close" data-k="${k}" aria-label="Fermer ${esc(TOOL_COURT[k]||k)}" title="Fermer ${esc(TOOL_COURT[k]||k)}">×</button></div>`}).join('');
}
function closeAddMenu(){const m=$('#addmenu'),b=$('#addbtn');if(m)m.hidden=true;if(b)b.setAttribute('aria-expanded','false')}
function closeSaveMenu(){const m=$('#savemenu'),b=$('#savebtn');if(m)m.hidden=true;if(b)b.setAttribute('aria-expanded','false')}
function closeMenus(){closeAddMenu();closeSaveMenu()}
function toggleAddMenu(){const m=$('#addmenu'),b=$('#addbtn');if(!m||!b)return;if(!m.hidden){closeAddMenu();return}closeSaveMenu();m.hidden=false;const r=b.getBoundingClientRect(),w=m.offsetWidth||250;m.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px';m.style.top=Math.round(r.bottom+6)+'px';b.setAttribute('aria-expanded','true');m.querySelector('button')?.focus()}
function toggleSaveMenu(){const m=$('#savemenu'),b=$('#savebtn');if(!m||!b)return;if(!m.hidden){closeSaveMenu();return}closeAddMenu();m.hidden=false;const r=b.getBoundingClientRect(),w=m.offsetWidth||280;m.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px';m.style.top=Math.round(r.bottom+6)+'px';b.setAttribute('aria-expanded','true');m.querySelector('button')?.focus()}
const IS_MAC=/Mac|iPhone|iPad|iPod/.test(navigator.platform||navigator.userAgent||'');
const MODKEY=IS_MAC?'⌘':'Ctrl';
const modKey=(...ks)=>IS_MAC?(ks[0]==='⇧'?'⇧⌘'+ks.slice(1).join(''):'⌘'+ks.join('')):'Ctrl+'+ks.join('+');
const QPH={dna:'Séquence, enzyme ou position',rna:'ARN (ex. AUGGCC…), enzyme ou position',aa:'Protéine (ex. MKVL…), enzyme ou position'};
function buildToolbar(){
  const b=(attr,icon,lab,title)=>`<button class="tb" ${attr} title="${title||lab}">${ico(icon)}<span>${lab}</span></button>`;
  $('#quicktools').innerHTML=`<label class="qtb" for="file" title="Ouvrir des fichiers (.dna, GenBank, FASTA, .ab1)">${ico('open')}<span>Ouvrir</span></label><button class="qtb" id="savebtn" data-act="save-menu" aria-haspopup="menu" aria-expanded="false" aria-controls="savemenu" title="Enregistrer sous… (GenBank, SnapGene, FASTA, carte SVG)">${ico('save')}<span>Enregistrer</span></button><button class="qtb" data-tool="exp" title="Exporter : GenBank, SnapGene, FASTA, carte SVG">${ico('export')}<span>Exporter</span></button><button class="qtb" data-tool="prefs" title="Réglages : langue, apparence, démarrage, données partagées">${ico('gear')}<span>Réglages</span></button>`;
    $('#toolbar').innerHTML=`<div class="tgroup">${b('id="undo"','undo','Annuler','Annuler ('+modKey('Z')+')')}${b('id="redo"','redo','Rétablir','Rétablir ('+modKey('⇧','Z')+')')}</div>
   <div class="tgroup">${b('data-act="cut"','cut','Couper','Couper la sélection ('+modKey('X')+')')}${b('data-act="copy"','copy','Copier','Copier la sélection ('+modKey('C')+')')}${b('data-act="insert"','insert','Insérer','Insérer une séquence')}</div>
   <div class="tgroup">${b('id="flip"','flip','Inverser','Remplacer par le brin complémentaire inversé')}${b('id="origin"','origin','Origine','Placer l’origine au début de la sélection')}</div>
   <div class="tgroup">${b('data-tool="gen"','aa','Codons','Code génétique, acides aminés et usage des codons')}${b('data-tool="bank"','bank','Importer','Importer : séquences d’une banque, enzymes et marqueurs du laboratoire, bibliothèque d’amorces')}${b('data-tool="gel"','gel','Gel')}${b('data-tool="pcr"','pcr','PCR')}${b('data-tool="mix"','mix','Mélanges','Calculer le volume d’un mélange réactionnel (PCR, digestion, ligature)')}${b('data-tool="clone"','clone','Clonage','Clonage : restriction et ligation, chevauchement (Gibson, NEBuilder, In-Fusion, LIC…), Golden Gate, Gateway, TA et TOPO')}${b('data-tool="cr"','crispr','CRISPR','Conception de guides ARN (CRISPR) sur n’importe quelle séquence, plasmide ou non')}${b('data-tool="mut"','mut','Mutagenèse','Mutagenèse dirigée')}${b('data-tool="aln"','align','Alignement','Aligner une lecture ou une séquence')}</div>`;
  // le clonage n'est pas une vue du document : il a son onglet dans la barre du haut
  $('#viewtabs').innerHTML=VIEWS.filter(([k])=>k!=='tool').map(([k,l],i)=>`<button role="tab" data-view="${k}" title="${l} (${modKey(i+1)})">${l}</button>`).join('');
  const zh=$('#zoomhint');if(zh)zh.textContent=MODKEY+(PREF.lang==='en'
    ?' + wheel or pinch: zoom (the bases appear close up) · drag on the plasmid: select · Shift + click: extend the selection (e.g. from one site to another) · elsewhere: pan · right-click: actions'
    :' + molette ou pincer : zoom (les bases apparaissent de près) · glisser sur le plasmide : sélectionner · Maj + clic : étendre la sélection (ex. d’un site à un autre) · ailleurs : déplacer · clic droit : actions');
  $('#searchbar').innerHTML=`<div class="search"><select id="qmode" aria-label="Type de séquence recherchée" title="ADN, ARN (U lu comme T) ou protéine (code à une lettre, cherchée sur les 6 cadres de lecture)">${[['dna','ADN'],['rna','ARN'],['aa','Protéine']].map(([v,l])=>`<option value="${v}"${v===(VIEW.qmode||'dna')?' selected':''}>${l}</option>`).join('')}</select><input id="q" type="search" placeholder="${QPH[VIEW.qmode||'dna']}" autocomplete="off" aria-label="Rechercher une séquence, une enzyme ou une position"></div><span id="qcount" class="qcount" hidden></span>`;
}
function renderHeader(){
  if(!S){
    $('#undo').disabled=true;$('#redo').disabled=true;$('#origin').disabled=true;
    $$('#toolbar [data-tool],#toolbar [data-act]').forEach(b=>b.disabled=true);
    const sb=$('#savebtn'),ex=$('#quicktools [data-tool="exp"]');if(sb)sb.disabled=true;if(ex)ex.disabled=true;
    $$('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===TOOL)));return
  }
  $('#undo').disabled=!S.hist.length;$('#redo').disabled=!S.redo.length;$('#origin').disabled=!S.sel||!S.circular;
  $$('#toolbar [data-tool],#toolbar [data-act]').forEach(b=>b.disabled=false);
  const sb=$('#savebtn'),ex=$('#quicktools [data-tool="exp"]');if(sb)sb.disabled=false;if(ex)ex.disabled=false;
  $$('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===TOOL)));
}
function renderViewTabs(){$$('#viewtabs [data-view]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.view===TAB)))}
function renderView(){
  if(!S){for(const[k]of VIEWS)if(k!=='split')$('#v-'+k).hidden=true;$('#rail').hidden=true;$('#viewopts').innerHTML='';return}
  for(const[k]of VIEWS)if(k!=='split')$('#v-'+k).hidden=!(k===TAB||(TAB==='split'&&(k==='map'||k==='seq')));
  $('.stage').classList.toggle('split',TAB==='split');$('#splitter').hidden=TAB!=='split';
  $('#rail').hidden=!showsMap()&&!showsSeq();renderRail();renderViewOpts();
  ({map:renderMap,seq:()=>renderSeq(),split:()=>{renderMap();renderSeq()},enz:()=>$('#v-enz').innerHTML=viewEnz(),feat:()=>$('#v-feat').innerHTML=viewFeat(),primers:()=>$('#v-primers').innerHTML=viewPrimers(),orf:()=>$('#v-orf').innerHTML=viewOrf(),tool:()=>{},hist:()=>$('#v-hist').innerHTML=viewHist()})[TAB]();
  markRows();trAll()
}
function rerenderTable(){const el=$('#v-'+TAB),st=el.scrollTop;renderView();el.scrollTop=st}
function renderRail(){
  if(!showsMap()&&!showsSeq())return;
  const r=(k,icon,lab,on)=>`<button class="rb" data-rail="${k}" aria-pressed="${on}" title="${lab}" aria-label="${lab}">${icon==='Aa'?'Aa':ico(icon)}</button>`;
  $('#rail').innerHTML=r('showEnz','enz','Enzymes : affichage, nombre de sites, jeu',VIEW.showEnz).replace('<button','<button aria-haspopup="true"')+r('showFeat','feat','Éléments',VIEW.showFeat)+r('showPrimers','primers','Amorces',VIEW.showPrimers)+r('showGuides','crispr','Guides CRISPR et sondes : afficher ou masquer ceux que vous avez cochés dans l’outil CRISPR',VIEW.showGuides)
    +r('orf','orf','ORF : affichage, cadres de lecture, longueur minimale',S.showOrfs).replace('<button','<button aria-haspopup="true"')+(showsSeq()?r('trans','Aa','Traduction',VIEW.trans!=='none'):'')+r('showMarks','marks','Surlignages : afficher ou masquer les couleurs posées sur la séquence avec « Colorer » (barre du bas ou clic droit sur une sélection)',VIEW.showMarks)
    +(showsSeq()?r('comp','comp','Brin complémentaire',VIEW.comp)+r('ruler','ruler','Graduation',VIEW.ruler):'');
}
function renderViewOpts(){
  const o=$('#viewopts');
  const mo=`<div class="seg" role="group" aria-label="Type de carte"><button data-mapview="circ" title="Carte circulaire" aria-pressed="${S.circular&&S.mapView!=='lin'}"${S.circular?'':' disabled title="Séquence linéaire"'}>Circulaire</button><button data-mapview="lin" title="Carte linéaire" aria-pressed="${!S.circular||S.mapView==='lin'}">Linéaire</button></div><button class="mini" data-act="toggle-topo" title="Basculer la topologie du document : circulaire ou linéaire"><span class="muted">Topologie :</span> ${S.circular?'Circulaire':'Linéaire'}</button><button class="mini" data-act="exp-svg" title="Enregistrer la carte affichée en image vectorielle (SVG)">Enregistrer la carte (SVG)</button>`,so=`<label>Traduction <select id="vtrans"><option value="none">aucune</option><option value="cds">CDS et ORF sélectionné</option><option value="f3">3 cadres, brin +</option><option value="f6">6 cadres</option></select>${hint('Traduction affichée sous la séquence : CDS annotés et ORF choisi dans l’onglet ORF (par défaut), ou les cadres de lecture.')}</label>`;
  if(TAB==='map')o.innerHTML=mo;else if(TAB==='seq')o.innerHTML=so;else if(TAB==='split')o.innerHTML=mo+so;
  else if(TAB==='enz')o.innerHTML=`<input type="search" id="enzQ" placeholder="Chercher une enzyme" value="${esc(S.enzQ)}" aria-label="Chercher une enzyme">${enzFilterOpts(true)}`;
  else if(TAB==='feat')o.innerHTML=`<input type="search" id="featQ" placeholder="Chercher un élément" value="${esc(S.featQ)}" aria-label="Chercher un élément">`;
  else if(TAB==='primers')o.innerHTML=`<span class="muted">Colonnes :</span>${PSTATS.map(([k,l])=>`<label><input type="checkbox" data-pcol="${k}"${PCOLS.has(k)?' checked':''}> ${l}</label>`).join('')}`;
  else if(TAB==='orf')o.innerHTML=`<label>Longueur minimale${hint('Longueur minimale d’un ORF, en acides aminés, de l’ATG au codon stop. Par défaut : 100 aa.')} <select id="orfMin">${[30,50,75,100,150,200,300].map(n=>`<option value="${n}"${n===S.orfMin?' selected':''}>${n} aa</option>`).join('')}</select></label><label><input type="checkbox" id="showOrfs"${S.showOrfs?' checked':''}> Sur la carte et la séquence</label>${orfFrameBoxes()}`;
  else o.innerHTML='';
  const vt=$('#vtrans');if(vt)vt.value=VIEW.trans;
}
function markRows(){
  $$('#v-primers [data-act="padd"],#v-feat [data-act="fadd"]').forEach(b=>b.disabled=!S.sel);
  $$('[data-fr]').forEach(r=>r.classList.toggle('on',S.selKey==='f'+r.dataset.fr));
  $$('[data-pr]').forEach(r=>r.classList.toggle('on',S.selKey==='p'+r.dataset.pr));
  $$('[data-or]').forEach(r=>r.classList.toggle('on',S.selKey==='o'+r.dataset.or));
}

