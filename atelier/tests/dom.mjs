// Fait tourner l'interface dans jsdom et clique partout : aucune erreur JS ne doit sortir.
import fs from 'node:fs'; import assert from 'node:assert/strict'; import { JSDOM, VirtualConsole } from 'jsdom';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const errors = [], vc = new VirtualConsole();
// jsdom n'implémente pas canvas : l'application mesure alors ses étiquettes par estimation,
// ce qui est son repli prévu. Ce signalement n'est pas une erreur de l'application.
vc.on('jsdomError', e => { if (/Not implemented: HTMLCanvasElement/.test(e.message)) return;
  errors.push(e.message + '\n' + (e.detail?.stack || e.stack || '')) });
const dom = new JSDOM(html, { // le fichier est un document complet (doctype et charset compris)
  // Une vraie origine : sans elle jsdom refuse localStorage, et le réglage de langue
  // posé plus bas serait perdu.
  url: 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(w) { // absents de jsdom, présents dans les navigateurs
    w.TextDecoder = TextDecoder; w.Element.prototype.scrollIntoView = () => {}; w.ResizeObserver = class { observe() {} };
    Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: async t => { w.__clip = t } } }); w.document.elementFromPoint = () => null;
    // L'application démarre en anglais (PREFD) ; ce test lit des étiquettes françaises et
    // finit par vérifier la bascule de langue. Il choisit donc le français, comme un
    // utilisateur, avant que l'application lise ses réglages.
    try { w.localStorage.setItem('atelier-plasmide.reglages', JSON.stringify({ lang: 'fr' })) } catch {} }
});
const w = dom.window, $ = s => w.document.querySelector(s), $$ = s => [...w.document.querySelectorAll(s)], ev = x => w.eval(x);
const tick = (ms = 40) => new Promise(r => setTimeout(r, ms));
const click = async (el, what = 'élément') => { assert.ok(el, what + ' manquant'); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await tick(); };
const setv = async (el, v, kind = 'input') => { assert.ok(el, 'champ manquant'); el.value = v; el.dispatchEvent(new w.Event(kind, { bubbles: true })); if (kind === 'input') el.dispatchEvent(new w.Event('change', { bubbles: true })); await tick(); };
// Les trois zones de l'outil de clonage : les tableaux sont dans « Amorces », le bouton de
// création dans « Produit ». Les tests s'y placent explicitement.
// Un outil vit dans son onglet de travail (#v-tool) ou dans un tiroir (#tool) selon sa famille :
// ateliers d'un cote, dialogues de l'autre. Le test interroge le panneau ouvert, quel qu'il soit.
const P = () => (ev('TAB') === 'tool' && ev('FRONT')) ? '#v-tool' : '#tool';
const TQ = sel => $(`${P()} ${sel}`);
const TQA = sel => $$(`${P()} ${sel}`);
const estLarge = () => P() === '#v-tool' ? !!$('#v-tool .dbody.wide') : $('#tool').classList.contains('wide');
const toolOuvert = () => P() === '#v-tool' ? !!$('#v-tool .dbody') : !$('#tool').hidden;
const clTab = async k => { ev('TS').cl_tab = k; ev('renderTool')(); await tick(); };
// le clonage n'est plus un tiroir : on le quitte en changeant d'onglet
const closeTool = async () => { const x = ev('FRONT') && $(`[data-act="tool-close"][data-k="${ev('FRONT')}"]`);
  await click(x || $('[data-act="closetool"]')); };
// le clonage a son propre onglet : on l'ouvre comme une vue, pas comme un tiroir
const cloneTool = async m => { if (ev('TAB') !== 'tool' || ev('FRONT') !== 'clone') await click($('.toolbar [data-tool="clone"]'), 'bouton Clonage'); if (ev('TS').cl_m !== m) await check($(`input[name="cl_m"][value="${m}"]`), true); await clTab('amor'); };
// L'outil Importer et son onglet : séquences, enzymes et marqueurs, amorces.
const impTool = async t => { if (ev('TAB') !== 'tool' || ev('FRONT') !== 'bank') await click($('[data-tool="bank"]'), 'bouton Importer');
  if (ev('TS').imp_tab !== t) await click($(`[data-act="imptab"][data-imptab="${t}"]`), 'onglet ' + t); };
const check = async (el, on) => { assert.ok(el, 'case manquante'); if (el.type === 'checkbox' || el.type === 'radio') el.checked = on; else if (el.value != null) el.value = on ? '1' : '0'; el.dispatchEvent(new w.Event('change', { bubbles: true })); await tick(); };
await tick();
// Démarrage réellement vide : aucun plasmide de démonstration injecté
assert.equal(ev('DOCS').length, 0, 'démarrage sans document');
assert.ok($('#empty') && !$('#empty').hidden, 'écran d’accueil visible');
assert.ok($('#empty [data-act="open-file"]') && $('#empty [data-act="write-seq"]'), 'actions d’ouverture disponibles');
await click($('#empty [data-act="write-seq"]')); assert.ok($('#nw-seq'), 'écriture possible depuis l’accueil'); await closeTool();
assert.ok(!toolOuvert(), 'atelier refermé depuis l’accueil');
assert.ok(!$('#empty').hidden, 'accueil toujours visible après fermeture de l’atelier');
const prefsBtn = $('#quicktools [data-tool="prefs"]'); prefsBtn.focus(); await click(prefsBtn); assert.ok(toolOuvert() && TQ('[data-pref]'), 'réglages accessibles depuis l’accueil vide'); await closeTool();
assert.ok(!toolOuvert(), 'réglages refermés'); assert.equal(w.document.activeElement, prefsBtn, 'focus rendu au bouton Réglages'); assert.ok(prefsBtn.querySelector('svg path').getAttribute('d').includes('M19.4 15a1.65'), 'icône engrenage des Réglages');
// Ouvrir un fichier depuis l'accueil vide doit fonctionner (le champ fichier ne dépend pas de S)
const fi = $('#file'), fakeFile = { name: 'vide.fa', size: 24, arrayBuffer: async () => new TextEncoder().encode('>vide\nATGCGTACGT').buffer };
Object.defineProperty(fi, 'files', { value: [fakeFile], configurable: true });
fi.dispatchEvent(new w.Event('change', { bubbles: true })); await tick(120);
assert.equal(ev('DOCS').length, 1, 'fichier ouvert depuis l’accueil'); assert.ok($('#empty').hidden, 'accueil masqué après ouverture');
await click($('.dtab.on [data-close]')); await tick(); assert.ok(!$('#empty').hidden, 'accueil revenu après fermeture');
// Les tests ont besoin d’un document : on injecte explicitement leur fixture
ev('addDoc(demoPlasmid())'); await tick();
// Catalogues fournis : toujours présents, sans stockage local
const catalogues = ev('enzSets')().filter(s => s.builtin);
assert.equal(catalogues.length, 2, 'deux catalogues fournis');
for (const c of catalogues) { assert.ok(c.enzymes.length >= 50, c.name + ' : ' + c.enzymes.length); for (const n of c.enzymes) assert.ok(ev('ENZYMES').some(e => e.name === n), c.name + ' : enzyme inconnue ' + n); }
// Carte
assert.ok($$('#map path.feat').length >= 7, 'carte'); assert.equal($$('#doctabs .dtab:not(.work)').length, 1);
await click($('#map path.feat[data-f]')); assert.match($('#selinfo').textContent, /Sélection/);
await click($('[data-mapview="lin"]')); assert.ok($$('#map polygon.feat').length >= 7, 'carte linéaire'); await click($('[data-mapview="circ"]'));
// topologie : la bascule vit dans les options de la carte, et s’annule
const c0 = ev('S').circular;
await click($('[data-act="toggle-topo"]')); assert.equal(ev('S').circular, !c0, 'topologie inversée'); assert.ok($$('#map polygon.feat').length >= 7, 'carte linéaire après bascule');
await click($('[data-act="toggle-topo"]')); assert.equal(ev('S').circular, c0, 'topologie rétablie'); assert.ok($$('#map path.feat').length >= 7, 'carte circulaire rétablie');
const modKeyAttendu = ev('MODKEY'); assert.ok($('#undo').title.includes(modKeyAttendu), 'raccourci Annuler adapté à la plateforme'); assert.ok($('#zoomhint').textContent.includes(modKeyAttendu), 'aide zoom adaptée à la plateforme'); assert.ok($$('#viewtabs [data-view]').every(b => b.title.includes(modKeyAttendu)), 'raccourcis des vues adaptés à la plateforme'); if (!ev('IS_MAC')) assert.ok(![$('#undo').title, $('#zoomhint').textContent, ...$$('#viewtabs [data-view]').map(b => b.title)].join(' ').includes('⌘'), 'pas de symbole Mac hors macOS');
ev('S').hist.length = 0; // montage de test : ces deux bascules ne doivent pas décaler les annulations suivantes
await click($('[data-zoom="in"]')); assert.ok(+$('#map').getAttribute('viewBox').split(' ')[2] < ev('S').mapW, 'zoom'); await click($('[data-zoom="fit"]'));
// Séquence : bandes, enzymes et codons alignés sur la même grille
await click($('[data-view="seq"]')); assert.ok($$('#seq .srow').length > 10);
{ let fwd = 0, rev = 0;
  for (const el of $$('#seq .pq[data-p], #seq .pb[data-p], #seq .pnm[data-p], #seq .parw[data-p]')) {
    const p = ev('S').primers[+el.dataset.p], lane = el.closest('.pl'), st = el.closest('.st'), top = st.querySelector('.top'), bot = st.querySelector('.bot');
    if (p.dir > 0) { fwd++; assert.ok(lane && top && (lane.compareDocumentPosition(top) & 4), 'amorce F au-dessus de la séquence'); }
    else { rev++; assert.ok(lane && bot && (bot.compareDocumentPosition(lane) & 4), 'amorce R en dessous de la séquence'); }
  }
  assert.ok(fwd > 0 && rev > 0, 'amorces F et R affichées'); }
