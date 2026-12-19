// Plasmidian, le plugin Obsidian de l'Atelier Plasmide. Fichier source : les quatre marques ci-dessous
// (CSS, CORPS, PONT, APP, entourées d'arobases) sont remplies par scripts/construire.mjs,
// qui lit atelier/src, le code de l'Atelier, versionné ici même. Ce fichier n'en recopie
// aucune ligne, et la construction échoue si une marque reste.

const obsidian = require('obsidian');

const TYPE = 'plasmidian';
const TYPE_RECHERCHE = 'plasmidian-recherche';
// Les quatre extensions de la maquette. En ajouter est une ligne, mais chaque extension
// prise ici est prise à tout le reste du coffre : .fa, .seq et .txt sont trop ambigus pour
// qu'on se les approprie sans le demander.
// Les cartes de plasmides : ce que l'import lit, ce que la recherche parcourt, ce qu'un
// bloc ```plasmide et l'aperçu au survol acceptent. L'Atelier reconnaît un fichier à ses
// octets, pas à son nom : .xdna est là parce que certains exports SnapGene le portent, et
// un fichier qui ne serait pas du SnapGene dedans échoue à la lecture, pas en silence.
const EXT = ['gb', 'gbk', 'fasta', 'dna', 'xdna'];
// L'ordre dans lequel on préfère les formats quand le même plasmide est là plusieurs fois.
// Le SnapGene d'abord : c'est le seul qui garde tout — la séquence entière de chaque
// amorce, queue 5′ comprise, sa description et sa Tm. GenBank perd les amorces, FASTA ne
// porte que la séquence. On lit donc le plus riche et on écarte les autres.
const RANG = ['dna', 'xdna', 'gb', 'gbk', 'fasta'];
// L'Atelier sait lire un cinquième format, le .ab1 d'un séquençage, qu'il ouvre dans son
// outil d'alignement. Ce n'est pas une carte : on l'ouvre au double-clic, mais l'import ne
// le prend pas pour un plasmide et la recherche ne le parcourt pas.
const EXT_VUE = [...EXT, 'ab1'];
// Le fichier que nomme un bloc ```plasmide : « fichier: pUC19.dna » (ou « file: »), comme
// dans le bloc ```alignement, ou à défaut sa première ligne non vide — la forme d'origine.
const blocPlasmideNom = source => {
  const l = String(source || '').split(/\r?\n/);
  for (const x of l) { const m = x.match(/^\s*(fichier|file)\s*:\s*(.*)$/i); if (m) return m[2].trim() }
  return (l.find(x => x.trim()) || '').trim();
};
// Les gènes de résistance, tels que SnapGene et GenBank les nomment. Un élément de la
// carte vaut résistance si l'un de ses mots est de cette liste : « NeoR/KanR » en donne
// deux, « AmpR promoter » donne AmpR, ce qui est juste — le plasmide porte bien AmpR.
const RESISTANCES = ['AmpR', 'KanR', 'NeoR', 'CmR', 'TetR', 'SmR', 'SpecR', 'GentR',
                     'HygR', 'PuroR', 'BleoR', 'ZeoR', 'BsdR', 'ErmR', 'StrepR'];
const resistances = (elements) => [...new Set((elements || [])
  .flatMap(x => String(x.nom || '').split(/[^A-Za-z0-9]+/))
  .map(m => RESISTANCES.find(r => r.toLowerCase() === m.toLowerCase()))
  .filter(Boolean))];

// Les clés que l'Atelier utilise lui-même pour ses listes (PRKEY et ENZKEY, dans sa
// source). Elles gardent leur ancien nom alors que le plugin s'appelle Plasmidian, et ce
// n'est pas un oubli : la source de l'Atelier est partagée par trois cibles — index.html,
// la version Mac, ce plugin — et renommer la clé là-bas la renomme pour les trois, en
// laissant derrière soi ce que les navigateurs ont déjà gardé sous l'ancien nom. Ce
// renommage-là se décide pour l'Atelier, pas depuis le plugin. Le pont sert le coffre à la
// place du navigateur sous ces clés.
const CLE_AMORCES = 'atelier-plasmide.amorces';
const CLE_ENZYMES = 'atelier-plasmide.enzymes';

// Le catalogue REBASE, figé à la construction par scripts/rebase.mjs. Le plugin ne va
// jamais sur le réseau : mettre à jour le catalogue, c'est relancer ce script.
const CATALOGUE = @ENZYMES@;

// Dans la note, tout ce qui est sous ce trait appartient à l'utilisateur et n'est jamais
// réécrit. Au-dessus, c'est REBASE : régénéré à chaque passage de la commande, pour qu'une
// correction à la main sur un site ou un point de coupure ne survive pas en silence.
const TRAIT = '# Lab notes';
// Les notes écrites avant le passage à l'anglais portent l'ancien titre : on sait
// encore le lire, sinon tout ce qu'elles contiennent passerait au-dessus du trait neuf.
const TRAITS = [TRAIT, '# Notes du laboratoire'];
// Le titre qui ouvre le bloc de Plasmidian dans une note de l'inventaire : on le cherche
// dans les deux langues, pour remplacer le bloc d'un passage précédent au lieu d'en
// empiler un deuxième quand la langue a changé entre-temps.
const TITRES_BLOC = ['# Plasmid description', '# Description du plasmide'];
const FAMILLES_TXT = {
  R1: 'type I', R2: 'type II', 'R2*': 'type II', R3: 'type III',
  RM2: 'type IIG, cuts and methylates', IE: 'homing endonuclease',
};

// L'interface du plugin suit la langue choisie dans l'Atelier (Réglages → Langue) : un
// bouton anglais à côté d'un bouton français, dans la même fenêtre, c'est le genre de
// détail qui fait douter du reste. Le dictionnaire est ici et pas dans la source de
// l'Atelier parce que ces textes sont ceux du plugin ; il est aussi versé dans le
// dictionnaire de l'Atelier au démarrage, pour que son traducteur les connaisse.
// « {} » prend, dans l'ordre, les valeurs passées à t().
// Ce qui n'est PAS traduit : le contenu des notes écrites dans le coffre. Il est en
// anglais quelle que soit la langue de l'interface, parce qu'une note est lue par tout le
// laboratoire et qu'elle ne peut pas changer de langue selon qui l'a créée.
const T_EN = {
  // Ce que l'Atelier n'a pas traduit : relevé en ouvrant chaque panneau de la vue, bulles
  // d'aide et étiquettes de lecteur d'écran comprises.
  'Importer : séquences d’une banque, enzymes et marqueurs du laboratoire, bibliothèque d’amorces':
    'Import: sequences from a database, lab enzymes and ladders, primer library',
  'Copier le complémentaire inverse de la sélection': 'Copy the reverse complement of the selection',
  'Traduire la sélection en protéine (brin +)': 'Translate the selection into protein (+ strand)',
  'Copies de ce fragment double brin dans 1 ng d’ADN': 'Copies of this double-stranded fragment in 1 ng of DNA',
  'Copies de cette séquence double brin dans 1 ng d’ADN': 'Copies of this double-stranded sequence in 1 ng of DNA',
  'Créer un élément annoté sur la sélection': 'Create an annotated feature on the selection',
  'Couleur à appliquer': 'Colour to apply',
  'Colorer les bases sélectionnées avec la couleur choisie': 'Colour the selected bases with the chosen colour',
  'Remplacer ou supprimer les bases sélectionnées': 'Replace or delete the selected bases',
  'Concevoir des amorces de mutagenèse pour cette région': 'Design mutagenesis primers for this region',
  'Effacer la sélection': 'Clear the selection',
  'Aucune enzyme ne correspond à ces filtres.': 'No enzyme matches these filters.',
  'Sur ce document': 'On this document',
  'Ce que vous importez': 'What you are importing',
  'nom, séquence ou note': 'name, sequence or note',
  // Le menu du clic droit sur la séquence et sur la carte.
  'Séquence 5′→3′': 'Sequence 5′→3′',
  'Brin complémentaire, 5′→3′': 'Complementary strand, 5′→3′',
  'Brin complémentaire, 3′→5′': 'Complementary strand, 3′→5′',
  'Traduction en protéine (brin +)': 'Protein translation (+ strand)',
  'Traduction en protéine (brin −)': 'Protein translation (− strand)',
  'Séquence en FASTA, avec en-tête': 'Sequence in FASTA, with a header',
  'Afficher la traduction (brin +)': 'Show the translation (+ strand)',
  'Afficher la traduction (brin −)': 'Show the translation (− strand)',
  'Voir dans la séquence': 'View in the sequence',
  'Créer un élément depuis la sélection': 'Create a feature from the selection',
  'Colorer la sélection': 'Colour the selection',
  'Retirer la couleur': 'Remove the colour',
  'Modifier la séquence…': 'Edit the sequence…',
  'Insérer une séquence…': 'Insert a sequence…',
  'Couper la sélection': 'Cut the selection',
  'Mutagenèse dirigée…': 'Site-directed mutagenesis…',
  'Placer l’origine ici': 'Set the origin here',
  'Modifier l’élément (nom, type, couleur)': 'Edit the feature (name, type, colour)',
  'Voir ou modifier l’amorce…': 'View or edit the primer…',
  'Masquer cette amorce': 'Hide this primer',
  'Supprimer cette amorce': 'Delete this primer',
  // Les outils : codons, import, PCR, clonage, CRISPR.
  'cycle sur l’azote': 'ring on the nitrogen',
  // Les fiches d'élément et d'amorce, qui ne s'ouvrent qu'après une action, et le tiroir
  // de gauche.
  'Début': 'Start',
  'Créer l’élément': 'Create the feature',
  'Modifier l’élément': 'Edit the feature',
  'Aucune amorce en cours de modification.': 'No primer being edited.',
  'Amorces du coffre retrouvées dans « {} »': 'Vault primers found in “{}”',
  '{} amorce(s) de la bibliothèque s’hybrident sur ce plasmide et n’y sont pas encore. Cochez celles à poser : elles entrent dans l’onglet Amorces avec leur position.':
    '{} library primer(s) anneal on this plasmid and are not on it yet. Tick the ones to place: they go into the Primers tab with their position.',
  'Les éléments de la base de signatures, et les amorces du coffre qui s’hybrident sur le plasmide.':
    'Features from the signature database, and the vault primers that anneal on the plasmid.',
  'Poser la sélection ({})': 'Place the selection ({})',
  'Amorce': 'Primer',
  'Position': 'Position',
  'Note': 'Note',
  'Brin': 'Strand',
  // Le panneau de recherche de séquence, dans le bandeau de droite.
  'Chercher une séquence': 'Search for a sequence',
  'Chercher une séquence dans les plasmides': 'Search for a sequence in the plasmids',
  'Chercher': 'Search',
  'Effacer': 'Clear',
  'Dans les fichiers de plasmides du coffre, sur les deux brins, l’origine d’un plasmide circulaire comprise. Les notes ne portent pas la séquence : ce sont les fichiers qui sont lus.':
    'In the vault’s plasmid files, on both strands, across the origin of a circular plasmid. Notes do not carry the sequence: the files are what gets read.',
  'Cinq bases au moins : une séquence plus courte se trouve partout.':
    'Five bases at least: a shorter sequence is found everywhere.',
  'Lecture des plasmides…': 'Reading the plasmids…',
  'Lecture des plasmides… {} sur {}': 'Reading the plasmids… {} of {}',
  '{} base(s) cherchées dans {} plasmide(s).': '{} base(s) searched in {} plasmid(s).',
  '{} fichier(s) illisible(s).': '{} unreadable file(s).',
  'Aucun plasmide du coffre ne porte cette séquence.': 'No plasmid in the vault carries this sequence.',
  '{} site(s) sur {} pb': '{} site(s) in {} bp',
  'Plasmidian : rien n’a été cherché — {}': 'Plasmidian: nothing was searched — {}',
  // Les cartes qui s'ouvrent au survol : l'Atelier les fabrique au vol, et ni son
  // dictionnaire ni son traducteur de DOM ne les voient passer.
  'Après coupure': 'After cutting',
  'Site de reconnaissance et points de coupure': 'Recognition site and cut points',
  'Ne coupe pas cette séquence': 'Does not cut this sequence',
  'Bouts francs : ligation possible avec toute autre extrémité franche':
    'Blunt ends: ligation possible with any other blunt end',
  'Maj + clic sur un autre site : sélectionner tout ce qui se trouve entre les deux':
    'Shift + click another site: select everything between the two',
  'Appariement parfait sur le site': 'Perfect match on the site',
  'Double-clic pour voir ou modifier l’amorce': 'Double-click to view or edit the primer',

  '{} sites': '{} sites',
  'Ignorer': 'Ignore',
  'Sélectionnez d’abord la région à modifier dans la séquence ou sur la carte.':
    'First select the region to change, in the sequence or on the map.',
  'Aucun élément en cours de modification.': 'No feature being edited.',
  'Stockage du navigateur indisponible': 'Browser storage unavailable',
  'Début du site': 'Site start',
  'Fin du site': 'Site end',
  'Créer l’amorce': 'Create the primer',
  'Recalculer le site': 'Recompute the site',
  'Afficher sur la carte et la séquence': 'Show on the map and the sequence',
  'Afficher les enzymes': 'Show the enzymes',
  'Afficher les ORF': 'Show the ORFs',
  '(carte et séquence)': '(map and sequence)',
  'Nombre de sites dans ce document': 'Number of sites in this document',
  'Tm hybridée': 'Annealing Tm',
  'Tout décocher': 'Untick all',
  'Tout cocher': 'Tick all',
  'Ignorer': 'Ignore',
  'Plusieurs cases se combinent. Couleurs : 1 site en bordeaux, 2 sites en orange, 3 ou plus en gris. Les jeux se créent dans l’onglet Enzymes.':
    'Several boxes combine. Colours: 1 site in burgundy, 2 sites in orange, 3 or more in grey. Sets are created in the Enzymes tab.',
  'Cadres +1 à +3 sur le brin +, −1 à −3 sur le brin −. Un ORF va d’un ATG au premier codon stop. La liste complète est dans l’onglet ORF.':
    'Frames +1 to +3 on the + strand, −1 to −3 on the − strand. An ORF runs from an ATG to the first stop codon. The full list is in the ORF tab.',
  'Signatures de référence intégrées au fichier (promoteurs T7, SP6, T3, terminateur T7, opérateur lac, sites M13 et BGH, loxP, FRT, attB, étiquettes 6×His, FLAG, HA, Myc, V5), plus votre bibliothèque. Recherche hors ligne : rien n’est envoyé.':
    'Reference signatures built into the file (T7, SP6, T3 promoters, T7 terminator, lac operator, M13 and BGH sites, loxP, FRT, attB, 6×His, FLAG, HA, Myc, V5 tags), plus your own library. Offline search: nothing is sent.',
  // Table de codons, PCR, CRISPR, mutagenèse : des panneaux qui n'existent qu'une fois
  // une table choisie, une fenêtre réglée ou une insertion demandée.
  'Mêmes codons que le code standard ; ce sont les codons d’initiation qui diffèrent (GTG et TTG sont fréquents).':
    'Same codons as the standard code; it is the start codons that differ (GTG and TTG are common).',
  'Fenêtre autour de la sélection (pb)': 'Window around the selection (bp)',
  'Bases à insérer': 'Bases to insert',
  'Insérer après la base': 'Insert after base',
  'ex. GCC ou une étiquette': 'e.g. GCC or a tag',
  'Bases à insérer au début de la sélection': 'Bases to insert at the start of the selection',
  'Texte à copier': 'Text to copy',
  'taille de produit trop petite pour ces amorces': 'product size too small for these primers',
  'Étapes du clonage': 'Cloning steps',
  'Cochez au moins une séquence pour chercher les sites proches.':
    'Tick at least one sequence to look for nearby sites.',
  'Mésapp.': 'Mism.',
  'Positions (1 = loin du PAM)': 'Positions (1 = far from the PAM)',
  'Modification sur la sélection': 'Change on the selection',
  'Délétion': 'Deletion',
  'Bras d’homologie (nt de chaque côté)': 'Homology arms (nt on each side)',
  'opposé au protospacer': 'opposite the protospacer',
  'Empêcher une nouvelle coupure (mutation du PAM ou de la graine, silencieuse dans un CDS)':
    'Prevent a new cut (PAM or seed mutation, silent in a CDS)',
  'Donneur ssODN : saisissez la séquence à mettre en place (ACGT).':
    'ssODN donor: type the sequence to put in place (ACGT).',
  'Chez NCBI : « Send to » → « Complete Record » → « File » → format':
    'At NCBI: “Send to” → “Complete Record” → “File” → format',
  // L'exemple collé dans le cadre d'import : les deux dernières colonnes sont du texte.
  'M13F, GTAAAACGACGGCCAGT, universelle\nM13R, CAGGAAACAGCTATGAC\nT7, TAATACGACTCACTATAGGG, séquençage':
    'M13F, GTAAAACGACGGCCAGT, universal\nM13R, CAGGAAACAGCTATGAC\nT7, TAATACGACTCACTATAGGG, sequencing',
  'Retirer de la bibliothèque': 'Remove from the library',
  'Délétion de la sélection': 'Deletion of the selection',
  'Stratégie d’amorces': 'Primer strategy',
  'dos à dos, non chevauchantes (type Q5 SDM)': 'back-to-back, non-overlapping (Q5 SDM type)',
  'chevauchantes (type QuikChange)': 'overlapping (QuikChange type)',
  'Nouvelle séquence à la place de la sélection': 'New sequence in place of the selection',
  'Tm visée des parties hybridées (°C, dos à dos)': 'Target Tm of the annealing parts (°C, back-to-back)',
  'Saisissez la nouvelle séquence (ACGT).': 'Type the new sequence (ACGT).',
  'Critères utilisés': 'Criteria used',
  'Critères utilisés pour choisir les amorces': 'Criteria used to choose the primers',
  'Substitution : remplace la sélection par la nouvelle séquence. Insertion : ajoute des bases après la position choisie. Délétion : retire la sélection.':
    'Substitution: replaces the selection with the new sequence. Insertion: adds bases after the chosen position. Deletion: removes the selection.',
  'Nombre de sites trouvés dans les séquences cochées, détaillé par nombre de mésappariements : 0 · 1 · 2 · 3, comme les colonnes MM0 à MM3 de CHOPCHOP. Un site à 0 mésappariement est une seconde cible exacte.':
    'Number of sites found in the ticked sequences, broken down by number of mismatches: 0 · 1 · 2 · 3, like the MM0 to MM3 columns of CHOPCHOP. A site with 0 mismatches is a second exact target.',
  'Ajoute les deux amorces à ce plasmide : bases non appariées en rouge dans la séquence':
    'Adds both primers to this plasmid: unpaired bases in red in the sequence',
  'Chercher le meilleur site d’hybridation de cette séquence sur le document':
    'Find the best annealing site of this sequence on the document',
  'Taper pour filtrer (ex. Eco)': 'Type to filter (e.g. Eco)',
  'Taper pour rechercher…': 'Type to search…',
  'Espèce': 'Species',
  'Déposer ces profils sur le gel simulé': 'Load these profiles on the simulated gel',
  'Comment l’assemblage est conçu': 'How the assembly is designed',
  'Chromatogramme Sanger : pics des quatre bases, base appelée et qualité des pics':
    'Sanger chromatogram: peaks of the four bases, called base and peak quality',
  'Différence précédente': 'Previous difference',
  'Différence suivante': 'Next difference',
  'Éléments de la séquence d’origine sur la zone alignée': 'Features of the original sequence over the aligned region',
  'Texte de l’alignement : faites défiler, ou cliquez sur un schéma pour amener cette zone ici':
    'Alignment text: scroll, or click a diagram to bring that region here',
  'Barre bleue : identique à la référence. Vide : différence. Flèche vers le bas à l’emplacement de chaque différence.':
    'Blue bar: identical to the reference. Empty: a difference. Down arrow at the place of each difference.',
  'Type de séquence recherchée': 'Type of sequence searched',
  'Type de carte': 'Map type',
  'Séquence linéaire': 'Linear sequence',
  'Bases à insérer (ACGT, codes IUPAC)': 'Bases to insert (ACGT, IUPAC codes)',
  'Supprimer le jeu sélectionné': 'Delete the selected set',
  'Aperçu du construit': 'Preview of the construct',
  'Annuler cette modification et toutes les suivantes': 'Undo this change and all the later ones',
  'Ajouter les deux amorces au coffre': 'Add both primers to the vault',
  'Ajouter la sélection au coffre ({})': 'Add the selection to the vault ({})',
  'Ajouter les amorces cochées au coffre': 'Add the ticked primers to the vault',
  'Enregistrer dans le coffre': 'Save to the vault',
  'Le fichier d’origine et la note du plasmide': 'The original file and the plasmid note',
  'Plasmidian : {} enregistré, note {}': 'Plasmidian: {} saved, note {}',
  'Plasmidian : rien n’a été enregistré — {}': 'Plasmidian: nothing was saved — {}',
  'ouvrir la note': 'open the note',
  '« {} » ajouté à cette vue': '"{}" added to this view',
  'Plasmidian : aucun couple d’amorces retenu.': 'Plasmidian: no primer pair is selected.',
  'Plasmidian : cochez d’abord des amorces dans la première colonne.':
    'Plasmidian: tick primers in the first column first.',
  'Plasmidian : rien n’a été écrit — {}': 'Plasmidian: nothing was written — {}',
  'Plasmidian : « {} » illisible — {}': 'Plasmidian: "{}" could not be read — {}',
  'Plasmidian : écriture du catalogue…': 'Plasmidian: writing the catalogue…',
  'Plasmidian : catalogue non écrit — {}': 'Plasmidian: catalogue not written — {}',
  'Plasmidian : {} note(s) créée(s), {} remise(s) d’aplomb, {} inchangée(s).':
    'Plasmidian: {} note(s) created, {} put straight, {} unchanged.',
  '{} note(s) de l’inventaire enrichie(s) sans rien écraser : {}':
    '{} inventory note(s) enriched without overwriting anything: {}',
  '{} fichier(s) écarté(s), le même plasmide étant là dans un format plus riche : {}':
    '{} file(s) set aside, the same plasmid being there in a richer format: {}',
  'Échec sur {} : {}': 'Failed on {}: {}',
  'Ouvrir Plasmidian': 'Open Plasmidian',
  'Enregistrer dans le coffre : le fichier d’origine et la note du plasmide':
    'Save to the vault: the original file and the plasmid note',
  'Écrire le catalogue d’enzymes dans le coffre': 'Write the enzyme catalogue to the vault',
  'Plasmidian : écrivez le nom d’un fichier de plasmide du coffre.': 'Plasmidian: write the name of a plasmid file of the vault.',
  'Plasmidian : bloc d’alignement — {}': 'Plasmidian: alignment block — {}',
  'le fichier « {} » est introuvable': 'file “{}” was not found',
  'il faut au moins deux séquences': 'at least two sequences are needed',
  'les séquences ne sont pas alignées : alignez-les d’abord dans Plasmidian, puis copiez le bloc':
    'the sequences are not aligned: align them in Plasmidian first, then copy the block',
  'alignement illisible : les lignes n’ont pas toutes la même longueur': 'unreadable alignment: the lines do not all have the same length',
  'Plasmidian : la carte de « {} » n’a pas pu être dessinée.': 'Plasmidian: the map of “{}” could not be drawn.',
  'Plasmidian : « {} » n’a pas pu être lu — {}': 'Plasmidian: “{}” could not be read — {}',
  '{} · {} pb · {} · {} élément(s)': '{} · {} bp · {} · {} feature(s)',
  'Importer {} plasmide(s)': 'Import {} plasmid(s)',
  'Chaque fichier recevra sa note et sa carte, à côté de lui. Cochez où l’on peut obtenir le plasmide ; la ligne du haut coche toute une colonne. Une note qui porte déjà ces champs les garde.':
    'Each file gets its note and its map, right beside it. Tick where the plasmid can be obtained; the top row ticks a whole column. A note that already carries these fields keeps them.',
  'Ajouter un détenteur': 'Add a holder',
  'Ajouter': 'Add',
  'Addgene, un collaborateur, une plateforme…': 'A collaborator, a facility, a repository…',
  'Fichier': 'File',
  'Pour tous': 'For all',
  'Remplir toutes les lignes': 'Fill every row',
  'Le coffre connaît déjà ce plasmide : il a son numéro.':
    'The vault already knows this plasmid: it has its number.',
  'Le numéro est celui du catalogue du laboratoire : cochez « lab » pour en donner un.':
    'The number is the lab catalogue’s: tick “lab” to give one.',
  'déjà une note': 'already has a note',
  'Écrire les notes': 'Write the notes',
  'Plasmidian : aucun fichier de plasmide dans {}.': 'Plasmidian: no plasmid file in {}.',
  'Importer les plasmides du dossier': 'Import the plasmids of the folder',
  'Plasmidian : lecture des plasmides…': 'Plasmidian: reading the plasmids…',
  'Plasmidian : lecture des plasmides… {} sur {}': 'Plasmidian: reading the plasmids… {} of {}',
  'Plasmidian : {} plasmide(s) lu(s), {} note(s) créée(s), {} remise(s) d’aplomb, {} inchangée(s).':
    'Plasmidian: {} plasmid(s) read, {} note(s) created, {} set straight, {} unchanged.',
  'Plasmidian : aucune note écrite — {}': 'Plasmidian: no note written — {}',
  'Enregistrer ce plasmide dans le coffre': 'Save this plasmid to the vault',
  'Inventaires': 'Inventories',
  'Dossier des plasmides': 'Plasmid folder',
  'Chaque plasmide y reçoit un dossier à son nom : sa note, sa carte, et le .dna quand le fichier d’origine ne peut pas tout reprendre. Créés s’ils n’existent pas ; un plasmide déjà écrit hors d’un dossier y reste.':
    'Each plasmid gets a folder of its own name there: its note, its map, and the .dna when the original file cannot take everything back. Created if they do not exist; a plasmid already written outside a folder stays where it is.',
  'tronquée dans la note': 'truncated in the note',
  'pas une séquence d’ADN': 'not a DNA sequence',
  'Amorces écrites dans le coffre': 'Primers written to the vault',
  ['Un par ligne, « source > lieu », où la source est un dossier ou une Base du coffre. Chaque lieu donne deux propriétés sur la note du catalogue : '
    + '« At <lieu> » et « <lieu> note », le lien vers la fiche de stock. Les fiches de stock ne sont ni '
    + 'modifiées ni déplacées. Une enzyme présente à au moins un lieu est posée sur les cartes.']:
    'One per line, "source > place", the source being a folder or a Base of the vault. Each place gives two properties on the catalogue note: '
    + '"At <place>" and "<place> note", the link to the stock record. Stock records are neither '
    + 'modified nor moved. An enzyme held at one place at least is drawn on the maps.',
  ['Un dossier ou une Base du coffre par ligne — « Primers.base », ou « Primers.base#Actives » pour une vue précise. Le plugin ne lit que ça ; le reste du coffre ne le regarde pas. Une amorce neuve est écrite dans le premier dossier réglé, ou dans celui que la Base désigne.']:
    'One folder or one Base of the vault per line — "Primers.base", or "Primers.base#Active" for a given view. The plugin reads only that; the rest of the vault is none of its business. A new primer is written to the first folder set, or to the one the Base points at.',
  'Ajouter': 'Add',
  'Retirer': 'Remove',
  // Le bouton qui saute à la position de l'élément proposé, dans la fenêtre des éléments
  // reconnus : vu à l'écran dans un vrai Obsidian, ni le banc ni les sondes ne le voyaient.
  'Situer': 'Locate',
  'sens +': '+ strand',
  'sens −': '− strand',
  // Des phrases de l'Atelier qui n'ont pas d'entrée anglaise chez lui. T_EN est versé dans
  // son dictionnaire au démarrage, donc les ajouter ici les traduit chez lui aussi.
  'Séquences': 'Sequences',
  'Ajouter à la bibliothèque': 'Add to the library',
  'Pour ajouter un marqueur de taille, passez par l’outil Import, onglet « Enzymes et marqueurs ».':
    'To add a size ladder, use the Import tool, "Enzymes and ladders" tab.',
  'Base des amorces': 'Primer Base',
  'Propriétés des séquences': 'Sequence properties',
  'Les deux propriétés des notes d’amorce qui portent la séquence, sens puis antisens. Une amorce n’en remplit qu’une.':
    'The two primer note properties that hold the sequence, forward then reverse. A primer fills only one.',
  'Inventaires d’enzymes': 'Enzyme inventories',
  'Un par ligne : « dossier > lieu », ou « fichier.base#vue > lieu ». La commande du catalogue y retrouve les enzymes que vous avez.':
    'One per line: "folder > place", or "file.base#view > place". The catalogue command finds the enzymes you own there.',
  'Base des enzymes': 'Enzyme Base',
  'La Base du coffre où le plugin lit les amorces. Une amorce neuve est écrite dans le dossier que cette Base désigne.':
    'The Base of the vault where the plugin reads primers. A new primer is written to the folder that Base points at.',
  'La Base du coffre où le plugin lit les enzymes.': 'The Base of the vault where the plugin reads enzymes.',
  'Jeu posé sur les cartes': 'Set drawn on the maps',
  'Tous les jeux': 'All sets',
  'Les amorces': 'Primers',
  'Les enzymes': 'Enzymes',
  'Les plasmides': 'Plasmids',
  'La Base du coffre où le plugin lit les enzymes : ce que la vue choisie retient est posé sur les cartes.':
    'The Base of the vault where the plugin reads enzymes: what the chosen view keeps is drawn on the maps.',
  'Aucune Base : les enzymes déclarées au laboratoire': 'No Base: the enzymes declared in the lab',
  'Facultatif : ne garder, dans ce que la Base retient, que les enzymes d’un jeu nommé.':
    'Optional: keep, among what the Base holds, only the enzymes of a named set.',
  'Posées sur les cartes : {}': 'Drawn on the maps: {}',
  'Nommer ce jeu': 'Name this set',
  'Nom du jeu': 'Set name',
  'Plasmidian : {} enzyme(s) dans « {} »': 'Plasmidian: {} enzyme(s) in "{}"',
  'Retirer ce jeu': 'Remove this set',
  'Retirer « {} » de {} note(s) ?': 'Remove "{}" from {} note(s)?',
  'La propriété {} perd cette valeur sur ces notes. Les notes et les enzymes restent, seul le jeu disparaît.':
    'The {} property loses this value on those notes. The notes and the enzymes stay; only the set goes.',
  'Un lieu est réécrit par la commande du catalogue au prochain passage : le retirer ici ne le retire pas de l’inventaire.':
    'A place is written again by the catalogue command on its next run: removing it here does not remove it from the inventory.',
  'Plasmidian : « {} » retiré de {} note(s)': 'Plasmidian: "{}" removed from {} note(s)',
  'Amorces lues : {}': 'Primers read: {}',
  'Écartées ({}) : {}': 'Left out ({}): {}',
  'Par exemple : {}': 'For example: {}',
  'Dossier introuvable : {} — vérifiez le chemin.': 'Folder not found: {} — check the path.',
  '{} enzyme(s) retrouvée(s) dans vos inventaires': '{} enzyme(s) found in your inventories',
  ', dont {} hors commerce ({})': ', of which {} no longer sold ({})',
  '{} fiche(s) sans nom REBASE : {}.': '{} record(s) with no REBASE name: {}.',
  'Base écrite : {}.': 'Base written: {}.',
  'Échec sur {} : {}': 'Failed on {}: {}',
  '# Notes du laboratoire': '# Lab notes',
  'Conçue dans Plasmidian sur « {} », {}': 'Designed in Plasmidian on "{}", {}',
  'Prise sur « {} » dans Plasmidian, {}': 'Taken from "{}" in Plasmidian, {}',
  '+ Brin : {}': '+ Strand: {}',
  '+ (sens direct)': '+ (forward)',
  '− (sens inverse)': '− (reverse)',
  '+ Longueur : {} mer': '+ Length: {} mer',
  '+ Tm : {} °C': '+ Tm: {} °C',
  '+ Taux de GC : {} %': '+ GC content: {} %',
  '+ Pince GC : {}/5': '+ GC clamp: {}/5',
  '+ Épingle à cheveux : {} nt': '+ Hairpin: {} nt',
  '+ Produit attendu : {} pb, positions {} de « {} »': '+ Expected product: {} bp, positions {} of "{}"',
  '+ Position : {} de « {} »': '+ Position: {} of "{}"',
  '+ Posée sur : {}': '+ Sits on: {}',
  '+ Amplifie : {}': '+ Amplifies: {}',
  '+ Note du couple : {}/100': '+ Pair score: {}/100',
  '+ D’après le fichier : {}': '+ From the file: {}',
  'rien d’annoté dans cette région': 'nothing annotated in this region',
  'rien d’annoté à cette position': 'nothing annotated at this position',
  'partiel': 'partial',
  'et {} de plus': 'and {} more',
  '{}, {} pb après son début': '{}, {} bp in',
  '{} ({}), {} pb après son début': '{} ({}), {} bp in',
  '{} ({}), à cheval sur son bord': '{} ({}), across its edge',
  '# Description du plasmide': '# Plasmid description',
  '## Journal de travail': '## Work log',
  '## Carte': '## Map',
  'circulaire': 'circular',
  'linéaire': 'linear',
  '+ Longueur : {} pb, {}': '+ Length: {} bp, {}',
  '+ Éléments annotés : {}': '+ Annotated elements: {}',
  '+ Amorces sur la carte : {}': '+ Primers on the map: {}',
  '+ Origine : {}': '+ Origin: {}',
  '+ Fichier : {}': '+ File: {}',
  '| Élément | Type | Position | pb | Brin |': '| Element | Type | Position | bp | Strand |',
  'Aucun élément annoté sur cette carte.': 'No annotated element on this map.',
  '## Amorces': '## Primers',
  '| Amorce | Séquence | Brin | Position | Longueur | Tm | Note |':
    '| Primer | Sequence | Strand | Position | Length | Tm | Note |',
  '## Enzymes posées sur la carte': '## Enzymes drawn on the map',
  'Jeu : {}': 'Set: {}',
  '| Enzyme | Site | Coupe en |': '| Enzyme | Site | Cuts at |',
  'et {} autres': 'and {} more',
  'Les enzymes du coffre': 'The vault’s enzymes',
  'Les enzymes posées sur les cartes sont celles dont une note du coffre dit qu’elles sont au laboratoire. Elles se règlent dans Plasmidian, pas ici : réglages du plugin, « Base des enzymes » et « Jeu posé sur les cartes ».':
    'The enzymes drawn on the maps are those a vault note says are in the lab. They are set in Plasmidian, not here: plugin settings, "Enzyme Base" and "Set drawn on the maps".',
  'ouvrir la fiche': 'open the record',
  '+ Site de reconnaissance : {} ({} pb)': '+ Recognition site: {} ({} bp)',
  '+ Extrémités : {}': '+ Ends: {}',
  '+ Isolée de : {}': '+ Isolated from: {}',
  'non indiqué': 'not stated',
  '+ Prototype : {}': '+ Prototype: {}',
  '+ Isoschizomères en vente : {}': '+ Isoschizomers on sale: {}',
  'aucun': 'none',
  '+ Fournisseurs : {}': '+ Suppliers: {}',
  '+ Méthylation : {}': '+ Methylation: {}',
  '+ REBASE ne donne aucun point de coupure : cette enzyme n’est pas posée sur les cartes.':
    '+ REBASE gives no cut position: this enzyme is not placed on maps.',
  '+ Coupe des deux côtés de son site : pas posée sur les cartes.':
    '+ Cuts on both sides of its site: not placed on maps.',
  '+ Plus aucun fournisseur dans REBASE {} : elle est ici parce qu’un inventaire la porte.':
    '+ No supplier left in REBASE {}: it is here because an inventory holds it.',
  'en stock': 'held',
  'Tout ce qui précède ce trait vient de REBASE {} ({}) et est réécrit à chaque passage de la commande. Écrivez sous le trait.':
    'Everything above this line comes from REBASE {} ({}) and is rewritten on every run of the command. Write below the line.',
  'Langue': 'Language',
  'L’interface, les avis et le corps des notes écrites dans le coffre.': 'The interface, the notices and the body of the notes written to the vault.',
  'Français': 'French',
  'Anglais': 'English',
  'L’Atelier': 'The Atelier',
  'Conditions de calcul des Tm': 'Tm conditions',
  'Trois jeux de conditions courants. Toutes les Tm du plugin — amorces, chevauchements, mutagenèse, guides — sont calculées dans ces conditions.':
    'Three common sets of conditions. Every Tm in the plugin — primers, overlaps, mutagenesis, guides — is computed under them.',
  'Sel monovalent Na⁺ + K⁺ + Tris/2 (mM)': 'Monovalent salt Na⁺ + K⁺ + Tris/2 (mM)',
  'Mg²⁺ (mM)': 'Mg²⁺ (mM)',
  'dNTP totaux (mM)': 'Total dNTPs (mM)',
  'Amorce (nM)': 'Primer (nM)',
  'Table de codons par défaut': 'Default codon table',
  'Sert à la traduction inverse, protéine vers ADN : chaque acide aminé reçoit le codon le plus fréquent de cette table.':
    'Used for reverse translation, protein to DNA: each amino acid gets the most frequent codon of this table.',
  'Couleur d’accent': 'Accent colour',
  'Celle de la carte et des boutons de l’Atelier. Le reste des couleurs vient du thème d’Obsidian.':
    'The one used by the Atelier map and buttons. Every other colour comes from the Obsidian theme.',
  'Proposer les éléments reconnus à l’ouverture d’un fichier': 'Offer the recognised features when a file is opened',
  'Rétablir les réglages d’affichage': 'Restore the display settings',
  'Langue, couleur d’accent, conditions de Tm, table de codons. Vos dossiers et vos notes ne sont pas touchés.':
    'Language, accent colour, Tm conditions, codon table. Your folders and your notes are not touched.',
  'Rétablir': 'Restore',
  'Tout ce qui précède ce trait est réécrit à chaque enregistrement depuis Plasmidian. Écrivez sous le trait.':
    'Everything above this line is rewritten each time this plasmid is saved from Plasmidian. Write below the line.',
  'Créées ({})': 'Created ({})',
  'Déjà dans le coffre, aucune note créée ({})': 'Already in the database, no note created ({})',
  'déjà présente sous {} (Number {}, Location : {})': 'already exists as {} (Number {}, Location: {})',
  'non renseigné': 'not set',
  ['Une amorce déjà commandée ne se recommande pas : le doublon est jugé sur la séquence, '
    + 'comme le fait l’import depuis un CSV.']:
    'A primer already ordered does not need ordering again: a duplicate is judged on the '
    + 'sequence, as the CSV import does.',
};

