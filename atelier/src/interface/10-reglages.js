
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Math.round(n).toLocaleString('fr-FR');
const pct=x=>(x*100).toLocaleString('fr-FR',{maximumFractionDigits:1})+' %';
// identité d'alignement : jamais arrondie à 100 % tant qu'il reste une différence
const alPct=v=>v===1?'100 %':(v*100).toLocaleString('fr-FR',{maximumFractionDigits:v>.999?3:1})+' %';
const n2=v=>v==null||!isFinite(v)?'–':v.toLocaleString('fr-FR',{maximumFractionDigits:2});
const n1=v=>v==null||!isFinite(v)?'–':v.toLocaleString('fr-FR',{maximumFractionDigits:1});
const col=c=>/^#[0-9a-f]{3,8}$/i.test(c||'')?c:'#a9b4bf'; // couleurs venues du fichier : jamais injectées telles quelles
const hex6=c=>{c=col(c);return c.length===4?'#'+[...c.slice(1)].map(x=>x+x).join(''):c.slice(0,7)};
// luminance relative (WCAG) d'une couleur #rrggbb
const lumOf=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(u=>u<=.03928?u/12.92:((u+.055)/1.055)**2.4)
  .reduce((s,v,i)=>s+[.2126,.7152,.0722][i]*v,0);
// Encre posée sur la couleur d'un élément : celle des deux qui contraste le mieux.
// Le seuil de luminosité YIQ utilisé avant se trompait sur 22 % des couleurs ; un vert vif
// (#00ff00, couleur habituelle de la GFP) recevait du blanc, soit 1,4:1 — illisible.
const INK_D='#1b2329',INK_L='#ffffff',LUM_D=lumOf('#1b2329');
const ink=c=>{const L=lumOf(hex6(c));return (L+.05)/(LUM_D+.05)>1.05/(L+.05)?INK_D:INK_L};
const trunc=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s;
// Largeur réelle d'un texte, mesurée dans la police de l'interface et mise en cache : les
// étiquettes de la carte s'empilent d'après cette largeur, une estimation les ferait se chevaucher.
let _mctx,_mcache=new Map();
function textW(s,px,italic,weight){
  const k=px+'|'+(italic?'i':'')+(weight||600)+'|'+s,v=_mcache.get(k);if(v!=null)return v;
  if(_mctx===undefined){try{_mctx=document.createElement('canvas').getContext('2d')||null}catch{_mctx=null}}
  let w;
  if(_mctx){_mctx.font=`${italic?'italic ':''}${weight||600} ${px}px ${getComputedStyle(document.body).fontFamily||'sans-serif'}`;w=_mctx.measureText(s).width}
  else w=s.length*px*.56;                       // repli : estimation, utilisée hors navigateur
  if(_mcache.size>4000)_mcache.clear();
  _mcache.set(k,w);return w;
}
const gc=str=>{let n=0;for(const c of str)if(c==='G'||c==='C'||c==='S')n++;return str.length?n/str.length:0};
const range1=(s,len,L=S.seq.length)=>`${fmt(s+1)}–${fmt((s+len-1)%L+1)}`;
/* La phrase qui accompagne chaque Tm. Elle est construite à partir des conditions réelles :
   si l'utilisateur change le magnésium, la phrase change avec le calcul. */
