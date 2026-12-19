/* --- Banques de séquences : adresse du fichier et de la fiche --- */
const BANKS={
  ncbi:{name:'NCBI Nucleotide (GenBank, avec les éléments annotés)',ph:'NM_000249.4, NC_005816, U00096…',
    file:a=>`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=nuccore&id=${encodeURIComponent(a)}&rettype=gbwithparts&retmode=text`,
    page:a=>`https://www.ncbi.nlm.nih.gov/nuccore/${encodeURIComponent(a)}`,search:q=>`https://www.ncbi.nlm.nih.gov/nuccore/?term=${encodeURIComponent(q)}`},
  ncbiprot:{name:'NCBI Protein (GenPept)',ph:'NP_000240.1, P53_HUMAN…',
    file:a=>`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=protein&id=${encodeURIComponent(a)}&rettype=fasta&retmode=text`,
    page:a=>`https://www.ncbi.nlm.nih.gov/protein/${encodeURIComponent(a)}`,search:q=>`https://www.ncbi.nlm.nih.gov/protein/?term=${encodeURIComponent(q)}`},
  ensembl:{name:'Ensembl (gène ou transcrit, séquence génomique)',ph:'ENSG00000139618, ENST00000380152…',
    file:a=>`https://rest.ensembl.org/sequence/id/${encodeURIComponent(a)}?type=genomic;content-type=text/x-fasta`,
    page:a=>`https://www.ensembl.org/id/${encodeURIComponent(a)}`,search:q=>`https://www.ensembl.org/Multi/Search/Results?q=${encodeURIComponent(q)}`},
  uniprot:{name:'UniProt (protéine, FASTA)',ph:'P04637, O15527…',
    file:a=>`https://rest.uniprot.org/uniprotkb/${encodeURIComponent(a)}.fasta`,
    page:a=>`https://www.uniprot.org/uniprotkb/${encodeURIComponent(a)}`,search:q=>`https://www.uniprot.org/uniprotkb?query=${encodeURIComponent(q)}`},
  addgene:{name:'Addgene (plasmide)',ph:'52961 ou adresse de la fiche…',file:()=>'',page:a=>`https://www.addgene.org/${encodeURIComponent(a)}/`,seqPage:a=>`https://www.addgene.org/${encodeURIComponent(a)}/sequences/`,search:q=>`https://www.addgene.org/search/catalog/plasmids/?q=${encodeURIComponent(q)}`},
  url:{name:'Adresse directe d’un fichier (GenBank ou FASTA)',ph:'https://…',file:a=>a,page:a=>a}};
const bankId=s=>{s=(s||'').trim();const m=s.match(/addgene\.org\/(\d+)/i);return m?m[1]:s.replace(/\s+/g,'')};
const ENS_SPECIES=[['homo_sapiens','Humain'],['mus_musculus','Souris'],['rattus_norvegicus','Rat'],['danio_rerio','Poisson-zèbre'],['drosophila_melanogaster','Drosophile'],['caenorhabditis_elegans','C. elegans'],['saccharomyces_cerevisiae','Levure'],['arabidopsis_thaliana','Arabidopsis'],['gallus_gallus','Poulet'],['sus_scrofa','Porc'],['bos_taurus','Bovin'],['xenopus_tropicalis','Xénope']];

