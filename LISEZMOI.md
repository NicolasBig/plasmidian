# Plasmidian — maquette

Plugin Obsidian qui fait tourner l'[Atelier Plasmide](../l'Atelier (atelier/src)) dans une vue du
coffre, sous le nom **Plasmidian**. **C'est une maquette**, écrite pour répondre à trois questions avant d'aller plus
loin, pas pour être un plugin fini. Les trois réponses sont plus bas, avec les chiffres.

Ce dépôt ne contient **aucune ligne de l'Atelier**. Il lit le `src/` du dépôt voisin
`l'Atelier (atelier/src)` et en fait une troisième cible, à côté de `index.html` (le fichier unique
qu'on envoie par courriel) et de la version Mac en WKWebView. Une correction se fait
toujours dans `atelier/src/`, jamais ici.

## Installer

```
node scripts/construire.mjs --coffre /chemin/du/coffre
```

Puis, dans Obsidian : Réglages → Modules complémentaires → recharger la liste → activer
« Plasmidian ». La commande **« Ouvrir Plasmidian »** (ou l'icône ADN du ruban) ouvre la
vue. Un double-clic sur un `.gb`, `.gbk`, `.fasta`, `.dna`, `.xdna` ou `.ab1` du coffre l'ouvre
dedans. Le `.ab1` d'un séquençage va dans l'outil d'alignement ; ce n'est pas une carte,
donc l'import ne le prend pas pour un plasmide et la recherche ne le parcourt pas.

**Le dossier de configuration n'est pas toujours `.obsidian`.** Obsidian laisse le
renommer, par exemple en `.obsidian-Prenom`. Un plugin
posé dans le mauvais dossier n'existe pas pour Obsidian — il ne le voit pas, ne l'affiche
pas, et aucun message ne le dit. Le script installe donc dans **tous** les `.obsidian*` du
coffre qui contiennent un `plugins/`, et il pose le `.hotreload` au passage.

Sauf dans un coffre partagé, où il y a un dossier de configuration **par personne** —
un coffre d'équipe en a un par membre. Y installer partout, c'est installer
chez les collègues. Au-delà de deux dossiers le script s'arrête, dit lesquels il a trouvés,
et attend qu'on choisisse :

```
node scripts/construire.mjs --coffre /chemin/du/coffre --conf .obsidian-Prenom
```

`node scripts/construire.mjs` seul écrit dans `dist/` (`main.js`, `manifest.json`,
`styles.css`). Il refuse de construire si atelier/src est absent, et dit où le mettre.

## Vérifier

```
node tests/banc.mjs
```

`tests/banc.html` est un faux Obsidian — ses variables CSS, sa classe `theme-dark` sur
`body`, ses extensions du DOM, son module `obsidian`, son coffre inscriptible — dans un
vrai Chromium, avec un faux coffre calqué sur le vrai. **284 mesures, toutes au vert.**

Chaque règle a son essai de casse, pour que le banc ne mesure pas rien :

| ce qu'on casse | mesures qui tombent |
|---|---|
| `click` renvoyé sur `document` | 4 |
| `--panel` retiré du pont de thème | 2 |
| la réécriture `:root` → `:host` retirée | 5 |
| `:host[…]` au lieu de `:host(…)` | la construction s'arrête |
| l'ajout à la bibliothèque après écriture | 1 |
| le suffixe anti-écrasement des notes | 1 |
| le pont de la sélection retiré | 1 |
| la protection du trait dans les notes d'enzymes | 4 |
| le filtre « cartographiable » sur les enzymes | 3 |
| le filtre de présence sur les enzymes | 4 |
| le rattrapage des enzymes hors commerce | 5 |
| le retrait de la parenthèse dans les noms de stock | 7 |
| la fiche de stock qui tranche sur la présence | 3 |
| la composition Unicode des chemins | 1 |
| la coupure de la session, le masquage des onglets, le crochet sur `addDoc`, le refus des séquences tronquées, le filtre de dossiers, le pont `localStorage` | 2, 1, 2, 1, 5, 8 |

---

# Les trois questions

## 1. L'application se monte-t-elle dans une vue Obsidian ? — oui

Un `FileView` dont le `contentEl` reçoit un `div` avec un **shadow root ouvert**. Dedans :
la feuille de style de `coque.html`, puis le corps de `coque.html`, puis tout le JavaScript
des 48 modules, dans une fonction.

Mesuré dans le banc : 190 éléments dans le shadow root, 16 boutons construits par le JS
dans `#quicktools`, la carte dessinée en 150 nœuds SVG, le gel en 75. Le document d'essai
est un vrai GenBank circulaire de 60 pb avec un site EcoRI et un CDS ; l'Atelier l'ouvre,
annote, digère et fait migrer les fragments. Voir `apercu-clair.png` et `apercu-sombre.png`.

Le shadow root n'est pas un confort : il met dehors les règles d'Obsidian sur `button`,
`input`, `select` et `table`, qui démoliraient la barre d'outils et les tableaux d'enzymes.

**Le point d'accroche repéré par la commande tient.** `const $=s=>document.querySelector(s)`
dans `src/interface/10-reglages.js` n'a pas été modifié : à la place, `document` lui-même
est un `Proxy` (`src/pont.js`, 90 lignes) qui renvoie `querySelector`, `querySelectorAll`,
`elementFromPoint`, `elementsFromPoint`, `contains`, `activeElement` vers la racine du
shadow, `documentElement` vers l'hôte et `body` vers le `div` enveloppe. Tout le reste
(`createElement`, `createElementNS`, `createTreeWalker`…) passe au vrai document. Les 5
`document.querySelector` écrits en clair ailleurs dans la source sont couverts par le même
proxy, sans exception à écrire.

## 2. Les écouteurs tiennent-ils ? — oui, à condition de les trier, et le tri est fait

C'était le vrai risque et c'est le verdict demandé.

**Le compte.** 26 `document.addEventListener` dans `src/`, plus 19 `addEventListener` nus
(donc sur `window`) que le relevé initial ne comptait pas : 45 appels en tout. À l'exécution
le banc en voit 43 s'enregistrer (deux sont dans des chemins non pris par le document
d'essai) : **29 sur la racine du shadow, 13 sur `document`, 1 sur `window`.**

**Le tri**, type par type :

| Où | Types | Pourquoi |
|---|---|---|
| **Racine du shadow** (29) | `click` ×4, `pointerdown` ×5, `scroll` ×4, `input`, `change`, `submit`, `dblclick`, `contextmenu`, `toggle`, `mouseover`, `focusin`, `focusout`, `copy`, `cut`, `paste`, `dragenter`, `dragleave`, `dragover`, `drop` | de la délégation : le gestionnaire fait `e.target.closest(…)`. Sur `document`, `e.target` vaut l'hôte et `closest()` renvoie `null` — l'interface entière serait morte. S'y ajoutent `scroll` et `toggle`, qui ne traversent pas la frontière du shadow (`composed: false`), et `copy`/`cut`/`paste`, pour qui être posés là **est** la condition de focus. |
| **`document`, sans condition** (11) | `pointermove` ×7, `pointerup` ×4 | un glisser commencé dans la vue doit continuer quand le curseur sort du panneau. Posés sur la racine, la poignée du séparateur et le panoramique de la carte s'arrêtent net au bord. |
| **`document`, conditionné au focus** (2) | `keydown` ×2 | sinon Ctrl+1…Ctrl+8 (changer de vue) et Ctrl+Z (annuler) de l'Atelier se déclenchent depuis n'importe quel onglet d'Obsidian. La condition tient en une ligne : quand le focus est dans un shadow root, `document.activeElement` vaut l'hôte. Le clavier ne peut pas être posé sur la racine : quand le focus est sur l'hôte lui-même, l'événement ne la traverse pas. |
| **`window`** (1) | `resize` | `resize` ne se déclenche **pas** sur `document`. Rangé d'abord avec les autres globaux, `closeMenus()` n'aurait jamais été rappelé au redimensionnement : un menu serait resté ouvert et mal placé quand on tire sur la poignée d'un panneau. Corrigé. |

Statiquement, les 26 `document.addEventListener` se répartissent en 21 sur la racine,
4 sur `document` (`pointermove`, `pointerup`) et 1 conditionné (`keydown`).

Un type non classé part sur la racine du shadow — le choix court. Si un écouteur d'un
nouveau type doit être global, il faut l'ajouter à la main dans `src/pont.js` ; le banc ne
le dira pas.

## 3. Le thème — oui, en 20 lignes, mesuré en clair et en sombre

Les 68 couleurs écrites en dur sont toutes dans le bloc `:root` / `data-theme` de
`coque.html` : rien à chercher ailleurs. Les variables CSS traversent la frontière du
shadow root, donc `src/theme-obsidian.css` les redéfinit sur `:host` et gagne parce qu'il
est collé après.

Mais `:root` lui-même ne désigne rien dans un shadow root : il ne descend pas la frontière.
Les 68 couleurs n'existaient donc pas du tout à l'intérieur de la vue, et c'est ce qui
rendait **les sélections et les sites d'enzymes noirs** : un attribut SVG `fill:var(--enz)`
dont la variable n'a pas de valeur retombe sur son initiale, qui est le noir. La
construction réécrit maintenant le sélecteur en `:host`, qui est la même chose de ce
côté-ci. Attention à la forme : pour viser l'hôte **par un attribut**, il faut
`:host([data-theme="dark"])` et pas `:host[data-theme="dark"]` — la seconde n'est pas une
syntaxe valide et le navigateur jette la règle entière sans rien dire. Le script refuse de
construire s'il voit un `:host[`.

Le pont de thème est posé sur `:host([data-theme])` et pas sur `:host` nu, parce que le
bloc sombre de l'Atelier pèse plus qu'un `:host` simple et gagnerait sinon. À poids égal,
c'est l'ordre qui tranche, et le pont vient après.

Repris d'Obsidian : `--panel`, `--bg`, `--chrome`, `--fg`, `--muted`, `--line`,
`--line-strong`, `--tick`, `--accent`, `--accent-ink`, `--accent-soft`, `--ok`, `--bad`,
`--bad-soft`, `--ui`, `--mono`, et **la sélection** (`--sel`, `--sel-line`). La sélection ne
dit rien sur la séquence — c'est l'endroit où vous avez cliqué — donc elle appartient au
thème, et Obsidian a déjà `--text-selection` pour ça. Elle reste translucide : c'est une
surbrillance posée par-dessus les bases, un aplat opaque les cacherait.

Laissées à l'Atelier : les couleurs de **données** — enzymes, amorces, ORF, gel, codons.
Elles disent quelque chose sur la séquence ; un gel d'agarose est noir chez tout le monde.

Mesuré : en clair le fond réel de `.stage` est `rgb(255, 255, 255)`, en sombre
`rgb(30, 30, 30)`, et l'accent suit celui d'Obsidian (violet sur les captures).

Un détail qui n'était pas prévu : la feuille de l'Atelier a **aussi** un bloc
`@media (prefers-color-scheme: dark)`, qui suit le système et pas Obsidian. Avec un système
clair et un Obsidian sombre, on aurait eu les couleurs de données en version claire sur un
fond noir. La vue pose donc `data-theme` explicitement dans les deux sens, recopié de la
classe `theme-dark` / `theme-light` de `body` et tenu à jour par un `MutationObserver`.
Un second observateur surveille l'hôte lui-même : l'Atelier a son propre réglage de thème,
qui **retire** `data-theme` quand il est sur « automatique », et tout le pont est accroché
à cet attribut. Ici c'est Obsidian qui décide, donc on le repose.

---

---

# Un document par onglet d'Obsidian

La barre d'onglets de documents de l'Atelier faisait doublon avec celle d'Obsidian. Elle est
masquée : un onglet d'Obsidian tient un plasmide, et c'est tout.

Trois choses, et la troisième n'était pas prévue :

- **Les onglets de documents sont masqués** (`#doctabs .dtab:not(.work)` et le bouton « + »).
  Les onglets de **travail** restent — un gel, un clonage en cours n'ont pas d'équivalent
  côté Obsidian, et les masquer couperait le chemin du retour.
- **La restauration de session est coupée** dans la vue. Sans ça, chaque nouvel onglet
  rouvrait toute la session précédente par-dessus son propre fichier. Le banc le vérifie en
  semant une session « FANTOME » dans `localStorage` avant de charger le plugin.
- **Les documents en plus restent dans leur vue.** C'est ce que la mesure a imposé : quatre
  outils lisent `DOCS`, c'est-à-dire plusieurs documents dans la même instance —
  l'alignement (`134-alignement.js`), le gel et ses pistes (`126-gel.js`), Gateway qui prend
  une entrée et un vecteur (`128-clonage.js`), et l'import d'éléments « depuis un autre
  document ouvert » (`90-tableaux.js`). Éparpiller un produit de clonage dans un autre
  onglet d'Obsidian casserait les quatre : comparer le produit à son parent est précisément
  ce qu'on fait avec. Les 22 endroits qui appellent `addDoc` sont presque tous des produits
  d'outils (PCR, Gibson, Golden Gate, Gateway, TA, mutagenèse, HDR).

  Donc : le produit reste dans la vue qui l'a fabriqué, et comme l'Atelier bascule dessus
  aussitôt, un bouton **Documents** apparaît dans l'en-tête de la vue (icône `layers`, menu
  natif d'Obsidian) pour revenir au parent. Il reste caché tant qu'il n'y a qu'un document.
  Une notice dit ce qui vient d'apparaître.

Le banc compte 32 mesures. Les trois nouvelles règles ont été cassées exprès : sans la
coupure de session, 2 mesures tombent ; sans le masquage, 1 ; sans le branchement sur
`addDoc`, 2.

---

# Les amorces viennent du coffre

L'Atelier gardait les amorces du laboratoire dans le navigateur : invisibles, perdues en
changeant de poste. Le coffre en a déjà 209, bien mieux renseignées. Le plugin les lit ;
il n'en garde aucune copie.

**Le mécanisme.** L'Atelier lit ses listes avec `localStorage.getItem(clé)`, et tout passe
par `prLib()` → `loadList('atelier-plasmide.amorces')` — cette clé garde son ancien nom
malgré le renommage du plugin : la source de l'Atelier est partagée par trois cibles, et la
renommer là-bas la renomme pour les trois en laissant derrière ce que les navigateurs ont
déjà gardé. Ce renommage se décide pour l'Atelier, pas depuis le plugin. Le pont remplace
`localStorage` par
un `Proxy`, comme il remplace déjà `document` : les clés que le coffre fournit sont servies
depuis le coffre, les autres passent au vrai navigateur. Zéro ligne changée dans l'Atelier.
Écrire sur une clé du coffre **lève** : la source est la note, pas le navigateur, et
l'Atelier sait déjà dire « pour cette session seulement ».

**La lecture.** Une note = un oligo, et le sens est donné par le champ rempli — mesuré sur
les 209 notes de `Material/Primers` : 107 sens +, 96 sens −, aucune les deux. Le nom vient
du nom de fichier, la description de `Number`, `Usage` et `Location`.

**Ce qui est nettoyé, et ce qui est refusé.** Cinq notes écrivent la séquence groupée par
codons (`CAG GTC GAC…`), parfois avec des espaces insécables venues d'un copier-coller :
nettoyées. Les minuscules et les U d'ARN : convertis. En revanche **deux notes ont une
séquence tronquée par des points de suspension** — `F-HA-HOM1` et `R-HA-HOM2`. Elles ont
l'air de séquences et n'en sont pas ; les poser sur un plasmide donnerait un faux
appariement. Elles sont refusées et nommées dans les réglages. Quatre notes n'ont aucune
séquence et sont ignorées sans bruit.

Total sur le vrai coffre : **203 amorces lues, 2 écartées et nommées, 4 vides**.

**Le lien retour.** Chaque ligne de la bibliothèque porte « ouvrir la note » et ouvre la
note dans un onglet d'Obsidian — avec le numéro, la boîte, le fournisseur, ce qu'il reste
de volume. C'est ce qu'aucune page web ne peut faire. Il est posé après coup par le plugin
sur les lignes reconnues à leur bouton « Poser » : si le tableau change de forme un jour,
le lien disparaît et rien d'autre ne casse.

**Les réglages** (Réglages → Plasmidian) : les dossiers lus, un par ligne — le plugin
ne regarde rien d'autre du coffre — et les noms exacts des champs, parce que
« Forward sequence » avec sa majuscule et son espace est propre à ce coffre-là. Le panneau
affiche ce que la lecture donne vraiment, et la liste des notes écartées : un réglage qui ne
dit pas ce qu'il produit se règle à l'aveugle.

## Et les amorces conçues redescendent dans le coffre

Dans l'atelier PCR, mode « Concevoir des amorces », le plugin ajoute un bouton à côté de
ceux de l'Atelier : **« Ajouter les deux amorces au coffre »**. Il écrit deux notes dans
le premier dossier réglé, une par oligo, dans la forme que les 209 notes existantes ont
déjà : la séquence dans `Forward sequence` pour le sens +, dans `Reverse sequence` pour le
sens −, un `Number` qui continue la numérotation du coffre (205 au dernier comptage), et
sous le trait ce que l'Atelier sait du couple — longueur, Tm, GC, pince GC, épingle, taille
et position du produit attendu, note du couple sur 100. Ce corps est rédigé en anglais,
comme les notes du catalogue d'enzymes : il est lu par un laboratoire international.

Deux de ces lignes nomment les annotations du plasmide plutôt que des positions, parce que
c'est ce qu'on cherche en relisant la note des mois plus tard :

- **`Sits on`** situe l'oligo lui-même : `TESTCDS (CDS), 26 bp in` s'il tient entièrement
  dans l'élément, en disant à quelle distance de son début il se pose, ou
  `across its edge` s'il le mord. Un ORF n'est nommé que si l'amorce est dedans.
- **`Amplifies`** dit ce que le produit recouvre : `(CDS)` pour un élément qui y tient tout
  entier, `(CDS, partial)` pour un élément seulement mordu — un CDS mordu ne donne pas sa
  protéine. Un ORF n'est nommé que s'il tient en entier, sinon un plasmide en remplirait la
  ligne avec ses six cadres de lecture.

Les deux sont calculées sur les coordonnées de l'amplicon et de chaque oligo, pas sur la
sélection : la note dit la même chose quoi qu'on ait cliqué depuis la conception. Sans
annotation à cet endroit, la ligne le dit.

Comme le dossier `Material/Primers` est celui que filtre `Primers.base`, les deux amorces
apparaissent dans la base sans rien faire de plus.

Ce qui est laissé vide : dilution, boîte, fournisseur, date de réception. Les inventer
serait pire que les laisser à remplir.

Rien n'est écrasé : si le nom de fichier est pris, il est suffixé. Les deux amorces entrent
aussi tout de suite dans la bibliothèque de la vue, avec leur lien vers la note — pas en
poussant dans l'objet du coffre, qui n'est plus regardé après le démarrage (l'Atelier garde
ses listes dans `MEM`), mais dans le tableau que `prLib()` renvoie. La note écrite reste la
source : au prochain démarrage, la lecture du coffre les retrouve là.

Le bouton est posé après coup, repéré au `data-act="pd-add"` de l'Atelier, comme le lien
vers la note : si l'outil change de forme, le bouton disparaît et rien d'autre ne casse.

## Les deux boutons écrivent par le même chemin

Écrire un couple conçu dans l'atelier PCR et écrire les amorces cochées sur le plasmide,
c'était deux fois la même intention. Les deux boutons appellent donc `ecrirePrimers`, qui
juge les doublons, continue la numérotation et rend un bilan de la même forme.

Dans l'onglet **Amorces** du plasmide, la case à cocher de la première colonne existait déjà
pour l'export : elle sert aussi à écrire, sans qu'on en ajoute une seconde à côté. Le bouton
est posé à côté de « Exporter la sélection » et son compte suit les cases.

**Le doublon est jugé sur la séquence**, en majuscules et lettres seulement — la règle
qu'`Import Primers from CSV` applique déjà dans le coffre. Deux outils qui écrivent les mêmes
notes ne peuvent pas avoir deux définitions du doublon. Ni la longueur, ni la Tm, ni le GC
n'entrent dedans : ils se calculent de la séquence.

Une séquence déjà connue ne donne pas de note. Une fenêtre surgissante dit sous quel nom et
quel numéro elle dort déjà, dans la forme de `Primer_import_warning.md` :

```
Déjà dans le coffre, aucune note créée (2)
  pGRAND_F → déjà présente sous pGRAND_F (Number 192, Location : non renseigné)
```

Chaque ligne ouvre la note d'origine. C'est le seul moment où on peut encore ne pas
recommander un oligo qui dort dans un tiroir : une fois la fenêtre fermée, personne ne relit
un avertissement. Quand une séquence a été entrée deux fois dans le coffre, c'est la note au
plus petit `Number` qui est désignée, comme le fait le script d'import.

## Le plasmide devient une note

Réglage **Dossier des plasmides**, `Plasmidian` par défaut, créé s'il n'existe pas. La note
porte ce que la carte montre : longueur, topologie, et le tableau des éléments annotés avec
leur position et leur brin. La séquence n'y est pas — le fichier du coffre la porte déjà, et
la recopier en ferait une seconde source qui dérive.

Écrire des amorces écrit d'abord cette note, pour que chaque amorce ait quelque chose à
lier : son champ `Link` pointe vers le plasmide sur lequel elle a été conçue ou prise. Le
trait tient la même promesse que sur les notes d'enzymes : au-dessus Plasmidian réécrit, en
dessous c'est à vous. Une note inchangée n'est pas réécrite.

## Un dossier de cartes devient une base de plasmides

Commande **Importer les plasmides du dossier**. On dépose ses `.dna`, ses `.gb` ou ses
`.fasta` dans le dossier des plasmides, sous-dossiers compris, et chaque fichier reçoit sa
note à côté de lui, avec sa carte en SVG. Une Base s'écrit au-dessus du dossier, comme pour
les enzymes — une seule fois, ensuite elle est à vous.

Avant d'écrire, un tableau s'ouvre : une ligne par plasmide, une colonne à cocher par
détenteur — `lab`, `Institut`, `Addgene` — et une case texte `Origin` pour dire de qui il vient.
Cocher va plus vite que taper. La ligne du haut coche ou décoche une colonne entière, et
une case qu'on a touchée à la main ne redescend plus.

La liste des détenteurs vient du réglage `lieuxPlasmides`, complétée par tout ce que les
notes du coffre portent déjà dans `Available at`. Le bouton `+` en ajoute un, qui est
retenu dans les réglages — une place saisie une fois ne se retape jamais.

Ces deux champs-là, plus `Location`, appartiennent à l'utilisateur. Le plugin ne les écrit
que s'ils sont vides : un second import ne remplace jamais ce qu'une note porte déjà.

C'est le lecteur de service qui lit : un Atelier monté hors de l'écran, sans onglet, avec
les listes du coffre. Il fallait l'attacher à la page pour que la carte sorte en couleurs :
le dessin relève les couleurs et les tailles calculées sur les éléments, et un hôte détaché
n'en a aucune — le SVG sortait noir, avec des « NaN » partout.

La note suit le modèle du coffre — `Template/Plasmid template.md` : ses champs, dans son
ordre, sous ses noms. Plasmidian n'en remplit que quatre — `Plasmid`, `Code`, `Resistance`,
`Size` — et laisse les autres au laboratoire. Il ajoute ensuite les siens : `Available at`,
`Location`, `Link` et `Primers`. Une note écrite ici et une note saisie à la main se lisent
et se trient donc de la même façon.

Le tableau d'import donne aussi son numéro à chaque plasmide, dans la colonne `Code`. Ce
numéro est celui du catalogue du laboratoire, et il n'est que pour les siens : seule une
ligne cochée `lab` en reçoit un, les autres restent à `—`. On prend la suite de la série
plutôt que de boucher ses trous — un numéro retiré a servi, et le rendre à un autre
plasmide ferait mentir les cahiers. Un plasmide dont le coffre porte déjà le nom n'en
reçoit pas non plus : il en a un quelque part, et deux numéros pour un tube n'aideraient
personne.

La première ligne du tableau, « pour tous », est teintée. Sa case coche ou décoche une
colonne entière, son champ remplit toutes les provenances, et une ligne modifiée à la main
ne redescend plus.

Un même plasmide exporté dans plusieurs formats porte le même nom de fichier. L'import
n'en lit qu'un, le plus riche : le SnapGene d'abord — `.dna`, `.xdna` — qui seul garde la
séquence entière de chaque amorce, sa description et sa Tm ; puis GenBank — `.gb`, `.gbk` —
qui perd les amorces ; puis FASTA, qui ne porte que la séquence. Les autres sont écartés,
et le bilan les nomme.

Le plasmide prend le nom de son fichier : deux fichiers de noms différents font deux notes,
jamais une seule.

La résistance se lit sur la carte, telle que SnapGene nomme ses éléments : `AmpR`, `KanR`,
`NeoR/KanR` en donne deux. Rien n'est inventé quand la carte n'en porte pas, et un champ
déjà rempli à la main n'est jamais remplacé.

Une note qui existe déjà sans porter le trait de Plasmidian vient de l'inventaire : elle a
été saisie à la main, et son numéro, son insert, son vecteur, son texte font autorité au
laboratoire. Plasmidian l'enrichit au lieu de la refaire. Il remplit un champ vide, jamais
un champ rempli ; il ajoute `Link` et `Primers` s'ils manquaient ; et son bloc se pose sous
le texte du laboratoire, remplacé au passage suivant plutôt que doublé. La commande dit
combien de notes elle a enrichies ainsi.

Le second passage ne relit que ce qui a bougé : une note plus jeune que son fichier et
qui porte déjà le bloc dirait mot pour mot ce qu'une relecture dirait. Un plugin de
version neuve refait tout, le bloc d'hier n'étant pas celui d'aujourd'hui.

L'import tient la série : le lecteur de service ne garde qu'un document à la fois. Les
garder tous, comme l'Atelier le fait à l'écran où l'on veut ses onglets, réécrivait la
session sauvegardée à chaque plasmide ajouté — du travail en n², et un plafond vers 843
plasmides, la session étant abandonnée passé 4,2 Mo. Mesuré sur 470 fichiers : 327
secondes, la mémoire plate autour de 115 Mo. Comptez un quart d'heure pour 1500 plasmides.

## Le coffre est au bout d'un fil : règle pour tout ce qui suivra

Le coffre du laboratoire est monté par le réseau. Ouvrir un fichier n'y coûte pas une
lecture de disque mais un aller-retour vers le serveur, et mille fichiers coûtent mille
allers-retours : un quart d'heure là où la mémoire répond en une seconde. Le simple
comptage des fichiers du coffre, lancé en ligne de commande, tient plus de deux minutes.

**Toute version à venir s'y tient : ce qui peut se décider sur ce qu'Obsidian garde en
mémoire ne s'ouvre pas sur le disque.** Obsidian a déjà payé ce prix à son démarrage ; il
tient les propriétés de chaque note à disposition, par `metadataCache.getFileCache`, et la
date de chaque fichier par `stat`. Un parcours qui veut savoir ce qui a changé, qui porte
quelle valeur, ou quelle note vient de quel fichier, trouve tout là, gratuitement.

C'est ce que fait l'import : il dresse la table des notes sur les en-têtes en mémoire,
compare les dates, et n'ouvre que les fichiers de plasmides qu'il doit vraiment lire. Le
banc le mesure — « rien n'est ouvert sur le disque pour le décider ». Une version qui
rajouterait une lecture dans cette boucle ferait tomber la mesure, et c'est voulu.

## Les amorces et les plasmides se nomment l'un l'autre

La note du plasmide porte une propriété `Primers` : les amorces du coffre qui tombent
dessus, en liens. La note de chaque amorce reçoit en retour une propriété `Plasmids`. Le
tableau des amorces de la note gagne une colonne « Au coffre » avec le même lien. Le graphe
et les rétroliens d'Obsidian répondent alors à « quel oligo pour quel plasmide », dans les
deux sens, sans qu'on tienne la liste à la main.

Rien n'est effacé dans la note de l'amorce : un plasmide retiré du coffre y laisse son lien
derrière lui. On préfère un lien mort à un plugin qui élague les notes tout seul.

## La carte dans une note, et au survol d'un lien

Un bloc ` ```plasmide ` suivi du nom d'un fichier dessine sa carte dans n'importe quelle
note, en lecture. Le compte rendu d'une manip montre alors le plasmide dont il parle, et la
carte suit le fichier au lieu d'être une image collée une fois pour toutes. Un bloc
` ```alignement ` dessine de même un alignement (voir plus bas).

Survoler un lien vers un fichier de plasmide fait paraître une vignette de la carte avec
son nom, sa longueur et son nombre d'éléments. Obsidian ne montre rien pour ces
fichiers-là : il ne sait pas les lire.

## Enregistrer : le fichier ET la note

Dans Obsidian, « Enregistrer » ne peut vouloir dire qu'une chose : dans le coffre. Le
bouton de l'Atelier perd donc son menu et écrit directement ; les formats restent le
travail d'« Exporter », qui les propose déjà tous. Hors d'Obsidian, l'Atelier garde son
menu — rien n'est touché chez lui. La commande du même nom fait la même chose. Les deux écritures se font d'un geste, parce qu'aucune ne remplace
l'autre : le fichier porte la séquence, les éléments et les amorces, et c'est lui qu'on
relit à la réouverture ; la note porte ce qu'Obsidian sait lire, lier et chercher, plus les
lignes de cahier écrites sous le trait. Le champ `Link` de la note pointe alors vers le
fichier enregistré.

## Chercher une séquence dans tout le coffre

Le panneau de droite — la loupe du ruban, ou `Chercher une séquence dans les plasmides`
dans la palette de commandes — prend une séquence et dit quels plasmides du coffre la
portent, à quelle position et sur quel brin. Entrée cherche, Maj+Entrée va à la ligne, et
un bouton « Effacer », posé dès l'ouverture et éteint, s'allume une fois la recherche faite. Les deux brins sont cherchés,
et l'origine d'un plasmide circulaire ne coupe pas un site en deux.

Ce que la recherche d'Obsidian ne peut pas faire : un `.dna` de SnapGene est binaire, et un
`.gb` écrit la séquence en blocs de dix bases numérotés en marge, si bien que chercher
`GAATTCGGATCC` dans le coffre ne donne rien. La note du plasmide, elle, ne porte pas la
séquence du tout — quatre mille caractères d'ACGT n'apprennent rien à personne. C'est donc
le lecteur de fichiers de l'Atelier qui lit, et il n'est pas recopié ici : le plugin monte
un Atelier de service, dans un hôte détaché qui ne dessine rien et n'écoute aucun geste,
et ne lui demande que la séquence.

Les séquences lues restent en mémoire avec la date du fichier : la première recherche lit
les fichiers, les suivantes ne relisent que ceux qui ont changé.

Chaque plasmide reçoit un dossier à son nom dans le dossier des plasmides, et sa note, sa
carte et son `.dna` y vivent ensemble : `Plasmidian/pGRAND/pGRAND.md`, `pGRAND.svg`,
`pGRAND.dna`. Un plasmide qu'une version précédente avait écrit à plat y reste — le
déplacer laisserait en l'air les liens que le coffre pointe déjà dessus — et c'est
l'existence d'un seul de ses fichiers qui décide, pas le réglage.

Le fichier d'origine est réécrit sur place quand il peut tout reprendre — `.gb`, `.gbk`,
`.dna` — et quand c'est bien lui que la vue affiche. Sinon, un **`.dna`** est posé dans le
dossier des plasmides plutôt que d'écraser quoi que ce soit : un FASTA perdrait les
annotations, une séquence collée n'a pas de fichier, et un autre document devenu actif dans
l'Atelier n'est pas celui que la vue a ouvert. SnapGene est aussi le premier choix du menu
Enregistrer, GenBank en dessous : c'est le format qui ne perd rien.

GenBank n'a pas de champ « amorce » : Plasmidian les y écrit en `primer_bind` et les remet
dans l'onglet Amorces à la relecture, donc enregistrer puis réouvrir rend le plasmide où on
l'avait laissé. Une seule chose ne revient pas d'un `.gb`, faute de place dans le format :
la queue 5′ d'une amorce, celle qu'un clonage ajoute devant la partie qui s'hybride.

Le `.dna` de SnapGene, lui, ne perd rien : il porte la séquence entière de chaque amorce,
sa description, sa Tm et son brin dans son bloc `Primers`, et le lecteur de l'Atelier les
relit tels quels. Un plasmide qu'on travaille au long cours gagne donc à être gardé en
`.dna` plutôt qu'en `.gb`.

## La grille d'alignement

L'outil Alignement montrait une séquence à la fois face à la référence. Il les montre
maintenant toutes ensemble, dans une seule grille dont la disposition reprend celle du
plugin MolBio, d'après sa capture d'écran et son guide ; le code est d'ici, les couleurs
aussi.

- En haut, la barre d'outils : différence précédente ou suivante, Chercher, Aller à,
  Affichage, Traduction, Exporter (FASTA, CLUSTAL ou Stockholm, à copier ou à enregistrer),
  et « Copier pour une note ».
- La référence d'abord, puis le consensus, puis une ligne par séquence avec sa longueur, son
  identité et son brin. La flèche devant un nom ouvre ou replie ses cadres de lecture.
- La règle numérote les bases de la référence ; « Affichage » la fait compter les colonnes,
  brèches comprises.
- Dessous, la vue d'ensemble : les éléments de la référence, une barre par séquence, un trait
  rouge par différence, et le cadre de la zone affichée, qu'on déplace en cliquant ou en
  glissant.
- La matrice d'identité par paires se déplie en dessous. « n. r. » veut dire que deux
  lectures ne se recouvrent pas : il n'y a alors rien à comparer.
- Le nom d'une séquence ouvre son détail : effet sur les protéines, tableau des différences,
  chromatogramme. Le bouton des différences y mène aussi.

Chaque séquence est alignée sur la référence, pas sur les autres. C'est ce qu'il faut pour
vérifier des clones ; pour une famille de gènes ou de protéines, voir la section suivante.
Le consensus prend la base majoritaire, référence
comprise, et un code IUPAC quand deux bases sont à égalité.

La grille ne dessine que ce qui se voit et une largeur de chaque côté. Mesuré sur 20
lectures et un plasmide de 12 kb : 26 ms pour préparer la grille, 44 ms pour l'afficher,
6 ms au plus par déplacement.

Trois défauts anciens ont été corrigés au passage. Une lecture bruitée pouvait être refusée
(« aucune similarité ») alors qu'elle s'alignait : 61 refus sur 400 lectures simulées, aucun
maintenant. Les premières bases d'une lecture disparaissaient quand une délétion les suivait
de près sur un plasmide circulaire. Et pour une lecture du brin −, la qualité affichée était
celle du pic symétrique, pas celle de la différence.

## Aligner plusieurs séquences entre elles

Le mode « Aligner plusieurs séquences entre elles » prend des séquences ouvertes, un texte
collé ou un fichier (FASTA, CLUSTAL, Stockholm), en ADN ou en protéines. La première séquence
sert seulement de repère pour marquer les différences.

La méthode est l'alignement progressif : toutes les paires, un arbre guide (UPGMA), puis la
fusion des groupes du plus proche au plus éloigné. En ADN, le brin de chaque séquence est
choisi d'après les mots de 8 bases qu'elle partage avec les précédentes. Le calcul se fait
dans un Web Worker, avec un bouton pour l'arrêter. Un texte déjà aligné s'affiche tel quel.

- Protéines : BLOSUM62, la table du NCBI, et les coûts de brèche par défaut de blastp
  (11 pour ouvrir, 1 par résidu ; `blast_options.h` du NCBI). ADN : +2 et −3, comme sur une
  référence.
- Le logo de séquence suit Schneider et Stephens (1990, doi:10.1093/nar/18.20.6097), avec leur
  correction pour les petits nombres. Avec trois séquences il est donc presque vide, et c'est
  normal.
- L'arbre des ressemblances vient de la matrice d'identité. Il se copie en Newick. Ce n'est
  pas une phylogénie.

Contrôles faits une fois à la main : la table est identique à celle du NCBI sur ses 400
valeurs, et 400 paires de protéines tirées au sort ont toutes le meilleur score possible,
comparé à un second calcul écrit à part. Temps mesurés : 1,4 s pour 10 séquences de 1 kb, 3 s
pour 6 de 5 kb. Au-delà de 300 millions de cases, les distances viennent des mots communs, ce
qui va plus vite.

Ce qui manque par rapport à MUSCLE ou Clustal Omega : pas de raffinement itératif, pas de
poids par séquence. Pour des dizaines de séquences éloignées, mieux vaut les aligner là-bas et
relire le fichier ici.

### Le bloc d'une note

« Copier pour une note » met dans le presse-papiers un bloc à coller où l'on veut :

    ```alignement
    titre: Mon alignement
    position: 3350
    >reference
    ACGTACGTACGTACGTACGT
    >clone_3
    ACGTACGTAC-TACGTACGT
    ```

`titre`, `type` (`ADN` ou `protéine`), `position` et `fichier` sont facultatifs. `position` est
le numéro de la première base de la première séquence. `fichier: familles.aln` lit un fichier
du coffre, retrouvé comme un lien de note, au lieu du texte. Les séquences doivent être déjà
alignées. Sans le plugin, la note garde un FASTA lisible.

Venu d'un alignement sur référence, le bloc ne garde que les colonnes lues, avec leur
numérotation d'origine. Si une lecture traverse l'origine du plasmide, tout le plasmide part
dans la note : déplacer l'origine avant. Au-delà de 300 000 lettres, la note n'affiche que le
résumé et le bouton « Ouvrir dans Plasmidian ».

## Le journal de travail dans la note

Le fichier garde l'état du plasmide ; il ne garde pas ce qu'on lui a **fait**. L'Atelier le
sait — annuler, rétablir, l'onglet Historique — mais il l'oublie en cinquante pas et à la
fermeture de la vue. « Enregistrer dans le coffre » le verse dans la note, sous
`## Journal de travail`, une ligne datée à la minute par modification, dans l'ordre. Ce qui
y est déjà n'est pas doublé : l'heure et l'intitulé font la clé. Et la carte est écrite en
SVG à côté de la note, embarquée dedans, réécrite à chaque enregistrement — un seul fichier
par plasmide, pas une image par passage.

Le journal grandit sans limite, et c'est voulu : un cahier de manip ne perd pas ses pages.

## La note se lit sans l'application

Une note qui dit « 4 amorces » n'apprend rien à qui n'a pas Plasmidian. Elle porte donc les
listes en clair, telles qu'elles sont dans le document, cochées ou non : le tableau des
éléments annotés, le tableau des **amorces** avec leur séquence, leur brin, leur position,
leur longueur et leur Tm, et le tableau des **enzymes posées sur la carte** avec leur site
et leurs positions de coupure sur ce plasmide, le nom du jeu au-dessus. Quelqu'un qui reçoit
la note peut refaire la manip sans ouvrir le fichier.

## Les réglages sont ceux d'Obsidian

L'engrenage de l'Atelier ouvrait un panneau coulissant à droite. Dans un coffre, les
réglages d'un plugin ont une fenêtre, et c'est là qu'on va les chercher : l'engrenage ouvre
donc les réglages de Plasmidian, et **tout y est**, comme pour n'importe quel plugin —
langue, conditions de calcul des Tm avec leurs trois jeux usuels, table de codons par
défaut, couleur d'accent, détection des éléments à l'ouverture, et un bouton qui remet les
réglages d'affichage d'aplomb. Un changement agit sur les vues ouvertes tout de suite, sans
rouvrir quoi que ce soit.

Ces réglages-là vivent dans le navigateur, pas dans le coffre : un réglage d'affichage n'a
rien à faire dans un dossier synchronisé.

Ce qui n'a pas été recopié, parce que ça n'a plus lieu d'être : le thème, qui suit Obsidian ;
la session à rouvrir, qui est celle du coffre ; les « packs » de données à s'envoyer entre
collaborateurs et la bibliothèque d'éléments en ligne, puisque le coffre est déjà le partage.
Si l'API de réglages d'Obsidian change de forme, l'engrenage n'est plus intercepté et le
panneau d'origine reprend la main.

## La section Enzymes, relue pour Obsidian

Trois choses n'avaient plus de sens une fois le catalogue dans le coffre.

L'Atelier ouvre chaque document sur ses 128 enzymes fournies ; aucun laboratoire ne les a
toutes. Un document s'ouvre maintenant sur **les enzymes du coffre** — celles dont une note
dit qu'elles sont au laboratoire — et le choix s'appelle ainsi, plutôt que « mes enzymes
importées » : elles ne sont pas de passage.

Les 128 fournies ne disparaissent pas pour autant : elles sont **dans la base**, comme les
autres, mesuré note par note. Toutes les 128 sont dans REBASE 612 et toujours en vente, donc
la commande du catalogue les écrit ; celles qu'aucun inventaire ne porte sortent avec
`In_lab: []`. C'est la propriété de lieu qui dit si on a l'enzyme, pas le fait qu'elle soit
fournie avec le logiciel.

Chaque enzyme de la liste mène à **sa fiche du coffre**, d'un clic. C'est ce que l'Atelier
seul ne pouvait pas faire, et la raison d'avoir mis le catalogue dans des notes.

La phrase qui renvoyait vers l'outil « Importer » de l'Atelier est remplacée par celle qui
dit où les enzymes se règlent vraiment : les réglages du plugin, « Dossier du catalogue
d'enzymes » et « Inventaires ».

Ce qui reste à faire de cette section : les **jeux d'enzymes** s'enregistrent encore dans le
navigateur, pas dans le coffre, et rien ne permet encore de dire « on a reçu cette enzyme »
depuis la carte.

## L'anglais par défaut, le français au choix

Un coffre se partage, et le collègue qui l'ouvre ne lit pas forcément le français. Le
plugin démarre donc en anglais. L'Atelier, lui, démarre en français et son code ne nous
appartient pas : le plugin écrit sa préférence de langue avant qu'il la lise, une seule
fois. Qui a déjà choisi sa langue dans les réglages de l'Atelier garde la sienne.

Le passage en français se fait là où il s'est toujours fait, dans les réglages de
l'Atelier, et tout suit — la vue, les notices, les noms des notes. Les noms de la palette
de commandes aussi : Obsidian garde le nom donné à l'inscription, donc le plugin les relit
quand la disposition change, c'est-à-dire en sortant des réglages. Pas besoin de relancer
Obsidian.

## Une seule langue, partout, et c'est mesuré

Le banc rejoue tout le plugin en anglais — la fenêtre de réglages, la vue et ses onglets,
les boutons, les trois fenêtres modales, la note du plasmide, les 1588 notes du catalogue —
et échoue si une seule phrase traverse `t()` sans traduction, ou s'il reste un mot français
dans ce que la vue affiche. C'est la fonction `t()` elle-même qui note les manques, donc la
mesure porte sur ce que le logiciel dit, pas sur ce que le code a l'air de dire.

La vue est passée au peigne fin, et le peigne a été refait : le parcours ouvre maintenant
chaque onglet et chaque outil, remplit leurs champs, coche leurs cases, déroule leurs
listes, ouvre le menu du clic droit, les fiches d'élément et d'amorce et la fenêtre des
éléments reconnus — des panneaux qui n'existent pas tant qu'on ne leur donne rien. Il juge
le texte affiché, mais aussi ce qui s'affiche au survol et ce qu'un lecteur d'écran lit :
`title`, `aria-label`, `placeholder` et `data-tip` restaient en français parce que personne
ne les regardait. Un plasmide circulaire de 4 000 pb avec un CDS est ouvert pour cela, sans
quoi la mutagenèse dirigée et la table de codons n'affichent rien. Chaque nœud est jugé par
le dictionnaire de l'Atelier, par les accents, et par une liste de mots français sans
accent. Les valeurs venues des notes du coffre sont retirées du jugement : « Séquençage »
est une donnée, pas de l'interface.

Le plugin traduit désormais lui-même ce que l'Atelier laisse passer : il applique le
dictionnaire au lieu de s'en remettre à lui (le menu du clic droit, que l'Atelier ne
redessine pas, restait entièrement français), il déduit une bulle d'aide de l'autre quand
une seule des deux formes est traduite, et il traite les lignes assemblées avec « · » bout
par bout.

Ce que cela a trouvé : environ cent cinquante phrases et étiquettes sans anglais, dans la
mutagenèse dirigée, le menu du clic droit, les fiches d'élément et d'amorce, la table de
codons, CRISPR, le gel, le clonage, l'alignement et le mélange réactionnel. Les fixes
sont ajoutées au dictionnaire du plugin, qui est versé dans celui de l'Atelier au démarrage.
Celles qui portent un nom ou un nombre — « Vider la bibliothèque (5) », « Retirer EcoRI »,
« Document, piste 2 » — ne peuvent pas être des entrées de dictionnaire : le plugin les
réécrit dans la vue, sur les nœuds de texte et les attributs.

Les infobulles, elles, ne sont fabriquées qu'au survol : la fiche d'une enzyme, d'une
amorce ou d'un repliement n'existe nulle part avant qu'on pointe dessus, et elle échappait
donc à tout le monde — au dictionnaire de l'Atelier comme au balayage de la vue. Elles sont
maintenant ouvertes une à une et jugées comme le reste.

Et elles se placent au curseur. L'Atelier les posait au coin de la boîte de l'élément
survolé ; sur la carte, un élément qui court sur un quart du plasmide a une boîte énorme,
et la bulle partait loin de ce qu'on regarde. Le plugin la ramène sous le curseur, vérifie
où elle a réellement atterri et rattrape l'écart — dans un panneau d'Obsidian, « position :
fixed » ne se règle pas forcément sur la fenêtre. Au clavier, faute de curseur, la boîte de
l'élément reste le repère.

`node tests/sonde-langue.mjs` fait le même parcours que le banc et dit où chaque reste a été
vu ; `node tests/sonde-bulles.mjs` fait la même chose pour les fiches de survol. Ce sont les
outils de recherche, le banc est la mesure.

Les commandes de la palette sont réenregistrées quand la langue change, le bouton du ruban
avec : plus besoin de redémarrer Obsidian.

La langue s'arrête là. Les notes du coffre sont les données, pas l'affichage : changer de
langue n'en réécrit aucune, et ne propose pas de le faire. Le corps d'une note d'enzyme
suit la langue du jour où la commande du catalogue l'écrit, et seulement ce jour-là.

## Une seule langue, partout

Réglages de Plasmidian → Langue, ou Réglages → Langue dans l'Atelier : c'est le même
réglage. Les boutons, les avis, les réglages, la fenêtre de bilan **et le corps des notes
écrites dans le coffre** suivent. La langue est relue à chaque affichage, donc un bouton
déjà à l'écran change d'étiquette sans qu'on rouvre la vue.

Trois choses ne suivent pas, et ce sont des choix, pas des oublis.

Les **noms de propriétés** (`Number`, `Location`, `Forward sequence`, `Ends`, `In_lab`) et
les **titres de sections** (`# Primer description`, `# Tracking`) : ce sont les colonnes de
la base du coffre. Les 209 notes d'amorces déjà écrites, le modèle « Primer template », les
Bases et les scripts Templater du laboratoire les partagent. Les traduire, ce n'est pas
traduire la base, c'est la casser.

Les **valeurs** du frontmatter, pour la même raison : `Ends: 5′ AATT overhang (4 nt)` est
une donnée qu'une Base trie et filtre, pas une phrase.

Les **noms des commandes d'Obsidian** : Obsidian les lit une fois au chargement, elles
changent au prochain redémarrage.

Une conséquence à connaître : changer de langue puis relancer la commande du catalogue
réécrit le corps des 1588 notes d'enzymes dans la nouvelle langue. Le frontmatter, lui, ne
bouge pas.

# Le catalogue d'enzymes de restriction

**590 enzymes de restriction en vente**, tirées de REBASE 612 (30 novembre 2026), une par
note dans un dossier à vous. La commande **« Écrire le catalogue d'enzymes dans le coffre »**
les écrit, et peut être relancée : elle ne crée que ce qui manque et remet d'aplomb le reste.

Ce que dit chaque note : le site en clair (`Site: G^AATTC`), les deux points de coupure
(`Cut top`, `Cut bottom`), les extrémités calculées (`Ends: 5′ AATT overhang (4 nt)`),
la famille, l'organisme d'origine, le prototype, les isoschizomères **en vente**, les
fournisseurs nommés, l'accession REBASE, `Sold` — vrai si REBASE lui connaît encore un
fournisseur — et `Mappable` — vrai si l'enzyme peut être posée sur une carte.

## Où est l'enzyme : les inventaires

Un laboratoire a déjà ses fiches de stock, et elles ne parlent pas de biochimie : elles
disent la boîte, la position, la marque, le code prix, qui contacter. On ne les touche pas.
Le réglage **Inventaire des enzymes** les désigne, un par ligne, `source > lieu` :

```
Material/Enzymes/Enzymothèque-Institut > Institut
Material/Enzymes/Lab > lab
```

## La Base est la question, les notes ne sont que le stockage

Les réglages du coffre tiennent en trois sections, **Les amorces**, **Les enzymes** et
**Les plasmides**, et chacune pose sa question : quelle Base pour les amorces, quelle Base
pour les enzymes, quel dossier pour les plasmides. Sous chaque Base, le résultat de la
lecture est affiché aussitôt (« Amorces lues : 10 », « Posées sur les cartes : 3 »), avec
quelques exemples.

Ce que la vue choisie de la Base retient, le plugin le lit, sans filtre de plus. Jusqu'ici,
une enzyme devait en outre porter un lieu dans `In_lab` : la vue « All enzymes » ne servait
donc qu'une poignée d'enzymes au lieu des 580 cartographiables. Le banc le mesure désormais
(« All enzymes » 580, « At lab » 3). Sans Base, le plugin garde l'ancien comportement : les
enzymes du dossier du catalogue qu'un lieu ou un jeu déclare au laboratoire.

Le **jeu posé sur les cartes** reste, en facultatif : il affine ce que la Base retient,
choisi parmi les valeurs que les notes portent déjà (`Institut`, `lab`, ou un jeu qu'on s'est
composé). Les noms des deux propriétés de séquence des amorces et les inventaires d'enzymes
se règlent aussi, parce qu'ils changent d'un laboratoire à l'autre. La propriété des jeux
(`In_lab`) et le dossier du catalogue REBASE gardent leur valeur dans `data.json`. Où écrire se lit aussi dans la
Base : une amorce neuve va dans le dossier du filtre `file.inFolder(...)` de la Base des
amorces, et le catalogue d'enzymes dans celui de la Base des enzymes (sans Base, dans le
dossier de `data.json`). Le banc vérifie que la section
du coffre tient en ces six lignes.

