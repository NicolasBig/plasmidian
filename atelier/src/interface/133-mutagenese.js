/* --- Atelier Mutagenèse dirigée : substitution, insertion, délétion --- */
function toolMut(){
  const s=S.sel,L=S.seq.length,key=s?`${S.id}:${s.start}:${s.len}`:'';
  if(TS.mu_key!==key){TS.mu_key=key;delete TS.mu_pos;TS.mu_x=''}
  if(!S.circular)return'<p class="bad" style="margin:0">La mutagenèse dirigée s’applique à un plasmide circulaire : passez la topologie en « Circulaire » s’il s’agit d’un plasmide.</p>';
  if(!s)return'<p class="muted" style="margin:0">Sélectionnez la région à modifier dans la séquence ou sur la carte, puis clic droit → Mutagenèse dirigée.</p>';
  if(s.start+s.len>L)return'<p class="bad" style="margin:0">La sélection traverse l’origine : déplacez d’abord l’origine (bouton « Origine »).</p>';
  const t=TS.mu_type||'sub',cur=region(S.seq,s.start,s.len);
  return`<p class="sub">Région <b>${range1(s.start,s.len)}</b> (${fmt(s.len)} pb) : <span class="mono">${esc(trunc(cur,60))}</span></p>
  <div class="form two"><div class="field"><span class="lbl">Modification${hint('Substitution : remplace la sélection par la nouvelle séquence. Insertion : ajoute des bases après la position choisie. Délétion : retire la sélection.')}</span><div class="radios">${[['sub','Substitution'],['ins','Insertion'],['del','Délétion de la sélection']].map(([v,l])=>`<label><input type="radio" name="mu_type" value="${v}" data-k="mu_type" data-rerender${t===v?' checked':''}> ${l}</label>`).join('')}</div></div>
   <div class="field"><span class="lbl">Stratégie d’amorces</span><div class="radios"><label><input type="radio" name="mu_meth" value="b2b" data-k="mu_meth" data-live${TS.mu_meth!=='qc'?' checked':''}> dos à dos, non chevauchantes (type Q5 SDM)</label><label><input type="radio" name="mu_meth" value="qc" data-k="mu_meth" data-live${TS.mu_meth==='qc'?' checked':''}> chevauchantes (type QuikChange)</label></div></div></div>
  <div class="form">${t==='del'?'':field('mu-x',t==='sub'?'Nouvelle séquence à la place de la sélection':'Bases à insérer',`<input id="mu-x" data-k="mu_x" data-live value="${esc(TS.mu_x||'')}" placeholder="${t==='sub'?esc(trunc(cur,30)):'ex. GCC ou une étiquette'}" spellcheck="false" autocomplete="off">`)}
   ${t==='ins'?field('mu-pos','Insérer après la base',`<input id="mu-pos" type="number" min="0" max="${L}" data-k="mu_pos" data-live value="${esc(TS.mu_pos??String(s.start+s.len))}">`):''}
   ${field('mu-tm','Tm visée des parties hybridées (°C, dos à dos)',`<input id="mu-tm" type="number" min="50" max="72" data-k="mu_tm" data-live value="${esc(TS.mu_tm||'60')}">`)}</div>
  <details class="help"><summary aria-label="Critères utilisés pour choisir les amorces" title="Critères utilisés">?</summary><div class="helpbox">${PREF.lang==='en'?MUT_HELP_EN():MUT_HELP()}</div></details>
  <div id="toolout" class="out"></div>`;
}
function mutOut(){
  const s=S.sel,L=S.seq.length;if(!s||!S.circular||s.start+s.len>L)return'';
  const t=TS.mu_type||'sub',X=(TS.mu_x||'').toUpperCase().replace(/[^ACGT]/g,''),tt=Math.max(50,Math.min(72,+TS.mu_tm||60));
  let a=s.start,del=s.len,ins=X;
  if(t==='del')ins='';else if(t==='ins'){a=Math.round(+TS.mu_pos);del=0;if(!(a>=0&&a<=L))return'<p class="bad" style="margin:0">Position d’insertion hors séquence.</p>'}
  if(t!=='del'&&!X)return'<p class="muted" style="margin:0">Saisissez la nouvelle séquence (ACGT).</p>';
  const old=region(S.seq,a,del);if(t==='sub'&&X===old)return'<p class="muted" style="margin:0">La nouvelle séquence est identique à l’actuelle.</p>';
  const r=designMutagenesis(S,a,del,ins,TS.mu_meth==='qc'?'qc':'b2b',tt),pick=Math.min(+TS.mu_pick||0,r.cands.length-1),c=r.cands[pick];
  LAST.mut={r,c,mut:withPrimers(r,c)};
  const diffs=ins.length===del?[...ins].map((ch,i)=>ch!==old[i]?{pos:(a+i)%L,type:'sub',ref:old[i],qry:ch}:null).filter(Boolean):[{pos:a,type:ins.length>del?'ins':'del',ref:old,qry:ins}];
  const eff=codonEffects(S,diffs).map(e=>e.frameshift?`<li><b>${esc(e.feature)}</b> : <span class="bad">décalage du cadre de lecture</span></li>`
    :`<li><b>${esc(e.feature)}</b> codon ${e.codon} : ${e.from} → ${e.to} <b>(${e.aaFrom}${e.codon}${e.aaTo})</b>${e.aaFrom===e.aaTo?' <span class="muted">silencieuse</span>':''}</li>`).join('');
  const effTxt=codonEffects(S,diffs).map(e=>e.frameshift?`${e.feature} : décalage du cadre`:`${e.feature} ${e.aaFrom}${e.codon}${e.aaTo}`).join(', ');
  LAST.mut.desc=`${t==='sub'?`région ${range1(a,del)} (${trunc(old,30)}) remplacée par ${trunc(ins,30)}`:t==='ins'?`insertion de ${trunc(ins,30)} (${ins.length} pb) après la base ${fmt(a)}`:`délétion de ${range1(a,del)} (${fmt(del)} pb)`}${effTxt?` · effet : ${effTxt}`:''} · amorces ${r.method==='qc'?'chevauchantes':'dos à dos'} SDM F et SDM R.`;
  const show=(p,[i0,i1])=>`5′-${p.slice(0,i0)}<i>${p.slice(i0,i1).toLowerCase()}</i>${p.slice(i1)}-3′`;
  const sF=primerStats(c.fwd),sR=primerStats(c.rev),chk=(st,k,lim)=>st[k]>=lim?`<span class="bad">${st[k]} nt</span>`:`${st[k]} nt`;
  const row=(n,p,low,tmv,st)=>`<tr><td>${n}</td><td class="pseq">${show(p,low)}</td><td>${p.length}</td><td>${n1(tmv)} °C</td><td>${pct(st.gc)}</td><td>${st.clamp}/5</td><td>${chk(st,'hairpin',4)} · ${chk(st,'dimer3',4)}</td></tr>`;
  const why=r.method==='qc'?[`Tm ${n1(c.tmF)} °C ${c.tmF>=78?'(≥ 78 °C)':'<span class="bad">(sous 78 °C)</span>'}`,`modification à ${c.lowF[0]} nt du bord 5′ et ${c.fwd.length-c.lowF[1]} nt du bord 3′`,`extrémités ${c.fwd[0]}…${c.fwd.at(-1)}`]
    :[`écart de Tm ${n1(Math.abs(c.tmF-c.tmR))} °C`,`pinces GC ${sF.clamp} et ${sR.clamp}`,c.x3>=4?`<span class="bad">dimère croisé 3′ de ${c.x3} nt</span>`:`pas de dimère croisé 3′ (${c.x3} nt au plus)`,
      Math.max(sF.hairpin,sR.hairpin,sF.dimer3,sR.dimer3)>=4?'<span class="bad">structure à vérifier</span>':'aucune épingle ni dimère 3′ de 4 nt'];
  const alts=r.cands.map((x,i)=>`<tr${i===pick?' class="on"':''}><td>${i+1}${i===0?' <span class="muted">(meilleur)</span>':''}</td><td class="pseq">${x.fwd.length} + ${x.rev.length} nt</td><td>${n1(x.tmF)} / ${n1(x.tmR)} °C</td><td>${n1(x.score)}</td><td>${i===pick?'<span class="ok">choisi</span>':`<button class="mini" data-act="mu-pick" data-mi="${i}">Utiliser</button>`}</td></tr>`).join('');
  return`${eff?`<div><span class="lbl">Effet sur les protéines</span><ul class="plain">${eff}</ul></div>`:''}
  <div><span class="lbl">${pick===0?'Meilleur couple':'Couple n° '+(pick+1)} · pénalité ${n1(c.score)}</span> <span class="sub">${why.join(' · ')}</span></div>
  <div class="tscroll"><table class="t"><thead><tr><th>Amorce</th><th>Séquence (modification en minuscules)</th><th>Long.</th><th>${r.method==='qc'?'Tm (QuikChange)':'Tm hybridée'}</th><th>GC</th><th>Pince</th><th>Épingle · dimère 3′</th></tr></thead><tbody>${row('SDM F',c.fwd,c.lowF,c.tmF,sF)}${row('SDM R',c.rev,c.lowR,c.tmR,sR)}</tbody></table></div>
  <p class="sub">${r.method==='qc'?'Amplification du plasmide entier avec les deux amorces complémentaires, puis digestion DpnI.'
    :`Amplification du plasmide entier (${fmt(r.base.seq.length)} pb) puis circularisation (kinase, ligase, DpnI). Hybridation conseillée vers ${n1(Math.min(c.tmF,c.tmR))} °C avec ce calcul.`}</p>
  <div class="inline"><span>Plasmide muté : <b>${fmt(r.base.seq.length)} pb</b></span><button class="btn primary" data-act="mut-make">Créer le plasmide muté</button><button class="btn" data-act="mut-copy">Copier les amorces</button><button class="btn" data-act="mut-place" title="Ajoute les deux amorces à ce plasmide : bases non appariées en rouge dans la séquence">Placer les amorces sur ce plasmide</button></div>
  <details class="box"><summary>Autres couples possibles (${r.cands.length})</summary><div><div class="tscroll"><table class="t"><thead><tr><th>Rang</th><th>Longueurs F + R</th><th>Tm F / R</th><th>Pénalité</th><th></th></tr></thead><tbody>${alts}</tbody></table></div></div></details>`;
}
