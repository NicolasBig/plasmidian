/* ---- Méthylation Dam et Dcm -------------------------------------------------------------
   Une souche de clonage ordinaire — DH5α, TOP10, XL1-Blue, JM109, BL21 — est dam+ dcm+. Dam
   méthyle l'adénine de GATC, Dcm la seconde cytosine de CCWGG. Le plasmide qui sort de ces
   bactéries porte donc ces marques, et une enzyme dont le site chevauche une marque ne coupe
   plus : c'est la première cause d'une digestion qui échoue à la paillasse sans raison
   visible sur la carte. Un produit de PCR, lui, n'est pas méthylé (c'est ce qui permet à DpnI
   d'éliminer la matrice) ; les souches JM110, SCS110 et INV110 sont dam− dcm−.

   Données : tableau « Dam-Dcm and CpG Methylation » de New England Biolabs. Codes :
   B = bloquée partout · Bol = bloquée quand le site chevauche une marque ·
   Bsc = bloquée pour certains chevauchements · I / Iol / Isc = ralentie, de même.
   Un code vide : l'enzyme est insensible à cette méthylase. */
const METH={
 'Acc65I':['','Bsc'],'AlwI':['B',''],'AlwNI':['','Bol'],'ApaI':['','Bol'],'AvaII':['','Bol'],'BanI':['','Bsc'],
 'BcgI':['Iol',''],'BclI':['B',''],'BsaBI':['Bol',''],'BsaHI':['','Bsc'],'BsaI':['','Isc'],'BslI':['','Bsc'],
 'BsmFI':['','Bol'],'BspDI':['Bol',''],'BspEI':['Bol',''],'BspHI':['Iol',''],'BstXI':['','Bsc'],'ClaI':['Bol',''],
 'DpnII':['B',''],'EaeI':['','Bol'],'EcoO109I':['','Bol'],'FokI':['','Iol'],'FseI':['','Isc'],'HphI':['B','B'],
 'Hpy188I':['Bol',''],'Hpy188III':['Bol',''],'MboI':['B',''],'MboII':['Bol',''],'MscI':['','Bol'],'NlaIV':['','Bol'],
 'NruI':['Bol',''],'PflMI':['','Bol'],'PpuMI':['','Bol'],'PspGI':['','B'],'PspOMI':['','Isc'],'Sau96I':['','Bol'],
 'ScrFI':['','Bol'],'SexAI':['','B'],'SfiI':['','Iol'],'SfoI':['','Bsc'],'StuI':['','Bol'],'StyD4I':['','Bol'],
 'TaqI':['Bol',''],'XbaI':['Bol','']};
/* Les enzymes que le même tableau donne insensibles aux deux méthylases. Les nommer permet de
   distinguer « vérifié, rien à signaler » de « pas de donnée » : pour une enzyme importée que
   NEB ne liste pas, le logiciel ne dit rien plutôt que de rassurer à tort. */
const METH_OK=new Set(('AatII AccI AciI AclI AcuI AfeI AflII AflIII AgeI AhdI AleI AluI ApaLI ApeKI ApoI AscI AseI AsiSI AvaI AvrII BaeGI BaeI '
 +'BamHI BanII BbsI BbvCI BbvI BccI BceAI BciVI BcoDI BfaI BfuAI BglI BglII BlpI BmgBI BmrI BmtI BpmI BpuEI Bpu10I BsaAI BsaJI BsaWI BsaXI '
 +'BseRI BseYI BsgI BsiEI BsiHKAI BsiWI BsmAI BsmBI BsmI BsoBI BspCNI Bsp1286I BspMI BspQI BsrBI BsrDI BsrFI BsrGI BsrI BssHII BssSI BstAPI '
 +'BstBI BstEII BstNI BstUI BstYI BstZ17I Bsu36I BtgI BtgZI BtsCI BtsIMutI BtsI Cac8I CspCI CviKI-1 CviQI DdeI DpnI DraI DraIII DrdI EagI EarI '
 +'EciI Eco53kI EcoNI EcoP15I EcoRI EcoRV Esp3I FatI FauI Fnu4HI FspI HaeII HaeIII HgaI HhaI HincII HindIII HinfI HinP1I HpaI HpaII HpyAV '
 +'HpyCH4III HpyCH4IV HpyCH4V Hpy99I Hpy166II KasI KpnI MfeI MluCI MluI MlyI MmeI MnlI MseI MslI MspA1I MspI MspJI MwoI NaeI NarI NciI NcoI '
 +'NdeI NgoMIV NheI NlaIII NmeAIII NotI NsiI NspI PacI PaeR7I PaqCI PciI PflFI PleI PluTI PmeI PmlI PshAI PsiI PspXI PstI PvuI PvuII RsaI RsrII '
 +'SacI SacII SalI SapI Sau3AI SbfI ScaI SfaNI SfcI SgrAI SmaI SmlI SnaBI SpeI SphI SrfI SspI StyI SwaI TfiI TseI Tsp45I TspMI TspRI Tth111I '
 +'XcmI XhoI XmaI XmnI ZraI').split(' '));