Le bouton **Nommer ce jeu**, dans la section Enzymes, fait l'inverse : il prend les enzymes
posées sur la carte, demande un nom, et écrit ce nom dans la propriété des jeux sur leurs
notes. « Set 1 » devient aussitôt une valeur de `In_lab` comme les autres, donc un choix
dans les réglages. Le jeu vit dans le coffre, pas dans le navigateur : il se sauvegarde et
se partage avec le reste.

Pour le défaire, choisissez-le dans **Jeu posé sur les cartes** et cliquez **Retirer ce
jeu** : la fenêtre dit combien de notes le portent, puis la valeur quitte leur propriété.
Les notes et les enzymes restent — un jeu n'est pas une enzyme. Retirer un lieu (`Institut`,
`lab`) marche pareil, mais la commande du catalogue le réécrira au prochain passage,
puisque c'est l'inventaire qui le dit.

## Une Base peut tenir lieu d'inventaire

Un chemin de dossier dit « ces notes-là ». Il ne sait pas dire « celles-là, et seulement si
le tube n'est pas vide ». Une Base le dit, et c'est la façon d'Obsidian de décrire un
ensemble de notes : la source d'un inventaire peut donc être une Base du coffre, avec ou
sans le nom d'une vue — `Material/Enzymes/Institut.base#At Institut > Institut`. L'**Inventaire des
amorces** marche pareil : `Primers.base`, ou `Primers.base#Actives`.

