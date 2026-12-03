"""Title-evidence coding for the project's November 22 reading outline.
Heading names are transcribed from the draft, and the regexes are operational rules.
"""
from collections import Counter
from html import escape
import re
import unicodedata

PHYSICS = 'Physics › Condensed matter physics'
QIST = 'Quantum information science and technology'
# Boundaries apply to the whole expression. Keep material, method and application cues distinct.
DRAFT = [
 (PHYSICS,'Strongly correlated electrons',r'strongly correlated(?: electrons?| electronic| systems?| materials?)?|electron(?:ic)? correlations?|correlated (?:electrons?|electronic|insulators?|metals?)|correlation[- ]driven|mott(?:[- ](?:hubbard|insulators?|transition))?|hubbard(?:[- ]model)?|heavy[- ]fermion(?:s)?|kondo(?:[- ](?:lattice|insulator|effect))?|colossal magnetoresistance|non[- ]fermi[- ]liquid(?:s)?'),
 (PHYSICS,'Superconductivity',r'superconduct(?:ing|ivity|or[s]?|ive)|cooper pairs?|cooper pairing|josephson(?: junctions?)?|meissner effect|andreev (?:reflection|bound states?)|pair[- ]density[- ]waves?'),
 (PHYSICS,'Quantum magnetism',r'quantum magnet(?:s|ism|ic)?|magnetism|ferromagnet(?:s|ism|ic)?|antiferromagnet(?:s|ism|ic)?|ferrimagnet(?:s|ism|ic)?|altermagnet(?:s|ism|ic)?|metamagnet(?:s|ism|ic)?|geometric(?:al)? frustration|frustrated (?:magnets?|magnetism|spin[s]?)|magnons?|spin (?:liquids?|waves?|ice|chains?|glasses|glass|density waves?)|magnetic (?:order(?:ing)?|frustration|textures?|excitations?)|skyrmions?'),
 (PHYSICS,'Topological phases',r'topological (?:phases?|states?|materials?|insulators?|semimetals?|superconduct(?:ors?|ivity)|order(?:s)?|bands?|magnons?|surface|edge|matter|transitions?|metals?)|band topology|weyl (?:nodes?|fermions?|semimetals?|points?)|dirac semimetals?|chern (?:bands?|insulators?|numbers?|states?)|quantum (?:anomalous |spin )?hall|fractional (?:quantum hall|chern)|majorana (?:modes?|zero modes?|fermions?)'),
 (PHYSICS,'Low dimensional systems and quantum transport',r'(?:one|two|low)[- ]dimensional|[12][- ]?d|graphene|moir[eé]|monolayers?|bilayers?|quantum (?:transport|confinement|wells?|wires?|dots?|hall)|nanowires?|hall (?:effect|conductivity|resistivity|response|transport)|magnetotransport|ballistic transport|electr(?:on|ical) transport|electron mobility|conductance quantization'),
 (PHYSICS,'Nonequilibrium quantum dynamics',r'non[- ]?equilibrium|out[- ]of[- ]equilibrium|floquet(?:[- ]bloch)?|quantum quench(?:es)?|quenched dynamics|ultrafast|pump[- ]probe|time[- ]resolved|photoinduced|light[- ]induced'),
 ('Physics','Cold atom physics',r'ultra[- ]?cold (?:atoms?|gases?|fermions?|bosons?|molecules?)|cold atoms?|atomic (?:gases|gas) in (?:an? )?optical lattices?|atoms? in (?:an? )?optical lattices?|atomic bose[- ]einstein condensat(?:es?|ion)|fermi gas(?:es)? of atoms'),
 ('Chemistry','Solid state chemistry',r'solid[- ]state chemistry|crystal chemistry|chemical bonding|chemical substitution|cation (?:substitution|ordering)|anion (?:substitution|ordering)|electrides?|zintl (?:phases?|compounds?)|crystal[- ]chemical'),
 ('Chemistry','Catalysis and photocatalysis',r'(?:photo|electro)?cataly(?:sis|sts?|tic)|hydrogen evolution reaction|oxygen evolution reaction'),
 ('Materials science','Materials synthesis',r'synthesi[sz](?:ed|ing)|synthesis|crystal growth|growth of (?:single crystals?|thin films?|epitaxial)|thin[- ]film growth|single[- ]crystal growth|epitax(?:y|ial(?:ly)?)|molecular[- ]beam epitaxy|chemical (?:vapo[u]?r (?:deposition|transport))|pulsed[- ]laser deposition|flux[- ]grown|czochralski|floating[- ]zone'),
 ('Materials science','Materials characterization',r'(?:spectroscop(?:y|ies|ic)|spectrometr(?:y|ic))|arpes|(?:angle|time)[- ]resolved photoemission|photoemission|scanning (?:tunnell?ing|electron|probe) microscop(?:y|ies)|atomic force microscop(?:y|ies)|(?:transmission electron|electron|optical) microscop(?:y|ies)|neutron (?:diffraction|scattering)|x[- ]ray (?:scattering|diffraction|absorption)|nuclear magnetic resonance|raman scattering|muon spin (?:rotation|relaxation)'),
 ('Materials science','Computational materials science',r'density[- ]functional(?: theory)?|first[- ]principles|ab initio|dft|machine[- ]learning|dynamical mean[- ]field|density matrix renormali[sz]ation group|quantum monte carlo|materials informatics|high[- ]throughput (?:computational|screening)'),
 ('Electrical engineering','Spintronics',r'spintronic(?:s)?|spin[- ](?:transfer|orbit) torque(?:s)?|magnetic tunnel junctions?|spin valves?|spin transistors?|spin injection|spin[- ]torque (?:devices?|switching)'),
 ('Electrical engineering','Mottronics',r'mottronic(?:s)?|mott (?:transistors?|switch(?:es|ing)?|devices?)|mott[- ]based (?:devices?|switch(?:es|ing)?|transistors?)'),
 ('Electrical engineering','Topological electronics',r'topological (?:electronics?|transistors?|devices?|interconnects?|circuits?)|topological insulator[- ]based (?:devices?|transistors?)'),
 ('Electrical engineering','Optoelectronics',r'optoelectronic(?:s)?|photodetect(?:ors?|ion)|photodiodes?|light[- ]emitting diodes?|photovoltaic(?:s)?|solar cells?|electroluminescen(?:ce|t)'),
 (QIST,'Quantum computing',r'quantum comput(?:ing|ation(?:al)?|ers?)|qubits?|quantum (?:processors?|gates?|error correction|algorithms?|circuits?)|surface code[s]?'),
 (QIST,'Quantum communication',r'quantum communicat(?:ions?|ing)|quantum (?:networks?|repeaters?|teleportation|key distribution|channels?)|entanglement (?:distribution|swapping)|quantum internet'),
 (QIST,'Quantum sensing',r'quantum sens(?:ing|ors?)|quantum (?:metrology|magnetometr(?:y|ers?))|nitrogen[- ]vacancy (?:magnetometr(?:y|ers?)|sens(?:ing|ors?))|atom interferometr(?:y|ers?)')
]