const METH_ETAT={'dam+dcm+':{dam:1,dcm:1},'dam-dcm-':{dam:0,dcm:0},'nue':{dam:0,dcm:0}};
const methEtat=d=>METH_ETAT[d&&d.meth]||METH_ETAT['dam+dcm+'];
/* Deux intervalles circulaires se recouvrent-ils ? Les deux sont donnés par un début et une
   longueur ; sur un plasmide, l'un peut passer par l'origine. */
function chevauche(a,la,b,lb,L,circ){
  if(!circ)return a<b+lb&&b<a+la;
  for(let k=-1;k<=1;k++){const a2=a+k*L;if(a2<b+lb&&b<a2+la)return true}
  return false;
}
/* Ce qu'une méthylase fait à un site donné, ou null si elle ne lui fait rien. */
function methBloc(d,e,site){
  const m=METH[e.name];if(!m)return null;
  const st=methEtat(d),L=d.seq.length,n=e.site.length;
  for(const[i,src,len,pos]of[[0,'dam',4,d.damPos],[1,'dcm',5,d.dcmPos]]){
    const code=m[i];if(!code||!st[src])continue;
    if(code[0]!=='B'&&code[0]!=='I')continue;
    if(code==='B'||code==='I')return{src,code};
    if((pos||[]).some(q=>chevauche(q,len,site.start,n,L,d.circular)))return{src,code};
  }
  return null;
}
function digest(L,circular,cuts){
  const c=[...new Set(cuts.filter(x=>x!=null))].sort((a,b)=>a-b),fr=[];
  if(!c.length)return[{size:L,from:0,to:L}];
  if(circular)c.forEach((x,i)=>{const y=c[(i+1)%c.length];fr.push({size:clen(x,y,L)||L,from:x,to:y})});
  else[0,...c,L].reduce((a,b)=>(fr.push({size:b-a,from:a,to:b}),b));
  return fr.sort((a,b)=>b.size-a.size);
}
const CODE='FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG',BI={T:0,C:1,A:2,G:3};
function translate(dna){let p='';for(let i=0;i+3<=dna.length;i+=3){const a=BI[dna[i]],b=BI[dna[i+1]],c=BI[dna[i+2]];p+=(a==null||b==null||c==null)?'X':CODE[a*16+b*4+c]}return p}