On ne tape plus ces chemins : chaque inventaire est une liste de sources, une ligne par
source avec son lieu et un bouton pour l'enlever, et la Base se choisit dans un menu qui
donne toutes les Bases du coffre — une entrée par vue quand la Base en a plusieurs, parce
que deux vues ne disent pas la même chose. Un dossier reste tapable à côté, pour qui n'a
pas encore de Base.

Les filtres sont lus tels quels, et seulement dans les formes simples : `file.inFolder(…)`,
`file.ext`, `file.name`, `Propriété == valeur`, `Propriété != valeur`,
`Propriété.contains(…)`, une propriété seule pour « renseignée », et les groupes `and`,
`or`, `not`. Un filtre d'une autre forme n'est **pas** deviné : l'inventaire est écarté et
le filtre est nommé à la fin de la commande. Poser sur une carte des enzymes qu'on n'a pas
serait pire que de n'en poser aucune.

Une Base dit quoi lire, pas où écrire. Une amorce neuve va dans le premier dossier réglé,
ou, s'il n'y a qu'une Base, dans le dossier que son propre `file.inFolder(…)` désigne.
Mesuré sur le coffre d'essai : `Primers.base` donne les mêmes 205 amorces que le dossier,
et l'écriture retombe sur `Material/Primers`.

