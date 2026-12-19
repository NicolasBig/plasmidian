// Fabrique src/enzymes-rebase.json : le catalogue d'enzymes de restriction que le plugin
// embarque, et dont il tire une note par enzyme dans le coffre.
//
//   node scripts/rebase.mjs --telecharger   (va chercher le fichier chez REBASE)
//   node scripts/rebase.mjs                 (relit celui déjà téléchargé)
//
// Un seul fichier source : « bairoch », le format MacVector / Vector NTI / PC-Gene de
// REBASE, 17 554 enregistrements. Une seule source veut dire une seule convention de
// coordonnées, donc rien à réconcilier.
//
// On en garde deux rangs, et la distinction compte :
//   en vente — un fournisseur dans le champ CR. C'est la définition du catalogue
//              commercial, celle que suit SnapGene. Environ 590 enzymes.
//   en réserve — plus de fournisseur, mais un point de coupure déterminé. Environ 1030.
//              Elles ne sont pas écrites dans le coffre par défaut : elles servent quand une
//              enzyme de VOTRE inventaire a disparu du commerce. Mesuré sur l'enzymothèque
//              de l'institut : 174 des 176 enzymes sont en vente, et les deux autres — PspFI
//              (C^CCAGC) et SanDI (GG^GWCCC) — sont exactement ce cas. Sans ce rang, deux
//              enzymes qu'on a dans le congélateur n'auraient pas de site.
//
// La convention de RS, vérifiée enzyme par enzyme : « SITE, n; » = coupure après n bases
// du brin du haut, comptées depuis le début du site, et la coupure du brin du bas est
// symétrique (longueur − n). Avec deux entrées — site asymétrique — la seconde donne la
// coupure du brin du bas en négatif, comptée depuis la fin : c2 = longueur − n2.
// C'est exactement ce que l'Atelier appelle c et c2 (voir parseEnzymes).
// Mesuré contre le format EMBOSS sur les 749 enzymes présentes dans les deux : 654
// coordonnées identiques, et les 95 écarts sont tous dans deux familles connues — la
// coupure pile au bord 5′ (^GATC : bairoch dit 0, EMBOSS dit −1, et c'est bairoch qui suit
// la convention de l'Atelier) et les enzymes qui coupent des deux côtés, qu'on exclut.
// Vérifié à la main sur EcoRI G^AATTC, BamHI G^GATCC, SmaI CCC^GGG, NotI GC^GGCCGC,
// BsaI GGTCTC(1/5), BbsI GAAGAC(2/6), SapI GCTCTTC(1/4), MboI ^GATC.
//
// Le plugin ne va JAMAIS sur le réseau : le catalogue est figé ici, à la construction, et
// porte son numéro de version de REBASE. Relancer ce script est la façon de le mettre à jour.
//
// REBASE, The Restriction Enzyme Database. http://rebase.neb.com
// Copyright (c) Dr. Richard J. Roberts. Libre d'usage académique, avec citation.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const fichier = path.join(racine, 'rebase', 'bairoch.txt');

if (process.argv.includes('--telecharger')) {
  fs.mkdirSync(path.dirname(fichier), { recursive: true });
  const r = await fetch('http://rebase.neb.com/rebase/link_bairoch');
  if (!r.ok) { console.error(`REBASE : HTTP ${r.status}`); process.exit(1) }
  const txt = await r.text();
  fs.writeFileSync(fichier, txt);
  console.log(`bairoch : ${(txt.length / 1024 / 1024).toFixed(1)} Mo`);
}
if (!fs.existsSync(fichier)) {
  console.error(`${fichier} absent. Lancez : node scripts/rebase.mjs --telecharger`);
  process.exit(1);
}
const bai = fs.readFileSync(fichier, 'utf8');

const version = (bai.match(/REBASE version (\d+)/) || [])[1];
const date = (bai.match(/^CC\s+Rich Roberts\s+(.+)$/m) || [])[1]?.trim() || '';
if (!version) { console.error('Version REBASE introuvable dans l\'en-tête.'); process.exit(1) }

// Le tableau code → fournisseur est dans l'en-tête du fichier lui-même.
const fournisseurs = {};
for (const m of bai.matchAll(/^CC   ([A-Z])=(.+?)(?:\s*\([\d/]+\))?\s*$/gm)) fournisseurs[m[1]] = m[2].trim();
if (Object.keys(fournisseurs).length < 5) { console.error('Tableau des fournisseurs introuvable.'); process.exit(1) }

// Ce qui coupe l'ADN. Les méthylases (M, M1, M2, M3) sont écartées : elles ne coupent pas,
// et le catalogue demandé est celui des enzymes de restriction.
const FAMILLES = {
  R1: 'type I', R2: 'type II', 'R2*': 'type II', R3: 'type III',
  RM2: 'type IIG (coupe et méthyle)', IE: 'endonucléase de homing',
};

