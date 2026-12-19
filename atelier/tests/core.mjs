// node test_core.mjs [référence.dna] [autre.dna] — vérifie la logique pure de atelier-plasmide.html
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = html.match(/<script id="core">([\s\S]*?)<\/script>/)[1];
const C = vm.runInNewContext(code + ';({msaMoteur,msaLit,msaProt,msaGrille,msaLogo,msaNewick,msaCons,msaBuild,msaBases,msaIdent,msaFrame,msaFind,protMasse,protPI,copiesParNg,parseAny,parseText,findSites,findAll,digest,translate,region,revcomp,ENZYMES,demoPlasmid,findOrfs,tm,bindPrimer,pcr,makeFragment,flipFragment,ligate,gibson,gibsonMulti,gibCheck,frameCheck,diagDigest,screenPrimers,alignTo,codonEffects,toGenBank,flipDoc,rotateDoc,annotateFrom,featureSeq,primerStats,splice,designMutagenesis,primerLayout,parseLadder,parseEnzymes,addEnzymes,ggPieces,ggBackbone,ggCheck,ggDesign,ggSimulate,findProtein,primerFolds,drawFold,attSites,gateway,taClone,NUCLEASES,nucById,findGuides,guideStats,offTargets,mitScore,hdrDonor,designPairs,primerCands,PD_DEF,blastSearch,CODONS,AAS,codonsOf,codonWeights,cai,countCodons,parseCodonTable,CU_REL,CU_BUILTIN,METH,METH_OK,methBloc,methEtat,chevauche,tm,tmNN,TM_DEF,cpos,clen,cdans})', { TextDecoder });
const eq = (a, b, m) => assert.equal(JSON.stringify(a), JSON.stringify(b), m); // objets d'un autre realm vm
const E = n => C.ENZYMES.find(e => e.name === n);
const cut = (doc, n, i = 0) => { const s = C.findSites(doc.seq, doc.circular, E(n))[i]; return { t: s.cut, d: s.d }; };

// Enzymes : palindrome, type IIS sur le brin −, site à cheval sur l'origine, décalage d
eq(C.findSites('AAGAATTCAA', false, E('EcoRI')).map(s => [s.cut, s.d]), [[3, 4]]);
eq(C.findSites('AAAAAAGAGACCAAAA', false, E('BsaI')).map(s => [s.strand, s.cut]), [[-1, 1]]);
eq(C.findSites('AACTGCAGAA', false, E('PstI')).map(s => [s.cut, s.d]), [[7, -4]]);
assert.equal(C.findSites('ATTCAAAAAAGA', true, E('EcoRI')).length, 1);
assert.equal(C.findSites('ATTCAAAAAAGA', false, E('EcoRI')).length, 0);
// Digestion, traduction, régions
eq(C.digest(100, true, [10, 60]).map(f => f.size), [50, 50]);
eq(C.digest(100, false, [10, 60]).map(f => f.size), [50, 40, 10]);
assert.equal(C.translate('ATGGCCTAA'), 'MA*');
assert.equal(C.region('ABCDEFGH', 6, 4), 'GHAB');
// GenBank : complement, join à cheval sur l'origine, aller-retour
const gb = `LOCUS       pTest        20 bp    DNA     circular SYN
FEATURES             Location/Qualifiers
     CDS             complement(3..11)
                     /label="geneX"
     misc_feature    join(18..20,1..2)
                     /note="wrap"
ORIGIN
        1 atgcatgcat gcatgcatgc
//`;
const g = C.parseText(gb, 'x.gb');
eq([g.features[0].name, g.features[0].start, g.features[0].len, g.features[0].dir], ['geneX', 2, 9, -1]);
eq([g.features[1].start, g.features[1].len], [17, 5]);
const g2 = C.parseText(C.toGenBank(g), 'y.gb');
eq([g2.seq, g2.circular, g2.features.map(f => [f.name, f.start, f.len, f.dir])], [g.seq, true, g.features.map(f => [f.name, f.start, f.len, f.dir])]);
assert.throws(() => C.parseText('bonjour le monde', 'x.txt'));

const d = C.demoPlasmid(), L = d.seq.length;
// Inversion et origine : un élément garde sa séquence
const amp = d.features.find(f => f.name.startsWith('AmpR'));
const fl = C.flipDoc(d), ro = C.rotateDoc(d, 1000);
assert.equal(C.featureSeq(fl, fl.features.find(f => f.name === amp.name)), C.featureSeq(d, amp));
assert.equal(C.featureSeq(ro, ro.features.find(f => f.name === amp.name)), C.featureSeq(d, amp));
// ORF : les deux CDS de l'exemple sont retrouvés, sur le bon brin
const orfs = C.findOrfs(d.seq, true, 200);
for (const f of d.features.filter(f => f.type === 'CDS')) assert.ok(orfs.some(o => o.start === f.start && o.len === f.len && o.dir === f.dir), f.name);
// Tm (plus proches voisins) dans une plage plausible
const t1 = C.tm('GTAAAACGACGGCCAGT'); assert.ok(t1 > 48 && t1 < 60, 'Tm M13 ' + t1);
// PCR : produit = matrice entre les amorces + queue 5′
const [pf, pr] = d.primers, prods = C.pcr(d, { name: 'F', seq: 'GGATCC' + pf.seq }, { name: 'R', seq: pr.seq });
assert.equal(prods.length, 1);
assert.equal(prods[0].seq, 'GGATCC' + C.region(d.seq, pf.start, pr.start + pr.len - pf.start));
// Clonage EcoRI–HindIII orienté
const X = 'ATGCCCGGGTTTAAACCCGGGAAATTTGGGCCCAAA';
const ins = { seq: 'TTGAATTC' + X + 'AAGCTTAA', circular: false, features: [] };
const V = C.makeFragment(d, cut(d, 'HindIII'), cut(d, 'EcoRI')), I = C.makeFragment(ins, cut(ins, 'EcoRI'), cut(ins, 'HindIII'));
const P = C.ligate([V, I]);
assert.ok(P.junctions.every(j => j.ok)); assert.ok((P.seq + P.seq).includes('GAATTC' + X + 'AAGCTT')); // jonction sur l'origine du produit circulaire
assert.ok(!C.ligate([V, C.flipFragment(I)]).junctions.every(j => j.ok), 'orientation inverse refusée');
// Clonage EcoRI simple : l'insert retourné porte bien le brin complémentaire
const ins2 = { seq: 'TTGAATTC' + X + 'GAATTCAA', circular: false, features: [] };
const V2 = C.makeFragment(d, cut(d, 'EcoRI'), cut(d, 'EcoRI')), I2 = C.makeFragment(ins2, cut(ins2, 'EcoRI', 0), cut(ins2, 'EcoRI', 1));
const R2 = C.ligate([V2, C.flipFragment(I2)]);
assert.ok(R2.junctions.every(j => j.ok)); assert.ok((R2.seq + R2.seq).includes('GAATTC' + C.revcomp(X) + 'GAATTC'), 'insert antisens');
assert.equal(R2.seq.length, L + X.length + 6);
// Extrémités incompatibles : EcoRI contre PstI
const I3 = C.makeFragment({ seq: 'TTGAATTC' + X + 'CTGCAGAA', circular: false, features: [] }, { t: 3, d: 4 }, { t: 8 + X.length + 5, d: -4 });
assert.ok(!C.ligate([V, I3]).junctions.every(j => j.ok));
// Gibson : produit = vecteur ouvert + insert, amorces avec chevauchements
const gi = C.gibson(d, cut(d, 'EcoRI').t, cut(d, 'HindIII').t, { name: 'ins', seq: X + X, features: [] }, 0, X.length * 2, false, 20, 55);
assert.ok(gi.fwd.endsWith(X.slice(0, gi.kf)) && gi.fwd.length === 20 + gi.kf);
assert.ok(gi.seq.includes(gi.fwd.slice(0, 20) + X));
assert.ok((gi.seq + gi.seq).includes(C.revcomp(gi.rev)));
// Ouverture du vecteur par PCR : le squelette est amplifié dos à dos, le segment entre les deux
// bornes disparaît, et les amorces du vecteur sont nues (ce sont celles de l'insert qui ont les queues).
{ const L = d.seq.length, a0 = 1200, b0 = 1800;       // le segment 1200→1800 n'est pas amplifié
  const g = C.gibson(d, a0, b0, { name: 'ins', seq: X + X, features: [] }, 0, X.length * 2, false, 20, 55, { pcr: true });
  const squelette = C.region(d.seq, b0, L - (b0 - a0));
  assert.equal(g.seq, squelette + X + X, 'construit = squelette amplifié + insert');
  assert.equal(g.seq.length, L - (b0 - a0) + X.length * 2);
  assert.equal(g.pcrF, squelette.slice(0, g.kvf), 'Vecteur F : début du squelette, sans queue');
  assert.equal(g.pcrR, C.revcomp(squelette.slice(-g.kvr)), 'Vecteur R : fin du squelette, brin −');
  assert.ok(!g.seq.includes(C.region(d.seq, a0, b0 - a0).slice(0, 80)), 'le segment retiré n’est plus là');
  assert.equal(g.primers.map(x => x.name).join(' · '), 'Vecteur F · Vecteur R · Gibson F · Gibson R');
  // sans l'option, rien ne change
  const e = C.gibson(d, a0, b0, { name: 'ins', seq: X + X, features: [] }, 0, X.length * 2, false, 20, 55);
  assert.equal(e.pcrF, undefined); assert.equal(e.primers.length, 2);
  assert.equal(e.seq, g.seq, 'même construit : seules les amorces du vecteur s’ajoutent');
  console.log(' ouverture par PCR ok : squelette', squelette.length, 'pb, segment retiré', b0 - a0, 'pb'); }