Le réglage livré avec le plugin ne contient que la ligne générique
`Material/Enzymes/Lab > lab` : le nom du dossier de stock d'un laboratoire n'a rien à faire
dans le code. Écrivez les vôtres. Un dossier réglé qui n'existe pas dans le coffre est
signalé à la fin de la commande, plutôt que de rendre zéro enzyme en silence ; un dossier
qui existe et n'a encore aucune fiche ne dit rien, c'est un tiroir à inventorier.

Les lieux n'inventent pas de colonnes. Une note du catalogue porte une seule propriété
pour ça, la même dans tous les coffres : **`In_lab`**, la liste des laboratoires qui
détiennent l'enzyme. Le nom `Location` n'est pas pris, parce qu'il veut déjà dire autre
chose dans un coffre de laboratoire : l'endroit où se trouve un tube.

```yaml
In_lab:
  - "Institut"
```

C'est ce qui rend les notes transposables : « Institut » est une valeur, pas un nom de champ, et
une note écrite dans un laboratoire se lit telle quelle dans un autre, qui y ajoutera son
propre lieu sans rien renommer. Une Base filtre avec `In_lab.contains("Institut")` — le nom
tient en un mot pour qu'un filtre puisse l'écrire tel quel.

À côté, **`Location`** est à vous : où l'enzyme se trouve vraiment, dans vos mots —
« congélateur 2, tiroir du haut », un numéro de boîte, ce que vous voulez. La commande
l'écrit vide la première fois et n'y touche plus jamais ensuite, comme ce qui est sous le
trait. C'est la seule propriété générée dont le contenu ne vient pas de REBASE.

