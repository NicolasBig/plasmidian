// Chaque notification brève écrite dans le code doit avoir sa forme anglaise.
// Le contrôle est statique : on prend le plus long morceau de texte fixe de chaque message
// (les ${…} sont des valeurs, pas de la langue) et on vérifie qu'il est bien traduit.
import fs from 'node:fs'; import assert from 'node:assert/strict'; import { JSDOM, VirtualConsole } from 'jsdom';
const src = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const vc = new VirtualConsole(); vc.on('jsdomError', () => {});
const dom = new JSDOM(src, {
  runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(w) {
    w.TextDecoder = TextDecoder; w.Element.prototype.scrollIntoView = () => {}; w.ResizeObserver = class { observe() {} };
    w.document.elementFromPoint = () => null;
  }
});
const ev = x => dom.window.eval(x);
await new Promise(r => setTimeout(r, 200));
ev("PREF.lang='en'");
const tr = s => ev('trStr(' + JSON.stringify(s) + ')');

// Les morceaux fixes : ce qui est écrit entre les valeurs interpolées.
const messages = [...src.matchAll(/toast\(`([^`]*)`|toast\('((?:[^'\\]|\\.)*)'/g)]
  .map(m => (m[1] ?? m[2]).replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))));
const FR = /[àâçéèêëîïôùûœ]|(^|\s)(le|la|les|des|une|un|du|de|d’|l’|au|aux|et|ou|ne|pas|sur|dans|avec|pour|par|sans|est|sont|peut|doit|vous|votre|dans)(\s|$)/i;

// Le cote francais des gabarits, bout a bout : un message compose y retrouve son texte fixe.
const gabarits = ev('MSG.map(x=>x[0]).join(\'\\n\')');
const oublis = new Set();
for (const m of messages) {
  // le plus long morceau de texte fixe, hors valeurs et hors ternaires
  const bouts = m.split(/\$\{[^}]*\}|\$\{[\s\S]*$/).map(x => x.trim()).filter(x => x.length > 14);
  for (const b of bouts) {
    const net = b.replace(/^[«»:;,.\s]+|[«»:;,\s]+$/g, '');
    if (!net || !FR.test(net)) continue;
    if (tr(net) !== net) continue;          // phrase traduite telle quelle
    if (gabarits.includes(net)) continue;   // morceau d'un gabarit a trous
    oublis.add(net);
  }
}
assert.equal(oublis.size, 0, 'notifications sans version anglaise :\n  ' + [...oublis].join('\n  '));
console.log(`messages ok : ${messages.length} notifications, toutes traduites`);
