"""D5 combined-build calibration on first appearances per (strategy, seed, card); final/stress sets held out by seed."""
from pathlib import Path
import gzip,json,sys
import numpy as np
from scipy.special import expit
from scipy.optimize import minimize

out=Path(sys.argv[1])
paths=sorted(out.glob('cal-*/*.jsonl.gz'))
assert len(paths)==4, paths
d=[json.loads(line) for p in paths for line in gzip.open(p,'rt')]
d.sort(key=lambda r:(r['strategy'],r['seed'],r['day']))
seen=set()
def first(r):
 k=(r['strategy'],r['seed'],r['id'])
 if k in seen:return False
 seen.add(k);return True
a=[r for r in d if r['source']=='offer' and first(r)]
r=a+[r for r in d if r['source']=='sent']
F=[o['feature'] for o in r]
cats='DCPRB'
baseF=json.loads((out/'default-fire.json').read_text()) if (out/'default-fire.json').is_file() else {}
capkeys=sorted(set(baseF)|{u[0] for f in F for u in f['ult']})
keys={k:i for i,k in enumerate(capkeys)}
nfult=max(len(f['ult']) for f in F)
ui=np.zeros((len(F),nfult),dtype=int); uc=ui.copy()
ou=np.zeros(ui.shape); ef=np.zeros(ui.shape); powu=np.zeros(ui.shape); defaultFire=np.zeros(ui.shape); fired=np.zeros(ui.shape)
for i,f in enumerate(F):
 for j,(key,cat,side,kind,n,pow,fire,hit) in enumerate(f['ult']):
  ui[i,j]=keys[key];uc[i,j]=cats.index(cat);powu[i,j]=pow;defaultFire[i,j]=fire;fired[i,j]=hit
  if side:ef[i,j]=1
  elif kind=='own':ou[i,j]=n/max(1,f['ownN'])
def bins(x):return np.searchsorted([.81,.93,1.06,1.38],x,'right')
priors={**baseF,**{u[0]:u[6] for f in F for u in f['ult']}}
oldBand=np.array([1.1,1.05,1.,.85,.3])

X=np.array([f['base'] for f in F])
nf=max(len(f['passive']) for f in F)
ps=np.ones((len(F),nf,3));ps[:,:,0]=0
for i,f in enumerate(F):
 for j,vals in enumerate(f['passive']):ps[i,j]=vals
weights=ps[:,:,0];psum=weights.sum(1);pows=np.log(ps[:,:,1]);prots=np.log(ps[:,:,2])
def pa(p):
 total=(np.exp(p[20]*pows+p[21]*prots)*weights).sum(1)
 return np.log(np.where(psum>0,total/np.maximum(psum,1),1))
G=np.array([f['groupTypes'] for f in F])
U=np.array([f['ht'] for f in F])
B=np.array([f['boss'] for f in F])
H=np.array([o['rule']=='hold' for o in r])
T=np.array([f['t'] for f in F])
L=np.array([f['index'] for f in F])
A=np.array([f['ally'] for f in F])
S=np.array([f['ranged'] for f in F])
Y=np.array([o['won'] for o in r],dtype=float)
R=np.array([o['R'] for o in r])
band=np.array([o['band'] for o in r])
train=np.array([o['source']=='offer' and (3101<=o['seed']<=3112 or 5101<=o['seed']<=5108) for o in r])
valid=np.array([o['source']=='offer' and not b for o,b in zip(r,train)])
wh=np.array([o['strategy']=='human' for o in r])
w=np.ones(len(r));w[wh]*=sum(train&~wh)/sum(train&wh)
# Keep fire fitting confined to training opportunities; held-out data is not pooled here.
matchBy={}
for pth in out.glob('swaps-*.json'):
 z=json.loads(pth.read_text())
 if z['key'] not in keys:continue
 matchBy[z['key']]=[x for x in z['results'] if 3101<=x['seed']<=3112]
