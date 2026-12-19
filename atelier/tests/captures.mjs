// Refait toutes les captures du manuel : node captures.mjs  (depuis tests/)
// Pilote le Chromium installé sur la machine, ouvre index.html en fichier local, met en scène deux
// plasmides de démonstration, puis photographie chaque vue et chaque outil dans docs/images/.
// À relancer après toute modification de l'interface : le manuel ne doit pas vieillir en silence.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const racine = path.join(here, '..');
const sortie = path.join(racine, 'docs', 'images');
const CHROME = ['/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/chromium', '/usr/bin/google-chrome'].find(p => fs.existsSync(p));
if (!CHROME) { console.error('Aucun navigateur trouvé (Chromium ou Chrome).'); process.exit(1) }
fs.mkdirSync(sortie, { recursive: true });

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--allow-file-access-from-files', '--force-color-profile=srgb'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1.5 });
page.on('pageerror', e => { console.error('Erreur JavaScript dans la page :', e.message); process.exitCode = 1 });
await page.goto('file://' + path.join(racine, 'index.html'), { waitUntil: 'load' });

// Deux documents : le plasmide de démonstration, et une copie mutée pour les comparaisons
await page.evaluate(() => {
  document.documentElement.dataset.theme = 'light';
  const d = demoPlasmid(); addDoc(d);
  const m = { ...demoPlasmid(), name: 'pDemo-1 clone 7' };
  m.seq = m.seq.slice(0, 1200) + (m.seq[1200] === 'G' ? 'A' : 'G') + m.seq.slice(1201, 2400) + m.seq.slice(2430);
  addDoc(m); activate(DOCS[0]);
});
const pause = ms => new Promise(r => setTimeout(r, ms));
await pause(800);

const prises = [];
const prise = async (nom, zone = null) => {
  const cible = zone ? await page.$(zone) : page;
  if (!cible) throw new Error(`capture ${nom} : ${zone} absent`);
  await cible.screenshot({ path: path.join(sortie, nom + '.png') });
  prises.push(`${nom} (${Math.round(fs.statSync(path.join(sortie, nom + '.png')).size / 1024)} ko)`);
};
const clic = async (sel, attente = 450) => { await page.click(sel); await pause(attente) };
const vue = v => clic(`#viewtabs [data-view="${v}"]`, 600);
const outil = t => clic(`.toolbar [data-tool="${t}"]`, 700);
const fermer = async () => { const b = await page.$('#tool [data-act="closetool"]')
    || await page.$('#doctabs .dtab.work [data-act="tool-close"]');
  if (b) { await b.click(); await pause(300) } };
const etat = f => page.evaluate(f).then(() => pause(500));

// ---------- les huit vues ----------
await vue('map'); await prise('vue-carte');
await etat(() => { const f = S.features.find(x => x.type === 'CDS') || S.features[2]; select(f.start, f.len, f.name, 'f') });
await prise('vue-carte-selection');
await vue('seq'); await prise('vue-sequence');
await vue('split'); await prise('vue-carte-sequence');
await vue('enz'); await prise('vue-enzymes');
await vue('feat'); await prise('vue-elements');
await vue('primers'); await prise('vue-amorces');
await vue('orf'); await prise('vue-orf');
await vue('hist'); await prise('vue-historique');
await vue('map');

// ---------- les neuf outils de la barre ----------
await outil('gen'); await prise('outil-codons', '#v-tool'); await fermer();
await outil('bank'); await prise('outil-banque', '#v-tool'); await fermer();
await outil('gel'); await prise('outil-gel', '#v-tool'); await fermer();

// PCR : deux amorces prises dans le plasmide, pour que le produit s'affiche
await outil('pcr');
await page.evaluate(() => {
  const f = S.seq.slice(300, 322), r = revcomp(S.seq.slice(1100, 1122));
  const mets = (sel, v) => { const e = document.querySelector(sel); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })) };
  mets('#pcr-f', f); mets('#pcr-r', r);
});
await pause(700); await prise('outil-pcr', '#v-tool'); await fermer();

await outil('mix'); await prise('outil-melanges', '#v-tool'); await fermer();