function tmCondTxt(){
  const c=TM_COND,n1=x=>String(x).replace('.',','),en=PREF.lang==='en';
  const sel=[`${n1(c.mono)} mM ${en?'monovalent (Na⁺/K⁺)':'de sel monovalent (Na⁺/K⁺)'}`];
  if(c.mg>0)sel.push(`${n1(c.mg)} mM Mg²⁺`);
  if(c.dntp>0)sel.push(`${n1(c.dntp)} mM ${en?'dNTP':'de dNTP'}`);
  sel.push(`${n1(c.oligo)} nM ${en?'primer':'d’amorce'}`);
  const mod=c.mg>0?(en?'Owczarzy 2008 for the magnesium':'Owczarzy 2008 pour le magnésium')
                  :(en?'Owczarzy 2004 for the salt':'Owczarzy 2004 pour le sel');
  return en?`nearest neighbours (Allawi & SantaLucia 1997), ${mod} · ${sel.join(', ')}`
           :`plus proches voisins (Allawi et SantaLucia 1997), ${mod} · ${sel.join(', ')}`;
}
const tmTxt=s=>{const v=tm(s);return v==null?'–':Math.round(v)+' °C'};
const arrow=d=>d>0?'→':d<0?'←':'–';
const FTYPES=['CDS','guide_RNA','probe','gene','promoter','terminator','rep_origin','enhancer','polyA_signal','primer_bind','protein_bind','misc_feature','LTR','sig_peptide','RBS','intron','mobile_element'];
const ICON={open:'M3 7h6l2 2h10v10H3z',save:'M5 3h11l3 3v15H5zM8 3v5h8V3M8 21v-7h8v7',undo:'M9 8H4V3M4 8a9 9 0 1 1 2 9',redo:'M15 8h5V3M20 8a9 9 0 1 0-2 9',
  cut:'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.5 7.5L20 19M8.5 16.5L20 5',copy:'M8 8h12v12H8zM4 16V4h12',insert:'M12 5v14M5 12h14',
  flip:'M4 8h14l-4-4M20 16H6l4 4',origin:'M12 3a9 9 0 1 0 .01 0M12 3v6',gel:'M4 3h16v18H4zM7 7h4M13 7h4M7 11h4M13 13h4M7 16h4M13 17h4',aa:'M3 18v-6a3 3 0 0 1 6 0v6M3 15h6M13 7h8M13 12h8M13 17h8',bank:'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',pcr:'M3 8h9l-3-3M21 16h-9l3 3M14 8h7M3 16h7',
  clone:'M4 12h5l2-3 2 6 2-3h5M4 6h16M4 18h16',crispr:'M6 3v6a6 6 0 0 0 12 0V3M6 21v-6a6 6 0 0 1 12 0v6M8 12h8',gibson:'M3 9h12M9 15h12M9 9v6M15 9v6',gg:'M3 9h5v6H3zM10 9h4v6h-4zM16 9h5v6h-5z',mut:'M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3',
  mix:'M4 9h16M4 15h16M8 6v12M16 6v12',align:'M4 7h16M4 12h11M4 17h14',export:'M12 3v12M7 8l5-5 5 5M5 15v6h14v-6',gear:'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z',enz:'M12 3v18M6 7h12M8 21h8',feat:'M3 9h13l4 3-4 3H3z',primers:'M3 13h14M13 9l4 4',
  orf:'M3 12h18M17 8l4 4-4 4M7 9v6',marks:'M4 20c3 0 4-2 4-4l9-11 3 3-11 9c0 3-2 3-5 3z',ruler:'M3 14h18M5 14v-3M9 14v-5M13 14v-3M17 14v-5',comp:'M3 9h18M3 15h18M7 9v6M12 9v6M17 9v6'};
const ico=n=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;
let LASTCLICK={k:'',t:0},DOCS=[],S=null,WORK=[],FRONT=null,raf=0,drag=null,nextId=1,TOOL=null,DL=null,LAST={},TAB='map',panned=false,pan=null,toolInvoker=null,lastTool=null;
const TS={gel_agar:'1',gel_buf:'tae',gel_run:'70',gel_ladder:'1kb',gel_lanes:null,gb_ov:'20',gb_tm:'60',gb_flip:'0',gb_ir:'all',gb_meth:'hifi',rc_parts:null,gb_open:'enz',gb_mode:'keep',gb_src:'',gb_z1:'',gb_z2:'',gb_zdoc:0,gb_parts:null,cl_tab:'mont',mt_tab:'v',zz:{},dw:0,gb_ovmin:'20',gb_ovmax:'30',gb_tmov:'48',gb_maxlen:'60',cl_m:'rc',gn_m:'code',gn_src:'none',gn_code:'1',gn_fmt:'rna',gn_show:'both',gn_sp:'83333',gn_tab:'',gn_name:'',gn_txt:'',al_mode:'ref',al_diff:0,fd_src:'paste',fd_k:'11',fd_min:'24',fd_pick:0,fd_scan:null,bk_src:'ncbi',bk_id:'',bk_q:'',bk_sp:'homo_sapiens',bk_txt:'',imp_tab:'',nw_type:'dna',nw_name:'',nw_seq:'',nw_circ:false,nw_annot:true,nw_tab:'',pc_mode:'sim',pd_app:'qpcr',pd_reg:'all',pd_pick:0,pd_scan:null,cr_nuc:'spcas9',cr_reg:'all',cr_gc:'30-80',cr_mm:'3',cr_clone:'px330',cr_gen:'0',cr_win:'30',hd_on:false,hd_type:'sub',hd_x:'',hd_arm:'40',hd_strand:'auto',hd_block:true,cr_tttt:true,cr_scan:null,cr_pick:0,gw_rx:'LR',ta_ir:'all',ta_flip:'0',ta_dir:false,gg_mode:'design',gg_e:'BsaI',gg_pad:'CGTAGT',gg_tm:'60',gg_parts:null,gg_oh:[],gg_sim:[],mix_kind:'pcr',mix_id:'q5',mix_n:'8',mix_ex:'10',mix_vol:'',mix_vol_key:''};
try{window.claude?.use?.('downloads')?.then(x=>DL=x,()=>{})}catch{}
/* ---------- Réglages : langue, apparence, démarrage, données partagées ---------- */
const PREFKEY='atelier-plasmide.reglages',SESSIONKEY='atelier-plasmide.session',PACKFMT='atelier-plasmide.pack';
const PREFD={lang:'en',theme:'system',accent:'',reopen:true,autodetect:true,libUrl:'',libAuto:false,packUrl:'',packAuto:false,codonTable:'Homo sapiens',
  tmMono:50,tmMg:0,tmDntp:0,tmOligo:250};