observed={};fireTrain={}
seedBand=bins(X)
for key,idx in keys.items():
 hit=0.;n=0.
 for i in np.flatnonzero(train):
  b=seedBand[i]
  for j in np.flatnonzero(((ou[i]+ef[i])>0)&(ui[i]==idx)):
   k=(4-b) if ef[i,j] else b
   if k in [1,2,3]:hit+=fired[i,j];n+=oldBand[k]
 pairs=[x for x in matchBy.get(key,[]) if x['band'] in [1,2,3]]
 for x in pairs:hit+=.45*(x['fire'] is not None);n+=.45*oldBand[x['band']]
 fireTrain[key]=round(float(np.clip((hit+12*priors[key])/(n+12),.05,.97)),4)
 observed[key]={'swaps_train_n':len(pairs),'training_effective_exposure':round(n,1)}
newFire=np.array([fireTrain[k] for k in capkeys])[ui]
newFire=np.where((ou+ef)>0,newFire,0)
default=np.array([1.029,1.056,1.066,1.063,1.063,1.1774,1.268,1.7248,.353,1.18,.506,.862,.915,.968,.994,.988,.994,.08,.77,1.9,1,.5,.05,.05,.04,.05,.04,1.1,1.05,.85,.3])
bounds=[(.76,1.33)]*5+[(.81,1.48),(.83,1.58),(1.02,2.15),(.22,1.1),(.85,1.65),(.33,.85)]+[(.65,1.24)]*6+[(0,.19),(.50,1.12),(1.1,3.2),(0,2.25),(0,1.4)]+[(0,.13)]*5+[(.4,1.55),(.4,1.55),(.3,1.45),(.07,.8)]
names=['melee','ranged','heal','rally','aideRally','ranged','ranged2','ours','foe','boss','ally','L3','L6','L9','L12','L16','L999','time_bias','time_tau','time_k','pow','prot','catD','catC','catP','catR','catB','band0','band1','band3','band4']
def before(p):
 m,r,heal,rally,ad,ro,ro2,ho,hf,hb,al,*_=p
 g=np.array([1,m,r,heal])[:,None,None]*np.array([1,rally])[None,:,None]*np.array([1,ad])[None,None,:]
 lead=G@g.ravel()
 lead=np.where(lead>0,lead,1)
 return np.log(lead)+S*np.log(ro)+S*S*np.log(ro2)+np.minimum(U[:,0],1)*np.log(np.where(B,hb,ho))+np.maximum(0,np.minimum(U[:,1],1)-.2)*np.log(hf)+A*np.log(al)+np.log(np.where(L>=0,p[11:17][L],1))
before0=before(default)+pa(default)
def apply(p,rounded=False,baseline=False):
 bias,tau,k=p[17:20]
 sure=np.where(B,.6,1.)
 base_log=np.log(np.maximum(X,1e-8))+sure*(before(p)+pa(p)-before0)
 tb=bins(np.exp(base_log))
 band_values=np.array([p[27],p[28],1,p[29],p[30]])
 band_operand=np.where(ef>0,band_values[4-tb,None],band_values[tb,None])
 effect=np.minimum(1,(defaultFire if baseline else newFire)*band_operand)*powu*p[22:27][uc]
 mod=(1+(effect*ou).sum(1))/np.prod(1+ef*effect,axis=1)
 r1=np.exp(base_log+sure*(np.log(mod)+np.where(H,0,bias*np.log(.2/np.maximum(T,.13)))))
 prob=expit(13*np.log(r1))
 prob*=np.where(H,1,1/(1+(np.maximum(0,T-.13)/tau)**k))
 rv=np.where(H|(T<=.13),r1,np.minimum(r1,(prob/np.maximum(1e-12,1-prob))**(1/13)))
 return (np.round(rv,3) if rounded else rv),np.clip(prob,1e-7,1-1e-7)
def bins(x):return np.searchsorted([.81,.93,1.06,1.38],x,'right')
def info(mask,vals):
 b=bins(vals)
 return [[int(sum(Y[mask&(b==i)])),int(sum(mask&(b==i)))] for i in range(5)]
