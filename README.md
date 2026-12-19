# Plasmidian

An Obsidian plugin for working with plasmid DNA inside your vault: maps, sequences,
restriction enzymes, virtual gels, primers, cloning, CRISPR and alignments. Your lab
objects stay ordinary notes; the plugin reads them through Obsidian's metadata cache and
Bases, so it works with the folders and properties your lab already uses.

![Plasmid map](atelier/docs/images/vue-carte.png)

## Features

- Opens `.gb`, `.gbk`, `.fasta`, `.dna`, `.xdna` and `.ab1` files from the vault in a
  dedicated view: circular or linear map, annotated sequence, features, ORFs, history.
- Restriction enzymes from a bundled REBASE catalogue, filtered by the enzymes your lab
  actually owns (read from a Base or from inventory notes).
- Primers read from your primer notes, with Tm, GC content and secondary structures;
  new primers are written back as notes.
- Virtual agarose gel, PCR, reaction mixes, site-directed mutagenesis, codon tables.
- Cloning simulation: restriction/ligation, Gibson, Golden Gate, Gateway, TA/TOPO.
- CRISPR guide design.
- Alignments: against a reference (including Sanger `.ab1` reads) and multiple
  alignment of DNA or protein sequences, with logo, similarity tree and FASTA, CLUSTAL
  or Stockholm export. An `alignement` code block shows an alignment inside any note.
- Plasmid notes created from opened files, and a search across all plasmids of the vault.
- Interface in English or French.

Desktop only. Network access happens only when you ask for it: sequence search in
public databases (NCBI and others) from the Import tool, and sending a region to CHOPCHOP
or CRISPOR from the CRISPR tool.

## Install

Requires Node.js. From the repository:

```bash
node scripts/construire.mjs
```

This writes `main.js`, `manifest.json` and `styles.css` to `dist/`. Copy them to
`<vault>/.obsidian/plugins/plasmidian/` and enable the plugin. To install directly into a
vault:

```bash
node scripts/construire.mjs --coffre /path/to/vault --conf .obsidian
```

## Setup

In the plugin settings, choose the Base that lists your primers, the names of the
properties holding their forward and reverse sequences, the Base or inventories listing
your enzymes, and the folder where plasmid notes go. A few names are still fixed: the
property that holds enzyme sets (`In_lab`), the REBASE catalogue folder when no enzyme
Base is chosen, and the `lab` holder used to number plasmids.

## Documentation

Detailed documentation, in French, is in [LISEZMOI.md](LISEZMOI.md).

## License

MIT, see [LICENSE](LICENSE). The enzyme catalogue (`src/enzymes-rebase.json`) comes from
REBASE and keeps its own terms: free for academic use, with citation.
