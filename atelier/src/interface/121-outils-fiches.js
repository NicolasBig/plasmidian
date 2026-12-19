/* --- Fiches : élément annoté et amorce (les deux dialogues du tiroir) --- */
function toolFedit(){
  const e=S.edit;if(!e)return'<p class="muted">Aucun élément en cours de modification.</p>';
  return`<form class="form" id="fform" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">
    ${field('f-name','Nom',`<input id="f-name" value="${esc(e.name)}" required maxlength="80">`)}
    ${field('f-type','Type',`<input id="f-type" list="ftypes" value="${esc(e.type)}" maxlength="30" autocomplete="off"><datalist id="ftypes">${FTYPES.map(t=>`<option value="${t}">`).join('')}</datalist>`)}
    ${field('f-s','Début',`<input id="f-s" type="number" min="1" max="${S.seq.length}" value="${e.s}" required>`)}
    ${field('f-e','Fin',`<input id="f-e" type="number" min="1" max="${S.seq.length}" value="${e.e}" required>`)}
    ${field('f-dir','Sens',`<select id="f-dir"><option value="1">→ brin +</option><option value="-1">← brin −</option><option value="0">aucun</option></select>`)}
    ${field('f-col','Couleur',`<input id="f-col" type="color" value="${hex6(e.color)}">`)}
    <div class="inline" style="grid-column:1/-1"><button class="btn primary" type="submit">${e.i>=0?'Enregistrer':'Créer l’élément'}</button>${e.i>=0?'<button class="btn" type="button" data-act="fdel">Supprimer</button>':''}<button class="btn" type="button" data-act="closetool">Annuler</button></div></form>`;
}
function openPrimerForm(i){
  const L=S.seq.length;let p;
  if(i>=0)p=S.primers[i];else{if(!S.sel)return toast('Sélectionnez d’abord la région de l’amorce.');p={name:'Nouvelle amorce',seq:region(S.seq,S.sel.start,Math.min(S.sel.len,60)),desc:'',start:S.sel.start,len:Math.min(S.sel.len,60),dir:1,show:true}}
  if(!p)return;S.pedit={i};Object.assign(TS,{pe_name:p.name,pe_seq:primerSeqOf(p),pe_desc:p.desc||'',pe_dir:String(p.dir<0?-1:1),pe_s:String(p.start+1),pe_e:String((p.start+p.len-1)%L+1),pe_show:p.show!==false,pe_col:hex6(p.color||'#2f5fb3')});
  TOOL='pedit';renderTool();$('#p-name')?.focus();
}
function toolPedit(){
  if(!S.pedit)return'<p class="muted">Aucune amorce en cours de modification.</p>';
  return`<form class="form" id="pform" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">
   ${field('p-name','Nom',`<input id="p-name" data-k="pe_name" value="${esc(TS.pe_name)}" required maxlength="60">`)}
   ${field('p-dir','Sens',`<select id="p-dir" data-k="pe_dir" data-live>${opt('1','→ brin + (sens)',TS.pe_dir!=='-1')}${opt('-1','← brin − (antisens)',TS.pe_dir==='-1')}</select>`)}
   ${field('p-s','Début du site',`<input id="p-s" type="number" min="1" max="${S.seq.length}" data-k="pe_s" data-live value="${esc(TS.pe_s)}">`)}
   ${field('p-e','Fin du site',`<input id="p-e" type="number" min="1" max="${S.seq.length}" data-k="pe_e" data-live value="${esc(TS.pe_e)}">`)}
   <div style="grid-column:1/-1">${field('p-seq','Séquence 5′→3′',`<textarea id="p-seq" data-k="pe_seq" data-live rows="2" spellcheck="false">${esc(TS.pe_seq)}</textarea>`)}</div>
   <div style="grid-column:1/-1">${field('p-desc','Description',`<input id="p-desc" data-k="pe_desc" value="${esc(TS.pe_desc)}" maxlength="200">`)}</div>
   ${field('p-col','Couleur',`<input id="p-col" type="color" data-k="pe_col" value="${esc(TS.pe_col||'#2f5fb3')}">`)}
   <label class="inline" style="grid-column:1/-1"><input type="checkbox" id="p-show" data-k="pe_show"${TS.pe_show?' checked':''}> Afficher sur la carte et la séquence</label>
   <div class="inline" style="grid-column:1/-1"><button class="btn primary" type="submit">${S.pedit.i>=0?'Enregistrer':'Créer l’amorce'}</button><button class="btn" type="button" data-act="pbind" title="Chercher le meilleur site d’hybridation de cette séquence sur le document">Recalculer le site</button>${S.pedit.i>=0?'<button class="btn" type="button" data-act="pdel">Supprimer</button>':''}<button class="btn" type="button" data-act="closetool">Annuler</button></div></form>
  <div id="toolout" class="out"></div>`;
}
function peditOut(){
  const sq=(TS.pe_seq||'').toUpperCase().replace(/[^ACGTRYSWKMBDHVN]/g,'');if(sq.length<6)return'<p class="muted">Séquence trop courte (6 bases au moins).</p>';
  const L=S.seq.length,s=Math.max(1,Math.min(L,+TS.pe_s||1))-1,en=Math.max(1,Math.min(L,+TS.pe_e||1)),len=clen(s,en,L)||L,dir=TS.pe_dir==='-1'?-1:1;
  const lay=primerLayout(S.seq,{seq:sq,start:s,len,dir}),mm=lay.filter(q=>q.mm&&!q.tail).length,tail=Math.max(0,sq.length-len),st=primerStats(sq,Math.min(len,sq.length));
  const al=lay.map(q=>{const c=dir>0?q.top:COMP[q.top];return q.mm?`<span class="mm">${c}</span>`:c}).join(''),tpl=lay.map(q=>{const b=S.seq[cpos(q.pos,L)];return dir>0?b:COMP[b]}).join('');
  return`<div class="kv"><span>${st.len} nt</span><span>GC ${pct(st.gc)}</span><span>Tm ${n1(st.tm)} °C</span>${tail?`<span>Tm hybridée ${n1(st.tmA)} °C</span>`:''}<span>pince GC ${st.clamp}/5</span><span${st.hairpin>=4?' class="bad"':''}>épingle ${st.hairpin} nt</span><span${st.dimer3>=4?' class="bad"':''}>dimère 3′ ${st.dimer3} nt</span><span>auto-dimère ${st.dimer} nt</span><span>${fmt(st.mw)} g/mol</span></div>
  <div><span class="lbl">Sur la matrice (${dir>0?'brin +, 5′→3′':'brin −, lu 3′→5′'}) : bases non appariées en rouge</span><div class="aln">Amorce  ${al}\nMatrice ${tpl}</div></div>
  <p class="sub">${mm?`${mm} base${mm>1?'s':''} non appariée${mm>1?'s':''}`:'Appariement parfait'} sur le site de ${fmt(len)} pb${tail?`, queue 5′ de ${tail} nt`:''}.</p>`;
}
const CUKEY='atelier-plasmide.codons';
const cuTables=()=>[...CU_BUILTIN,...loadList(CUKEY)];
const cuMine=()=>loadList(CUKEY);
const cuCur=()=>cuTables().find(t=>t.name===TS.gn_tab)||null;
const cuDefault=()=>cuTables().find(t=>t.name===PREF.codonTable)||cuTables().find(t=>t.name==='Homo sapiens')||CU_BUILTIN[0];
const GEN_M={code:'Code génétique',aa:'Acides aminés',use:'Usage des codons'};
// identifiants de taxon pour aller chercher la table de l'espèce ; aucune valeur n'est recopiée ici
const SPECIES=[['Escherichia coli K-12',83333],['Bacillus subtilis',1423],['Saccharomyces cerevisiae',4932],
 ['Pichia pastoris (Komagataella phaffii)',4922],['Homo sapiens',9606],['Mus musculus',10090],
 ['Cricetulus griseus (CHO)',10029],['Drosophila melanogaster',7227],['Spodoptera frugiperda (Sf9)',7108],
 ['Arabidopsis thaliana',3702],['Nicotiana tabacum',4097],['Danio rerio',7955]];
const kazusa=id=>`https://www.kazusa.or.jp/codon/cgi-bin/showcodon.cgi?species=${id}&aa=1&style=N`;