def obj(p,lambda_gate):
 x,prob=apply(p)
 loss=-np.average((Y*np.log(prob)+(1-Y)*np.log(1-prob))[train],weights=w[train])
 reg=.024*np.mean(((p-default)/np.array([.20]*17+[.08,.45,1.15,.65,.5]+[.035]*5+[.35]*4))**2)
 missing=0.
 for lower,upper,target in [(.93,1.06,.50),(1.06,1.38,.875)]:
  z=(expit((x-lower)/.016)-expit((x-upper)/.016))*w*train
  missing+=(np.sum(Y*z)/max(1,z.sum())-target)**2
  for pol in [wh,~wh]:
   q=z*pol
   missing+=.25*(np.sum(Y*q)/max(1,q.sum())-target)**2
 return loss+reg+lambda_gate*missing
base,_=apply(default,True,True)
assert np.quantile(np.abs(base-R),.999) < .004,(np.max(np.abs(base-R)),np.quantile(np.abs(base-R),[.9,.99,.999]))
samples={}
for name,mask in [('train',train),('holdout',valid),('holdout_sensible',valid&~wh),('holdout_human',valid&wh),('sent_holdout',np.array([o['source']=='sent'and (4101<=o['seed']<=4112 or 6101<=o['seed']<=6108) for o in r]))]:
 samples[name]={'n':int(sum(mask)),'before':info(mask,R)}
res=[]
for strength in [1,5,20]:
 opt=minimize(obj,default,args=(strength,),bounds=bounds,method='L-BFGS-B',options={'maxiter':95})
 p=np.round(opt.x,4); vals,_=apply(p,True)
 config={'BM_CAL_LEAD':dict(zip(names[0:5],p[0:5])),'BM_CAL_ROLE':dict(zip(names[5:7],p[5:7])),
  'BM_CAL_HEAL':dict(zip(names[7:10],p[7:10])),'BM_CAL_ALLY':p[10],
  'BM_CAL_OWNLV':list(zip([3,6,9,12,16,999],p[11:17])),
  'BM_CAL_ULT':dict(zip(cats,p[22:27]))|{'band':[p[27],p[28],1,p[29],p[30]]},
  'BM_TIME_BIAS':p[17],'BM_TIME_TAU':p[18],'BM_TIME_K':p[19],'BM_CAL_PASSIVE':{'pow':p[20],'prot':p[21]}}
 row={'strength':strength,'loss':float(obj(p,strength)),'fit':p.tolist(),'config':config,'stats':{}}
 for name,mask in [('train',train),('holdout',valid),('holdout_sensible',valid&~wh),('holdout_human',valid&wh),('sent_holdout',np.array([o['source']=='sent'and (4101<=o['seed']<=4112 or 6101<=o['seed']<=6108) for o in r]))]:
  row['stats'][name]=info(mask,vals)
 res.append(row)
summary={'nraw':len(d),'nfirst':len(a),'approx_band_diffs':int(sum(bins(base)!=band)),'default':default.tolist(),'names':names,'sets':samples,'fits':res,'fire':fireTrain,'fire_exposure':observed}
(out/'cal-fit.json').write_text(json.dumps(summary,indent=2)+'\n')
print(json.dumps(summary))
# Select using only development samples; evaluate both offered and fresh native holdouts.
def score(f):
 def rates(a):return [a[j][0]/max(1,a[j][1]) for j in [2,3]]
 def loss(v):
  return sum(8*max(lo-p,0,p-hi)**2+(p-target)**2
             for p,lo,hi,target in zip(v,[.45,.85],[.55,.90],[.50,.875]))
 return loss(rates(f['stats']['train']))+.003*f['strength']
best=min(res,key=score)
(out/'cal-candidate.json').write_text(json.dumps(best['config'],indent=2)+'\n')

(out/'cal-fire-knobs.json').write_text(json.dumps({'ult':{k:{'fire':v} for k,v in fireTrain.items()}},indent=2)+'\n')
