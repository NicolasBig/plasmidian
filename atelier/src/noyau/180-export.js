/* --- Export --- */
function toGenBank(d){
  const L=d.seq.length,nm=(d.name.replace(/\s+/g,'_').replace(/[^\w.\-+]/g,'')||'sequence').slice(0,16);
  const dt=new Date(),M=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'],date=`${String(dt.getDate()).padStart(2,'0')}-${M[dt.getMonth()]}-${dt.getFullYear()}`;
  const loc=(s,len,dir)=>{const e=s+len;const x=len===1?String(s+1):e<=L?`${s+1}..${e}`:`join(${s+1}..${L},1..${e-L})`;return dir<0?`complement(${x})`:x};
  const q=(k,v)=>`                     /${k}="${String(v).replace(/"/g,'""')}"\n`;
  let o=`LOCUS       ${nm.padEnd(16)} ${String(L).padStart(11)} bp    DNA     ${d.circular?'circular':'linear  '} SYN ${date}\nDEFINITION  ${d.name}.\nACCESSION   .\nVERSION     .\nKEYWORDS    .\nSOURCE      synthetic DNA construct\n  ORGANISM  synthetic DNA construct\nFEATURES             Location/Qualifiers\n     source          1..${L}\n`+q('mol_type','other DNA')+q('organism','synthetic DNA construct');
  for(const f of d.features){o+=`     ${f.type.replace(/\s+/g,'_').slice(0,15).padEnd(16)}${loc(f.start,f.len,f.dir)}\n`+q('label',f.name);if(f.color)o+=q('ApEinfo_fwdcolor',f.color)}
  for(const p of d.primers){o+=`     ${'primer_bind'.padEnd(16)}${loc(p.start,p.len,p.dir)}\n`+q('label',p.name);if(p.seq)o+=q('note','sequence: '+p.seq)}
  for(const m of d.marks||[])o+=`     ${'misc_feature'.padEnd(16)}${loc(m.start,m.len,0)}\n`+q('label','couleur')+q('ApEinfo_fwdcolor',m.color);
  o+='ORIGIN\n';
  for(let i=0;i<L;i+=60)o+=String(i+1).padStart(9)+' '+d.seq.slice(i,i+60).toLowerCase().match(/.{1,10}/g).join(' ')+'\n';
  return o+'//\n';
}
const toFasta=d=>`>${d.name.replace(/\s+/g,'_')}\n${d.seq.match(/.{1,70}/g).join('\n')}\n`;

/* --- Export SnapGene .dna --- */
const snXML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const snUTF8=s=>{const out=[];for(const ch of String(s)){let c=ch.codePointAt(0);
  if(c<0x80)out.push(c);else if(c<0x800)out.push(0xC0|c>>6,0x80|c&63);
  else if(c<0x10000)out.push(0xE0|c>>12,0x80|c>>6&63,0x80|c&63);
  else out.push(0xF0|c>>18,0x80|c>>12&63,0x80|c>>6&63,0x80|c&63)}return Uint8Array.from(out)};
