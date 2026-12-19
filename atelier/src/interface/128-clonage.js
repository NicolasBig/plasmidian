/* --- Atelier Clonage : choix de la méthode, et ce qui est commun aux cinq --- */
function toolClone(){
  const m=CLONE_M[TS.cl_m]?TS.cl_m:'rc';
  return`<div class="field"><span class="lbl">Méthode de clonage${hint('Restriction et ligation : deux coupures compatibles. Chevauchement : amorces à queues homologues (Gibson, NEBuilder HiFi, In-Fusion, LIC, SLIC, CPEC). Golden Gate : enzyme de type IIS, sans cicatrice. Gateway : recombinaison entre sites att annotés. TA et TOPO : produit PCR à extrémités A dans un vecteur T.')}</span>
   <div class="radios">${Object.entries(CLONE_M).map(([k,l])=>`<label><input type="radio" name="cl_m" value="${k}" data-k="cl_m" data-rerender${k===m?' checked':''}> ${l}</label>`).join('')}</div></div>`
   +({rc:toolRc,gib:toolGib,gg:toolGg,gw:toolGw,ta:toolTa})[m]();
}
/* Trois zones plutôt que trois étapes : on passe de l'une à l'autre librement, tout reste
   calculé en direct. Seul l'assemblage par chevauchement a quelque chose à disposer, les autres
   méthodes n'ont donc que les deux dernières. */
const CUT='<!--produit-->';
const CL_MID={rc:'Jonctions',gib:'Amorces',gg:'Amorces',gw:'Réaction',ta:'Jonctions'};
const clTabs=()=>{const t=[['amor',CL_MID[TS.cl_m]||'Amorces'],['prod','Produit']];
  return ['gib','rc','gg'].includes(TS.cl_m)?[['mont','Montage'],...t]:t};