/* Trois jeux de conditions courants. « Hybridation » est l'usage historique du logiciel et celui
   des calculateurs en ligne par défaut ; les deux autres décrivent un vrai tube de PCR, où le
   magnésium remonte la Tm de plusieurs degrés. */
const TM_PRESETS={
  hyb:[['Hybridation simple (50 mM Na⁺, sans Mg²⁺)','Plain hybridisation (50 mM Na⁺, no Mg²⁺)'],{mono:50,mg:0,dntp:0,oligo:250}],
  pcr:[['PCR classique (50 mM K⁺, 1,5 mM Mg²⁺, 0,8 mM dNTP)','Standard PCR (50 mM K⁺, 1.5 mM Mg²⁺, 0.8 mM dNTP)'],{mono:50,mg:1.5,dntp:0.8,oligo:250}],
  qpcr:[['qPCR (50 mM K⁺, 3 mM Mg²⁺, 0,8 mM dNTP)','qPCR (50 mM K⁺, 3 mM Mg²⁺, 0.8 mM dNTP)'],{mono:50,mg:3,dntp:0.8,oligo:250}]};
const tmPresetNom=k=>TM_PRESETS[k][0][PREF.lang==='en'?1:0];
let PREF={...PREFD},PKSTATE=null;
function prefLoad(){try{const v=JSON.parse(localStorage.getItem(PREFKEY)||'{}');if(v&&typeof v==='object')Object.assign(PREF,PREFD,v)}catch{}}
function prefSave(){try{localStorage.setItem(PREFKEY,JSON.stringify(PREF))}catch{}}
const ACCENTS=[['','Défaut'],['#4f46e5','Indigo'],['#7c3aed','Violet'],['#0f766e','Émeraude'],['#b45309','Ambre'],['#be123c','Rose'],['#334155','Ardoise']];
const relLum=hex=>{const h=String(hex).replace('#',''),n=parseInt(h.length===3?h.split('').map(c=>c+c).join(''):h,16);if(!isFinite(n))return 0;
  const f=v=>(v/=255)<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);return .2126*f(n>>16&255)+.7152*f(n>>8&255)+.0722*f(n&255)};
function applyAppearance(){const r=document.documentElement;
  if(PREF.theme==='light'||PREF.theme==='dark')r.setAttribute('data-theme',PREF.theme);else r.removeAttribute('data-theme');
  if(PREF.accent){r.style.setProperty('--accent',PREF.accent);r.style.setProperty('--accent-soft',`color-mix(in srgb, ${PREF.accent} 16%, transparent)`);r.style.setProperty('--accent-ink',relLum(PREF.accent)>.55?'#06131a':'#ffffff')}
  else for(const k of['--accent','--accent-soft','--accent-ink'])r.style.removeProperty(k)}