const TYPE_COLORS={guide_RNA:'#5bbcc6',probe:'#c08bd8',CDS:'#e8a33d',gene:'#d9a86c',promoter:'#9bd08f',terminator:'#d47f7f',rep_origin:'#f2e15b',primer_bind:'#7fb2e5',polyA_signal:'#b6a2d8',enhancer:'#a8d5c7',protein_bind:'#8fc1d4',LTR:'#c9b28f'};
const typeColor=t=>TYPE_COLORS[t]||'#a9b4bf';
const DIRECTIONAL=new Set(['CDS','gene','mRNA','promoter','rep_origin','primer_bind','LTR','terminator']);
function mkFeature(name,type,s0,e0,L,dir,color){return{name,type,start:cpos(s0,L),len:clen(s0,e0,L)||L,dir,color:color||typeColor(type)}}
function decodeEnt(s){return s.replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-f]+);/gi,(m,e)=>({lt:'<',gt:'>',amp:'&',quot:'"',apos:"'"})[e.toLowerCase()]??(e[1].toLowerCase()==='x'?String.fromCodePoint(parseInt(e.slice(2),16)):String.fromCodePoint(+e.slice(1))))}
function attrs(s){const o={};for(const m of s.matchAll(/([\w:-]+)="([^"]*)"/g))o[m[1]]=decodeEnt(m[2]);return o}

// Format SnapGene .dna (spécification publiée par SnapGene) : paquets [type:1][longueur:4 big-endian][données]
// fromFile : le nom vient d'un vrai fichier ouvert par l'utilisateur, il prime alors sur le nom
// inscrit dans le document (étiquette SnapGene, ligne LOCUS, en-tête FASTA), souvent générique ou
// hérité du modèle dont le fichier est issu. Le nom interne est conservé dans « label ».
function parseDna(bytes,fname,fromFile){
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),td=new TextDecoder();
  let i=0,seq='',circular=false,fx='',px='',notes='';
  while(i+5<=bytes.length){
    const t=bytes[i],n=dv.getUint32(i+1),d=bytes.subarray(i+5,i+5+n);
    if(t===0){circular=!!(d[0]&1);seq=td.decode(d.subarray(1))}
    else if(t===10)fx=td.decode(d);else if(t===5)px=td.decode(d);else if(t===6)notes=td.decode(d);
    i+=5+n;
  }
  seq=seq.toUpperCase().replace(/[^A-Z]/g,'');
  if(!seq)throw new Error("pas de séquence d’ADN dans ce fichier (fichier protéine ?)");
  const L=seq.length,features=[],primers=[],seen=new Set();
  for(const m of fx.matchAll(/<Feature\b([^>]*)>([\s\S]*?)<\/Feature>/g)){
    const a=attrs(m[1]);
    const sg=[...m[2].matchAll(/<Segment\b([^>]*?)\/?>/g)].map(x=>attrs(x[1])).filter(s=>/^\d+-\d+$/.test(s.range||'')&&s.type!=='gap');
    if(!sg.length)continue;
    features.push(mkFeature(a.name||a.type||'élément',a.type||'misc_feature',+sg[0].range.split('-')[0]-1,+sg[sg.length-1].range.split('-')[1],L,
      a.directionality==='1'?1:a.directionality==='2'?-1:0,(sg.find(s=>s.color)||{}).color));
  }
  for(const m of px.matchAll(/<Primer\b([^>]*)>([\s\S]*?)<\/Primer>/g)){
    const a=attrs(m[1]);
    for(const b of m[2].matchAll(/<BindingSite\b([^>]*?)\/?>/g)){
      const s=attrs(b[1]);if(!/^\d+-\d+$/.test(s.location||''))continue;
      const k=a.name+s.location+s.boundStrand;if(seen.has(k))continue;seen.add(k);
      const[x,y]=s.location.split('-').map(Number);
      primers.push({name:a.name||'amorce',seq:(a.sequence||'').toUpperCase(),desc:a.description||'',start:x-1,len:((y-(x-1))%L+L)%L||L,dir:s.boundStrand==='1'?-1:1,tm:s.meltingTemperature?+s.meltingTemperature:null,show:a.visible!=='0'});
    }
  }
  const fn=fname.replace(/\.[^.]+$/,'');
  const cl=notes.match(/<CustomMapLabel>([\s\S]*?)<\/CustomMapLabel>/);
  const label=cl&&/<UseCustomMapLabel>1</.test(notes)?decodeEnt(cl[1]).trim():'';
  const name=(fromFile&&fn)||label||fn;
  return{name,label:label&&label!==name?label:'',seq,circular,features,primers};
}
// Chromatogramme ABIF (.ab1, format documenté par Applied Biosystems) : on ne garde que les bases appelées (PBAS)
function parseAbif(bytes,fname){
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),td=new TextDecoder(),n=dv.getInt32(18),off=dv.getInt32(26);
  let pbas={},smpl='',qual=null,tr={},idx=null,len=0;
  const ints=(data,bpe)=>{const v=new DataView(data.buffer,data.byteOffset,data.byteLength),out=[];for(let q=0;q+bpe<=data.length;q+=bpe)out.push(bpe===2?v.getInt16(q):v.getInt32(q));return out};
  for(let k=0;k<n;k++){
    const e=off+k*28;if(e+28>bytes.length)break;
    const tag=String.fromCharCode(...bytes.subarray(e,e+4)),num=dv.getInt32(e+4),size=dv.getInt32(e+16),doff=size<=4?e+20:dv.getInt32(e+20),data=bytes.subarray(doff,doff+size);
    if(tag==='PBAS')pbas[num]=td.decode(data);
    else if(tag==='SMPL'&&num===1&&data.length)smpl=td.decode(data.subarray(1,1+data[0]));
    else if(tag==='PCON')qual=Array.from(data);
    else if(tag==='FWO_'&&num===1)idx=ints(data,4);
    else if(/^DATA(9|10|11|12)$/.test(tag)){const c='ACGT'[+tag.slice(4)-9];if(!tr[c]){tr[c]=ints(data,2);len=Math.max(len,tr[c].length)}}
  }
  const seq=(pbas[2]||pbas[1]||'').toUpperCase().replace(/[^A-Z]/g,'');
  if(!seq)throw new Error('pas de bases appelées dans ce chromatogramme');
  const chrom=tr.A&&tr.C&&tr.G&&tr.T&&len?{tr,qual:qual&&qual.length>=seq.length?qual.slice(0,seq.length):null,idx:idx&&idx.length>=seq.length?idx.slice(0,seq.length):null,len}:null;
  return{name:smpl||fname.replace(/\.[^.]+$/,''),seq,circular:false,features:[],primers:[],read:true,chrom};
}
// Format Xdna (Serial Cloner) : en-tete de 112 octets — type en 1, topologie en 2, longueur de la
// sequence en 28 et longueur du commentaire en 96, toutes deux en gros-boutiste — puis la sequence,
// le commentaire, et les elements. Ceux-ci sont des suites de chaines precedees de leur longueur sur
// un octet : nom, description, type, debut, fin, quatre drapeaux dont le premier donne le brin, et la
// couleur ecrite « r,g,b, ». Serial Cloner ecrit parfois la position dans la description et laisse les
// deux champs vides : l'element est alors passe. Un fichier dont la suite se desynchronise garde au
// moins sa sequence, qui est l'essentiel — mieux vaut une carte nue qu'un fichier refuse.
function parseXdna(bytes,fname,fromFile){
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),td=new TextDecoder('latin1');
  const L=dv.getUint32(28),C=dv.getUint32(96);
  if(!L||112+L+C>bytes.length)throw new Error('fichier Xdna tronqué');
  const seq=td.decode(bytes.subarray(112,112+L)).toUpperCase().replace(/[^A-Z]/g,'');
  if(!seq||/[^ACGTURYSWKMBDHVN]/.test(seq))throw new Error('aucune séquence d’ADN reconnue');
  const features=[];let i=112+L+C;
  const pstr=()=>{const n=bytes[i],s=td.decode(bytes.subarray(i+1,i+1+n));i+=1+n;return s};
  try{
    i++;pstr();pstr();
    const n=bytes[i++];
    for(let k=0;k<n;k++){
      const nom=pstr(),desc=pstr(),type=pstr(),d=pstr(),f=pstr(),brin=bytes[i];i+=4;const coul=pstr();
      if(i>bytes.length)throw new Error('déborde');
      if(!/^\d+$/.test(d)||!/^\d+$/.test(f))continue;
      const a=Math.min(+d,+f),z=Math.max(+d,+f),rgb=coul.split(',').slice(0,3).map(Number);
      const col=rgb.length===3&&rgb.every(x=>Number.isInteger(x)&&x>=0&&x<=255)?'#'+rgb.map(x=>x.toString(16).padStart(2,'0')).join(''):'';
      const nm=(nom||desc||type).trim()||type;
      features.push(mkFeature(nm.length>60?nm.slice(0,59)+'…':nm,type,a-1,z,L,brin?(DIRECTIONAL.has(type)?1:0):-1,col));
    }
  }catch{}
  const fn=fname.replace(/\.[^.]+$/,'');
  return{name:fn||'Plasmide',label:'',seq:seq.replace(/U/g,'T'),circular:bytes[2]===1,features,primers:[]};
}
function parseGenBank(txt,fname,fromFile){
  const fn=fname.replace(/\.[^.]+$/,'');let label='',name=fn,circular=false,seq='',inF=false,inO=false,cur=null;const raw=[];
  for(const ln of txt.split(/\r?\n/)){
    if(ln.startsWith('LOCUS')){label=ln.split(/\s+/)[1]||'';if(!fromFile||!fn)name=label||name;circular=/\bcircular\b/i.test(ln);continue}
    if(ln.startsWith('FEATURES')){inF=true;continue}
    if(ln.startsWith('ORIGIN')){inF=false;inO=true;continue}
    if(ln.startsWith('//')){if(seq)break;inO=false;continue}
    if(inO){seq+=ln.replace(/[^A-Za-z]/g,'');continue}
    if(!inF)continue;
    if(/^ {5}\S/.test(ln)){cur={key:ln.slice(5,21).trim(),loc:ln.slice(21).trim(),q:{},last:null};raw.push(cur)}
    else if(cur&&/^ {21}/.test(ln)){
      const t=ln.trim(),m=t.match(/^\/(\w+)(?:=(.*))?$/);
      if(m){cur.last=m[1];cur.q[m[1]]=m[2]||''}else if(cur.last)cur.q[cur.last]+=' '+t;else cur.loc+=t;
    }
  }
  seq=seq.toUpperCase().replace(/U/g,'T');
  if(!seq)throw new Error('pas de séquence (section ORIGIN vide)');
  const L=seq.length,un=s=>s.replace(/^"|"$/g,'').replace(/""/g,'"').trim(),features=[],primers=[];
  for(const f of raw){
    if(f.key==='source')continue;
    let ps=[...f.loc.matchAll(/(\d+)(?:\.\.>?(\d+))?/g)].map(m=>[+m[1],+(m[2]||m[1])]);
    if(!ps.length)continue;
    if(/(join|order)\(\s*complement/.test(f.loc))ps.sort((a,b)=>a[0]-b[0]);
    const desc=ps.filter((p,i)=>i&&p[0]<ps[i-1][0]).length;
    const[s0,e0]=desc===1&&circular?[ps[0][0]-1,ps[ps.length-1][1]]:[Math.min(...ps.map(p=>p[0]))-1,Math.max(...ps.map(p=>p[1]))];
    const q=f.q,color=(q.ApEinfo_fwdcolor&&un(q.ApEinfo_fwdcolor))||((q.note||'').match(/color:\s*(#[0-9a-f]{6})/i)||[])[1];
    const nm=un(q.label||q.gene||q.product||q.locus_tag||q.note||f.key);
    features.push(mkFeature(nm.length>60?nm.slice(0,59)+'…':nm,f.key,s0,e0,L,/complement\(/.test(f.loc)?-1:DIRECTIONAL.has(f.key)?1:0,color));
  }
  return{name,label:label&&label!==name?label:'',seq,circular,features,primers};
}
function parseText(txt,fname,fromFile){
  if(/^LOCUS\b/m.test(txt))return parseGenBank(txt,fname,fromFile);
  const fn=fname.replace(/\.[^.]+$/,'');let name=fn,label='',body=txt.trimStart();
  if(body.startsWith('>')){const nl=body.indexOf('\n');label=body.slice(1,nl<0?undefined:nl).trim().split(/\s+/)[0]||'';
    if(!fromFile||!fn)name=label||name;body=nl<0?'':body.slice(nl+1).split(/\n>/)[0]}
  const seq=body.toUpperCase().replace(/[^A-Z]/g,'');
  if(!seq||/[^ACGTURYSWKMBDHVN]/.test(seq))throw new Error('aucune séquence d’ADN reconnue');
  return{name,label:label&&label!==name?label:'',seq:seq.replace(/U/g,'T'),circular:false,features:[],primers:[]};
}
function parseAny(bytes,fname,fromFile){
  const td=new TextDecoder();
  if(bytes[0]===9&&td.decode(bytes.subarray(5,13))==='SnapGene')return parseDna(bytes,fname,fromFile);
  if(td.decode(bytes.subarray(0,4))==='ABIF')return parseAbif(bytes,fname);
  if(bytes[0]===0&&bytes[1]>0&&bytes[1]<5&&bytes[2]<2&&bytes[111]===255&&bytes.length>112)return parseXdna(bytes,fname,fromFile);
  return parseText(td.decode(bytes),fname,fromFile);
}
// Pistes : grands éléments au plus près du squelette, pas de chevauchement sur une même piste
function assignTracks(items,L){
  const tr=[],ov=(a,b)=>{const ae=a.start+a.len,be=b.start+b.len;return(a.start<be&&b.start<ae)||(a.start+L<be&&b.start<ae+L)||(a.start<be+L&&b.start+L<ae)};
  [...items].sort((a,b)=>b.len-a.len).forEach(it=>{let t=0;while(tr[t]&&tr[t].some(o=>ov(o,it)))t++;(tr[t]??=[]).push(it);it.track=t});
  return tr.length;
}

