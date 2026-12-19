/* --- Imports : marqueur de taille (une taille par ligne) et enzymes (nom, site avec ^ ou notation (n/m)) --- */
function parseLadder(txt,fallback='Marqueur importé'){
  let name='',bands=[],bold=[];
  for(const raw of txt.split(/\r?\n/)){
    const ln=raw.trim();if(!ln)continue;
    const m=ln.match(/^([\d.,]+)\s*(kb|pb|bp)?/i);
    if(!m){if(!name)name=ln.replace(/^(nom|name)\s*[:;,]\s*/i,'').slice(0,60);continue}
    let s=m[1];s=/^\d{1,3}(,\d{3})+$/.test(s)?s.replace(/,/g,''):s.replace(',','.');
    let v=parseFloat(s);if(!isFinite(v))continue;if(/kb/i.test(m[2]||''))v*=1000;
    bands.push(v);if(/\*|réf|ref/i.test(ln.slice(m[0].length)))bold.push(v);
  }
  if(bands.length&&Math.max(...bands)<50){bands=bands.map(v=>v*1000);bold=bold.map(v=>v*1000)}
  bands=[...new Set(bands.map(Math.round))].filter(v=>v>=10&&v<=200000).sort((x,y)=>y-x);
  if(bands.length<2)throw new Error('il faut au moins deux tailles, une par ligne (en pb ou en kb)');
  return{name:name||fallback,bands,bold:bold.map(Math.round)};
}
function parseEnzymes(txt){
  const out=[],bad=[];
  for(const raw of txt.split(/\r?\n/)){
    const ln=raw.trim();if(!ln||ln.startsWith('#'))continue;
    let p=ln.split(/[,;\t]/).map(s=>s.trim()).filter(Boolean);if(p.length<2)p=ln.split(/\s+/);
    const name=p[0],spec=(p[1]||'').toUpperCase().replace(/\s/g,''),num=x=>x!=null&&/^-?\d+$/.test(x);let site,c,c2,m;
    if(!/^[A-Za-z][\w-]{1,14}$/.test(name)){bad.push(ln);continue}
    if((m=spec.match(/^([ACGTRYSWKMBDHVN]+)\((-?\d+)\/(-?\d+)\)$/))){site=m[1];c=site.length+ +m[2];c2=site.length+ +m[3]}
    else if((m=spec.match(/^([ACGTRYSWKMBDHVN]*)\^([ACGTRYSWKMBDHVN]*)$/))){site=m[1]+m[2];c=m[1].length;c2=site.length-c}
    else if(/^[ACGTRYSWKMBDHVN]+$/.test(spec)&&num(p[2])){site=spec;c=+p[2];c2=num(p[3])?+p[3]:site.length-c}
    else{bad.push(ln);continue}
    if(num(p[2])&&num(p[3])){c=+p[2];c2=+p[3]}
    if(site.length<3||site.length>30||Math.abs(c)>60||Math.abs(c2)>60){bad.push(ln);continue}
    out.push({name,site,c,c2});
  }
  return{out,bad};
}
// ajoute des enzymes à la liste (un nom déjà présent dans la liste d'origine est ignoré)
function addEnzymes(list){
  let n=0;const skipped=[];
  for(const e of list){const k=ENZYMES.findIndex(x=>x.name.toLowerCase()===e.name.toLowerCase());
    if(k>=0&&!ENZYMES[k].user){skipped.push(e.name);continue}
    const z={name:e.name,site:e.site,c:e.c,c2:e.c2,pal:e.site===revcomp(e.site),user:true};if(k>=0)ENZYMES[k]=z;else ENZYMES.push(z);n++}
  return{n,skipped};
}

