// Ouvre chaque vue et chaque outil en anglais, et relève tout texte resté en français.
// La règle : un utilisateur qui choisit l'anglais ne doit plus voir un mot de français.
import fs from 'node:fs'; import { JSDOM, VirtualConsole } from 'jsdom';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const vc = new VirtualConsole();
vc.on('jsdomError', () => {});
const dom = new JSDOM(html, {
  runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(w) {
    w.TextDecoder = TextDecoder; w.Element.prototype.scrollIntoView = () => {}; w.ResizeObserver = class { observe() {} };
    Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: async t => { w.__clip = t } } });
    w.document.elementFromPoint = () => null;
  }
});
const w = dom.window, $ = s => w.document.querySelector(s), $$ = s => [...w.document.querySelectorAll(s)], ev = x => w.eval(x);
const tick = (ms = 40) => new Promise(r => setTimeout(r, ms));
const P = () => (ev('TAB') === 'tool' && ev('FRONT')) ? '#v-tool' : '#tool';
const TQA = sel => $$(P() + ' ' + sel);
const click = async el => { if (!el) return; el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await tick(); };

// Mots et signes qui ne s'écrivent pas ainsi en anglais : c'est ce qui trahit une chaîne oubliée.
const FR = /(^|[\s(«"'’])(le|la|les|des|une|un|du|de|d’|l’|au|aux|et|ou|ne|pas|plus|sur|dans|avec|pour|par|sans|son|sa|ses|leur|ce|cette|ces|qui|que|dont|vous|votre|vos|est|sont|ont|peut|peuvent|doit|doivent|fait|font|chaque|tout|toute|toutes|tous|même|ici|alors|donc|puis|entre|selon|vers|depuis|afin|quand|si|aucun|aucune|déjà|encore|trop|moins|autre|autres|bien|très)([\s,.;:!?)»"'’]|$)/i;
const ACC = /[àâäçéèêëîïôöùûüÿœ]/i;
const MOTS = /(^|[\s(«"'’·—-])(vecteur|vecteurs|produit|produits|plasmide|plasmides|ouverture|coupure|coupures|chevauchement|chevauchements|amorce|amorces|séquence|séquences|carte|outil|outils|jonction|jonctions|donneur|squelette|méthode|banque|mélanges|historique|réglages|élément|éléments|annuler|rétablir|couper|copier|insérer|inverser|origine|enregistrer|exporter|ouvrir|fermer|choisir|prendre|amont|aval|aucun|aucune)([\s,.;:!?)»"'’·—-]|$)/i;
const SKIP = /^[\s\d.,;:%°·—–+()\[\]/×≈…'’"«»ACGTUacgtu5′3→←↑↓-]*$/;
const vus = new Map();
// Les noms que porte le document (éléments, amorces, titre) sont des données, pas de l'interface :
// on les met de côté pour ne garder que ce que l'application écrit elle-même.
const noms = () => { const d = ev('S'); if (!d) return [];
  return [d.name, ...d.features.map(f => f.name), ...d.primers.map(x => x.name)].filter(Boolean); };
// Les noms de marqueurs de taille sont des produits du commerce, pas des phrases : « Plus »
// n'y est pas du français.
const PRODUITS = /^(· )?(Atelier Plasmide|GeneRuler|NEB|Quick-Load|Lambda|PhiX)\b/;
const sansNoms = t => noms().reduce((x, n) => n.length > 3 ? x.split(n).join(' ').split(n.slice(0, 8)).join(' ') : x, t);
const estDonnee = t => PRODUITS.test(t);
function releve(ou) {
  for (const root of $$('body > *')) {
    const wk = w.document.createTreeWalker(root, 4);
    let n;
    while ((n = wk.nextNode())) {
      const p = n.parentElement;
      if (!p || p.closest('script,style,pre,.mono,.pseq,.aln')) continue;
      const t = n.nodeValue.trim().replace(/\bet al\./g, 'and others');
      if (!t || SKIP.test(t)) continue;
      if (estDonnee(t)) continue;
      const u = sansNoms(t);
      if (!FR.test(u) && !ACC.test(u) && !MOTS.test(u)) continue;
      if (!vus.has(t)) vus.set(t, ou);
    }
  }
  for (const e of $$('[title],[aria-label],[placeholder]')) {
    for (const a of ['title', 'aria-label', 'placeholder']) {
      const t = (e.getAttribute(a) || '').trim().replace(/\bet al\./g, 'and others');
      if (!t || SKIP.test(t)) continue;
      if (estDonnee(t)) continue;
      const u = sansNoms(t);
      if (!FR.test(u) && !ACC.test(u) && !MOTS.test(u)) continue;
      if (!vus.has(t)) vus.set(t, ou + ' [' + a + ']');
    }
  }
}

await tick(300);
ev('PREF').lang = 'en';
ev('addDoc')(ev('demoPlasmid')());
await tick(200);
ev('trAll')();
await tick();

for (const v of ['map', 'seq', 'split', 'enz', 'feat', 'primers', 'orf', 'hist']) {
  await click($(`[data-view="${v}"]`)); await tick(120); releve('vue ' + v);
}
await click($('[data-view="map"]'));
for (const t of ['gen', 'bank', 'gel', 'pcr', 'mut', 'aln', 'cr', 'mix', 'clone', 'exp', 'prefs', 'new']) {
  await click($(`[data-tool="${t}"]`)); await tick(200);
  for (const d of $$('details')) d.open = true;
  ev('trAll')(); await tick(80);
  releve('outil ' + t);
  // chaque mode d'un outil montre un panneau different : on les ouvre tous
  for (const r of TQA('input[type=radio]')) {
    if (r.checked) continue;
    r.checked = true; r.dispatchEvent(new w.Event('change', { bubbles: true })); await tick(150);
    for (const d of $$('details')) d.open = true;
    ev('trAll')(); await tick(60); releve('outil ' + t);
  }
  for (const sel of TQA('select[data-k]')) {
    for (const v of [...sel.options].map(o => o.value)) {
      if (sel.value === v) continue;
      sel.value = v; sel.dispatchEvent(new w.Event('change', { bubbles: true })); await tick(120);
      for (const d of $$('details')) d.open = true;
      ev('trAll')(); await tick(40); releve('outil ' + t);
    }
  }
  const x = $('#tool [data-act="closetool"]') || $('#doctabs .dtab.work [data-act="tool-close"]');
  await click(x); await tick(80);
}
const out = [...vus].map(([t, ou]) => `${ou}\t${t.replace(/\s+/g, ' ')}`);
fs.writeFileSync(new URL('./.langue.txt', import.meta.url), out.join('\n') + '\n');
console.log(`${out.length} textes encore en français`);
