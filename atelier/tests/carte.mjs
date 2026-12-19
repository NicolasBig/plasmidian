// Mise en page de la carte : aucune étiquette ne doit en recouvrir une autre.
// jsdom ne sait pas mesurer du texte, ce contrôle demande donc un vrai navigateur ; sans Chromium
// ni Chrome sur la machine, il s'annonce ignoré plutôt que d'échouer.
//   node carte.mjs [plasmide.dna …]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const racine = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = ['/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/chromium', '/usr/bin/google-chrome'].find(p => fs.existsSync(p));
if (!CHROME) { console.log('carte : ignoré (aucun navigateur installé)'); process.exit(0) }

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--allow-file-access-from-files'] });
const page = await browser.newPage();
const erreurs = [];
page.on('pageerror', e => erreurs.push(e.message));

// Recouvrements entre les textes de la carte, mesurés tels qu'ils sont réellement rendus.
const recouvrements = () => page.evaluate(() => {
  // Un nom écrit le long d'un arc (textPath) a un rectangle englobant énorme alors qu'il suit la
  // courbe : il est par construction dans sa bande, on ne le compare pas aux étiquettes droites.
  const t = [...document.querySelectorAll('#map text')].filter(e => !e.querySelector('textPath')).map(e => {
    const r = e.getBoundingClientRect();
    return { txt: e.textContent.slice(0, 24), x: r.x, y: r.y, w: r.width, h: r.height };
  }).filter(b => b.w > 0 && b.h > 0);
  const out = [];
  for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) {
    const a = t[i], b = t[j];
    // une marge d'un pixel : deux étiquettes qui se frôlent restent lisibles
    if (a.x + 1 < b.x + b.w && b.x + 1 < a.x + a.w && a.y + 1 < b.y + b.h && b.y + 1 < a.y + a.h)
      out.push(`« ${a.txt} » et « ${b.txt} »`);
  }
  return { n: t.length, out };
});

const prepare = async (fichier, { vue, enzymes = true, circulaire }) => {
  await page.goto('file://' + path.join(racine, 'index.html'), { waitUntil: 'load' });
  if (fichier) { await (await page.$('#file')).uploadFile(fichier); await new Promise(r => setTimeout(r, 2200)) }
  else { await page.evaluate(() => addDoc(demoPlasmid())); await new Promise(r => setTimeout(r, 700)) }
  await page.evaluate(([v, e, c]) => {
    S.mapView = v; VIEW.showEnz = e; S.enzCounts = new Set(['1', '2', '3']);
    if (c != null) S.circular = c;
    renderAll();
  }, [vue, enzymes, circulaire]);
  await new Promise(r => setTimeout(r, 700));
};

const fichiers = process.argv.slice(2).filter(f => fs.existsSync(f));
let cas = 0;
for (const fichier of [null, ...fichiers]) {
  const nom = fichier ? path.basename(fichier) : 'plasmide de démonstration';
  for (const [larg, haut] of [[1440, 900], [760, 700], [2200, 1100]]) {
    await page.setViewport({ width: larg, height: haut, deviceScaleFactor: 1 });
    for (const vue of ['lin', 'circ']) {
      await prepare(fichier, { vue });
      const { n, out } = await recouvrements();
      assert.ok(n > 3, `${nom} ${vue} ${larg}px : la carte ne porte que ${n} textes`);
      assert.equal(out.length, 0, `${nom}, carte ${vue === 'lin' ? 'linéaire' : 'circulaire'}, fenêtre ${larg} px : ${out.length} recouvrement(s) — ${out.slice(0, 3).join(' ; ')}`);
      cas++;
    }
  }
  // document linéaire, et carte sans enzymes
  await page.setViewport({ width: 1200, height: 800, deviceScaleFactor: 1 });
  await prepare(fichier, { vue: 'lin', circulaire: false });
  assert.equal((await recouvrements()).out.length, 0, `${nom} ouvert comme linéaire : recouvrement`);
  await prepare(fichier, { vue: 'lin', enzymes: false });
  assert.equal((await recouvrements()).out.length, 0, `${nom} sans enzymes : recouvrement`);
  cas += 2;
}
// Vue séquence : aucune étiquette (enzyme, amorce, guide) ne doit sortir de sa ligne.
for (const fichier of [null, ...fichiers]) {
  const nom = fichier ? path.basename(fichier) : 'plasmide de démonstration';
  for (const larg of [1000, 760]) {
    await page.setViewport({ width: larg, height: 820, deviceScaleFactor: 1 });
    await prepare(fichier, { vue: 'lin' });
    await page.evaluate(() => { TAB = 'seq'; S.enzCounts = new Set(['1', '2', '3', '4']); VIEW.showEnz = true; renderViewTabs(); renderView() });
    await new Promise(r => setTimeout(r, 900));
    const d = await page.evaluate(() => {
      const out = [];
      for (const st of document.querySelectorAll('#seq .st')) {
        const b = st.getBoundingClientRect();
        for (const el of st.querySelectorAll('.ez,.pnm')) {
          const r = el.getBoundingClientRect(), dep = Math.max(r.right - b.right, b.left - r.left);
          if (dep > 1) out.push(`« ${el.textContent.trim()} » dépasse de ${dep.toFixed(1)} px`);
        }
      }
      return out;
    });
    assert.equal(d.length, 0, `${nom}, vue séquence, fenêtre ${larg} px : ${d.length} étiquette(s) hors ligne — ${d.slice(0, 3).join(' ; ')}`);
    cas++;
  }
}

// Barre d'outils : aucun bouton ne doit sortir de la fenêtre, même étroite.
for (const larg of [1440, 900, 760]) {
  await page.setViewport({ width: larg, height: 760, deviceScaleFactor: 1 });
  await new Promise(r => setTimeout(r, 400));
  const t = await page.evaluate(() => {
    const b = [...document.querySelectorAll('#toolbar .tb')];
    return { n: b.length, hors: b.filter(e => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1 }).map(e => e.textContent.trim()) };
  });
  assert.ok(t.n > 10, `barre d'outils : ${t.n} boutons seulement`);
  assert.equal(t.hors.length, 0, `barre d'outils, fenêtre ${larg} px : ${t.hors.length} bouton(s) hors de la fenêtre — ${t.hors.join(', ')}`);
  cas++;
}

assert.deepEqual(erreurs, [], 'erreurs JavaScript pendant le rendu des cartes');
console.log(`carte ok : ${cas} mises en page sans recouvrement`);
await browser.close();