const S = ev('S'), per = S.per, cw = S.chPx, cds = S.features.find(f => f.name.startsWith('Gène'));
const cd = $(`#seq .cd[data-cp="${cds.start}"]`), fb = $$(`#seq .fb[data-f="${S.features.indexOf(cds)}"]`)[0];
const px = v => Math.round(parseFloat(v) * 10) / 10;
assert.equal(px(cd.style.left), px((cds.start % per) * cw), 'codon aligné'); assert.equal(px(fb.style.left), px(cd.style.left), 'élément et codon alignés');
const eco = S.sites.find(e => e.name === 'EcoRI').sites[0], ez = $$('#seq .ez').find(x => x.textContent === 'EcoRI');
assert.equal(px(ez.style.left), px((eco.cut % per) * cw), 'enzyme alignée');
await setv($('#vtrans'), 'f6', 'change'); assert.ok($$('#seq .cd').length > 3000, '6 cadres'); await click($('#seq .cd')); assert.match($('#selinfo').textContent, /codon 1/);
await setv($('#vtrans'), 'cds', 'change');
await click($('[data-rail="comp"]')); assert.ok(!$('#seq .bot'), 'brin masqué'); await click($('[data-rail="comp"]')); assert.ok($('#seq .bot'));
await click($('[data-rail="showFeat"]')); assert.ok(!$('#seq .fb')); await click($('[data-rail="showFeat"]'));
assert.ok(!$('#overview').hidden, 'vue d’ensemble');
// Enzymes
await click($('[data-view="enz"]')); const n1 = $$('#v-enz tbody tr').length; for (const k of ['2', '3', '4']) await check($('[data-ecnt="' + k + '"]'), true); assert.ok($$('#v-enz tbody tr').length > n1);
assert.ok($('#v-enz .cutmini'), 'avant / après coupure'); assert.ok($$('#v-enz .link.enz').some(b => /enz2/.test(b.getAttribute('style'))) && $$('#v-enz .link.enz').some(b => /enz3/.test(b.getAttribute('style'))), 'couleurs par nombre de sites'); assert.match($('#setinfo').textContent, /plus de 3/);
$('#setname').value = 'Test'; await click($('[data-act="setsave"]')); assert.equal($('#enzSrc').value, 'set:Test'); const setDel = $('[data-act="setdel"]'); await click(setDel); assert.equal($('#enzSrc').value, 'set:Test', 'pas de suppression au premier clic'); assert.ok(setDel.classList.contains('danger'), 'suppression armée'); await click(setDel); assert.equal($('#enzSrc').value, 'all');
assert.ok($$('#enzSrc option').some(o => o.value === 'set:NEB' && /fourni/.test(o.text)), 'catalogue NEB proposé');
assert.ok($$('#enzSrc option').some(o => o.value === 'set:Thermo Scientific' && /fourni/.test(o.text)), 'catalogue Thermo proposé');
await setv($('#enzSrc'), 'set:NEB', 'change'); assert.equal(ev('S').enzSrc, 'set:NEB'); assert.match($('#setinfo').textContent, /NEB/); assert.ok(!$('[data-act="setdel"]'), 'catalogue fourni non supprimable');
await setv($('#enzSrc'), 'all', 'change');
await setv($('#enzSrc'), 'iis', 'change'); assert.ok($$('#v-enz tbody tr').every(r => /type|BsaI|BsmBI|BbsI|SapI|Esp3I|BsmAI|BspQI|PaqCI|BfuAI|BtgZI|FokI|BsmFI|HgaI|SfaNI|PleI|MlyI|AlwNI|aucune/i.test(r.textContent))); await setv($('#enzSrc'), 'all', 'change');
await click($('[data-esort="sites"]')); await setv($('#enzQ'), 'eco'); assert.ok($$('#v-enz tbody tr').length <= 6 && $$('#v-enz tbody tr').every(r => /eco/i.test(r.textContent))); await setv($('#enzQ'), '');
await check($('[data-dg="EcoRI"]'), true); assert.match($('#digest').textContent, /Digestion/); await click($('[data-act="digest2gel"]'));
assert.ok(toolOuvert() && TQ('svg.gelbig'), 'gel'); await click($('[data-act="lane-add"]')); await setv($('[data-lane="2:mode"]'), 'cut', 'change'); await setv($('[data-lane="2:enz"]'), 'BamHI HindIII'); assert.match($('#toolout').textContent, /BamHI \+ HindIII/);
await closeTool(); assert.ok(!toolOuvert());
// Éléments : couleur, type, sens, visibilité, fiche, suppression cochée
await click($('[data-view="feat"]')); const nf = ev('S').features.length; assert.equal($$('#v-feat table.grid tbody tr').length, nf);
await setv($('[data-fcol="0"]'), '#123456', 'change'); assert.equal(ev('S').features[0].color, '#123456');
await setv($('[data-ftype="0"]'), 'enhancer', 'change'); assert.equal(ev('S').features[0].type, 'enhancer');
await click($('[data-fdir="0"]')); await click($('[data-fhide="1"]')); assert.ok($('[data-fr="1"]').classList.contains('dim'));
await click($('[data-act="fedit"][data-fi="2"]')); assert.ok(toolOuvert() && $('#fform')); $('#f-name').value = 'Renommé';
$('#fform').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await tick(); assert.ok(ev('S').features.some(f => f.name === 'Renommé')); assert.ok(!toolOuvert());
await check($('[data-fchk="3"]'), true); await click($('[data-act="fdelchk"]')); assert.equal(ev('S').features.length, nf - 1);
// Amorces
await click($('[data-view="primers"]')); assert.match($('#v-primers').textContent, /Tm hyb/); await check($('[data-pcol="mw"]'), true); assert.match($('#v-primers thead').textContent, /Masse/);
await check($('[data-pshow="0"]'), false); assert.equal(ev('S').primers[0].show, false); await check($('[data-pshow="0"]'), true);
// ORF et historique
await click($('[data-view="orf"]')); assert.ok($$('#v-orf tbody tr').length >= 2); await click($('[data-act="orf2cds"]'));
await click($('[data-view="hist"]')); const nh = ev('S').hist.length; assert.ok(nh >= 6, 'historique ' + nh); assert.equal($$('#v-hist [data-act="histgo"]').length, nh);
const histGo = $$('#v-hist [data-act="histgo"]').at(-1); await click(histGo); assert.ok(ev('S').hist.length > 0, 'pas de retour en arrière au premier clic'); assert.ok(histGo.classList.contains('danger'), 'retour armé'); await click(histGo); assert.equal(ev('S').hist.length, 0); assert.equal(ev('S').features.length, nf, 'retour à l’ouverture');
await click($('#redo')); assert.equal(ev('S').hist.length, 1);
// Édition de séquence, couleur par clic droit
await click($('[data-view="seq"]')); const L0 = ev('S').seq.length;
await setv($('#q'), '100-120'); await click($('#selact [data-act="sedit"]')); $('#se-txt').value = 'AAAA'; await click($('[data-act="seqapply"]')); assert.equal(ev('S').seq.length, L0 - 17);
await click($('.toolbar [data-act="insert"]')); $('#se-pos').value = '0'; $('#se-txt').value = 'GGGG'; await click($('[data-act="seqapply"]')); assert.equal(ev('S').seq.length, L0 - 13);
await click($('#undo')); assert.equal(ev('S').seq.length, L0 - 17);
await click($('[data-view="map"]')); $('#map path.feat[data-f]').dispatchEvent(new w.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 50, clientY: 50 })); await tick(300);
assert.ok(!$('#ctx').hidden, 'menu contextuel'); await click($('#ctx [data-act="mark"]')); assert.equal(ev('S').marks.length, 1);
// clic droit : copier autre chose que la séquence (complémentaire, protéine, FASTA)
w.eval('select(0,12,"","")'); w.eval('showCtx(20,20)'); await tick(120);
assert.ok($('#ctx [data-act="copy-c"]') && $('#ctx [data-act="copy-aa"]') && $('#ctx [data-act="copy-fa"]'), 'options de copie');
await click($('#ctx [data-act="copy-c"]')); assert.equal(w.__clip, w.eval('complement(region(S.seq,0,12))'));
w.eval('showCtx(20,20)'); await tick(80); await click($('#ctx [data-act="copy-aa"]')); assert.equal(w.__clip, w.eval('translate(region(S.seq,0,12))'));
w.eval('showCtx(20,20)'); await tick(80); await click($('#ctx [data-act="copy-fa"]')); assert.match(w.__clip, /^>/);
// Outils : PCR, restriction, Gibson, mutagenèse, alignement, export
const base = ev('DOCS')[0];
await click($('[data-tool="pcr"]')); await setv($('[data-k="pcr_pf"]'), '0', 'change'); await setv($('[data-k="pcr_pr"]'), '1', 'change');
assert.match($('#toolout').textContent, /pb/); await click($('[data-act="pcr-make"]')); assert.equal($$('#doctabs .dtab:not(.work)').length, 2); assert.match(ev('S').name, /^PCR/);
ev('activate')(base); await tick(); await cloneTool('rc');
await setv($('[data-rcp="0:doc"]'), String(ev('DOCS')[1].id), 'change'); await setv($('#rc_v-a'), $$('#rc_v-a option').find(o => o.value.startsWith('SmaI')).value, 'change');
await setv($('#rc_v-b'), $('#rc_v-a').value, 'change'); await setv($('[data-rcp="0:a"]'), 'start', 'change'); await setv($('[data-rcp="0:b"]'), 'end', 'change');
assert.match($('#toolout').textContent, /compatibles/); await clTab('prod'); await click($('[data-act="rc-make"]')); await clTab('amor'); assert.match(ev('S').name, /\+/);
ev('activate')(base); await tick(); if (ev('TS').cl_m !== 'rc') await cloneTool('rc'); await setv($('[data-rcp="0:doc"]'), String(base.id), 'change');
await setv($('#rc_v-a'), $$('#rc_v-a option').find(o => o.value.startsWith('EcoRI|')).value, 'change'); await setv($('#rc_v-b'), $$('#rc_v-b option').find(o => o.value.startsWith('BamHI|')).value, 'change');
assert.match($('#toolout').textContent, /compatibles dans/); await click($('[data-act="rcpick"][data-en="EcoRI"]')); assert.ok($('[data-rcp="0:a"]').value.startsWith('EcoRI|'), 'enzyme compatible choisie');
assert.match($('[data-act="rcpick"][data-en="BamHI"]').dataset.tip || $('[data-act="rcpick"][data-en="BamHI"]').getAttribute('title'), /reformé/);
await click($('[data-view="enz"]')); assert.match($('#v-enz').textContent, /Extrémités compatibles entre enzymes/);
ev('activate')(base); await tick(); await cloneTool('gib'); assert.match($('#toolout').textContent, /Gibson F/); await click($('[data-act="gib-copy"]')); assert.match(w.__clip, /^>Gibson_F/);
await setv($('#q'), '1000-1002'); await click($('[data-tool="mut"]')); await setv($('#mu-x'), 'GCC'); assert.match($('#toolout').textContent, /SDM F/);
await click($('[data-act="mut-make"]')); assert.match(ev('S').name, /muté/);
ev('activate')(base); await tick(); await click($('[data-tool="aln"]')); assert.ok(estLarge(), 'grande fenêtre'); await setv($('#al-ref'), String(base.id), 'change');
for (const c of $$('[data-alq]')) if (c.checked) await check(c, false); await check($('[data-alpaste]'), true);
const sq = ev('S').seq, m = sq.slice(500, 700) + (sq[700] === 'A' ? 'C' : 'A') + sq.slice(701, 900); await setv($('#al-t'), m); await click($('[data-act="aln-run"]')); assert.match($('#toolout').textContent, /substitution/);
await click($('[data-b="exp"]')); await click($('[data-act="aln-copy"]')); assert.match(w.__clip, /^>/, 'FASTA aligné copié'); assert.ok(w.__clip.includes('-'), 'gaps conservés');
await setv($('#ma-xf'), 'clustal', 'change'); await click($('[data-act="aln-copy"]')); assert.match(w.__clip, /^CLUSTAL/, 'CLUSTAL copié');
// le bloc pour une note : seules les colonnes lues, numérotées comme dans la séquence entière
await click($('[data-act="aln-bloc"]')); assert.match(w.__clip, /^```alignement\ntitre: .+\nposition: 501\n>/); assert.ok(w.__clip.length < 1400, 'extrait');
{
  const bloc = w.__clip.replace(/^```alignement\n|```\n$/g, ''), R = w.eval(`alnBlocRes(${JSON.stringify(bloc)})`);
  assert.equal(R.list[0].diffs.length, 1); assert.equal(w.eval('alnPos')(R.msa, R.list[0].diffs[0].pos), 701, 'la différence garde sa position');
  const d = w.document.createElement('div'); d.innerHTML = w.eval('alnBlocHTML')(R);
  assert.equal(d.querySelectorAll('.marow').length, 4); assert.ok([...d.querySelectorAll('.ruler i')].some(i => i.textContent.replace(/\D/g, '') === '510'));
  assert.throws(() => w.eval('alnBlocRes(">a\\nACGT\\n>b\\nAC")'), /ne sont pas alignées/);
  assert.equal(w.eval('alnBlocLit("titre: x\\nfichier: [[f.aln]]\\n\\n>a\\nACGT")').fichier, '[[f.aln]]');
  { const en = w.eval('alnBlocLit("Title: x\\nfile: f.aln\\nposition: 7")'); assert.equal(en.titre, 'x'); assert.equal(en.fichier, 'f.aln'); assert.equal(en.position, '7'); }
}
// plusieurs séquences entre elles : protéines, logo, arbre, puis un texte déjà aligné gardé tel quel
{
  const mode = $('input[name="al_mode"][value="multi"]'); mode.checked = true; mode.dispatchEvent(new w.Event('change', { bubbles: true })); await tick();
  await setv($('#al-mt'), '>p1\nMKTAYIAKQRQISFVKSHFSRQLEERLGLIEVQ\n>p2\nMKTAYIAKQRQISFVKRQLEERLGLIEVQ\n>p3\nMKSAYIAKQREISFVKSHFSRQLDERLGLIEVQ');
  await click($('[data-act="aln-multi"]')); await tick(120);
  assert.match($('#toolout .mahead').textContent, /3 séquences · 33 colonnes/); assert.match($('#toolout .matrk[data-r="0"]').textContent, /FVK----RQL/);
  assert.ok(!$('[data-b="tr"]'), 'pas de cadres de lecture pour des protéines'); assert.ok($('.maarb text'), 'arbre');
  await click($('[data-act="aln-nwk"]')); assert.match(w.__clip, /^\(.*p2.*\);$/);
  await click($('[data-alk="0"]')); assert.match($('.madet').textContent, /délétion/); assert.ok(!$('[data-act="aln-sel"]'));
  await click($('[data-b="disp"]')); await check($('[data-ma="al_logo"]'), true); assert.ok($('#toolout .malogo'));
  await click($('[data-act="aln-bloc"]')); assert.match(w.__clip, /type: protéine\n>p1\n/); assert.ok(!/position/.test(w.__clip));
  await setv($('#al-mt'), '# STOCKHOLM 1.0\na ACGT..ACGT\nb ACGTTTACGA\n//'); await click($('[data-act="aln-multi"]')); await tick();
  assert.match($('#toolout .matrk[data-r="r"]').textContent, /ACGT--ACGT/); assert.ok($('[data-b="tr"]'));
  await check($('[data-ma="al_logo"]'), false); ev('TS').al_mode = 'ref';
  // sans aucun document : l'accueil s'efface pendant l'alignement, et revient à la fermeture
  const etat = w.eval('[DOCS,S]'); w.eval('DOCS=[];S=null;TOOL=null;WORK=[];FRONT=null;TAB="map";renderAll()');
  assert.ok(!$('#empty').hidden); await click($('[data-act="aln-vide"]')); assert.ok($('#empty').hidden && !$('#v-tool').hidden);
  await setv($('#al-mt'), '>a\nACGTTGCA\n>b\nACGTGCA'); await click($('[data-act="aln-multi"]')); await tick(120); assert.match($('#toolout .mahead').textContent, /2 séquences/);
  await click($('[data-act="tool-close"]')); assert.ok(!$('#empty').hidden && $('#v-tool').hidden, 'retour à l’accueil');
  w.__etat = etat; w.eval('DOCS=__etat[0];S=__etat[1];renderAll()'); ev('TS').al_mode = 'ref';
}
await click($('[data-tool="exp"]')); await click($('[data-act="exp-gb-copy"]')); assert.match(w.__clip, /^LOCUS/);
// v7 : carte + séquence, fiches d'enzymes, aides, imports, préréglages Gibson, amorces sur la matrice
ev('activate')(base); await tick(); await click($('[data-view="split"]'));
assert.ok(!$('#v-map').hidden && !$('#v-seq').hidden && $('.stage').classList.contains('split'), 'vue partagée');
await click($('#map path.feat[data-f]')); assert.ok($('#seq .top .s'), 'sélection carte → séquence');
assert.ok($$('#map textPath').length >= 3, 'noms dans les éléments');
assert.ok(!$('#splitter').hidden, 'séparateur'); $('#seq .ez').dispatchEvent(new w.MouseEvent('mouseover', { bubbles: true })); await tick(450); assert.ok(!$('#tip').hidden && /Après coupure/.test($('#tip').textContent), 'fiche enzyme');
assert.ok($('#seq .top .cl') && $('#seq .bot .cr') && $('#map circle[r="8"]'), 'sites mis en évidence'); assert.ok($('#tip .cl') && $('#tip .cr'), 'gauche / droite de la coupure');
await click($('[data-tool="gel"]')); $('.dbody .hint').focus(); await tick(); assert.ok(!$('#tip').hidden, 'aide ?');
// Les imports du laboratoire vivent dans l'outil Importer, un onglet par sorte.
await impTool('enz');
$('#ladtxt').value = 'Mon marqueur\n10000*\n3000\n1000*\n500'; await click($('[data-act="ladimp"]')); assert.match($('#toolout').textContent, /Mon marqueur/, 'le marqueur importé est listé');
await click($('[data-tool="gel"]')); assert.equal($('#gel-lad').value, 'u0', 'et le gel le prend aussitôt');
await impTool('enz'); const ladClear = $('[data-act="ladclear"]'); await click(ladClear); assert.ok(ladClear.classList.contains('danger'), 'retrait armé'); await click(ladClear);
await click($('[data-tool="gel"]')); assert.equal($('#gel-lad').value, '1kb', 'marqueurs importés retirés');
await impTool('enz'); $('#enztxt').value = 'MonEnz, GG^ATCC'; await click($('[data-act="enzimp"]')); assert.ok(ev('ENZYMES').some(e => e.name === 'MonEnz'));
const enzClear = $('[data-act="enzclear"]'); await click(enzClear); assert.ok(ev('ENZYMES').some(e => e.name === 'MonEnz'), 'pas de retrait au premier clic'); assert.ok(enzClear.classList.contains('danger'), 'retrait armé'); await click(enzClear); assert.ok(!ev('ENZYMES').some(e => e.name === 'MonEnz'), 'enzymes importées retirées');
await cloneTool('gib'); await setv($('#gb-meth'), 'infusion', 'change'); assert.equal($('#gb-ovmin').value, '15');
// le tableau des jonctions prend la longueur de chevauchement de la méthode choisie
assert.match($('#toolout').textContent, /Jonction/);
assert.ok([...$$('#toolout table.t')[1].querySelectorAll('tbody tr')].every(tr => /15 pb/.test(tr.textContent)), 'chevauchements à 15 pb');
await setv($('#q'), '1000-1002'); await click($('[data-tool="mut"]')); await setv($('#mu-x'), 'GCC'); await click($('[data-act="mut-place"]'));
assert.equal(ev('S').primers.filter(p => p.name.startsWith('SDM')).length, 2); await click($('[data-view="seq"]')); assert.ok($('#seq .pq .mm'), 'bases non appariées en rouge');
await closeTool();

// v8 : survol des boutons, ORF en éléments, historique illustré, fiche d'amorce
$('#undo').dispatchEvent(new w.MouseEvent('mouseover', { bubbles: true })); await tick(300); assert.ok(!$('#tip').hidden && /Annuler/.test($('#tip').textContent), 'bulle sur bouton');
ev('activate')(base); await tick(); await click($('[data-view="seq"]')); await click($('[data-rail="orf"]')); await tick(); assert.ok(!$('#ctx').hidden && $('#ctx [data-ofr="+1"]'), 'menu ORF'); if (!ev('S').showOrfs) await check($('#showOrfsPop'), true); assert.ok(!/ORF :/.test($('#viewopts').textContent), 'plus de ligne ORF dans la barre');
assert.ok($('#seq .fb.orfb'), 'ORF dans la séquence'); const nOrf = $$('#seq .fb.orfb').length;
for (const f of ['+1', '+2', '+3']) await check($('[data-ofr="' + f + '"]'), false); assert.ok($$('#seq .fb.orfb').length < nOrf, 'filtre de cadre');
for (const f of ['+1', '+2', '+3']) await check($('[data-ofr="' + f + '"]'), true);
await setv($('#orfMinPop'), '300', 'change'); assert.equal(ev('S').orfMin, 300); await setv($('#orfMinPop'), '100', 'change'); w.document.body.click(); await tick();
await click($('[data-view="orf"]')); await click($('[data-ohide="0"]')); assert.equal(ev('S').orfHide.size, 1); await click($('[data-act="orfall"]')); assert.equal(ev('S').orfHide.size, 0);
await click($('[data-view="hist"]')); assert.ok($$('#v-hist .thumb').length >= 3, 'dessins dans l’historique');
ev('activate')(ev('DOCS').find(d => d.origin)); await tick(); await click($('[data-view="hist"]')); assert.ok($('#v-hist .origin') && $$('#v-hist .origin .thumb').length >= 2, 'origine illustrée');
ev('activate')(base); await tick(); await click($('[data-view="seq"]'));
const pq = $('#seq .pq'); pq.dispatchEvent(new w.MouseEvent('mouseover', { bubbles: true })); await tick(400); assert.match($('#tip').textContent, /Double-clic/);
pq.dispatchEvent(new w.MouseEvent('dblclick', { bubbles: true })); await tick(); assert.ok($('#pform'), 'fiche d’amorce'); assert.match($('#toolout').textContent, /Matrice/);
$('#p-name').value = 'Renommée'; $('#p-name').dispatchEvent(new w.Event('input', { bubbles: true })); $('#pform').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await tick();
assert.ok(ev('S').primers.some(p => p.name === 'Renommée')); await click($('#seq .pq')); await click($('#seq .pq')); assert.ok($('#pform'), 'double-clic par deux clics'); await closeTool();
$('#seq .pq').dispatchEvent(new w.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 60, clientY: 60 })); await tick(300); assert.ok($('#ctxpcol'), 'couleur au clic droit');
$('#ctxpcol').value = '#aa3300'; $('#ctxpcol').dispatchEvent(new w.Event('change', { bubbles: true })); await tick(); assert.ok(ev('S').primers.some(p => p.color === '#aa3300')); assert.ok($$('#seq .pq').some(x => /aa3300|170, 51, 0/.test(x.getAttribute('style'))), 'amorce recolorée'); await click($('[data-view="primers"]')); await setv($('#q'), '200-220'); await click($('[data-act="padd"]')); await click($('[data-act="pbind"]'));
$('#pform').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await tick(); assert.ok(ev('S').primers.some(p => p.name === 'Nouvelle amorce'));
await click($('[data-view="feat"]')); assert.ok($('#libdet'), 'bibliothèque visible');
// base de signatures intégrée + proposition d'insertion
{ const lib = ev('libLoad')(); assert.ok(lib.length >= 15, 'base de signatures intégrée');
  assert.ok(lib.some(x => x.name === 'T7 terminator'), 'terminateur T7'); assert.ok(lib.some(x => x.name === 'loxP'), 'loxP'); assert.ok(lib.some(x => x.name === 'FLAG'), 'FLAG');
  ev('addDoc')({ name: 'Test signatures', seq: 'ACGT'.repeat(300) + 'CTAGCATAACCCCTTGGGGCCTCTAAACGGGTCTTGAGGGGTTTTTTG' + 'ACGT'.repeat(300) + 'GATTACAAGGATGACGACGATAAG' + 'ACGT'.repeat(100), circular: false, features: [], primers: [] }); await tick();
  await click($('[data-view="feat"]')); await click($('[data-act="detect"]')); await tick();
  assert.ok(!$('#propose').hidden, 'fenêtre de proposition'); assert.equal($$('#propose tbody tr').length, 2, 'deux signatures proposées');
  const boxes = $$('#propose [data-prop]'); boxes[0].checked = false; boxes[0].dispatchEvent(new w.Event('change', { bubbles: true })); await tick();
  assert.match($('#propose [data-act="prop-add"]').textContent, /\(1\)/, 'compteur de sélection');
  await click($('[data-act="prop-add"]')); await tick();
  assert.ok($('#propose').hidden, 'fenêtre fermée'); assert.ok(ev('S').features.some(f => f.name === 'FLAG'), 'FLAG inséré');
  assert.ok(!ev('S').features.some(f => f.name === 'T7 terminator'), 'terminateur écarté');
  ev('addDoc')({ name: 'Test auto', seq: 'ACGT'.repeat(100) + 'ATAACTTCGTATAGCATACATTATACGAAGTTAT' + 'ACGT'.repeat(100), circular: false, features: [], primers: [] }); await tick();
  assert.equal(ev('autoAnnotate')(ev('S')), 1, 'un élément proposé'); assert.ok(!$('#propose').hidden, 'proposition à l’ouverture');
  await click($('[data-act="prop-close"]')); await tick(); assert.ok($('#propose').hidden, 'proposition écartée');
  assert.ok(!ev('S').features.length, 'rien inséré sans choix'); ev('activate')(base); await tick(); }
// banque d’éléments en ligne : fusionnée au scan, repli hors ligne
{ assert.equal(ev('PREFD').autodetect, true, 'détection proposée par défaut'); assert.equal(ev('PREF').autodetect, true, 'option active');
  assert.equal(ev('mergeLibJson')({features:[{name:'OLprom',type:'promoter',seq:'GATCGATCGA'.repeat(4),dir:1},{name:'trop court',seq:'ACGT'},{seq:'ACGT'.repeat(10)}]}), 1, 'une seule signature valide');
  assert.equal(ev('onlineLib')().length, 1, 'banque en ligne en mémoire');
  assert.ok(ev('libEntries')().some(x => x.name === 'OLprom' && x.source === 'bibliothèque en ligne'), 'fusionnée aux entrées');
  assert.ok(ev('libEntries')().some(x => x.name === 'loxP'), 'base locale gardée');
  ev('addDoc')({ name:'Test en ligne', seq:'ACGT'.repeat(100) + 'GATCGATCGA'.repeat(4) + 'ACGT'.repeat(100), circular:false, features:[], primers:[] }); await tick();
  assert.equal(ev('autoAnnotate')(ev('S')), 1, 'signature en ligne détectée');
  await click($('[data-act="prop-close"]')); await tick();
  w.fetch = async () => ({ ok:true, json:async () => ({ features:[{ name:'DL', type:'misc_feature', seq:'TGCA'.repeat(10), dir:1 }] }) });
  ev('PREF').libUrl = 'https://exemple.fr/biblio.json'; ev('syncLib')(false); await tick(500);
  assert.ok(ev('onlineLib')().some(x => x.name === 'DL'), 'chargée par adresse');
  ev('mergeLibJson')({ features:[] }); ev('PREF').libUrl = ''; await tick();
  assert.equal(ev('onlineLib')().length, 0, 'mémoire vidée');
  ev('activate')(base); await tick(); }
await click($('[data-tool="gel"]')); assert.ok($$('#toolout svg.gelbig text').some(t => t.textContent === '10'), '10 pistes'); await closeTool();

// v13 : Golden Gate — conception, produits PCR, simulation
{ let seed = 11; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const rs = n => { let s; do s = Array.from({ length: n }, () => 'ACGT'[Math.floor(rnd() * 4)]).join(''); while (/GGTCTC|GAGACC/.test(s)); return s; };
  ev('addDoc')({ name: 'pDest', seq: rs(2500) + 'GGAGAGAGACC' + rs(300) + 'GGTCTCACGCT', circular: true, features: [], primers: [] }); const vd = ev('S');
  ev('addDoc')({ name: 'partA', seq: rs(600), circular: false, features: [{ name: 'gA', type: 'CDS', start: 20, len: 300, dir: 1, color: '#e8a33d' }], primers: [] }); const pa = ev('S');
  ev('addDoc')({ name: 'partB', seq: rs(450), circular: false, features: [], primers: [] }); const pb = ev('S'); await tick();
  await cloneTool('gg'); const gs = $('#gg-e-search'); assert.ok(gs, 'recherche enzyme Golden Gate'); await setv(gs, 'bsa');
  const gopt = $$('.pick-opt').find(x => !x.hidden && /^BsaI\b/.test(x.textContent)); assert.ok(gopt, 'suggestion BsaI'); await click(gopt);
  assert.equal(ev('TS').gg_e, 'BsaI'); assert.match($('#gg-e-search').value, /BsaI/);
  await setv($('#gg-v'), String(vd.id), 'change'); await setv($('[data-ggp="0:doc"]'), String(pa.id), 'change');
  await click($('[data-act="gg-add"]')); await setv($('[data-ggp="1:doc"]'), String(pb.id), 'change');
  assert.match($('#toolout').textContent, /GG2 R/); assert.match($('#toolout').textContent, /Aucun conflit/);
  const o2 = $$('[data-ggoh="0"] option')[1].value; await setv($('[data-ggoh="0"]'), o2, 'change'); assert.equal(String(ev('TS').gg_oh[0]), o2);
  await click($('[data-act="gg-copy"]')); assert.match(w.__clip, /^>GG1_F\n/);
  await clTab('prod'); await click($('[data-act="gg-make"]')); await clTab('amor'); assert.match(ev('S').name, /\(GG\)$/); const glen = ev('S').seq.length; assert.equal(glen, 2504 + 4 + 1050);
  assert.ok(ev('S').features.some(f => f.name === 'gA'), 'élément de la partie gardé');
  await clTab('prod'); await click($('[data-act="gg-pcr"]')); await clTab('amor'); assert.equal(ev('TS').gg_mode, 'sim'); assert.match($('#toolout').textContent, /Assemblage fermé/);
  await clTab('prod'); await click($('[data-act="gg-sim-make"]')); await clTab('amor'); assert.match(ev('S').name, /Golden Gate/); assert.equal(ev('S').seq.length, glen);
  await check($$('[data-ggs]').find(x => x.checked), false); assert.match($('#toolout').textContent, /ne se referme pas/);
  await check($('input[name="gg_mode"][value="design"]'), true); assert.ok($('[data-ggp="0:doc"]'), 'retour à la conception');
  await closeTool(); }

// v14 : Maj + clic entre deux sites et copie du fragment ; recherche protéine et séquence proche ; filtre des coupures ; export et structures des amorces
{ ev('activate')(base); await tick(); await click($('[data-view="map"]'));
  const labs = $$('#map text[data-e][data-s]'), l1 = labs[0], l2 = labs.find(x => x.dataset.e !== l1.dataset.e && ev('S').sites.find(e => e.name === x.dataset.e).sites[+x.dataset.s].cut !== ev('S').sites.find(e => e.name === l1.dataset.e).sites[+l1.dataset.s].cut);
  const k2 = `#map text[data-e="${l2.dataset.e}"][data-s="${l2.dataset.s}"]`; await click(l1); $(k2).dispatchEvent(new w.MouseEvent('click', { bubbles: true, shiftKey: true })); await tick();
  const c = ev('S').selCut; assert.ok(c, 'deux sites gardés'); assert.match($('#selinfo').textContent, /→/);
  await click($('.toolbar [data-act="copy"]')); await tick(80); assert.ok($('#ctx [data-act="copy-frag"]'), 'choix de copie');
  await click($('#ctx [data-act="copy-frag"]')); assert.equal(w.__clip, ev('region')(ev('S').seq, c.a.t, c.b.t - c.a.t));
  await click($('[data-view="seq"]')); const r0 = $('#seq .srow'); assert.ok(r0);
  const cds = ev('S').features.find(f => f.type === 'CDS'), aa = ev('translate')(ev('featureSeq')(ev('S'), cds)).slice(3, 12);
  await setv($('#qmode'), 'aa', 'change'); await setv($('#q'), aa); assert.match($('#qinfo').textContent, /résultat/); assert.equal(ev('S').sel.len, 27);
  await setv($('#qmode'), 'dna', 'change'); const q2 = ev('S').seq.slice(1000, 1040), flip = b => b === 'A' ? 'C' : 'A';
  await setv($('#q'), q2.slice(0, 10) + flip(q2[10]) + q2.slice(11, 30) + flip(q2[30]) + q2.slice(31)); assert.match($('#qinfo').textContent, /plus proche/); assert.equal(ev('S').sel.start, 1000); await setv($('#q'), '');
  await cloneTool('rc'); const sf = $('#rc_v-a').previousElementSibling; assert.ok(sf.classList.contains('sfilt'), 'champ de filtre');
  await setv(sf, 'eco'); assert.ok([...$('#rc_v-a').options].every(o => /eco/i.test(o.text)) && $('#rc_v-a').options.length > 0); assert.match(ev('TS').rc_va, /^Eco/i); await closeTool();
  await click($('[data-view="primers"]')); await check($('#pchkall'), true); assert.equal(ev('S').pchk.size, ev('S').primers.length);
  await click($('[data-act="pexp"]')); assert.ok($('.expbox')); await check($('input[name="pexc"][value="all"]'), true); await click($('[data-act="pexp-copy"]'));
  assert.match(w.__clip, /^Nom\tSéquence 5′→3′\tDébut/); assert.match(w.__clip, /Tm \(°C\)/); assert.equal(w.__clip.trim().split('\r\n').length, ev('S').primers.length + 1);
  await check($('input[name="pexf"][value="csv"]'), true); await click($('[data-act="pexp-copy"]')); assert.match(w.__clip, /^Nom;Séquence/);
  $('td[data-ps]').dispatchEvent(new w.MouseEvent('mouseover', { bubbles: true })); await tick(450); assert.ok($('#tip pre.fold') || /aucun appariement/.test($('#tip').textContent), 'structure dessinée');
  // un produit ne remplace pas l'exemple resté seul
  ev('DOCS=[]'); ev('addDoc(demoPlasmid())'); ev("addDoc({name:'produit',seq:'ACGT'.repeat(50),circular:false,features:[],primers:[],origin:{text:'test',parents:[]}})"); assert.equal(ev('DOCS').length, 2, 'exemple gardé');
  ev('DOCS=[]'); ev('addDoc(demoPlasmid())'); ev("addDoc({name:'fichier',seq:'ACGT'.repeat(50),circular:false,features:[],primers:[]})"); assert.equal(ev('DOCS').length, 1, 'fichier ouvert : remplace l’exemple');
  ev('DOCS').push(base); ev('activate')(base); await tick(); }

