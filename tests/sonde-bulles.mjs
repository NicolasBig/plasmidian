// Sonde des infobulles : leur contenu est fabriqué au survol et n'existe nulle part avant,
// donc ni le balayage de la vue ni le dictionnaire ne le voient. Cette sonde ouvre les
// fiches une a une et dit ce qui reste en francais.
//   node tests/sonde-bulles.mjs
import fs from 'node:fs'; import path from 'node:path';
import { createRequire } from 'node:module';
const racineP = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const dep = path.join(racineP, 'atelier', 'tests', 'package.json');
const puppeteer = await createRequire(dep)('puppeteer-core');
const CHROME = ['/Applications/Chromium.app/Contents/MacOS/Chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', protocolTimeout: 600000, args: ['--allow-file-access-from-files'] });
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 1000 });
page.on('pageerror', e => console.log('ERREUR PAGE', e.message));
await page.goto('file://' + path.join(racineP, 'tests/banc.html'), { waitUntil: 'load' });
// Le banc tourne d'abord dans la page : la sonde ne regarde qu'après lui.
const _t0 = Date.now();
await page.waitForFunction('window.RESULTATS', { timeout: 600000 });
console.log('banc fini en', ((Date.now() - _t0) / 1000).toFixed(0), 's');
const out = await page.evaluate(async () => {
  const { p, vue, racine } = window.SONDE, api = vue.api;
  p.reglePref('lang', 'en');
  await new Promise(r => setTimeout(r, 300));
  const dico = api.i18n ? api.i18n() : {};
  const FR = /[éèêàçùûôîïœ]|«|»|\b(le|la|les|des|une|un|du|dans|sur|avec|pour|qui|que|est|sont|aucune?|puis|votre|cette|ces|par|entre|chaque|toutes?|sans|vers|déjà|coupure|coupe|amorce|hasard|toutes|dimère|épingle|pince|masse|appariement|appariée|franches|sortantes|importée|autre|différente|modifier|voir|clic|reconnaissance)\b/i;
  const seen = new Map();
  const pause = (ms = 60) => new Promise(r => setTimeout(r, ms));
  // Un plasmide avec une amorce et des sites : les cartes d'infobulle n'existent que là.
  const m13 = 'GTAAAACGACGGCCAGT';
  const fond = Array.from({ length: 1200 }, (_, i) => 'ACGT'[(i * 5 + (i >> 2)) % 4]).join('');
  const sq = fond.slice(0, 100) + 'GAATTC' + fond.slice(100, 300) + m13 + 'TTTTTTTTTT' + fond.slice(300);
  const gb = ['LOCUS       pBULLE   ' + sq.length + ' bp ds-DNA circular   09-DEC-2026', 'FEATURES             Location/Qualifiers',
    '     primer_bind     301..327', '                     /label=amorceTest', 'ORIGIN',
    ...sq.match(/.{1,60}/g).map((l, i) => String(i * 60 + 1).padStart(9) + ' ' + l.match(/.{1,10}/g).join(' ')), '//'].join('\n');
  api.ouvrirOctets(new TextEncoder().encode(gb), 'pBULLE.gb');
  await pause(400);
  const tip = racine.querySelector('#tip');
  const survole = async (el, ou) => {
    el.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, composed: true }));
    el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, composed: true, clientX: 500, clientY: 400 }));
    await pause(450);
    if (tip.hidden) return;
    const w = document.createTreeWalker(tip, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const x = (n.nodeValue || '').trim();
      if (x.length > 2 && FR.test(x) && !seen.has(x)) seen.set(x, ou);
    }
  };
  // Les onglets, pour que les tableaux existent (les colonnes de structure portent data-ps).
  for (const v of ['enz', 'primers', 'feat', 'orf', 'map', 'seq']) {
    const b = racine.querySelector(`#rail [data-view="${v}"], [data-view="${v}"]`);
    if (b) { b.click(); await pause(250); }
    // Les cartes d'abord (enzyme, amorce, structure), les bulles simples ensuite : ce sont
    // les cartes qui sont fabriquées au vol et que personne ne traduit.
    const cibles = [...racine.querySelectorAll('[data-e],[data-p],[data-ps]')]
      .concat([...racine.querySelectorAll('[data-tip]')].slice(0, 12)).slice(0, 40);
    for (const el of cibles)
      await survole(el, v + ' ' + (el.dataset.e ? 'enzyme' : el.dataset.p != null ? 'amorce' : el.dataset.ps != null ? 'structure ' + el.dataset.ps : 'tip'));
  }
  return [...seen].map(([x, ou]) => ou + ' :: ' + x.slice(0, 160));
});
console.log(out.length + ' restes'); for (const l of out) console.log(l);
await browser.close();
