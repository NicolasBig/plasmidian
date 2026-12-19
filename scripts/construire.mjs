// Construit le plugin : node scripts/construire.mjs [--coffre <chemin>]
//
// Le code de l'Atelier vit dans atelier/src, ici même : Plasmidian est le projet, et il
// n'emprunte plus rien à un dépôt voisin. atelier/scripts/construire.mjs en fait un
// index.html autonome, celui que les tests de atelier/tests ouvrent ; ce script-ci en fait
// un plugin. Deux enveloppes autour d'une seule source, qui n'est recopiée ni dans l'une
// ni dans l'autre.
//
// L'assemblage est une concaténation : rien d'ajouté dans le code de
// l'application, rien de réécrit, rien de minifié. Ce qui change, c'est l'enveloppe —
// la coque HTML devient une chaîne injectée dans un shadow root, et les deux <script>
// deviennent le corps d'une fonction où « document » est le faux document du pont.
//
// src/enzymes-rebase.json est embarqué tel quel : c'est le catalogue d'enzymes, fabriqué
// à part par scripts/rebase.mjs. Voir ce script pour ce qu'il contient et d'où il vient.
//
// --coffre <chemin> : copie aussi le résultat dans le dossier de configuration du coffre.
// Ce dossier n'est pas toujours .obsidian : Obsidian laisse le renommer (par exemple .obsidian-Prenom),
// et un plugin posé dans le mauvais n'existe pas pour Obsidian. On installe donc dans tous
// les .obsidian* qui contiennent un dossier plugins/.
//
// --conf <nom> : n'installe que dans celui-là. Un coffre partagé a un dossier de
// configuration PAR PERSONNE — un coffre d'équipe en a un par membre — et y
// installer partout, c'est installer chez les collègues. Le script refuse donc de servir
// plus de deux dossiers sans --conf, et dit lesquels il a trouvés.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = path.dirname(fileURLToPath(import.meta.url));
const racine = path.join(ici, '..');
const src = path.join(racine, 'atelier', 'src');
const dist = path.join(racine, 'dist');
// L'identifiant du manifeste est aussi le nom du dossier d'installation : une seule source.
const DOSSIER = JSON.parse(fs.readFileSync(path.join(racine, 'manifest.json'), 'utf8')).id;

if (!fs.existsSync(path.join(src, 'coque.html'))) {
  console.error(`Source introuvable : ${src}/coque.html`);
  console.error('Le code de l\'Atelier manque : il doit être dans atelier/src, ici même.');
  process.exit(1);
}

// L'ordre vient du numéro en tête de nom, et il compte.
const ordre = d => fs.readdirSync(path.join(src, d))
  .filter(f => f.endsWith('.js'))
  .sort((a, b) => (parseInt(a, 10) - parseInt(b, 10)) || a.localeCompare(b))
  .map(f => path.join(src, d, f));
const colle = fichiers => fichiers.map(f => fs.readFileSync(f, 'utf8')).join('');

const coque = fs.readFileSync(path.join(src, 'coque.html'), 'utf8');

// Découpage de la coque. Elle est écrite d'une façon très régulière, et on vérifie
// chaque morceau plutôt que de deviner : si la coque est réorganisée, on veut un message,
// pas un plugin silencieusement cassé.
const corpsEntier = coque.match(/<body>([\s\S]*)<\/body>/);
if (!corpsEntier) { console.error('coque.html : <body> … </body> introuvable'); process.exit(1) }

const styles = [...corpsEntier[1].matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => m[1]);
if (styles.length !== 1) {
  console.error(`coque.html : 1 bloc <style> attendu dans le body, ${styles.length} trouvé(s).`);
  process.exit(1);
}
for (const marque of ['@NOYAU@', '@INTERFACE@']) {
  if (!coque.includes(marque)) { console.error(`coque.html : ${marque} manquant`); process.exit(1) }
}

// Ce qui reste du body une fois retirés : le <style> (il part dans le shadow root),
// les deux <script> (ils partent dans la fonction), le <title> et le <link> des fontes
// distantes — Obsidian ne charge pas fonts.googleapis.com, et la feuille a déjà des
// polices de repli. On prend celles d'Obsidian à la place (voir theme-obsidian.css).
const corps = corpsEntier[1]
  .replace(/<style>[\s\S]*?<\/style>/g, '')
  .replace(/<script[^>]*>[\s\S]*?<\/script>/g, '')
  .replace(/<title>[\s\S]*?<\/title>/g, '')
  .replace(/<link\b[^>]*>/g, '')
  .trim();

if (/fonts\.googleapis|<script|<style/.test(corps)) {
  console.error('coque.html : le corps extrait contient encore un script, un style ou une fonte distante.');
  process.exit(1);
}

