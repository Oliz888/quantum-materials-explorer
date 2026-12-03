"""Rebuild title-theme assignments using scikit-learn 1.9.1 and numpy."""
from pathlib import Path
import json
import re
import unicodedata
import numpy as np
from sklearn.decomposition import NMF
from sklearn.feature_extraction.text import TfidfVectorizer
from taxonomy import classify

data_dir=Path(__file__).resolve().parents[1]/'data'
evidence=json.loads((data_dir/'epiqs-evidence.json').read_text())
works=evidence['works']

def clean(title):
    return re.sub(r'\bgbmf[\s-]*\d+(?:\.\d+)?\b',' ',unicodedata.normalize('NFKC',title).lower())

ids=sorted(works)

def vectorizer(min_df):
    return TfidfVectorizer(stop_words='english',ngram_range=(1,2),min_df=min_df,
                           max_df=.85,sublinear_tf=True,strip_accents='unicode',
                           token_pattern=r'(?u)\b[^\W_][\w]+\b')

# Exploratory title topics, fitted once to the whole corpus for descriptive browsing.
tf = vectorizer(3)
matrix = tf.fit_transform([clean(works[k]['title']) for k in ids])
model = NMF(n_components=8,init='nndsvda',random_state=7,max_iter=600)
weights = model.fit_transform(matrix)
terms = tf.get_feature_names_out()
# Equal-length topic vectors make weights comparable when choosing a dominant topic.
weights *= np.linalg.norm(model.components_,axis=1)
shares = weights/np.maximum(weights.sum(axis=1,keepdims=True),1e-12)
topic_groups = [[] for _ in range(8)]
ambiguous=[]
for i,k in enumerate(ids):
    j=int(shares[i].argmax())
    if shares[i,j]>=.5:
        topic_groups[j].append((k,float(weights[i,j])))
    else:
        ambiguous.append(k)
themes=[]
for j,members in enumerate(topic_groups):
    ordered = sorted(members,key=lambda t:(-t[1],t[0]))
    themes.append({'terms':terms[model.components_[j].argsort()[-8:][::-1]].tolist(),
                   'members':[k for k,_ in ordered]})
themes.sort(key=lambda t:-len(t['members']))

report={'review':evidence['reviewDate'],'topics':themes,'ambiguous':sorted(ambiguous),'schemes':classify(works)}
(data_dir/'epiqs-themes.json').write_text(json.dumps(report,ensure_ascii=False,separators=(',',':'))+'\n')