// v15 : fenêtre de clonage avec aperçu (carte, éléments, séquence) ; alignement de plusieurs séquences sur une référence choisie
{ ev('activate')(base); await tick();
  // l'aperçu du construit vit désormais dans la zone « Produit »
  // le clonage occupe son onglet, en deux colonnes séparées par un glisseur
  for (const tl of ['rc', 'gib']) { await cloneTool(tl);
    assert.ok($('#v-tool .dbody.wide') && $('#v-tool .wleft') && $('#v-tool .wright #toolout'), tl + ' : deux colonnes');
    assert.ok($('#v-tool .dsplit'), tl + ' : glisseur de largeur');
    assert.ok($('#v-tool .wright #toolmap .subtabs'), tl + ' : les zones du clonage');
    await clTab('prod');
    if ($('#toolout .pv')) { assert.ok($('#toolout .pv svg.pvmap') && $('#toolout .pvseq').textContent.includes(' 1  '), tl + ' : aperçu'); } else assert.equal(tl, 'rc', 'aperçu Gibson');
    await clTab('amor'); }
  await click($('[data-tool="pcr"]')); assert.ok(estLarge(), 'PCR en deux colonnes dans son onglet');
  await click($('[data-tool="mix"]')); assert.match($('#toolout').textContent, /Q5/);
  await check($('input[name="mix_kind"][value="digest"]'), true);
  const ms = $('#mix-id-search'); assert.ok(ms, 'recherche enzyme Mélanges'); await setv(ms, 'eco');
  const mopt = $$('.pick-opt').find(x => !x.hidden && /EcoRI-HF/.test(x.textContent)); assert.ok(mopt, 'suggestion EcoRI-HF'); await click(mopt);
  assert.equal(ev('TS').mix_id, 'ecori-hf'); assert.match($('#toolout').textContent, /EcoRI-HF/);
  await setv($('#mix-id'), 'ecori-hf', 'change'); await setv($('#mix-n'), '3', 'input');
  assert.match($('#toolout').textContent, /EcoRI-HF/); assert.match($('#toolout').textContent, /rCutSmart/); assert.match($('#toolout').textContent, /3 réactions/); assert.match($('#toolout').textContent, /jusqu’à 1 µg/, 'quantité d’ADN indiquée');
  assert.equal($('#mix-vol').value, '20', 'volume constructeur par défaut');
  await setv($('#mix-vol'), '40', 'input');
  assert.match($('#toolout').textContent, /132 µL/, 'total recalculé sur 40 µL'); assert.match($('#toolout').textContent, /32 µL/, 'volume par réaction recalculé');
  await click($('[data-act="mix-copy"]')); assert.match(w.__clip, /EcoRI-HF/); assert.match(w.__clip, /Total préparé/);
  await closeTool();
  const sq = ev('S').seq, mk = (a, b, at) => sq.slice(a, at) + (sq[at] === 'A' ? 'C' : 'A') + sq.slice(at + 1, b);
  ev('addDoc')({ name: 'lecture1', seq: mk(200, 700, 400), circular: false, features: [], primers: [], read: true }); ev('addDoc')({ name: 'lecture2', seq: ev('revcomp')(mk(900, 1500, 1200)), circular: false, features: [], primers: [], read: true });
  await tick(); await click($('[data-tool="aln"]')); await setv($('#al-ref'), String(base.id), 'change');
  const ids = ev('DOCS').filter(d => d.read).map(d => String(d.id)); for (const c of $$('[data-alq]')) await check(c, ids.includes(c.dataset.alq)); if ($('[data-alpaste]').checked) await check($('[data-alpaste]'), false);
  await click($('[data-act="aln-run"]')); assert.equal($$('#toolout [data-act="aln-pick"]').length, 2, 'deux lectures alignées'); assert.equal($$('#toolout .mko').length, 2, 'un trait rouge par séquence qui diffère');
  // la grille : référence, consensus, deux lectures, et la règle numérotée
  assert.equal($$('#toolout .matrk').length, 5); assert.ok($$('#toolout .ruler i').length > 5, 'règle numérotée');
  assert.equal($$('#toolout .mamat tbody tr').length, 3, 'matrice 3 × 3'); assert.match($('#toolout .mamat').textContent, /n\. r\./, 'lectures disjointes');
  await click($('[data-act="ma-diff"][data-d="1"]')); assert.equal($('#ma-dn').textContent, '1 / 2'); assert.match($('#toolout .kv').textContent, /lecture1/, 'le détail suit la différence');
  assert.equal($$('#toolout .matrk .mmo').length, 4, 'colonne repérée sur les quatre lignes');
  await click($('[data-act="ma-diff"][data-d="1"]')); assert.match($('#toolout .kv').textContent, /lecture2/); await click($('[data-act="ma-diff"][data-d="1"]')); assert.equal($('#ma-dn').textContent, '1 / 2', 'et revient au début');
  await click($('[data-b="tr"]')); assert.equal($$('#toolout .marow.fr').length, 6, 'six cadres sous le consensus');
  await click($('[data-act="ma-fr"][data-cf="-1"]')); assert.equal($$('#toolout .marow.fr').length, 5); await click($('.macar[data-r="c"]')); assert.equal($$('#toolout .marow.fr').length, 0, 'cadres repliés');
  await click($('[data-b="find"]')); await setv($('#ma-q'), sq.slice(395, 399) + 'N' + sq.slice(400, 410)); assert.match($('#ma-qn').textContent, /occurrence/); await click($('[data-act="ma-hit"][data-d="1"]')); assert.ok($('#toolout .mhc'), 'occurrence courante');
  await click($('[data-b="go"]')); await setv($('#ma-g'), '1200'); await click($('[data-act="ma-go"]')); assert.equal(ev('TS').al_col, ev('TS').al_res.msa.refCol[1199]);
  await click($('[data-b="disp"]')); await check($('[data-ma="al_dots"]'), true); assert.match($('#toolout .matrk[data-r="1"]').textContent, /·{20}/); await check($('[data-ma="al_dots"]'), false);
  ev('TS').al_pick = -1; ev('updateToolOut')();
  // lecture du brin − : le pic de la différence est le 300e de la lecture telle qu'elle sort du séquenceur
  { const l2 = ev('DOCS').find(d => d.name === 'lecture2'), z = () => new Array(6000).fill(1); l2.chrom = { len: 6000, tr: { A: z(), C: z(), G: z(), T: z() }, qual: l2.seq.split('').map((_, i) => i === 299 ? 7 : 40) }; }
  await click($$('#toolout [data-act="aln-pick"]')[1]); assert.match($('#toolout .kv').textContent, /lecture2/); assert.match($('#toolout tr.alnd').textContent, /Q7/, 'qualité du bon pic'); assert.match($('#toolout .kv').textContent, /Brin −/);
  await click($('[data-act="aln-sel"]')); assert.equal(ev('S'), base); assert.equal(ev('S').sel.start, 900);
  await closeTool(); }