// La langue vient des réglages de l'Atelier, gardés dans le navigateur et pas dans le
// coffre (le pont ne sert du coffre que les listes du laboratoire : amorces et enzymes).
// Relue à chaque appel, pour qu'un changement de langue n'attende pas la réouverture.
// L'icône de la recherche : une loupe, et dans sa lentille une double hélice. Obsidian
// n'en a pas, et « search » tout court ne disait pas dans quoi on cherche. Dessinée dans
// une boîte de 100 sur 100, c'est ce qu'attend addIcon ; « currentColor » la laisse suivre
// le thème, et le trait épais la garde lisible à la taille du ruban, 18 pixels.
const ICONE_RECHERCHE = 'plasmidian-loupe-adn';
// L'icône ADN de Plasmidian, réduite, et une loupe posée dans le coin que l'hélice laisse
// libre — elle court du bas-gauche au haut-droit, donc le bas-droit est vide. L'hélice est
// celle du ruban, au même dessin : « scale » la réduit, et le trait est redonné en unités
// locales pour qu'il reste de 6,5 une fois réduit, un peu plus fin que les 8 de la loupe,
// sans quoi ses barreaux se collent les uns aux autres.
const DESSIN_RECHERCHE = [
  '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">',
  '<g transform="translate(-4 -6) scale(3.3)" stroke-width="1.97">',
  '<path d="m10 16 1.5 1.5"/><path d="m14 8-1.5-1.5"/>',
  '<path d="M15 2c-1.798 1.998-2.518 3.995-2.807 5.993"/><path d="m16.5 10.5 1 1"/>',
  '<path d="m17 6-2.891-2.891"/><path d="M2 15c6.667-6 13.333 0 20-6"/>',
  '<path d="m20 9 .891.891"/><path d="M3.109 14.109 4 15"/><path d="m6.5 12.5 1 1"/>',
  '<path d="m7 18 2.891 2.891"/>',
  '<path d="M9 22c1.798-1.998 2.518-3.995 2.807-5.993"/>',
  '</g>',
  '<circle cx="74" cy="74" r="18" stroke-width="8"/>',
  '<path d="M87 87 L98 98" stroke-width="10"/>',
  '</g>',
].join('');

const PREFKEY_ATELIER = 'atelier-plasmide.reglages';
// L'anglais par défaut : c'est la langue dans laquelle un collègue ouvrira le coffre.
// Seul un choix explicite ramène le français.
const langueAtelier = () => {
  try { return JSON.parse(localStorage.getItem(PREFKEY_ATELIER) || '{}').lang === 'fr' ? 'fr' : 'en' }
  catch { return 'en' }
};
function t(fr, ...v) {
  const en = langueAtelier() === 'en';
  // Le banc arme ce tableau : toute phrase qui traverse t() sans traduction y tombe, et la
  // mesure échoue. C'est la seule façon de savoir ce que le logiciel dit vraiment, plutôt
  // que de chercher des chaînes françaises dans le code à la main.
  if (en && !T_EN[fr] && globalThis.__PLASMIDIAN_SANS_TRAD) globalThis.__PLASMIDIAN_SANS_TRAD.push(fr);
  const s = en ? (T_EN[fr] || fr) : fr;
  let i = 0;
  return s.replace(/\{\}/g, () => v[i++]);
}

const CSS_ATELIER = @CSS@;
const CORPS_ATELIER = @CORPS@;

// L'application entière, dans une fonction. Ce que la source appelle « document » est le
// faux document fabriqué par le pont ; _vrai est le document d'Obsidian.
function demarrerAtelier(_hote, _racine, _corps, _vrai, _api, _coffre, _vraiLS) {
@PONT@
@APP@
  // Seule chose ajoutée à la source : deux poignées pour qu'Obsidian puisse pousser un
  // fichier du coffre dans l'application. openFile(File) existe déjà, mais un fichier du
  // coffre n'est pas un File ; parseAny(octets, nom) est le vrai point d'entrée.
  // Les documents que l'Atelier tient dans CETTE vue. Il y en a plus d'un dès qu'un outil
  // fabrique quelque chose : un produit de PCR, un plasmide recombiné, une mutagenèse.
  // Ils restent ici et pas dans un autre onglet d'Obsidian, parce que l'alignement, le gel
  // et Gateway comparent justement le produit à son parent — les séparer les casserait.
  _api.documents = () => DOCS.map(d => ({ id: d.id, nom: d.name, pb: d.seq.length, actif: d === S }));
  _api.activer = id => { const d = DOCS.find(x => x.id === id); if (d) activate(d) };

  // L'Atelier bascule sur tout document qu'il crée. Les onglets étant masqués, il faut
  // prévenir la vue pour qu'elle rafraîchisse son menu et dise ce qui vient d'apparaître.
  _api.surDocument = null;
  const _addDocOrigine = addDoc;
  // Dans Obsidian, « mes enzymes importées » n'a plus de sens : ce ne sont pas des
  // enzymes de passage, c'est le catalogue du coffre — celles dont une note dit qu'elles
  // sont au laboratoire. C'est donc le nom qu'elles portent, et la liste sur laquelle
  // chaque document s'ouvre, plutôt que les 128 enzymes fournies avec l'Atelier, qu'aucun
  // laboratoire ne possède toutes.
  ENZSRC.user = 'Les enzymes du coffre';
  addDoc = d => {
    const doc = _addDocOrigine(d);
    if (ENZYMES.some(e => e.user)) {
      doc.enzSrc = 'user';
      if (doc === S) { refresh(S); renderAll() }
    }
    _api.surDocument?.(doc, DOCS.length);
    return doc;
  };

  // Les textes du plugin entrent dans le dictionnaire de l'Atelier : trStr les traduit
  // alors par le même chemin que les siens, et son traducteur de DOM les trouve aussi
  // quand il passe après nous. Seulement ce qu'il ne sait pas déjà dire : une même phrase
  // peut nommer deux choses différentes de part et d'autre du pont — « Rétablir », c'est
  // Redo dans sa barre d'outils et Restore sur le bouton de nos réglages — et c'est à lui
  // d'avoir raison chez lui.
  for (const [fr, en] of Object.entries(T_EN)) if (!(fr in I18N_EN)) I18N_EN[fr] = en;

  // L'infobulle se place sur la boîte de l'élément survolé. Sur la carte, une amorce ou un
  // élément qui court sur un quart du plasmide a une boîte énorme, et la bulle part se
  // coller à son coin, loin de ce qu'on regarde. On la ramène au curseur, qui EST l'endroit
  // regardé. Au clavier (focusin), il n'y a pas de curseur : la boîte reste le bon repère,
  // et _souris est remis à zéro pour ça.
  let _souris = null;
  _racine.addEventListener('mousemove', e => { _souris = [e.clientX, e.clientY] }, { capture: true, passive: true });
  _racine.addEventListener('focusin', () => { _souris = null }, true);
  const _bulleDOrigine = showTip;
  showTip = el => {
    _bulleDOrigine(el);
    if (!_souris || !tipEl || tipEl.hidden) return;
    const bulle = tipEl;
    const [mx, my] = _souris, w = bulle.offsetWidth, h = bulle.offsetHeight;
    // Sous le curseur et un peu à droite, comme toute infobulle ; de l'autre côté quand le
    // bord de la fenêtre est trop près.
    let x = mx + 14, y = my + 18;
    if (x + w > innerWidth - 8) x = mx - w - 14;
    if (y + h > innerHeight - 8) y = my - h - 14;
    x = Math.max(8, x); y = Math.max(8, y);
    bulle.style.left = x + 'px';
    bulle.style.top = y + 'px';
    // « position: fixed » se règle sur la fenêtre, sauf si un ancêtre porte un transform,
    // un filtre ou un contain — et dans Obsidian, c'est le panneau qui décide, pas nous.
    // Plutôt que de deviner lequel, on regarde où la bulle a vraiment atterri et on
    // rattrape l'écart. Sans ancêtre fautif, l'écart est nul et rien ne bouge.
    const vu = bulle.getBoundingClientRect();
    if (Math.abs(vu.left - x) > 1 || Math.abs(vu.top - y) > 1) {
      bulle.style.left = (x + (x - vu.left)) + 'px';
      bulle.style.top = (y + (y - vu.top)) + 'px';
    }
  };

  _api.amorces = () => prLib();
  // Les enzymes que l'Atelier connaît, pour vérifier que celles du coffre sont bien
  // arrivées jusqu'à la carte. addEnzymes a tourné pendant le démarrage, au-dessus.
  _api.enzymes = () => ENZYMES.map(e => ({ nom: e.name, site: e.site, c: e.c, c2: e.c2, duCoffre: !!e.user }));

  // Le couple d'amorces que l'atelier PCR vient de retenir. LAST.pd est ce que l'outil a
  // calculé, TS.pd_pick la ligne cochée dans son tableau : on ne recalcule rien, on lit ce
  // qui est affiché. Sert au bouton « écrire dans le coffre » que la vue ajoute à côté de
  // « Ajouter les deux amorces au document ».
  // Ce que le produit recouvre sur la matrice : les éléments annotés et les ORF qui
  // tombent dedans. C'est la question qu'on se pose en relisant la note six mois plus
  // tard — « ces deux amorces, elles amplifient quoi ? » — et deux positions ne le disent
  // pas. Un élément seulement mordu est dit partiel : une amorce posée au milieu d'un CDS
  // n'en donne pas la protéine. Les coordonnées de l'amplicon suffisent à le calculer, donc
  // la réponse ne dépend pas de ce que la sélection est devenue depuis la conception.
  // Les ORF, eux, ne sont nommés que s'ils tiennent en entier : un plasmide en a des
  // centaines sur ses six cadres, et un ORF mordu par l'amplicon n'apprend rien.
  // Pour une fenêtre donnée de la matrice — un amplicon ou une amorce de 20 mers — les
  // éléments annotés et les ORF qu'elle touche. Deux relations, pas une : « entier » dit
  // que l'élément tient tout entier dans la fenêtre (ce qui compte pour un amplicon :
  // un CDS mordu ne donne pas sa protéine), « dedans » que la fenêtre tient tout entière
  // dans l'élément (ce qui compte pour une amorce : elle est dans le CDS ou à cheval sur
  // son bord). « decale » est le nombre de bases entre le début de l'élément et celui de
  // la fenêtre, pour dire où dans le CDS l'amorce se pose.
  const _recouvre = (debut, taille) => {
    const L = S.seq.length, out = [];
    const ajoute = (nom, type, s, l) => {
      if (!l) return;
      const apres = clen(debut, s, L), avant = clen(s, debut, L);
      if (!(apres < taille || avant < l)) return;
      out.push({ nom, type, entier: apres + l <= taille, dedans: avant + taille <= l, decale: avant });
    };
    for (const f of S.features || []) ajoute(f.name || 'element', f.type || 'misc_feature', f.start, f.len);
    (S.orfs || []).forEach((o, i) => ajoute(`ORF ${i + 1}`, 'ORF', o.start, o.len));
    return out;
  };

  _api.couplePCR = () => {
    const r = LAST.pd && LAST.pd.r; if (!r) return null;
    const P = r.pairs[+TS.pd_pick || 0]; if (!P) return null;
    const L = S.seq.length;
    // L'amorce arrière s'apparie sur le brin −, mais elle occupe bien ces positions du
    // document : l'amplicon finit à P.end, elle tient les p.len dernières bases.
    const brin = (p, debut) => ({
      seq: p.seq, len: p.len, tm: p.tm, gc: p.gc, pince: p.st.clamp, epingle: p.st.hairpin,
      sur: _recouvre(debut, p.len),
    });
    return {
      doc: S.name, taille: P.size, note: P.score, debut: P.start + 1, fin: P.end,
      couvre: _recouvre(P.start, P.size),
      f: brin(P.f, P.start), r: brin(P.r, cpos(P.end - P.r.len, L)),
    };
  };
  // Après une écriture dans le coffre, la bibliothèque a changé. On ne peut pas la relire :
  // l'Atelier garde ses listes dans MEM et ne redemande rien au « localStorage » après le
  // premier accès. On pousse donc dans le tableau qu'il tient, celui-là même que prLib()
  // renvoie — et pas dans l'objet du coffre, qui n'est plus regardé. La note écrite reste
  // la source : au prochain démarrage, la lecture du coffre les retrouvera.
  // prSave n'est pas appelé : il passerait par le pont, qui refuse d'écrire une clé du coffre.
  _api.ajouterAmorces = liste => {
    const v = prLib();
    v.push(...liste);
    v.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    renderTool();
    return v.length;
  };
  // Lire un fichier du coffre SANS l'ouvrir dans la vue : juste sa séquence. C'est ce que
  // la recherche de séquence demande à chaque plasmide du dossier, et c'est tout ce qu'elle
  // lui demande — ni carte, ni éléments, ni onglet.
  _api.lireSeq = (octets, nom) => {
    let d;
    try { d = parseAny(octets, nom, true) } catch { return null }
    return d && d.seq ? { nom: d.name || nom, seq: d.seq, circulaire: !!d.circular } : null;
  };

  // Et la recherche elle-même, sur les deux brins, en tenant compte du cercle : un site à
  // cheval sur l'origine d'un plasmide circulaire est un vrai site. Un motif palindromique
  // n'est compté qu'une fois, sinon chaque site en vaudrait deux.
  _api.sitesDans = (seq, circulaire, motif) => {
    const m = String(motif || '').toUpperCase().replace(/[^ACGTU]/g, '').replace(/U/g, 'T');
    if (m.length < 5 || !seq) return [];
    const rc = revcomp(m);
    const sites = findAll(seq, m, circulaire).map(d => ({ debut: d, sens: 1 }));
    if (rc !== m) for (const d of findAll(seq, rc, circulaire)) sites.push({ debut: d, sens: -1 });
    return sites.sort((a, b) => a.debut - b.debut);
  };

  // Les amorces du coffre qui s'hybrident sur le document ouvert et n'y sont pas encore.
  // Même règle que le bouton « Poser » de la bibliothèque : 15 bases exactes côté 3′, le
  // reste peut déborder. Une amorce qui s'hybride à deux endroits est servie quand même,
  // avec son nombre de sites : c'est à l'oeil humain de trancher.
  _api.amorcesQuiCollent = () => {
    if (!S) return [];
    const sortie = [];
    for (const p of prLib()) {
      const h = placePrimer(S, p.seq);
      if (!h) continue;
      // « deja » plutôt qu'un saut : proposer de poser ne concerne que celles qui ne sont
      // pas là, mais lier la note du plasmide à celles du coffre les concerne toutes.
      sortie.push({
        nom: p.name, seq: p.seq, desc: p.desc || '', note: p.note || '',
        debut: h.start, len: h.len, sens: h.strand, sites: h.n,
        ou: range1(h.start, h.len, S.seq.length),
        deja: S.primers.some(x => x.seq === p.seq && x.start === h.start),
      });
    }
    return sortie;
  };

  // Et la pose : une seule modification pour toute la fournée, donc un seul pas dans
  // l'historique et une seule ligne dans le journal de la note.
  _api.poserAmorces = liste => {
    if (!S || !liste || !liste.length) return 0;
    mutate(d => ({ ...d, primers: [...d.primers, ...liste.map(a => ({
      name: a.nom, seq: a.seq, desc: a.desc || '', start: a.debut, len: a.len,
      dir: a.sens, show: true,
    }))] }), liste.length > 1
      ? `${liste.length} amorces du coffre posées`
      : `Amorce « ${liste[0].nom} » posée`);
    return liste.length;
  };

  // Les amorces cochées dans l'onglet Amorces du plasmide. La case à cocher existe déjà
  // — elle sert à l'export — et cocher pour écrire dans le coffre est la même intention :
  // on ne lui en ajoute pas une seconde à côté. primerSeqOf rend la séquence entière,
  // queue 5′ comprise ; primerStats recalcule ce que la note doit porter, au lieu de
  // reprendre une Tm écrite dans le fichier sous d'autres conditions de calcul.
  _api.amorcesCochees = () => {
    const L = S.seq.length;
    return [...S.pchk].filter(i => i < S.primers.length).sort((a, b) => a - b).map(i => {
      const p = S.primers[i], seq = primerSeqOf(p), st = primerStats(seq, Math.min(p.len, seq.length));
      return {
        nom: p.name, seq, len: st.len, tm: st.tm, gc: st.gc, pince: st.clamp, epingle: st.hairpin,
        sens: p.dir < 0 ? 'R' : 'F', desc: p.desc || '', doc: S.name,
        debut: p.start + 1, fin: cpos(p.start + p.len, L) || L,
        sur: _recouvre(p.start, p.len),
      };
    });
  };

  // Ce qu'il faut pour écrire la note du plasmide : ce que la carte montre, pas la
  // séquence — le fichier .gb ou .dna du coffre la porte déjà, et la recopier dans une
  // note en ferait une seconde source qui dérive.
  _api.plasmide = () => ({
    nom: S.name, pb: S.seq.length, circulaire: !!S.circular,
    origine: (S.origin && S.origin.text) || '',
    elements: (S.features || []).map(f => ({
      nom: f.name || 'element', type: f.type || 'misc_feature',
      debut: f.start + 1, fin: cpos(f.start + f.len, S.seq.length) || S.seq.length,
      pb: f.len, sens: f.dir < 0 ? '\u2212' : f.dir > 0 ? '+' : '',
    })),
    amorces: (S.primers || []).length, orfs: (S.orfs || []).length,
    // Et les listes elles-mêmes, en clair : une note qui dit « 4 amorces » n'apprend rien
    // à qui n'a pas l'application. Les amorces du document, toutes, cochées ou non, et les
    // enzymes posées sur la carte avec leurs coupures sur CE plasmide.
    amorcesListe: (S.primers || []).map(p => {
      const seq = primerSeqOf(p), st = primerStats(seq, Math.min(p.len, seq.length));
      return {
        nom: p.name || 'amorce', seq, len: st.len, tm: st.tm,
        sens: p.dir < 0 ? '−' : '+',
        debut: p.start + 1, fin: cpos(p.start + p.len, S.seq.length) || S.seq.length,
        desc: p.desc || '',
      };
    }),
    jeu: S.enzSrc && S.enzSrc.startsWith('set:') ? S.enzSrc.slice(4) : (ENZSRC[S.enzSrc] || ENZSRC.all),
    enzymes: (S.sites || []).filter(e => e.sites.length && enzOn(e)).map(e => ({
      nom: e.name, site: e.site,
      coupures: e.sites.filter(x => (x.cut ?? x.start) != null).map(x => (x.cut ?? x.start) + 1),
    })),
  });

  // Le document tel qu'il doit retourner dans le fichier du coffre. GenBank et .dna
  // portent la séquence, les éléments ET les amorces : relire l'un des deux rend l'état
  // où on avait laissé le plasmide. FASTA ne porte que la séquence, donc il n'est pas
  // proposé ici — l'appelant écrit du .gb quand le fichier d'origine ne peut pas tout
  // reprendre.
  _api.sortie = ext => ext === 'dna'
    ? { octets: toSnapGene(S), ext: 'dna' }
    : { texte: toGenBank(S), ext: 'gb' };

  // L'historique du document : ce qui a été fait au plasmide, dans l'ordre. L'Atelier le
  // garde en mémoire, cinquante pas au plus, et il disparaît quand on ferme la vue. C'est
  // précisément ce qu'une note du coffre sait garder. trStr traduit l'intitulé par le
  // dictionnaire de l'Atelier, qui connaît ses propres messages.
  // La langue et les panneaux de l'Atelier, pilotés depuis les réglages d'Obsidian : dans
  // un coffre, les réglages d'un plugin ont une fenêtre, et c'est là qu'on les cherche.
  _api.prefs = () => ({ ...PREF });
  // Un réglage de l'Atelier, posé depuis les réglages d'Obsidian. Les suites sont celles
  // que l'Atelier applique lui-même quand on touche le même réglage dans son panneau :
  // la langue rebâtit la coque, une condition de Tm recalcule tous les documents.
  _api.pref = (k, v) => {
    PREF[k] = v;
    prefSave();
    if (k === 'lang') {
      if (v !== 'en') untranslateDOM();
      buildToolbar(); bindShell(); renderAll(); trAll();
      return;
    }
    if (k.startsWith('tm')) { pushTm(); for (const d of DOCS) refresh(d); renderAll(); return }
    if (k === 'accent' || k === 'theme') { applyAppearance(); return }
    renderAll();
  };
  _api.tmPresets = () => Object.entries(TM_PRESETS)
    .map(([cle, [, cond]]) => ({ cle, nom: tmPresetNom(cle), cond }));
  _api.tablesCodons = () => cuTables().map(x => x.name);

  // Les cases cochées dans la colonne des enzymes. Une case décochée vaut faux, pas
  // « rien » : seules les vraies comptent.
  _api.enzymesCochees = () => Object.keys(S.enzPin || {}).filter(k => S.enzPin[k]);
  // Pour le banc : le dictionnaire de l'Atelier et une sélection posée à la main. Une
  // phrase affichée qui est encore une CLÉ française du dictionnaire n'a pas été traduite.
  _api.i18n = () => I18N_EN;
  _api.selectionner = (start, len) => { S.sel = { start, len }; S.selLabel = ''; renderAll() };
  _api.journal = () => (S.hist || []).map(h => ({ quand: h.t, quoi: trStr(h.label) }));

  // La carte, en SVG, telle qu'elle est à l'écran. mapSVG lit le #map rendu : si l'onglet
  // affiché n'est pas la carte, on l'affiche d'abord — c'est ce que fait l'Atelier pour
  // ses propres exports d'image.
  _api.carteSVG = () => {
    if (!showsMap()) { TAB = 'map'; renderViewTabs(); renderView() }
    return mapSVG();
  };

  // Le bloc ```alignement d'une note : le fichier qu'il nomme, son dessin, et son ouverture
  // dans l'outil. corps est le texte du fichier quand le bloc en nomme un.
  _api.alignementFichier = txt => alnBlocLit(txt).fichier;
  _api.alignementHTML = (txt, corps) => alnBlocHTML(alnBlocRes(txt, corps));
  _api.ouvrirAlignement = (txt, corps) => {
    const R = alnBlocRes(txt, corps);
    TS.al_mode = 'multi';
    TS.al_mt = corps ?? alnBlocLit(txt).corps.trim();
    TOOL = 'aln';
    renderTool();
    alnMontre(R);
  };

  _api.ouvrirOctets = (octets, nom) => {
    // Un Atelier de service lit une série : l'import d'un dossier lui passe des milliers
    // de plasmides. Les garder tous ouverts, comme le fait l'Atelier à l'écran où l'on
    // veut ses onglets, coûte deux fois. La mémoire, d'abord. Et surtout la session
    // sauvegardée, réécrite en entier à chaque document ajouté : du travail en n², et un
    // plafond vers 843 plasmides, la session étant abandonnée passé 4,2 Mo. On ne garde
    // donc qu'un document, celui qu'on vient de lire. Personne ne regarde les autres.
    // Et pas de détection d'éléments : elle fouille toute la séquence à chaque fichier,
    // pour proposer une fenêtre que personne ne verra — le service n'a pas d'écran.
    if (_api.service) { DOCS = []; S = null; PREF.reopen = false; PREF.autodetect = false }
    const brut = parseAny(octets, nom, true);
    // GenBank n'a pas de champ « amorce » : elles s'y écrivent comme primer_bind, et le
    // lecteur GenBank les range donc dans les éléments. Au retour, on les remet dans les
    // amorces — sinon enregistrer puis réouvrir viderait l'onglet Amorces, et le fichier
    // ne rendrait plus le plasmide où on l'avait laissé.
    // ponytail: la queue 5′ d'une amorce ne revient pas d'un .gb, GenBank n'ayant pas de
    // place pour elle ; le .dna la garde. Enregistrer en .dna si les queues comptent.
    brut.primers = brut.primers || [];
    brut.features = (brut.features || []).filter(f => {
      if (f.type !== 'primer_bind') return true;
      const plus = region(brut.seq, f.start, f.len) || '';
      const seq = f.dir < 0 ? revcomp(plus) : plus;
      const st = primerStats(seq, f.len);
      brut.primers.push({
        name: f.name, seq, desc: '', start: f.start, len: f.len,
        dir: f.dir < 0 ? -1 : 1, tm: st.tm, show: true,
      });
      return false;
    });
    const d = addDoc(brut);
    autoAnnotate(d);
    return d;
  };
}