Le détail du stock, lui, n'est pas une propriété : il est dans le texte de la note, avec le
lien vers la fiche.

```markdown
+ Institut: [[Material/Enzymes/Enzymothèque-Institut/AatII]] — Box A · Position 1 · Price_code E · ...
```

Les fiches de stock restent où elles sont dans leur format maison et ne sont jamais
modifiées, déplacées ni supprimées : elles demeurent la source de ce qui est dans quel
tiroir, et le catalogue y renvoie.

### Entrer une enzyme qui arrive au laboratoire

Vous créez une fiche de stock dans le dossier d'inventaire, et rien d'autre : au passage
suivant de la commande, la note du catalogue se met toute seule à jour. `modeles/Restriction
Enzyme template.md` donne le squelette, à adapter à vos propres champs — le plugin recopie
ce que la fiche dit, quels que soient les noms que vous lui donnez.

Un seul champ compte vraiment : **`Name`**, qui doit porter le nom REBASE de l'enzyme. Un
nom commercial suivi de l'isoschizomère entre parenthèses passe aussi, `Bme1580I (BseSI)`
par exemple, le plugin ne garde que ce qui précède la parenthèse. Une fiche dont le nom ne
correspond à aucune enzyme connue est signalée comme orpheline dans les réglages plutôt
qu'ignorée en silence.

