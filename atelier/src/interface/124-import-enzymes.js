/* --- Onglet Enzymes et marqueurs : la collection du laboratoire --- */
function impEnz(){
  const perso=ENZYMES.filter(e=>e.user).length,jeux=loadList(SETKEY),mk=loadList(LADKEY);
  return`<p class="sub">Ce que votre laboratoire possède réellement, pour que le logiciel ne vous propose pas une enzyme que vous n’avez pas. Tout reste dans ce navigateur ; l’onglet <b>Réglages</b> permet de l’emporter dans un pack.</p>
  <fieldset class="fs"><legend>Enzymes</legend>
   <p class="sub">Une enzyme par ligne : nom et site, avec <b>^</b> au point de coupure du brin + (ex. <span class="mono">EcoRI, G^AATTC</span>), ou la notation type IIS (ex. <span class="mono">BsaI, GGTCTC(1/5)</span>). Pour une enzyme non palindromique, vous pouvez aussi écrire : nom, site, coupure brin +, coupure brin − (comptées depuis le début du site). Codes IUPAC acceptés.</p>
   <textarea id="enztxt" rows="4" placeholder="MonEnz1, GG^ATCC&#10;MonEnz2, GGTCTC(1/5)"></textarea>
   <div class="inline"><button class="btn primary" data-act="enzimp">Ajouter ces enzymes</button><label class="mini" for="enzfile">Choisir un fichier…</label><input id="enzfile" type="file" accept=".txt,.csv" hidden><button class="mini" data-act="enzclear" data-confirm="1"${perso?'':' disabled'}>Retirer les enzymes importées (${fmt(perso)})</button></div>
  </fieldset>
  <fieldset class="fs"><legend>Jeux d’enzymes</legend>
   <p class="sub">Un jeu, c’est la liste de ce qui est dans votre congélateur, ou le catalogue d’un fournisseur : donnez-lui un nom, puis collez les noms d’enzymes, un par ligne ou séparés par des virgules. Seules les enzymes connues de la liste sont gardées — importez d’abord les autres ci-dessus. Le jeu se choisit ensuite dans l’onglet Enzymes de chaque plasmide.</p>
   <div class="inline"><input id="setimpname" placeholder="Nom du jeu" maxlength="40" style="height:28px;padding:0 8px;border:1px solid var(--line-strong);border-radius:5px;background:var(--panel)" aria-label="Nom du jeu à importer"></div>
   <textarea id="settxt" rows="3" placeholder="EcoRI, BamHI, HindIII, XhoI, NotI"></textarea>
   <div class="inline"><button class="btn primary" data-act="setimp">Créer le jeu</button></div>
   ${jeux.length?`<p class="sub">Vos jeux : ${jeux.map(j=>`<b>${esc(j.name)}</b> <span class="muted">(${fmt(j.enzymes.length)})</span>`).join(' · ')}</p>`:''}
  </fieldset>
  <fieldset class="fs"><legend>Marqueurs de taille</legend>
   <p class="sub">Une taille par ligne, en pb ou en kb ; la première ligne non numérique sert de nom ; ajoutez <b>*</b> après une bande de référence. Exemple : « Mon marqueur », puis 10000*, 5000, 2500, 1000*, 500.</p>
   <textarea id="ladtxt" rows="3" placeholder="Mon marqueur&#10;10000*&#10;5000&#10;2500&#10;1000*&#10;500"></textarea>
   <div class="inline"><button class="btn primary" data-act="ladimp">Ajouter ce marqueur</button><label class="mini" for="ladfile">Choisir un fichier…</label><input id="ladfile" type="file" accept=".txt,.csv" hidden><button class="mini" data-act="ladclear" data-confirm="1"${mk.length?'':' disabled'}>Retirer les marqueurs importés (${fmt(mk.length)})</button></div>
  </fieldset>
  <div id="toolout" class="out"></div>`;
}
function impEnzOut(){
  const perso=ENZYMES.filter(e=>e.user),jeux=loadList(SETKEY),mk=loadList(LADKEY);
  if(!perso.length&&!jeux.length&&!mk.length)
    return`<p class="muted" style="margin:0">Rien d’importé pour l’instant : la liste intégrée compte ${fmt(ENZYMES.length)} enzymes, et les catalogues NEB et Thermo Scientific sont fournis.</p>`;
  const t=[];
  if(perso.length)t.push(`<h3>Vos enzymes (${fmt(perso.length)})</h3><table class="t"><thead><tr><th>Enzyme</th><th>Site</th><th>Extrémités</th></tr></thead><tbody>${
    perso.map(e=>`<tr><td><b>${esc(e.name)}</b></td><td class="mono">${esc(siteTxt(e))}</td><td>${endsTxt(e)}</td></tr>`).join('')}</tbody></table>`);
  if(mk.length)t.push(`<h3>Vos marqueurs (${fmt(mk.length)})</h3><ul class="plain">${
    mk.map(l=>`<li><b>${esc(l.name)}</b> <span class="muted">· ${fmt(l.bands.length)} bandes, de ${fmt(Math.min(...l.bands))} à ${fmt(Math.max(...l.bands))} pb</span></li>`).join('')}</ul>`);
  return t.join('');
}