// v16 : nombre de sites et jeu d'enzymes dans le menu du bouton Enzymes de la colonne
{ ev('activate')(base); await tick(); await click($('[data-view="map"]')); assert.ok(!/Sites :/.test($('#viewopts').textContent), 'plus de filtre dans la barre');
  await click($('[data-rail="showEnz"]')); await tick(); assert.ok(!$('#ctx').hidden && $('#ctx [data-ecnt="2"]'), 'menu des enzymes');
  const on2 = ev('S').enzCounts.has('2'); await check($('#ctx [data-ecnt="2"]'), !on2); assert.equal(ev('S').enzCounts.has('2'), !on2); assert.ok(!$('#ctx').hidden, 'le menu reste ouvert');
  await check($('#showEnzPop'), false); assert.equal(ev('VIEW').showEnz, false); assert.equal($('[data-rail="showEnz"]').getAttribute('aria-pressed'), 'false');
  await check($('#showEnzPop'), true); assert.equal(ev('VIEW').showEnz, true); await setv($('#enzSrcPop'), 'six', 'change'); assert.equal(ev('S').enzSrc, 'six');
  await setv($('#enzSrcPop'), 'all', 'change'); await check($('#ctx [data-ecnt="2"]'), on2); w.document.body.click(); await tick(); assert.ok($('#ctx').hidden); }

// v20 : une seule fenêtre de clonage, avec Gateway et TA/TOPO
{ ev('activate')(base); await tick();
  let sd = 5; const rnd = () => (sd = (sd * 1103515245 + 12345) % 2147483648) / 2147483648, rs = n => Array.from({ length: n }, () => 'ACGT'[Math.floor(rnd() * 4)]).join('');
  const att = (name, start, len) => ({ name, type: 'protein_bind', start, len, dir: 0 });
  const a1 = rs(20), gene = rs(300), a2 = rs(20), r1 = rs(20), cc = rs(200), r2 = rs(20);
  ev('addDoc')({ name: 'pENTR', seq: a1 + gene + a2 + rs(1000), circular: true, features: [att('attL1', 0, 20), att('monGène', 20, 300), att('attL2', 320, 20)], primers: [] }); const don = ev('S');
  ev('addDoc')({ name: 'pDEST', seq: r1 + cc + r2 + rs(1000), circular: true, features: [att('attR1', 0, 20), att('ccdB', 20, 200), att('attR2', 220, 20)], primers: [] }); await tick();
  assert.equal($$('.toolbar [data-tool="gib"],.toolbar [data-tool="gg"],.toolbar [data-tool="rc"]').length, 0, 'un seul bouton Clonage');
  await cloneTool('rc'); assert.ok(estLarge() && $$('input[name="cl_m"]').length === 5, 'fenêtre unique');
  await cloneTool('gib'); assert.ok($('#gb-meth'), 'méthode chevauchement');
  assert.ok([...$('#gb-meth').options].some(o => /LIC/.test(o.text)) && [...$('#gb-meth').options].some(o => /CPEC/.test(o.text)), 'nouveaux préréglages');
  await cloneTool('gw'); assert.ok($('#gw-rx'), 'Gateway');
  const T = ev('TS'); T.gw_d = don.id; T.gw_v = ev('DOCS').find(d => d.name === 'pDEST').id; T.gw_rx = 'LR'; ev('renderTool')(); await tick();
  assert.match($('#toolout').textContent, /attL1/);
  await clTab('prod'); assert.ok($('#toolout .pv'), 'aperçu Gateway'); await clTab('amor');
  await clTab('prod'); await click($('[data-act="gw-make"]')); await clTab('amor'); assert.match(ev('S').name, /Gateway LR/);
  assert.ok(ev('S').seq.includes(gene) && !ev('S').seq.includes(cc), 'gène transféré');
  assert.ok(ev('S').features.some(f => f.name === 'attB1'), 'sites recombinés nommés');
  ev('activate')(base); await tick(); await cloneTool('ta');
  const T2 = ev('TS'); T2.ta_v = base.id; T2.ta_i = don.id; T2.ta_ir = 'all'; ev('renderTool')(); await tick();
  assert.ok($('#ta-cut'), 'TA : panneau');
  await clTab('prod'); assert.ok($('#toolout .pv'), 'TA : aperçu'); await clTab('amor');
  const lv = base.seq.length, li = don.seq.length;
  await clTab('prod'); await click($('[data-act="ta-make"]')); await clTab('amor'); assert.match(ev('S').name, /\(TA\)$/); assert.equal(ev('S').seq.length, lv + li + 2, 'une paire T·A par jonction');
  ev('activate')(base); await tick(); await closeTool(); }

