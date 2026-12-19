// index.html est construit à partir de src/. Les deux doivent rester d'accord : sans ce
// contrôle, une correction écrite dans le fichier construit serait perdue à la construction
// suivante, sans bruit. Le test refait la construction en mémoire et compare.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const racine = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
try {
  execFileSync(process.execPath, [path.join(racine, 'scripts', 'construire.mjs'), '--verifier'],
    { stdio: 'pipe', encoding: 'utf8' });
} catch (e) {
  assert.fail((e.stderr || e.message).trim());
}

// Les modules sont recollés dans l'ordre de leurs numéros : deux fichiers ne peuvent pas
// porter le même, sinon l'ordre dépendrait du système de fichiers.
for (const d of ['noyau', 'interface']) {
  const nums = fs.readdirSync(path.join(racine, 'src', d)).filter(f => f.endsWith('.js'))
    .map(f => parseInt(f, 10));
  assert.ok(nums.every(Number.isFinite), `${d} : un module sans numéro`);
  assert.equal(new Set(nums).size, nums.length, `${d} : deux modules portent le même numéro`);
}

const n = ['noyau', 'interface'].reduce((s, d) =>
  s + fs.readdirSync(path.join(racine, 'src', d)).filter(f => f.endsWith('.js')).length, 0);
console.log(`construction ok : ${n} modules redonnent index.html à l'octet près`);