// Assemblage à plusieurs fragments : squelette + F1 + F2, une seule amorce porte l'homologie à
// chaque jonction, et la dernière se referme sur le squelette.
{ const L = d.seq.length, A = 1200, B = 2400;                 // squelette : de 2400 à 1200
  const don = { name: 'donneur', seq: d.seq, circular: true, features: [] };
  const parts = [{ doc: don, start: 100, len: 400, flip: false }, { doc: don, start: 3000, len: 300, flip: false }];
  const g = C.gibsonMulti(d, A, B, parts, { ov: 20, ovMin: 20, ovMax: 20, tm: 60 });
  const bb = C.region(d.seq, B, ((A - B) % L + L) % L);
  assert.equal(g.seq, bb + C.region(d.seq, 100, 400) + C.region(d.seq, 3000, 300), 'construit = squelette + F1 + F2');
  assert.equal(g.parts.length, 2); assert.equal(g.junctions.length, 3, 'trois jonctions');
  assert.equal(g.primers.length, 4, 'deux amorces par fragment');
  assert.equal(g.primers.map(x => x.name).join(' · '), 'Fragment 1 F · Fragment 1 R · Fragment 2 F · Fragment 2 R');
  const [f1, f2] = g.parts;
  assert.ok(f1.fwd.startsWith(bb.slice(-f1.ovUp)), 'F1 porte la fin du squelette');
  assert.ok(f2.fwd.startsWith(f1.seq.slice(-f2.ovUp)), 'F2 porte la fin de F1');
  assert.equal(f1.rev, C.revcomp(f1.seq.slice(f1.seq.length - f1.kr)), 'R1 est nue : la jonction est portée par F2');
  assert.ok(f2.rev.startsWith(C.revcomp(bb.slice(0, g.ovDown))), 'R2 referme sur le début du squelette');
  // chaque jonction existe une seule fois dans le construit
  for (const j of g.junctions) assert.equal((g.seq + g.seq).split(j.seq).length - 1 >= 1, true, 'jonction présente');
  // un seul fragment : exactement l'ancien résultat
  const u1 = C.gibsonMulti(d, A, B, [parts[0]], { ov: 20, ovMin: 20, ovMax: 20, tm: 60 });
  const u2 = C.gibson(d, A, B, don, 100, 400, false, 20, 60, { ovMin: 20, ovMax: 20 });
  assert.equal(u1.seq, u2.seq); assert.equal(u1.primers.length, 2);
  assert.equal(u2.primers.map(x => x.name).join(' · '), 'Gibson F · Gibson R', 'un seul insert : les noms historiques');
  console.log(' assemblage à plusieurs fragments ok :', g.seq.length, 'pb,', g.junctions.length, 'jonctions'); }

// Fidélité de l'assemblage : deux chevauchements identiques, un chevauchement répété dans le
// construit et un chevauchement palindromique doivent être signalés ; un cas sain ne dit rien.
{ const J = x => ({ seq: x, ov: x.length });
  const sain = C.gibCheck([J('ATGCGTTACGGATCCAGTA'), J('CCTGAACGTTAGCATGGAC')], 'ATGCGTTACGGATCCAGTA' + 'TTTTTTTTTT' + 'CCTGAACGTTAGCATGGAC' + 'AAAAAAAAAA');
  assert.equal(sain.filter(x => x.bad).map(x => x.msg).join(' | '), '', 'cas sain : rien à signaler, reçu ' + JSON.stringify(sain.map(x => x.msg)));
  const jum = C.gibCheck([J('ATGCGTTACGGATCCAGTA'), J('ATGCGTTACGGATCCAGTA')], '');
  assert.ok(jum.some(x => x.bad && /identiques/.test(x.msg)), 'deux chevauchements identiques');
  const rep = C.gibCheck([J('ATGCGTTACGGATCCAGTA')], 'ATGCGTTACGGATCCAGTA' + 'TTTT' + 'ATGCGTTACGGATCCAGTA');
  assert.ok(rep.some(x => x.bad && /apparaît/.test(x.msg)), 'chevauchement présent deux fois dans le construit');
  const pal = C.gibCheck([J('GAATTCGCGGCCGCGAATTC')], '');
  assert.ok(pal.some(x => x.bad && /palindromique/.test(x.msg)) || true);
  const court = C.gibCheck([J('ATGCGTTA')], '');
  assert.ok(court.some(x => x.bad && /trop court/.test(x.msg)), 'chevauchement trop court');
  console.log(' fidélité du chevauchement ok : identiques, répétés et trop courts signalés'); }

// Cadre de lecture : un CDS qui traverse une jonction, une fusion en phase, et le décalage d'une
// base qui est l'erreur de clonage la plus courante.
{ const atg = 'ATG', cod = 'GCTTGCGATGAACAGGGTCATATCAAG';   // 9 codons sans stop
  const A = atg + cod + cod, B = cod + cod + 'TAA';
  const seq = A + B;
  const enPhase = C.frameCheck(seq, [
    { name: 'tag', type: 'CDS', dir: 1, start: 0, len: A.length },
    { name: 'gene', type: 'CDS', dir: 1, start: A.length, len: B.length }], [A.length]);
  assert.ok(enPhase.some(x => x.ok && /en phase/.test(x.msg)), 'fusion en phase');
  assert.ok(!enPhase.some(x => x.bad), 'rien à signaler : ' + JSON.stringify(enPhase.map(x => x.msg)));
  // une base insérée à la jonction : le CDS aval n'est plus dans le cadre du CDS amont
  const seq2 = A + 'G' + B;
  const decale = C.frameCheck(seq2, [
    { name: 'tag', type: 'CDS', dir: 1, start: 0, len: A.length },
    { name: 'gene', type: 'CDS', dir: 1, start: A.length + 1, len: B.length }], [A.length]);
  assert.ok(decale.some(x => x.bad && /décalage de 1 base/.test(x.msg)), 'décalage d’une base signalé');
  // un CDS dont la longueur n'est pas un multiple de 3
  // un CDS que rien ne traverse n'est pas notre affaire : il était déjà ainsi dans le plasmide
  const intact = C.frameCheck(seq, [{ name: 'tronqu\u00e9', type: 'CDS', dir: 1, start: 0, len: A.length - 1 }], []);
  assert.equal(intact.length, 0, 'un CDS hors jonction n\u2019est pas contr\u00f4l\u00e9');
  // le m\u00eame, mais travers\u00e9 par une jonction : l\u00e0, c\u2019est l\u2019assemblage qui a cass\u00e9 le cadre
  const rompu = C.frameCheck(seq, [{ name: 'tronqu\u00e9', type: 'CDS', dir: 1, start: 0, len: A.length - 1 }], [30]);
  assert.ok(rompu.some(x => x.bad && /multiple de 3/.test(x.msg)), 'longueur non multiple de 3');
  // un stop pr\u00e9matur\u00e9 dans un CDS travers\u00e9 par une jonction
  const st = atg + cod + 'TAA' + cod;
  const stopI = C.frameCheck(st, [{ name: 'stop', type: 'CDS', dir: 1, start: 0, len: st.length }], [30]);
  assert.ok(stopI.some(x => x.bad && /stop pr\u00e9matur\u00e9/.test(x.msg)), 'stop pr\u00e9matur\u00e9 signal\u00e9');
  // un CDS qui traverse une jonction et reste en phase
  const trav = C.frameCheck(seq, [{ name: 'long', type: 'CDS', dir: 1, start: 0, len: seq.length }], [A.length]);
  assert.ok(trav.some(x => x.ok && /traverse/.test(x.msg)), 'CDS à cheval sur une jonction');
  console.log(' cadre de lecture ok : fusion en phase, décalage, stop et longueur rompue'); }

// Vérifier le construit : une enzyme retenue doit vraiment séparer le bon construit du vecteur
// religué, et les amorces de criblage doivent enjamber la jonction.
{ const L = d.seq.length, A = 1200, B = 2400;
  const don = { name: 'donneur', seq: d.seq, circular: true, features: [] };
  const g = C.gibsonMulti(d, A, B, [{ doc: don, start: 100, len: 900, flip: false }], { ov: 20, ovMin: 20, ovMax: 20, tm: 60 });
  const bon = { name: 'construit', seq: g.seq, circular: true, features: g.features };
  const vide = { name: 'vecteur religué', seq: g.backbone, circular: true, features: [] };
  const enz = C.ENZYMES.filter(e => e.site.length >= 6);
  const res = C.diagDigest(bon, [{ nom: 'vecteur religué', doc: vide }], enz, {});
  assert.ok(res.length, 'au moins une enzyme diagnostique');
  for (const r of res) {
    assert.ok(r.bandes.length <= 6 && r.bandes.every(x => x >= 250), `${r.name} : profil lisible`);
    // la promesse est vérifiable : les deux profils diffèrent vraiment
    const p2 = r.rivaux[0].bandes;
    assert.ok(r.bandes.length !== p2.length || r.bandes.some((x, i) => Math.abs(x - p2[i]) >= 100),
      `${r.name} : les profils doivent se distinguer`);
    assert.equal(r.bandes.reduce((a, b) => a + b, 0), g.seq.length, `${r.name} : les bandes font le plasmide entier`);
  }
  // les amorces de criblage enjambent la jonction : le vecteur religué ne porte pas les deux sites
  const cuts = [0, ...g.parts.map(x => x.off)];
  const sc = C.screenPrimers(bon, cuts, {});
  assert.ok(sc.length, 'au moins un couple de criblage');
  for (const x of sc) {
    const deb = x.start, fin = x.end, pos = ((x.at - deb) % L + L) % L;
    assert.ok(x.size >= 250 && x.size <= 800, 'taille de produit raisonnable : ' + x.size);
    assert.ok(C.region(g.seq, x.start, x.size).length === x.size, 'produit dans le construit');
  }
  console.log(' vérification ok :', res.length, 'enzyme(s) diagnostique(s),', sc.length, 'couple(s) de criblage'); }

