/* --- Bibliothèque d'amorces : lire la liste du laboratoire, d'où qu'elle vienne ---
   Un laboratoire tient ses amorces dans un tableur, et chacun le tient à sa façon : deux
   colonnes ou quatre, séparées par des virgules, des points-virgules ou des tabulations,
   avec ou sans ligne d'en-tête, parfois en FASTA sorti du fournisseur. On lit les quatre
   formes plutôt que d'imposer la nôtre, et on dit ce qui a été écarté. */
function parsePrimers(txt){
  const brut=String(txt||'').replace(/\r\n?/g,'\n').trim();
  if(!brut)return{primers:[],skipped:[]};
  const out=[],skipped=[],vus=new Set();
  const propre=s=>String(s||'').trim().replace(/^["']|["']$/g,'').trim();
  const bases=s=>propre(s).toUpperCase().replace(/\s/g,'');
  const ajoute=(name,seq,desc)=>{
    const sq=bases(seq);
    if(!sq||!/^[ACGTURYSWKMBDHVNI]+$/.test(sq)||sq.length<6){skipped.push(propre(name)||sq.slice(0,12)||'ligne vide');return}
    const nm=propre(name)||`amorce ${out.length+1}`,cle=nm.toLowerCase();
    if(vus.has(cle))return;
    vus.add(cle);out.push({name:nm.slice(0,60),seq:sq.replace(/U/g,'T'),desc:propre(desc).slice(0,120)});
  };
  if(brut[0]==='>'){ // FASTA : l'en-tête donne le nom, et ce qui suit la première espace la note
    for(const bloc of brut.split(/^>/m).filter(x=>x.trim())){
      const nl=bloc.indexOf('\n'),tete=(nl<0?bloc:bloc.slice(0,nl)).trim(),corps=nl<0?'':bloc.slice(nl+1);
      const esp=tete.search(/\s/);
      ajoute(esp<0?tete:tete.slice(0,esp),corps,esp<0?'':tete.slice(esp+1));
    }
    return{primers:out,skipped};
  }
  const lignes=brut.split('\n').map(l=>l.trim()).filter(Boolean);
  // Le séparateur est celui qui découpe le plus de lignes en au moins deux morceaux.
  const sep=[['\t',/\t/],[';',/;/],[',',/,/]].map(([c,re])=>[c,lignes.filter(l=>re.test(l)).length])
    .sort((a,b)=>b[1]-a[1])[0];
  const coupe=sep[1]?l=>l.split(sep[0]):l=>{const m=l.match(/^(\S+)\s+(.+)$/);return m?[m[1],m[2]]:[l]};
  for(const[i,l]of lignes.entries()){
    const c=coupe(l).map(propre);
    if(i===0&&c.length>1&&/^(nom|name|primer|amorce|oligo)$/i.test(c[0])&&!/^[ACGT]+$/i.test(c[1]||''))continue;
    if(c.length===1){ajoute('',c[0],'');continue}
    // La colonne qui ressemble le plus à de l'ADN est la séquence ; le reste est nom et note.
    const iSeq=c.findIndex(x=>x.length>=6&&/^[ACGTUacgtu\s]+$/.test(x));
    if(iSeq<0){skipped.push(c[0]||l.slice(0,16));continue}
    const nom=iSeq===0?c[1]:c[0];
    const note=c.filter((_,k)=>k!==iSeq&&k!==(iSeq===0?1:0)).join(' · ');
    ajoute(iSeq===0?(nom||''):c[0],c[iSeq],note);
  }
  return{primers:out,skipped};
}
/* Où une amorce de la bibliothèque se pose sur un document : son extrémité 3′ doit s'apparier
   exactement, comme en PCR. On rend le meilleur site, et le nombre d'autres, parce qu'une
   amorce qui s'hybride à deux endroits est une amorce qui donnera deux produits. */
function placePrimer(doc,seq,minA=15){
  const h=bindPrimer(doc.seq,doc.circular,seq,minA);
  if(!h.length)return null;
  const best=h.slice().sort((a,b)=>b.len-a.len)[0];
  return{...best,n:h.length};
}
