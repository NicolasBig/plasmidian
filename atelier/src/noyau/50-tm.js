/* --- Tm : plus proches voisins et correction de sel, conditions réglables --- */
const NN={AA:[-7.9,-22.2],TT:[-7.9,-22.2],AT:[-7.2,-20.4],TA:[-7.2,-21.3],CA:[-8.5,-22.7],TG:[-8.5,-22.7],GT:[-8.4,-22.4],AC:[-8.4,-22.4],
  CT:[-7.8,-21.0],AG:[-7.8,-21.0],GA:[-8.2,-22.2],TC:[-8.2,-22.2],CG:[-10.6,-27.2],GC:[-9.8,-24.4],GG:[-8.0,-19.9],CC:[-8.0,-19.9]};
/* Conditions dans lesquelles la Tm est calculée. Une Tm sans ses conditions ne veut rien dire :
   l'application les affiche partout où elle en donne une, et elles se règlent dans les Réglages.
   mono : Na⁺ + K⁺ + Tris/2, en mM · mg : Mg²⁺ en mM · dntp : dNTP totaux en mM ·
   oligo : concentration de l'amorce en nM, supposée en excès sur la matrice, comme en PCR. */
const TM_DEF={mono:50,mg:0,dntp:0,oligo:250};
let TM_COND={...TM_DEF};
/* ΔH (kcal/mol) et ΔS (cal/mol·K) du duplex à 1 M Na⁺ : plus proches voisins d'Allawi et
   SantaLucia (1997), avec leurs termes d'initiation selon la base de chaque extrémité. */
function tmNN(s){
  let H=0,S=0;
  for(let i=0;i<s.length-1;i++){const v=NN[s.substr(i,2)];H+=v[0];S+=v[1]}
  for(const e of[s[0],s[s.length-1]]){if(e==='G'||e==='C'){H+=0.1;S-=2.8}else{H+=2.3;S+=4.1}}
  return[H,S];
}
/* Correction de sel d'Owczarzy : monovalent seul (2004), ou avec le magnésium (2008) selon le
   rapport R = √[Mg²⁺]/[Na⁺], qui dit laquelle des deux espèces domine. Le Mg²⁺ libre tient compte
   des dNTP qui le chélatent (Ka = 3·10⁴ M⁻¹) : à dNTP égal au Mg²⁺, il n'en reste presque rien.
   La correction s'applique à 1/Tm, en kelvins. */
function tmSel(t1,fgc,n,c){
  const mon=(c.mono||0)/1000;let mg=(c.mg||0)/1000;
  if(c.dntp>0&&mg>0){const ka=3e4,dn=c.dntp/1000,u=ka*dn-ka*mg+1;mg=(-u+Math.sqrt(u*u+4*ka*mg))/(2*ka)}
  const lmon=Math.log(mon),lmg=Math.log(mg);
  const mono=()=>(4.29*fgc-3.95)*1e-5*lmon+9.4e-6*lmon*lmon;
  if(mg<=0)return mon<=0?t1:1/(1/t1+mono());
  let a=3.92,d=1.42,g=8.31;const b=-0.911,cc=6.26,e=-48.2,f=52.5;
  if(mon>0){const R=Math.sqrt(mg)/mon;
    if(R<0.22)return 1/(1/t1+mono());
    if(R<6){a=3.92*(0.843-0.352*Math.sqrt(mon)*lmon);
      d=1.42*(1.279-4.03e-3*lmon-8.03e-3*lmon*lmon);
      g=8.31*(0.486-0.258*lmon+5.25e-3*lmon*lmon*lmon)}}
  const corr=(a+b*lmg+fgc*(cc+d*lmg)+(1/(2*(n-1)))*(e+f*lmg+g*lmg*lmg))*1e-5;
  return 1/(1/t1+corr);
}
function tm(s,c){
  c=c||TM_COND;
  s=(s||'').toUpperCase().replace(/[^ACGT]/g,'');if(s.length<6)return null;
  const[H,S]=tmNN(s),k=Math.max(1e-12,(c.oligo==null?250:c.oligo)*1e-9);
  const t1=H*1000/(S+1.987*Math.log(k)),fgc=[...s].filter(x=>x==='G'||x==='C').length/s.length;
  return tmSel(t1,fgc,s.length,c)-273.15;
}