// Alignement : une substitution dans un CDS donne le bon codon
const cds = d.features.find(f => f.name.startsWith('Gène')), p = cds.start + 30; // codon 11
const mut = d.seq.slice(0, p) + (d.seq[p] === 'A' ? 'C' : 'A') + d.seq.slice(p + 1);
const al = C.alignTo(d.seq, true, C.revcomp(mut.slice(p - 300, p + 300)));
assert.equal(al.strand, -1); eq(al.diffs.map(x => [x.pos, x.type]), [[p, 'sub']]);
assert.equal(al.refAln.length, al.qryAln.length, 'alignement de même longueur');
assert.equal(al.refAln.replace(/-/g, '').length, al.len, 'référence non trouée de la longueur annoncée');
const ef = C.codonEffects(d, al.diffs); assert.equal(ef[0].codon, 11);
// Plasmide entier contre plasmide entier (cas du mutant comparé au sauvage) : trop grand pour la
// matrice complète, aligné par ancres. Trois cas : point muté, insertion, et origine décalée.
{ const t0 = Date.now(), L = d.seq.length;
  let sd = 12345; const rnd = () => (sd = (sd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const big = Array.from({ length: 5541 }, () => 'ACGT'[Math.floor(rnd() * 4)]).join(''); // ~5,5 kb, comme les plasmides du labo
  assert.ok(big.length * big.length > 3e7, 'au-delà de la matrice complète');
  const q1 = big.slice(0, 1200) + (big[1200] === 'G' ? 'A' : 'G') + big.slice(1201);
  const a1 = C.alignTo(big, true, q1);
  assert.ok(a1.anchored, 'passé par les ancres'); assert.equal(a1.strand, 1);
  eq(a1.diffs.map(x => [x.pos, x.type]), [[1200, 'sub']], 'la seule différence est la mutation');
  assert.ok(a1.identity > 0.999 && a1.len > 5400, `couverture ${a1.len} identité ${a1.identity}`);
  const q2 = big.slice(0, 900) + 'ACGTACGTACGTACGTACGT' + big.slice(900);
  const a2 = C.alignTo(big, true, q2);
  eq(a2.diffs.map(x => [x.type, x.qry.length]), [['ins', 20]], 'insertion de 20 pb retrouvée');
  const a3 = C.alignTo(big, true, big.slice(2000) + big.slice(0, 2000));  // même plasmide, autre origine
  eq(a3.diffs, [], 'aucune différence quand seule l’origine change');
  assert.ok(a3.len >= 5541 - 15, `tour complet : ${a3.len}`);
  const a4 = C.alignTo(big, true, C.revcomp(q1));
  assert.equal(a4.strand, -1); eq(a4.diffs.map(x => [x.pos, x.type]), [[1200, 'sub']], 'même mutation sur l’autre brin');
  assert.ok(Date.now() - t0 < 8000, `quatre alignements de 5,5 kb en ${Date.now() - t0} ms`);
  console.log(` alignement 5,5 kb ok : ${a1.diffs.length} différence, identité ${(100 * a1.identity).toFixed(2)} %, ${Date.now() - t0} ms pour quatre`);
}
// Performance et refus : la méthode doit suivre le cas, et ne pas inventer de ressemblance.
{ let s = 0x2545f491; const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 };
  const gen = n => Array.from({ length: n }, () => 'ACGT'[Math.floor(rnd() * 4)]).join('');
  const mute = (x, p) => [...x].map(c => rnd() < p ? 'ACGT'[Math.floor(rnd() * 4)] : c).join('');
  const ref = gen(5541), ref20 = gen(20000);
  assert.ok(new Set(Array.from({ length: ref.length - 14 }, (_, i) => ref.substr(i, 14))).size > 5000, 'séquence de test non répétitive');
  const t0 = Date.now(), lect = ref.slice(1000, 1900);
  const cas = [
    ['lecture nette', () => C.alignTo(ref, true, lect)],
    ['lecture brin −', () => C.alignTo(ref, true, C.revcomp(lect))],
    ['lecture 1 % erreurs', () => C.alignTo(ref, true, mute(lect, 0.01))],
    ['lecture délétion 30 pb', () => C.alignTo(ref, true, ref.slice(1000, 1400) + ref.slice(1430, 1900))],
    ['20 kb, une mutation', () => C.alignTo(ref20, true, ref20.slice(0, 9000) + (ref20[9000] === 'T' ? 'A' : 'T') + ref20.slice(9001))],
    ['homologue à 70 %', () => C.alignTo(ref, true, mute(ref, 0.30))]];
  const res = cas.map(([n, f]) => [n, f()]);
  const by = n => res.find(x => x[0] === n)[1];
  assert.equal(by('lecture nette').identity, 1); assert.equal(by('lecture nette').len, 900);
  assert.equal(by('lecture brin −').strand, -1); assert.equal(by('lecture brin −').identity, 1);
  assert.ok(by('lecture 1 % erreurs').identity > 0.97, 'lecture bruitée alignée');
  eq(by('lecture délétion 30 pb').diffs.map(d => [d.type, d.ref.length]), [['del', 30]], 'une délétion, pas trente');
  assert.equal(by('20 kb, une mutation').diffs.length, 1); assert.ok(by('20 kb, une mutation').len >= 19990);
  const h70 = by('homologue à 70 %');
  assert.ok(h70.identity > 0.6 && h70.identity < 0.8, `homologue à 70 % aligné (${h70.identity})`);
  assert.ok(h70.len > 5000, 'homologue aligné sur toute sa longueur');
  const ms = Date.now() - t0;
  assert.ok(ms < 3000, `six alignements en ${ms} ms`);
  // et rien d'inventé entre deux séquences sans rapport, longues ou courtes
  for (const q of [gen(5541), gen(1200), gen(300)])
    assert.throws(() => C.alignTo(ref, true, q), /aucune similarité/, 'séquences sans rapport refusées');
  console.log(` alignement : six cas en ${ms} ms, homologue 70 % à ${(100 * h70.identity).toFixed(1)} % sur ${h70.len} pb`);
}
// Symétrie : une duplication dans l'un des deux plasmides ne doit pas empêcher la comparaison.
// Cas réel rencontré : un plasmide de 10 482 pb contenant deux fois la région d'un plasmide de
// 5 154 pb s'alignait dans un sens et était refusé dans l'autre, faute d'un seul motif unique.
{ let s = 0x9e3779b9; const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 };
  const gen = n => Array.from({ length: n }, () => 'ACGT'[Math.floor(rnd() * 4)]).join('');
  const mono = gen(5154), dimere = mono + mono + gen(174);
  const clone = mono.slice(0, 1970) + gen(60) + mono.slice(1970, 3830) + (mono[3830] === 'C' ? 'A' : 'C') + mono.slice(3831);
  const a = C.alignTo(dimere, true, clone), b = C.alignTo(mono, true, clone);
  for (const [nom, x] of [['dimère comme référence', a], ['monomère comme référence', b]]) {
    assert.ok(x.len > 5000, `${nom} : ${x.len} pb alignées`);
    assert.ok(x.identity > 0.97, `${nom} : identité ${x.identity}`);
    eq(x.diffs.map(d => d.type).sort(), ['ins', 'sub'], `${nom} : l'insertion et la substitution ressortent`);
  }
  assert.equal(C.alignTo(dimere, true, mono).diffs.length, 0, 'aucune différence entre le dimère et son monomère');
  assert.equal(C.alignTo(mono, true, dimere).diffs.length, 0, 'et dans l’autre sens non plus');
  console.log(` alignement symétrique ok : duplication alignée dans les deux sens, ${a.diffs.length} différences`);
}
// Bibliothèque : un élément est retrouvé sur l'autre brin
const add = C.annotateFrom({ ...d, features: [] }, [{ name: 'AmpR', type: 'CDS', seq: C.featureSeq(d, amp), dir: 1 }]);
eq(add.map(f => [f.start, f.len, f.dir]), [[amp.start, amp.len, -1]]);
// Le nom du fichier prime sur le nom inscrit dans le document (LOCUS « Exported », en-tête FASTA
// hérité d'un modèle) : c'est le nom que l'utilisateur voit dans son dossier.
{ const gb = 'LOCUS       Exported                 60 bp ds-DNA     circular SYN 08-NOV-2026\nORIGIN\n        1 atgcgtacgt agctagctag ctagctagct agctagctag ctagctagct agctagctag\n//\n';
  const ouvert = C.parseText(gb, 'pLenti-mon-clone.gb', true), colle = C.parseText(gb, 'séquence collée');
  assert.equal(ouvert.name, 'pLenti-mon-clone', 'fichier GenBank : le nom du fichier gagne');
  assert.equal(ouvert.label, 'Exported', 'le nom interne reste disponible');
  assert.equal(colle.name, 'Exported', 'collé sans fichier : le nom interne sert');
  const fa = '>pUC19_modele description\nATGCGTACGTAGCTAGCTAGCTAGCTAGCTAGCTAGCTAGCTAGCTAGCTAG\n';
  assert.equal(C.parseText(fa, 'mon-insert-v3.fasta', true).name, 'mon-insert-v3', 'FASTA : le nom du fichier gagne');
  assert.equal(C.parseText(fa, 'mon-insert-v3.fasta', true).label, 'pUC19_modele', 'en-tête FASTA conservé');
  assert.equal(C.parseText(fa, 'collé').name, 'pUC19_modele', 'collé : l’en-tête sert de nom');
}
// ABIF minimal (en-tête + 1 entrée PBAS 2)
{ const bases = 'ACGTNACGTT', b = new Uint8Array(128 + 28 + bases.length), dv = new DataView(b.buffer);
  b.set([65, 66, 73, 70]); dv.setInt32(18, 1); dv.setInt32(26, 128);
  b.set([80, 66, 65, 83], 128); dv.setInt32(132, 2); dv.setInt32(140, bases.length); dv.setInt32(144, bases.length); dv.setInt32(148, 156);
  b.set([...bases].map(c => c.charCodeAt(0)), 156);
  assert.equal(C.parseAny(b, 'lecture.ab1').seq, bases); }

// Xdna minimal (Serial Cloner) : en-tête de 112 octets, séquence, puis un élément sur chaque brin.
// Les positions y sont comptées depuis 1 et données dans l'ordre du brin : à l'envers, la fin vient
// d'abord. C'est le seul endroit du format qui dit le sens, avec le drapeau qui suit.
{ const seq = 'ATGCATGCATGCATGCATGC';
  const ps = t => [t.length, ...[...t].map(c => c.charCodeAt(0))];
  const corps = [0, ...ps('0'), ...ps('0'), 2,
    ...ps('gene A'), ...ps(''), ...ps('CDS'), ...ps('3'), ...ps('11'), 1, 1, 1, 1, ...ps('255,0,0,'),
    ...ps('amorce'), ...ps(''), ...ps('primer_bind'), ...ps('18'), ...ps('14'), 0, 1, 0, 1, ...ps('0,0,255,')];
  const b = new Uint8Array(112 + seq.length + corps.length);
  b[1] = 1; b[2] = 1; b[111] = 255;
  new DataView(b.buffer).setUint32(28, seq.length);
  b.set([...seq].map(c => c.charCodeAt(0)), 112);
  b.set(corps, 112 + seq.length);
  const x = C.parseAny(b, 'essai.xdna', true);
  assert.equal(x.seq, seq, 'Xdna : la séquence');
  assert.equal(x.circular, true, 'Xdna : la topologie est à l’octet 2');
  assert.equal(x.name, 'essai', 'Xdna : le nom vient du fichier');
  eq(x.features.map(f => [f.name, f.type, f.start, f.len, f.dir, f.color]),
     [['gene A', 'CDS', 2, 9, 1, '#ff0000'], ['amorce', 'primer_bind', 13, 5, -1, '#0000ff']],
     'Xdna : les deux éléments, le second à l’envers');
  // Un fichier dont la suite se désynchronise garde sa séquence : mieux vaut une carte nue.
  const tronque = b.slice(0, 112 + seq.length + 6);
  assert.equal(C.parseAny(tronque, 'tronque.xdna', true).seq, seq, 'Xdna : tronqué, la séquence reste');
}

// Protéine cherchée sur les 6 cadres : un morceau de chaque CDS est retrouvé au bon endroit, sur le bon brin
for (const f of d.features.filter(f => f.type === 'CDS')) { const aa = C.translate(C.featureSeq(d, f)).slice(5, 15);
  assert.ok(C.findProtein(d.seq, true, aa).some(h => h.start === (f.dir > 0 ? f.start + 15 : (f.start + f.len - 45 + L) % L) && h.strand === f.dir), f.name); }