// Les valeurs par défaut de l'Atelier pour ce que ses réglages couvrent ici. Recopiées de
// PREFD : le bouton « Rétablir » doit pouvoir remettre d'aplomb même sans vue ouverte.
const PREFS_DEFAUT = {
  lang: 'fr', accent: '', codonTable: 'Homo sapiens', autodetect: true,
  tmMono: 50, tmMg: 0, tmDntp: 0, tmOligo: 250,
};

// La propriété que la commande du catalogue remplit avec les lieux : c'est elle aussi qui
// porte les jeux d'enzymes qu'on se compose, puisqu'un jeu et un lieu disent la même
// chose — « ces enzymes-là, disponibles ».
const CHAMP_LIEUX = 'In_lab';

const REGLAGES = {
  dossiersAmorces: ['Material/Primers'],
  dossierEnzymes: 'Material/Enzymes/Catalogue',
  // Un inventaire par ligne : « dossier > lieu ». Le lieu donne deux propriétés sur la
  // note du catalogue — « At <lieu> », vraie ou fausse, et « <lieu> note », le lien vers la
  // fiche de stock qui existe déjà. Les fiches de stock ne sont NI lues en écriture NI
  // déplacées NI supprimées : elles restent la source de ce qui est dans quel tiroir.
  inventaires: ['Material/Enzymes/Lab > lab'],
  // La Base qui sert de catalogue d'enzymes, la propriété qui y porte les jeux, et le jeu
  // posé sur les cartes. Vide : le dossier et tous les jeux, comme avant.
  baseEnzymes: '',
  champJeu: CHAMP_LIEUX,
  jeu: '',
  champAvant: 'Forward sequence',
  champArriere: 'Reverse sequence',
  champsNote: ['Number', 'Usage', 'Location'],
  // Le dossier où le plasmide ouvert dans l'Atelier devient une note. Il porte le nom du
  // plugin parce que c'est lui qui écrit là : les amorces et les enzymes vont dans les
  // dossiers que le laboratoire a déjà, tandis qu'une note de plasmide n'a pas de place
  // existante dans le coffre. Changez-le si la vôtre en a une.
  dossierPlasmides: 'Plasmidian',
  // Les détenteurs d'un plasmide : le laboratoire, l'institut, un collaborateur. Ils font
  // les colonnes à cocher du tableau d'import, et les valeurs de « Available at » sur la
  // note. Ajouter une colonne depuis le tableau les complète.
  lieuxPlasmides: ['lab'],
};

// Une séquence écrite à la main dans une note : espaces de groupement par codons, espaces
// insécables venues d'un copier-coller, minuscules, U d'ARN. On nettoie tout ça.
// Ce qu'on ne répare PAS : une séquence tronquée par des points de suspension. Elle a l'air
// d'une séquence et n'en est pas une ; la poser sur un plasmide donnerait un faux
// appariement. On la refuse et on dit laquelle.
// Le texte d'une vue de Base : un tableau, filtré sur le dossier et sur les notes, avec
// ses colonnes dans l'ordre et un tri par nom. Les enzymes et les plasmides s'en servent.
const vueBase = (nom, dossier, filtre, colonnes) =>
  `  - type: table\n    name: ${JSON.stringify(nom)}\n    filters:\n      and:\n`
  + `        - file.inFolder("${dossier}")\n        - file.ext == "md"\n`
  + (filtre ? `        - ${filtre}\n` : '')
  + '    order:\n' + colonnes.map(c => `      - ${c}\n`).join('')
  + '    sort:\n      - property: file.name\n        direction: ASC\n';

const SEQ_OK = /^[ACGTURYSWKMBDHVNI]{6,}$/;
function nettoieSeq(brut) {
  const s = String(brut || '').replace(/[\s\u00a0]+/g, '').toUpperCase();
  if (!s) return { seq: '', cause: 'vide' };
  if (/[…]|\.\.\./.test(s)) return { seq: '', cause: 'tronquée dans la note' };
  if (!SEQ_OK.test(s)) return { seq: '', cause: 'pas une séquence d\u2019ADN' };
  return { seq: s.replace(/U/g, 'T'), cause: '' };
}

// macOS écrit « Enzymothèque » avec un e et un accent séparés (Unicode décomposé), alors
// qu'une chaîne tapée dans un réglage est composée. Les deux s'affichent pareil et ne sont
// pas égales : un dossier accentué ne correspondait à rien, sans un mot. Obsidian compose
// ses chemins, donc le problème ne se voit pas dans Obsidian — on compose les deux côtés
// quand même, parce qu'une correspondance vide en silence est le pire des échecs.
// Un lieu est une VALEUR, pas un nom de colonne. « At Institut: true » oblige chaque coffre à
// inventer ses colonnes et rend les notes intransposables d'un laboratoire à l'autre ;
// « Locations: [Institut] » se lit, se filtre et se partage partout.
// « Location » veut déjà dire autre chose dans un coffre de laboratoire — l'endroit où
// se trouve un tube. La propriété qui dit quels laboratoires détiennent l'enzyme porte
// donc son propre nom, en un seul mot pour qu'un filtre de Base puisse l'écrire tel quel.
// « Location » est à vous : où l'enzyme se trouve vraiment, dans vos mots. La commande
// l'écrit vide la première fois et ne la touche plus jamais, comme ce qui est sous le
// trait. C'est la seule propriété générée dont le contenu ne vient pas de REBASE.
const CHAMP_OU = 'Location';
const ouDe = avant => {
  const m = avant && avant.match(new RegExp('^' + CHAMP_OU + ': ?(.*)$', 'm'));
  return m ? m[1] : '';
};
const lieuxDe = avant => {
  const m = avant && avant.match(new RegExp('^' + CHAMP_LIEUX + ':\\n((?:  - .*\\n)*)', 'm'));
  if (!m) return [];
  return m[1].split('\n').filter(Boolean).map(l => {
    const v = l.replace(/^  - /, '').trim();
    try { return JSON.parse(v) } catch { return v }
  });
};
const chemin = s => String(s || '').normalize('NFC');
const dans = (p, dossier) => {
  const a = chemin(p), b = chemin(dossier).replace(/\/+$/, '');
  return a === b || a.startsWith(b + '/');
};

// « Material/Enzymes/Enzymothèque-Institut > Institut » → { dossier, lieu, champ, champLien }
// Une source d'inventaire : un dossier, ou une Base du coffre. La Base est la façon
// d'Obsidian de décrire un ensemble de notes, et elle dit ce qu'un chemin de dossier ne
// peut pas dire — « seulement celles dont Status vaut available » — sans qu'on invente ici
// une syntaxe de filtre : elle se règle dans l'éditeur de Bases.
// « Material/Enzymes/Lab > lab » ou « Enzymes.base#En stock > lab ».
function sourceDe(texte) {
  const source = String(texte || '').trim().replace(/\/+$/, '');
  const [chemin, vue] = source.split('#');
  const base = /\.base$/i.test((chemin || '').trim());
  return { source, base, dossier: base ? '' : source, chemin: (chemin || '').trim(), vue: (vue || '').trim() };
}

function lireInventaires(lignes) {
  const out = [];
  for (const l of lignes || []) {
    const m = String(l).split('>');
    const src = sourceDe(m[0]);
    const lieu = (m[1] || '').trim();
    if (!src.source || !lieu) continue;
    out.push({ ...src, lieu });
  }
  return out;
}