// Clonage : une capture par méthode
await outil('clone');
for (const [m, nom] of [['rc', 'clonage-restriction'], ['gib', 'clonage-gibson'], ['gg', 'clonage-golden-gate'],
  ['gw', 'clonage-gateway'], ['ta', 'clonage-ta-topo']]) {
  await page.evaluate(v => { const e = document.querySelector(`input[name="cl_m"][value="${v}"]`); e.checked = true; e.dispatchEvent(new Event('change', { bubbles: true })) }, m);
  await pause(900); await prise(nom, '#v-tool');
}
// le clonage est un onglet de travail : on le ferme par sa croix
await fermer();

await outil('cr'); await prise('outil-crispr', '#v-tool'); await fermer();

// Mutagenèse : il faut d'abord choisir un codon dans un CDS
await etat(() => { const f = S.features.find(x => x.type === 'CDS'); select(f.start + 30, 3, 'codon 11', 'c') });
await outil('mut');
await page.evaluate(() => {
  const e = document.querySelector('#mu-x');
  if (e) { e.value = 'GAA'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })) }
});
await pause(800); await prise('outil-mutagenese', '#v-tool'); await fermer();

// Alignement : le clone 7 comparé au plasmide d'origine
await outil('aln');
await page.evaluate(() => {
  const c = [...document.querySelectorAll('#v-tool input[type=checkbox]')].find(x => /clone 7/.test(x.closest('label')?.textContent || ''));
  if (c) { c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })) }
});
await pause(400);
await clic('#v-tool [data-act="aln-run"]', 1500);
await prise('outil-alignement', '#v-tool');
await page.evaluate(() => { const r = document.querySelector('#toolout [data-act="aln-pick"]'); r && r.click() });
await pause(700); await prise('alignement-detail', '#v-tool');
await fermer();

// ---------- enregistrer, exporter, réglages, écriture ----------
await clic('#quicktools [data-act="save-menu"],#quicktools [data-tool="save-menu"]', 500);
const menu = await page.$('#ctx:not([hidden])'); if (menu) await prise('menu-enregistrer', '#ctx');
await page.keyboard.press('Escape'); await pause(300);
await clic('#quicktools [data-act="exp"],#quicktools [data-tool="exp"]', 700); await prise('outil-exporter', '#tool'); await fermer();
await clic('#quicktools [data-act="prefs"],#quicktools [data-tool="prefs"]', 700); await prise('outil-reglages', '#tool'); await fermer();
// le menu « + » n'est pas toujours cliquable sans vraie souris : on ne fait pas échouer la série pour ça
try {
const plus = await page.$('#addbtn'); if (plus) {
  await plus.click(); await pause(500);
  const menu = await page.$('#addmenu'); if (menu) await prise('menu-nouveau', '#addmenu');
  for (const b of await page.$$('#addmenu button, #addmenu [role=menuitem]')) {
    const t = await page.evaluate(e => e.textContent, b);
    if (/crire/i.test(t)) { await b.click(); await pause(800); await prise('outil-ecrire', '#tool'); await fermer(); break }
  }
}
} catch (e) { console.warn('menu « + » non capturé :', e.message) }

// ---------- panneaux de la barre latérale ----------
for (const [r, nom] of [['showEnz', 'panneau-enzymes'], ['orf', 'panneau-orf'], ['showFeat', 'panneau-elements']]) {
  const b = await page.$(`#rail [data-rail="${r}"]`);
  if (!b) continue;
  await b.click(); await pause(450);
  const pop = await page.$('#ctx:not([hidden])');
  if (pop) await prise(nom, '#ctx');
  await page.keyboard.press('Escape'); await pause(250);
}

// ---------- recherche dans la barre d'outils ----------
const q = await page.$('.search input');
if (q) {
  await q.click(); await page.keyboard.type('GAATTC');
  await pause(900); await prise('recherche');
  await page.evaluate(() => { const e = document.querySelector('.search input'); e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })) });
}

console.log(`${prises.length} captures dans docs/images :`);
for (const p of prises) console.log('  ' + p);
await browser.close();