// v22 : guides CRISPR sur n'importe quelle séquence
{ ev('activate')(base); await tick(); await click($('.toolbar [data-tool="cr"]'));
  assert.ok(estLarge() && $('#cr-nuc'), 'fenêtre CRISPR');
  const rows = () => $$('#toolout tbody [data-act="cr-pick"]').length;
  assert.ok(rows() > 10, 'guides trouvés : ' + rows());
  const g1 = ev('LAST').cr.list[0], sq = ev('S').seq;
  assert.equal(ev('region')(sq, g1.dir > 0 ? g1.start : g1.start, g1.len), g1.dir > 0 ? g1.sp : ev('revcomp')(g1.sp), 'protospacer à sa position');
  assert.match($('#toolout').textContent, /Oligos à hybrider/);
  await click($$('#toolout tbody [data-act="cr-pick"]')[2]); assert.equal(ev('TS').cr_pick, 2);
  // le détail se déplie sous la ligne choisie, pas en bas de la page
  { const dets = $$('#toolout tr.crdet'); assert.equal(dets.length, 1, 'un seul détail');
    const row = $('#toolout tbody tr.on'); assert.equal(row.nextElementSibling, dets[0], 'détail sous la ligne choisie');
    assert.match(dets[0].textContent, /^Guide 3 : /); assert.equal(+dets[0].querySelector('td').colSpan, $$('#toolout thead th').length, 'toute la largeur'); }
  const g = ev('LAST').cr.list[2];
  await click($('[data-act="cr-copy"]')); assert.equal(w.__clip, g.sp);
  await click($('[data-act="cr-oligos"]')); assert.ok(w.__clip.includes('CACC') && w.__clip.includes(ev('revcomp')(g.sp)), 'oligos');
  await click($('[data-act="cr-sel"]')); assert.equal(ev('S').sel.start, g.start);
  const nf = ev('S').features.length; await click($('[data-act="cr-feat"]')); assert.equal(ev('S').features.length, nf + 1);
  const f = ev('S').features.at(-1); assert.equal(f.len, 23, 'protospacer + PAM'); assert.equal(f.pam, 3, 'longueur du PAM'); assert.match(f.name, /^guide /);
  await click($('[data-act="cr-copyreg"]')); assert.match(w.__clip, /^>/);
  // liste des guides à coller dans un outil de référence
  // un guide est posé sur la carte : la copie et l'envoi ne portent que sur celui-là
  assert.equal(ev('crPicked')().length, 1, 'guide coché reconnu');
  await click($('[data-act="cr-copyg"]')); let lines = w.__clip.trim().split('\n');
  assert.equal(lines.length, 1, 'seul le guide coché');
  assert.equal(lines[0].split('\t')[0], g.sp, 'protospacer en première colonne');
  assert.ok(['+', '-'].includes(lines[0].split('\t')[2]), 'brin');
  // envoi à CHOPCHOP : formulaire POST rempli avec les réglages de l'outil
  const gi = ev('GENOMES').findIndex(x => x[1] === 'hg38');
  await setv($('#cr-gen'), String(gi), 'change');
  // un champ nommé « submit » masquerait f.submit() : le code doit passer par le prototype
  const subs = []; w.HTMLFormElement.prototype.submit = function () { subs.push(this) };
  const fields = () => Object.fromEntries([...subs.at(-1).elements].map(e => [e.name, e.value]));
  await click($('[data-act="cr-chop"]'));
  assert.equal(subs.length, 1, 'un formulaire envoyé');
  const F = fields();
  assert.equal(subs[0].method, 'post'); assert.match(subs[0].action, /chopchop\.cbu\.uib\.no/);
  assert.equal(F.genomeSelect, 'hg38'); assert.equal(F.typeSelect, 'CRISPR');
  assert.equal(F.targetRadio, 'WHOLE'); assert.equal(F.pamRadioCas9, 'NGG'); assert.equal(F.gLengthCas9, '20');
  assert.match(F.fastaInput, /^>[^\n]+\n[ACGT\n]+$/, 'FASTA envoyé');
  assert.ok(F.fastaInput.replace(/\n/g, '').includes(g.dir > 0 ? g.sp : ev('revcomp')(g.sp)), 'le guide coché est dans la région envoyée');
  // CRISPOR : séquence nue, nom, génome et PAM de leur liste
  await click($('[data-act="cr-crispor"]')); assert.equal(subs.length, 2, 'formulaire CRISPOR');
  const C = fields(); assert.match(subs[1].action, /crispor\.gi\.ucsc\.edu\/crispor\.py$/);
  assert.equal(C.org, 'hg38'); assert.equal(C.pam, 'NGG'); assert.equal(C.submit, 'SUBMIT');
  assert.match(C.seq, /^[ACGT]+$/, 'séquence nue'); assert.equal(C.seq, F.fastaInput.split('\n').slice(1).join(''));
  assert.ok(C.name.length && C.name.length <= 60, 'nom repris');
  // PAM sans équivalent exact chez eux : on prend le plus proche. Sans guide coché la région est tout le document,
  // d'où « aucun génome », la seule option qui accepte plus de 2 300 pb.
  const gen0 = ev('GENOMES').findIndex(x => x[2] === 'noGenome');
  await setv($('#cr-gen'), String(gen0), 'change'); await setv($('#cr-nuc'), 'spcas9ng', 'change');
  await click($('[data-act="cr-crispor"]')); assert.equal(subs.length, 3, 'formulaire CRISPOR sans génome');
  assert.equal(fields().pam, 'NGN', 'PAM approché'); assert.equal(fields().org, 'noGenome');
  // au-delà de leur limite, on refuse au lieu d'envoyer une séquence tronquée
  await setv($('#cr-gen'), String(gi), 'change');
  await click($('[data-act="cr-crispor"]')); assert.equal(subs.length, 3, 'envoi refusé au-delà de 2 300 pb');
  assert.match($('.toast').textContent, /2\s?300/);
  await setv($('#cr-nuc'), 'spcas9', 'change');
  assert.ok(TQA('a.btn').some(a => /idtdna/i.test(a.href)), 'lien IDT');
  // hors-cibles détaillés par nombre de mésappariements
  assert.match($('#toolout thead').textContent, /Sites proches/);
  // changement de nucléase et filtres
  assert.ok(ev('LAST').cr.list.every(x => /GG$/.test(x.pam) && x.sp.length === 20), 'PAM NGG');
  await setv($('#cr-nuc'), 'cas12a', 'change'); assert.ok(rows() > 0 && ev('LAST').cr.list.every(x => /^TTT[ACG]$/.test(x.pam) && x.sp.length === 23 && x.d === 5), 'Cas12a');
  assert.match($('#toolout').textContent, /5 nt sortants/); await setv($('#cr-nuc'), 'spcas9', 'change');
  await setv($('#cr-gc'), '60-80'); assert.ok(ev('LAST').cr.list.every(x => x.gc >= .6 && x.gc <= .8), 'filtre GC'); await setv($('#cr-gc'), '30-80');
  // hors-cibles : un site identique ajouté ailleurs fait tomber la spécificité
  // sur une petite région, pour suivre un guide précis
  ev('select')(600, 60, '', ''); ev('renderTool')(); await tick(); await setv($('#cr-reg'), 'sel', 'change');
  assert.ok(rows() > 0 && rows() < 20, 'guides de la région : ' + rows());
  assert.ok(ev('LAST').cr.list.every(x => { const d = ((x.t - 600) % ev('S').seq.length + ev('S').seq.length) % ev('S').seq.length; return d < 60; }), 'coupures dans la région');
  const gg = ev('LAST').cr.list[0]; assert.equal(gg.spec, 100, 'aucun site proche au départ');
  ev('addDoc')({ name: 'génomique', seq: 'A'.repeat(50) + (gg.dir > 0 ? gg.sp + gg.pam : ev('revcomp')(gg.sp + gg.pam)) + 'A'.repeat(50), circular: false, features: [], primers: [] });
  ev('activate')(base); await tick(); const cd = ev('DOCS').find(d => d.name === 'génomique');
  ev('select')(600, 60, '', ''); ev('renderTool')(); await tick(); await setv($('#cr-reg'), 'sel', 'change');
  await check($(`[data-crs="${cd.id}"]`), true); assert.equal(ev('LAST').cr.list.find(x => x.sp === gg.sp).spec, 50, 'site identique ailleurs');
  await click($$('#toolout tbody [data-act="cr-pick"]')[ev('LAST').cr.list.findIndex(x => x.sp === gg.sp)]);
  assert.match($('#toolout .pv').textContent, /génomique/, 'le site proche est listé'); await check($(`[data-crs="${cd.id}"]`), false); await closeTool(); }