// Les filtres d'une Base, lus tels quels. On ne couvre que les formes simples — un
// dossier, une extension, une propriété comparée ou qui contient une valeur, une propriété
// vraie — et tout le reste est REFUSÉ en le nommant : un filtre à moitié compris
// poserait sur les cartes des enzymes qu'on n'a pas.
function filtreBase(n) {
  if (n == null) return () => true;
  if (typeof n === 'object') {
    for (const cle of ['and', 'or', 'not']) {
      if (!Array.isArray(n[cle])) continue;
      const fs = n[cle].map(filtreBase);
      if (cle === 'and') return (f, fm) => fs.every(g => g(f, fm));
      if (cle === 'or') return (f, fm) => fs.some(g => g(f, fm));
      return (f, fm) => !fs.some(g => g(f, fm));
    }
    throw new Error(`groupe de filtres non compris : ${Object.keys(n).join(', ')}`);
  }
  const s = String(n).trim();
  const val = x => {
    const v = x.trim();
    if (/^".*"$/.test(v) || /^'.*'$/.test(v)) return v.slice(1, -1);
    if (v === 'true') return true;
    if (v === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
    throw new Error(`valeur non comprise : ${v}`);
  };
  const champ = (fm, k) => (k === 'file.name' ? null : fm[k]);
  let m;
  if ((m = s.match(/^file\.inFolder\((.+)\)$/))) { const d = String(val(m[1])); return f => dans(f.path, d) }
  if ((m = s.match(/^file\.ext\s*(==|!=)\s*(.+)$/))) {
    const v = String(val(m[2])), non = m[1] === '!=';
    return f => ((f.extension || f.path.split('.').pop()) === v) !== non;
  }
  if ((m = s.match(/^file\.name\s*(==|!=)\s*(.+)$/))) {
    const v = String(val(m[2])), non = m[1] === '!=';
    return f => (f.basename === v) !== non;
  }
  if ((m = s.match(/^([A-Za-z_][\w .-]*?)\.contains\((.+)\)$/))) {
    const k = m[1].trim(), v = val(m[2]);
    return (f, fm) => [].concat(champ(fm, k) ?? []).some(x => String(x) === String(v));
  }
  if ((m = s.match(/^([A-Za-z_][\w .-]*?)\s*(==|!=)\s*(.+)$/))) {
    const k = m[1].trim(), v = val(m[3]), non = m[2] === '!=';
    return (f, fm) => (String(champ(fm, k)) === String(v)) === !non;
  }
  if ((m = s.match(/^(!?)([A-Za-z_][\w .-]*)$/))) {
    const k = m[2].trim(), non = m[1] === '!';
    return (f, fm) => {
      const v = champ(fm, k);
      const vrai = Array.isArray(v) ? v.length > 0 : v != null && v !== '' && v !== false;
      return vrai !== non;
    };
  }
  throw new Error(`filtre non compris : ${s}`);
}

// Le nom d'une fiche de stock n'est pas celui de REBASE : l'enzymothèque de l'institut écrit
// « AccI (XmiI) », du nom Fermentas suivi de l'isoschizomère. On ne garde que ce qui est
// devant la parenthèse. Mesuré sur les 176 fiches réelles : 176 raccrochées, 0 perdue —
// à condition d'avoir le rang en réserve, parce que quatre d'entre elles (Bme1580I, PspFI,
// SanDI, Tsp509I) ne sont plus en vente.
function nomRebase(brut, connu) {
  const principal = String(brut || '').replace(/\s*\(.*$/, '').trim().toLowerCase();
  return connu.get(principal) || null;
}

// Le compte rendu d'une écriture d'amorces : ce qui a été créé, et ce qui existait déjà,
// avec le numéro et le lieu de la note d'origine. C'est la forme que « Primer import
// warning » a déjà dans le coffre, et le seul moment où on peut dire à l'utilisateur
// qu'une amorce qu'il vient de concevoir est déjà dans un tiroir : une fois la fenêtre
// fermée, plus personne ne relit un avertissement.
// Ce que l'Atelier dit avec un nombre dedans : « Vider la bibliothèque (5) » ne peut pas
// être une entrée de dictionnaire, puisque le 5 change. On réécrit ces phrases-là dans la
// vue quand la langue est l'anglais, faute de quoi elles y restent en français.
const MOTIFS_EN = [
  [/^Extrémités compatibles entre enzymes \((\d+) groupes?\)$/,
    (m, n) => `Compatible ends between enzymes (${n} group${+n > 1 ? 's' : ''})`],
  [/^Ajouter les (\d+) (?:primers|amorces) de ce document$/,
    (m, n) => `Add the ${n} primer${+n > 1 ? 's' : ''} of this document`],
  [/^Vider la bibliothèque \((\d+)\)$/, (m, n) => `Clear the library (${n})`],
  [/^(\d+) amorces affichées sur (\d+)\..*$/,
    (m, a, b) => `${a} primers shown out of ${b}. "Place" looks for an exact match of the 3′ end `
      + 'on the open document, then adds the primer with its site; a primer that anneals in two '
      + 'places is reported.'],
  [/^région trop courte : (\d+) pb pour un produit d’au moins (\d+) pb$/,
    (m, a, b) => `region too short: ${a} bp for a product of at least ${b} bp`],
  [/^Jeu : (.+) \(fourni\)$/, (m, nom) => `Set: ${nom} (supplied)`],
  [/^Les amorces du laboratoire, lues une fois et gardées dans ce navigateur\..*$/,
    () => 'The lab’s primers, read once and kept in this browser. Paste them as your spreadsheet '
      + 'gives them: two columns or more, separated by commas, semicolons or tabs.'],
  // Cette phrase-là est coupée en deux par un <b> : chaque morceau se traduit seul.
  [/^Pour ajouter un marqueur de taille, passez par l’outil$/, () => 'To add a size ladder, use the'],
  [/^, onglet « Enzymes et marqueurs »\.$/, () => ' tool, "Enzymes and ladders" tab.'],
  [/^Jeu$/, () => 'Set'],
  // La barre du bas et les outils : l'Atelier les écrit en dur, avec les positions dedans.
  [/^conçue \((.+)\)$/, (m, x) => `designed (${x})`],
  [/^Sélection :$/, () => 'Selection:'],
  [/^Sélection (.+)$/, (m, x) => `Selection ${x}`],
  [/^Dans la sélection (.+)$/, (m, x) => `In the selection ${x}`],
  [/^Produit contenant la sélection \(± (\d+) pb\)$/, (m, n) => `Product containing the selection (± ${n} bp)`],
  [/^Début de la sélection \((.+)\)$/, (m, x) => `Start of the selection (${x})`],
  [/^Fin de la sélection \((.+)\)$/, (m, x) => `End of the selection (${x})`],
  [/^Autour de la sélection \(± (.+)\)$/, (m, x) => `Around the selection (± ${x})`],
  [/^\+ Élément$/, () => '+ Element'],
  [/^\+ Amorce depuis la sélection$/, () => '+ Primer from the selection'],
  [/^Modifier la séquence$/, () => 'Edit sequence'],
  [/^Mutagenèse…$/, () => 'Mutagenesis…'],
  [/^Couple d’amorces ajouté au document$/, () => 'Primer pair added to the document'],
  [/^Importer : séquences, enzymes, amorces$/, () => 'Import: sequences, enzymes, primers'],
  [/^La sélection traverse l’origine : déplacez d’abord l’origine \(bouton « Origine »\)\.$/,
    () => 'The selection runs through the origin: move the origin first (the "Origin" button).'],
  [/^Aucune amorce dans ce document\..*$/,
    () => 'No primer in this document. Those of a SnapGene file show up here; the Gibson, PCR and '
      + 'Mutagenesis tools add some.'],
  [/^Aucun ORF à cette longueur minimale\.$/, () => 'No ORF at this minimum length.'],
  // Des boutons que l'Atelier n'a pas traduits et qui ne portent pas d'accent : ils
  // passaient inaperçus.
  [/^Traduire$/, () => 'Translate'],
  [/^Colorer$/, () => 'Color'],
  [/^Effacer$/, () => 'Clear'],
  [/^Exporter \(CSV\)$/, () => 'Export (CSV)'],
  [/^Poser$/, () => 'Place'],
  [/^(\d+) amorces du coffre posées$/, (m, n) => `${n} vault primers placed`],
  [/^Amorce « (.+) » posée$/, (m, n) => `Primer “${n}” placed`],
  // Fiche d'enzyme et fiche d'amorce, au survol.
  [/^Site à (.+) dans cette séquence et points de coupure$/, (m, x) => `Site at ${x} in this sequence, and cut points`],
  [/^([\d  ]+) sites? dans cette séquence : coupure après (.+)$/,
    (m, n, x) => `${n} site${parseInt(n.replace(/\D/g, ''), 10) > 1 ? 's' : ''} in this sequence: cut after ${x}`],
  [/^Fréquence attendue au hasard : 1 site toutes les (.+)$/, (m, x) => `Expected frequency at random: 1 site every ${x}`],
  [/^Isoschizomères \(même site, même coupure\) : (.+)$/, (m, x) => `Isoschizomers (same site, same cut): ${x}`],
  [/^Même site, coupure différente : (.+)$/, (m, x) => `Same site, different cut: ${x}`],
  [/^Extrémités compatibles, ligation possible avec : (.+)$/, (m, x) => `Compatible ends, ligation possible with: ${x}`],
  [/^([\d  ]+) bases? non appariées? (?:sur|of) la matrice(.*)$/,
    (m, n, q) => `${n} unpaired base${parseInt(n.replace(/\D/g, ''), 10) > 1 ? 's' : ''} on the template${q}`],
  [/^ajouté depuis « (.+) »$/, (m, d) => `added from “${d}”`],

  // L'Atelier remplace des mots isolés dans les phrases à nombre : « 1 élément ajouté à la
  // bibliothèque » lui ressort à moitié traduit. On réécrit les deux formes.
  [/^(\d+) (?:éléments? ajoutés? à|features? ajoutés? to) la bibliothèque$/,
    (m, n) => `${n} feature${+n > 1 ? 's' : ''} added to the library`],

  [/^· Sélection :$/, () => '· Selection:'],
  [/^Sens de « (.+) » modifié$/, (m, x) => `Strand of “${x}” changed`],
  [/^« (.+) » (masqué|affiché)$/, (m, x, e) => `“${x}” ${e === 'masqué' ? 'hidden' : 'shown'}`],
  [/^Éléments reconnus dans « (.+) »$/, (m, d) => `Features recognised in “${d}”`],
  [/^La base de signatures intégrée au fichier a retrouvé (\d+) éléments? \(séquence exacte, 15 (?:pb|bp) au moins, sur les deux brins\)\. Cochez ceux à insérer comme éléments du document\.$/,
    (m, n) => `The signature database built into the file found ${n} feature${+n > 1 ? 's' : ''} `
      + '(exact sequence, 15 bp at least, on both strands). Tick those to insert as features of the document.'],
  [/^Insérer la sélection \((\d+)\)$/, (m, n) => `Insert the selection (${n})`],
  [/^Sur la matrice \(brin \+, 5′→3′\) : bases non appariées en rouge$/,
    () => 'On the template (+ strand, 5′→3′): unpaired bases in red'],
  [/^Sur la matrice \(brin −, lu 3′→5′\) : bases non appariées en rouge$/,
    () => 'On the template (− strand, read 3′→5′): unpaired bases in red'],
  [/^Appariement parfait sur le site de (.+)\.$/, (m, x) => `Perfect match on the site of ${x}.`],
  [/^Appariement parfait sur le site de (.+), queue 5′ de (\d+) nt\.$/,
    (m, x, q) => `Perfect match on the site of ${x}, 5′ tail of ${q} nt.`],
  [/^(\d+) bases? non appariées? sur le site de (.+?)(?:, queue 5′ de (\d+) nt)?\.$/,
    (m, n, x, q) => `${n} unpaired base${+n > 1 ? 's' : ''} on the site of ${x}`
      + (q ? `, 5′ tail of ${q} nt` : '') + '.'],
  [/^Amorce (\s+)([ACGTacgtn-]+)\nMatrice (\S+)$/, (m, e, a, t) => `Primer${e}${a}\nTemplate ${t}`],

  [/^Écarts au code standard : (.+)$/, (m, x) => `Departures from the standard code: ${x}`],
  [/^Écarts au code standard :$/, () => 'Departures from the standard code:'],
  [/^Le nombre gris après chaque codon est son comptage dans (.+) \((.+) codons\)\.$/,
    (m, ou, n) => `The grey number after each codon is its count in ${ou} (${n} codons).`],
  [/^(\d+) amorces? affichées? sur (\d+)\..*$/,
    (m, a, b) => `${a} primers shown out of ${b}. “Place” looks for an exact match of the 3′ end `
      + 'on the open document, then adds the primer with its site; a primer that anneals in two '
      + 'places is reported.'],

  [/^Aucune région semblable à « (.+) » \((.+)\) dans les documents cochés, à ce score minimal\.$/,
    (m, q, n) => `No region similar to “${q}” (${n}) in the ticked documents, at this minimum score.`],

  [/^Aucune amorce ne correspond à « (.+) »\.$/, (m, q) => `No primer matches “${q}”.`],
  [/^Aucun protospacer (.+) ne répond à ces critères dans cette région\.$/,
    (m, pam) => `No ${pam} protospacer meets these criteria in this region.`],
  [/^Aucun protospacer (.+) ne répond à ces critères dans cette région \((\d+) trouvés avant filtrage\)\.$/,
    (m, pam, n) => `No ${pam} protospacer meets these criteria in this region (${n} found before filtering).`],
  [/^Prendre la sélection (.+) comme zone de ce fragment$/, (m, z) => `Take selection ${z} as the region of this fragment`],
  [/^Prendre la sélection (.+)$/, (m, z) => `Take selection ${z}`],
  [/^Séquence de (.+), zone (.+) à (.+) ; glisser pour choisir la zone à la base près$/,
    (m, d, a, b) => `Sequence of ${d}, region ${a} to ${b}; drag to choose the region to the base`],
  [/^Séquence de (.+), zone (.+) à (.+)$/, (m, d, a, b) => `Sequence of ${d}, region ${a} to ${b}`],

  // Les étiquettes qui portent un nom ou un numéro : elles ne peuvent pas être au
  // dictionnaire, puisque ce qu'elles nomment change.
  [/^Afficher (?!(?:la |le |les |l’|une |un |des |du |de |ce |cet |cette |tous |toutes |toute |sur |dans |à |au |aux ))(.+)$/, (m, x) => `Show ${x}`],
  [/^Retirer (?!(?:la |le |les |l’|une |un |des |du |de |ce |cet |cette |tous |toutes |toute |sur |dans |à |au |aux ))(.+)$/, (m, x) => `Remove ${x}`],
  [/^Modifier (?!(?:la |le |les |l’|une |un |des |du |de |ce |cet |cette |tous |toutes |toute |sur |dans |à |au |aux ))(.+)$/, (m, x) => `Edit ${x}`],
  [/^Insérer (?!(?:la |le |les |l’|une |un |des |du |de |ce |cet |cette |tous |toutes |toute |sur |dans |à |au |aux ))(.+)$/, (m, x) => `Insert ${x}`],
  [/^Document, piste (\d+)$/, (m, n) => `Document, lane ${n}`],
  [/^Contenu, piste (\d+)$/, (m, n) => `Content, lane ${n}`],
  [/^Enzymes, piste (\d+)$/, (m, n) => `Enzymes, lane ${n}`],
  [/^Amorce (\d+)$/, (m, n) => `Primer ${n}`],
  [/^Plasmide donneur, fragment (\d+)$/, (m, n) => `Donor plasmid, fragment ${n}`],
  [/^Première base, fragment (\d+)$/, (m, n) => `First base, fragment ${n}`],
  [/^Dernière base, fragment (\d+)$/, (m, n) => `Last base, fragment ${n}`],
  [/^Région, partie (\d+)$/, (m, n) => `Region, part ${n}`],
  [/^Retirer la partie (\d+)$/, (m, n) => `Remove part ${n}`],
  [/^Extrémité de la jonction (\d+)$/, (m, n) => `End of junction ${n}`],
  [/^Rétablir \((.+)\)$/, (m, k) => `Redo (${k})`],
  [/^Couper la sélection \((.+)\)$/, (m, k) => `Cut the selection (${k})`],
  [/^Copier la sélection \((.+)\)$/, (m, k) => `Copy the selection (${k})`],
  [/^Copier la séquence sélectionnée \((.+)\)$/, (m, k) => `Copy the selected sequence (${k})`],
  [/^Effacer la sélection \(Échap\)$/, () => 'Clear the selection (Esc)'],
  [/^Annuler \((.+)\)$/, (m, k) => `Undo (${k})`],
  [/^Carte \((.+)\)$/, (m, k) => `Map (${k})`],
  [/^Séquence \((.+)\)$/, (m, k) => `Sequence (${k})`],
  [/^Carte \+ séquence \((.+)\)$/, (m, k) => `Map + sequence (${k})`],
  [/^Éléments \((.+)\)$/, (m, k) => `Features (${k})`],
  [/^Amorces \((.+)\)$/, (m, k) => `Primers (${k})`],
  [/^Aucun couple ne respecte ces critères \((\d+) amorces sens et (\d+) antisens retenues\)\. Élargissez la plage de Tm, la taille du produit ou la région\.$/,
    (m, a, b) => `No pair meets these criteria (${a} sense and ${b} antisense primers kept). Widen the Tm range, the product size or the region.`],

  // Les messages passagers de la bibliothèque d'amorces : l'Atelier n'en a aucune
  // traduction, et le banc ne les voit pas puisqu'ils s'effacent. Relevés dans
  // interface/150-actions.js, cas « pr-* ».
  [/^Aucune amorce reconnue\..*$/,
    () => 'No primer recognised. One per line: a name and a sequence, separated by a comma, '
      + 'a semicolon or a tab.'],
  [/^(\d+) amorces? ajoutées?((?: · \d+ déjà connues?)?)((?: · \d+ lignes? écartées? : .*)?)$/,
    (m, n, deja, ecart) => `${n} primer${+n > 1 ? 's' : ''} added`
      + deja.replace(/ (\d+) déjà connues?/, ' $1 already known')
      + ecart.replace(/ (\d+) lignes? écartées? :/, (x, k) => ` ${k} line${+k > 1 ? 's' : ''} skipped:`)],
  [/^Ce document n’a pas d’amorce\.$/, () => 'This document has no primer.'],
  [/^Ces amorces sont déjà dans la bibliothèque\.$/, () => 'These primers are already in the library.'],
  [/^« (.+) » ne s’hybride nulle part sur « (.+) » : il faut 15 bases exactes côté 3′\.$/,
    (m, a, d) => `“${a}” anneals nowhere on “${d}”: 15 exact bases are needed at the 3′ end.`],
  [/^« (.+) » est déjà posée ici\.$/, (m, a) => `“${a}” is already placed here.`],
  [/^« (.+) » posée en (.+), mais elle s’hybride à (\d+) endroits : la PCR donnera plusieurs produits\.$/,
    (m, a, x, n) => `“${a}” placed at ${x}, but it anneals at ${n} sites: the PCR will give several products.`],
  [/^« (.+) » retirée de la bibliothèque$/, (m, a) => `“${a}” removed from the library`],
  [/^Bibliothèque d’amorces vidée$/, () => 'Primer library cleared'],
];

// Les attributs qui s'affichent ou se lisent à voix haute.
const ATTRS_TRAD = ['title', 'aria-label', 'placeholder', 'data-tip'];

// Des morceaux qui vivent au milieu d'une phrase déjà anglaise : on les remplace sur place.
const BOUTS_EN = [
  [/bord de la sélection/g, 'selection edge'],
  // « pb » est l'abréviation française ; en anglais c'est « bp », et elle est partout.
  [/(\d)\u00a0pb\b/g, '$1 bp'],
  [/\bpb\b/g, 'bp'],
  // Les descriptions d'amorces sont fabriquées à l'ouverture de la vue et gardées par
  // l'Atelier : changer de langue ne les refabrique pas, on les réécrit sur place.
  [/\bsens \+/g, '+ strand'],
  [/\bsens −/g, '− strand'],
  // Un bout de phrase que l'Atelier laisse en français dans un avis déjà anglais.
  [/ Génome à choisir sur leur page\./g, ' Genome to be chosen on their page.'],
  [/\(le plus proche de (\S+) chez eux\)/g, '(the closest to $1 in their list)'],
  [/\bsélection (\d)/g, 'selection $1'],
  [/\bTm hybridée\b/g, 'Annealing Tm'],
  [/non palindromique \(lu sur les deux brins\)/g, 'not palindromic (read on both strands)'],
  [/ · importée/g, ' · imported'],
  [/Extrémités (5|3)′ sortantes/g, '$1′ overhangs'],
  [/Extrémités franches/g, 'Blunt ends'],
  [/ · type IIS : coupe en dehors du site, utile pour le Golden Gate/g,
    ' · type IIS: cuts outside its site, useful for Golden Gate'],
  [/^Pince GC /gm, 'GC clamp '],
  [/ · épingle /g, ' · hairpin '],
  [/ · dimère 3′ /g, ' · 3′ dimer '],
  [/ · auto-dimère /g, ' · self-dimer '],
  [/ · queue 5′ de /g, ' · 5′ tail of '],
  [/^Masse /gm, 'Mass '],
  [/Épingle la plus longue/g, 'Longest hairpin'],
  [/Dimère par l’extrémité 3′/g, 'Dimer through the 3′ end'],
  [/Auto-dimère le plus long/g, 'Longest self-dimer'],
  [/ : aucun appariement de (\d) nt ou plus\./g, ': no pairing of $1 nt or more.'],
  // Le dimère par l'extrémité 3′ colle ses deux phrases dans un seul nœud : ce sont donc
  // des bouts de ligne, pas des entrées de dictionnaire.
  [/Le brin se replie sur lui-même ; les bases reliées par \| s’apparient, la boucle est à droite\./g,
    'The strand folds back on itself; bases joined by | pair up, the loop is on the right.'],
  [/Deux copies de l’amorce s’apparient tête-bêche ; les bases reliées par \| s’apparient\./g,
    'Two copies of the primer pair head to tail; bases joined by | pair up.'],
  [/Une extrémité 3′ appariée peut être allongée par la polymérase \(dimères d’amorces\)\./g,
    'A paired 3′ end can be extended by the polymerase (primer dimers).'],
  // Le mélange réactionnel, copié en bloc : des lignes montées une à une par l'Atelier.
  [/^Mélange (PCR|Digestion|Ligature) — /gm, (x, k) => `${k === 'Digestion' ? 'Digest' : k === 'Ligature' ? 'Ligation' : 'PCR'} mix — `],
  [/^(\S+) réactions?, excédent /gm, (x, n) => `${n} reaction${+n > 1 ? 's' : ''}, excess `],
  [/^Volume par tube : /gm, 'Volume per tube: '],
  [/\(protocole constructeur /g, '(manufacturer protocol '],
  [/^Total préparé : /gm, 'Total prepared: '],
  [/^Matrice\b/gm, 'Template'],
  [/^Eau\b/gm, 'Water'],
  [/^Tampon (\d+X)/gm, 'Buffer $1'],
  [/^Vecteur \+ insert/gm, 'Vector + insert'],
  [/1–100 ng d’ADN/g, '1–100 ng of DNA'],
  [/jusqu’(?:à|to) 1 µg/g, 'up to 1 µg'],
  [/50 ng de vecteur, insert 3:1/g, '50 ng of vector, insert 3:1'],
  [/^Amorce ([FR]) /gm, 'Primer $1 '],
  [/^ADN\b/gm, 'DNA'],
  [/1 pg–10 ng de plasmide, ou 50–250 ng d’ADN génomique/g, '1 pg–10 ng of plasmid, or 50–250 ng of genomic DNA'],
  [/\bexcédent\b/g, 'excess'],
  // Le nom que l'Atelier donne à une séquence collée pour la recherche.
  [/\brequête\b/g, 'query'],
];

// Nommer le jeu qu'on vient de composer sur la carte : le nom s'écrit dans les notes des
// enzymes, donc il survit au navigateur et se repartage avec le coffre.
class DemandeNom extends obsidian.Modal {
  constructor(app, titre, suite) { super(app); this.titre = titre; this.suite = suite }

  onOpen() {
    const { contentEl } = this;
    contentEl.createEl('h3', { text: this.titre });
    const champ = contentEl.createEl('input', { type: 'text' });
    champ.placeholder = t('Nom du jeu');
    const valide = () => { const v = champ.value.trim(); if (!v) return; this.close(); this.suite(v) };
    champ.onkeydown = e => { if (e.key === 'Enter') valide() };
    const b = contentEl.createEl('button', { text: t('Nommer ce jeu') });
    b.onclick = valide;
    champ.focus();
  }

  onClose() { this.contentEl.empty() }
}

// Une question avant d'écrire dans les notes : ce qui touche le coffre se confirme.
class Confirme extends obsidian.Modal {
  constructor(app, titre, texte, bouton, suite) {
    super(app); this.titre = titre; this.texte = texte; this.bouton = bouton; this.suite = suite;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.createEl('h3', { text: this.titre });
    for (const l of [].concat(this.texte)) contentEl.createEl('p', { text: l });
    const b = contentEl.createEl('button', { text: this.bouton, cls: 'mod-warning' });
    b.onclick = () => { this.close(); this.suite() };
  }

  onClose() { this.contentEl.empty() }
}

// Les amorces du coffre retrouvées sur le plasmide qu'on vient d'ouvrir. L'Atelier propose
// déjà les éléments connus à l'ouverture d'un fichier ; cette fenêtre-ci est la même offre
// pour les amorces du laboratoire, que seul le coffre connaît. Rien n'est posé sans clic :
// une amorce qui s'hybride n'est pas forcément celle qu'on a utilisée.
// Le tableau d'import : une ligne par plasmide, une colonne à cocher par détenteur — le
// laboratoire, l'institut, un collaborateur — et une case « de qui il vient ». Cocher va
// plus vite que taper, et la liste des détenteurs ne se retape pas à chaque fois : elle
// vient des réglages, complétée par ce que les notes du coffre portent déjà. La ligne de
// tête coche ou décoche une colonne entière.
// Les fichiers qui ont déjà une note sont dits tels, et ce qu'elle porte n'est jamais
// remplacé — le tableau ne sert qu'à remplir les vides.
class ImportPlasmides extends obsidian.Modal {
  constructor(app, plugin, fichiers, dejaNotes, suite) {
    super(app);
    this.plugin = plugin;
    this.fichiers = fichiers;
    this.dejaNotes = dejaNotes;
    this.suite = suite;
    this.lieux = plugin.lieuxConnus();
    // Une case par couple (fichier, lieu), plus la provenance : c'est tout l'état.
    this.coches = new Map(fichiers.map(f => [f.path, new Set()]));
    this.venuDe = new Map(fichiers.map(f => [f.path, '']));
    this.mainMise = new Set();
    this.pris = plugin.codesPris();
    this.codes = new Map();
    this.calculerCodes();
  }

  // Le numéro que recevra chaque plasmide, recalculé dès qu'une case « lab » change. Seuls
  // les plasmides du laboratoire en reçoivent un, c'est son catalogue. Et un plasmide dont
  // le coffre porte déjà le nom n'en reçoit pas non plus : il en a un quelque part, et en
  // donner un deuxième ferait deux numéros pour un seul tube.
  calculerCodes() {
    let suite = Math.max(0, ...this.pris.lab);
    this.codes.clear();
    for (const f of this.fichiers) {
      const neuf = this.coches.get(f.path).has('lab')
        && !this.pris.noms.has(f.basename.toLowerCase());
      this.codes.set(f.path, neuf ? String(++suite) : '');
    }
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.createEl('h3', { text: t('Importer {} plasmide(s)', this.fichiers.length) });
    contentEl.createEl('p', { cls: 'setting-item-description', text:
      t('Chaque fichier recevra sa note et sa carte, à côté de lui. Cochez où l’on peut obtenir le plasmide ; la ligne du haut coche toute une colonne. Une note qui porte déjà ces champs les garde.') });
    // La largeur se pose sur la fenêtre, pas sur son contenu : c'est elle qui coupe.
    this.modalEl.addClass('plasmidian-import');
    this.table = contentEl.createEl('div', { cls: 'plasmidian-grille' });
    this.dessiner();

    const barre = contentEl.createEl('div');
    barre.style.marginTop = '1em';
    const aller = barre.createEl('button', { text: t('Écrire les notes'), cls: 'mod-cta' });
    aller.onclick = () => {
      const sortie = new Map();
      for (const f of this.fichiers) {
        sortie.set(f.path, {
          // L'ordre des colonnes, pas celui des clics : deux notes se comparent alors.
          disponibleA: this.lieux.filter(l => this.coches.get(f.path).has(l)),
          provenance: (this.venuDe.get(f.path) || '').trim(),
          code: this.codes.get(f.path) || '',
        });
      }
      this.close();
      this.suite(sortie);
    };
    const rien = barre.createEl('button', { text: t('Ignorer') });
    rien.onclick = () => this.close();
  }

  // Redessiné en entier quand une colonne s'ajoute : les cases cochées vivent dans
  // this.coches, pas dans le DOM, donc rien n'est perdu.
  dessiner() {
    this.table.empty();
    this.cellules = [];
    const table = this.table.createEl('table');
    const tete = table.createEl('thead').createEl('tr');
    tete.createEl('th', { text: t('Fichier') });
    tete.createEl('th', { text: 'Code', cls: 'ou' });
    tete.createEl('th', { text: 'Origin' });
    for (const c of this.lieux) tete.createEl('th', { text: c, cls: 'ou' });
    // Une colonne de plus : un détenteur que les réglages ne connaissaient pas encore.
    const plus = tete.createEl('th', { cls: 'ou' }).createEl('button', { text: '+' });
    plus.setAttribute('aria-label', t('Ajouter un détenteur'));
    plus.onclick = () => new NomDuLieu(this.app, nom => {
      if (!nom || this.lieux.includes(nom)) return;
      this.lieux.push(nom);
      this.plugin.ajouterLieu(nom);
      this.dessiner();
    }).open();

    // La ligne du haut : une case par colonne, qui coche ou décoche tout le monde.
    const haut = table.createEl('tbody').createEl('tr');
    haut.createEl('td', { text: t('Pour tous') }).style.fontWeight = '600';
    haut.createEl('td', { cls: 'ou' });
    const quiTous = haut.createEl('td').createEl('input', { type: 'text' });
    quiTous.placeholder = t('Remplir toutes les lignes');
    quiTous.oninput = () => {
      for (const f of this.fichiers) if (!this.mainMise.has(f.path)) this.venuDe.set(f.path, quiTous.value);
      this.rafraichirProvenance();
    };
    for (const lieu of this.lieux) {
      const c = haut.createEl('td', { cls: 'ou' }).createEl('input', { type: 'checkbox' });
      c.onchange = () => {
        for (const f of this.fichiers) {
          c.checked ? this.coches.get(f.path).add(lieu) : this.coches.get(f.path).delete(lieu);
        }
        this.rafraichirCases();
        this.rafraichirCodes();
      };
    }

    const corps = table.createEl('tbody');
    this.cases = [];
    this.champsQui = [];
    for (const f of this.fichiers) {
      const tr = corps.createEl('tr');
      const nom = tr.createEl('td');
      nom.createEl('span', { text: f.name });
      if (this.dejaNotes.has(f.path)) {
        nom.createEl('div', { cls: 'setting-item-description', text: t('déjà une note') });
      }
      const num = tr.createEl('td', { cls: 'ou code' });
      num.createEl('span', { text: this.codes.get(f.path) || '—' });
      this.cellules = this.cellules || [];
      this.cellules.push([f.path, num]);
      const qui = tr.createEl('td').createEl('input', { type: 'text' });
      qui.value = this.venuDe.get(f.path) || '';
      qui.oninput = () => { this.mainMise.add(f.path); this.venuDe.set(f.path, qui.value) };
      this.champsQui.push([f.path, qui]);
      for (const lieu of this.lieux) {
        const c = tr.createEl('td', { cls: 'ou' }).createEl('input', { type: 'checkbox' });
        c.checked = this.coches.get(f.path).has(lieu);
        c.onchange = () => {
          c.checked ? this.coches.get(f.path).add(lieu) : this.coches.get(f.path).delete(lieu);
          this.rafraichirCodes();
        };
        this.cases.push([f.path, lieu, c]);
      }
    }
  }

  rafraichirCodes() {
    this.calculerCodes();
    for (const [chemin, cellule] of this.cellules || []) {
      const n = this.codes.get(chemin);
      cellule.querySelector('span').textContent = n || '—';
      const connu = this.pris.noms.has(
        chemin.split('/').pop().replace(/\.[^.]+$/, '').toLowerCase());
      cellule.title = n ? ''
        : connu ? t('Le coffre connaît déjà ce plasmide : il a son numéro.')
                : t('Le numéro est celui du catalogue du laboratoire : cochez « lab » pour en donner un.');
    }
  }

  rafraichirCases() {
    for (const [chemin, lieu, c] of this.cases) c.checked = this.coches.get(chemin).has(lieu);
  }

  rafraichirProvenance() {
    for (const [chemin, e] of this.champsQui) e.value = this.venuDe.get(chemin) || '';
  }

  onClose() { this.contentEl.empty() }
}

// Le nom d'un détenteur qu'on ajoute : une seule question, une seule réponse.
class NomDuLieu extends obsidian.Modal {
  constructor(app, suite) { super(app); this.suite = suite }

  onOpen() {
    const { contentEl } = this;
    contentEl.createEl('h3', { text: t('Ajouter un détenteur') });
    const champ = contentEl.createEl('input', { type: 'text' });
    champ.style.width = '100%';
    champ.placeholder = t('Addgene, un collaborateur, une plateforme…');
    const valider = () => { const v = champ.value.trim(); this.close(); if (v) this.suite(v) };
    champ.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); valider() } };
    const barre = contentEl.createEl('div');
    barre.style.marginTop = '1em';
    barre.createEl('button', { text: t('Ajouter'), cls: 'mod-cta' }).onclick = valider;
    barre.createEl('button', { text: t('Ignorer') }).onclick = () => this.close();
    champ.focus();
  }

  onClose() { this.contentEl.empty() }
}

class AmorcesReconnues extends obsidian.Modal {
  constructor(app, vue, liste) { super(app); this.vue = vue; this.liste = liste; this.cochees = new Set(liste.keys()) }

  onOpen() {
    const { contentEl } = this, doc = this.vue.api.plasmide?.() || {};
    contentEl.createEl('h3', { text: t('Amorces du coffre retrouvées dans « {} »', doc.nom || '?') });
    contentEl.createEl('p', { text: t('{} amorce(s) de la bibliothèque s’hybrident sur ce plasmide et n’y sont pas encore. Cochez celles à poser : elles entrent dans l’onglet Amorces avec leur position.', this.liste.length) });
    const table = contentEl.createEl('table');
    table.style.width = '100%';
    const tete = table.createEl('thead').createEl('tr');
    for (const c of ['', t('Amorce'), t('Position'), t('Brin'), t('Note')]) tete.createEl('th', { text: c });
    const corps = table.createEl('tbody');
    this.liste.forEach((a, i) => {
      const tr = corps.createEl('tr');
      const cc = tr.createEl('td').createEl('input', { type: 'checkbox' });
      cc.checked = true;
      cc.onchange = () => { cc.checked ? this.cochees.add(i) : this.cochees.delete(i); maj() };
      tr.createEl('td', { text: a.nom });
      tr.createEl('td', { text: a.ou + (a.sites > 1 ? ' · ' + t('{} sites', a.sites) : '') });
      tr.createEl('td', { text: a.sens > 0 ? '+' : '−' });
      // La note du coffre d'où l'amorce vient : c'est ce qui distingue cette fenêtre de la
      // bibliothèque de l'Atelier, et ce qu'on veut relire avant de poser.
      const td = tr.createEl('td');
      if (a.note) {
        const lien = td.createEl('a', { text: a.note.split('/').pop().replace(/\.md$/, ''), href: '#' });
        lien.onclick = e => { e.preventDefault(); this.app.workspace.openLinkText(a.note, '', 'tab') };
      } else td.setText(a.desc || '');
    });
    const barre = contentEl.createEl('div');
    barre.style.marginTop = '1em';
    const poser = barre.createEl('button', { text: '', cls: 'mod-cta' });
    const maj = () => { poser.setText(t('Poser la sélection ({})', this.cochees.size)); poser.disabled = !this.cochees.size };
    maj();
    poser.onclick = () => {
      const pris = this.liste.filter((_, i) => this.cochees.has(i));
      this.close();
      this.vue.api.poserAmorces(pris);
    };
    const rien = barre.createEl('button', { text: t('Ignorer') });
    rien.onclick = () => this.close();
  }

  onClose() { this.contentEl.empty() }
}

class BilanAmorces extends obsidian.Modal {
  constructor(app, bilan, plasmide) { super(app); this.bilan = bilan; this.plasmide = plasmide }

  onOpen() {
    const { contentEl } = this, b = this.bilan;
    contentEl.createEl('h3', { text: t('Amorces écrites dans le coffre') });
    const lien = (parent, chemin, texte) => {
      const a = parent.createEl('a', { text: texte, href: '#' });
      a.onclick = e => { e.preventDefault(); this.close(); this.app.workspace.openLinkText(chemin, '', 'tab') };
      return a;
    };
    if (this.plasmide) {
      const p = contentEl.createEl('p');
      lien(p, this.plasmide, this.plasmide.split('/').pop().replace(/\.md$/, ''));
    }
    if (b.creees.length) {
      contentEl.createEl('h4', { text: t('Créées ({})', b.creees.length) });
      const ul = contentEl.createEl('ul');
      for (const c of b.creees) lien(ul.createEl('li'), c.note, `${c.name} — ${c.desc}`);
    }
    if (b.deja.length) {
      contentEl.createEl('h4', { text: t('Déjà dans le coffre, aucune note créée ({})', b.deja.length) });
      const ul = contentEl.createEl('ul');
      for (const d of b.deja) {
        const li = ul.createEl('li');
        li.append(`${d.nom} → `);
        lien(li, d.chemin, t('déjà présente sous {} (Number {}, Location : {})',
          d.note, d.num || '—', d.lieu || t('non renseigné')));
      }
      contentEl.createEl('p', { cls: 'mod-warning', text:
        t('Une amorce déjà commandée ne se recommande pas : le doublon est jugé sur la séquence, '
          + 'comme le fait l’import depuis un CSV.') });
    }
  }

  onClose() { this.contentEl.empty() }
}

class VueAtelier extends obsidian.FileView {
  allowNoFile = true;
  navigation = true;

  constructor(feuille, plugin) { super(feuille); this.plugin = plugin }

  getViewType() { return TYPE }
  getIcon() { return 'dna' }
  getDisplayText() { return this.file ? this.file.basename : 'Plasmidian' }

  async onOpen() {
    const hote = this.contentEl.createDiv({ cls: 'plasmidian-hote' });
    hote.tabIndex = -1;                 // sans ça le clavier n'atteint jamais la vue
    const racine = hote.attachShadow({ mode: 'open' });
    const feuilleStyle = document.createElement('style');
    feuilleStyle.textContent = CSS_ATELIER;
    racine.appendChild(feuilleStyle);
    const corps = document.createElement('div');
    corps.className = 'corps';
    corps.innerHTML = CORPS_ATELIER;
    racine.appendChild(corps);

    this.hote = hote;
    this.racine = racine;
    this.api = {};
    // Lu une seule fois, à l'ouverture de la vue : c'est aussi la seule fois où
    // l'application le regarde (voir _api.ajouterAmorces).
    // Les Bases d'abord : elles disent quelles fiches comptent, et leur lecture est
    // asynchrone. Les listes servies au pont en dépendent.
    await this.plugin.chargeBases();
    const coffre = this.plugin.listesDuCoffre();
    // L'application démarre au bout de son propre code (prefLoad, bindShell, renderAll…),
    // donc le DOM doit déjà être en place : il l'est.
    demarrerAtelier(hote, racine, corps, document, this.api, coffre, window.localStorage);

    this.suivreTheme();
    this.menuDocuments();
    this.decorer();
    hote.addEventListener('pointerdown', () => hote.focus({ preventScroll: true }));
    hote.focus({ preventScroll: true });
  }

  // Un bouton dans l'en-tête de la vue, à la place de la barre d'onglets masquée. Il ne
  // sert qu'à partir du moment où l'Atelier a fabriqué quelque chose, donc il reste caché
  // tant qu'il n'y a qu'un document.
  menuDocuments() {
    const bouton = this.addAction('layers', 'Documents de cette vue', e => {
      const menu = new obsidian.Menu();
      for (const d of this.api.documents()) {
        menu.addItem(i => i.setTitle(`${d.nom} · ${d.pb} pb`).setChecked(d.actif)
          .onClick(() => { this.api.activer(d.id); this.majMenu() }));
      }
      menu.showAtMouseEvent(e);
    });
    this.boutonDocs = bouton;
    this.api.surDocument = (doc, n) => {
      this.majMenu();
      if (n > 1) new obsidian.Notice(t('« {} » ajouté à cette vue', doc.name));
    };
    this.majMenu();
  }

  majMenu() {
    const n = this.api.documents?.().length || 0;
    this.boutonDocs?.toggleClass?.('is-hidden', n < 2);
    if (this.boutonDocs) this.boutonDocs.style.display = n < 2 ? 'none' : '';
  }

  // Le lien retour vers la note. L'Atelier dessine sa bibliothèque d'amorces lui-même et
  // ne sait rien du coffre : on ajoute le lien après coup, sur les lignes qu'on reconnaît
  // à leur bouton « Poser » (data-pri = le rang dans la bibliothèque). Si le tableau change
  // de forme un jour, le lien disparaît et rien d'autre ne casse.
  decorer() {
    // Chacune pour soi : une décoration qui échoue ne doit pas empêcher les suivantes —
    // c'est comme ça que la traduction de la barre du bas s'est retrouvée à ne pas passer.
    const poser = () => {
      for (const f of [this.lienNotes, this.lienEnzymes, this.sourceEnzymes, this.boutonJeu,
                       this.boutonCoffre, this.boutonCochees, this.boutonEnregistrer,
                       this.traduireVue]) {
        try { f.call(this) } catch (e) { console.error('Plasmidian :', f.name, e) }
      }
    };
    poser();
    this.detourneEngrenage();
    const mo = new MutationObserver(poser);
    mo.observe(this.racine, { childList: true, subtree: true });
    this.register(() => mo.disconnect());
  }