Une enzyme que REBASE ne connaît pas du tout n'aura pas de note de catalogue : il n'y a
rien à générer. Sa fiche de stock reste utile, mais l'Atelier ne la posera pas sur une
carte.

Quand une fiche existe, c'est elle qui tranche : le lieu est remis dans `Locations` à chaque
passage, parce qu'un lieu retiré à côté d'une fiche qui dit le contraire est un piège. Pour
un lieu sans fiche — un tiroir qu'on n'a pas encore inventorié — la ligne est à vous :
ajoutez le lieu à la main dans `In_lab`, il survit aux passages suivants.

C'est là tout l'intérêt d'avoir mis le catalogue dans le coffre : **l'Atelier ne reçoit que
les enzymes présentes à au moins un lieu**. La carte montre ce qu'on peut aller chercher,
pas les 590 enzymes en vente dans le monde. Ses 128 enzymes d'origine restent là et gagnent
sur un nom identique.

Les noms de stock sont raccrochés à ceux de REBASE en retirant ce qui est entre
parenthèses : l'enzymothèque écrit `AccI (XmiI)`, du nom Fermentas suivi de
l'isoschizomère. Mesuré sur les 176 fiches réelles de l'institut : **176 raccrochées, 0 perdue**.
Une fiche qu'on n'arrive pas à raccrocher n'est pas avalée en silence — elle est nommée dans
le compte-rendu et dans le panneau de réglages. Et un inventaire réglé qui ne désigne aucune
note est signalé lui aussi : c'est presque toujours un chemin mal écrit, pas un tiroir vide.

