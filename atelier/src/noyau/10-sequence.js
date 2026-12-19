
// Logique pure (testable hors navigateur) : formats, enzymes, digestion, ORF, PCR, clonage, alignement.
const COMP={A:'T',C:'G',G:'C',T:'A',U:'A',R:'Y',Y:'R',S:'S',W:'W',K:'M',M:'K',B:'V',V:'B',D:'H',H:'D',N:'N'};
const IUPAC={A:'A',C:'C',G:'G',T:'T',U:'T',R:'[AG]',Y:'[CT]',S:'[CG]',W:'[AT]',K:'[GT]',M:'[AC]',B:'[CGT]',D:'[AGT]',H:'[ACT]',V:'[ACG]',N:'[ACGT]'};
function complement(s){let o='';for(const c of s)o+=COMP[c]||'N';return o}
function revcomp(s){return complement(s).split('').reverse().join('')}
/* Une position sur un plasmide n'est pas un entier : c'est un point d'un cercle. L'arithmétique
   qui va avec était écrite à la main partout, sous la forme cpos(x,L), une soixantaine de fois.
   Trois fonctions la nomment une fois pour toutes. Elles valent aussi pour une séquence
   linéaire : l'appelant ne leur donne alors que des positions déjà dans les bornes.
     cpos  : ramène une position sur le cercle, même négative ou au-delà d'un tour
     clen  : longueur de a à b en avançant 5′→3′ ; 0 quand a et b sont au même point, et c'est
             à l'appelant de dire si cela veut dire « rien » ou « le tour entier » (|| L)
     cdans : la position t tombe-t-elle dans la région qui part de start sur len bases */
const cpos=(x,L)=>((x%L)+L)%L;
const clen=(a,b,L)=>((b-a)%L+L)%L;
const cdans=(t,start,len,L)=>clen(start,t,L)<len;
function region(seq,start,len){const L=seq.length;start=cpos(start,L);return start+len<=L?seq.slice(start,start+len):seq.slice(start)+seq.slice(0,start+len-L)}
/* Nombre de copies d'un ADN double brin dans un nanogramme : 617,96 g/mol par paire de bases
   plus 36,04 pour les extrémités, la formule des calculateurs de Thermo Fisher. Le résultat
   est proportionnel à la masse : 10 ng, c'est dix fois plus. */
const copiesParNg=L=>6.02214076e14/(L*617.96+36.04);
function segs(start,len,L){return start+len<=L?[[start,start+len]]:[[0,start+len-L],[start,L]]}