  // L'engrenage de l'Atelier ouvrait un panneau coulissant à droite. Dans Obsidian, les
  // réglages d'un plugin ont leur fenêtre : on l'ouvre à la place, et cette fenêtre garde
  // un bouton vers le panneau de l'Atelier pour ce qui n'y a pas été repris. En capture,
  // avant la délégation de l'Atelier. Si l'API de réglages d'Obsidian change de forme, on
  // n'intercepte rien et le panneau d'origine reprend la main.
  detourneEngrenage() {
    if (!this.app.setting || typeof this.app.setting.openTabById !== 'function') return;
    this.racine.addEventListener('click', e => {
      if (!e.target.closest?.('[data-tool="prefs"]')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.plugin.ouvrirReglages();
    }, true);
  }

  // Chaque enzyme de la liste mène à sa fiche du coffre : c'est ce que l'Atelier seul ne
  // pouvait pas faire, et la raison d'avoir mis le catalogue dans le coffre. La carte des
  // noms est lue une fois par vue — les notes d'enzymes ne bougent pas en cours de route,
  // et un parcours du coffre à chaque redessin du tableau coûterait cher.
  lienEnzymes() {
    const boutons = this.racine.querySelectorAll('#v-enz [data-e]');
    if (!boutons.length) return;
    this.notesEnz ||= this.plugin.notesEnzymes();
    if (!this.notesEnz.size) return;
    for (const b of boutons) {
      const cel = b.closest('td');
      if (!cel || cel.querySelector('.lien-note')) continue;
      const chemin = this.notesEnz.get(b.dataset.e);
      if (!chemin) continue;
      const lien = document.createElement('a');
      lien.className = 'lien-note';
      lien.textContent = t('ouvrir la fiche');
      lien.onclick = e => { e.preventDefault(); this.app.workspace.openLinkText(chemin, '', 'tab') };
      cel.append(document.createElement('br'), lien);
    }
  }

  // L'Atelier renvoie l'utilisateur vers son outil « Importer » pour ses enzymes. Dans le
  // coffre, elles ne s'importent pas : elles viennent des notes du catalogue. On remplace
  // donc la phrase par celle qui dit où regarder vraiment.
  sourceEnzymes() {
    // La bonne phrase, pas la première venue : viewEnz met celle-là dans le bloc du bas,
    // sous les groupes de bouts compatibles. Les autres « p.sub » de la vue appartiennent
    // à la digestion et aux groupes, et n'ont rien à voir avec la provenance des enzymes.
    const p = this.racine.querySelector('#v-enz .vpad > p.sub');
    if (!p) return;
    const txt = t('Les enzymes posées sur les cartes sont celles dont une note du coffre dit qu’elles sont au laboratoire. Elles se règlent dans Plasmidian, pas ici : réglages du plugin, « Base des enzymes » et « Jeu posé sur les cartes ».');
    if (p.textContent !== txt) p.textContent = txt;
  }

  // Le jeu se compose sur la carte, puis se nomme : les enzymes posées reçoivent ce nom
  // dans la propriété des jeux, et il devient un choix comme « Institut » ou « lab ».
  // Les phrases à nombre de l'Atelier, réécrites dans la vue. Rien n'est touché en
  // français, et une phrase déjà anglaise n'est pas réécrite : l'observateur boucherait.
  traduireVue() {
    if (langueAtelier() !== 'en') return;
    // Ce que l'Atelier sait traduire lui-même, on n'y touche pas : réécrire « 15 pb » en
    // « 15 bp » dans une phrase qu'il a au dictionnaire l'empêcherait de la reconnaître.
    const dico = this.api.i18n ? this.api.i18n() : {};
    // Une bulle d'aide existe en deux formes : « Aide : X », lue à voix haute, et X seul,
    // affiché au survol. L'Atelier n'en traduit souvent qu'une ; l'autre s'en déduit.
    const aide = txt => {
      const m = /^Aide : ([\s\S]+)$/.exec(txt);
      if (m) return dico[m[1]] ? 'Help: ' + dico[m[1]] : null;
      const e = dico['Aide : ' + txt];
      return e ? e.replace(/^(?:Help:|Aide :)\s*/, '') : null;
    };
    const anglais = txt => {
      if (!txt) return null;
      // Le dictionnaire d'abord, et appliqué ici plutôt que laissé à l'Atelier : il ne
      // traduit que ce qu'il redessine, et le menu du clic droit lui échappe.
      if (dico[txt]) return dico[txt] === txt ? null : dico[txt];
      const parAide = aide(txt);
      if (parAide) return parAide;
      // La barre du bas colle plusieurs bouts avec « · » : chacun est au dictionnaire, la
      // ligne entière ne l'est pas.
      if (txt.includes(' · ')) {
        const bouts = txt.split(' · ');
        const faits = bouts.map(x => (dico[x.trim()] && dico[x.trim()] !== x.trim()) ? dico[x.trim()] : null);
        if (faits.some(Boolean)) return bouts.map((x, i) => faits[i] || x).join(' · ');
      }
      for (const [re, fait] of MOTIFS_EN) {
        const m = txt.match(re);
        if (m) { const neuf = fait(...m); return neuf === txt ? null : neuf }
      }
      let x = txt;
      for (const [re, par] of BOUTS_EN) x = x.replace(re, par);
      return x === txt ? null : x;
    };
    // Sur les nœuds de texte, jamais sur les éléments : une étiquette qui enveloppe un
    // menu déroulant perdrait le menu si on lui réécrivait son textContent.
    const w = document.createTreeWalker(this.racine, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      // le nom d'une séquence ou d'un alignement appartient à l'utilisateur
      if (n.parentElement?.closest('.mahead b, .manm .link, .mamat th, .maarb')) continue;
      const txt = (n.nodeValue || '').trim();
      const neuf = anglais(txt);
      if (neuf) n.nodeValue = n.nodeValue.replace(txt, neuf);
    }
    // Les infobulles et les étiquettes lues par les lecteurs d'écran sont du texte comme
    // le reste : elles restaient en français parce que personne ne les regardait.
    for (const e of this.racine.querySelectorAll(ATTRS_TRAD.map(a => `[${a}]`).join(','))) {
      for (const a of ATTRS_TRAD) {
        const txt = (e.getAttribute(a) || '').trim();
        const neuf = txt && anglais(txt);
        if (neuf) e.setAttribute(a, neuf);
      }
    }
  }

  boutonJeu() {
    const pad = this.racine.querySelector('#v-enz .vpad');
    if (!pad) return;
    // La sélection, c'est ce qu'on a coché ; à défaut, ce qui est posé sur la carte.
    const posees = () => {
      const cochees = this.api.enzymesCochees?.() || [];
      return cochees.length ? cochees : (this.api.plasmide?.().enzymes || []).map(e => e.nom);
    };
    const n = posees().length;
    const txt = t('Nommer ce jeu') + ` (${n})`;
    let b = pad.querySelector('.jeu-coffre');
    if (b) {
      if (b.textContent !== txt) b.textContent = txt;
      b.disabled = !n;
      return;
    }
    b = document.createElement('button');
    b.className = 'mini jeu-coffre';
    b.textContent = txt;
    b.disabled = !n;
    b.onclick = () => {
      const noms = posees();
      if (!noms.length) return;
      new DemandeNom(this.app, t('Nommer ce jeu'), async nom => {
        try {
          const k = await this.plugin.nommerJeu(nom, noms);
          new obsidian.Notice(t('Plasmidian : {} enzyme(s) dans « {} »', k, nom));
        } catch (e) { new obsidian.Notice(t('Plasmidian : rien n’a été enregistré — {}', e.message)) }
      }).open();
    };
    pad.prepend(b);
  }

  lienNotes() {
    const amorces = this.api.amorces?.() || [];
    if (!amorces.length) return;
      for (const b of this.racine.querySelectorAll('[data-act="pr-place"]')) {
        const tr = b.closest('tr'), cel = tr && tr.firstElementChild;
        if (!cel || cel.querySelector('.lien-note')) continue;
        const a = amorces[+b.dataset.pri];
        if (!a || !a.note) continue;
        const lien = document.createElement('a');
        lien.className = 'lien-note';
        lien.textContent = t('ouvrir la note');
        lien.onclick = e => { e.preventDefault(); this.app.workspace.openLinkText(a.note, '', 'tab') };
        cel.append(document.createElement('br'), lien);
      }
  }

  // Le bouton que l'utilisateur a demandé : on conçoit un couple dans l'atelier PCR, on
  // appuie, et les deux oligos deviennent deux notes du coffre, dans la forme que les 209
  // notes existantes ont déjà. L'Atelier ne sait rien du coffre : le bouton est posé après
  // coup à côté des siens, repéré par « pd-add ». Si l'outil change de forme, le bouton
  // disparaît et rien d'autre ne casse.
  boutonCoffre() {
    const ancre = this.racine.querySelector('[data-act="pd-add"]');
    if (!ancre || !ancre.parentElement) return;
    // Déjà posé : on ne le repose pas, mais on relit son libellé — l'utilisateur peut
    // avoir changé de langue depuis. Seulement s'il a changé : réécrire le texte à
    // l'identique relancerait l'observateur qui nous appelle, indéfiniment.
    const vieux = ancre.parentElement.querySelector('.vers-coffre');
    if (vieux) {
      const txt = t('Ajouter les deux amorces au coffre');
      if (vieux.textContent !== txt) vieux.textContent = txt;
      return;
    }
    const b = document.createElement('button');
    b.className = 'btn vers-coffre';
    b.textContent = t('Ajouter les deux amorces au coffre');
    b.onclick = () => this.versCoffre(b, () => {
      const c = this.api.couplePCR?.();
      if (!c) { new obsidian.Notice(t('Plasmidian : aucun couple d’amorces retenu.')); return null }
      return { liste: null, couple: c };
    });
    ancre.parentElement.append(b);
  }

  // Le même geste dans l'onglet Amorces du plasmide : on coche, on appuie. La case de la
  // première colonne existait déjà pour l'export ; elle sert ici sans qu'on en ajoute une
  // seconde, et le bouton se repose à chaque passage du tableau, donc son compte suit les
  // cases. L'ancre est le bouton d'export de l'Atelier : les deux actions ont la même
  // place et la même intention, écrire ailleurs ce qui est coché.
  boutonCochees() {
    const ancre = this.racine.querySelector('[data-act="pexp"]');
    if (!ancre || !ancre.parentElement) return;
    const n = (this.api.amorcesCochees?.() || []).length;
    const vieux = ancre.parentElement.querySelector('.cochees-coffre');
    if (vieux) {
      const txt = t('Ajouter la sélection au coffre ({})', n);
      if (vieux.textContent !== txt) vieux.textContent = txt;
      vieux.title = t('Ajouter les amorces cochées au coffre');
      vieux.disabled = !n;
      return;
    }
    const b = document.createElement('button');
    b.className = 'mini cochees-coffre';
    b.textContent = t('Ajouter la sélection au coffre ({})', n);
    b.title = t('Ajouter les amorces cochées au coffre');
    b.disabled = !n;
    b.onclick = () => this.versCoffre(b, () => {
      const liste = this.api.amorcesCochees?.() || [];
      if (!liste.length) { new obsidian.Notice(t('Plasmidian : cochez d’abord des amorces dans la première colonne.')); return null }
      return { liste, couple: null };
    });
    ancre.parentElement.append(b);
  }

  // Dans Obsidian, « Enregistrer » ne peut vouloir dire qu'une chose : dans le coffre. Le
  // fichier est déjà là, c'est lui qu'on relira, et personne ne veut ouvrir un menu pour
  // ça. Le bouton de l'Atelier perd donc son menu et écrit directement ; les formats
  // restent le travail d'« Exporter », qui les propose déjà tous — GenBank, SnapGene,
  // FASTA, carte SVG. Hors d'Obsidian l'Atelier garde son menu : rien n'est touché chez lui.
  boutonEnregistrer() {
    const b = this.racine.querySelector('#savebtn');
    if (!b) return;
    if (!b.dataset.coffre) {
      b.dataset.coffre = '1';
      // Sans « data-act », le clic ne réveille plus l'ouverture du menu, qui passe par la
      // délégation posée sur la racine.
      delete b.dataset.act;
      for (const a of ['aria-haspopup', 'aria-expanded', 'aria-controls']) b.removeAttribute(a);
      b.onclick = e => { e.preventDefault(); e.stopPropagation(); this.enregistrer(b) };
    }
    // Relu à chaque passage, la langue ayant pu changer.
    const titre = t('Enregistrer dans le coffre : le fichier d’origine et la note du plasmide');
    if (b.title !== titre) { b.title = titre; b.setAttribute('aria-label', titre) }
  }

  async enregistrer(bouton) {
    bouton.disabled = true;
    try {
      const r = await this.plugin.enregistrerDocument(this.api, this.file);
      new obsidian.Notice(t('Plasmidian : {} enregistré, note {}', r.fichier, r.note));
    } catch (e) {
      new obsidian.Notice(t('Plasmidian : rien n’a été enregistré — {}', e.message));
    } finally {
      bouton.disabled = false;
    }
  }

  // Un seul chemin pour les deux boutons : la note du plasmide d'abord, pour que les
  // amorces aient quelque chose à lier, puis l'écriture, puis le bilan. Ce qui existait
  // déjà sous le même nom de séquence n'est pas réécrit, c'est dit dans le bilan.
  async versCoffre(bouton, quoi) {
    const dem = quoi();
    if (!dem) return;
    bouton.disabled = true;
    try {
      let plasmide = '';
      const p = this.api.plasmide?.();
      if (p) {
        try {
          plasmide = (await this.plugin.ecrirePlasmide({ ...p, journal: this.api.journal?.() })).chemin;
        } catch {}
      }
      const bilan = dem.couple
        ? await this.plugin.ecrireCouple(dem.couple, plasmide)
        : await this.plugin.ecrirePrimers(dem.liste, plasmide);
      // Les amorces créées entrent dans la bibliothèque de la vue tout de suite, avec leur
      // lien vers la note, sans rouvrir la vue.
      if (bilan.creees.length) this.api.ajouterAmorces?.(bilan.creees);
      new BilanAmorces(this.app, bilan, plasmide).open();
    } catch (e) {
      new obsidian.Notice(t('Plasmidian : rien n’a été écrit — {}', e.message));
    } finally {
      bouton.disabled = false;
    }
  }

  // Obsidian met theme-dark / theme-light sur body. L'Atelier lit data-theme sur ce que sa
  // source appelle document.documentElement, c'est-à-dire l'hôte : on recopie.
  // Et il faut le poser explicitement dans les deux cas : la feuille de l'Atelier a aussi
  // un bloc @media (prefers-color-scheme: dark), qui suit le système et pas Obsidian.
  suivreTheme() {
    const appliquer = () => {
      const v = document.body.classList.contains('theme-dark') ? 'dark' : 'light';
      if (this.hote.getAttribute('data-theme') !== v) this.hote.setAttribute('data-theme', v);
    };
    appliquer();
    const mo = new MutationObserver(appliquer);
    mo.observe(document.body, { attributeFilter: ['class'] });
    // Et on surveille aussi l'hôte : l'Atelier a son propre réglage de thème, qui retire
    // data-theme quand il est sur « automatique ». Ici c'est Obsidian qui décide, et le
    // pont de thème est accroché à cet attribut : on le repose.
    const moi = new MutationObserver(appliquer);
    moi.observe(this.hote, { attributeFilter: ['data-theme'] });
    this.register(() => { mo.disconnect(); moi.disconnect() });
  }

  // Lecture seule : readBinary pour tout, y compris le texte. parseAny prend des octets et
  // reconnaît .dna binaire, GenBank, FASTA et EMBL tout seul — un seul chemin suffit.
  async onLoadFile(file) {
    try {
      const octets = new Uint8Array(await this.app.vault.readBinary(file));
      if (!this.api?.ouvrirOctets) return;   // onOpen pas encore passé
      this.api.ouvrirOctets(octets, file.name);
      this.majMenu();
      this.proposeAmorces();
    } catch (e) {
      new obsidian.Notice(t('Plasmidian : « {} » illisible — {}', file.name, e.message));
    }
  }

  // Le coffre tient les amorces du laboratoire ; l'Atelier, lui, ne sait les confronter au
  // plasmide qu'une par une, à la main, dans sa bibliothèque. À l'ouverture d'un fichier on
  // fait la confrontation d'un coup, et on propose ce qui colle — le même réglage que les
  // éléments reconnus commande les deux, parce que c'est la même intention.
  proposeAmorces() {
    try {
      if (this.api.prefs?.().autodetect === false) return;
      const liste = (this.api.amorcesQuiCollent?.() || []).filter(a => !a.deja);
      if (liste.length) new AmorcesReconnues(this.app, this, liste).open();
    } catch (e) { console.error('Plasmidian :', e) }
  }

  async onUnloadFile() {}
}

// Le panneau de droite : chercher une séquence dans les plasmides du coffre. C'est la
// question qu'on se pose avant de commander un oligo ou de refaire un clonage — « est-ce
// que j'ai déjà ce fragment quelque part ? » — et à laquelle ni Obsidian ni l'Atelier ne
// savaient répondre, l'un parce que la séquence n'est pas dans les notes, l'autre parce
// qu'il ne voit qu'un plasmide à la fois.
class VueRecherche extends obsidian.ItemView {
  constructor(feuille, plugin) { super(feuille); this.plugin = plugin }

  getViewType() { return TYPE_RECHERCHE }
  getIcon() { return ICONE_RECHERCHE }
  getDisplayText() { return t('Chercher une séquence') }

  async onOpen() {
    const c = this.contentEl;
    c.empty();
    c.classList.add('plasmidian-recherche');
    c.createEl('h4', { text: t('Chercher une séquence') });
    c.createEl('p', { cls: 'setting-item-description', text:
      t('Dans les fichiers de plasmides du coffre, sur les deux brins, l’origine d’un plasmide circulaire comprise. Les notes ne portent pas la séquence : ce sont les fichiers qui sont lus.') });
    const champ = c.createEl('textarea');
    champ.rows = 3;
    champ.spellcheck = false;
    champ.placeholder = 'GAATTCGGATCC…';
    champ.style.width = '100%';
    champ.style.fontFamily = 'var(--font-monospace)';
    const barre = c.createEl('div', { cls: 'plasmidian-barre' });
    const bouton = barre.createEl('button', { text: t('Chercher'), cls: 'mod-cta' });
    // Rien à effacer tant que rien n'a été cherché : le bouton reste là, éteint.
    const vide = barre.createEl('button', { text: t('Effacer') });
    vide.disabled = true;
    const etat = c.createEl('p', { cls: 'setting-item-description' });
    const sortie = c.createEl('div');
    vide.onclick = () => {
      champ.value = '';
      sortie.empty();
      etat.setText('');
      vide.disabled = true;
      champ.focus();
    };
    const cherche = async () => {
      const motif = (champ.value || '').toUpperCase().replace(/[^ACGTU]/g, '');
      sortie.empty();
      if (motif.length < 5) { etat.setText(t('Cinq bases au moins : une séquence plus courte se trouve partout.')); return }
      bouton.disabled = true;
      etat.setText(t('Lecture des plasmides…'));
      try {
        const r = await this.plugin.chercherSequence(motif, (fait, total) =>
          etat.setText(t('Lecture des plasmides… {} sur {}', fait, total)));
        this.montre(sortie, etat, r, motif);
      } catch (e) {
        etat.setText(t('Plasmidian : rien n’a été cherché — {}', e.message));
      }
      vide.disabled = false;
      bouton.disabled = false;
    };
    bouton.onclick = cherche;
    // Entrée cherche, Maj+Entrée va à la ligne : une séquence collée depuis un tableur
    // arrive souvent avec des retours à la ligne qu'on veut garder.
    champ.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); cherche() } };
    champ.focus();
  }

  montre(sortie, etat, r, motif) {
    etat.setText(t('{} base(s) cherchées dans {} plasmide(s).', motif.length, r.lus)
      + (r.illisibles.length ? ' ' + t('{} fichier(s) illisible(s).', r.illisibles.length) : ''));
    if (!r.trouves.length) {
      sortie.createEl('p', { text: t('Aucun plasmide du coffre ne porte cette séquence.') });
      return;
    }
    for (const d of r.trouves) {
      const bloc = sortie.createEl('div', { cls: 'plasmidian-trouve' });
      const titre = bloc.createEl('div');
      const lien = titre.createEl('a', { text: d.nom, href: '#' });
      // Le plasmide s'ouvre dans l'Atelier, pas dans un éditeur de texte : c'est la vue du
      // plugin qui sait lire un .dna.
      lien.onclick = e => {
        e.preventDefault();
        const f = this.app.vault.getAbstractFileByPath(d.chemin);
        if (f) this.app.workspace.getLeaf('tab').openFile(f);
      };
      titre.createEl('span', { cls: 'setting-item-description', text:
        ' · ' + t('{} site(s) sur {} pb', d.sites.length, d.pb) });
      // Position lue comme l'Atelier la montre : la première base porte le numéro 1.
      bloc.createEl('div', { cls: 'setting-item-description', text:
        d.sites.slice(0, 12).map(x => `${x.debut + 1} (${x.sens > 0 ? '+' : '−'})`).join(', ')
        + (d.sites.length > 12 ? '…' : '') });
    }
  }

  async onClose() { this.contentEl.empty() }
}

class ReglagesPlasmidian extends obsidian.PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin }

  display() {
    const { containerEl: c } = this;
    c.empty();
    // Les Bases sont relues à chaque ouverture des réglages : le bilan du bas doit dire ce
    // que la Base dit maintenant, pas ce qu'elle disait au démarrage.
    if (!this.basesLues) {
      this.basesLues = true;
      this.plugin.chargeBases().then(() => this.display(), () => {});
    }

    // Tout est ici, comme pour n'importe quel plugin d'Obsidian : l'Atelier avait son
    // propre panneau coulissant, mais dans un coffre on cherche les réglages d'un plugin
    // dans la fenêtre des réglages. Ce qui n'a plus lieu d'être n'est pas recopié : le
    // thème vient d'Obsidian, la session est celle du coffre, et le partage se fait par le
    // coffre, pas par un « pack » à envoyer.
    // Ces réglages-là vivent dans le localStorage de la machine, là où l'Atelier les lit :
    // un réglage d'affichage n'a rien à faire dans un dossier synchronisé.
    const pr = this.plugin.prefsAtelier();
    new obsidian.Setting(c).setName(t('L’Atelier')).setHeading();

    new obsidian.Setting(c)
      .setName(t('Langue'))
      .setDesc(t('L’interface, les avis et le corps des notes écrites dans le coffre.'))
      .addDropdown(d => d
        .addOption('fr', t('Français'))
        .addOption('en', t('Anglais'))
        .setValue(pr.lang === 'en' ? 'en' : 'fr')
        .onChange(v => { this.plugin.reglePref('lang', v); this.display() }));

    const tm = [
      ['tmMono', 'Sel monovalent Na⁺ + K⁺ + Tris/2 (mM)', 'mono'],
      ['tmMg', 'Mg²⁺ (mM)', 'mg'],
      ['tmDntp', 'dNTP totaux (mM)', 'dntp'],
      ['tmOligo', 'Amorce (nM)', 'oligo'],
    ];
    const presets = this.plugin.tmPresets();
    if (presets.length) {
      new obsidian.Setting(c)
        .setName(t('Conditions de calcul des Tm'))
        .setDesc(t('Trois jeux de conditions courants. Toutes les Tm du plugin — amorces, chevauchements, mutagenèse, guides — sont calculées dans ces conditions.'))
        .addDropdown(d => {
          for (const x of presets) d.addOption(x.cle, x.nom);
          const courant = presets.find(x => tm.every(([k, , c]) => Math.abs((+pr[k] || 0) - x.cond[c]) < 1e-9));
          d.addOption('', '—');
          d.setValue(courant ? courant.cle : '');
          d.onChange(v => {
            const x = presets.find(y => y.cle === v);
            if (!x) return;
            for (const [k, , c] of tm) this.plugin.reglePref(k, x.cond[c]);
            this.display();
          });
        });
    }
    for (const [cle, nom] of tm) {
      new obsidian.Setting(c)
        .setName(t(nom))
        .addText(ch => ch.setValue(String(pr[cle]))
          .onChange(v => {
            const n = Number(String(v).replace(',', '.'));
            if (Number.isFinite(n) && n >= 0) this.plugin.reglePref(cle, n);
          }));
    }

    const tables = this.plugin.tablesCodons();
    if (tables.length) {
      new obsidian.Setting(c)
        .setName(t('Table de codons par défaut'))
        .setDesc(t('Sert à la traduction inverse, protéine vers ADN : chaque acide aminé reçoit le codon le plus fréquent de cette table.'))
        .addDropdown(d => {
          for (const nom of tables) d.addOption(nom, nom);
          d.setValue(pr.codonTable || tables[0]);
          d.onChange(v => this.plugin.reglePref('codonTable', v));
        });
    }

    new obsidian.Setting(c)
      .setName(t('Couleur d’accent'))
      .setDesc(t('Celle de la carte et des boutons de l’Atelier. Le reste des couleurs vient du thème d’Obsidian.'))
      .addColorPicker(ch => ch.setValue(pr.accent || '#0d6a74')
        .onChange(v => this.plugin.reglePref('accent', v)));

    new obsidian.Setting(c)
      .setName(t('Proposer les éléments reconnus à l’ouverture d’un fichier'))
      .setDesc(t('Les éléments de la base de signatures, et les amorces du coffre qui s’hybrident sur le plasmide.'))
      .addToggle(ch => ch.setValue(pr.autodetect !== false)
        .onChange(v => this.plugin.reglePref('autodetect', v)));

    new obsidian.Setting(c)
      .setName(t('Rétablir les réglages d’affichage'))
      .setDesc(t('Langue, couleur d’accent, conditions de Tm, table de codons. Vos dossiers et vos notes ne sont pas touchés.'))
      .addButton(b => b.setButtonText(t('Rétablir')).onClick(() => {
        for (const [k, v] of Object.entries(PREFS_DEFAUT)) this.plugin.reglePref(k, v);
        this.display();
      }));


    // Une Base par objet : c'est elle qu'on interroge. Les notes ne sont que le stockage
    // derrière, et ce que la Base retient est ce que le plugin lit. Sous chaque Base, ce
    // que la lecture donne vraiment : un réglage qui ne dit pas ce qu'il produit se règle
    // à l'aveugle. Les noms des champs et les inventaires se règlent aussi ici : ce sont
    // eux qui changent d'un laboratoire à l'autre.
    const r = this.plugin.reglages;
    const bases = this.basesDuCoffre();
    const exemple = (texte) => c.createEl('p', { cls: 'setting-item-description', text: texte });

    new obsidian.Setting(c).setName(t('Les amorces')).setHeading();
    const choixAmorces = (r.dossiersAmorces || [])[0] || '';
    new obsidian.Setting(c)
      .setName(t('Base des amorces'))
      .setDesc(t('La Base du coffre où le plugin lit les amorces. Une amorce neuve est écrite dans le dossier que cette Base désigne.'))
      .addDropdown(d => {
        for (const b of bases) d.addOption(b, b);
        if (choixAmorces && !bases.includes(choixAmorces)) d.addOption(choixAmorces, choixAmorces);
        d.setValue(choixAmorces);
        d.onChange(async v => { await this.enregistre('dossiersAmorces', [v]); this.display() });
      });
    const lues = this.plugin.lireAmorces();
    const ec = this.plugin.ecartees || [];
    // Des libellés en « étiquette : valeur » plutôt que des phrases accordées : un pluriel
    // ne se traduit pas d'une langue à l'autre, un deux-points si.
    exemple(t('Amorces lues : {}', lues.length)
      + (ec.length ? '. ' + t('Écartées ({}) : {}', ec.length, ec.join(', ')) : '')
      + (lues.length ? '. ' + t('Par exemple : {}', lues.slice(0, 3).map(p => `${p.name} (${p.seq.length} nt)`).join(', ')) : ''));
    new obsidian.Setting(c)
      .setName(t('Propriétés des séquences'))
      .setDesc(t('Les deux propriétés des notes d’amorce qui portent la séquence, sens puis antisens. Une amorce n’en remplit qu’une.'))
      .addText(ch => ch.setPlaceholder(REGLAGES.champAvant).setValue(r.champAvant || '').onChange(v => this.enregistre('champAvant', v.trim() || REGLAGES.champAvant)))
      .addText(ch => ch.setPlaceholder(REGLAGES.champArriere).setValue(r.champArriere || '').onChange(v => this.enregistre('champArriere', v.trim() || REGLAGES.champArriere)));

    new obsidian.Setting(c).setName(t('Les enzymes')).setHeading();
    new obsidian.Setting(c)
      .setName(t('Base des enzymes'))
      .setDesc(t('La Base du coffre où le plugin lit les enzymes : ce que la vue choisie retient est posé sur les cartes.'))
      .addDropdown(d => {
        for (const b of bases) d.addOption(b, b);
        d.addOption('', t('Aucune Base : les enzymes déclarées au laboratoire'));
        d.setValue(r.baseEnzymes || '');
        d.onChange(async v => { await this.enregistre('baseEnzymes', v); this.display() });
      });

    // Le jeu affine la Base, il ne la remplace pas : un jeu nommé n'a pas besoin qu'on
    // lui fabrique une vue pour être posé.
    const { jeux } = this.plugin.champsEtJeux();
    const lieux = lireInventaires(r.inventaires).map(i => i.lieu);
    const choisi = r.jeu || '';
    const ligneJeu = new obsidian.Setting(c)
      .setName(t('Jeu posé sur les cartes'))
      .setDesc(t('Facultatif : ne garder, dans ce que la Base retient, que les enzymes d’un jeu nommé.'))
      .addDropdown(d => {
        d.addOption('', t('Tous les jeux'));
        for (const j of jeux) d.addOption(j, j);
        d.setValue(choisi);
        d.onChange(async v => { await this.enregistre('jeu', v); this.display() });
      });
    if (choisi) {
      ligneJeu.addButton(b => b.setButtonText(t('Retirer ce jeu')).onClick(() => {
        const n = this.plugin.compteJeu(choisi);
        const dit = [t('La propriété {} perd cette valeur sur ces notes. Les notes et les enzymes restent, seul le jeu disparaît.', r.champJeu || CHAMP_LIEUX)];
        if (lieux.includes(choisi)) dit.push(t('Un lieu est réécrit par la commande du catalogue au prochain passage : le retirer ici ne le retire pas de l’inventaire.'));
        new Confirme(this.app, t('Retirer « {} » de {} note(s) ?', choisi, n), dit, t('Retirer ce jeu'), async () => {
          const k = await this.plugin.retirerJeu(choisi);
          await this.enregistre('jeu', '');
          new obsidian.Notice(t('Plasmidian : « {} » retiré de {} note(s)', choisi, k));
          this.display();
        }).open();
      }));
    }
    new obsidian.Setting(c)
      .setName(t('Inventaires d’enzymes'))
      .setDesc(t('Un par ligne : « dossier > lieu », ou « fichier.base#vue > lieu ». La commande du catalogue y retrouve les enzymes que vous avez.'))
      .addTextArea(ch => ch.setValue((r.inventaires || []).join('\n'))
        .onChange(v => this.enregistre('inventaires', v.split('\n').map(l => l.trim()).filter(Boolean))));
    const enz = this.plugin.lireEnzymes();
    exemple(t('Posées sur les cartes : {}', enz.length)
      + (enz.length ? '. ' + t('Par exemple : {}', enz.slice(0, 4).map(e => e.name).join(', ')) : ''));

    new obsidian.Setting(c).setName(t('Les plasmides')).setHeading();
    new obsidian.Setting(c)
      .setName(t('Dossier des plasmides'))
      .setDesc(t('Chaque plasmide y reçoit un dossier à son nom : sa note, sa carte, et le .dna quand le fichier d’origine ne peut pas tout reprendre. Créés s’ils n’existent pas ; un plasmide déjà écrit hors d’un dossier y reste.'))
      .addText(ch => ch.setPlaceholder('Plasmidian').setValue(r.dossierPlasmides || '')
        .onChange(v => this.enregistre('dossierPlasmides', v.trim())));

  }

  // Les Bases du coffre, une entrée par vue quand il y en a plusieurs : c'est ce qu'on
  // choisit dans la liste, plutôt que de retaper un chemin.
  basesDuCoffre() {
    const out = [];
    for (const f of (this.app.vault.getFiles ? this.app.vault.getFiles() : [])) {
      if (!/\.base$/i.test(f.path)) continue;
      let vues = [];
      try {
        const doc = obsidian.parseYaml(this.plugin.baseTexte(f.path) || '') || {};
        vues = (Array.isArray(doc.views) ? doc.views : []).map(v => String(v.name || '')).filter(Boolean);
      } catch { /* une Base illisible est signalée à la lecture, pas ici */ }
      if (vues.length > 1) for (const v of vues) out.push(`${f.path}#${v}`);
      else out.push(f.path);
    }
    return out;
  }

  // Rouvrir les réglages relit les Bases : elles ont pu changer entre-temps.
  hide() { this.basesLues = false }

  async enregistre(k, v) {
    this.plugin.reglages[k] = v;
    await this.plugin.saveData(this.plugin.reglages);
  }
}

