// Assemble index.html à partir de src/ : node scripts/construire.mjs
//
// index.html est un fichier construit. Il reste ce qu'il a toujours été — un seul fichier
// qu'on envoie par courriel et qu'on ouvre d'un double-clic — mais on ne l'écrit plus à la
// main : on écrit les modules de src/, et la construction les recolle dans la coque.
//
// L'assemblage est une simple concaténation, dans l'ordre des noms. Il n'ajoute rien, ne
// réécrit rien, ne minifie rien : ce que vous lisez dans src/ est exactement ce qui part
// dans le fichier publié, à l'octet près. C'est ce qui rend le découpage sans danger.
//
// --verifier : ne récrit pas index.html, et sort en erreur s'il diffère de la construction.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(racine, 'src');
const cible = path.join(racine, 'index.html');

// Les modules portent un numéro : c'est l'ordre dans lequel ils sont recollés, et il compte.
// Une const déclarée dans 10-sequence.js doit exister avant que 70-clonage.js s'en serve.
const ordre = d => fs.readdirSync(path.join(src, d))
  .filter(f => f.endsWith('.js'))
  .sort((a, b) => (parseInt(a, 10) - parseInt(b, 10)) || a.localeCompare(b))
  .map(f => path.join(src, d, f));

const colle = fichiers => fichiers.map(f => fs.readFileSync(f, 'utf8')).join('');

const coque = fs.readFileSync(path.join(src, 'coque.html'), 'utf8');
for (const marque of ['@NOYAU@', '@INTERFACE@']) {
  if (!coque.includes(marque)) { console.error(`coque.html : ${marque} manquant`); process.exit(1) }
}
const sortie = coque
  .replace('@NOYAU@', () => colle(ordre('noyau')))
  .replace('@INTERFACE@', () => colle(ordre('interface')));

if (process.argv.includes('--verifier')) {
  const actuel = fs.existsSync(cible) ? fs.readFileSync(cible, 'utf8') : '';
  if (actuel === sortie) { console.log('construction ok : index.html correspond à src/'); process.exit(0) }
  // Dire où ça diverge, sinon le message n'aide personne.
  let i = 0; while (i < actuel.length && i < sortie.length && actuel[i] === sortie[i]) i++;
  const ligne = sortie.slice(0, i).split('\n').length;
  console.error(`index.html ne correspond plus à src/ (première différence ligne ${ligne}).`);
  console.error('Modifiez les fichiers de src/, puis relancez node scripts/construire.mjs');
  process.exit(1);
}

fs.writeFileSync(cible, sortie);
const n = ordre('noyau').length + ordre('interface').length;
console.log(`index.html construit : ${n} modules, ${(sortie.length / 1024).toFixed(0)} ko`);
