/* ---------- Bibliothèque d'éléments (navigateur) ---------- */
const LIBKEY='atelier-plasmide.bibliotheque';
const LIB_SEED=[{name:'T7 promoter',type:'promoter',seq:'TAATACGACTCACTATAG',dir:1},{name:'SP6 promoter',type:'promoter',seq:'ATTTAGGTGACACTATAG',dir:1},
  {name:'T3 promoter',type:'promoter',seq:'AATTAACCCTCACTAAAG',dir:1},{name:'T7 terminator',type:'terminator',seq:'CTAGCATAACCCCTTGGGGCCTCTAAACGGGTCTTGAGGGGTTTTTTG',dir:1},
  {name:'lac operator',type:'protein_bind',seq:'AATTGTGAGCGGATAACAATT',dir:0},
  {name:'M13 fwd',type:'primer_bind',seq:'GTAAAACGACGGCCAGT',dir:1},{name:'M13 rev',type:'primer_bind',seq:'CAGGAAACAGCTATGAC',dir:1},
  {name:'BGH rev',type:'primer_bind',seq:'TAGAAGGCACAGTCGAGG',dir:1},
  {name:'loxP',type:'protein_bind',seq:'ATAACTTCGTATAGCATACATTATACGAAGTTAT',dir:1},
  {name:'FRT',type:'protein_bind',seq:'GAAGTTCCTATACTTTCTAGAGAATAGGAACTTC',dir:1},
  {name:'attB1',type:'protein_bind',seq:'ACAAGTTTGTACAAAAAAGCAGGCT',dir:1},{name:'attB2',type:'protein_bind',seq:'ACCACTTTGTACAAGAAAGCTGGGT',dir:1},
  {name:'6×His (CAT)',type:'misc_feature',seq:'CATCATCATCATCATCAT',dir:1},{name:'6×His (CAC)',type:'misc_feature',seq:'CACCACCACCACCACCAC',dir:1},
  {name:'FLAG',type:'misc_feature',seq:'GATTACAAGGATGACGACGATAAG',dir:1},{name:'HA',type:'misc_feature',seq:'TACCCATACGATGTTCCAGATTACGCT',dir:1},
  {name:'c-Myc',type:'misc_feature',seq:'GAACAAAAACTCATCTCAGAAGAGGATCTG',dir:1},
  {name:'V5',type:'misc_feature',seq:'GGTAAGCCTATCCCTAACCCTCTCCTCGGTCTCGATTCTACG',dir:1}];
let LIBMEM=null;
function libLoad(){if(LIBMEM)return LIBMEM;try{const v=JSON.parse(localStorage.getItem(LIBKEY));if(Array.isArray(v))return LIBMEM=v}catch{}return LIB_SEED.map(x=>({...x,color:typeColor(x.type),source:'référence intégrée (séquence publiée)'}))}
function libSave(v){LIBMEM=v||null;try{v?localStorage.setItem(LIBKEY,JSON.stringify(v)):localStorage.removeItem(LIBKEY);return true}catch{return false}}
// proposition d'insertion : les éléments reconnus sont montrés dans une fenêtre, l'utilisateur choisit
let PROP=null;
function proposeAnnot(doc,items){
  if(!doc||!items.length)return 0;
  PROP={docId:doc.id,opener:document.activeElement,items:items.map(f=>({...f,checked:true}))};
  renderPropose();return items.length}
function renderPropose(){
  const m=$('#propose');if(!PROP){m.hidden=true;m.innerHTML='';return}
  const doc=docById(PROP.docId),n=PROP.items.filter(i=>i.checked).length;
  m.innerHTML=`<div class="dlg" role="dialog" aria-modal="true" aria-labelledby="prop-title"><h2 id="prop-title">Éléments reconnus dans « ${esc(doc?doc.name:'?')} »</h2>
  <p class="sub">La base de signatures intégrée au fichier a retrouvé ${PROP.items.length} élément${PROP.items.length>1?'s':''} (séquence exacte, 15 pb au moins, sur les deux brins). Cochez ceux à insérer comme éléments du document.</p>
  <div class="tscroll"><table class="t"><thead><tr><th></th><th>Élément</th><th>Type</th><th>Position</th><th class="c">Sens</th><th class="num">Taille</th><th></th></tr></thead><tbody>
  ${PROP.items.map((f,k)=>`<tr><td class="c"><input type="checkbox" data-prop="${k}"${f.checked?' checked':''} aria-label="Insérer ${esc(f.name)}"></td><td>${esc(f.name)}</td><td>${esc(f.type)}</td><td class="mono">${doc?range1(f.start,f.len,doc.seq.length):''}</td><td class="c">${arrow(f.dir)}</td><td class="num">${fmt(f.len)} pb</td><td><button class="mini" data-act="prop-go" data-pi="${k}">Situer</button></td></tr>`).join('')}</tbody></table></div>
  <div class="inline"><button class="btn primary" data-act="prop-add">Insérer la sélection (${n})</button><button class="mini" data-act="prop-all">Tout cocher</button><button class="mini" data-act="prop-none">Tout décocher</button><button class="mini" data-act="prop-close">Ignorer</button></div>
  <p class="sub">Signatures de référence intégrées au fichier (promoteurs T7, SP6, T3, terminateur T7, opérateur lac, sites M13 et BGH, loxP, FRT, attB, étiquettes 6×His, FLAG, HA, Myc, V5), plus votre bibliothèque. Recherche hors ligne : rien n’est envoyé.</p></div>`;
  m.hidden=false;const b=m.querySelector('[data-act="prop-add"]');(b&&!b.disabled?b:m.querySelector('[data-act="prop-close"]')).focus()}
function closePropose(){const op=PROP&&PROP.opener;PROP=null;const m=$('#propose');m.hidden=true;m.innerHTML='';if(op&&op.isConnected)op.focus()}

