// Fait tourner tests/banc.html dans un vrai Chromium et rapporte les mesures.
//   node tests/banc.mjs
// Sort en erreur si une mesure échoue. C'est le test qui tombe si le socle casse :
// un écouteur de délégation qui repart sur document, le thème qui ne traverse plus,
// la carte qui ne se dessine plus dans le shadow root.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const racine = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

// puppeteer-core est installé avec les tests de l'Atelier, dans atelier/tests :
// on l'emprunte plutôt que d'ajouter un node_modules de plus.
const dep = path.join(racine, 'atelier', 'tests', 'package.json');
if (!fs.existsSync(dep)) { console.log('banc : ignoré (atelier/tests absent)'); process.exit(0) }
let puppeteer;
try { puppeteer = (await createRequire(dep)('puppeteer-core')) } catch { }
if (!puppeteer) {
  console.log('banc : ignoré (puppeteer-core introuvable — lancez npm install dans atelier/tests)');
  process.exit(0);
}

const CHROME = ['/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/chromium', '/usr/bin/google-chrome'].find(p => fs.existsSync(p));
if (!CHROME) { console.log('banc : ignoré (aucun navigateur installé)'); process.exit(0) }
if (!fs.existsSync(path.join(racine, 'dist/main.js'))) {
  console.error('dist/main.js absent : lancez d\'abord node scripts/construire.mjs');
  process.exit(1);
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--allow-file-access-from-files'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
const erreurs = [];
page.on('pageerror', e => erreurs.push(e.message));
page.on('console', m => { if (m.type() === 'error') erreurs.push('console: ' + m.text()) });

await page.goto('file://' + path.join(racine, 'tests/banc.html'), { waitUntil: 'load' });
await page.waitForFunction('window.RESULTATS', { timeout: 180000 });
const r = await page.evaluate(() => ({ ...window.RESULTATS, pose: window.POSE_ATELIER, fr: window.FR_VUE, barre: window.BARRE }));
if (process.argv.includes('--fr')) console.log((r.fr || []).join('\n') + '\nBARRE : ' + (r.barre || ''));
await browser.close();

console.log(r.lignes.join('\n'));
console.log('');
console.log('écouteurs posés sur la racine du shadow :', r.pose.racine.length);
console.log('  ', [...new Set(r.pose.racine)].sort().join(' '));
console.log('écouteurs restés sur document :', r.pose.document.length);
console.log('  ', [...new Set(r.pose.document)].sort().join(' '));
console.log('écouteurs restés sur window :', r.pose.fenetre.length);
console.log('  ', [...new Set(r.pose.fenetre)].sort().join(' '));
const compte = l => Object.entries(l.reduce((o, t) => (o[t] = (o[t] || 0) + 1, o), {}))
  .sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ×${n}`).join(', ');
console.log('\ndétail — racine :', compte(r.pose.racine));
console.log('détail — document :', compte(r.pose.document));
console.log('détail — window :', compte(r.pose.fenetre));

if (erreurs.length) { console.error('\nerreurs de page :\n  ' + erreurs.join('\n  ')) }
if (r.echecs || erreurs.length) { console.error(`\nbanc : ${r.echecs} échec(s), ${erreurs.length} erreur(s) de page`); process.exit(1) }
console.log(`\nbanc : ${r.lignes.length}/${r.lignes.length}`);