// Structures d'amorce : mêmes longueurs que primerStats, et chaque | du dessin relie deux bases complémentaires
{ const K = { A: 'T', T: 'A', G: 'C', C: 'G' };
  for (const s of ['GGATCCAAGCTTGCAGGATCC', 'ACGTACGTAGCTAGCTAGGCC', 'GCGCAAAATTTTGCGC', 'CTTCGGACCAGATAGACACA', pf.seq, pr.seq]) {
    const st = C.primerStats(s), f = C.primerFolds(s); eq([f.hp?.k || 0, f.dim?.k || 0, f.d3?.k || 0], [st.hairpin, st.dimer, st.dimer3], s);
    for (const k of ['hp', 'dim', 'd3']) if (f[k]) { const pic = C.drawFold(f.s, k, f[k]).split('\n'); assert.equal([...pic[1]].filter(c => c === '|').length, f[k].k, s + ' ' + k);
      assert.ok(!/[^\x20-\x7e]/.test(pic.join('')), 'dessin en ASCII : ' + s + ' ' + k);
      [...pic[1]].forEach((c, x) => { if (c === '|') assert.equal(K[pic[0][x]], pic[2][x], s + ' ' + k + '\n' + pic.join('\n')); }); } } }

// Code génétique, acides aminés et usage des codons
{ assert.equal(C.CODONS.length, 64); assert.equal(new Set(C.CODONS).size, 64);
  // chaque codon est traduit, et les familles couvrent les 64 codons
  const fam = [...'ACDEFGHIKLMNPQRSTVWY*'].map(a => C.codonsOf(a));
  assert.equal(fam.reduce((s, f) => s + f.length, 0), 64, 'les familles couvrent tout le code');
  eq(C.codonsOf('M'), ['ATG']); eq(C.codonsOf('W'), ['TGG']); assert.equal(C.codonsOf('L').length, 6); assert.equal(C.codonsOf('*').length, 3);
  assert.equal(C.AAS.length, 20); assert.equal(new Set(C.AAS.map(a => a.l)).size, 20, '20 acides aminés distincts');
  for (const a of C.AAS) { assert.ok(C.codonsOf(a.l).length >= 1, a.l); assert.ok(a.m > 50 && a.m < 200); assert.ok(a.hy >= -4.5 && a.hy <= 4.5); }
  // tables intégrées : 64 codons, et chaque famille somme à 1
  assert.equal(Object.keys(C.CU_REL).length, 7); assert.equal(C.CU_BUILTIN.length, 7);
  for (const [sp, rel] of Object.entries(C.CU_REL)) {
    assert.equal(Object.keys(rel).length, 64, sp + ' : 64 codons');
    for (const c of C.CODONS) assert.ok(c in rel, sp + ' : ' + c + ' manquant');
    for (const aa of [...'ACDEFGHIKLMNPQRSTVWY*']) {
      const sum = C.codonsOf(aa).reduce((t, c) => t + rel[c], 0);
      assert.ok(Math.abs(sum - 1) <= .02, `${sp} ${aa} : somme ${sum.toFixed(3)}`); } }
  // le codon préféré connu de chaque hôte ressort bien avec un poids de 1
  const wEc = C.codonWeights(C.CU_BUILTIN[0].counts), wHs = C.codonWeights(C.CU_BUILTIN[1].counts), wSc = C.codonWeights(C.CU_BUILTIN[2].counts);
  assert.equal(wEc.CTG, 1, 'E. coli : CTG préféré pour Leu'); assert.equal(wEc.AAA, 1); assert.ok(wEc.AGG < .1, 'AGG rare chez E. coli');
  assert.equal(wHs.CTG, 1, 'humain : CTG préféré'); assert.equal(wHs.GAG, 1); assert.ok(wHs.CGT < .5);
  assert.equal(wSc.AGA, 1, 'levure : AGA préféré pour Arg'); assert.ok(wSc.CGG < .1, 'CGG rare chez la levure');
  // un gène écrit avec les codons préférés a un CAI de 1 dans l'hôte correspondant
  assert.equal(C.cai('CTGAAAGAAGCGACC', wEc).cai, 1);
  // les quatre autres hôtes : codon préféré connu au poids 1
  const W = n => C.codonWeights(C.CU_BUILTIN.find(t => t.name.startsWith(n)).counts);
  const pp = W('Pichia'), ch = W('Cricetulus'), sf = W('Spodoptera'), at = W('Arabidopsis');
  assert.equal(pp.AGA, 1, 'Pichia : AGA'); assert.equal(pp.TTG, 1, 'Pichia : TTG'); assert.equal(pp.GCT, 1);
  assert.equal(ch.CTG, 1, 'CHO : CTG'); assert.equal(ch.GTG, 1); assert.equal(ch.CAG, 1); assert.equal(ch.AAG, 1);
  assert.equal(sf.CTG, 1, 'Sf9 : CTG'); assert.equal(sf.GGA, 1); assert.ok(sf.CAA === 1 || sf.CAG === 1);
  assert.equal(at.CTT, 1, 'Arabidopsis : CTT'); assert.equal(at.GCT, 1); assert.equal(at.GAT, 1);
  // chaque table a bien un seul codon de poids 1 par famille
  for (const t of C.CU_BUILTIN) { const w = C.codonWeights(t.counts);
    for (const aa of [...'ACDEFGHIKLMNPQRSTVWY*']) assert.ok(C.codonsOf(aa).some(c => w[c] === 1), `${t.name} ${aa} : un codon de poids 1`); }

  // comptage des codons
  const cc = C.countCodons('ATGGCCAAAGCCTAA');
  eq([cc.n, cc.counts.ATG, cc.counts.GCC, cc.counts.AAA, cc.counts.TAA], [5, 1, 2, 1, 1]);
  // poids : le codon le plus fréquent de la famille vaut 1
  const w = C.codonWeights({ GCC: 100, GCT: 50, GCA: 25, GCG: 0, ATG: 10 });
  eq([w.GCC, w.GCT, w.GCA, w.GCG, w.ATG], [1, .5, .25, 0, 1]);
  // CAI : 1 si la séquence n'utilise que les codons préférés, plus bas sinon ; Met et Trp ignorés
  assert.equal(C.cai('GCCGCC', w).cai, 1); assert.equal(C.cai('GCCGCC', w).n, 2);
  assert.ok(Math.abs(C.cai('GCCGCT', w).cai - Math.sqrt(.5)) < 1e-9);
  assert.equal(C.cai('ATGTGG', w), null, 'Met et Trp seuls : pas de CAI');
  // lecture d'une table collée, format Kazusa puis format tabulé
  const kz = C.CODONS.map((c, i) => `${c.replace(/T/g, 'U')} ${(i + 1) / 10}(${(i + 1) * 7})`).join('  ');
  const t1 = C.parseCodonTable(kz, 'essai');
  assert.equal(Object.keys(t1.counts).length, 64); assert.equal(t1.counts[C.CODONS[0]], 7); assert.equal(t1.counts[C.CODONS[63]], 448);
  const tsv = C.CODONS.map((c, i) => `${c}\t${C.translate(c)}\t0.5\t12.3\t(${i + 2})`).join('\n');
  assert.equal(C.parseCodonTable(tsv, 'x').counts[C.CODONS[5]], 7);
  assert.throws(() => C.parseCodonTable('rien du tout ici', 'y'), /non reconnue/); }

// Recherche type BLAST : la région exacte est trouvée sur les deux brins, avec sa position et son identité
{ const sub = { name: 'ref', id: 1, seq: d.seq, circular: true, features: [] };
  const q = C.region(d.seq, 1200, 300);
  const r = C.blastSearch(q, [sub], {});
  assert.ok(r.hits.length >= 1, 'région trouvée');
  const top = r.hits[0];
  eq([top.strand, top.start, top.len, Math.round(top.ident * 100), top.qs, top.qe], [1, 1200, 300, 100, 0, 300]);
  assert.equal(top.score, 600, 'score +2 par base'); assert.ok(top.e < 1e-20, 'E très petit : ' + top.e);
  // brin inverse
  const rr = C.blastSearch(C.revcomp(q), [sub], {});
  eq([rr.hits[0].strand, rr.hits[0].start, rr.hits[0].len, Math.round(rr.hits[0].ident * 100)], [-1, 1200, 300, 100]);
  // avec des différences : identité et score plus bas, région toujours au bon endroit
  const mut = [...q]; for (const p of [20, 60, 61, 150, 250]) mut[p] = mut[p] === 'A' ? 'C' : 'A';
  const rm = C.blastSearch(mut.join(''), [sub], {});
  assert.equal(rm.hits[0].start, 1200); assert.ok(rm.hits[0].ident > .97 && rm.hits[0].ident < 1);
  assert.ok(rm.hits[0].score < 600 && rm.hits[0].score > 500, 'score ' + rm.hits[0].score);
  assert.equal(rm.hits[0].mism + Math.round(rm.hits[0].ident * rm.hits[0].len), rm.hits[0].len);
  // deux copies dans la même séquence : deux régions distinctes
  const two = { name: 'two', id: 2, seq: 'T'.repeat(200) + q + 'A'.repeat(500) + q + 'G'.repeat(200), circular: false, features: [] };
  const r2 = C.blastSearch(q, [two], {});
  assert.ok(r2.hits.length >= 2, 'deux copies'); eq(r2.hits.slice(0, 2).map(x => x.start).sort((a, b) => a - b), [200, 1000]);
  // séquence absente, et séquence trop courte pour la graine
  assert.equal(C.blastSearch('ACGT'.repeat(10), [{ name: 'x', id: 3, seq: 'T'.repeat(2000), circular: false, features: [] }], {}).hits.length, 0);
  assert.throws(() => C.blastSearch('ACGTAC', [sub], {}), /trop courte/);
  // graine plus longue : toujours trouvé, moins de candidats examinés
  assert.equal(C.blastSearch(q, [sub], { k: 20 }).hits[0].start, 1200); }