Un piège rencontré pour de vrai sur ce dossier-là. macOS écrit `Enzymothèque` avec un `e`
suivi d'un accent séparé — Unicode décomposé — alors qu'une chaîne tapée dans un réglage est
composée. Les deux s'affichent exactement pareil et ne sont pas égales : le dossier ne
correspondait à rien, et le compte-rendu disait « 0 enzyme reconnue » sans autre
explication. Obsidian compose ses chemins, donc ça ne se voyait pas dans Obsidian ; les deux
côtés sont composés quand même, parce qu'une correspondance vide en silence est le pire des
échecs.

Et quatre de ces 176 enzymes ne sont plus en vente (Bme1580I, PspFI, SanDI, Tsp509I). Sans
rattrapage, quatre enzymes qu'on a dans le congélateur n'auraient pas de site. Le catalogue
embarque donc un second rang, **998 enzymes hors commerce dont REBASE connaît le point de
coupure** : elles ne sont pas écrites dans le coffre, sauf celles qu'un inventaire possède.

Une Base est écrite à côté du dossier, avec une vue par lieu et une vue « Tout le
catalogue ». Elle n'est écrite **qu'une fois** : après, elle est à vous, la commande n'y
touche plus.

## Les champs générés sont protégés

Le contenu des notes est en anglais, parce qu'un coffre de laboratoire se lit à plusieurs
et pas toujours en français : titres de section, valeurs calculées, vues de la Base. Les
notes écrites avant ce changement portent `# Notes du laboratoire` au lieu de `# Lab
notes` ; les deux titres sont reconnus, donc ce que vous aviez écrit dessous ne bouge pas.

Dans la note, tout ce qui est au-dessus de `# Lab notes` vient de REBASE et est
**réécrit à chaque passage** de la commande. Corriger un site ou un point de coupure à la
main ne survit donc pas, et la commande dit combien de notes elle a remises d'aplomb. C'est
voulu : un site faux dans une note donnerait une carte fausse sans que rien ne le signale.

Ce qui est à vous et n'est jamais touché : tout ce qui est sous le trait — numéro de boîte,
date de réception, tampon, ce qu'on veut — et la présence à un lieu dont aucune fiche de
stock ne parle.