const snColor=c=>{const h=String(c||'').toLowerCase();if(/^#[0-9a-f]{6}$/.test(h))return h;
  if(/^#[0-9a-f]{3}$/.test(h))return '#'+[...h.slice(1)].map(x=>x+x).join('');return '#a9b4bf'};
const snUUID=()=>{try{const u=globalThis.crypto?.randomUUID?.();if(u)return u}catch{}return '00000000-0000-4000-8000-'+Math.random().toString(16).slice(2,14).padEnd(12,'0')};
const snDate=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');return `${d.getUTCFullYear()}-${p(d.getUTCMonth()+1)}-${p(d.getUTCDate())}.${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`};
const snPacket=(type,data)=>{const out=new Uint8Array(5+data.length);out[0]=type;new DataView(out.buffer).setUint32(1,data.length);out.set(data,5);return out};
function snSegments(f,L,circular){if(!f.len)return[];const e=f.start+f.len;
  if(e<=L)return[[f.start+1,e]];return circular?[[f.start+1,L],[1,e-L]]:[[f.start+1,L]]}
function toSnapGene(d){
  const L=d.seq.length,x=s=>snUTF8('<?xml version="1.0"?>'+s),seq=new Uint8Array(1+L);
  seq[0]=(d.circular?1:0)|2;for(let i=0;i<L;i++)seq[i+1]=d.seq.charCodeAt(i);
  const feats=d.features.map(f=>{const segs=snSegments(f,L,d.circular).map(([a,b])=>`<Segment range="${a}-${b}" color="${snColor(f.color||typeColor(f.type))}"/>`).join(''),name=snXML(f.name||'élément');
    return `<Feature name="${name}" type="${snXML(f.type||'misc_feature')}" directionality="${f.dir>0?1:f.dir<0?2:0}">${segs}<Q name="label"><V text="${name}"/></Q></Feature>`}).join('');
  const primers=d.primers.map(p=>{const s=p.seq||region(d.seq,p.start,p.len)||'',loc=`${p.start}-${p.start+p.len-1}`,tm=Number.isFinite(+p.tm)&&p.tm!=null?` meltingTemperature="${Math.round(p.tm)}"`:'';
    return `<Primer name="${snXML(p.name||'amorce')}" sequence="${snXML(s)}"${p.desc?` description="${snXML(p.desc)}"`:''} visible="${p.show===false?'0':'1'}"><BindingSite location="${loc}" boundStrand="${p.dir<0?1:0}" annealedBases="${snXML(s)}"${tm}><Component hybridizedRange="${loc}" bases="${snXML(s)}"/></BindingSite></Primer>`}).join('');
  const name=snXML(d.name||'sequence'),date=snDate(),uuid=snUUID();
  const props='<AdditionalSequenceProperties><UpstreamStickiness>0</UpstreamStickiness><DownstreamStickiness>0</DownstreamStickiness><UpstreamModification>Unmodified</UpstreamModification><DownstreamModification>Unmodified</DownstreamModification></AdditionalSequenceProperties>';
  const notes=`<Notes><UUID>${uuid}</UUID><Type>Synthetic</Type><Description>${name}</Description><ConfirmedExperimentally>0</ConfirmedExperimentally><CustomMapLabel>${name}</CustomMapLabel><UseCustomMapLabel>1</UseCustomMapLabel><SequenceClass>UNA</SequenceClass><Created UTC="${date}">${date}</Created><LastModified UTC="${date}">${date}</LastModified></Notes>`;
  const blocks=[snPacket(0,seq),snPacket(8,x(props)),snPacket(10,x(`<Features>${feats}</Features>`)),snPacket(5,x(`<Primers nextValidID="${d.primers.length+1}"><HybridizationParams minContinuousMatchLen="10" allowMismatch="1" minMeltingTemperature="40" showAdditionalFivePrimeMatches="1" minimumFivePrimeAnnealing="15"/>${primers}</Primers>`)),snPacket(6,x(notes))];
  const head=new Uint8Array(19),dv=new DataView(head.buffer);head[0]=9;dv.setUint32(1,14);head.set([...'SnapGene'].map(c=>c.charCodeAt(0)),5);dv.setUint16(13,1);dv.setUint16(15,15);dv.setUint16(17,19);
  const out=new Uint8Array(19+blocks.reduce((n,b)=>n+b.length,0));out.set(head);let pos=19;for(const b of blocks){out.set(b,pos);pos+=b.length}return out;
}

// Plasmide d'exemple généré (pas une vraie séquence) : MCS type pUC, sites MCS gardés uniques
let NOM_TR=x=>x;
function demoPlasmid(){
  let a=0x9e3779b9;const rnd=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  const AV=['GAATTC','GAGCTC','GGTACC','CCCGGG','GGATCC','TCTAGA','GTCGAC','CTGCAG','GCATGC','AAGCTT'],bad=t=>AV.some(x=>t.endsWith(x));
  const b=()=>'ACGT'[Math.floor(rnd()*4)],STOP=['TAA','TAG','TGA'];
  const rand=(s,n)=>{for(let i=0;i<n;i++){let c;do c=b();while(bad(s+c));s+=c}return s};
  const orf=(s,aa)=>{s+='ATG';for(let i=0;i<aa-2;i++){let c;do c=b()+b()+b();while(STOP.includes(c)||bad(s+c[0])||bad(s+c.slice(0,2))||bad(s+c));s+=c}return s+'TAA'};
  const F=[];let s='',p;
  const add=(name,type,dir)=>F.push({name:NOM_TR(name),type,start:p,len:s.length-p,dir,color:typeColor(type)});
  s=rand(s,140);p=s.length;s=rand(s,90);add('Promoteur lac (exemple)','promoter',1);
  s=rand(s,24);p=s.length;s+='GAATTCGAGCTCGGTACCCGGGGATCCTCTAGAGTCGACCTGCAGGCATGCAAGCTT';add('MCS','misc_feature',0);const mcs=[p,s.length];
  s=rand(s,9);p=s.length;s=orf(s,240);add('Gène rapporteur (exemple)','CDS',1);
  s=rand(s,180);p=s.length;s=rand(s,48);add('Terminateur (exemple)','terminator',0);
  s=rand(s,260);p=s.length;s=rand(s,589);add('ori (exemple)','rep_origin',-1);
  s=rand(s,190);p=s.length;s+=revcomp(orf('',286));add('AmpR (exemple)','CDS',-1);
  p=s.length;s=rand(s,105);add('Promoteur AmpR (exemple)','promoter',-1);
  s=rand(s,120);
  const pf=region(s,mcs[0]-60,20),pr=revcomp(region(s,mcs[1]+40,20));
  const primers=[{name:NOM_TR('Amorce F (exemple)'),seq:pf,desc:'Séquençage en amont du MCS',start:mcs[0]-60,len:20,dir:1,tm:Math.round(tm(pf))},
                 {name:NOM_TR('Amorce R (exemple)'),seq:pr,desc:'Séquençage en aval du MCS',start:mcs[1]+40,len:20,dir:-1,tm:Math.round(tm(pr))}];
  return{name:'pDemo-1',seq:s,circular:true,features:F,primers,demo:true};
}