// v33 : chaque piste du gel est non digérée, digérée ou un produit PCR
{ ev('activate')(base); await tick(); await click($('.toolbar [data-tool="gel"]'));
  ev('TS').gel_lanes = [{ doc: base.id, mode: 'uncut' }]; ev('renderTool')(); await tick();
  assert.equal($$('[data-lane$=":mode"]').length, 1, 'choix du contenu');
  const bands = () => [...$$('#toolout svg.gelbig rect')].filter(x => /gel-band/.test(x.getAttribute('fill') || '')).length;
  const nUn = bands(); assert.ok(nUn >= 2, 'plasmide circulaire non digéré : deux formes');
  await setv($('[data-lane="0:mode"]'), 'cut', 'change'); assert.ok($('[data-lane="0:enz"]'), 'champ enzymes');
  await setv($('[data-lane="0:enz"]'), 'EcoRI'); assert.match($('#toolout').textContent, /EcoRI/);
  // produit PCR : les deux amorces de l'exemple donnent une bande de la bonne taille
  await setv($('[data-lane="0:mode"]'), 'pcr', 'change');
  assert.ok($('[data-lane="0:pf"]') && $('[data-lane="0:pr"]'), 'choix des amorces');
  await setv($('[data-lane="0:pf"]'), '0', 'change'); await setv($('[data-lane="0:pr"]'), '1', 'change');
  const P = ev('pcr')(ev('S'), { name: 'a', seq: ev('primerSeqIn')(ev('S'), ev('S').primers[0]) }, { name: 'b', seq: ev('primerSeqIn')(ev('S'), ev('S').primers[1]) });
  assert.ok(P.length, 'produit attendu');
  assert.match($('#toolout').textContent, new RegExp('PCR ' + ev('S').primers[0].name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.ok($('#toolout').textContent.includes(ev('fmt')(P[0].seq.length)), 'taille du produit sur le gel');
  ev('TS').gel_lanes = [{ doc: base.id, mode: 'uncut' }, { doc: base.id, mode: 'cut', enz: 'EcoRI' }]; ev('renderTool')(); await tick();
  await closeTool(); }

// v32 : gel, curseur de migration et tampon
{ ev('activate')(base); await tick(); await click($('.toolbar [data-tool="gel"]'));
  assert.ok($('#gel-run') && $('#gel-buf'), 'curseur et tampon');
  const yOf = n => { const r = [...$$('#toolout svg.gelbig rect')].filter(x => /gel-band/.test(x.getAttribute('fill') || '')); return r.map(x => +x.getAttribute('y')); };
  await setv($('#gel-run'), '100'); const long = yOf();
  await setv($('#gel-run'), '30'); const court = yOf();
  assert.equal(long.length, court.length, 'mêmes bandes');
  assert.ok(Math.max(...long) > Math.max(...court) + 20, 'migration longue : bandes plus basses');
  assert.match($(P()).textContent, /Migration : 30 %/);
  // le front est dessiné et suit le curseur
  const front = () => +[...$$('#toolout svg.gelbig line')].at(-1).getAttribute('y1');
  const f30 = front(); await setv($('#gel-run'), '100'); assert.ok(front() > f30 + 20, 'front plus bas');
  // TBE : migration plus lente que TAE à réglage égal
  const fTae = front(); await setv($('#gel-buf'), 'tbe', 'change');
  assert.ok(front() < fTae, 'TBE migre moins loin'); assert.match($('#toolout').textContent, /TBE/);
  // et la fenêtre de résolution se déplace vers le bas
  assert.match($('#toolout').textContent, /Fenêtre bien séparée/);
  await setv($('#gel-buf'), 'tae', 'change'); await setv($('#gel-run'), '70');
  await closeTool(); }

// v31 : code génétique, acides aminés, usage des codons et bibliothèque de tables
{ ev('activate')(base); await tick(); await click($('.toolbar [data-tool="gen"]'));
  assert.ok(estLarge() && $('input[name="gn_m"]'), 'fenêtre du code génétique');
  // tableau classique : 4 lignes (1re position) × 4 colonnes (2e), 64 codons en tout
  assert.equal($$('#toolout table.gcode tbody tr').length, 4, '4 premières positions');
  assert.equal($$('#toolout table.gcode tbody td').length, 16, '4 × 4 cases');
  assert.equal($$('#toolout .gcl').length, 64, 'les 64 codons');
  assert.equal($$('#toolout .gcl.stop').length, 3, 'trois codons stop');
  assert.match($('#toolout').textContent, /AUG/, 'écrit en ARNm par défaut');
  assert.match($('#toolout').textContent, /Première position/);
  await setv($('#gn-fmt'), 'dna', 'change'); assert.match($('#toolout').textContent, /ATG/); assert.ok(!/AUG/.test($('#toolout').textContent));
  await setv($('#gn-show'), 'one', 'change'); assert.ok(!/\bAla\b/.test($('#toolout').textContent), 'code à une lettre');
  await setv($('#gn-show'), 'both', 'change');
  // code non standard : les écarts sont appliqués et rappelés
  await setv($('#gn-code'), '2', 'change');
  assert.equal($$('#toolout .gcl.stop').length, 4, 'mitochondrie des vertébrés : AGA et AGG stop, TGA devient Trp');
  assert.match($('#toolout').textContent, /Écarts au code standard/);
  const trp = [...$$('#toolout .gcl')].find(x => x.textContent.startsWith('TGA'));
  assert.match(trp.textContent, /Trp/, 'TGA = Trp');
  await setv($('#gn-code'), '1', 'change'); assert.equal($$('#toolout .gcl.stop').length, 3);
  await setv($('#gn-fmt'), 'rna', 'change');
  // acides aminés
  await check($('input[name="gn_m"][value="aa"]'), true);
  assert.equal($$('#toolout tbody tr:not(.aahead)').length, 21, '20 acides aminés et le stop');
  assert.equal($$('#toolout tbody tr.aahead').length, 6, '5 familles et les stops');
  assert.match($('#toolout').textContent, /Hydropathie/); assert.equal($$('#toolout svg.hybar').length, 20, 'barres d’hydropathie');
  assert.equal($$('#toolout svg.aask').length, 20, 'un dessin par acide aminé');
  assert.ok($$('#toolout thead .hint').length >= 5, 'bulles d’explication sur les colonnes');
  // usage des codons sur les CDS, sans table de référence
  await check($('input[name="gn_m"][value="use"]'), true);
  assert.match($('#toolout').textContent, /codons/); assert.match($('#toolout').textContent, /table de référence/);
  // les trois tables intégrées sont proposées et donnent un CAI
  const opts = [...$('#gn-tab').options].map(o => o.value);
  for (const sp of ['Escherichia coli K-12', 'Homo sapiens', 'Saccharomyces cerevisiae']) assert.ok(opts.includes(sp), sp);
  await setv($('#gn-tab'), 'Escherichia coli K-12', 'change');
  assert.match($('#toolout').textContent, /CAI/); assert.match($('#toolout').textContent, /table intégrée/);
  const ec = ev('LAST') && ev('cuTables')().find(t => t.name === 'Escherichia coli K-12');
  assert.ok(ec && ec.builtin, 'table intégrée');
  assert.ok(!$('[data-act="cu-del"]'), 'une table intégrée ne se retire pas');
  await setv($('#gn-tab'), '', 'change');
  // construire une table depuis les CDS du document, puis l'utiliser
  // on dit explicitement sur quel document compter les codons : le seul qui porte des CDS annotés
  await setv($('[data-k="gn_from"]'), String(ev('DOCS').find(d => d.features.some(f => f.type === 'CDS' && f.dir)).id), 'change');
  await setv($('#gn-name'), 'Essai local'); await click($('[data-act="cu-build"]'));
  assert.equal(ev('TS').gn_tab, 'Essai local'); assert.ok($('#toolout').textContent.includes('CAI'), 'CAI calculé');
  const tabs = ev('cuMine')(); assert.equal(tabs.length, 1, 'une table ajoutée'); assert.ok(Object.keys(tabs[0].counts).length > 40, 'codons comptés');
  assert.equal(ev('cuTables')().length, 8, '7 intégrées + 1 ajoutée');
  // le CAI d'une séquence tirée des CDS eux-mêmes est élevé
  const cds = ev('S').features.filter(f => f.type === 'CDS' && f.dir);
  const w = ev('codonWeights')(tabs[0].counts), c2 = ev('cai')(ev('featureSeq')(ev('S'), cds[0]), w);
  assert.ok(c2 && c2.cai > .5, 'CAI ' + (c2 && c2.cai));
  // importer une table collée
  await setv($('#gn-name'), 'Collée'); await setv($('#gn-txt'), ev('CODONS').map((c, i) => `${c} ${(i + 1) / 10}(${i + 3})`).join('  '));
  await click($('[data-act="cu-imp"]')); assert.equal(ev('cuMine')().length, 2); assert.equal(ev('TS').gn_tab, 'Collée');
  assert.match($('#toolout').textContent, /Codons rares|Aucun codon rare/);
  await click($('[data-act="cu-del"]')); assert.equal(ev('cuMine')().length, 1);
  await closeTool(); }

// v30 : recherche type BLAST dans l'outil Alignement
{ ev('activate')(base); await tick(); await click($('.toolbar [data-tool="aln"]'));
  assert.ok($('input[name="al_mode"]'), 'choix du mode');
  await check($('input[name="al_mode"][value="find"]'), true);
  assert.ok($('#fd-src') && $('#fd-txt'), 'panneau de recherche');
  const q = ev('region')(base.seq, 900, 250);
  // on coche explicitement le document où chercher : celui dont la requête est extraite
  await check($(`[data-fds="${base.id}"]`), true);
  await setv($('#fd-txt'), q);
  const rows = $$('#toolout tbody [data-act="fd-go"]'); assert.ok(rows.length >= 1, 'région trouvée');
  const h0 = ev('LAST').fd.r.hits[0];
  assert.equal(h0.start, 900); assert.equal(h0.len, 250); assert.equal(h0.strand, 1); assert.equal(Math.round(h0.ident * 100), 100);
  assert.match($('#toolout').textContent, /Identité/);
  // cliquer un résultat sélectionne la région dans son document
  await click(rows[0]); assert.equal(ev('S').sel.start, 900); assert.equal(ev('S').sel.len, 250);
  // brin inverse
  await setv($('#fd-txt'), ev('revcomp')(q)); assert.equal(ev('LAST').fd.r.hits[0].strand, -1);
  assert.equal(ev('LAST').fd.r.hits[0].start, 900);
  // séquence absente
  await setv($('#fd-txt'), 'ACGT'.repeat(30));
  assert.match($('#toolout').textContent, /Aucune région semblable|région/);
  // copie de la requête, sans rien envoyer
  await setv($('#fd-txt'), q); await click($('[data-act="fd-copy"]'));
  assert.ok(w.__clip.startsWith('>') && w.__clip.includes(q.slice(0, 60)), 'requête copiée');
  assert.ok(TQ('a.btn') && /blast\.ncbi/.test(TQ('a.btn').href), 'lien BLAST');
  await check($('input[name="al_mode"][value="ref"]'), true); assert.ok($('#al-ref'), 'retour à l’alignement');
  await closeTool(); }

// v29 : import depuis une banque (requête simulée) et collage d'un enregistrement
{ ev('activate')(base); await tick(); await impTool('seq');
  assert.ok($('#bk-src') && $('#bk-id'), 'panneau banque');
  await setv($('#bk-id'), 'NC_005816');
  const a = $('#toolout a.btn'); assert.match(a.href, /ncbi\.nlm\.nih\.gov\/nuccore\/NC_005816/, 'lien vers la fiche');
  await click($('[data-act="bank-copy"]')); assert.match(w.__clip, /efetch\.fcgi\?db=nuccore&id=NC_005816&rettype=gbwithparts/, 'adresse du fichier');
  // import réussi : la réponse est analysée et ouverte
  const gb = ['LOCUS       pBANK        24 bp    DNA     circular SYN', 'FEATURES             Location/Qualifiers', '     CDS             1..9', '                     /label="x"', 'ORIGIN', '        1 atgcatgcat gcatgcatgc atgc', '//'].join('\n');
  const nd = ev('DOCS').length; w.fetch = async () => ({ ok: true, text: async () => gb });
  await click($('[data-act="bank-get"]')); await tick(120);
  assert.equal(ev('DOCS').length, nd + 1, 'document importé'); assert.equal(ev('S').name, 'pBANK');
  assert.equal(ev('S').seq.length, 24); assert.ok(ev('S').circular && ev('S').features.length === 1);
  assert.match($('#toolout').textContent, /importé/);
  // requête bloquée : message et repli sur le collage
  w.fetch = async () => { throw new Error('Failed to fetch') };
  await click($('[data-act="bank-get"]')); await tick(120);
  assert.match($('#toolout').textContent, /Import impossible/); assert.match($('#toolout').textContent, /bloqué l’appel à la banque/);
  assert.match($('#toolout').textContent, /Ouvrir la fiche|collez-le/);
  assert.ok($('#bk-txt'), 'zone de collage ouverte');
  await setv($('#bk-txt'), '>monGene essai\nACGTACGTACGTACGTACGT');
  await click($('[data-act="bank-paste"]')); assert.equal(ev('S').name, 'monGene'); assert.equal(ev('S').seq.length, 20);
  await setv($('#bk-src'), 'ensembl', 'change'); await setv($('#bk-id'), 'ENSG00000139618');
  await click($('[data-act="bank-copy"]')); assert.match(w.__clip, /rest\.ensembl\.org\/sequence\/id\/ENSG00000139618/);
  delete w.fetch; ev('activate')(base); await tick(); await closeTool(); }

// v28 : conception de couples d'amorces (qPCR)
{ ev('activate')(base); await tick(); await click($('.toolbar [data-tool="pcr"]'));
  assert.ok(estLarge(), 'simulation : deux colonnes aussi');
  await check($('input[name="pc_mode"][value="design"]'), true);
  assert.ok(estLarge() && $('#pd-app'), 'conception : grande fenêtre');
  const rows = () => $$('#toolout tbody [data-act="pd-pick"]').length;
  assert.ok(rows() > 1, 'couples proposés : ' + rows());
  const P0 = ev('LAST').pd.r.pairs[0];
  assert.ok(P0.size >= 70 && P0.size <= 200, 'préréglage qPCR'); assert.match($('#toolout').textContent, /Tm visée/);
  await click($$('#toolout tbody [data-act="pd-pick"]')[1]); assert.equal(ev('TS').pd_pick, 1);
  const P = ev('LAST').pd.r.pairs[1];
  await click($('[data-act="pd-copy"]')); assert.ok(w.__clip.includes(P.f.seq) && w.__clip.includes(P.r.seq), 'copie FASTA');
  const np = ev('S').primers.length; await click($('[data-act="pd-add"]'));
  assert.equal(ev('S').primers.length, np + 2, 'couple ajouté');
  const [pf2, pr2] = ev('S').primers.slice(-2);
  assert.equal(pf2.seq, P.f.seq); assert.equal(pr2.seq, P.r.seq); assert.equal(pf2.dir, 1); assert.equal(pr2.dir, -1);
  assert.equal(ev('region')(ev('S').seq, pf2.start, pf2.len), P.f.seq, 'amorce sens placée');
  assert.equal(ev('revcomp')(ev('region')(ev('S').seq, pr2.start, pr2.len)), P.r.seq, 'amorce antisens placée');
  await click($('[data-act="pd-prod"]')); assert.match(ev('S').name, /^Produit /);
  assert.equal(ev('S').seq.length, P.size, 'produit à la bonne taille');
  ev('activate')(base); await tick();
  // préréglage PCR classique : produits plus longs
  if (ev('TOOL') !== 'pcr') await click($('.toolbar [data-tool="pcr"]'));
  await setv($('#pd-app'), 'pcr', 'change'); assert.equal($('#pd-min').value, '200');
  assert.ok(ev('LAST').pd.r.pairs.every(p => p.size >= 200), 'produits de 200 pb ou plus');
  await setv($('#pd-app'), 'qpcr', 'change');
  // spécificité : un second document identique ajoute un produit en trop
  const nx = ev('LAST').pd.r.pairs[0].extra;
  assert.equal(nx, 0, 'aucun produit en trop au départ');
  await check($('input[name="pc_mode"][value="sim"]'), true); assert.ok(estLarge());
  await closeTool(); }

// v24 : cocher les guides pour les voir sur la carte, bouton d'affichage dans la colonne
{ ev('activate')(base); await tick(); ev('select')(700, 40, 'test', ''); await click($('.toolbar [data-tool="cr"]')); await tick();
  await setv($('#cr-reg'), 'all', 'change');
  const nf = ev('S').features.length, rows = $$('#toolout tbody [data-crg]');
  assert.ok(rows.length > 5, 'cases des guides');
  await check(rows[1], true); assert.equal(ev('S').features.length, nf + 1, 'un élément protospacer + PAM');
  const fg = ev('S').features.at(-1), g1 = ev('LAST').cr.list[1];

  assert.equal(fg.type, 'guide_RNA'); assert.equal(fg.len, 23); assert.equal(fg.pam, 3); assert.equal(fg.dir, g1.dir);
  assert.equal(ev('region')(ev('S').seq, fg.start, fg.len), g1.dir > 0 ? g1.sp + g1.pam : ev('revcomp')(g1.sp + g1.pam), 'protospacer et PAM collés');
  const pm = ev('pamOf')(fg, ev('S').seq.length);
  assert.equal(ev('region')(ev('S').seq, pm.start, pm.len), g1.dir > 0 ? g1.pam : ev('revcomp')(g1.pam), 'portion PAM');
  assert.ok($('#toolout tbody [data-crg="1"]').checked, 'case cochée après coup');
  assert.ok(ev('S').sel && ev('S').sel.start === 700 && ev('S').sel.len === 40, 'la sélection reste après un ajout d’élément');
  await click($('[data-view="map"]'));
  const onMap = () => $$('#map path.feat').filter(p => /5bbcc6|91, ?188, ?198/.test(p.getAttribute('fill') || '')).length;
  const pamMap = () => $$('#map path').filter(p => /f0a868|240, ?168, ?104/.test(p.getAttribute('fill') || '')).length;
  const allG = () => onMap() + pamMap();
  const nMap = $$('#map path.feat').length, g0 = onMap(); assert.ok(g0 > 0, 'guide sur la carte');
  // bouton de la colonne : masque les guides, garde les autres éléments
  assert.ok(pamMap() > 0, 'PAM dans sa couleur');
  await click($('[data-rail="showGuides"]')); assert.equal(ev('VIEW').showGuides, false);
  assert.equal(allG(), 0, 'guide masqué'); assert.equal($$('#map path.feat').length, nMap - g0, 'les autres éléments restent');
  await click($('[data-rail="showGuides"]')); assert.ok(onMap() === g0 && pamMap() > 0); assert.equal($$('#map path.feat').length, nMap);
  // tout cocher, puis tout décocher
  if (ev('TOOL') !== 'cr') await click($('.toolbar [data-tool="cr"]')); await tick(); await check($('#crgall'), true);
  const all = ev('LAST').cr.list.length; assert.equal(ev('S').features.filter(x => x.type === 'guide_RNA').length, all, 'tous affichés');
  assert.ok($$('#toolout tbody [data-crg]').every(c => c.checked));
  await check($('#crgall'), false); assert.equal(ev('S').features.filter(x => x.type === 'guide_RNA').length, 0);
  assert.equal(ev('S').features.length, ev('S').features.filter(x => x.type !== 'guide_RNA').length, 'les autres éléments sont intacts');
  assert.ok(ev('S').features.some(x => x.type === 'CDS'), 'les CDS sont toujours là');
  // dans la séquence : une bande de bases, PAM mis en évidence dedans
  await check($('#crgall'), false); await check($('#toolout tbody [data-crg="0"]'), true);
  const gf = ev('S').features.at(-1), g0s = ev('LAST').cr.list[0], pm2 = ev('pamOf')(gf, ev('S').seq.length);
  await click($('[data-view="seq"]')); ev('scrollSeqTo')(gf.start); await tick(80);
  const qs = $$('#seq .gq'); assert.ok(qs.length, 'bande du guide dans la séquence');
  // la bande écrit le brin + ou son complément, dans l'ordre de la séquence
  const face = x => gf.dir > 0 ? x : ev('complement')(x), sq = ev('S').seq;
  assert.equal(qs.map(q => q.textContent).join(''), face(ev('region')(sq, gf.start, gf.len)), 'bases écrites dans la bande');
  const pams = $$('#seq .gq .pam'); assert.equal(pams.length, 3, 'les 3 bases du PAM à part');
  assert.equal(pams.map(x => x.textContent).join(''), face(ev('region')(sq, pm2.start, pm2.len)), 'bases du PAM');
  assert.equal(gf.dir > 0 ? ev('region')(sq, pm2.start, pm2.len) : ev('revcomp')(ev('region')(sq, pm2.start, pm2.len)), g0s.pam, 'PAM du guide coché');
  assert.ok($$('#seq .pnm').some(x => /^guide /.test(x.textContent)), 'nom du guide en bout');
  await click($('[data-view="map"]')); await closeTool(); }

// v23 : donneur ssODN pour une réparation HDR
{ ev('activate')(base); await tick(); const L0 = ev('S').seq.length, at = 1000, old = ev('region')(ev('S').seq, at, 3);
  ev('select')(at, 3, '', ''); await click($('.toolbar [data-tool="cr"]')); await tick();
  await setv($('#cr-reg'), 'near', 'change'); const nr = $$('#toolout tbody [data-act="cr-pick"]').length;
  assert.ok(nr > 0 && nr < 30, 'guides autour de la sélection : ' + nr);
  assert.ok(ev('LAST').cr.list.every(x => Math.min(Math.abs(x.t - at), Math.abs(x.t - at - 3)) <= 33), 'coupures proches');
  await check($('[data-k="hd_on"]'), true); assert.ok($('#hd-x'), 'champs du donneur');
  await setv($('#hd-x'), old === 'AAA' ? 'CCC' : 'AAA');
  const pv = [...$$('#toolout .pv')].at(-1); assert.match(pv.textContent, /Donneur ssODN/);
  const d = ev('LAST').hdr.d; assert.equal(d.arm5, 40); assert.equal(d.arm3, 40);
  assert.ok(!d.cutAgain, 'le produit n’est plus coupé'); assert.match(pv.textContent, /Blocage|détruit déjà/);
  await click($('[data-act="hdr-copy"]')); assert.ok(w.__clip.startsWith('>') && w.__clip.includes(d.seq), 'donneur copié');
  await setv($('#hd-arm'), '25'); assert.equal(ev('LAST').hdr.d.arm5, 25);
  await click($('[data-act="hdr-make"]')); assert.match(ev('S').name, /\(HDR\)$/);
  assert.equal(ev('S').seq.length, L0); assert.notEqual(ev('region')(ev('S').seq, at, 3), old, 'modification en place');
  assert.ok(ev('S').features.length >= base.features.length, 'éléments gardés');
  ev('activate')(base); await tick(); await closeTool(); }

// v34 : réglages — langue, apparence, démarrage, données partagées
{ ev('activate')(base); await tick(); await click($('#quicktools [data-tool="prefs"]'), 'bouton Réglages');
  assert.ok(toolOuvert() && $('#pref-lang') && $('#pref-theme') && $('#pref-accent'), 'panneau Réglages');
  assert.ok($('#pref-codon'), 'table de codons par défaut'); assert.equal($('#pref-codon').value, 'Homo sapiens', 'humain par défaut');
  await setv($('#pref-lang'), 'en', 'change');
  assert.equal(ev('PREF').lang, 'en'); assert.match($('#viewtabs').textContent, /Map/); assert.match($('#quicktools').textContent, /Settings/);
  await setv($('#pref-theme'), 'dark', 'change'); assert.equal(w.document.documentElement.getAttribute('data-theme'), 'dark');
  await setv($('#pref-theme'), 'system', 'change'); assert.ok(!w.document.documentElement.hasAttribute('data-theme'));
  await setv($('#pref-lang'), 'fr', 'change'); assert.match($('#viewtabs').textContent, /Carte/); assert.equal(ev('PREF').lang, 'fr');
  const pack = ev('buildPack')(); assert.equal(pack.format, 'atelier-plasmide.pack'); assert.ok(pack.features.length >= 5, 'bibliothèque exportée');
  const nE = ev('ENZYMES').length;
  ev('mergePack')({ format: 'atelier-plasmide.pack', version: 1, enzymes: [{ name: 'TestPref', site: 'GAATTC', c: 1, c2: 5, pal: true }], features: [] });
  assert.equal(ev('ENZYMES').length, nE + 1, 'enzyme ajoutée'); assert.ok(ev('ENZYMES').some(x => x.name === 'TestPref'), 'enzyme du pack');
  ev('ENZYMES').splice(ev('ENZYMES').findIndex(x => x.name === 'TestPref'), 1);
  ev('saveList')(ev('ENZKEY'), ev('loadList')(ev('ENZKEY')).filter(x => x.name !== 'TestPref'));
  assert.equal(ev('PREF').theme, 'system'); assert.equal(ev('PREF').reopen, true, 'réglages retenus');
  await closeTool(); }

// v35 : import d'une protéine — détection, sous-menu et traduction inverse
{ ev('activate')(base); await tick(); await click($('.toolbar [data-tool="bank"]'));
  assert.equal(ev('classifyImport')('>x\nMSTSSSSSSSSSSSSSSSSSS').kind, 'protein');
  assert.equal(ev('classifyImport')('>x\nATGCGTAGCTAGCTAGCTAGCTAGCTAGCT').kind, 'dna');
  const uf = '>sp|P00000|TEST_HUMAN Test\n' + 'ACGT'.repeat(8);
  const uc = ev('classifyImport')(uf, 'test.fasta'); assert.equal(uc.kind, 'protein', 'en-tête UniProt prioritaire'); assert.equal(uc.seq, 'ACGT'.repeat(8));
  const flat = ['ID   TEST_HUMAN              Reviewed;          32 AA.', 'AC   P00000;', 'DE   Test protein.', 'SQ   SEQUENCE   32 AA;  3500 MW;', '     ' + 'MTST'.repeat(8), '//'].join('\n');
  const uc2 = ev('classifyImport')(flat, 'test.dat'); assert.equal(uc2.kind, 'protein', 'UniProt plat'); assert.equal(uc2.name, 'P00000'); assert.equal(uc2.seq, 'MTST'.repeat(8));
  const aa = 'MST' + 'S'.repeat(17), oldFetch = w.fetch;
  w.fetch = async () => ({ ok: true, text: async () => '>sp|P09874|PARP1_HUMAN Poly [ADP-ribose] polymerase 1\n' + aa });
  ev("TS.bk_src='url';TS.bk_id='https://rest.uniprot.org/uniprotkb/P09874.fasta';renderTool()");
  await click($('[data-act="bank-get"]')); await tick(150);
  assert.ok($('[data-act="imp-dna"]'), 'sous-menu protéine');
  assert.match($('#toolout').textContent, /Aucune séquence d’ADN — protéine détectée/);
  const n0 = ev('DOCS').length;
  await click($('[data-act="imp-dna"]')); await tick();
  assert.equal(ev('DOCS').length, n0 + 1, 'ADN créé');
  assert.equal(ev('S').seq.length, 3 * aa.length, 'un codon par acide aminé');
  assert.equal(ev('translate')(ev('S').seq), aa, 'traduction inverse fidèle');
  assert.match(ev('S').origin.text, /Traduction inverse/);
  await setv($('#bk-txt'), '>sp|P09874|PARP1_HUMAN\n' + aa);
  await click($('[data-act="bank-paste"]')); await tick();
  assert.ok($('[data-act="imp-dna"]'), 'collage protéine');
  await setv($('#bk-txt'), flat); await click($('[data-act="bank-paste"]')); await tick();
  assert.match($('#toolout').textContent, /Aucune séquence d’ADN/);
  assert.match($('#toolout').textContent, /importable/);
  assert.ok($('[data-act="imp-dna"]') && $('[data-act="imp-copy"]'), 'protéine UniProt plate importable');
  ev('LAST.imp=null');
  w.fetch = oldFetch;
  ev('activate')(base); await tick(); await closeTool(); }

// v36 : le + propose d'ouvrir ou d'écrire, et l'atelier s'adapte au type
{ ev('activate')(base); await tick();
  assert.ok($('#searchbar #q') && !$('#toolbar #q'), 'recherche en bas');
  await click($('#savebtn')); assert.ok(!$('#savemenu').hidden, 'menu d’enregistrement'); assert.equal($('#savebtn').getAttribute('aria-expanded'), 'true');
  assert.match($('#savemenu').textContent, /GenBank/); assert.match($('#savemenu').textContent, /FASTA/); assert.ok($('#savemenu [data-act="exp-dna"]'), 'SnapGene proposé'); assert.ok($('#savemenu [data-act="exp-svg"]'), 'carte SVG proposée'); assert.ok($('#savemenu [data-act="exp-png"]'), 'carte PNG proposée'); assert.ok($('#savemenu [data-act="exp-pdf"]'), 'carte PDF proposée');
  await click($('#savebtn')); assert.ok($('#savemenu').hidden, 'menu refermé');
  const realSave = w.saveFile, saved = []; w.saveFile = async (name, text) => { saved.push([name, text]) };
  await click($('#savebtn')); await click($('[data-act="exp-fa"]')); await tick();
  assert.equal(saved.length, 1, 'export FASTA'); assert.match(saved[0][0], /\.fasta$/); assert.match(saved[0][1], /^>/); assert.ok($('#savemenu').hidden, 'menu refermé après export');
  await click($('#savebtn')); await click($('[data-act="exp-dna"]')); await tick();
  assert.equal(saved.length, 2, 'export SnapGene'); assert.match(saved[1][0], /\.dna$/);
  const snap = saved[1][1]; assert.ok(ArrayBuffer.isView(snap), 'octets SnapGene'); assert.ok(snap.byteLength > 19);
  assert.equal(snap[0], 9); assert.equal(new DataView(snap.buffer, snap.byteOffset, snap.byteLength).getUint32(1), 14); assert.equal(new TextDecoder().decode(snap.subarray(5, 13)), 'SnapGene');
  const back = ev('parseDna')(snap, 'test.dna'); assert.equal(back.name, ev('S').name); assert.equal(back.seq, ev('S').seq); assert.equal(back.circular, ev('S').circular);
  assert.equal(back.features.length, ev('S').features.length, 'éléments SnapGene'); assert.equal(back.primers.length, ev('S').primers.length, 'amorces SnapGene');
  w.saveFile = realSave;
  await click($('#addbtn')); assert.ok(!$('#addmenu').hidden); assert.match($('#addmenu').textContent, /Ouvrir un fichier/); assert.match($('#addmenu').textContent, /Écrire une séquence/);
  await click($('[data-act="write-seq"]')); await tick();
  assert.ok(estLarge(), 'atelier large'); assert.ok($('#nw-seq'));
  await setv($('#nw-name'), 'Écrit ADN'); await setv($('#nw-seq'), 'ATGCGTACGT');
  assert.match($('#nw-stats').textContent, /10/);
  const n0 = ev('DOCS').length;
  await click($('[data-act="nw-create"]')); await tick();
  assert.equal(ev('DOCS').length, n0 + 1); assert.equal(ev('S').name, 'Écrit ADN'); assert.equal(ev('S').seq, 'ATGCGTACGT');
  await click($('.dtab.on [data-close]')); await tick();
  await click($('#addbtn')); await click($('[data-act="write-seq"]')); await tick();
  await check($('input[name="nw_type"][value="rna"]'), true); await tick();
  await setv($('#nw-name'), 'ARN test'); await setv($('#nw-seq'), 'AUGGCUUAA');
  await click($('[data-act="nw-rprot"]')); await tick();
  assert.match($('#toolout').textContent, /MA/);
  await click($('[data-act="nw-cdna"]')); await tick();
  assert.ok(ev('DOCS').some(d => d.name === 'ARN test (ADN)' && d.seq === 'ATGGCTTAA'));
  await click($('.dtab.on [data-close]')); await tick();
  await click($('#addbtn')); await click($('[data-act="write-seq"]')); await tick();
  await check($('input[name="nw_type"][value="protein"]'), true); await tick();
  await setv($('#nw-name'), 'Prot test'); await setv($('#nw-seq'), 'MST');
  await click($('[data-act="nw-pdna"]')); await tick();
  assert.equal(ev('S').name, 'Prot test (ADN)'); assert.equal(ev('S').seq.length, 9); assert.equal(ev('translate')(ev('S').seq), 'MST');
  await click($('.dtab.on [data-close]')); await tick();
  await click($('#addbtn')); await click($('[data-act="write-seq"]')); await tick();
  await setv($('#nw-seq'), 'MSTE');
  assert.ok($('[data-act="nw-switch"]'), 'suggestion de type'); assert.match($('#nw-msg').textContent, /protéine/);
  await click($('[data-act="nw-switch"]')); await tick();
  assert.ok($('input[name="nw_type"][value="protein"]').checked, 'passé en protéine');
  await closeTool(); await tick();
  await click($('#addbtn')); await click($('[data-act="open-file"]')); assert.ok($('#addmenu').hidden);
  ev('activate')(base); await tick(); }

// v37 : compteur de trouvailles à côté du champ et surlignage de toutes les occurrences
{ ev('activate')(base); await tick();
  assert.ok($('#searchbar .search + #qcount'), 'compteur juste à côté du champ'); assert.ok($('#qcount').hidden, 'compteur masqué sans requête');
  ev("addDoc({name:'Recherche test',seq:'ACGTACGTACGT',circular:true,features:[],primers:[]})"); await tick();
  await click($('[data-view="seq"]'));
  await setv($('#q'), 'ACGT');
  assert.equal(ev('S').hits.length, 3, 'trois occurrences trouvées'); assert.match($('#qcount').textContent, /3 trouvailles/); assert.ok(!$('#qcount').hidden);
  $('#q').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await tick();
  assert.equal(ev('S').hit, 1, 'Entrée passe à la trouvaille suivante');
  assert.equal($$('#seq .top .hit').length, 3, 'toutes les trouvailles surlignées dans la séquence');
  const qhitsOk = () => { const hits = $$('#map .qhit'); return hits.length === 3 && hits.every((x, i) => +x.dataset.hit === i && (x.tagName === 'path' ? !/NaN/.test(x.getAttribute('d')) : Number.isFinite(+x.getAttribute('x')) && Number.isFinite(+x.getAttribute('width')))); };
  await click($('[data-view="map"]')); assert.ok(qhitsOk(), 'toutes les trouvailles surlignées sur la carte circulaire');
  await click($('[data-mapview="lin"]')); assert.ok(qhitsOk(), 'toutes les trouvailles surlignées sur la carte linéaire');
  await setv($('#q'), 'TTTT'); assert.equal(ev('S').hits.length, 0); assert.match($('#qcount').textContent, /0 trouvaille/); assert.ok(!$('#qcount').hidden, 'compteur à zéro');
  await setv($('#q'), ''); assert.ok($('#qcount').hidden, 'compteur effacé'); assert.equal(ev('S').hits.length, 0);
  assert.equal($$('#map .qhit').length, 0, 'surlignage carte effacé');
  await click($('[data-view="seq"]')); assert.equal($$('#seq .top .hit').length, 0, 'surlignage séquence effacé');
  ev('activate')(base); await tick(); }

// Vrai fichier SnapGene + import d'éléments
const p = process.argv[2];
if (p) { ev('addDoc')(ev('parseAny')(new Uint8Array(fs.readFileSync(p)), p.split('/').pop())); await tick(); await click($('[data-view="feat"]'));
  assert.ok($$('#v-feat table.grid tbody tr').length >= 20); await click($('[data-view="seq"]')); assert.ok($$('#seq .cd').length > 300, 'traduction des CDS');
  ev('addDoc')({ name: 'nu', seq: ev('DOCS').at(-1).seq, circular: true, features: [], primers: [] }); await tick(); await click($('[data-view="feat"]'));
  $('#impdoc').value = String(ev('DOCS').at(-2).id); await click($('[data-act="impdoc"]')); assert.ok(ev('S').features.length >= 15, 'import : ' + ev('S').features.length); }
// Fermer tous les documents doit laisser l'accueil vide, sans recréer de démo
while (ev('DOCS').length) { await click($('.dtab.on [data-close]')); await tick(20); }
assert.equal(ev('DOCS').length, 0, 'aucun document après fermeture du dernier');
assert.ok(!$('#empty').hidden, 'accueil vide après fermeture du dernier document');
// Clonage par chevauchement : le vecteur et chaque fragment se choisissent de la même façon,
// par une zone sur leur plasmide. « Tout sauf <élément> » doit donner un vecteur amputé de cet
// élément, et deux fragments doivent s'enchaîner dans l'ordre donné.
{ const base = ev('demoPlasmid')(); ev('addDoc')(base); await tick();
  const donA = ev('demoPlasmid')(); donA.name = 'donneur-A'; ev('addDoc')(donA); await tick();
  const donB = ev('demoPlasmid')(); donB.name = 'donneur-B'; ev('addDoc')(donB); await tick();
  const DOCS = ev('DOCS'), v = DOCS.at(-3), dA = DOCS.at(-2), dB = DOCS.at(-1), L = v.seq.length, TS = ev('TS');
  const f = v.features.find(x => x.len > 200 && x.len < L / 2);
  assert.ok(f, 'élément de test introuvable dans le plasmide de démonstration');
  TS.cl_m = 'gib'; TS.gb_v = v.id; TS.gb_open = 'pcr'; TS.gb_zdoc = v.id;
  // tout sauf l'élément : la zone du vecteur est son complément, elle passe par l'origine
  TS.gb_z1 = String((f.start + f.len) % L + 1); TS.gb_z2 = String((f.start - 1 + L) % L + 1);
  TS.gb_parts = [{ doc: dA.id, r: 'zone', i1: '1', i2: '300', flip: '0' },
                 { doc: dB.id, r: 'zone', i1: '500', i2: '900', flip: '1' }];
  const cut = ev('gibCut')(v), regs = TS.gb_parts.map(ev('gibReg'));
  assert.equal(cut.blen, L - f.len, 'zone du vecteur = tout sauf l’élément');
  assert.equal(cut.drop, f.len, 'ce qui n’est pas amplifié');
  assert.equal(regs.map(r => r.len).join('+'), '300+401', 'zones des deux fragments');
  assert.equal(regs[1].flip, true, 'le deuxième fragment est antisens');
  const g = ev('gibsonMulti')(v, cut.a, cut.b, regs, { ovMin: 20, ovMax: 30, tm: 60, pcr: true });
  assert.equal(g.seq.length, L - f.len + 300 + 401, 'longueur du construit');
  assert.equal(g.junctions.length, 3, 'trois jonctions pour deux fragments');
  assert.equal(g.primers.map(x => x.name).join(' · '),
    'Vecteur F · Vecteur R · Fragment 1 F · Fragment 1 R · Fragment 2 F · Fragment 2 R');
  assert.ok(!g.seq.includes(ev('region')(v.seq, f.start, f.len).slice(0, 60)), 'élément retiré');
  // les trois zones de l'outil, et le montage qui les résume
  for (const t of ['mont', 'amor', 'prod']) { TS.cl_tab = t; const h = ev('cloneOut')();
    assert.ok(h.length > 40, `la zone ${t} est vide`);
    if (t === 'mont') assert.ok(h.includes('class="asm"'), 'le montage montre l’ordre des pièces');
    if (t === 'amor') assert.ok(/Fragment 2 R/.test(h), 'les amorces des deux fragments');
    if (t === 'prod') assert.ok(/gib-make/.test(h), 'le bouton de création est dans le produit'); }
  TS.cl_tab = 'mont';
  // la carte de choix se dessine pour le vecteur comme pour un fragment
  for (const [d, p1, p2] of [[v, 400, 2000], [dA, 1, 300]]) {
    const svg = ev('zoneInner')(d, p1, p2);
    assert.ok(svg.includes('var(--accent)'), 'carte : zone en clair');
    assert.match(svg, /opacity="0?\.22"/, 'carte : ce qui est hors zone est estompé');
  }
  TS.gb_parts = null;
  while (ev('DOCS').length) { await click($('.dtab.on [data-close]')); await tick(20); }
  console.log(' clonage ok : vecteur', L - f.len, 'pb (tout sauf', f.name + '), 2 fragments, 3 jonctions'); }

// Ligation ordonnée : vecteur EcoRI–HindIII, pièce 1 EcoRI–BamHI, pièce 2 BamHI–HindIII.
// Les trois jonctions doivent fermer, et l'ordre des pièces être celui des lignes.
{ const d = ev('demoPlasmid')(); ev('addDoc')(d); await tick();
  const doc = ev('DOCS').at(-1), TS = ev('TS');
  const idx = n => { const E = doc.sites.find(e => e.name === n); return E && `${n}|${E.sites.findIndex(x => x.cut != null)}` };
  const a1 = idx('EcoRI'), h = idx('HindIII'), bm = idx('BamHI');
  assert.ok(a1 && h && bm, 'EcoRI, HindIII et BamHI présents dans le plasmide de démonstration');
  TS.cl_m = 'rc'; TS.rc_v = doc.id; TS.rc_va = a1; TS.rc_vb = h;
  TS.rc_parts = [{ doc: doc.id, a: a1, b: bm, k: null, or: 'auto' },
                 { doc: doc.id, a: bm, b: h, k: null, or: 'auto' }];
  ev('renderTool')(); await tick();
  const c = ev('rcChain')();
  assert.ok(c.ok, 'les trois jonctions ferment');
  assert.equal(c.P.junctions.length, 3, 'trois jonctions pour deux pièces');
  assert.equal(c.P.seq.length, c.V.seq.length + c.parts.reduce((s, x) => s + x.F.seq.length, 0), 'longueur du construit');
  assert.equal(c.parts.length, 2);
  // les trois zones de la méthode
  for (const t of ['mont', 'amor', 'prod']) { TS.cl_tab = t; const html = ev('cloneOut')();
    assert.ok(html.length > 30, `la zone ${t} est vide`);
    if (t === 'mont') assert.ok(html.includes('class="asm"'), 'le montage montre l’ordre des pièces');
    if (t === 'prod') assert.ok(/rc-make/.test(html), 'le bouton de création est dans le produit'); }
  TS.cl_tab = 'amor';
  // une pièce forcée dans le mauvais sens casse une jonction
  TS.rc_parts[0].or = 'rev';
  assert.ok(!ev('rcChain')().ok, 'orientation imposée incompatible : signalée');
  TS.rc_parts = null;
  while (ev('DOCS').length) { await click($('.dtab.on [data-close]')); await tick(20); }
  console.log(' ligation ordonnée ok :', c.parts.length, 'pièces,', c.P.junctions.length, 'jonctions fermées'); }

// La méthylation Dam/Dcm, vue de l'interface : la provenance de l'ADN décide des coupures.
{ const rem = 'ACTTGCAATGCCAGTTACGCATGGTTCAGCATTGCCAAGTGCATGTCAACGTTGCAATCGTTACGCAAGTTGCCAATGCTTAGCCAAGTTGCAACGTTAG';
  const seq = rem + 'ATCGATC' + rem + 'TCTAGATC' + rem + 'CCAGGCCT' + rem + 'AGGCCTAA' + rem;
  ev('addDoc')({ name: 'pMethyl', seq, circular: true, features: [], primers: [] }); await tick(60);
  await click($('[data-view="enz"]')); await tick(60);
  assert.ok($('#methsrc'), 'le tableau des enzymes dit d’où vient l’ADN');
  assert.equal(ev('S').meth, 'dam+dcm+', 'souche de clonage par défaut');

  const sites = n => ev('S').sites.find(e => e.name === n).sites;
  const bloqués = n => sites(n).filter(s => s.blk).length;
  assert.equal(bloqués('ClaI'), 1, 'ClaI bloquée dans ATCGATC');
  assert.equal(bloqués('XbaI'), 1, 'XbaI bloquée dans TCTAGATC');
  assert.equal(bloqués('StuI'), 1, 'un seul des deux sites StuI chevauche un CCWGG');
  assert.ok($('.methwarn'), 'l’avertissement est affiché');

  // La digestion ne compte que les sites qui coupent vraiment.
  await check($('[data-dg="ClaI"]'), true); await tick(40);
  assert.match($('#digest').textContent, /pas coupé/, 'la digestion explique le site perdu');
  assert.ok(!/\d/.test($('#digest .frags')?.textContent || '') || $$('#digest .frags li').length <= 1,
    'aucun fragment : la seule coupure ClaI est bloquée');

  // ADN nu : plus de marque, tout coupe.
  await setv($('#methsrc'), 'nue', 'change'); await tick(80);
  assert.equal(ev('S').meth, 'nue');
  assert.equal(bloqués('ClaI'), 0, 'un produit de PCR n’est pas méthylé');
  assert.ok(!$('.methwarn'), 'plus d’avertissement sur un ADN nu');
  assert.equal($$('#digest .frags li').length, 1, 'ClaI coupe une fois : le plasmide est linéarisé');

  await setv($('#methsrc'), 'dam-dcm-', 'change'); await tick(60);
  assert.equal(bloqués('XbaI'), 0, 'souche dam− dcm− : rien n’est marqué');
  while (ev('DOCS').length) { await click($('.dtab.on [data-close]')); await tick(20); }
  console.log(' méthylation ok : sites bloqués signalés et retirés de la digestion'); }

// La bibliothèque d'amorces du laboratoire : lue une fois, posée d'un clic, vérifiée.
{ ev('addDoc')(ev('demoPlasmid')()); await tick();
  const doc = ev('S'), f = ev('region')(doc.seq, 300, 22), r = ev('revcomp')(ev('region')(doc.seq, 1100, 22));
  await impTool('pr');
  assert.ok($('#prtxt'), 'l’onglet Amorces est là');
  assert.match($('#toolout').textContent, /Biblioth\u00e8que vide/, 'et il le dit quand elle est vide');

  // Collée telle qu'elle sort d'un tableur : nom, séquence, note.
  $('#prtxt').value = `LabF;${f};stock A3\nLabR;${r};stock A4\nAilleurs;TTTTTTTTTTTTTTTTTTTTTT;ne s’hybride pas ici`;
  await click($('[data-act="pr-imp"]')); await tick(60);
  assert.equal(ev('prLib')().length, 3, 'trois amorces lues');
  assert.equal(ev('prLib')()[0].desc, 'stock A3', 'la note est gardée');
  assert.match($('#toolout').textContent, /LabF/, 'la bibliothèque est affichée');

  // Ce que le logiciel sait dire d'avance : laquelle se pose, laquelle ne se pose pas.
  const bouton = i => $$(`[data-act="pr-place"][data-pri="${i}"]`)[0];
  assert.ok(!bouton(0).disabled, 'LabF trouve son site');
  assert.ok(bouton(2).disabled, 'une amorce étrangère au plasmide ne se pose pas');

  const n0 = ev('S').primers.length;
  await click(bouton(0)); await tick(60);
  assert.equal(ev('S').primers.length, n0 + 1, 'l’amorce est posée sur le document');
  const pose = ev('S').primers.at(-1);
  assert.equal(pose.name, 'LabF'); assert.equal(pose.start, 300); assert.equal(pose.dir, 1);
  await click(bouton(0)); await tick(60);
  assert.equal(ev('S').primers.length, n0 + 1, 'poser deux fois ne duplique pas');

  // L'amorce antisens se pose sur le brin −, à sa vraie position.
  await click(bouton(1)); await tick(60);
  const rev = ev('S').primers.at(-1);
  assert.equal(rev.dir, -1, 'brin −'); assert.equal(rev.start, 1100);

  // Reprendre les amorces d'un document, et retirer une entrée.
  await click($('[data-act="pr-fromdoc"]')); await tick(60);
  assert.ok(ev('prLib')().length > 3, 'les amorces du document rejoignent la bibliothèque');
  const avant = ev('prLib')().length;
  await click($('[data-act="pr-del"][data-pri="2"]')); await tick(60);
  assert.equal(ev('prLib')().length, avant - 1, 'une entrée se retire');

  // La recherche filtre sur le nom, la séquence et la note.
  await setv($('#pr-q'), 'LabF'); await tick(60);
  assert.match($('#toolout').textContent, /LabF/);
  assert.ok(!/LabR/.test($('#toolout').textContent), 'le reste est masqué');
  await setv($('#pr-q'), '');

  await click($('[data-act="pr-clear"]')); await click($('[data-act="pr-clear"]')); await tick(60);
  assert.equal(ev('prLib')().length, 0, 'la bibliothèque se vide');
  await click($('[data-act="tool-close"][data-k="bank"]'));
  while (ev('DOCS').length) { await click($('.dtab.on [data-close]')); await tick(20); }
  console.log(' biblioth\u00e8que d\u2019amorces ok : lecture, pose v\u00e9rifi\u00e9e, recherche'); }

// Deux familles d'outils : les ateliers prennent un onglet de travail, les dialogues un tiroir.
// Fermer un dialogue doit rendre la main a l'atelier qui etait devant, sans le perdre.
{ ev('addDoc')(ev('demoPlasmid')()); await tick();
  await cloneTool('gib');
  assert.equal(ev('TAB'), 'tool', 'le clonage ouvre un onglet de travail');
  assert.equal(ev('FRONT'), 'clone', 'et c\u2019est lui qui est devant');
  assert.ok($('#tool').hidden, 'pas de tiroir pour un atelier');
  assert.ok($('#doctabs .dtab.work.on'), 'sa pastille est dans la barre des plasmides');

  await click($('[data-tool="prefs"]'), 'bouton R\u00e9glages');
  assert.equal(ev('TOOL'), 'prefs'); assert.ok(!$('#tool').hidden, 'un dialogue ouvre un tiroir');
  await click($('[data-act="closetool"]'), 'fermer le dialogue');
  assert.equal(ev('TOOL'), 'clone', 'le clonage reprend la main');
  assert.ok($('#tool').hidden && !$('#tool').innerHTML, 'le tiroir est vid\u00e9');
  assert.ok($('#v-tool .wleft') && $('#v-tool .wright #toolout'), 'l\u2019atelier est toujours l\u00e0');

  await click($('.toolbar [data-tool="gel"]'), 'bouton Gel');
  assert.equal(ev('FRONT'), 'gel', 'le gel passe devant');
  assert.equal([...ev('WORK')].join(','), 'clone,gel', 'deux ateliers ouverts \u00e0 la fois');
  await click($('[data-act="tool-close"][data-k="gel"]'), 'fermer le gel');
  assert.equal(ev('FRONT'), 'clone', 'le clonage revient devant');
  await click($('[data-act="tool-close"][data-k="clone"]'), 'fermer le clonage');
  assert.equal(ev('TAB'), 'map', 'le dernier onglet ferm\u00e9 ram\u00e8ne \u00e0 la carte');

  // le journal garde ce que les notifications br\u00e8ves ont dit
  const n = ev('JOURNAL').length;
  ev('toast')('message de contr\u00f4le');
  assert.equal(ev('JOURNAL').length, n + 1, 'le message est consign\u00e9');
  await click($('[data-act="journal"]'), 'bouton Messages');
  assert.ok(!$('#journal').hidden, 'le journal s\u2019ouvre');
  assert.match($('#jlist').textContent, /message de contr\u00f4le/, 'il montre le dernier message');
  await click($('[data-act="journal-clear"]'), 'effacer');
  assert.equal(ev('JOURNAL').length, 0, 'le journal se vide');
  await click($('[data-act="journal"]'));

  while (ev('DOCS').length) { await click($('.dtab.on [data-close]')); await tick(20); }
  console.log(' onglets d\u2019outils et journal ok'); }

// L'encre posée sur la couleur d'un élément doit être la plus contrastée des deux, partout
// dans l'espace des couleurs : le vert vif de la GFP recevait du blanc, à 1,4:1.
{ const lum = ev('lumOf'), ink = ev('ink'), LD = lum('#1b2329');
  const R = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  let n = 0, mauvais = [];
  for (let r = 0; r < 256; r += 5) for (let g = 0; g < 256; g += 5) for (let b = 0; b < 256; b += 5) {
    const c = '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join(''), L = lum(c);
    const rd = R(L, LD), rw = R(L, 1), choisi = ink(c) === '#1b2329' ? rd : rw;
    n++; if (choisi < Math.max(rd, rw) - 1e-9) mauvais.push(c);
  }
  assert.equal(mauvais.length, 0, `encre : ${mauvais.length}/${n} couleurs mal encrées (${mauvais.slice(0, 3).join(', ')})`);
  assert.ok(R(lum('#00ff00'), lum(ink('#00ff00'))) > 10, 'vert vif : étiquette lisible');
  console.log(' encre ok :', n, 'couleurs, toutes à l’encre la plus contrastée'); }

if (errors.length) { console.error(errors.join('\n---\n')); process.exit(1); }
console.log('interface ok,', ev('DOCS').length, 'documents ouverts');