Mesuré au banc, sur un faux coffre calqué sur l'enzymothèque réelle : 592 notes écrites
(590 en vente plus deux rattrapées dans l'inventaire), deuxième passage 592 inchangées et 0
réécriture ; un `Site: GAA^TTC` écrit à la main revient à `G^AATTC`, pendant que
un `lab` ajouté à la main dans `In_lab` et « Boîte 4, tiroir du bas » restent en place,
et qu'un `Institut` retiré à la main sur une enzyme que la fiche de stock dit présente revient.
Une mesure refuse en plus qu'un lieu redevienne un nom de colonne.

## D'où viennent les chiffres

Un seul fichier source : `bairoch`, le format MacVector / Vector NTI / PC-Gene de REBASE,
17 554 enregistrements. Une seule source veut dire une seule convention de coordonnées,
donc rien à réconcilier. Les méthylases sont écartées : elles ne coupent pas. On garde
590 enzymes avec un fournisseur — c'est la définition du catalogue commercial, celle que
suit SnapGene — et 998 sans fournisseur mais avec un point de coupure déterminé, le rang de
réserve dont se servent les inventaires.

La convention de coupure a été vérifiée, pas supposée. Le champ `RS` de REBASE donne la
coupure du brin du haut en bases depuis le début du site, et pour un site asymétrique une
seconde entrée donne celle du brin du bas en négatif depuis la fin — c'est exactement ce que
l'Atelier appelle `c` et `c2`. Comparé au format EMBOSS sur les 749 enzymes présentes dans
les deux : **654 coordonnées identiques**, et les 95 écarts tombent tous dans deux familles
connues — la coupure pile au bord 5′ (`^GATC` : REBASE dit 0, EMBOSS dit −1, et c'est REBASE
qui suit la convention de l'Atelier) et les 12 enzymes qui coupent des deux côtés de leur
site, qu'on exclut des cartes parce que le modèle de l'Atelier n'a qu'un couple `c`/`c2`.
Vérifié à la main sur EcoRI `G^AATTC`, BamHI `G^GATCC`, SmaI `CCC^GGG`, NotI `GC^GGCCGC`,
BsaI `GGTCTC(1/5)`, BbsI `GAAGAC(2/6)`, SapI `GCTCTTC(1/4)`, MboI `^GATC`, I-SceI.

Le catalogue est figé à la construction, dans `src/enzymes-rebase.json` (300 ko), par
`node scripts/rebase.mjs --telecharger`. **Le plugin ne va jamais sur le réseau** : mettre à
jour le catalogue, c'est relancer ce script et reconstruire. Le fichier brut de REBASE n'est
pas dans le dépôt — c'est le leur, et il fait 4,7 Mo.

> Roberts R.J., Vincze T., Posfai J., Macelis D. REBASE — a database for DNA restriction and
> modification: enzymes, genes and genomes. *Nucleic Acids Res.* 51: D629-D630 (2023).
> <http://rebase.neb.com>

# Ce qui ne marche pas, ou pas encore

- **Lecture seule.** `onLoadFile` lit le fichier du coffre, rien n'est réécrit. `Enregistrer`
  et `Exporter` passent encore par le téléchargement du navigateur, pas par le coffre.
  `vault.modifyBinary` est le prochain pas, et c'est là que se pose la vraie question :
  faut-il écraser un `.dna` propriétaire avec ce que l'Atelier réexporte ?
- **Le réglage de thème de l'Atelier est inerte.** `applyAppearance()` pose bien `data-theme`
  sur l'hôte, mais le `MutationObserver` le réaligne sur Obsidian au prochain changement de
  thème. C'est le bon comportement par défaut ; c'est quand même une bascule qui ne fait
  rien dans les réglages.
- **Les polices distantes sont perdues.** `coque.html` charge Archivo et IBM Plex Mono chez
  `fonts.googleapis.com`. Le lien est retiré à la construction — Obsidian n'ira pas le
  chercher, et ce serait une requête sortante pour un plugin local. L'Atelier prend
  `--font-interface` et `--font-monospace` d'Obsidian à la place. La carte mesure ses
  étiquettes dans la police réelle (`textW` lit `getComputedStyle(document.body).fontFamily`,
  qui pointe sur le `div` enveloppe), donc la mise en page suit — mais elle n'est **pas**
  identique à celle de `index.html`, et le test de recouvrement des étiquettes du dépôt
  voisin (`tests/carte.mjs`) ne couvre pas cette police-là.
- **Les amorces de la bibliothèque sont en lecture seule.** Modifier ou retirer une amorce
  depuis l'Atelier échoue, et il le dit : la note est la source. Seule l'écriture d'un
  couple neuf depuis l'atelier PCR passe (voir plus haut), et elle crée des notes, elle n'en
  modifie aucune.
- **La note écrite ne part pas de `Primer template.md`.** Elle en reprend les champs, mais
  elle les écrit elle-même. Si vous changez le gabarit, le plugin ne suit pas.
- **Les marqueurs, éléments, jeux d'enzymes et tables de codons** sont encore dans le
  navigateur. Le pont est posé : il suffit d'ajouter leur clé à `listesDuCoffre()`. Les
  enzymes, elles, viennent du coffre (voir plus haut).
- **Les notes d'enzymes sont en lecture seule depuis l'Atelier.** Cocher la présence se fait
  dans la note ou dans la Base, pas dans l'application. Un bouton « j'ai cette enzyme »
  depuis la carte serait le pas suivant.
- **Les anciennes fiches de stock restent en double.** Le catalogue y renvoie, il ne les
  remplace pas, et la commande n'en supprime aucune. C'est volontaire : ce sont vos données,
  pas les miennes. Si un jour le catalogue vous suffit, le ménage se fera à la main.
- **Les 12 enzymes qui coupent des deux côtés** (BcgI, AlfI, BaeI…) ont leur note mais ne
  sont pas posées sur les cartes : le modèle d'enzyme de l'Atelier n'a qu'un couple de
  points de coupure. C'est une limite de l'Atelier, pas du catalogue.
- **Les raccourcis d'Obsidian gagnent toujours.** On a empêché l'Atelier de voler ceux
  d'Obsidian ; l'inverse n'est pas vrai. Si Ctrl+1 est assigné dans Obsidian, il part dans
  Obsidian même avec le focus dans la vue. `app.keymap.pushScope()` est la réponse, à faire
  après les décisions d'interface.
- **`window.open` pour les recherches de banques** (NCBI, Addgene) n'a pas été essayé dans
  Electron. Il est possible qu'Obsidian l'ignore ; `window.open` devra peut-être devenir
  `window.require('electron').shell.openExternal`.
- **`position: fixed`** — 8 règles, pour les bulles, les menus contextuels et le tiroir
  d'outils. Elles se placent par rapport à la fenêtre, pas par rapport au panneau. Dans un
  panneau latéral étroit, une bulle peut donc déborder sur l'éditeur. Les positions sont
  calculées à partir de `innerWidth`/`innerHeight`, qui sont ceux de la fenêtre entière.
- **Pas de `styles.css` pour l'intérieur.** `styles.css` du plugin ne sert qu'à donner une
  hauteur à la vue : tout le reste est dans le shadow root, donc un thème Obsidian ou un
  extrait CSS de l'utilisateur ne peut pas retoucher l'Atelier. C'est voulu ici, ce ne le
  sera peut-être pas toujours.
- **Non vérifié dans le vrai Obsidian au moment d'écrire.** Le banc tourne dans Chromium
  avec un faux module `obsidian`. L'API utilisée a été relue dans `obsidian.asar`
  (`FileView`, `allowNoFile`, `onLoadFile`, `registerExtensions`, l'icône `dna`), et
  `registerExtensions` est appelé **extension par extension** parce que la version d'Obsidian
  installée lève dès qu'une seule est déjà prise — et lève avant d'en enregistrer aucune.
  Appelé en bloc, un conflit avec un autre plugin du coffre ferait échouer tout le `onload`.
- **Quatre extensions seulement** : `.gb`, `.gbk`, `.fasta`, `.dna`. En ajouter est une
  ligne dans `src/plugin.js`, mais chaque extension prise ici est prise à tout le coffre :
  `.fa`, `.seq` et `.txt` sont trop ambigus pour qu'on se les approprie sans le demander.

# Ce qui n'est pas décidé

La barre d'onglets de documents de l'Atelier contre les onglets d'Obsidian ; les actions
fichier remontées ou non dans l'en-tête de vue ; une vue par document ou une vue pour tout.
Ces questions viennent après : la maquette ne sert qu'à savoir que le socle tient.

# Comment c'est construit

`scripts/construire.mjs` lit `../atelier/src/` et produit `dist/` :

- `coque.html` est découpée — l'unique bloc `<style>` du corps part dans le shadow root,
  le `<title>` et le `<link>` des fontes distantes sont retirés, le reste du corps devient
  une chaîne HTML. Chaque morceau est vérifié : un `<script>`, un `<style>` ou une fonte
  distante qui resterait fait échouer la construction, plutôt qu'un plugin cassé en silence.
- les 48 modules de `noyau/` et `interface/` sont recollés dans l'ordre des numéros, comme
  chez le voisin, et injectés tels quels dans le corps d'une fonction — rien de réécrit,
  rien de minifié. Ils étaient dans deux `<script>` qui partageaient la portée globale ;
  une seule portée de fonction se comporte pareil, et ne pollue plus le global d'Obsidian.
- `src/pont.js` est inséré juste avant, dans la même fonction : ses `const document`,
  `addEventListener`, `removeEventListener` et `getSelection` masquent les vrais globaux
  pour tout ce qui suit.

**Pas d'esbuild.** La commande en demandait un en dépendance de développement ; une
concaténation suffit, exactement comme chez le voisin, et `node --check dist/main.js` passe.
Le jour où il faudra du TypeScript ou des `import`, `npm i -D esbuild` et un appel à la
place de la concaténation. Pour l'instant ce serait une dépendance pour rien.
`tests/banc.mjs` emprunte le `puppeteer-core` déjà installé dans `atelier/tests/`,
pour la même raison, et s'annonce ignoré s'il ne le trouve pas.