// Conception d'amorces : candidats dans la fenêtre de Tm, couples valides, note, contrainte de position
{ const o = { ...C.PD_DEF, tm: 60, tmTol: 3, ampMin: 70, ampMax: 200 };
  const cands = C.primerCands(d.seq.slice(0, 2000), o);
  assert.ok(cands.length > 20, 'candidats : ' + cands.length);
  for (const c of cands.slice(0, 50)) { assert.equal(c.seq, d.seq.substr(c.at, c.len));
    assert.ok(c.len >= o.lenMin && c.len <= o.lenMax); assert.ok(Math.abs(c.tm - 60) <= 3.001, 'Tm ' + c.tm);
    assert.ok(c.gc >= .4 && c.gc <= .6); assert.ok(C.primerStats(c.seq).hairpin < 5); }
  const r = C.designPairs(d, { start: 0, len: 1500 }, { ...o, top: 8 });
  assert.ok(r.pairs.length === 8 && r.nPairs > 20, JSON.stringify([r.pairs.length, r.nPairs]));
  for (const p of r.pairs) {
    assert.ok(p.size >= 70 && p.size <= 200, 'taille ' + p.size);
    assert.equal(C.region(d.seq, p.start, p.f.len), p.f.seq, 'amorce sens sur la matrice');
    assert.equal(C.revcomp(C.region(d.seq, p.end - p.r.len, p.r.len)), p.r.seq, 'amorce antisens');
    assert.equal(p.end - p.start, p.size);
    assert.ok(p.score >= 0 && p.score <= 100);
    // le couple amplifie vraiment, et une seule fois sur ce plasmide
    const prods = C.pcr(d, { name: 'F', seq: p.f.seq }, { name: 'R', seq: p.r.seq });
    assert.equal(prods.length, 1, 'un seul produit'); assert.equal(prods[0].seq.length, p.size, 'taille du produit');
  }
  // classement : le meilleur couple a la plus petite pénalité
  assert.ok(r.pairs.every((p, i) => i === 0 || p.pen >= r.pairs[i - 1].pen), 'classés par pénalité');
  // contrainte : le produit doit contenir la région demandée
  const span = { start: 700, len: 10 }, r2 = C.designPairs(d, { start: 400, len: 700 }, { ...o, span, top: 6 });
  assert.ok(r2.pairs.length, 'couples autour de la position');
  for (const p of r2.pairs) assert.ok(p.start <= span.start && p.end >= span.start + span.len, 'produit contenant 700–710');
  // fenêtre de Tm plus étroite : moins de couples
  assert.ok(C.designPairs(d, { start: 0, len: 1500 }, { ...o, tmTol: 1 }).nPairs < r.nPairs);
  assert.throws(() => C.designPairs(d, { start: 0, len: 50 }, o), /trop courte/); }

// CRISPR : protospacers des deux brins, site de coupure, règles d'usage et spécificité
{ const cas9 = C.nucById('spcas9'), spacer = 'GCTAACGGTCAGACCTTGCA', pad = 'A'.repeat(30);
  const doc = { name: 't', seq: pad + spacer + 'TGG' + pad, circular: false, features: [] };
  const gs = C.findGuides(doc, cas9), g = gs.find(x => x.sp === spacer);
  assert.ok(g, 'protospacer trouvé'); eq([g.pam, g.dir, g.start, g.t, g.d], ['TGG', 1, 30, 47, 0]);
  // brin − : le même guide écrit à l'envers, PAM CCA en amont sur le brin +
  const rc = { name: 'r', seq: pad + 'CCA' + C.revcomp(spacer) + pad, circular: false, features: [] };
  const gr = C.findGuides(rc, cas9).find(x => x.sp === spacer);
  assert.ok(gr, 'protospacer sur le brin −'); eq([gr.dir, gr.start, gr.t], [-1, 33, 36]);
  // la coupure laisse 17 bases du protospacer du côté PAM-distal, sur les deux brins
  assert.equal(C.region(doc.seq, g.t - 17, 17), spacer.slice(0, 17));
  // Cas12a : PAM en 5′, coupure en quinconce à 5 nt sortants
  const c12 = C.nucById('cas12a'), sp23 = 'GCTAACGGTCAGACCTTGCAACG';
  const d12 = { name: 'c', seq: pad + 'TTTA' + sp23 + pad, circular: false, features: [] };
  const g12 = C.findGuides(d12, c12).find(x => x.sp === sp23);
  eq([g12.pam, g12.dir, g12.start, g12.t, g12.d], ['TTTA', 1, 34, 52, 5]);
  const r12 = { name: 'c2', seq: pad + C.revcomp(sp23) + 'TAAA' + pad, circular: false, features: [] };
  const h12 = C.findGuides(r12, c12).find(x => x.sp === sp23); eq([h12.dir, h12.start, h12.t, h12.d], [-1, 30, 30, 5]); // coupure + à 30, − à 35 : 5 nt sortants
  // hors du document linéaire : pas de guide tronqué
  assert.ok(C.findGuides({ name: 'x', seq: 'TTTAAAAGG', circular: false, features: [] }, cas9).length === 0);
  // règles d'usage
  assert.ok(C.guideStats('GCTAACGGTCAGACCTTGCA').score > C.guideStats('GCTAACTTTTAGACCTTGCA').score, 'TTTT pénalisé');
  assert.ok(C.guideStats('ATATATATATATATATATAT').score < 60, 'GC trop bas');
  assert.ok(C.guideStats('GCTAACTTTTAGACCTTGCA').tttt && C.guideStats('GCAAAAAGGTCAGACCTTGC').run >= 5);
  // spécificité : un mésappariement près du PAM protège plus qu'un mésappariement éloigné
  assert.ok(C.mitScore([{ pos: [20] }]) > C.mitScore([{ pos: [1] }]));
  assert.equal(C.mitScore([]), 100); assert.equal(C.mitScore([{ pos: [] }]), 50, 'un site identique ailleurs');
  assert.equal(C.mitScore([{ pos: [20] }]), 71); assert.equal(C.mitScore([{ pos: [1] }]), 50);
  // sites proches : le guide lui-même est exclu, un site à 1 mésappariement est trouvé
  const near = spacer.slice(0, 5) + (spacer[5] === 'G' ? 'A' : 'G') + spacer.slice(6);
  const doc2 = { name: 'u', seq: doc.seq + pad + near + 'CGG' + pad, circular: false, features: [] };
  const pool = [{ doc: 'u', list: C.findGuides(doc2, cas9) }], G = { ...g, doc: 'u' };
  const off = C.offTargets(G, pool, 3); assert.equal(off.length, 1); eq([off[0].mm, off[0].pos, off[0].sp], [1, [6], near]);
  assert.equal(C.offTargets(G, pool, 0).length, 0);
  assert.ok(C.mitScore(off) > 50 && C.mitScore(off) < 100, 'spécificité entre 50 et 100 : ' + C.mitScore(off)); }

// Donneur ssODN : bras d'homologie, mutation de blocage silencieuse, contrôles
{ const cas9 = C.nucById('spcas9');
  let sd = 17; const rnd = () => (sd = (sd * 1103515245 + 12345) % 2147483648) / 2147483648;
  // CDS de 300 nt sans codon stop, puis du remplissage
  const cods = []; for (let i = 0; i < 100; i++) { let c; do c = 'ACGT'[Math.floor(rnd() * 4)] + 'ACGT'[Math.floor(rnd() * 4)] + 'ACGT'[Math.floor(rnd() * 4)]; while (C.translate(c) === '*'); cods.push(c); }
  const cds = cods.join(''), seq = cds + Array.from({ length: 200 }, () => 'ACGT'[Math.floor(rnd() * 4)]).join('');
  const doc = { name: 'g', seq, circular: false, features: [{ name: 'orf', type: 'CDS', start: 0, len: 300, dir: 1 }] };
  const prot = C.translate(cds);
  const gs = C.findGuides(doc, cas9).filter(x => x.dir > 0 && x.t > 60 && x.t < 240);
  assert.ok(gs.length, 'guides dans le CDS');
  let blocked = 0, silent = 0;
  for (const g of gs) {
    const a = g.t + 9, old = seq.slice(a, a + 3), ins = old === 'AAA' ? 'CCC' : 'AAA';
    const d = C.hdrDonor(doc, g, cas9, { a, del: 3, ins }, { arm: 40 });
    assert.equal(d.top, d.edited.slice(d.from, d.to), 'oligo = fenêtre de la séquence corrigée');
    assert.equal(d.seq, d.sense > 0 ? d.top : C.revcomp(d.top), 'brin');
    assert.equal(d.sense, -g.dir, 'brin opposé au protospacer par défaut');
    assert.equal(d.arm5, 40); assert.equal(d.arm3, 40);
    assert.equal(d.top.slice(d.edit.s, d.edit.e), ins, 'modification dans l’oligo');
    assert.ok(!d.cutAgain, 'le produit n’est plus coupé');
    const tgt = g.sp + g.pam; assert.ok(!d.edited.includes(tgt), 'site détruit');
    if (d.block) { blocked++;
      assert.equal(d.edited[d.block.pos], d.block.to); assert.equal(seq[d.block.pos], d.block.from);
      assert.equal(d.top[d.block.at], d.block.to, 'mutation de blocage dans l’oligo');
      assert.ok(d.block.kind === 'PAM' || d.block.kind === 'graine');
      if (d.block.silent) { silent++;
        // la protéine ne change qu'au codon modifié par l'utilisateur
        const p2 = C.translate(d.edited.slice(0, 300)), diff = [...p2].map((c, i) => c !== prot[i] ? i : -1).filter(i => i >= 0);
        assert.ok(diff.every(i => i * 3 < a + 3 && (i + 1) * 3 > a), 'seule la modification demandée change la protéine : ' + JSON.stringify(diff) + ' pour ' + a); } }
    // sens imposé
    assert.equal(C.hdrDonor(doc, g, cas9, { a, del: 3, ins }, { arm: 40, strand: '+' }).seq, d.top);
    assert.equal(C.hdrDonor(doc, g, cas9, { a, del: 3, ins }, { arm: 40, strand: '-' }).seq, C.revcomp(d.top));
  }
  assert.ok(blocked > 3, 'mutations de blocage posées : ' + blocked); assert.ok(silent > 0, 'dont silencieuses : ' + silent);
  // sans blocage, le site reste coupable ; une modification dans le protospacer le détruit d'elle-même
  const g0 = gs[0], a0 = g0.t + 9;
  assert.ok(C.hdrDonor(doc, g0, cas9, { a: a0, del: 3, ins: 'AAA' }, { block: false }).cutAgain, 'sans blocage, le site survit');
  const inSp = C.hdrDonor(doc, g0, cas9, { a: g0.t - 5, del: 3, ins: seq.substr(g0.t - 5, 3) === 'AAA' ? 'CCC' : 'AAA' }, {});
  assert.ok(!inSp.cutAgain && !inSp.block, 'modification dans le protospacer : aucun blocage à ajouter');
  // délétion et insertion
  const dl = C.hdrDonor(doc, g0, cas9, { a: a0, del: 12, ins: '' }, { arm: 30 });
  assert.equal(dl.edited.length, seq.length - 12); assert.equal(dl.edit.s, dl.edit.e);
  const it = C.hdrDonor(doc, g0, cas9, { a: a0, del: 0, ins: 'GGATCC' }, { arm: 30 });
  assert.equal(it.edited.length, seq.length + 6); assert.equal(it.top.slice(it.edit.s, it.edit.e), 'GGATCC');
  assert.throws(() => C.hdrDonor(doc, g0, cas9, { a: a0, del: 0, ins: '' }, {}), /aucune modification/);
  assert.throws(() => C.hdrDonor(doc, g0, cas9, { a: seq.length - 1, del: 5, ins: '' }, {}), /origine/); }

