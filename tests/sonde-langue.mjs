// Sonde de langue : ouvre tout ce qui s'ouvre dans la vue en anglais et rapporte ce qui
// reste en français. Le banc mesure la même chose à chaque commit ; cette sonde-ci sert à
// chercher, parce qu'elle dit où chaque reste a été vu.
//   node tests/sonde-langue.mjs
import fs from 'node:fs'; import path from 'node:path';
import { createRequire } from 'node:module';
const racine = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const dep = path.join(racine, 'atelier', 'tests', 'package.json');
const puppeteer = await createRequire(dep)('puppeteer-core');
const CHROME = ['/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--allow-file-access-from-files'] });
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 1000 });
page.on('pageerror', e => console.log('ERREUR PAGE', e.message));
await page.goto('file://' + path.join(racine, 'tests/banc.html'), { waitUntil: 'load' });
// Le banc tourne d'abord dans la page : la sonde ne regarde qu'après lui.
const _t0 = Date.now();
await page.waitForFunction('window.RESULTATS', { timeout: 600000 });
console.log('banc fini en', ((Date.now() - _t0) / 1000).toFixed(0), 's');

const out = await page.evaluate(async () => {
  const { p, vue, racine } = window.SONDE;
  p.reglePref('lang', 'en');
  await new Promise(r => setTimeout(r, 300));
  const api = vue.api;
  const dico = api.i18n ? api.i18n() : {};
  const FR = /[éèêàçùûôîïœ]|«|»|\b(le|la|les|des|une|du|dans|sur|avec|pour|qui|que|est|sont|aucune?|puis|votre|vos|cette|ces|par|entre|chaque|toute?s?|sans|vers|déjà|sélection|séquence|amorces?|plasmide|région|modifier|créer|choisir|ajouter|retirer|afficher|coller|copier|poser|placer|dos|piste|couple|muté|dirigée)\b/i;
  const trouve = new Map();
  const note = (ou) => {
    const w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (/^(SCRIPT|STYLE)$/.test(n.parentElement?.tagName || '')) continue;
      const x = (n.nodeValue || '').trim();
      if (x.length > 2 && FR.test(x) && !trouve.has(x)) trouve.set(x, ou);
    }
    for (const e of racine.querySelectorAll('[title],[placeholder],[aria-label],[data-tip]')) {
      for (const a of ['title', 'placeholder', 'aria-label', 'data-tip']) {
        const x = (e.getAttribute(a) || '').trim();
        if (x.length > 2 && FR.test(x) && !trouve.has(x)) trouve.set(x, ou + ' @' + a);
      }
    }
  };
  const pause = (ms = 60) => new Promise(r => setTimeout(r, ms));
  // Un plasmide circulaire assez long : la mutagenèse n'ouvre son panneau que là.
  const seq = Array.from({ length: 4000 }, (_, i) => 'ACGT'[(i * 7 + (i >> 3)) % 4]).join('');
  const lignes = [];
  for (let i = 0; i < seq.length; i += 60) {
    const bloc = seq.slice(i, i + 60).match(/.{1,10}/g).join(' ');
    lignes.push(String(i + 1).padStart(9) + ' ' + bloc);
  }
  const gb = 'LOCUS       pSONDE                  4000 bp    DNA     circular SYN 09-DEC-2026\n'
    + 'FEATURES             Location/Qualifiers\n'
    + '     CDS             200..700\n                     /label="orfSonde"\n'
    + 'ORIGIN\n' + lignes.join('\n') + '\n//\n';
  api.ouvrirOctets(new TextEncoder().encode(gb), 'pSONDE.gb');
  await pause(250);
  api.selectionner(186, 589);
  await pause(120);
  note('depart');
  // Tous les onglets de vue
  for (const b of racine.querySelectorAll('#viewtabs button')) {
    b.click(); await pause(); note('onglet ' + b.textContent.trim());
  }
  // Les menus : contextuel sur la séquence et sur la carte, plus les menus de la barre.
  for (const sel of ['#seq', '#map', '#v-enz', '#v-primers']) {
    const e = racine.querySelector(sel);
    if (!e) continue;
    e.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 200, clientY: 200 }));
    await pause(120); note('menu ' + sel);
  }
  for (const sel of ['#addbtn', '#savebtn', '#journalbtn']) {
    const b = racine.querySelector(sel);
    if (!b) continue;
    b.click(); await pause(150); note('bouton ' + sel);
  }
  // Tous les outils, et dans chaque outil tout ce qui se coche, se déplie, se remplit.
  const remplit = async (panneau, nom) => {
    for (const i of panneau.querySelectorAll('input[type=text],input:not([type]),textarea,input[type=number]')) {
      const id = (i.id || '') + ' ' + (i.placeholder || '');
      i.value = /nombre|number/i.test(i.type) ? '60'
        : /seq|ACGT|amorce|primer/i.test(id) ? 'ACGTACGTACGTACGTACGTAAGGCCTTAACCGGTT' : '60';
      i.dispatchEvent(new Event('input', { bubbles: true }));
      i.dispatchEvent(new Event('change', { bubbles: true }));
      await pause(120); note('outil ' + nom + ' / rempli ' + (i.id || i.name || 'champ'));
    }
  };
  for (const b of racine.querySelectorAll('#toolbar button[data-tool]')) {
    const nom = b.textContent.trim();
    b.click(); await pause(200); note('outil ' + nom);
    const panneau = racine.querySelector('#v-tool') || racine;
    for (const d of panneau.querySelectorAll('details')) { d.open = true; await pause(40) }
    note('outil ' + nom + ' / details');
    await remplit(panneau, nom);
    for (const i of panneau.querySelectorAll('input[type=radio],input[type=checkbox]')) {
      i.click(); await pause(90); note('outil ' + nom + ' / ' + (i.id || i.name || 'case'));
      await remplit(panneau, nom);
      for (const d of panneau.querySelectorAll('details')) d.open = true;
      note('outil ' + nom + ' / ' + (i.id || i.name || 'case') + ' details');
    }
    for (const s of panneau.querySelectorAll('select')) {
      for (const o of [...s.options]) {
        s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true }));
        await pause(80); note('outil ' + nom + ' / ' + (s.id || 'liste') + '=' + o.value);
      }
    }
    for (const t of panneau.querySelectorAll('button')) {
      if (/suppr|delete|vider|clear/i.test(t.textContent)) continue;
      t.click(); await pause(90); note('outil ' + nom + ' / bouton ' + t.textContent.trim().slice(0, 24));
      for (const d of panneau.querySelectorAll('details')) d.open = true;
      note('outil ' + nom + ' / apres bouton');
    }
  }
  // Dernière passe : les fiches qui ne s'ouvrent que par une action — créer un élément,
  // créer une amorce, modifier l'une d'elles — et tout ce qui se clique dans les onglets.
  for (const tour of [1, 2]) {
    for (const sel of ['#v-feat', '#v-primers', '#v-enz', '#v-orf', '#v-hist', '#rail', '#ctx']) {
      const panneau = racine.querySelector(sel);
      if (!panneau) continue;
      for (const b of panneau.querySelectorAll('button,[role=menuitem],.mi,a')) {
        const txt = (b.textContent || '') + (b.getAttribute('aria-label') || '');
        if (/suppr|delete|vider|clear|retirer|remove|fermer|close/i.test(txt)) continue;
        b.click(); await pause(90); note('passe' + tour + ' ' + sel + ' ' + txt.trim().slice(0, 28));
        for (const d of racine.querySelectorAll('details')) d.open = true;
        await remplit(racine, 'passe' + tour);
        note('passe' + tour + ' ' + sel + ' apres');
      }
    }
    for (const sel of ['#seq', '#map']) {
      const e = racine.querySelector(sel);
      if (!e) continue;
      e.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 200, clientY: 200 }));
      await pause(100); note('passe' + tour + ' menu ' + sel);
      for (const b of racine.querySelectorAll('#ctx button, #ctx .mi, #ctx [role=menuitem]')) {
        const txt = b.textContent || '';
        if (/suppr|delete|couper|cut|origine|origin/i.test(txt)) continue;
        b.click(); await pause(110); note('passe' + tour + ' ctx ' + txt.trim().slice(0, 26));
        for (const d of racine.querySelectorAll('details')) d.open = true;
        await remplit(racine, 'ctx');
        note('passe' + tour + ' ctx ' + txt.trim().slice(0, 26) + ' apres');
        e.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 200, clientY: 200 }));
        await pause(80);
      }
    }
  }
  return [...trouve].map(([x, ou]) => ou + ' :: ' + x.slice(0, 140));
});
await browser.close();
console.log(out.length + ' restes\n' + out.join('\n'));