// [nom, site, coupure brin + depuis le début du site, coupure brin − (défaut : palindrome)]
const ENZYMES=[['AatII','GACGTC',5],['AflII','CTTAAG',1],['AgeI','ACCGGT',1],['ApaI','GGGCCC',5],['ApaLI','GTGCAC',1],
 ['AscI','GGCGCGCC',2],['AvrII','CCTAGG',1],['BamHI','GGATCC',1],['BglII','AGATCT',1],['BsrGI','TGTACA',1],['BstBI','TTCGAA',2],
 ['ClaI','ATCGAT',2],['DraI','TTTAAA',3],['EcoRI','GAATTC',1],['EcoRV','GATATC',3],['FseI','GGCCGGCC',6],['HindIII','AAGCTT',1],
 ['HpaI','GTTAAC',3],['KpnI','GGTACC',5],['MfeI','CAATTG',1],['MluI','ACGCGT',1],['NcoI','CCATGG',1],['NdeI','CATATG',2],
 ['NheI','GCTAGC',1],['NotI','GCGGCCGC',2],['NruI','TCGCGA',3],['NsiI','ATGCAT',5],['PacI','TTAATTAA',5],['PmeI','GTTTAAAC',4],
 ['PstI','CTGCAG',5],['PvuI','CGATCG',4],['PvuII','CAGCTG',3],['SacI','GAGCTC',5],['SacII','CCGCGG',4],['SalI','GTCGAC',1],
 ['SbfI','CCTGCAGG',6],['ScaI','AGTACT',3],['SmaI','CCCGGG',3],['SpeI','ACTAGT',1],['SphI','GCATGC',5],['StuI','AGGCCT',3],
 ['SwaI','ATTTAAAT',4],['XbaI','TCTAGA',1],['XhoI','CTCGAG',1],['XmaI','CCCGGG',1],['BglI','GCCNNNNNGGC',7],['SfiI','GGCCNNNNNGGCC',8],
 ['BsaI','GGTCTC',7,11],['BsmBI','CGTCTC',7,11],['BbsI','GAAGAC',8,12],['SapI','GCTCTTC',8,11],
 ['Acc65I','GGTACC',1],['AclI','AACGTT',2],['AfeI','AGCGCT',3],['AhdI','GACNNNNNGTC',6],['AluI','AGCT',2],['AlwNI','CAGNNNCTG',6],['ApoI','RAATTY',1],
 ['AseI','ATTAAT',2],['AsiSI','GCGATCGC',5],['AvaI','CYCGRG',1],['BanII','GRGCYC',5],['BclI','TGATCA',1],['BfaI','CTAG',1],['BlpI','GCTNAGC',2],
 ['BmtI','GCTAGC',5],['BsaBI','GATNNNNATC',5],['BsiWI','CGTACG',1],['BspEI','TCCGGA',1],['BspHI','TCATGA',1],['BssHII','GCGCGC',1],['BstAPI','GCANNNNNTGC',7],
 ['BstEII','GGTNACC',1],['BstZ17I','GTATAC',3],['Bsu36I','CCTNAGG',2],['CviQI','GTAC',1],['DpnII','GATC',0],['DraIII','CACNNNGTG',6],['DrdI','GACNNNNNNGTC',7],
 ['EagI','CGGCCG',1],['Eco53kI','GAGCTC',3],['EcoNI','CCTNNNNNAGG',5],['FatI','CATG',0],['FspI','TGCGCA',3],['HaeIII','GGCC',2],['HhaI','GCGC',3],
 ['HinP1I','GCGC',1],['HincII','GTYRAC',3],['HpaII','CCGG',1],['KasI','GGCGCC',1],['MboI','GATC',0],['MscI','TGGCCA',3],['MseI','TTAA',1],['MspI','CCGG',1],
 ['MwoI','GCNNNNNNNGC',7],['NaeI','GCCGGC',3],['NarI','GGCGCC',2],['NgoMIV','GCCGGC',1],['NlaIII','CATG',4],['NspI','RCATGY',5],['PciI','ACATGT',1],
 ['PflMI','CCANNNNNTGG',7],['PshAI','GACNNNNGTC',5],['PsiI','TTATAA',3],['PspOMI','GGGCCC',1],['RsaI','GTAC',2],['RsrII','CGGWCCG',2],['Sau3AI','GATC',0],
 ['SgrAI','CRCCGGYG',2],['SnaBI','TACGTA',3],['SrfI','GCCCGGGC',4],['StyI','CCWWGG',1],['TaqI','TCGA',1],['XcmI','CCANNNNNNNNNTGG',8],['XmnI','GAANNNNTTC',5],
 ['ZraI','GACGTC',3],['Esp3I','CGTCTC',7,11],['BsmAI','GTCTC',6,10],['BspQI','GCTCTTC',8,11],['PaqCI','CACCTGC',11,15],['BfuAI','ACCTGC',10,14],
 ['BtgZI','GCGATG',16,20],['FokI','GGATG',14,18],['BsmFI','GGGAC',15,19],['HgaI','GACGC',10,15],['SfaNI','GCATC',10,14],['PleI','GAGTC',9,10],['MlyI','GAGTC',10,10]]
 .map(([name,site,c,c2])=>({name,site,c,c2:c2??site.length-c,pal:site===revcomp(site)}));

function findAll(seq,pat,circular){
  const re=new RegExp(pat.split('').map(c=>IUPAC[c]||c).join(''),'g'),L=seq.length,out=[];
  const hay=circular?seq+seq.slice(0,Math.min(L,pat.length-1)):seq;
  let m;while((m=re.exec(hay))){if(m.index<L)out.push(m.index);re.lastIndex=m.index+1}
  return out;
}
// cut = index (0-based) de la coupure sur le brin + (null si hors séquence linéaire) ; d = coupure brin − moins brin + (>0 : 5′ sortant, <0 : 3′)
function findSites(seq,circular,e){
  const L=seq.length,n=e.site.length,out=[],d=e.c2-e.c;
  const add=(start,strand,cut)=>{if(circular)cut=cpos(cut,L);else if(cut<=0||cut>=L||cut+d<0||cut+d>L)cut=null;out.push({start,strand,cut,d})};
  for(const s of findAll(seq,e.site,circular))add(s,1,s+e.c);
  if(!e.pal)for(const s of findAll(seq,revcomp(e.site),circular))add(s,-1,s+n-e.c2);
  return out.sort((a,b)=>a.start-b.start);
}
