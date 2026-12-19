// Le pont : ce qui est collé entre Obsidian et le code de l'Atelier.
//
// L'application a été écrite pour une page entière. Dans Obsidian elle vit dans un shadow
// root, et deux choses changent : « document » n'est plus la racine de l'arbre où elle
// dessine, et un écouteur posé sur document reçoit l'hôte comme e.target, pas le bouton.
// Ce fichier fabrique un faux document qui répare les deux, sans toucher à la source.
//
// Il est inséré dans le wrapper AVANT le code de l'application, donc les « const document »
// et « const addEventListener » ci-dessous masquent les vrais globaux pour tout ce qui suit.

// --- Classement des 26 écouteurs document.addEventListener de src/ (plus les 9 écouteurs
// --- globaux bare addEventListener), mesuré avec grep dans le dépôt voisin.

// Délégation : le gestionnaire fait e.target.closest(...). Posé sur document, e.target vaut
// l'hôte du shadow et closest() renvoie toujours null : l'interface serait morte.
// S'y ajoutent scroll et toggle, qui ne traversent pas la frontière du shadow (composed:false),
// et copy/cut/paste, qui n'ont de sens que si le focus est déjà dans la vue — les poser sur
// la racine du shadow EST la condition de focus, gratuitement.
const _EV_RACINE = new Set([
  'click', 'dblclick', 'mousedown', 'input', 'change', 'submit', 'contextmenu',
  'mouseover', 'mouseout', 'focusin', 'focusout', 'toggle', 'scroll', 'pointerdown',
  'copy', 'cut', 'paste', 'wheel',
  'dragenter', 'dragleave', 'dragover', 'drop',
]);

// Doivent rester globaux sans condition : un glisser commencé dans la vue continue quand
// le curseur sort du panneau. Posés sur la racine du shadow, pointermove/pointerup
// s'arrêtent net au bord et la poignée reste collée au curseur.
const _EV_GLOBAL = new Set([
  'pointermove', 'pointerup', 'pointercancel', 'mousemove', 'mouseup',
  'visibilitychange',
]);

// Et ceux-là sur window, pas sur document : resize ne se déclenche pas sur document.
// Posé là par erreur, closeMenus() ne serait jamais rappelé au redimensionnement — un
// menu resterait ouvert et mal placé quand on tire sur la poignée d'un panneau d'Obsidian.
const _EV_FENETRE = new Set(['resize', 'orientationchange']);

// Globaux mais conditionnés au focus dans la vue : sinon Ctrl+1…Ctrl+8 (changement de vue)
// et Ctrl+Z (annuler) de l'Atelier se battent avec ceux d'Obsidian depuis n'importe quel
// onglet. Le clavier ne peut pas être posé sur la racine du shadow : quand le focus est sur
// l'hôte lui-même, l'événement ne traverse pas la racine.
const _EV_CLAVIER = new Set(['keydown', 'keyup', 'keypress']);

// Le focus est-il dans la vue ? Quand le focus est dans un shadow root,
// document.activeElement vaut l'hôte : une seule comparaison suffit.
const _dansLaVue = () => _vrai.activeElement === _hote || _hote.contains(_vrai.activeElement);

// On garde le gestionnaire enveloppé pour que removeEventListener retrouve le bon.
const _enveloppes = new Map();

function addEventListener(type, fn, opt) {
  // Un Atelier de service ne regarde personne : son hôte n'est attaché à rien, aucun geste
  // ne lui est destiné, et les écouteurs qu'il poserait sur le document feraient travailler
  // deux applications là où une seule est à l'écran. Il lit des fichiers, c'est tout.
  if (_api && _api.service) return;
  if (_EV_RACINE.has(type)) return _racine.addEventListener(type, fn, opt);
  if (_EV_CLAVIER.has(type)) {
    let g = _enveloppes.get(fn);
    if (!g) _enveloppes.set(fn, g = e => { if (_dansLaVue()) fn(e) });
    return _vrai.addEventListener(type, g, opt);
  }
  if (_EV_FENETRE.has(type)) return _vrai.defaultView.addEventListener(type, fn, opt);
  if (_EV_GLOBAL.has(type)) return _vrai.addEventListener(type, fn, opt);
  // Type non classé : la racine du shadow, qui est le choix sûr (portée restreinte).
  // Si un écouteur d'un nouveau type doit être global, il faut l'ajouter à _EV_GLOBAL.
  return _racine.addEventListener(type, fn, opt);
}