const champs = txt => {
  const o = {};
  for (const l of txt.split('\n')) {
    const m = l.match(/^([A-Z]{2}\*?)\s{3}(.*)$/);
    if (m) (o[m[1]] ||= []).push(m[2].trim());
  }
  return o;
};

const enzymes = [], vus = new Map();
let nMethylases = 0, nSansCoupure = 0, nDouble = 0;
for (const r of bai.split(/^\/\/$/m)) {
  const o = champs(r);
  if (!o.ID) continue;
  const sources = (o.CR || ['.'])[0].replace(/\.$/, '');
  const famille = (o.ET || [''])[0];
  if (!FAMILLES[famille]) { nMethylases++; continue }

  const nom = o.ID[0];
  // Les enzymes qui coupent DES DEUX CÔTÉS de leur site figurent deux fois, une par
  // orientation. Le modèle de l'Atelier n'a qu'un couple c/c2 : on le dit sur la note et
  // on ne la sert pas à la carte.
  if (vus.has(nom)) { vus.get(nom).double = true; nDouble++; continue }

  const parts = (o.RS || ['']).join(' ').split(';').map(s => s.trim()).filter(Boolean)
    .map(s => s.split(',').map(x => x.trim()));
  const site = (parts[0]?.[0] || '').toUpperCase();
  if (!/^[ACGTRYSWKMBDHVN]{2,}$/.test(site)) continue;

  const e = {
    nom, site, famille,
    enVente: !!sources,
    organisme: (o.OS || [''])[0] || '',
    prototype: (o.PT || [''])[0] || '',
    accession: ((o.AC || [''])[0] || '').replace(/;$/, ''),
    methylation: (o.MS || []).join(' ').replace(/;$/, ''),
    sources: [...sources].filter(c => fournisseurs[c]).map(c => fournisseurs[c]),
  };
  // Coupure non déterminée par REBASE : l'enzyme reste au catalogue — elle existe, elle
  // est en vente — mais on ne peut pas la poser sur une carte, et la note le dit.
  if (parts.every(p => /^-?\d+$/.test(p[1] || ''))) {
    e.c = +parts[0][1];
    e.c2 = parts.length > 1 ? site.length - +parts[1][1] : site.length - e.c;
  } else {
    // Une enzyme en vente reste au catalogue même sans point de coupure : elle existe, on
    // l'achète, et la note dit qu'elle n'est pas posable. Une enzyme hors commerce sans
    // coupure n'apporte rien : on la laisse.
    if (!sources) continue;
    nSansCoupure++;
  }
  enzymes.push(e);
  vus.set(nom, e);
}

// Isoschizomères : les enzymes EN VENTE qui partagent le même prototype. On ne liste que
// celles-là, parce que la note dit « isoschizomères en vente » — nommer une enzyme qu'on
// ne peut pas commander serait une fausse piste.
const parProto = new Map();
for (const e of enzymes) {
  if (!e.prototype || !e.enVente) continue;
  if (!parProto.has(e.prototype)) parProto.set(e.prototype, []);
  parProto.get(e.prototype).push(e.nom);
}
// Les enzymes en réserve n'ont que ce qu'il faut pour les poser sur une carte et dire d'où
// elles viennent : elles ne sont là que pour rattraper un inventaire, pas pour être lues.
for (const e of enzymes) {
  if (e.enVente) e.isoschizomeres = (parProto.get(e.prototype) || []).filter(n => n !== e.nom);
  else { delete e.methylation; delete e.sources; delete e.enVente }
}

enzymes.sort((a, b) => a.nom.localeCompare(b.nom, 'en'));

const sortie = {
  source: 'REBASE', version, date,
  citation: 'Roberts R.J., Vincze T., Posfai J., Macelis D. REBASE — a database for DNA '
    + 'restriction and modification: enzymes, genes and genomes. Nucleic Acids Res. 51: '
    + 'D629-D630 (2023). http://rebase.neb.com',
  fournisseurs: Object.values(fournisseurs).sort(),
  enzymes,
};
fs.writeFileSync(path.join(racine, 'src/enzymes-rebase.json'), JSON.stringify(sortie));

const enVente = enzymes.filter(e => e.enVente);
const cartographiables = enzymes.filter(e => e.c != null && !e.double);
console.log(`REBASE ${version} (${date})`);
console.log(`  ${enVente.length} enzymes de restriction en vente`);
console.log(`  ${enzymes.length - enVente.length} en réserve : hors commerce, coupure déterminée`);
console.log(`  ${cartographiables.length} posables sur une carte`);
console.log(`  ${nSansCoupure} dont REBASE ne donne pas le point de coupure`);
console.log(`  ${nDouble} qui coupent des deux côtés du site`);
console.log(`  ${nMethylases} méthylases écartées`);
console.log(`  ${nDouble} enregistrements en double écartés`);
console.log(`  ${Object.keys(fournisseurs).length} fournisseurs`);
console.log(`  ${(JSON.stringify(sortie).length / 1024).toFixed(0)} ko de JSON`);