def normalize_title(text):
    text=unicodedata.normalize('NFKC',text)
    text=re.sub(r'[\u2010-\u2015\u2212]','-',text)
    return re.sub(r'\s+',' ',text).strip()

def classify(works):
    texts={k:normalize_title(w['title']) for k,w in works.items()}
    rows=[]
    counts=Counter()
    for group,label,rule in DRAFT:
        pattern=re.compile(r'(?<!\w)(?:'+rule+r')(?!\w)',re.I)
        hits={}
        for k,text in texts.items():
            found=list(dict.fromkeys(m.group() for m in pattern.finditer(text)))
            if found:
                hits[k]=found
                counts[k]+=1
        rows.append(dict(group=group,label=label,hits=hits,members=sorted(hits,key=lambda k:(works[k]['date'],works[k]['title'])),
                         note='Title phrases below explain each assignment to '+label+'.'))
    assert len(rows)==19 and len({r['label'] for r in rows})==len(rows)
    unmatched=sorted(set(works)-counts.keys())
    method=('''<p>The headings and their order follow the project’s November 22 draft, <em>Disciplines and Subfields of Quantum Materials Research</em>. Six condensed-matter subfields are nested under Physics. The 19 terminal headings are grouped under five disciplines. The draft supplies the hierarchy; the English title-cue rules were created for this chart.</p>
    <p>Each leaf has a list of explicit case-insensitive phrases or close variants. For example, “twisted bilayer graphene” can trigger the low-dimensional row, while “topological phases” independently triggers the topological row. Generic “spin” alone does not assign quantum magnetism or spintronics. An acknowledgment verifies funding; the displayed title phrases explain subject coding. Every matched work is counted once within a row, and may appear in several rows. Unmatched works still enter the annual denominator. Zero means no matching title in the reviewed corpus.</p>
    <p>Representative readings underlying the draft include <a href="https://doi.org/10.1038/nphys4302">Keimer &amp; Moore</a> and <a href="https://doi.org/10.1021/acs.chemrev.0c01322">Cava et al.</a>. The original wording and hierarchy of the local draft take precedence here.</p>
    <details><summary>Title rules for the 19 subfields</summary><ul>'''
    + ''.join('<li><strong>'+escape(label)+'</strong> <code>'+escape(rule)+'</code></li>' for _,label,rule in DRAFT)+'</ul></details>')
    return [dict(label='Reading-based research subfields',rows=rows,unmatched=unmatched,
        multi=sum(v>1 for v in counts.values()),methodHtml=method,
        description='19 subfields from the November 22 reading outline, grouped by discipline. Select a cell to see the matched title phrases, papers and grant acknowledgments. A work can appear in several rows.')]