function removeEventListener(type, fn, opt) {
  const cible = _EV_FENETRE.has(type) ? _vrai.defaultView
    : _EV_GLOBAL.has(type) || _EV_CLAVIER.has(type) ? _vrai
      : _racine;
  cible.removeEventListener(type, _enveloppes.get(fn) || fn, opt);
}

// Le faux document. Tout ce qui n'est pas listé ci-dessous passe au vrai document :
// createElement, createTreeWalker, createElementNS, fonts, title… sont inchangés.
const document = new Proxy(_vrai, {
  get(cible, p) {
    switch (p) {
      case 'querySelector': return s => _racine.querySelector(s);
      case 'querySelectorAll': return s => _racine.querySelectorAll(s);
      case 'elementFromPoint': return (x, y) => _racine.elementFromPoint(x, y);
      case 'elementsFromPoint': return (x, y) => _racine.elementsFromPoint(x, y);
      case 'contains': return n => _racine.contains(n);
      case 'activeElement': return _racine.activeElement;
      case 'documentElement': return _hote;   // c'est lui qui porte data-theme et --accent
      case 'body': return _corps;             // le div qui enveloppe l'application
      case 'addEventListener': return addEventListener;
      case 'removeEventListener': return removeEventListener;
    }
    const v = cible[p];
    return typeof v === 'function' ? v.bind(cible) : v;
  },
  set(cible, p, v) { cible[p] = v; return true },
});

// getSelection() sert de garde-fou dans les gestionnaires copy/cut : « si l'utilisateur a
// vraiment sélectionné du texte, laisse le navigateur copier ». Le vrai getSelection() ne
// voit pas dans le shadow ; celui de la racine, si (Chromium, donc Obsidian).
const getSelection = () => (_racine.getSelection ? _racine.getSelection() : _vrai.getSelection());

// --- Un document par onglet d'Obsidian -------------------------------------------------
// L'Atelier rouvre tout seul les documents de la dernière fois. Dans un panneau c'est faux :
// c'est Obsidian qui se souvient de ce qui était ouvert, onglet par onglet. Sans ça, chaque
// nouvelle vue rouvrirait toute la session précédente par-dessus son propre fichier.
// Les déclarations « function » de l'application sont hissées : restoreSession et
// saveSession existent déjà ici, bien qu'écrites plus bas.
restoreSession = () => false;
saveSession = () => { };

// --- Les listes qui viennent du coffre -------------------------------------------------
// L'Atelier lit ses listes avec localStorage.getItem(clé) : les amorces du laboratoire, les
// enzymes du congélateur, les marqueurs de taille. Quand le coffre en fournit une, c'est
// elle qu'on sert, et le navigateur n'est plus consulté pour cette clé.
// Écrire dessus lève : la source est la note du coffre, pas le navigateur. L'Atelier attrape
// déjà cette erreur et le dit — « pour cette session seulement ».
const localStorage = new Proxy(_vraiLS, {
  get(cible, p) {
    if (p === 'getItem') return k => (k in _coffre ? JSON.stringify(_coffre[k]) : cible.getItem(k));
    if (p === 'setItem') return (k, v) => {
      if (k in _coffre) throw new Error(`${k} vient du coffre : modifiez la note, pas le navigateur`);
      cible.setItem(k, v);
    };
    if (p === 'removeItem') return k => { if (!(k in _coffre)) cible.removeItem(k) };
    const v = cible[p];
    return typeof v === 'function' ? v.bind(cible) : v;
  },
});