// :root ne désigne rien dans un shadow root : il ne descend pas la frontière. Les 68
// couleurs de l'Atelier y sont déclarées, donc à l'intérieur de la vue elles n'existaient
// pas — et var(--enz) sans valeur sur un attribut SVG « fill » retombe sur l'initiale, qui
// est le noir. D'où les sélections et les sites d'enzymes noirs. On réécrit le sélecteur en
// :host, qui est la même chose de ce côté-ci de la frontière ; le pont de thème vient après
// et reprend la main sur les couleurs de fond, de texte et d'accent.
// Attention à la forme : pour viser l'hôte PAR un attribut ou une pseudo-classe, il faut
// :host(...) et pas :host[...]. « :host[data-theme="dark"] » n'est pas une syntaxe valide,
// et le navigateur jette la règle entière sans rien dire — le bloc sombre de l'Atelier
// disparaîtrait. On réécrit donc :root suivi d'un compound en :host(ce compound).
const nRoot = (styles[0].match(/:root\b/g) || []).length;
if (nRoot !== 3) {
  console.error(`coque.html : 3 sélecteurs :root attendus (clair, @media sombre, data-theme), ${nRoot} trouvé(s).`);
  process.exit(1);
}
const enHost = css => css.replace(/:root((?:\[[^\]]*\]|:[a-z-]+\([^)]*\)|:[a-z-]+)*)/g,
  (_, suite) => suite ? `:host(${suite})` : ':host');
const cssAtelier = enHost(styles[0]) + '\n'
  + fs.readFileSync(path.join(racine, 'src/theme-obsidian.css'), 'utf8');
if (/:host\[/.test(cssAtelier)) {
  console.error('CSS : « :host[ » n\'est pas valide, il faut « :host([…]) ».');
  process.exit(1);
}
const noyau = ordre('noyau'), interf = ordre('interface');
const app = colle(noyau) + '\n' + colle(interf);
const pont = fs.readFileSync(path.join(racine, 'src/pont.js'), 'utf8');

const catalogue = path.join(racine, 'src/enzymes-rebase.json');
if (!fs.existsSync(catalogue)) {
  console.error('src/enzymes-rebase.json absent : lancez node scripts/rebase.mjs --telecharger');
  process.exit(1);
}
const enzymes = fs.readFileSync(catalogue, 'utf8');
const catal = JSON.parse(enzymes);   // on refuse de construire avec un catalogue illisible

const main = fs.readFileSync(path.join(racine, 'src/plugin.js'), 'utf8')
  .replace('@ENZYMES@', () => enzymes)
  .replace('@CSS@', () => JSON.stringify(cssAtelier))
  .replace('@CORPS@', () => JSON.stringify(corps))
  .replace('@PONT@', () => pont)
  .replace('@APP@', () => app);

if (['@APP@', '@PONT@', '@CSS@', '@CORPS@', '@ENZYMES@'].some(m => main.includes(m))) {
  console.error('plugin.js : une marque n\'a pas été remplie.');
  process.exit(1);
}

fs.mkdirSync(dist, { recursive: true });
fs.writeFileSync(path.join(dist, 'main.js'), main);
fs.copyFileSync(path.join(racine, 'manifest.json'), path.join(dist, 'manifest.json'));
fs.copyFileSync(path.join(racine, 'src/vue.css'), path.join(dist, 'styles.css'));

console.log(`main.js construit : ${noyau.length + interf.length} modules, ${(main.length / 1024).toFixed(0)} ko`);
console.log(`  coque : ${(corps.length / 1024).toFixed(0)} ko de HTML, ${(cssAtelier.length / 1024).toFixed(0)} ko de CSS`);
console.log(`  catalogue : ${catal.enzymes.length} enzymes, REBASE ${catal.version}, ${(enzymes.length / 1024).toFixed(0)} ko`);

const i = process.argv.indexOf('--coffre');
if (i > 0 && process.argv[i + 1]) {
  const coffre = process.argv[i + 1];
  const j = process.argv.indexOf('--conf');
  const voulu = j > 0 ? process.argv[j + 1] : null;
  let confs = fs.readdirSync(coffre)
    .filter(d => d.startsWith('.obsidian') && fs.existsSync(path.join(coffre, d, 'plugins')));
  if (!confs.length) {
    console.error(`Aucun .obsidian*/plugins dans ${coffre} : ce n'est pas un coffre.`);
    process.exit(1);
  }
  if (voulu) {
    if (!confs.includes(voulu)) {
      console.error(`${voulu} n'est pas un dossier de configuration de ce coffre.`);
      console.error(`Il y a : ${confs.join(', ')}`);
      process.exit(1);
    }
    confs = [voulu];
  } else if (confs.length > 2) {
    console.error(`${confs.length} dossiers de configuration dans ${coffre} : ${confs.join(', ')}`);
    console.error('Un coffre partagé a un dossier par personne. Choisissez le vôtre avec --conf <nom>.');
    process.exit(1);
  }
  for (const conf of confs) {
    const cible = path.join(coffre, conf, 'plugins', DOSSIER);
    fs.mkdirSync(cible, { recursive: true });
    fs.writeFileSync(path.join(cible, '.hotreload'), '');
    for (const f of ['main.js', 'manifest.json', 'styles.css']) {
      fs.copyFileSync(path.join(dist, f), path.join(cible, f));
    }
    console.log(`installé dans ${cible}`);
  }
}