function cloneTabs(){
  const ts=clTabs();if(!ts.some(x=>x[0]===TS.cl_tab))TS.cl_tab=ts[0][0];
  return`<div class="subtabs" role="tablist" aria-label="Étapes du clonage">${ts.map(([k,l])=>`<button role="tab" data-act="cltab" data-cltab="${k}" aria-selected="${k===TS.cl_tab}">${l}</button>`).join('')}</div>`;
}
function cloneOut(){
  const h=({rc:rcOut,gib:gibOut,gg:ggOut,gw:gwOut,ta:taOut})[CLONE_M[TS.cl_m]?TS.cl_m:'rc']();
  const i=h.indexOf(CUT);if(i<0)return h;
  return TS.cl_tab==='prod'?h.slice(i+CUT.length):h.slice(0,i);
}
function toolGw(){
  const d=docById(TS.gw_d),v=docById(TS.gw_v),rx=GW_RX[TS.gw_rx]?TS.gw_rx:'LR';
  const lst=doc=>{const s=attSites(doc);return`<ul class="plain">${s.length?s.map(x=>`<li><b>${esc(trunc(x.name,20))}</b> <span class="muted mono">${range1(x.start,x.len,doc.seq.length)}</span></li>`).join(''):'<li class="muted">aucun site att annoté</li>'}</ul>`};
  return`<p class="sub">Recombinaison entre les sites att <b>annotés dans vos documents</b> : éléments nommés attB1, attP2, attL1, attR2… (les fichiers SnapGene des vecteurs Gateway les portent déjà). Le segment entre les deux sites de l’entrée prend la place de celui de la destination ; l’échange est placé au milieu de chaque site. Aucune séquence att n’est fournie par l’outil.</p>
  <div class="form">${field('gw-rx','Réaction',`<select id="gw-rx" data-k="gw_rx" data-live>${Object.entries(GW_RX).map(([k,r])=>opt(k,r.name,k===rx)).join('')}</select>`)}</div>
  <div class="form two"><fieldset class="fs"><legend>Entrée (apporte l’insert, att${GW_RX[rx].a})</legend>${field('gw-d','Document',`<select id="gw-d" data-k="gw_d" data-rerender>${docOptions(d.id)}</select>`)}${lst(d)}</fieldset>
   <fieldset class="fs"><legend>Destination (att${GW_RX[rx].b})</legend>${field('gw-v','Document',`<select id="gw-v" data-k="gw_v" data-rerender>${docOptions(v.id)}</select>`)}${lst(v)}</fieldset></div>
  <div id="toolout" class="out"></div>`;
}
function gwOut(){
  const d=docById(TS.gw_d),v=docById(TS.gw_v),rx=GW_RX[TS.gw_rx]?TS.gw_rx:'LR',g=gateway(d,v,rx);LAST.gw={g,d,v,rx};
  const s=g.sites,row=(lab,x,doc)=>`<tr><td>${lab}</td><td><b>${esc(trunc(x.name,20))}</b></td><td class="mono">${range1(x.start,x.len,doc.seq.length)}</td><td>${fmt(x.len)} pb</td></tr>`;
  return`<div class="tscroll"><table class="t"><thead><tr><th>Partenaire</th><th>Site</th><th>Position</th><th>Taille</th></tr></thead><tbody>
   ${row('Entrée',s.d1,d)}${row('Entrée',s.d2,d)}${row('Destination',s.v1,v)}${row('Destination',s.v2,v)}</tbody></table></div>
  <div class="kv"><span>Segment échangé : <b>${fmt(g.gene.seq.length)} pb</b> de « ${esc(d.name)} »</span><span>Squelette : ${fmt(g.bb.seq.length)} pb de « ${esc(v.name)} »</span><span>Produit : <b>${fmt(g.seq.length)} pb</b>, sites att${g.rx.out}1 et att${g.rx.out}2</span></div>
  ${g.by?`<p class="sub">Sous-produit de la réaction : ${fmt(g.by.seq.length)} pb, avec les sites att${g.rx.by} (il porte en général ccdB et n’est pas sélectionné).</p>`:''}
  ${CUT}<div class="inline"><button class="btn primary" data-act="gw-make">Créer le produit</button>${g.by?'<button class="btn" data-act="gw-by">Créer le sous-produit</button>':''}</div>
  ${previewHTML(PROD.gw())}`;
}
function toolTa(){
  const v=docById(TS.ta_v),ins=docById(TS.ta_i);
  return`<p class="sub">Un produit PCR fait par une polymérase à activité terminale transférase (Taq) porte un A sortant en 3′ de chaque brin ; il se ligue dans un vecteur T linéarisé. Choisissez où le vecteur est ouvert et quel document sert d’insert.</p>
  <div class="form two"><fieldset class="fs"><legend>Vecteur T</legend>${field('ta-v','Document',`<select id="ta-v" data-k="ta_v" data-rerender>${docOptions(v.id)}</select>`)}
    ${v.circular?field('ta-cut','Ouverture du vecteur',`<select id="ta-cut" data-k="ta_cut" data-live>${cutOptions(v,TS.ta_cut,0)}</select>`):'<p class="sub">Document linéaire : utilisé tel quel.</p>'}</fieldset>
   <fieldset class="fs"><legend>Insert (produit PCR)</legend>${field('ta-i','Document',`<select id="ta-i" data-k="ta_i" data-rerender>${docOptions(ins.id)}</select>`)}
    ${field('ta-ir','Région',`<select id="ta-ir" data-k="ta_ir" data-live>${opt('all','Séquence entière',TS.ta_ir!=='sel'||!ins.sel)}${ins.sel?opt('sel',`Sélection ${range1(ins.sel.start,ins.sel.len,ins.seq.length)} (${fmt(ins.sel.len)} pb)`,TS.ta_ir==='sel'):''}</select>`)}
    ${field('ta-flip','Orientation',`<select id="ta-flip" data-k="ta_flip" data-live>${opt('0','sens',TS.ta_flip!=='1')}${opt('1','antisens',TS.ta_flip==='1')}</select>`)}</fieldset></div>
  <label class="inline"><input type="checkbox" data-k="ta_dir" data-live${TS.ta_dir?' checked':''}> TOPO directionnel (pENTR/D-TOPO) : insert à bouts francs commençant par CACC${hint('Clonage TOPO directionnel : le CACC en 5′ de l’amorce sens s’apparie au GTGG sortant du vecteur, ce qui fixe l’orientation. Aucune base A ou T n’est ajoutée.')}</label>
  <div id="toolout" class="out"></div>`;
}
function taOut(){
  const v=docById(TS.ta_v),ins=docById(TS.ta_i),cut=v.circular?cutFrom(v,TS.ta_cut):null;
  if(v.circular&&!cut)return'<p class="muted" style="margin:0">Choisissez où ouvrir le vecteur.</p>';
  if(v===ins)return'<p class="bad" style="margin:0">Choisissez deux documents différents.</p>';
  const r=TS.ta_ir==='sel'&&ins.sel?ins.sel:{start:0,len:ins.seq.length};
  const t=taClone(v,cut?cut.t:0,ins,r.start,r.len,TS.ta_flip==='1',!!TS.ta_dir);LAST.ta={t,v,ins};
  return`<div class="kv"><span>Vecteur ouvert : ${fmt(t.bbLen)} pb</span><span>Insert : ${fmt(t.ilen)} pb${TS.ta_flip==='1'?', antisens':''}</span><span>Construit : <b>${fmt(t.seq.length)} pb</b></span></div>
  ${t.topoD?(t.cacc?'<p class="ok" style="margin:0">L’insert commence par CACC : orientation fixée par le vecteur.</p>':'<p class="bad" style="margin:0">TOPO directionnel : l’insert doit commencer par CACC (ajoutez-le en 5′ de l’amorce sens), sinon l’orientation n’est pas garantie.</p>')
    :'<p class="sub">Une paire T·A s’ajoute à chaque jonction (le T du vecteur, l’A du produit PCR). Les deux orientations sont possibles : ce clonage n’est pas orienté.</p>'}
  ${CUT}<div class="inline"><button class="btn primary" data-act="ta-make">Créer le construit</button></div>
  ${previewHTML(PROD.ta())}`;
}
