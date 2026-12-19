/* --- Onglet Amorces : la bibliothèque du laboratoire ---
   Un laboratoire garde ses amorces dans un tableur, et les retape à chaque usage. Ici elles
   sont lues une fois, gardées dans ce navigateur, et posées sur un plasmide d'un clic : le
   logiciel cherche lui-même où l'extrémité 3′ s'apparie, et refuse de poser une amorce qui
   ne s'hybride pas — c'est la vérification qu'on ne fait pas en recopiant à la main. */
const PRKEY='atelier-plasmide.amorces';
const prLib=()=>loadList(PRKEY);
const prSave=v=>saveList(PRKEY,v);
function impPr(){
  const lib=prLib(),q=(TS.pr_q||'').trim().toLowerCase();
  const vus=q?lib.filter(p=>p.name.toLowerCase().includes(q)||p.seq.toLowerCase().includes(q)||(p.desc||'').toLowerCase().includes(q)):lib;
  const docOk=!!S;
  return`<p class="sub">Les amorces du laboratoire, lues une fois et gardées dans ce navigateur. Collez-les comme elles sortent de votre tableur : deux colonnes ou plus, séparées par des virgules, des points-virgules ou des tabulations, ou du FASTA. La colonne qui ressemble à de l’ADN est prise pour la séquence, les autres pour le nom et la note.</p>
  <textarea id="prtxt" rows="4" spellcheck="false" placeholder="M13F, GTAAAACGACGGCCAGT, universelle&#10;M13R, CAGGAAACAGCTATGAC&#10;T7, TAATACGACTCACTATAGGG, séquençage"></textarea>
  <div class="inline"><button class="btn primary" data-act="pr-imp">Ajouter à la bibliothèque</button><label class="mini" for="prfile">Choisir un fichier…</label><input id="prfile" type="file" accept=".txt,.csv,.tsv,.fa,.fasta" hidden>
   <button class="mini" data-act="pr-fromdoc"${docOk&&S.primers.length?'':' disabled'}>Ajouter les ${docOk?fmt(S.primers.length):0} amorces de ce document</button>
   <button class="mini" data-act="pr-exp"${lib.length?'':' disabled'}>Exporter (CSV)</button>
   <button class="mini" data-act="pr-clear" data-confirm="1"${lib.length?'':' disabled'}>Vider la bibliothèque (${fmt(lib.length)})</button></div>
  ${lib.length?`<div class="form"><div class="field"><label for="pr-q">Chercher</label><input id="pr-q" data-k="pr_q" data-live value="${esc(TS.pr_q||'')}" placeholder="nom, séquence ou note"></div></div>`:''}
  <div id="toolout" class="out"></div>
  ${lib.length?`<p class="sub">${fmt(vus.length)} amorce${vus.length>1?'s':''} affichée${vus.length>1?'s':''} sur ${fmt(lib.length)}. « Poser » cherche où l’extrémité 3′ s’apparie exactement sur le document ouvert, puis ajoute l’amorce avec son site ; une amorce qui s’hybride à deux endroits est signalée.</p>`:''}`;
}
function impPrOut(){
  const lib=prLib();
  if(!lib.length)return`<p class="muted" style="margin:0">Bibliothèque vide. Collez la liste de votre laboratoire ci-dessus, ou reprenez les amorces d’un document déjà ouvert.</p>`;
  const q=(TS.pr_q||'').trim().toLowerCase();
  const vus=lib.map((p,i)=>({...p,i})).filter(p=>!q||p.name.toLowerCase().includes(q)||p.seq.toLowerCase().includes(q)||(p.desc||'').toLowerCase().includes(q));
  if(!vus.length)return`<p class="muted" style="margin:0">Aucune amorce ne correspond à « ${esc(TS.pr_q)} ».</p>`;
  const rows=vus.map(p=>{
    const st=primerStats(p.seq),pose=S?placePrimer(S,p.seq):null;
    const ou=!S?'<span class="muted">–</span>'
      :pose?`<span${pose.n>1?' class="warn"':''}>${range1(pose.start,pose.len,S.seq.length)} · brin ${pose.strand>0?'+':'−'}${pose.n>1?` · ${fmt(pose.n)} sites`:''}</span>`
      :'<span class="muted">pas de site</span>';
    return`<tr><td><b>${esc(p.name)}</b>${p.desc?`<br><span class="muted">${esc(p.desc)}</span>`:''}</td>
      <td class="mono">${esc(p.seq)}</td><td class="num">${fmt(p.seq.length)}</td>
      <td class="num">${st.tm==null?'–':Math.round(st.tm)+' °C'}</td><td class="num">${pct(st.gc)}</td>
      <td>${ou}</td>
      <td class="c"><button class="mini" data-act="pr-place" data-pri="${p.i}"${pose?'':' disabled'}>Poser</button>
        <button class="mini" data-act="pr-copy" data-pri="${p.i}">Copier</button>
        <button class="icon" data-act="pr-del" data-pri="${p.i}" aria-label="Retirer ${esc(p.name)}" title="Retirer de la bibliothèque">×</button></td></tr>`;
  }).join('');
  return`<div class="tscroll"><table class="t"><thead><tr><th>Amorce</th><th>Séquence 5′→3′</th><th>Long.</th><th>Tm</th><th>GC</th><th>Sur ce document</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
  <p class="sub">Tm : ${tmCondTxt()}.</p>`;
}