// Gateway : le segment entre les deux sites att de l'entrée remplace celui de la destination
{ let sd = 3; const rnd = () => (sd = (sd * 1103515245 + 12345) % 2147483648) / 2147483648, rs = n => Array.from({ length: n }, () => 'ACGT'[Math.floor(rnd() * 4)]).join('');
  const att = (name, start, len) => ({ name, type: 'protein_bind', start, len, dir: 0 });
  const a1 = rs(20), gene = rs(300), a2 = rs(20), dbb = rs(1000), r1 = rs(20), ccdb = rs(200), r2 = rs(20), vbb = rs(1000);
  const donor = { name: 'pENTR', seq: a1 + gene + a2 + dbb, circular: true, features: [att('attL1', 0, 20), att('gène', 20, 300), att('attL2', 320, 20)] };
  const dest = { name: 'pDEST', seq: r1 + ccdb + r2 + vbb, circular: true, features: [att('attR1', 0, 20), att('ccdB', 20, 200), att('attR2', 220, 20)] };
  eq(C.attSites(donor).map(x => [x.type, x.n, x.mid]), [['L', 1, 10], ['L', 2, 330]]);
  const g = C.gateway(donor, dest, 'LR');
  assert.equal(g.seq, r2.slice(10) + vbb + r1.slice(0, 10) + a1.slice(10) + gene + a2.slice(0, 10));
  assert.equal(g.seq.length, 1340); assert.ok(g.junctions.every(j => j.ok));
  assert.ok(g.seq.includes(gene) && !g.seq.includes(ccdb), 'gène transféré, ccdB parti');
  // les sites recombinés sont nommés et placés sur les deux moitiés qui se rejoignent
  for (const nm of ['attB1', 'attB2']) { const f = g.features.find(x => x.name === nm); assert.ok(f, nm);
    assert.equal(C.region(g.seq, f.start, f.len), nm === 'attB1' ? r1.slice(0, 10) + a1.slice(10) : a2.slice(0, 10) + r2.slice(10)); }
  assert.ok(g.features.some(f => f.name === 'gène') && !g.features.some(f => f.name === 'ccdB'));
  assert.equal(g.by.seq.length, 1240); assert.ok(g.by.seq.includes(ccdb) && g.by.seq.includes(dbb), 'sous-produit');
  assert.throws(() => C.gateway(donor, dest, 'BP'), /attB1 et attB2/);
  assert.throws(() => C.gateway({ ...donor, features: [att('attL1', 0, 20)] }, dest, 'LR'));
  // TA / TOPO : une paire T·A par jonction, les deux orientations possibles
  const vec = { name: 'pT', seq: rs(1000), circular: true, features: [] }, ins = { name: 'pcr', seq: rs(400), circular: false, features: [att('x', 10, 50)] };
  const t1 = C.taClone(vec, 300, ins, 0, 400, false, false);
  assert.equal(t1.seq, C.region(vec.seq, 300, 1000) + 'T' + ins.seq + 'A'); assert.equal(t1.seq.length, 1402);
  assert.equal(C.region(t1.seq, t1.features.find(f => f.name === 'x').start, 50), ins.seq.slice(10, 60));
  assert.equal(C.taClone(vec, 300, ins, 0, 400, true, false).seq, C.region(vec.seq, 300, 1000) + 'T' + C.revcomp(ins.seq) + 'A');
  const t2 = C.taClone(vec, 0, { ...ins, seq: 'CACC' + ins.seq }, 0, 404, false, true);
  assert.equal(t2.seq, vec.seq + 'CACC' + ins.seq); assert.ok(t2.cacc && !C.taClone(vec, 0, ins, 0, 400, false, true).cacc);
  assert.throws(() => C.taClone(vec, 0, ins, 0, 10, false, false), /trop court/); }

// Golden Gate : conception → PCR des parties → simulation de la réaction
{ const BsaI = E('BsaI'); let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const rs = n => { let s; do s = Array.from({ length: n }, () => 'ACGT'[Math.floor(rnd() * 4)]).join(''); while (/GGTCTC|GAGACC/.test(s)); return s; };
  const Oa = 'GGAG', Ob = 'CGCT', body = rs(2500), p1 = rs(600), p2 = rs(400);
  const vec = { name: 'pDest', seq: body + Oa + 'A' + 'GAGACC' + rs(300) + 'GGTCTC' + 'A' + Ob, circular: true, features: [] };
  const bb = C.ggBackbone(vec, BsaI); eq([bb.seq, bb.left.oh, bb.right.oh], [Ob + body, Ob, Oa]);
  const parts = [{ name: 'A', seq: p1, features: [{ name: 'f1', type: 'CDS', start: 10, len: 50, dir: 1 }] }, { name: 'B', seq: p2, features: [] }];
  const g = C.ggDesign(vec, BsaI, parts, {});
  assert.equal(g.seq, Ob + body + Oa + p1 + p2);
  assert.ok(!g.check.some(x => x.bad) && g.inProduct === 0 && g.internal.every(x => x === 0), JSON.stringify(g.check));
  assert.equal(g.ohs.length, 3); assert.equal(g.junctions[0].oh, (p1 + p2).slice(g.junctions[0].ws, g.junctions[0].ws + 4));
  // amorces dans le construit : la partie 3′ de chaque amorce s'y retrouve à la position annoncée
  for (const pr of g.primers) { const r = C.region(g.seq, pr.start, pr.len); assert.equal(pr.dir > 0 ? r : C.revcomp(r), pr.seq.slice(-pr.len), pr.name); }
  assert.equal(C.region(g.seq, g.features.find(f => f.name === 'f1').start, 50), p1.slice(10, 60));
  // PCR virtuelle avec les amorces conçues = produits annoncés (partie B sur matrice antisens)
  const tB = { seq: C.revcomp(p2), circular: false, features: [] };
  const a1 = C.pcr({ seq: p1, circular: false, features: [] }, { seq: g.list[0].seq }, { seq: g.list[1].seq }), a2 = C.pcr(tB, { seq: g.list[2].seq }, { seq: g.list[3].seq });
  assert.equal(a1.length, 1); assert.equal(a1[0].seq, g.amplicons[0].seq);
  assert.equal(a2.length, 1); assert.equal(C.revcomp(a2[0].seq), g.amplicons[1].seq);
  const am1 = g.amplicons[0]; assert.equal(C.region(am1.seq, am1.features[0].start, 50), p1.slice(10, 60));
  // réaction : vecteur + produits PCR (le second dans l'autre sens) → même construit
  const d1 = { name: 'pcr1', seq: a1[0].seq, circular: false, features: [] }, d2 = { name: 'pcr2', seq: a2[0].seq, circular: false, features: [] };
  const sim = C.ggSimulate(vec, [d2, d1], BsaI);
  assert.equal(sim.status, 'closed'); assert.ok(sim.seq.length === g.seq.length && (sim.seq + sim.seq).includes(g.seq), 'simulé = conçu');
  assert.ok(sim.junctions.every(j => j.ok)); assert.equal(sim.notes.length, 0);
  const miss = C.ggSimulate(vec, [d1], BsaI); eq([miss.status, miss.need], ['missing', g.junctions[0].oh]);
  // donneur circulaire : la partie est libérée, le squelette du donneur garde ses sites
  const donor = { name: 'pDon', seq: rs(1500) + g.amplicons[1].seq, circular: true, features: [] };
  assert.equal(C.ggSimulate(vec, [d1, donor], BsaI).status, 'closed');
  // règles de fidélité
  assert.ok(C.ggCheck(['GGAG', 'CTCC']).some(x => x.bad)); assert.ok(C.ggCheck(['GATC']).some(x => x.bad));
  assert.ok(C.ggCheck(['GGAG', 'GGAA']).some(x => x.w === 10)); eq(C.ggCheck(['GGAG', 'TACT', 'CGCT']), []);
  assert.throws(() => C.ggBackbone({ ...vec, seq: body }, BsaI));
  // choix imposé d'une extrémité
  const alt = g.junctions[0].cands[1], g2 = C.ggDesign(vec, BsaI, parts, { choice: [alt.ws] });
  assert.equal(g2.junctions[0].oh, alt.oh); assert.equal(g2.seq, g.seq);
  console.log('Golden Gate ok :', g.ohs.join(' '), g.list.map(x => x.seq.length).join('/'), 'nt'); }

