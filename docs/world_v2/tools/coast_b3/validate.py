import json, os, numpy as np
REF = os.environ.get('B3_REF', 'ref')   # the pre-B3 docs/world_v2 files (README.md)
from PIL import Image
from collections import Counter
from scipy import ndimage as ndi
w=json.load(open(os.path.join(REF, 'world_v2.json')))
n=json.load(open('out/world_v2.json'))
nb=json.load(open('neighbours.json'))
O={p['id']:p for p in w['provinces']}; N={p['id']:p for p in n['provinces']}
pairs=lambda g:{tuple(sorted((a,b))) for a in g for b in g[a]}
on={k:O[k]['neighbours'] for k in O}
print('added',sorted(pairs(nb)-pairs(on)),'removed',sorted(pairs(on)-pairs(nb)))
print('tier diffs',[(k,O[k]['tier'],N[k]['tier']) for k in O if O[k]['tier']!=N[k]['tier']])
print('hops diffs',[(k,O[k]['hops'],N[k]['hops']) for k in O if O[k]['hops']!=N[k]['hops']])
print('region/terrain/owner same', all(O[k][f]==N[k][f] for k in O for f in ('region','terrain','owner')))
mv=sorted(((round(float(np.hypot(N[k]['x']-O[k]['x'],N[k]['y']-O[k]['y'])),1),k) for k in O),reverse=True)
print('max moves',mv[:8], 'mean', round(np.mean([m for m,_ in mv]),1))
lab=np.array(Image.open('labels.png')); print(lab.shape, lab.dtype, lab.max(), 'land', round((lab>0).mean(),4))
keys=json.load(open('_label_keys.json'))['keys']; print('key order same', keys==json.load(open(os.path.join(REF, '_label_keys.json')))['keys'])
bad=[k for i,k in enumerate(keys) if lab[N[k]['y'],N[k]['x']]!=i+1]; print('seed not on own label',bad)
comp={k:ndi.label(lab==i+1)[1] for i,k in enumerate(keys)}
print('multi-component', {k:c for k,c in comp.items() if c>1})
area={k:int((lab==i+1).sum()) for i,k in enumerate(keys)}
print('smallest mainland', sorted((v,k) for k,v in area.items() if not N[k]['island'])[:5])
print('islands', {k:v for k,v in area.items() if N[k]['island']})
e=Counter(); L=lab.astype(int)-1
for a,b in ((L[:,:-1],L[:,1:]),(L[:-1,:],L[1:,:])):
    m=(a>=0)&(b>=0)&(a!=b)
    for u,v in zip(a[m],b[m]): e[(min(u,v),max(u,v))]+=1
print('shortest kept borders',sorted((c,keys[u],keys[v]) for (u,v),c in e.items() if c>=4)[:6])
print('sub-threshold contacts',sorted((c,keys[u],keys[v]) for (u,v),c in e.items() if c<4))
ol=np.array(Image.open(os.path.join(REF, 'province_labels.png'))).astype(int)-1
e2=Counter()
for a,b in ((ol[:,:-1],ol[:,1:]),(ol[:-1,:],ol[1:,:])):
    m=(a>=0)&(b>=0)&(a!=b)
    for u,v in zip(a[m],b[m]): e2[(min(u,v),max(u,v))]+=1
print('original shortest',sorted((c,keys[u],keys[v]) for (u,v),c in e2.items() if c>=4)[:4])
# lakes: inland water bodies (sea components not touching canvas edge)
sea=lab==0; sl,sn=ndi.label(sea)
edge_ids=set(np.unique(np.concatenate([sl[0],sl[-1],sl[:,0],sl[:,-1]])))
for i in range(1,sn+1):
    if i in edge_ids: continue
    m=sl==i; ring=ndi.binary_dilation(m)&~m
    print('lake', int(m.sum()), 'px at', tuple(int(v) for v in np.argwhere(m).mean(0)[::-1]), 'shores', sorted({keys[v-1] for v in np.unique(lab[ring]) if v>0}))