module.exports = class Plasmidian extends obsidian.Plugin {
  // Le catalogue tel qu'il est embarqué, pour le banc et pour qui voudrait le lire.
  static CATALOGUE = CATALOGUE;
  static T_EN = T_EN;
  // Pour le banc : il les ouvre pour vérifier ce qu'elles disent.
  static MODALES = { BilanAmorces, DemandeNom, Confirme, AmorcesReconnues };

  async onload() {
    this.reglages = Object.assign({}, REGLAGES, await this.loadData());
    this.addSettingTab(new ReglagesPlasmidian(this.app, this));
    obsidian.addIcon(ICONE_RECHERCHE, DESSIN_RECHERCHE);
    this.registerView(TYPE, feuille => new VueAtelier(feuille, this));
    // Une par une : viewRegistry.registerExtensions lève dès qu'UNE extension est déjà
    // prise, et lève avant d'en enregistrer aucune. Appelé en bloc, un seul conflit avec
    // un autre plugin du coffre ferait échouer tout le onload.
    const pris = [];
    for (const ext of EXT_VUE) {
      try { this.registerExtensions([ext], TYPE) } catch { pris.push(ext) }
    }
    if (pris.length) console.warn(`Plasmidian : .${pris.join(', .')} déjà pris par un autre plugin — le double-clic n'ouvrira pas Plasmidian pour ces fichiers.`);
    this.registerView(TYPE_RECHERCHE, feuille => new VueRecherche(feuille, this));
    this.ruban = this.addRibbonIcon('dna', t('Ouvrir Plasmidian'), () => this.ouvrir());
    this.rubanRecherche = this.addRibbonIcon(ICONE_RECHERCHE, t('Chercher une séquence dans les plasmides'),
      () => this.ouvrirRecherche());
    this.enregistreCommandes();
    this.blocCarte();
    this.blocAlignement();
    this.apercuAuSurvol();
  }

  // Un bloc ```plasmide dans n'importe quelle note : la carte du fichier nommé s'affiche
  // en lecture, sans quitter la note. Le compte rendu d'une manip montre alors le plasmide
  // dont il parle, et la carte suit le fichier — elle n'est pas une image figée.
  blocCarte() {
    this.registerMarkdownCodeBlockProcessor('plasmide', async (source, el, ctx) => {
      el.empty();
      const dire = texte => el.createEl('p', { cls: 'setting-item-description', text: texte });
      const f = this.fichierPlasmide(blocPlasmideNom(source), ctx && ctx.sourcePath);
      if (!f) { dire(t('Plasmidian : écrivez le nom d’un fichier de plasmide du coffre.')); return }
      try {
        const api = await this.litPlasmide(f);
        const p = api.plasmide();
        if (!this.carteDansLaPage(api, el.createDiv({ cls: 'plasmidian-carte' }))) {
          dire(t('Plasmidian : la carte de « {} » n’a pas pu être dessinée.', f.name));
          return;
        }
        dire(t('{} · {} pb · {} · {} élément(s)', p.nom, p.pb,
          p.circulaire ? t('circulaire') : t('linéaire'), (p.elements || []).length));
      } catch (e) {
        dire(t('Plasmidian : « {} » n’a pas pu être lu — {}', f.name, e.message));
      }
    });
  }

  // Un bloc ```alignement : des séquences alignées, écrites en FASTA dans la note ou lues
  // dans un fichier du coffre (« fichier: proteines.aln »). Le dessin est celui de l'outil,
  // dans son propre shadow root pour que les styles de la note et les siens ne se mêlent pas.
  blocAlignement() {
    const themer = h => h.setAttribute('data-theme', document.body.classList.contains('theme-dark') ? 'dark' : 'light');
    this.registerEvent(this.app.workspace.on('css-change',
      () => document.querySelectorAll('.plasmidian-alignement').forEach(themer)));
    this.registerMarkdownCodeBlockProcessor('alignement', async (source, el, ctx) => {
      el.empty();
      try {
        const api = await this.lecteur();
        const nom = api.alignementFichier(source);
        let corps;
        if (nom) {
          const f = this.fichierDuLien(nom, ctx && ctx.sourcePath);
          if (!f) throw new Error(t('le fichier « {} » est introuvable', nom));
          corps = await this.app.vault.cachedRead(f);
        }
        const html = api.alignementHTML(source, corps);
        const hote = el.createDiv({ cls: 'plasmidian-alignement' });
        themer(hote);
        const racine = hote.attachShadow({ mode: 'open' });
        racine.appendChild(document.createElement('style')).textContent = CSS_ATELIER;
        racine.appendChild(document.createElement('div')).innerHTML = html;
        racine.querySelector('[data-bloc-ouvrir]').addEventListener('click', async () => {
          const vue = await this.ouvrir();
          vue?.api?.ouvrirAlignement(source, corps);
        });
      } catch (e) {
        el.createEl('p', { cls: 'setting-item-description', text: t('Plasmidian : bloc d’alignement — {}', t(e.message)) });
      }
    });
  }

  // L'aperçu au survol d'un lien vers un fichier de plasmide. Obsidian ne montre rien pour
  // ces fichiers-là : il ne sait pas les lire. Une vignette suffit à savoir si c'est le bon
  // plasmide, sans ouvrir d'onglet. Elle attend un instant avant de paraître, pour ne pas
  // clignoter quand la souris ne fait que traverser.
  apercuAuSurvol() {
    let minuteur = null, boite = null;
    const cacher = () => {
      clearTimeout(minuteur);
      minuteur = null;
      if (boite) { boite.remove(); boite = null }
    };
    this.register(cacher);
    this.registerDomEvent(document, 'mouseout', e => {
      if (e.target instanceof HTMLElement && e.target.closest('a')) cacher();
    });
    this.registerDomEvent(document, 'mouseover', e => {
      const a = e.target instanceof HTMLElement && e.target.closest('a[data-href], a.internal-link');
      if (!a) return;
      const f = this.fichierPlasmide(a.getAttribute('data-href') || a.getAttribute('href'),
        this.app.workspace.getActiveFile()?.path);
      if (!f) return;
      cacher();
      minuteur = setTimeout(async () => {
        let api, p;
        try { api = await this.litPlasmide(f); p = api.plasmide() } catch { return }
        if (!minuteur) return;          // la souris est repartie entre-temps
        boite = document.body.createDiv({ cls: 'plasmidian-apercu' });
        if (!this.carteDansLaPage(api, boite)) { cacher(); return }
        boite.createEl('p', { text: t('{} · {} pb · {} · {} élément(s)', p.nom, p.pb,
          p.circulaire ? t('circulaire') : t('linéaire'), (p.elements || []).length) });
        const r = a.getBoundingClientRect(), h = boite.offsetHeight, w = boite.offsetWidth;
        boite.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
        boite.style.top = (r.bottom + h + 8 < innerHeight ? r.bottom + 6 : r.top - h - 6) + 'px';
      }, 350);
    });
  }

  // Les commandes portent leur nom dans la langue du moment. Obsidian ne les relit pas
  // tout seul : on les réenregistre quand la langue change, sinon la palette garde les
  // noms du démarrage.
  // La palette garde le nom donné à l'inscription. On relit donc les noms quand la
  // disposition change — c'est-à-dire après être passé par les réglages de l'Atelier —
  // plutôt que d'obliger à relancer Obsidian pour voir la palette changer de langue.
  rafraichirCommandes() {
    const l = langueAtelier();
    if (l === this._langueCommandes) return;
    this._langueCommandes = l;
    for (const [cmd, nom] of this._commandes || []) cmd.name = nom();
  }

  enregistreCommandes() {
    this._commandes = [];
    this._langueCommandes = langueAtelier();
    // On garde le français de chaque nom à côté de la commande : c'est lui, et non le nom
    // affiché, qui sait se retraduire.
    const nommer = (fr, suite, c) => {
      const nom = () => t(fr) + (suite || '');
      this._commandes.push([this.addCommand({ ...c, name: nom() }), nom]);
    };
    this.registerEvent(this.app.workspace.on('layout-change', () => this.rafraichirCommandes()));
    nommer('Ouvrir Plasmidian', '', {
      id: 'ouvrir',
      callback: () => this.ouvrir(),
    });
    nommer('Chercher une séquence dans les plasmides', '', {
      id: 'chercher-sequence',
      callback: () => this.ouvrirRecherche(),
    });
    // La même action que le bouton de la vue, mais depuis la palette : un plasmide ouvert
    // dans l'Atelier devient une note du coffre. Elle n'apparaît que si une vue est ouverte,
    // parce qu'elle a besoin du document que cette vue tient.
    nommer('Enregistrer ce plasmide dans le coffre', '', {
      id: 'plasmide-note',
      checkCallback: verif => {
        const vue = this.app.workspace.getActiveViewOfType(VueAtelier);
        const p = vue && vue.api && vue.api.plasmide && vue.api.plasmide();
        if (!p) return false;
        if (verif) return true;
        this.enregistrerDocument(vue.api, vue.file).then(
          r => new obsidian.Notice(t('Plasmidian : {} enregistré, note {}', r.fichier, r.note)),
          e => new obsidian.Notice(t('Plasmidian : rien n’a été enregistré — {}', e.message)));
        return true;
      },
    });
    // Le dossier des plasmides, lu d'un coup : une note par carte. C'est ce qui fait du
    // dossier une base de données, comme la commande du catalogue le fait pour les enzymes.
    nommer('Importer les plasmides du dossier', '', {
      id: 'notes-plasmides',
      callback: async () => {
        const fichiers = await this.plasmidesDuDossier().catch(e => { throw e });
        if (!fichiers.length) {
          new obsidian.Notice(t('Plasmidian : aucun fichier de plasmide dans {}.',
            await this.dossierPlasmides()));
          return;
        }
        // Le tableau d'abord : une fois les notes écrites, ces champs ne se remplissent
        // plus tout seuls, puisque le plugin ne touche jamais à ce qu'ils portent.
        const dejaNotes = new Set(fichiers
          .filter(f => this.app.vault.getAbstractFileByPath(
            `${f.parent && f.parent.path && f.parent.path !== '/' ? f.parent.path : ''}/${f.basename}.md`
              .replace(/^\//, '')))
          .map(f => f.path));
        new ImportPlasmides(this.app, this, fichiers, dejaNotes, saisies => this.lancerImport(saisies)).open();
      },
    });
    nommer('Écrire le catalogue d’enzymes dans le coffre', ` (REBASE ${CATALOGUE.version})`, {
      id: 'catalogue-enzymes',
      callback: async () => {
        try {
          await this.chargeBases();
          const b = await this.ecrireCatalogue();
          new obsidian.Notice(t('Plasmidian : {} note(s) créée(s), {} remise(s) d’aplomb, {} inchangée(s).',
            b.neuves, b.remises, b.inchangees)
            + ' ' + t('{} enzyme(s) retrouvée(s) dans vos inventaires', b.inventaire)
            + (b.horsCommerce.length
                ? t(', dont {} hors commerce ({})', b.horsCommerce.length, b.horsCommerce.join(', '))
                : '')
            + '.'
            + (b.orphelines.length
                ? ' ' + t('{} fiche(s) sans nom REBASE : {}.', b.orphelines.length, b.orphelines.join(', '))
                : '')
            + (b.vides.length ? ' ' + t('Dossier introuvable : {} — vérifiez le chemin.', b.vides.join(', ')) : '')
            + (b.base ? ' ' + t('Base écrite : {}.', b.base) : '')
            + (b.ratees.length ? ' ' + t('Échec sur {} : {}', b.ratees.length, b.ratees.slice(0, 3).join(', ')) : ''), 10000);
        } catch (e) {
          new obsidian.Notice(t('Plasmidian : catalogue non écrit — {}', e.message));
        }
      },
    });
  }

  // --- Les amorces du laboratoire, lues dans le coffre -------------------------------
  // Une note = un oligo. Le sens est donné par le champ rempli : « Forward sequence » ou
  // « Reverse sequence ». Mesuré sur les 209 notes du coffre d'essai : 104 avant, 94
  // arrière, aucune les deux. Rien n'est recopié : la note reste la source.
  lireAmorces() {
    const r = this.reglages, gardes = this.gardesAmorces();
    const sortie = [], ecartees = [];
    for (const f of this.app.vault.getMarkdownFiles()) {
      const fm = this.app.metadataCache.getFileCache(f)?.frontmatter;
      if (!fm) continue;
      if (!gardes.some(g => g(f, fm))) continue;
      const avant = nettoieSeq(fm[r.champAvant]), arriere = nettoieSeq(fm[r.champArriere]);
      const pris = avant.seq ? avant : arriere;
      if (!pris.seq) {
        // Une note sans aucune séquence n'est pas une anomalie : on ne signale que les
        // champs remplis qu'on a refusés.
        const cause = avant.cause !== 'vide' ? avant.cause : arriere.cause !== 'vide' ? arriere.cause : '';
        if (cause) ecartees.push(`${f.basename} (${t(cause)})`);
        continue;
      }
      const notes = r.champsNote.map(k => fm[k]).filter(v => v != null && v !== '')
        .map(v => Array.isArray(v) ? v.join(' ') : String(v));
      sortie.push({
        name: f.basename,
        seq: pris.seq,
        desc: [...notes, avant.seq ? t('sens +') : t('sens −')].join(' · ').slice(0, 120),
        note: f.path,
      });
    }
    sortie.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    this.ecartees = ecartees;
    return sortie;
  }

  // Ce que le pont servira à la place du navigateur. Une clé absente d'ici reste au
  // navigateur : les préférences et la mise en page n'ont rien à faire dans un coffre
  // synchronisé, elles sont propres à la machine.
  listesDuCoffre() {
    return { [CLE_AMORCES]: this.lireAmorces(), [CLE_ENZYMES]: this.lireEnzymes() };
  }

  // Les enzymes posées sur les cartes : celles de la Base (ou du dossier, à défaut) dont
  // la propriété des jeux porte le jeu choisi. Aucun jeu choisi : tous les jeux, c'est-à-dire
  // tout ce qu'au moins un lieu ou un jeu nommé revendique.
  lireEnzymes() {
    const r = this.reglages;
    const champ = r.champJeu || CHAMP_LIEUX;
    const jeu = (r.jeu || '').trim();
    const sortie = [];
    for (const { f, fm } of this.notesEnzymesLues()) {
      // Une coupure inconnue ne se pose pas sur une carte, cochée ou pas.
      // Une Base dit elle-même ce qu'elle retient : « All enzymes » veut dire toutes, pas
      // seulement celles qui ont un lieu. Sans Base, le dossier entier serait les 1588 de
      // REBASE ; on n'y garde que celles qu'un lieu ou un jeu déclare au laboratoire.
      const a = [].concat(fm[champ] || []).map(String).filter(Boolean);
      if (fm.Mappable !== true || !(jeu ? a.includes(jeu) : (r.baseEnzymes || a.length))) continue;
      const site = String(fm.Recognition || '').toUpperCase();
      const c = Number(fm['Cut top']), c2 = Number(fm['Cut bottom']);
      if (!/^[ACGTRYSWKMBDHVN]{2,}$/.test(site) || !Number.isFinite(c) || !Number.isFinite(c2)) continue;
      sortie.push({ name: String(fm.Name || f.basename), site, c, c2, note: f.path });
    }
    return sortie;
  }

  // Les notes d'enzymes du coffre, telles quelles : la Base réglée, ou le dossier à
  // défaut. C'est le seul parcours du coffre pour les enzymes ; lireEnzymes, les jeux et
  // la commande du catalogue trient ensuite ce qu'il rend.
  // « toutes » : sans le filtre de la vue choisie. Nommer ou retirer un jeu touche toutes
  // les enzymes du catalogue, pas seulement celles que la vue du moment laisse voir — sans
  // quoi retirer « Set 1 » le laisserait sur les notes hors vue.
  notesEnzymesLues(toutes) {
    const r = this.reglages;
    let garde;
    if (r.baseEnzymes) {
      try { garde = this.filtreDe({ ...sourceDe(r.baseEnzymes), lieu: '' }, toutes) } catch { return [] }
    } else {
      const d = (r.dossierEnzymes || '').replace(/\/+$/, '');
      garde = f => d && dans(f.path, d);
    }
    const out = [];
    for (const f of this.app.vault.getMarkdownFiles()) {
      const fm = this.app.metadataCache.getFileCache(f)?.frontmatter;
      if (fm && garde(f, fm)) out.push({ f, fm });
    }
    return out;
  }

  champsEtJeux() {
    const champs = new Map(), jeux = new Set();
    const champ = this.reglages.champJeu || CHAMP_LIEUX;
    for (const { fm } of this.notesEnzymesLues()) {
      for (const [k, v] of Object.entries(fm)) {
        if (v == null || v === '' || (Array.isArray(v) && !v.length)) continue;
        if (typeof v === 'object' && !Array.isArray(v)) continue;
        champs.set(k, (champs.get(k) || 0) + 1);
      }
      for (const v of [].concat(fm[champ] || [])) if (v != null && v !== '') jeux.add(String(v));
    }
    return {
      champs: [...champs.keys()].sort((a, b) => a.localeCompare(b, 'fr')),
      jeux: [...jeux].sort((a, b) => a.localeCompare(b, 'fr')),
    };
  }

  // Nommer un jeu : la valeur s'ajoute à la propriété des jeux sur les notes des enzymes
  // données. C'est le coffre qui garde le jeu, pas le navigateur, et il apparaît ensuite
  // dans la liste des jeux comme les lieux.
  async nommerJeu(nom, noms) {
    const champ = this.reglages.champJeu || CHAMP_LIEUX;
    const voulu = new Set(noms.map(x => String(x).toLowerCase()));
    let n = 0;
    for (const { f, fm } of this.notesEnzymesLues(true)) {
      if (!voulu.has(String(fm.Name || f.basename).toLowerCase())) continue;
      await this.app.fileManager.processFrontMatter(f, m => {
        const a = [].concat(m[champ] || []).map(String).filter(Boolean);
        if (!a.includes(nom)) a.push(nom);
        m[champ] = a;
      });
      n++;
    }
    return n;
  }

  // Retirer un jeu : la valeur quitte la propriété des jeux sur les notes qui la portent.
  // Les notes, elles, ne bougent pas — un jeu n'est pas une enzyme.
  async retirerJeu(nom) {
    const champ = this.reglages.champJeu || CHAMP_LIEUX;
    let n = 0;
    for (const { f, fm } of this.notesEnzymesLues(true)) {
      const a = [].concat(fm[champ] || []).map(String);
      if (!a.includes(nom)) continue;
      await this.app.fileManager.processFrontMatter(f, m => {
        m[champ] = [].concat(m[champ] || []).map(String).filter(x => x !== nom);
      });
      n++;
    }
    return n;
  }

  // Combien de notes portent ce jeu, sans rien écrire : la question posée avant de retirer.
  compteJeu(nom) {
    const champ = this.reglages.champJeu || CHAMP_LIEUX;
    return this.notesEnzymesLues(true)
      .filter(({ fm }) => [].concat(fm[champ] || []).map(String).includes(nom)).length;
  }

  // Les lignes d'amorces, lues comme les inventaires d'enzymes : un dossier, ou une Base
  // du coffre. Une ligne qu'on ne sait pas lire ne garde rien plutôt que de tout garder.
  gardesAmorces() {
    const out = [];
    for (const l of (this.reglages.dossiersAmorces || []).filter(Boolean)) {
      try { out.push(this.filtreDe({ ...sourceDe(l), lieu: '' })) } catch { /* dit dans les réglages */ }
    }
    return out;
  }

  // Où écrire : le premier dossier réglé, ou celui que la Base désigne par son filtre
  // file.inFolder(...). Une Base dit quoi lire, et donc aussi où ranger ce qu'on ajoute.
  dossierDe(sources) {
    for (const l of [].concat(sources || []).filter(Boolean)) {
      const src = sourceDe(l);
      if (!src.base) return src.dossier;
      const m = (this.baseTexte(src.chemin) || '').match(/file\.inFolder\(\s*["']([^"']+)["']\s*\)/);
      if (m) return m[1].replace(/\/+$/, '');
    }
    return '';
  }

  dossierAmorces() { return this.dossierDe(this.reglages.dossiersAmorces) }

  // Sans Base, ou une Base sans dossier dans ses filtres : le dossier de data.json.
  dossierCatalogue() {
    return this.dossierDe(this.reglages.baseEnzymes)
      || (this.reglages.dossierEnzymes || '').replace(/\/+$/, '');
  }

  // Ce qui décide si une note compte dans un inventaire : l'appartenance à un dossier, ou
  // les filtres d'une vue de Base. Une Base introuvable, sans vue de ce nom, ou dont un
  // filtre n'est pas compris, lève — et l'inventaire est signalé au lieu d'être silencieux.
  filtreDe(inv, sansVue) {
    if (!inv.base) return f => dans(f.path, inv.dossier);
    if (!this.app.vault.getAbstractFileByPath(inv.chemin)) throw new Error('Base introuvable');
    const texte = this.baseTexte(inv.chemin);
    if (texte == null) throw new Error('Base illisible');
    let doc;
    try { doc = obsidian.parseYaml(texte) || {} } catch (e) { throw new Error('Base illisible') }
    const vues = Array.isArray(doc.views) ? doc.views : [];
    if (!vues.length) throw new Error('aucune vue dans cette Base');
    const vue = inv.vue ? vues.find(v => String(v.name) === inv.vue) : vues[0];
    if (!vue) throw new Error(`aucune vue « ${inv.vue} » dans cette Base`);
    const g = filtreBase(doc.filters), h = sansVue ? () => true : filtreBase(vue.filters);
    return (x, fm) => x.extension === 'md' && g(x, fm) && h(x, fm);
  }

  // Le texte d'une Base. Obsidian ne la met pas dans getMarkdownFiles et vault.read est
  // asynchrone : on garde la lecture faite à l'ouverture de la vue, rafraîchie par la
  // commande et par les réglages.
  baseTexte(chemin) {
    return (this.basesLues || new Map()).get(chemin) ?? null;
  }

  // Toutes les Bases du coffre, pas seulement celles qui sont réglées : la liste des
  // réglages propose les autres, avec leurs vues, et il y en a une poignée.
  async chargeBases() {
    const m = new Map();
    const chemins = new Set([
      ...(this.app.vault.getFiles ? this.app.vault.getFiles() : []).map(f => f.path).filter(x => /\.base$/i.test(x)),
      ...lireInventaires(this.reglages.inventaires).filter(i => i.base).map(i => i.chemin),
      ...(this.reglages.dossiersAmorces || []).filter(Boolean).map(sourceDe).filter(i => i.base).map(i => i.chemin),
    ]);
    for (const chemin of chemins) {
      const f = this.app.vault.getAbstractFileByPath(chemin);
      if (!f) continue;
      try { m.set(chemin, await this.app.vault.read(f)) } catch {}
    }
    this.basesLues = m;
    return m;
  }

  lireInventaire() {
    const connu = new Map(CATALOGUE.enzymes.map(e => [e.nom.toLowerCase(), e.nom]));
    const invs = lireInventaires(this.reglages.inventaires);
    const stock = new Map();        // nom REBASE -> [{ inv, chemin, lignes }]
    const orphelines = [], vides = [];
    for (const inv of invs) {
      let vus = 0;
      let garde;
      try { garde = this.filtreDe(inv) } catch (e) { vides.push(`${inv.source} — ${e.message}`); continue }
      if (!garde) { vides.push(inv.source); continue }
      for (const f of this.app.vault.getMarkdownFiles()) {
        const fm = this.app.metadataCache.getFileCache(f)?.frontmatter || {};
        if (!garde(f, fm)) continue;
        vus++;
        const nom = nomRebase(fm.Name || f.basename, connu) || nomRebase(f.basename, connu);
        if (!nom) { orphelines.push(`${f.basename} (${inv.lieu})`); continue }
        // Tout ce que la fiche dit en plus de son nom, dans ses propres mots : on ne
        // suppose pas qu'un laboratoire nomme ses champs comme un autre.
        const lignes = Object.entries(fm)
          .filter(([k, v]) => !['Name', 'Type', 'Tags', 'tags', 'Link', 'authors', 'Created'].includes(k))
          .filter(([, v]) => v != null && v !== '' && v !== '\u2014' && !(Array.isArray(v) && !v.length))
          .map(([k, v]) => `${k} ${Array.isArray(v) ? v.join(', ') : v}`);
        if (!stock.has(nom)) stock.set(nom, []);
        stock.get(nom).push({ inv, chemin: f.path, lignes });
      }
      // Un dossier réglé qui n'existe pas est un chemin mal écrit, et on le dit plutôt que
      // de rendre zéro sans rien. Un dossier qui existe et n'a aucune note est un tiroir
      // qu'on n'a pas encore inventorié : rien à signaler.
      if (!vus && !inv.base
          && !(this.app.vault.getAbstractFileByPath(inv.dossier) instanceof obsidian.TFolder)) {
        vides.push(inv.source);
      }
    }
    return { invs, stock, orphelines, vides };
  }

  // --- Le catalogue d'enzymes, écrit dans le coffre ---------------------------------
  // Une note par enzyme, dans un dossier à vous. Ce que REBASE dit (site, coupure,
  // débordement, organisme, prototype, isoschizomères, fournisseurs) est au-dessus du
  // trait et REGÉNÉRÉ à chaque passage : une correction à la main dessus ne survit pas, et
  // la commande dit combien de notes elle a remises d'aplomb. Ce qui est à vous — la
  // propriété « au labo », et tout ce qui est sous le trait — n'est jamais touché. Les
  // fiches de stock sont relues à chaque passage ; rien n'y est écrit.
  async ecrireCatalogue() {
    const dossier = this.dossierCatalogue();
    if (!dossier) throw new Error('aucun dossier d\u2019enzymes r\u00e9gl\u00e9');
    if (!this.app.vault.getAbstractFileByPath(dossier)) {
      await this.app.vault.createFolder(dossier);
    }
    const { invs, stock, orphelines, vides } = this.lireInventaire();
    // Le catalogue écrit : les enzymes en vente, plus celles qu'un inventaire possède et
    // que REBASE ne vend plus — sans ce rattrapage, une enzyme du congélateur n'aurait
    // pas de site.
    const aEcrire = CATALOGUE.enzymes.filter(e => e.enVente || stock.has(e.nom));
    const horsCommerce = aEcrire.filter(e => !e.enVente).map(e => e.nom);
    const bilan = { neuves: 0, remises: 0, inchangees: 0, ratees: [],
                    inventaire: stock.size, orphelines, vides, horsCommerce };
    let fait = 0;
    const avis = new obsidian.Notice(t('Plasmidian : écriture du catalogue…'), 0);
    try {
      for (const e of aEcrire) {
        const chemin = `${dossier}/${e.nom.replace(/[\\/:*?"<>|#^[\]]/g, '_')}.md`;
        const f = this.app.vault.getAbstractFileByPath(chemin);
        try {
          const ou = stock.get(e.nom) || [];
          if (!f) {
            await this.app.vault.create(chemin, this.noteEnzyme(e, null, invs, ou));
            bilan.neuves++;
          } else {
            const avant = await this.app.vault.read(f);
            const apres = this.noteEnzyme(e, avant, invs, ou);
            if (apres === avant) bilan.inchangees++;
            else { await this.app.vault.modify(f, apres); bilan.remises++ }
          }
        } catch (err) { bilan.ratees.push(`${e.nom} (${err.message})`) }
        if (++fait % 50 === 0) avis.setMessage(`Plasmidian : ${fait} / ${aEcrire.length} enzymes\u2026`);
      }
    } finally { avis.hide() }
    bilan.base = await this.ecrireBase(dossier);
    return bilan;
  }

  // Une Base à côté du dossier, avec la colonne « au labo » en premier et une vue filtrée
  // dessus. Même forme que celle des plasmides, d'où vueBase. Écrite une seule fois : une fois qu'elle existe, elle est à vous — vous y
  // ajoutez vos colonnes, vos tris, vos vues, et la commande n'y touche plus.
  async ecrireBase(dossier) {
    const chemin = `${dossier}.base`;
    if (this.app.vault.getAbstractFileByPath(chemin)) return '';
    const invs = lireInventaires(this.reglages.inventaires);
    const colonnes = [CHAMP_LIEUX, CHAMP_OU, 'file.name', 'Site', 'Ends', 'Length',
      'Suppliers', 'Isoschizomers', 'Organism', 'Family', 'Mappable', 'Sold', 'REBASE'];
    await this.app.vault.create(chemin, 'views:\n'
      + invs.map(i => vueBase(`At ${i.lieu}`, dossier,
          `${CHAMP_LIEUX}.contains(${JSON.stringify(i.lieu)})`, colonnes)).join('')
      + vueBase('All enzymes', dossier, '', colonnes));
    return chemin;
  }

  // Le débordement, calculé et pas recopié : REBASE donne les deux points de coupure, le
  // reste en découle. Quand l'enzyme coupe hors de son site (les IIS), la séquence du
  // débordement n'est pas dans le site : on ne donne que son sens et sa longueur.
  debordement(e) {
    if (e.double) return 'cuts on both sides of its site';
    if (e.c == null) return 'cut site undetermined';
    const n = Math.abs(e.c2 - e.c);
    if (!n) return 'blunt';
    const sens = e.c < e.c2 ? '5\u2032' : '3\u2032';
    const a = Math.min(e.c, e.c2), b = Math.max(e.c, e.c2);
    const seq = a >= 0 && b <= e.site.length ? ` ${e.site.slice(a, b)}` : '';
    return `${sens}${seq} overhang (${n} nt)`;
  }

  siteLisible(e) {
    if (e.c == null || e.double) return e.site;
    if (e.c >= 0 && e.c <= e.site.length) return e.site.slice(0, e.c) + '^' + e.site.slice(e.c);
    return `${e.site}(${e.c - e.site.length}/${e.c2 - e.site.length})`;
  }

  noteEnzyme(e, avant, invs, ou) {
    // Ce que l'utilisateur garde : tout ce qui est sous le trait. Et pour chaque lieu, sa
    // réponse à « on l'a ? » — SAUF quand une fiche de stock le dit, parce qu'alors c'est
    // la fiche qui tranche, pas une case cochée à côté.
    let i = -1;
    for (const titre of TRAITS) {
      const j = avant ? avant.indexOf('\n' + titre) : -1;
      if (j >= 0) { i = j; break }
    }
    const sien = i >= 0 ? avant.slice(i + 1) : t('# Notes du laboratoire') + '\n\n';
    const dejaLa = lieuxDe(avant);
    const presence = invs.map(inv => {
      const fiche = ou.find(x => x.inv.lieu === inv.lieu);
      if (fiche) return { inv, la: true, lien: `[[${fiche.chemin.replace(/\.md$/, '')}|${fiche.chemin.split('/').pop().replace(/\.md$/, '')}]]`, lignes: fiche.lignes };
      return { inv, la: dejaLa.includes(inv.lieu), lien: '', lignes: [] };
    });

    const liste = (cle, vals) => vals.length
      ? `${cle}:\n` + vals.map(v => `  - ${v}\n`).join('')
      : `${cle}: []\n`;
    // Une valeur vide ne laisse pas d'espace en fin de ligne.
    const champVide = (cle, v) => `${cle}:${v === '' || v == null ? '' : ' ' + v}\n`;
    return '---\n'
      + `Name: ${e.nom}\n`
      + 'Type: Restriction enzyme\n'
      + `Site: ${this.siteLisible(e)}\n`
      + `Recognition: ${e.site}\n`
      + `Length: ${e.site.length}\n`
      + champVide('Cut top', e.c)
      + champVide('Cut bottom', e.c2)
      + `Ends: ${this.debordement(e)}\n`
      + `Family: ${e.famille} (${FAMILLES_TXT[e.famille] || e.famille})\n`
      + champVide('Organism', e.organisme)
      + champVide('Prototype', e.prototype)
      + liste('Isoschizomers', e.isoschizomeres || [])
      + liste('Suppliers', e.sources || [])
      + champVide('Methylation', e.methylation)
      + champVide('REBASE', e.accession)
      + `Mappable: ${e.c != null && !e.double}\n`
      + `Sold: ${!!e.enVente}\n`
      // Les lieux viennent des inventaires ; les jeux nommés à la main étaient déjà là et
      // restent. Sans ça, « Set 1 » disparaîtrait au prochain passage de la commande.
      + liste(CHAMP_LIEUX, [
          ...presence.filter(x => x.la).map(x => JSON.stringify(x.inv.lieu)),
          ...dejaLa.filter(v => !invs.some(i => i.lieu === v)).map(v => JSON.stringify(v)),
        ])
      + champVide(CHAMP_OU, ouDe(avant))
      + `Source: REBASE ${CATALOGUE.version}\n`
      + 'Tags:\n  - Enzyme\n  - Restriction\n'
      + '---\n'
      + `# ${e.nom}\n\n`
      // Le corps suit la langue de l'interface. Les VALEURS du frontmatter, elles, ne
      // bougent pas : « Ends », « Family », « Suppliers » sont le contenu de la base que
      // les Bases trient et filtrent, pas de la prose.
      + t('+ Site de reconnaissance : {} ({} pb)', this.siteLisible(e), e.site.length) + '\n'
      + t('+ Extrémités : {}', this.debordement(e)) + '\n'
      + t('+ Isolée de : {}', e.organisme || t('non indiqué')) + '\n'
      + t('+ Prototype : {}', e.prototype || '\u2014') + '\n'
      + t('+ Isoschizomères en vente : {}', (e.isoschizomeres || []).join(', ') || t('aucun')) + '\n'
      + t('+ Fournisseurs : {}', (e.sources || []).join(', ') || t('aucun')) + '\n'
      + (e.methylation ? t('+ Méthylation : {}', e.methylation) + '\n' : '')
      + (e.c == null ? t('+ REBASE ne donne aucun point de coupure : cette enzyme n’est pas posée sur les cartes.') + '\n' : '')
      + (e.double ? t('+ Coupe des deux côtés de son site : pas posée sur les cartes.') + '\n' : '')
      + (e.enVente ? ''
          : t('+ Plus aucun fournisseur dans REBASE {} : elle est ici parce qu’un inventaire la porte.', CATALOGUE.version) + '\n')
      + presence.filter(x => x.la).map(x => `+ ${x.inv.lieu}: `
          + (x.lien ? `${x.lien} \u2014 ` : '')
          + `${x.lignes.join(' \u00b7 ') || t('en stock')}\n`).join('')
      + '\n' + t('Tout ce qui précède ce trait vient de REBASE {} ({}) et est réécrit à chaque passage de la commande. Écrivez sous le trait.',
          CATALOGUE.version, CATALOGUE.date) + '\n\n'
      + sien;
  }

  // --- Les amorces conçues, écrites dans le coffre ------------------------------------
  // Une note par oligo, comme les 209 notes du coffre le font déjà : la séquence dans
  // « Forward sequence » pour le sens +, « Reverse sequence » pour le sens −, et un Number
  // qui continue la numérotation. Les champs qu'on ne connaît pas (dilution, boîte, date de
  // réception) restent vides : les inventer serait pire que les laisser à remplir.
  // Rien n'est écrasé : si le nom est pris, on suffixe.
  // La clé de doublon : la séquence en majuscules, lettres seulement. C'est exactement la
  // règle qu'« Import Primers from CSV » applique déjà dans le coffre, et deux outils qui
  // écrivent les mêmes notes ne peuvent pas avoir deux définitions du doublon. Ni la
  // longueur, ni la Tm, ni le GC n'entrent dedans : ils se calculent de la séquence.
  cleSeq(x) { return String(x || '').toUpperCase().replace(/[^A-Z]/g, '') }

  // Les séquences déjà dans le coffre, rendues à leur note d'origine : celle qui porte le
  // plus petit Number, comme le script d'import, pour que l'avertissement désigne toujours
  // le même tube quand une séquence a été entrée deux fois.
  sequencesConnues() {
    const r = this.reglages, gardes = this.gardesAmorces(), m = new Map();
    for (const f of this.app.vault.getMarkdownFiles()) {
      const fm = this.app.metadataCache.getFileCache(f)?.frontmatter;
      if (!fm) continue;
      if (!gardes.some(g => g(f, fm))) continue;
      const num = parseInt(fm.Number, 10);
      const lieu = [].concat(fm.Location || []).filter(x => x != null && x !== '').join(', ');
      for (const brut of [fm[r.champAvant], fm[r.champArriere]]) {
        const k = this.cleSeq(brut);
        if (!k) continue;
        const vu = m.get(k);
        if (vu && !(num && (!vu.num || num < vu.num))) continue;
        m.set(k, { note: f.basename, chemin: f.path, num: num || '', lieu });
      }
    }
    return m;
  }

  // Le seul chemin d'écriture des amorces, quel que soit le bouton qui l'emprunte : le
  // couple conçu dans l'atelier PCR et les amorces cochées sur le plasmide passent par
  // ici. Le doublon est donc jugé pareil, la numérotation continue pareil et le compte
  // rendu a la même forme — c'était deux boutons pour une seule intention.
  // Rien n'est écrasé : une séquence déjà connue ne donne pas de note, et un nom de
  // fichier déjà pris est suffixé.
  async ecrirePrimers(liste, plasmide) {
    const dossier = this.dossierAmorces();
    if (!dossier) throw new Error('aucun dossier d\u2019amorces r\u00e9gl\u00e9');
    const d = this.app.vault.getAbstractFileByPath(dossier);
    if (!(d instanceof obsidian.TFolder)) throw new Error(`« ${dossier} » n\u2019est pas un dossier du coffre`);

    const connues = this.sequencesConnues();
    let n = this.prochainNumero();
    const creees = [], deja = [];
    for (const a of liste) {
      const cle = this.cleSeq(a.seq);
      const vu = connues.get(cle);
      if (vu) { deja.push({ nom: a.nom, ...vu }); continue }
      const base = this.nomSur(a.nom);
      let chemin = `${dossier}/${base}.md`;
      for (let i = 2; this.app.vault.getAbstractFileByPath(chemin); i++) chemin = `${dossier}/${base}_${i}.md`;
      const nom = chemin.slice(dossier.length + 1, -3);
      const numero = n++;
      await this.app.vault.create(chemin, this.noteAmorce(nom, numero, a, plasmide));
      // La séquence vient d'entrer dans le coffre : les suivantes de la même fournée la
      // trouveront, sans quoi un couple dont les deux oligos sont identiques passerait deux fois.
      connues.set(cle, { note: nom, chemin, num: numero, lieu: '' });
      creees.push({
        name: nom,
        seq: a.seq,
        desc: `${numero} \u00b7 ${a.doc || ''} \u00b7 sens ${a.sens === 'R' ? '\u2212' : '+'}`,
        note: chemin,
      });
    }
    return { creees, deja };
  }

  // Le couple de l'atelier PCR, ramené à deux amorces ordinaires. Le nom du fichier garde
  // la forme que le coffre connaît : « <plasmide>_F » et « <plasmide>_R ».
  async ecrireCouple(c, plasmide) {
    return this.ecrirePrimers([
      { ...c.f, nom: `${this.nomSur(c.doc)}_F`, sens: 'F', doc: c.doc, couple: c },
      { ...c.r, nom: `${this.nomSur(c.doc)}_R`, sens: 'R', doc: c.doc, couple: c },
    ], plasmide);
  }

  // Le plus grand Number déjà posé dans les dossiers d'amorces, plus un. Mesuré sur le
  // coffre d'essai : 205.
  prochainNumero() {
    let max = 0;
    for (const a of this.lireAmorces()) {
      const fm = this.app.metadataCache.getCache(a.note)?.frontmatter;
      const v = parseInt(fm?.Number, 10);
      if (v > max) max = v;
    }
    return max + 1;
  }

  // Un nom de fichier : pas de séparateur, pas de deux-points, et court.
  nomSur(nom) {
    return (String(nom).replace(/[\\/:*?"<>|#^\[\]]/g, ' ').replace(/\s+/g, ' ').trim() || 'Amorce').slice(0, 40);
  }

  // « EGFP (CDS), AmpR (CDS, partial), ORF 3 » : ce que le produit recouvre sur la
  // matrice, calculé par le pont. Un ORF n'est nommé que s'il tient en entier, son type
  // n'apprend rien de plus que son nom. Huit éléments au plus : au-delà, la ligne cesse
  // d'être lisible et c'est la carte qu'il faut regarder.
  amplifie(couvre) {
    // Un ORF n'est nommé que s'il tient en entier dans le produit : un plasmide en a des
    // centaines sur ses six cadres, et un ORF mordu par l'amplicon n'apprend rien.
    const l = (couvre || []).filter(x => x.type !== 'ORF' || x.entier);
    if (!l.length) return t('rien d’annoté dans cette région');
    const txt = x => x.type === 'ORF' ? x.nom
      : `${x.nom} (${x.type}${x.entier ? '' : ', ' + t('partiel')})`;
    return l.slice(0, 8).map(txt).join(', ')
      + (l.length > 8 ? ', ' + t('et {} de plus', l.length - 8) : '');
  }

  // Où l'oligo lui-même se pose : « EGFP (CDS), 12 bp in » quand il tient entièrement
  // dans l'élément, « across its edge » quand il le mord. C'est ce qu'on veut savoir
  // d'une amorce — dans quel CDS, à quelle distance de son début — plutôt que de
  // recalculer l'amplicon. Un ORF n'est nommé que si l'amorce est dedans.
  poseeSur(sur) {
    const l = (sur || []).filter(x => x.type !== 'ORF' || x.dedans);
    if (!l.length) return t('rien d’annoté à cette position');
    const txt = x => x.type === 'ORF'
      ? t('{}, {} pb après son début', x.nom, x.decale + 1)
      : x.dedans ? t('{} ({}), {} pb après son début', x.nom, x.type, x.decale + 1)
                 : t('{} ({}), à cheval sur son bord', x.nom, x.type);
    return l.slice(0, 4).map(txt).join(', ')
      + (l.length > 4 ? ', ' + t('et {} de plus', l.length - 4) : '');
  }

  // Une note par oligo, dans la forme que les 209 notes du coffre ont déjà et que le
  // modèle « Primer template » propose : la séquence dans « Forward sequence » pour le
  // sens +, dans « Reverse sequence » pour le sens −, un Number qui continue la
  // numérotation du coffre. Les champs qu'on ne connaît pas — dilution, boîte,
  // fournisseur, date de réception — restent vides : les inventer serait pire que les
  // laisser à remplir. Le corps est en anglais quelle que soit la langue de l'interface.
  // Deux provenances, un seul gabarit : un couple conçu dans l'atelier PCR porte en plus
  // ce que l'Atelier sait du produit, une amorce prise sur le plasmide porte ce que son
  // fichier en disait.
  noteAmorce(nom, numero, a, plasmide) {
    const sens = a.sens === 'R' ? 'R' : 'F';
    const champ = sens === 'F' ? this.reglages.champAvant : this.reglages.champArriere;
    const autre = sens === 'F' ? this.reglages.champArriere : this.reglages.champAvant;
    const jour = new Date().toISOString().slice(0, 10);
    const c = a.couple;
    const pos = c ? `${c.debut}–${c.fin}` : `${a.debut}–${a.fin}`;
    return `---
Name: ${nom}
Number: ${numero}
Type: Primer
Purpose: Amplification
${champ}: ${a.seq}
${autre}: ""
Dilution:
Usage:
Comments:
Location:
Stored at:
  - 
Origin:
Link: ${plasmide ? JSON.stringify(`[[${plasmide.replace(/\.md$/, '')}]]`) : ''}
Created: ${jour}
authors:
Tags:
  - Primer
  - Oligonucleotide
  - Amplification
  - PCR
---
# Primer description

+ ${c ? t('Conçue dans Plasmidian sur « {} », {}', a.doc, jour)
      : t('Prise sur « {} » dans Plasmidian, {}', a.doc, jour)}
${t('+ Brin : {}', sens === 'F' ? t('+ (sens direct)') : t('− (sens inverse)'))}
${t('+ Longueur : {} mer', a.len)}
${t('+ Tm : {} °C', a.tm.toFixed(1))}
${t('+ Taux de GC : {} %', Math.round(a.gc * 100))}
${t('+ Pince GC : {}/5', a.pince)}
${t('+ Épingle à cheveux : {} nt', a.epingle)}
${c ? t('+ Produit attendu : {} pb, positions {} de « {} »', c.taille, pos, a.doc) + '\n'
    : t('+ Position : {} de « {} »', pos, a.doc) + '\n'}${t('+ Posée sur : {}', this.poseeSur(a.sur))}
${c ? t('+ Amplifie : {}', this.amplifie(c.couvre)) + '\n' + t('+ Note du couple : {}/100', c.note) + '\n' : ''}${a.desc ? t('+ D’après le fichier : {}', a.desc) + '\n' : ''}
# Tracking
- Received: 
- Stored in: 
- Used in: 

# Source / Link
[Open link](<>)
`;
  }

  // --- Le plasmide, écrit comme note ---------------------------------------------------
  // Une note par plasmide, dans le dossier réglé : ce que la carte montre, pour qu'on
  // puisse lier une amorce, un clonage ou un cahier de manip à un plasmide du coffre
  // plutôt qu'à un fichier binaire. La séquence n'y est pas : le .gb ou le .dna la porte
  // déjà, et la recopier ici en ferait une seconde source qui dérive.
  // Le trait tient la même promesse que sur les notes d'enzymes : au-dessus, Plasmidian
  // réécrit à chaque passage ; en dessous, c'est à vous et rien ne l'efface.
  // Deux écritures, un geste, parce qu'aucune des deux ne remplace l'autre : le fichier
  // porte la séquence, les éléments et les amorces, et c'est lui qu'on relit à la
  // réouverture ; la note porte ce qu'Obsidian sait lire, lier et chercher, plus les
  // lignes de cahier écrites sous le trait.
  // Le fichier d'origine n'est réécrit que s'il peut tout reprendre — .gb, .gbk ou .dna —
  // et s'il tient bien le document affiché. Sinon (FASTA, qui perdrait les annotations,
  // séquence collée sans fichier, ou un autre document devenu actif dans l'Atelier) on
  // pose un .gb dans le dossier des plasmides au lieu d'écraser quoi que ce soit.
  async enregistrerDocument(api, fichier) {
    const p = api.plasmide && api.plasmide();
    if (!p) throw new Error('aucun document ouvert');
    const ext = ((fichier && fichier.extension) || '').toLowerCase();
    const sien = !!fichier && fichier.basename === p.nom && ['gb', 'gbk', 'dna'].includes(ext);
    const sortie = api.sortie(sien ? ext : 'dna');
    let chemin;
    if (sien) {
      if (sortie.octets) await this.app.vault.modifyBinary(fichier, sortie.octets.buffer);
      else await this.app.vault.modify(fichier, sortie.texte);
      chemin = fichier.path;
    } else {
      chemin = await this.ecrireDna(p.nom, sortie.octets);
    }
    // La carte avant la note, pour que la note ait une image à montrer. Si le navigateur
    // refuse de rendre la carte, la note s'écrit quand même : une image manquante ne vaut
    // pas de perdre le journal.
    let carte = '';
    try { carte = await this.ecrireCarte(p.nom, api.carteSVG && api.carteSVG()) } catch {}
    const coffre = (api.amorcesQuiCollent && api.amorcesQuiCollent()) || [];
    const note = await this.ecrirePlasmide({
      ...p, fichier: chemin, carte, amorcesCoffre: coffre, journal: api.journal && api.journal(),
    });
    // Et la réciproque, pour que le lien existe des deux côtés dès le premier enregistrement.
    const lien = `[[${note.chemin.replace(/\.md$/, '')}]]`;
    await this.lierAmorces(new Map(coffre.filter(a => a.note).map(a => [a.note, [lien]])));
    return { fichier: chemin, note: note.chemin, carte };
  }

  // Le fichier que le coffre reçoit quand il n'y en avait pas : un .dna. C'est le format
  // qui garde tout — séquence, éléments, amorces entières avec leur queue 5′, leur
  // description et leur Tm — et donc celui qui rend le plasmide intact à la réouverture.
  async ecrireDna(nom, octets) {
    if (!octets) throw new Error('aucun fichier à écrire');
    const chemin = `${await this.lieuPlasmide(nom)}/${this.nomSur(nom)}.dna`;
    const f = this.app.vault.getAbstractFileByPath(chemin);
    if (f) await this.app.vault.modifyBinary(f, octets.buffer);
    else await this.app.vault.createBinary(chemin, octets.buffer);
    return chemin;
  }

  // Un plasmide, un dossier à son nom : la note, le fichier et la carte ensemble, plutôt
  // que trois fichiers de plus mêlés à ceux de tous les autres plasmides. Un plasmide déjà
  // écrit à plat par une version précédente y reste : on ne déplace pas les fichiers de
  // quelqu'un sans le lui demander, et un lien du coffre qui pointe dessus resterait en
  // l'air. C'est donc l'existence d'un seul de ses fichiers qui décide, pas le réglage.
  async lieuPlasmide(nom) {
    const base = await this.dossierPlasmides(), n = this.nomSur(nom);
    if (['md', 'dna', 'gb', 'gbk', 'svg'].some(e => this.app.vault.getAbstractFileByPath(`${base}/${n}.${e}`))) return base;
    const d = `${base}/${n}`;
    if (!(this.app.vault.getAbstractFileByPath(d) instanceof obsidian.TFolder)) {
      await this.app.vault.createFolder(d);
    }
    return d;
  }

  async dossierPlasmides() {
    const dossier = (this.reglages.dossierPlasmides || '').replace(/\/+$/, '');
    if (!dossier) throw new Error('aucun dossier de plasmides réglé');
    if (!(this.app.vault.getAbstractFileByPath(dossier) instanceof obsidian.TFolder)) {
      await this.app.vault.createFolder(dossier);
    }
    return dossier;
  }

  // « lieu » impose le dossier : la commande qui écrit les notes en série pose chaque note
  // à côté de son fichier, où qu'il soit dans l'arbre, plutôt que dans un dossier à son nom
  // qui l'éloignerait de la carte qu'elle décrit.
  async ecrirePlasmide(p, lieu) {
    const chemin = `${lieu || await this.lieuPlasmide(p.nom)}/${this.nomSur(p.nom)}.md`;
    const f = this.app.vault.getAbstractFileByPath(chemin);
    const avant = f ? await this.app.vault.read(f) : '';
    // Une note qui existe sans porter le trait de Plasmidian vient de l'inventaire : elle
    // a été saisie à la main, son numéro et son texte font autorité. notePlasmide le voit
    // et l'enrichit au lieu de la refaire ; on le compte à part, pour que le bilan le dise.
    const inventaire = !!f && !TRAITS.some(x => avant.includes('\n' + x));
    const texte = this.notePlasmide(p, avant);
    if (!f) await this.app.vault.create(chemin, texte);
    else if (texte !== avant) await this.app.vault.modify(f, texte);
    return { chemin, neuve: !f, change: !f || texte !== avant,
             enrichie: inventaire && texte !== avant };
  }

  notePlasmide(p, avant) {
    let i = -1;
    for (const titre of TRAITS) {
      const j = avant ? avant.indexOf('\n' + titre) : -1;
      if (j >= 0) { i = j; break }
    }
    const trait = t('# Notes du laboratoire');
    const sien = i >= 0 ? avant.slice(i + 1) : trait + '\n\n';
    // Ce que Plasmidian régénère s'arrête au trait ; ce qui suit est à l'utilisateur. On
    // relit quand même la partie du haut, pour ne pas perdre ce qu'un autre geste y avait
    // posé : le lien vers le fichier, l'image de la carte, et le journal déjà écrit.
    const haut = i >= 0 ? avant.slice(0, i) : avant;
    const ligne = (re) => ((haut.match(re) || [])[1] || '').trim();
    const lien = p.fichier ? `[[${p.fichier}]]` : ligne(/^Link: *(.*)$/m).replace(/^"|"$/g, '');
    const carte = p.carte ? `![[${p.carte}]]` : ligne(/^(!\[\[.*\]\])$/m);
    // Les amorces du coffre qui tombent sur ce plasmide, en liens : c'est ce qui fait que
    // le graphe d'Obsidian et les rétroliens répondent à « quel oligo pour quel plasmide ».
    // Comme le lien vers le fichier et la carte, si le geste en cours ne sait pas qui colle
    // on garde ce que la note portait déjà plutôt que de l'effacer.
    const coffre = p.amorcesCoffre;
    const lienNote = x => `"[[${String(x).replace(/\.md$/, '')}]]"`;
    const propAmorces = coffre
      ? [...new Set(coffre.map(a => a.note).filter(Boolean))].sort()
          .map(x => `  - ${lienNote(x)}\n`).join('')
      : (haut.match(/^Primers:\n((?:  - .*\n)+)/m) || ['', ''])[1];
    // Ces trois champs-là sont à l'utilisateur : ce qu'il a écrit vaut mieux que ce que le
    // plugin saurait en dire. On relit donc la note, et l'import ne les remplit que s'ils
    // étaient vides. « Available at » dit où on peut l'obtenir — au labo, à l'institut, chez un
    // collaborateur — et un plasmide peut être à plusieurs endroits à la fois.
    const champUn = cle => ((haut.match(new RegExp('^' + cle + ': *(.*)$', 'm')) || [])[1] || '').trim();
    const champListe = cle =>
      (haut.match(new RegExp('^' + cle + ':\\n((?:  - .*\\n)+)', 'm')) || ['', ''])[1];
    const dispo = champListe('Available at')
      || [].concat(p.disponibleA || []).filter(Boolean)
           .map(x => `  - ${JSON.stringify(String(x))}\n`).join('');
    const lieu = champUn('Location') || String(p.rangement || '');
    const provenance = champUn('Origin') || String(p.provenance || '');
    // Le numéro du laboratoire, donné à l'import, et la résistance lue sur la carte. Comme
    // les trois champs du dessus, ce que la note portait déjà l'emporte : un numéro change
    // de main, pas de plasmide.
    const code = champUn('Code') || String(p.code || '');
    const resistance = champUn('Resistance') || resistances(p.elements).join(', ');
    // Les champs du modèle du coffre — « Template/Plasmid template.md ». Plasmidian n'en
    // remplit que trois : le nom, la taille et la résistance, qu'il lit sur la carte. Les
    // autres restent au laboratoire, et ce qui y a été écrit à la main tient toujours.
    const modele = ['Insert', 'Part', 'Mutation', 'Fluorescence', 'Species', 'Position',
                    'Vector', 'Description', 'Access Number', 'MTA or Published'];
    const garde = Object.fromEntries(modele.map(c => [c, champUn(c)]));
    const range = champUn('Stored') || '""';
    const entre = champUn('Created or imported') || new Date().toISOString().slice(0, 10);
    const jour = new Date().toISOString().slice(0, 10);
    const el = p.elements || [];
    const tableau = el.length
      ? t('| Élément | Type | Position | pb | Brin |')
        + '\n| --- | --- | --- | --- | --- |\n'
        + el.map(x => `| ${x.nom} | ${x.type} | ${x.debut}–${x.fin} | ${x.pb} | ${x.sens || '—'} |`).join('\n') + '\n'
      : t('Aucun élément annoté sur cette carte.') + '\n';
    const log = this.journalNote(haut, p.journal);
    // En clair, et pas seulement comptées : une note qui dit « 4 amorces » n'apprend rien
    // à qui n'a pas l'application. Celui qui reçoit la note doit pouvoir refaire la manip.
    const amorces = (p.amorcesListe || []).length
      ? t('## Amorces') + '\n\n'
        + t('| Amorce | Séquence | Brin | Position | Longueur | Tm | Au coffre | Note |')
        + '\n| --- | --- | --- | --- | --- | --- | --- | --- |\n'
        + p.amorcesListe.map(a => {
            const v = (coffre || []).find(c => c.seq === a.seq && c.note);
            return `| ${a.nom} | \`${a.seq}\` | ${a.sens} | ${a.debut}–${a.fin} `
              + `| ${a.len} nt | ${Number.isFinite(a.tm) ? a.tm.toFixed(1) + ' °C' : '—'} `
              + `| ${v ? `[[${v.note.replace(/\.md$/, '')}]]` : '—'} | ${a.desc || '—'} |`;
          }).join('\n') + '\n\n'
      : '';
    const enz = (p.enzymes || []).filter(e => e.coupures.length);
    const enzTab = enz.length
      ? t('## Enzymes posées sur la carte') + '\n\n'
        + (p.jeu ? t('Jeu : {}', p.jeu) + '\n\n' : '')
        + t('| Enzyme | Site | Coupe en |') + '\n| --- | --- | --- |\n'
        + enz.slice(0, 40).map(e => `| ${e.nom} | ${e.site} | ${e.coupures.join(', ')} |`).join('\n')
        + '\n' + (enz.length > 40 ? t('et {} autres', enz.length - 40) + '\n' : '') + '\n'
      : '';
    // Le bloc de Plasmidian : tout ce que le fichier de carte apprend. Il sert aux deux
    // sortes de notes — la sienne, qu'il ouvre, et celle de l'inventaire, où il se pose
    // sous le texte du laboratoire.
    const bloc = `${t('# Description du plasmide')}

${t('+ Longueur : {} pb, {}', p.pb, p.circulaire ? t('circulaire') : t('linéaire'))}
${t('+ Éléments annotés : {}', el.length)}
${t('+ Amorces sur la carte : {}', p.amorces)}
${p.origine ? t('+ Origine : {}', p.origine) + '\n' : ''}${p.fichier ? t('+ Fichier : {}', `[[${p.fichier}]]`) + '\n' : ''}
${tableau}
${amorces}${enzTab}${log}${carte ? `${t('## Carte')}\n\n${carte}\n\n` : ''}${t('Tout ce qui précède ce trait est réécrit à chaque enregistrement depuis Plasmidian. Écrivez sous le trait.')}
`;
    // Une note de l'inventaire, écrite à la main avant Plasmidian : son frontmatter et son
    // texte font autorité au laboratoire. On n'y touche pas ; le fichier n'apporte que ce
    // qui manquait, et son bloc va sous le texte.
    if (avant && i < 0) {
      // Sans frontmatter il n'y a rien où poser les champs, et le texte est tout ce que la
      // note porte : on la laisse telle quelle plutôt que d'y toucher à l'aveugle.
      return /^---\n/.test(avant) ? this.enrichirNote(avant, p, bloc) : avant;
    }

    // L'ordre et les noms sont ceux du modèle du coffre, pour qu'une note écrite ici et une
    // note saisie à la main se lisent et se trient de la même façon. Plasmidian ajoute
    // ensuite les siens : où l'obtenir, le fichier de carte et les amorces qui collent.
    return `---
Plasmid: ${p.nom}
Type: Plasmid
${modele.slice(0, 5).map(c => `${c}: ${garde[c]}`.trimEnd()).join('\n')}
${`Code: ${code}`.trimEnd()}
${modele.slice(5, 7).map(c => `${c}: ${garde[c]}`.trimEnd()).join('\n')}
${`Resistance: ${resistance}`.trimEnd()}
Size: ${p.pb}
${modele.slice(7).map(c => `${c}: ${garde[c]}`.trimEnd()).join('\n')}
Created or imported: ${entre}
Stored: ${range}
${`Origin: ${provenance}`.trimEnd()}
Available at:
${dispo}${`Location: ${lieu}`.trimEnd()}
Link: ${lien ? JSON.stringify(lien) : ''}
Primers:
${propAmorces}authors:
Tags:
  - Plasmid
  - Plasmidian
---
${bloc}
${sien}`;
  }

  // Enrichir une note de l'inventaire plutôt que la refaire. Les 1562 notes du coffre
  // partagé ont été saisies à la main : leur numéro, leur insert, leur vecteur, leur texte
  // sont la référence. On ne remplit qu'un champ vide, on n'ajoute une clé que si elle
  // manque, et le bloc de Plasmidian se pose après le texte du laboratoire.
  enrichirNote(avant, p, bloc) {
    const m = avant.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
    if (!m) return avant;
    let tete = m[1];
    const corps = m[2];
    const remplir = (cle, val) => {
      if (!val) return;
      const vide = new RegExp('^' + cle + ': *$', 'm');
      if (vide.test(tete)) tete = tete.replace(vide, `${cle}: ${val}`);
      else if (!new RegExp('^' + cle + ':', 'm').test(tete)) tete += `\n${cle}: ${val}`;
    };
    remplir('Size', p.pb);
    remplir('Resistance', resistances(p.elements).join(', '));
    remplir('Link', p.fichier ? JSON.stringify(`[[${p.fichier}]]`) : '');
    const notes = [...new Set((p.amorcesCoffre || []).map(a => a.note).filter(Boolean))].sort();
    if (notes.length && !/^Primers:/m.test(tete)) {
      tete += '\nPrimers:\n'
        + notes.map(x => `  - "[[${x.replace(/\.md$/, '')}]]"`).join('\n');
    }
    // Le bloc d'un passage précédent est remplacé, pas doublé.
    let j = -1;
    for (const titre of TITRES_BLOC) {
      const k = corps.indexOf(titre);
      if (k >= 0) { j = k; break }
    }
    const sien = (j >= 0 ? corps.slice(0, j) : corps).trimEnd();
    return `---\n${tete}\n---\n${sien}\n\n${bloc}`;
  }

  // Le journal de travail : ce que l'Atelier a fait au plasmide depuis qu'on l'a ouvert,
  // ajouté à ce que la note portait déjà. L'Atelier oublie au bout de cinquante pas et à
  // la fermeture de la vue ; la note, elle, garde tout — c'est tout l'intérêt de l'écrire
  // ici. Une ligne déjà présente n'est pas doublée : l'heure et l'intitulé font la clé.
  // ponytail: le journal grandit sans limite. C'est voulu — un cahier de manip ne perd
  // pas ses pages. Le jour où une note devient illisible, c'est une purge à la main.
  journalNote(haut, journal) {
    const titres = ['## Journal de travail', '## Work log'];
    let bloc = '';
    for (const titre of titres) {
      const d = haut.indexOf(titre);
      if (d < 0) continue;
      const reste = haut.slice(d + titre.length);
      const f = reste.search(/\n(#|!\[\[)/);
      bloc = f < 0 ? reste : reste.slice(0, f);
      break;
    }
    const lignes = bloc.split('\n').map(l => l.trim()).filter(l => l.startsWith('+ '));
    const vues = new Set(lignes);
    const date = ms => {
      const d = new Date(ms), n = x => String(x).padStart(2, '0');
      return `${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())} ${n(d.getHours())}:${n(d.getMinutes())}`;
    };
    for (const h of journal || []) {
      const l = `+ ${date(h.quand)} — ${h.quoi}`;
      if (!vues.has(l)) { vues.add(l); lignes.push(l) }
    }
    if (!lignes.length) return '';
    lignes.sort();
    return `${t('## Journal de travail')}\n\n${lignes.join('\n')}\n\n`;
  }

  // La carte du plasmide, en SVG, à côté de sa note. Un seul fichier par plasmide, réécrit
  // à chaque enregistrement : une image par passage ferait cinquante images par semaine.
  async ecrireCarte(nom, svg, lieu) {
    if (!svg) return '';
    const chemin = `${lieu || await this.lieuPlasmide(nom)}/${this.nomSur(nom)}.svg`;
    const f = this.app.vault.getAbstractFileByPath(chemin);
    if (f) await this.app.vault.modify(f, svg);
    else await this.app.vault.create(chemin, svg);
    return chemin;
  }

  // Les préférences de l'Atelier : lues là où l'Atelier les lit, écrites là aussi, et
  // appliquées tout de suite aux vues ouvertes — chaque vue a son propre Atelier, donc
  // son propre PREF, et elles partagent le même localStorage.
  prefsAtelier() {
    let v = {};
    try { v = JSON.parse(localStorage.getItem(PREFKEY_ATELIER) || '{}') || {} } catch {}
    return { ...PREFS_DEFAUT, ...v };
  }

  vuesAtelier() {
    return this.app.workspace.getLeavesOfType(TYPE)
      .map(f => f.view).filter(v => v && v.api && v.api.pref);
  }

  reglePref(cle, val) {
    const avant = this.prefsAtelier()[cle];
    const vues = this.vuesAtelier();
    if (vues.length) { for (const v of vues) v.api.pref(cle, val) }
    else {
      const r = this.prefsAtelier();
      r[cle] = val;
      try { localStorage.setItem(PREFKEY_ATELIER, JSON.stringify(r)) } catch {}
    }
    if (cle === 'lang' && val !== avant) this.apresLangue();
  }

  // La langue est celle de l'interface, et elle s'arrête à l'interface : les commandes et
  // le ruban suivent, les notes du coffre ne bougent pas. Elles sont les données, pas
  // l'affichage, et elles ne se réécrivent que par une commande lancée exprès.
  apresLangue() {
    this.enregistreCommandes();
    for (const [b, nom] of [[this.ruban, t('Ouvrir Plasmidian')],
                            [this.rubanRecherche, t('Chercher une séquence dans les plasmides')]]) {
      if (!b) continue;
      b.setAttribute('aria-label', nom);
      b.title = nom;
    }
    // Le panneau de droite est dessiné une fois pour toutes à son ouverture : on le
    // redessine, sinon il garde ses mots d'avant jusqu'à ce qu'on le ferme.
    for (const f of this.app.workspace.getLeavesOfType(TYPE_RECHERCHE)) f.view?.onOpen?.();
  }

  // Les listes que seul l'Atelier connaît : sans vue ouverte, on n'invente rien et le
  // réglage n'apparaît pas plutôt que d'afficher une liste fausse.
  tmPresets() {
    const v = this.vuesAtelier()[0];
    return v && v.api.tmPresets ? v.api.tmPresets() : [];
  }

  tablesCodons() {
    const v = this.vuesAtelier()[0];
    return v && v.api.tablesCodons ? v.api.tablesCodons() : [];
  }

  ouvrirReglages() {
    this.app.setting.open();
    this.app.setting.openTabById(this.manifest.id);
  }

  // Nom d'enzyme → chemin de sa note. Les mêmes notes que celles servies à l'Atelier :
  // une enzyme qu'on n'a pas n'est pas dans la liste, donc elle n'a pas de lien à poser.
  notesEnzymes() {
    const m = new Map();
    for (const e of this.lireEnzymes()) if (e.note) m.set(e.name, e.note);
    return m;
  }

  // Un Atelier de service, qui ne dessine rien : il ne sert qu'à lire des fichiers. La
  // recherche de séquence doit marcher sans qu'aucun plasmide soit ouvert, et le lecteur
  // de fichiers vit dans l'Atelier — on ne le recopie pas ici. Monté une fois, gardé.
  // Son hôte n'est attaché à rien : rien de ce qu'il dessine n'arrive à l'écran.
  // Les Bases d'abord, comme à l'ouverture d'une vue : quand la liste des amorces vient
  // d'une Base, elle n'existe pas encore au démarrage du plugin, et un lecteur né trop tôt
  // ne saurait dire quelle amorce tombe sur quel plasmide.
  async lecteur() {
    if (this._lecteur) return this._lecteur;
    await this.chargeBases();
    const hote = document.createElement('div');
    // Attaché, mais hors de l'écran. La carte est dessinée en relevant les couleurs et les
    // tailles calculées sur les éléments ; un hôte détaché n'en a aucune, et le SVG sort
    // noir, avec des « NaN » partout. « display:none » ne suffirait pas non plus : il faut
    // que la mise en page ait eu lieu. On le pose donc loin, à gauche de tout.
    hote.style.cssText = 'position:fixed;left:-99999px;top:0;width:1200px;height:900px;'
      + 'pointer-events:none;opacity:0';
    hote.setAttribute('aria-hidden', 'true');
    hote.setAttribute('data-plasmidian-lecteur', '');
    document.body.appendChild(hote);
    this.register(() => hote.remove());
    const racine = hote.attachShadow({ mode: 'open' });
    const feuilleStyle = document.createElement('style');
    feuilleStyle.textContent = CSS_ATELIER;
    racine.appendChild(feuilleStyle);
    const corps = document.createElement('div');
    corps.className = 'corps';
    corps.innerHTML = CORPS_ATELIER;
    racine.appendChild(corps);
    // « service » dit au pont de ne poser aucun écouteur : rien n'est destiné à ce lecteur.
    const api = { service: true };
    // Avec les listes du coffre : sans la bibliothèque d'amorces il ne saurait pas laquelle
    // tombe sur quel plasmide, et sans les enzymes du laboratoire sa carte ne serait pas
    // celle que la vue dessine. Il ne POSE rien pour autant : poser est un geste.
    demarrerAtelier(hote, racine, corps, document, api, this.listesDuCoffre(), window.localStorage);
    return (this._lecteur = api);
  }

  // Son hôte est dans la page : le jeter sans le retirer en laisserait un par série.
  jetteLecteur() {
    this._lecteur = null;
    for (const h of document.querySelectorAll('div[data-plasmidian-lecteur]')) h.remove();
  }

  // Un plasmide ouvert sans vue : le lecteur de service le lit et rend tout ce que la vue
  // rendrait, la carte comprise. C'est le seul chemin pour les notes en série, pour le bloc
  // de code d'une note et pour l'aperçu au survol — trois endroits sans onglet ouvert.
  // ponytail: le lecteur garde chaque document ouvert, comme l'Atelier le fait partout
  // ailleurs. Sur quelques centaines de plasmides cela reste quelques dizaines de
  // méga-octets ; au-delà, il faudrait refermer le document entre deux fichiers.
  async litPlasmide(fichier) {
    const api = await this.lecteur();
    api.ouvrirOctets(new Uint8Array(await this.app.vault.readBinary(fichier)), fichier.name);
    return api;
  }

  // Un dossier de cartes devient une base de données : chaque .dna, .gb ou .fasta posé là
  // reçoit sa note à côté de lui, avec sa carte, et une Base s'écrit au-dessus du dossier.
  // Les sous-dossiers sont parcourus — on range ses plasmides comme on veut.
  // Ce que la note porte sous le trait n'est jamais touché, comme à l'enregistrement.
  // L'écriture elle-même, avec son avancement et son bilan, une fois le tableau d'import
  // rempli. « saisies » peut être nul : on écrit alors sans rien remplir.
  async lancerImport(saisies) {
    const avis = new obsidian.Notice(t('Plasmidian : lecture des plasmides…'), 0);
    try {
      const b = await this.ecrireNotesPlasmides((fait, total) =>
        avis.setMessage(t('Plasmidian : lecture des plasmides… {} sur {}', fait, total)), saisies);
      avis.hide();
      new obsidian.Notice(
        t('Plasmidian : {} plasmide(s) lu(s), {} note(s) créée(s), {} remise(s) d’aplomb, {} inchangée(s).',
          b.lus, b.neuves, b.remises, b.inchangees)
        + (b.base ? ' ' + t('Base écrite : {}.', b.base) : '')
        + (b.enrichies.length ? ' ' + t('{} note(s) de l’inventaire enrichie(s) sans rien écraser : {}',
            b.enrichies.length, b.enrichies.slice(0, 3).join(', ')) : '')
        + (b.ecartes.length ? ' ' + t('{} fichier(s) écarté(s), le même plasmide étant là dans un format plus riche : {}',
            b.ecartes.length, b.ecartes.slice(0, 3).join(', ')) : '')

        + (b.ratees.length ? ' ' + t('Échec sur {} : {}', b.ratees.length, b.ratees.slice(0, 3).join(', ')) : ''),
        10000);
      return b;
    } catch (e) {
      avis.hide();
      new obsidian.Notice(t('Plasmidian : aucune note écrite — {}', e.message));
      throw e;
    }
  }

  // Les détenteurs connus : ceux des réglages, plus ceux que les notes du coffre portent
  // déjà. Une place saisie une fois ne se retape jamais.
  lieuxConnus() {
    const vus = new Set((this.reglages.lieuxPlasmides || []).filter(Boolean));
    for (const f of this.app.vault.getMarkdownFiles()) {
      const fm = this.app.metadataCache.getFileCache(f)?.frontmatter;
      for (const x of [].concat(fm?.['Available at'] || [])) {
        const v = String(x).trim();
        if (v) vus.add(v);
      }
    }
    return [...vus];
  }

  // Le numéro que le laboratoire donne à SES plasmides, et à eux seuls : un plasmide qu'on
  // ne fait que consulter ailleurs n'entre pas à son catalogue. On prend la suite de la
  // série plutôt que de boucher ses trous — un numéro retiré a servi, et le rendre à un
  // autre plasmide ferait mentir les cahiers.
  codesPris() {
    const lab = [], noms = new Set();
    for (const f of this.app.vault.getMarkdownFiles()) {
      const fm = this.app.metadataCache.getFileCache(f) && this.app.metadataCache.getFileCache(f).frontmatter;
      if (!fm) continue;
      if (fm.Plasmid || fm.Name || /plasmid/i.test(String(fm.Type || '')))
        noms.add(String(fm.Plasmid || fm.Name || f.basename).toLowerCase());
      const n = parseInt(fm.Code, 10);
      const ou = [].concat(fm['Available at'] || []).map(x => String(x).toLowerCase());
      if (Number.isFinite(n) && (ou.includes('lab') || /(^|\/)lab\//i.test(f.path))) lab.push(n);
    }
    return { lab, noms };
  }

  async ajouterLieu(nom) {
    const l = this.reglages.lieuxPlasmides || (this.reglages.lieuxPlasmides = []);
    if (l.includes(nom)) return;
    l.push(nom);
    await this.saveData(this.reglages);
  }

  // Les fichiers de cartes du dossier, sous-dossiers compris. Le tableau d'import a
  // besoin de cette liste avant qu'une seule note soit écrite.
  async plasmidesDuDossier() {
    return (await this.cartesDuDossier()).gardes;
  }

  // Les cartes du dossier, avec celles qu'on écarte. Un même plasmide exporté en plusieurs
  // formats porte le même nom de fichier : on n'en lit qu'un, le plus riche, et l'import
  // dit lesquels il a laissés de côté plutôt que de les lire pour rien et de se disputer
  // la note.
  async cartesDuDossier() {
    const base = await this.dossierPlasmides();
    const tous = this.app.vault.getFiles()
      .filter(f => EXT.includes((f.extension || '').toLowerCase()) && dans(f.path, base))
      .sort((a, b) => a.path.localeCompare(b.path, 'fr'));
    const rang = f => RANG.indexOf((f.extension || '').toLowerCase());
    const meilleur = new Map();
    for (const f of tous) {
      const cle = `${(f.parent && f.parent.path) || ''}/${f.basename.toLowerCase()}`;
      const vu = meilleur.get(cle);
      if (!vu || rang(f) < rang(vu)) meilleur.set(cle, f);
    }
    const gardes = [...meilleur.values()].sort((a, b) => a.path.localeCompare(b.path, 'fr'));
    const pris = new Set(gardes.map(f => f.path));
    return { gardes, ecartes: tous.filter(f => !pris.has(f.path)) };
  }

  // « saisies » : ce que le tableau d'import a recueilli, par chemin de fichier. Ces
  // valeurs ne servent qu'aux notes qui ne les portent pas déjà.
  async ecrireNotesPlasmides(avance, saisies) {
    const base = await this.dossierPlasmides();
    // Un lecteur neuf : il garde les listes du coffre telles qu'elles étaient à sa
    // naissance, et il garde aussi chaque document ouvert. Le jeter avant une série, c'est
    // repartir des amorces d'aujourd'hui et rendre la mémoire de la série précédente.
    this.jetteLecteur();
    const { gardes: fichiers, ecartes } = await this.cartesDuDossier();
    const bilan = { total: fichiers.length, lus: 0, neuves: 0, remises: 0, inchangees: 0,
                    ratees: [], enrichies: [], ecartes: ecartes.map(f => f.name), amorces: 0 };
    // Une amorce tombe souvent sur plusieurs plasmides : on rassemble d'abord, on écrit
    // sa note une seule fois à la fin.
    const parAmorce = new Map();
    // Relire un plasmide, c'est analyser sa séquence et redessiner sa carte : une demi-
    // seconde, soit un quart d'heure pour un coffre de mille, même quand trois fichiers
    // seulement ont bougé depuis la fois d'avant. Une note plus récente que son fichier et
    // qui porte déjà le bloc de Plasmidian dirait mot pour mot ce qu'une relecture dirait :
    // on la laisse. Sauf si le plugin a changé de version entre-temps — le bloc d'hier n'est
    // pas celui d'aujourd'hui — ou si la ligne vient d'être saisie dans la grille d'import.
    const complet = this.reglages.versionNotes !== this.manifest.version;
    const notes = complet ? new Map() : this.notesParFichier();
    for (const [i, f] of fichiers.entries()) {
      if (avance) avance(i + 1, fichiers.length);
      const lieu = f.parent && f.parent.path && f.parent.path !== '/' ? f.parent.path : base;
      if (!complet && !(saisies && saisies.has(f.path)) && this.noteAJour(f, notes)) {
        bilan.inchangees++;
        continue;
      }
      try {
        const api = await this.litPlasmide(f);
        const p = api.plasmide();
        const coffre = (api.amorcesQuiCollent && api.amorcesQuiCollent()) || [];
        const carte = await this.ecrireCarte(p.nom, api.carteSVG && api.carteSVG(), lieu);
        const saisie = (saisies && saisies.get(f.path)) || {};
        const r = await this.ecrirePlasmide(
          { ...p, fichier: f.path, carte, amorcesCoffre: coffre,
            disponibleA: saisie.disponibleA, provenance: saisie.provenance, code: saisie.code,
            journal: api.journal && api.journal() }, lieu);
        for (const a of coffre) {
          if (!a.note) continue;
          if (!parAmorce.has(a.note)) parAmorce.set(a.note, []);
          parAmorce.get(a.note).push(`[[${r.chemin.replace(/\.md$/, '')}]]`);
        }
        bilan.lus++;
        if (r.enrichie) bilan.enrichies.push(f.name);
        else if (r.neuve) bilan.neuves++; else if (r.change) bilan.remises++; else bilan.inchangees++;
      } catch (e) { bilan.ratees.push(`${f.name} (${e.message})`) }
    }
    bilan.amorces = await this.lierAmorces(parAmorce);
    bilan.base = await this.ecrireBasePlasmides(base);
    if (complet) {
      this.reglages.versionNotes = this.manifest.version;
      await this.saveData(this.reglages);
    }
    return bilan;
  }

  // Quelle note vient de quel fichier, et que sait-on déjà d'elle : tout vient des en-têtes
  // qu'Obsidian garde en mémoire, sans ouvrir un seul fichier. Sur un coffre monté par le
  // réseau, c'est toute la différence — ouvrir mille notes pour les relire, c'est mille
  // allers-retours vers le serveur, et l'import met un quart d'heure au lieu d'une seconde.
  //
  // La propriété Link dit d'où vient la note, et elle seule : deviner son nom d'après celui
  // du fichier se trompe une fois sur deux, une note portant le nom du plasmide, qui est
  // souvent celui que SnapGene a écrit dedans. Link et Size ensemble disent aussi que
  // Plasmidian est passé : le modèle du coffre les laisse vides, personne ne les remplit à
  // la main. Une note de l'inventaire sans eux sera relue, et enrichie.
  notesParFichier() {
    const m = new Map();
    for (const f of this.app.vault.getMarkdownFiles()) {
      const fm = this.app.metadataCache.getFileCache(f) && this.app.metadataCache.getFileCache(f).frontmatter;
      if (!fm || !fm.Size) continue;
      const c = String(fm.Link || '').match(/\[\[(.+?)\]\]/);
      if (c) m.set(c[1], f);
    }
    return m;
  }

  // Une note plus jeune que son fichier dit ce qu'une relecture dirait. Pas de note trouvée,
  // on relit — se tromper de ce côté coûte du temps, l'autre côté coûte une note qui ment.
  noteAJour(f, notes) {
    const n = notes.get(f.path);
    return !!n && !!n.stat && n.stat.mtime >= f.stat.mtime;
  }

  // La réciproque du lien : la note de l'amorce dit sur quels plasmides elle tombe. Une
  // propriété de plus, comme « au labo » sur les enzymes ; le reste de la note n'est pas
  // lu et rien n'y est effacé. Un plasmide retiré du coffre laisse donc son lien derrière
  // lui, en lien mort — on préfère ça à une note d'amorce que le plugin élague tout seul.
  async lierAmorces(parAmorce) {
    let n = 0;
    for (const [chemin, plasmides] of parAmorce) {
      const f = this.app.vault.getAbstractFileByPath(chemin);
      if (!(f instanceof obsidian.TFile)) continue;
      await this.app.fileManager.processFrontMatter(f, m => {
        const a = [].concat(m.Plasmids || []).map(String).filter(Boolean);
        for (const x of plasmides) if (!a.includes(x)) a.push(x);
        a.sort();
        m.Plasmids = a;
      });
      n++;
    }
    return n;
  }

  // La Base des plasmides, écrite une seule fois : ensuite elle est à vous, avec vos
  // colonnes et vos vues. Les colonnes sont les propriétés que la note porte déjà.
  async ecrireBasePlasmides(dossier) {
    const chemin = `${dossier}.base`;
    if (this.app.vault.getAbstractFileByPath(chemin)) return '';
    const colonnes = ['file.name', 'Length', 'Topology', 'Features', 'Primers',
      'Available at', 'Location', 'Origin', 'Link', 'Created'];
    await this.app.vault.create(chemin,
      'views:\n' + vueBase('All plasmids', dossier, 'Type == "Plasmid"', colonnes));
    return chemin;
  }

  // Le SVG de la carte, prêt à être posé dans une page d'Obsidian : sans sa déclaration
  // XML, et sans ses dimensions en dur, pour qu'il prenne la largeur qu'on lui donne.
  carteDansLaPage(api, ou) {
    const svg = (api.carteSVG && api.carteSVG()) || '';
    if (!svg) return null;
    ou.innerHTML = svg.replace(/^<\?xml[^>]*\?>\s*/, '');
    const e = ou.querySelector('svg');
    if (e) { e.removeAttribute('width'); e.removeAttribute('height') }
    return e;
  }

  // Le fichier de plasmide que ce texte désigne : « pUC19 », « [[pUC19.dna]] » ou un
  // chemin. C'est metadataCache qui résout, donc exactement comme un lien de note.
  fichierPlasmide(texte, depuis) {
    const f = this.fichierDuLien(texte, depuis);
    return f && EXT.includes((f.extension || '').toLowerCase()) ? f : null;
  }

  fichierDuLien(texte, depuis) {
    const nom = String(texte || '').trim().replace(/^!?\[\[/, '').replace(/\]\]$/, '')
      .split('|')[0].trim();
    if (!nom) return null;
    return this.app.metadataCache.getFirstLinkpathDest(nom, depuis || '');
  }

  // La recherche d'une séquence dans les plasmides du coffre. Le fichier porte la séquence,
  // la note non : un .dna est binaire et un .gb écrit la séquence en blocs de dix bases
  // numérotés, donc la recherche d'Obsidian ne peut rien y trouver. Les séquences déjà lues
  // sont gardées, avec la date du fichier : une deuxième recherche ne relit rien.
  async chercherSequence(motif, avance) {
    const api = await this.lecteur();
    const base = (this.reglages.dossierPlasmides || '').replace(/\/+$/, '');
    const fichiers = this.app.vault.getFiles()
      .filter(f => EXT.includes((f.extension || '').toLowerCase()))
      .filter(f => !base || f.path.startsWith(base + '/'))
      .sort((a, b) => a.path.localeCompare(b.path, 'fr'));
    this.seqLues = this.seqLues || new Map();
    const trouves = [], illisibles = [];
    for (const [i, f] of fichiers.entries()) {
      if (avance) avance(i + 1, fichiers.length);
      let lu = this.seqLues.get(f.path);
      if (!lu || lu.date !== (f.stat && f.stat.mtime)) {
        try {
          const octets = new Uint8Array(await this.app.vault.readBinary(f));
          const d = api.lireSeq(octets, f.name);
          lu = d ? { ...d, date: f.stat && f.stat.mtime } : null;
        } catch { lu = null }
        if (lu) this.seqLues.set(f.path, lu); else this.seqLues.delete(f.path);
      }
      if (!lu) { illisibles.push(f.path); continue }
      const sites = api.sitesDans(lu.seq, lu.circulaire, motif);
      if (sites.length) trouves.push({ nom: lu.nom, chemin: f.path, pb: lu.seq.length, sites });
    }
    return { lus: fichiers.length - illisibles.length, illisibles, trouves };
  }

  // Le panneau de droite, là où Obsidian met le calendrier et les notes liées : il reste
  // ouvert à côté du plasmide, et on y revient sans rien fermer.
  async ouvrirRecherche() {
    const deja = this.app.workspace.getLeavesOfType(TYPE_RECHERCHE)[0];
    // Le bandeau de droite peut être absent (replié dans une fenêtre détachée) : plutôt
    // qu'un panneau qui ne s'ouvre pas, un onglet ordinaire.
    const feuille = deja || this.app.workspace.getRightLeaf(false) || this.app.workspace.getLeaf('tab');
    if (!deja) await feuille.setViewState({ type: TYPE_RECHERCHE, active: true });
    this.app.workspace.revealLeaf(feuille);
    return feuille;
  }

  async ouvrir() {
    const feuille = this.app.workspace.getLeaf('tab');
    await feuille.setViewState({ type: TYPE, active: true });
    this.app.workspace.revealLeaf(feuille);
    return feuille.view;
  }
};