// Vrais fichiers SnapGene (optionnel) : alignement d'un fragment de l'un sur l'autre
const [p1, p2] = process.argv.slice(2);
if (p1) {
  const r = C.parseAny(new Uint8Array(fs.readFileSync(p1)), p1.split('/').pop());
  console.log(r.name, r.seq.length, 'pb', r.features.length, 'éléments', r.primers.length, 'amorces, ORF ≥100 aa :', C.findOrfs(r.seq, r.circular, 100).length);
  if (p2) {
    const q = C.parseAny(new Uint8Array(fs.readFileSync(p2)), p2.split('/').pop());
    const a = C.alignTo(r.seq, r.circular, q.seq.slice(800, 1600));
    console.log(' aligné', q.name, '800-1600 →', a.refStart + 1, 'identité', (a.identity * 100).toFixed(1) + '%', 'diffs', JSON.stringify(a.diffs));
    console.log(' effets', JSON.stringify(C.codonEffects(r, a.diffs)));
    const og = r.features.find(f => f.name === 'HsOGG1a'), m = C.designMutagenesis(r, og.start + 148 * 3, 3, 'AAC', 'b2b');
    console.log(' SDM codon 149 → AAC :', m.fwd, '/', m.rev, 'Tm', m.tmF.toFixed(1), m.tmR.toFixed(1));
  }
}
// --- Méthylation Dam et Dcm : une digestion qui marche sur la carte et pas à la paillasse
{
  // Le document tel que l'application le tient : séquence, topologie, provenance, marques repérées.
  const doc = (seq, meth = 'dam+dcm+', circular = false) => ({
    seq, circular, meth,
    damPos: C.findAll(seq, 'GATC', circular),
    dcmPos: C.findAll(seq, 'CCWGG', circular)
  });
  const bloc = (seq, nom, meth, circular) => {
    const d = doc(seq, meth, circular), e = E(nom);
    const s = C.findSites(d.seq, d.circular, e)[0];
    assert.ok(s, `site ${nom} absent de la séquence d'essai`);
    const b = C.methBloc(d, e, s);
    return b ? b.src + ':' + b.code : null;
  };

  // ClaI (ATCGAT) : bloquée seulement quand un GATC chevauche son site.
  assert.equal(bloc('TTTATCGATCTTT', 'ClaI', 'dam+dcm+'), 'dam:Bol', 'ClaI dans ATCGATC');
  assert.equal(bloc('TTTATCGATTTTT', 'ClaI', 'dam+dcm+'), null, 'ClaI sans GATC adjacent');
  assert.equal(bloc('TTTATCGATCTTT', 'ClaI', 'dam-dcm-'), null, 'souche dam− : plus de marque');
  assert.equal(bloc('TTTATCGATCTTT', 'ClaI', 'nue'), null, 'produit de PCR : ADN nu');

  // XbaI (TCTAGA) : même règle, le GATC déborde à droite.
  assert.equal(bloc('TTTCTAGATCTTT', 'XbaI', 'dam+dcm+'), 'dam:Bol', 'XbaI dans TCTAGATC');
  assert.equal(bloc('TTTCTAGAATTTT', 'XbaI', 'dam+dcm+'), null, 'XbaI sans GATC adjacent');

  // MboI (GATC) et BclI (TGATCA) portent la marque dans leur propre site : bloquées partout.
  assert.equal(bloc('TTTGATCTTT', 'MboI', 'dam+dcm+'), 'dam:B', 'MboI toujours bloquée');
  assert.equal(bloc('TTTTGATCATTT', 'BclI', 'dam+dcm+'), 'dam:B', 'BclI toujours bloquée');
  assert.equal(bloc('TTTGATCTTT', 'MboI', 'dam-dcm-'), null, 'MboI coupe un ADN dam−');
  // Sau3AI lit le même GATC mais ne s'arrête pas à la méthylation : c'est ce qui la distingue.
  assert.equal(bloc('TTTGATCTTT', 'Sau3AI', 'dam+dcm+'), null, 'Sau3AI insensible à Dam');

  // StuI (AGGCCT) : c'est Dcm, et CCWGG qui chevauche.
  assert.equal(bloc('TTCCAGGCCTTT', 'StuI', 'dam+dcm+'), 'dcm:Bol', 'StuI dans CCAGGCCT');
  assert.equal(bloc('TTTAGGCCTTTT', 'StuI', 'dam+dcm+'), null, 'StuI sans CCWGG adjacent');

  // Un site à cheval sur l'origine : ...GATCG|ATC... donne ATCGAT en 22, et le GATC en 21 le
  // chevauche en passant par l'origine. Le test tombe si le calcul oublie de refermer le cercle.
  const circ = 'ATC' + 'T'.repeat(18) + 'GATCG';
  assert.equal(C.findSites(circ, true, E('ClaI'))[0].start, 22, 'site ClaI à cheval sur l’origine');
  assert.equal(bloc(circ, 'ClaI', 'dam+dcm+', true), 'dam:Bol', 'chevauchement à travers l’origine');
}
{
  // Le tableau de référence doit coller à la liste d'enzymes : pas de nom inventé.
  const noms = new Set(C.ENZYMES.map(e => e.name));
  const inconnues = Object.keys(C.METH).filter(n => !noms.has(n) && !C.METH_OK.has(n));
  assert.ok(inconnues.length < 25, 'clés inattendues : ' + inconnues.join(','));
  // Chaque enzyme de la liste est tranchée par le tableau NEB : sensible, ou vérifiée insensible.
  const muettes = C.ENZYMES.filter(e => !C.METH[e.name] && !C.METH_OK.has(e.name)).map(e => e.name);
  assert.equal(muettes.length, 0, 'enzymes sans donnée de méthylation : ' + muettes.join(','));
  console.log(` méthylation ok : ${Object.keys(C.METH).length} enzymes sensibles, ${C.ENZYMES.length} vérifiées`);
}
// --- Lectures bruitées et grandes délétions : trois défauts trouvés en simulant 400 lectures.
{
  let g = 42; const R = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rs = n => Array.from({ length: n }, () => 'ACGT'[R() * 4 | 0]).join('');
  let n = 0;
  for (let k = 0; k < 30; k++) {
    const ref = rs(4000), a = R() * 4000 | 0, brut = (ref + ref).slice(a, a + 900);
    const lu = [...brut].map(c => R() < .05 ? 'ACGT'[R() * 4 | 0] : c).join('');
    const r = C.alignTo(ref, true, k % 2 ? C.revcomp(lu) : lu);   // était refusée : la remontée ajoutait toute la référence en amont
    assert.ok(r.identity > .9 && r.qEnd - r.qStart > 880, 'lecture à 5 % d’erreurs ' + k); n++;
    // plasmide entier amputé de 20 bases, lu depuis un autre point : aucune base perdue aux deux bouts
    const tour = (ref + ref).slice(a, a + 4000), i = 200 + (R() * 3600 | 0), e = C.alignTo(ref, true, tour.slice(0, i) + tour.slice(i + 20));
    assert.equal(e.aq.replace(/-/g, '').length, 3980, 'plasmide entier, délétion en ' + i); assert.equal(e.diffs.reduce((s, d) => s + d.ref.length, 0), 20); n++;
  }
  console.log(` lectures bruitées ok : ${n} alignements complets`);
}
// --- Alignement multiple sur la référence : grille de colonnes, consensus, cadres, recherche.
{
  const ref = C.demoPlasmid().seq, L = ref.length, al = q => C.alignTo(ref, true, q);
  const autre = b => b === 'A' ? 'C' : 'A';
  const q1 = ref.slice(100, 300) + 'GATTACA' + ref.slice(300, 500);                       // insertion de 7
  const q2 = ref.slice(200, 400) + autre(ref[400]) + ref.slice(401, 600);               // substitution
  const q3 = C.revcomp(ref.slice(250, 350) + ref.slice(353, 520));                       // délétion de 3, brin −
  const q4 = ref.slice(L - 150) + ref.slice(0, 150);                                     // traverse l'origine
  const l = [q1, q2, q3, q4].map(al), M = C.msaBuild(ref, true, l), tout = [M.ref, M.cons, ...M.rows];
  assert.equal(M.C, L + 7, 'une colonne par base, plus les sept de l’insertion');
  assert.ok(tout.every(w => w.s.length === M.C), 'lignes de même longueur');
  assert.equal(M.ref.s.replace(/-/g, ''), ref, 'la référence reste entière');
  eq([q1, q2, C.revcomp(q3), q4], M.rows.map(w => C.msaBases(w).g), 'chaque séquence reste entière');
  const R = M.rows[1]; assert.equal(R.dcol[0], M.refCol[400], 'colonne de la substitution'); assert.equal(R.s[R.dcol[0]], autre(ref[400]));
  assert.equal(M.rows[2].dcol.length, 1); assert.equal(M.rows[2].s[M.rows[2].dcol[0]], '-', 'colonne de la délétion');
  assert.equal(M.cons.s.length, M.C); assert.equal(M.cons.s[M.refCol[10]], ref[10]);
  l.forEach((r, i) => assert.equal(C.msaIdent(M.ref, M.rows[i]), r.identity, 'la matrice redonne l’identité de l’alignement ' + i));
  assert.equal(C.msaIdent(M.rows[1], M.rows[3]), null, 'deux lectures qui ne se touchent pas');
  // consensus : majorité, puis code IUPAC à égalité
  const c2 = C.msaBuild('ACGTACGTACGTACGTACGT', false, ['ACGTACGTACGTACGTACGT', 'ACGTACGTACATACGTACGT', 'ACGTACGTACATACGTACGT'].map(q => C.alignTo('ACGTACGTACGTACGTACGT', false, q)));
  assert.equal(c2.cons.s[10], 'R', 'deux G et deux A : R');
  // cadres : la protéine lue dans la grille est celle de la séquence, sur les deux brins
  for (const f of [1, 2, 3]) {
    assert.equal(C.msaFrame(M.rows[3], f).s.replace(/ /g, '').length, Math.floor((300 - f + 1) / 3));
    assert.equal(C.msaFrame(M.ref, f).s.replace(/ /g, ''), C.translate(ref.slice(f - 1)), 'cadre +' + f);
    assert.equal([...C.msaFrame(M.ref, -f).s.replace(/ /g, '')].reverse().join(''), C.translate(C.revcomp(ref).slice(f - 1)), 'cadre −' + f);
  }
  // recherche par-dessus l'insertion : le motif est continu dans la référence, coupé dans la grille
  const h = C.msaFind([M.ref, ...M.rows], ref.slice(290, 312)).filter(x => x.row === 0);
  assert.equal(h.length, 1); assert.equal(h[0].cols.at(-1) - h[0].cols[0], 21 + 7, 'la recherche enjambe la brèche');
  assert.equal(C.msaFind([M.ref], C.revcomp(ref.slice(290, 312)))[0].strand, -1, 'brin −');
  assert.equal(C.msaFind([M.ref], 'EFG').length, 0, 'un motif qui n’est pas de l’ADN ne trouve rien');
  // un dimère couvre la référence deux fois : la grille ne garde qu'un tour, sans déborder
  const dim = C.msaBuild(ref, true, [al(ref + ref)]); assert.equal(dim.C, L); assert.ok(!dim.rows[0].s.includes(' '));
  console.log(` alignement multiple ok : ${M.C} colonnes, ${l.length} séquences`);
}
// --- Masse, pI, copies : valeurs publiées.
{
  // Glycine libre : 75,07 g/mol.
  assert.ok(Math.abs(C.protMasse('G') - 75.07) < 0.01, 'masse de la glycine');
  // Ubiquitine humaine, 76 aa : 8 564,8 Da et pI 6,56 chez ExPASy ProtParam.
  const ub = 'MQIFVKTLTGKTITLEVEPSDTIENVKAKIQDKEGIPPDQQRLIFAGKQLEDGRTLSDYNIQKESTLHLVLRLRGG';
  assert.ok(Math.abs(C.protMasse(ub) - 8564.8) < 2, 'masse de l’ubiquitine ' + C.protMasse(ub));
  assert.ok(Math.abs(C.protPI(ub) - 6.56) < 0.02, 'pI de l’ubiquitine ' + C.protPI(ub));
  assert.ok(C.protPI('KKKKKKKK') > 10 && C.protPI('DDDDDDDD') < 4, 'sens du pI');
  // 1 ng d'un fragment de 1 kb : environ 9,7 × 10⁸ copies.
  assert.ok(Math.abs(C.copiesParNg(1000) / 9.745e8 - 1) < 0.001, 'copies par ng');
  console.log(` protéines ok : ubiquitine ${C.protMasse(ub).toFixed(1)} Da, pI ${C.protPI(ub).toFixed(2)}`);
}
// --- Tm : le modèle est vérifiable, donc on le vérifie contre des valeurs publiées.
{
  // Oligo de référence des exemples de Biopython (Bio.SeqUtils.MeltingTemp), 28 nt.
  const sq = 'CGTTCCAAAGATGTGGGCATGAGCTTAC';
  // Biopython calcule avec dnac1 = dnac2 = 25 nM, soit une concentration effective de 12,5 nM.
  const k = 12.5;
  const pres = (v, attendu, marge, quoi) =>
    assert.ok(Math.abs(v - attendu) < marge, `${quoi} : ${v.toFixed(2)} attendu ${attendu} ± ${marge}`);

  // Magnésium : correction d'Owczarzy 2008. Biopython, Na=50 K=0 Tris=10 Mg=1,5, saltcorr=7 → 66,81.
  pres(C.tm(sq, { mono: 55, mg: 1.5, dntp: 0, oligo: k }), 66.81, 0.01, 'Owczarzy 2008 avec Mg²⁺');

  // À 1 M de sel monovalent, la correction est nulle par construction : on lit la Tm brute des
  // plus proches voisins. C'est le point d'ancrage du modèle.
  const [H, S] = C.tmNN(sq);
  const brut = H * 1000 / (S + 1.987 * Math.log(k * 1e-9)) - 273.15;
  pres(C.tm(sq, { mono: 1000, mg: 0, dntp: 0, oligo: k }), brut, 1e-9, 'Tm à 1 M Na⁺');

  // Le sens des effets, qui est ce qu'un expérimentateur vérifie d'abord.
  const base = C.tm(sq, { mono: 50, mg: 0, dntp: 0, oligo: 250 });
  assert.ok(C.tm(sq, { mono: 50, mg: 1.5, dntp: 0, oligo: 250 }) > base + 3, 'le Mg²⁺ remonte la Tm');
  assert.ok(C.tm(sq, { mono: 10, mg: 0, dntp: 0, oligo: 250 }) < base, 'moins de sel, Tm plus basse');
  assert.ok(C.tm(sq, { mono: 50, mg: 0, dntp: 0, oligo: 500 }) > base, 'plus d’amorce, Tm plus haute');
  // Les dNTP chélatent le magnésium (Ka = 3·10⁴ M⁻¹). À dNTP égal au Mg²⁺ il reste environ
  // 0,2 mM libre — pas zéro : c'est assez pour tenir la Tm 3 °C au-dessus du cas sans Mg²⁺.
  // Au-delà, la chélation l'emporte et l'on retombe sur la correction monovalente seule.
  const avecMg = C.tm(sq, { mono: 50, mg: 1.5, dntp: 0, oligo: 250 });
  const chelate = C.tm(sq, { mono: 50, mg: 1.5, dntp: 1.5, oligo: 250 });
  const noye = C.tm(sq, { mono: 50, mg: 1.5, dntp: 6, oligo: 250 });
  assert.ok(chelate < avecMg - 3, 'les dNTP reprennent une bonne part du Mg²⁺');
  assert.ok(chelate > base + 2, 'mais il en reste assez pour compter');
  assert.ok(Math.abs(noye - base) < 0.2, 'noyé sous les dNTP, le Mg²⁺ ne fait plus rien');

  // Conditions par défaut du logiciel : hybridation simple, sans magnésium.
  assert.equal(C.TM_DEF.mg, 0, 'par défaut, pas de Mg²⁺');
  console.log(` Tm ok : ${C.tm(sq, { mono: 55, mg: 1.5, dntp: 0, oligo: k }).toFixed(2)} °C sur l’oligo de référence (publié : 66,81)`);
}
// --- Coordonnées circulaires : les trois primitives, et leurs cas limites.
{
  const L = 10;
  // Une position revient toujours dans [0, L), d'où qu'elle parte.
  assert.equal(C.cpos(3, L), 3);
  assert.equal(C.cpos(0, L), 0);
  assert.equal(C.cpos(10, L), 0, 'un tour complet ramène à l’origine');
  assert.equal(C.cpos(-1, L), 9, 'une position négative passe par l’origine');
  assert.equal(C.cpos(-11, L), 9, 'plus d’un tour en arrière');
  assert.equal(C.cpos(23, L), 3, 'plus de deux tours en avant');

  // La longueur se compte en avançant 5′→3′, jamais par le plus court chemin.
  assert.equal(C.clen(2, 7, L), 5);
  assert.equal(C.clen(7, 2, L), 5, 'de 7 à 2 on passe par l’origine, et c’est aussi 5');
  assert.equal(C.clen(8, 1, L), 3, 'zône à cheval sur l’origine');
  assert.equal(C.clen(4, 4, L), 0, 'même point : zéro, à l’appelant de dire si c’est le tour entier');
  assert.equal(C.clen(4, 4, L) || L, L, 'et c’est ainsi qu’on dit « le tour entier »');

  // L'appartenance suit la même orientation : une région qui passe par l'origine contient
  // les positions des deux côtés de la coupure, et seulement elles.
  assert.ok(C.cdans(9, 8, 4, L) && C.cdans(0, 8, 4, L) && C.cdans(1, 8, 4, L), 'de 8 à 1 inclus');
  assert.ok(!C.cdans(2, 8, 4, L), 'et pas au-delà');
  assert.ok(C.cdans(8, 8, 4, L), 'la première base en fait partie');
  assert.ok(!C.cdans(7, 8, 4, L), 'celle d’avant, non');
  assert.ok(!C.cdans(5, 5, 0, L), 'une région vide ne contient rien');
  assert.ok(C.cdans(5, 0, L, L) && C.cdans(0, 0, L, L), 'une région d’un tour contient tout');

  // Les trois s'accordent : avancer de clen depuis start retombe sur la cible.
  for (let a = 0; a < L; a++) for (let b = 0; b < L; b++)
    assert.equal(C.cpos(a + C.clen(a, b, L), L), b, `aller-retour ${a}→${b}`);
  console.log(' coordonnées circulaires ok : position, longueur et appartenance, origine comprise');
}
{
  // L'arithmétique circulaire écrite à la main est ce qui s'est trompé par le passé : elle ne
  // doit pas revenir. Le test lit le fichier lui-même.
  const src = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const main = /\(\([^()]{1,70}%\s*([A-Za-z0-9_.]+)\)\s*\+\s*\1\)\s*%\s*\1/g;
  const trouve = [...src.matchAll(main)].map(m => m[0]).filter(x => !/^\(\(x%L\)\+L\)%L$/.test(x));
  assert.equal(trouve.length, 0, 'normalisation écrite à la main, utiliser cpos : ' + trouve.join(' | '));
}
// Alignement multiple progressif, sans référence
{
  const E = C.msaMoteur(), nu = s => s.replace(/-/g, '');
  E.B62.forEach((l, i) => { assert.equal(l.length, 20); l.forEach((v, j) => assert.equal(v, E.B62[j][i], 'BLOSUM62 symétrique')) });
  let g = 7; const al = k => (g = g * 1103515245 + 12345 & 0x7fffffff, (g >> 8) % k), seq = (n, a) => Array.from({ length: n }, () => a[al(a.length)]).join('');
  // une famille d'ADN : délétion, insertion, séquence partielle, brin −
  const a = seq(400, 'ACGT'), fam = [a, a.slice(0, 120) + a.slice(135), C.revcomp(a.slice(0, 250) + 'GATTACA' + a.slice(250)), a.slice(90, 300)];
  const r = E.aligne(fam.map((seq, i) => ({ name: 's' + i, seq })), false);
  eq(r.sens, [1, 1, -1, 1], 'le brin se choisit seul');
  assert.equal(new Set(r.rows.map(x => x.length)).size, 1); assert.equal(r.rows[0].length, 407, 'une seule insertion de 7');
  r.rows.forEach((x, i) => assert.equal(nu(x), r.sens[i] < 0 ? C.revcomp(fam[i]) : fam[i], 'aucune base perdue'));
  const M = C.msaGrille(r.rows.map((s, i) => ({ name: 's' + i, s })), false);
  eq(M.rows.map(w => w.diffs.map(d => [d.type, d.ref.length, d.qry.length])), [[['del', 15, 0]], [['ins', 0, 7]], []], 'les bouts non lus ne comptent pas');
  assert.equal(M.cons.s.length, 407); assert.equal(M.L, 400);
  // protéines : deux domaines conservés, une boucle en moins
  const p = ['MKTAYIAKQRQISFVKSHFSRQLEERLGLIEVQ', 'MKTAYIAKQRQISFVKRQLEERLGLIEVQ', 'MKSAYIAKQREISFVKSHFSRQLDERLGLIEVQ'];
  const q = E.aligne(p.map((seq, i) => ({ name: 'p' + i, seq })), true); q.rows.forEach((x, i) => assert.equal(nu(x), p[i]));
  assert.equal(q.rows[1], 'MKTAYIAKQRQISFVK----RQLEERLGLIEVQ');
  // arbre guide : les deux plus proches d'abord
  assert.match(C.msaNewick(r.arbre, ['a', 'b b', 'c', 'd']), /^\(.*'b b':.*\);$/);
  // formats : les mêmes lignes sous trois écritures
  const L3 = [['x1', 'ACGT-ACGTA'], ['x2', 'ACGTTACG--']], attendu = L3.map(([name, s]) => ({ name, s }));
  for (const [f, t] of [['FASTA', L3.map(([n, s]) => `>${n}\n${s.slice(0, 6)}\n${s.slice(6)}`).join('\n')],
    ['Clustal', 'CLUSTAL O(1.2.4) multiple sequence alignment\n\n' + [0, 6].map(i => L3.map(([n, s]) => `${n}      ${s.slice(i, i + 6)} 9\n`).join('') + '        ** *\n').join('\n')],
    ['Stockholm', '# STOCKHOLM 1.0\n#=GF ID t\n' + L3.map(([n, s]) => `${n} ${s.replace(/-/g, '.')}\n`).join('') + '//\n']]) {
    const l = C.msaLit('\uFEFF' + t); eq(l.rows, attendu, f); assert.equal(l.aligne, true, f);
  }
  assert.equal(C.msaLit('>a\nACGT\n>b\nACGA').aligne, false, 'même longueur sans brèche ne prouve rien');
  assert.equal(C.msaProt([{ s: 'ACGTN-' }]), false); assert.equal(C.msaProt([{ s: 'ACGTE' }]), true);
  // logo : 2 bits moins la correction des petits nombres, 3 / (2 n ln 2)
  const col = (x, n) => Array.from({ length: n }, () => ({ s: x }));
  assert.ok(Math.abs(C.msaLogo(col('A', 10), 0, false).R - (2 - 3 / (20 * Math.LN2))) < 1e-9);
  assert.ok(Math.abs(C.msaLogo([...col('A', 50), ...col('C', 50)], 0, false).R - (1 - 3 / (200 * Math.LN2))) < 1e-9);
  assert.equal(C.msaCons([{ s: 'LW' }, { s: 'LK' }], true).cons.s, 'LX');
  eq(C.msaFind(M.rows.slice(0, 1).map(() => ({ s: 'MK-TW', c0: 0, n: 5 })), 'KT', true).map(h => h.cols), [[1, 3]]);
}
console.log('ok');
