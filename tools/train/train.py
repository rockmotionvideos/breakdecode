# Fine-tunes the app's body finder on Ralph's marks, and compares it with the current models on clips kept out of training.
# python train.py --labels FILE --model m --epochs 12 --lr 1e-5 --out OUTDIR [--final]
import os,glob,time,argparse,numpy as np,torch,cv2,onnx,json
from onnx2torch import convert
from data import *
ap=argparse.ArgumentParser(); ap.add_argument('--labels'); ap.add_argument('--folds',type=int,default=4); ap.add_argument('--only',type=int,default=-1)
ap.add_argument('--epochs',type=int,default=12); ap.add_argument('--lr',type=float,default=5e-5); ap.add_argument('--n',type=int,default=0); ap.add_argument('--threads',type=int,default=4); ap.add_argument('--out',default='out'); ap.add_argument('--model',default='m',choices=['m','l']); ap.add_argument('--device',default='cuda' if torch.cuda.is_available() else 'cpu'); ap.add_argument('--frac',type=float,default=1,help='use only this share of the training frames, to see if more marks help'); ap.add_argument('--final',action='store_true',help='train on everything and export, no comparison')
a=ap.parse_args(); dev=torch.device(a.device); os.makedirs(a.out,exist_ok=True); print('device',dev,torch.cuda.get_device_name(0) if dev.type=='cuda' else ''); torch.set_num_threads(a.threads); cv2.setNumThreads(1)
S=load(a.labels); S=S[:a.n] if a.n else S
clips=sorted({s['clip'] for s in S}); rng0=np.random.RandomState(0); rng0.shuffle(clips); fold={c:i%a.folds for i,c in enumerate(clips)}
def crop(s,M): return cv2.warpAffine(s['im'],M,(IW,IH),flags=cv2.INTER_LINEAR)
def norm(im): return ((im.astype(np.float32)-MEAN)/STD).transpose(2,0,1)
def aug(s,r):
    M=matrix(s['box'],r.uniform(-180,180) if r.rand()<.5 else r.uniform(-30,30),r.uniform(.8,1.25),r.uniform(-.08,.08,2)); im=crop(s,M)
    k=s['kp'].copy(); k[:,:2]=k[:,:2]@M[:,:2].T+M[:,2]
    if r.rand()<.5: im=im[:,::-1]; k[:,0]=IW-1-k[:,0]; k=k[FLIP]
    im=np.clip(im.astype(np.float32)*r.uniform(.7,1.3)+r.uniform(-20,20),0,255)
    k[(k[:,0]<0)|(k[:,0]>=IW)|(k[:,1]<0)|(k[:,1]>=IH),2]=0
    return norm(im),k
def predict(m,ss):
    m.eval(); P=[]
    with torch.no_grad():
        for i in range(0,len(ss),16):
            b=ss[i:i+16]; Ms=[matrix(s['box']) for s in b]; X,Y=m(torch.tensor(np.stack([norm(crop(s,M)) for s,M in zip(b,Ms)])).to(dev)); X,Y=X.cpu(),Y.cpu()
            for x,y,M in zip(X.argmax(-1).numpy()/2,Y.argmax(-1).numpy()/2,Ms):
                P.append((np.stack([x,y],1)-M[:,2])@np.linalg.inv(M[:,:2]).T)
    return P
def errs(P,ss): return [(np.hypot(*(p-s['kp'][:,:2]).T)/s['size'],s['kp'][:,2]>0,s['moved']) for p,s in zip(P,ss)]
def summ(E):
    o={}
    for n,f in (('all',lambda v,m:v),('moved',lambda v,m:v&m),('unmoved',lambda v,m:v&~m)):
        e=np.concatenate([np.array([x[0][k] for k in KEY if f(x[1],x[2])[k]]) for x in E]); o[n]=dict(n=len(e),mean=float(e.mean()) if len(e) else None,hit5=float((e<.05).mean()) if len(e) else None)
    return o
def target(c,n): # gaussian over simcc bins (2 per pixel), rtmpose sigmas
    sg=(4.9 if n==384 else 5.66); g=torch.exp(-(torch.arange(n,device=c.device)[None,None]-c[...,None]*2)**2/(2*sg**2)); return g/g.sum(-1,keepdim=True).clamp(min=1e-9)
def kl(p,t): return (t*(torch.log(t+1e-9)-torch.log_softmax(p*10,-1))).sum(-1)
def load_model(name):
    here=os.path.dirname(os.path.abspath(__file__)); g=onnx.load_from_string(b''.join(open(p,'rb').read() for p in sorted(glob.glob(os.path.join(here,'..','..','models',f'rtmpose-{name}.part*')))))
    for n in g.graph.node:
        while n.op_type=='Clip' and n.input and n.input[-1]=='': n.input.pop()
    return convert(g).to(dev)
res=[]
def fit(tr,f):
    torch.manual_seed(f); r=np.random.RandomState(f); m=load_model(a.model).train(False)
    ps=[p for p in m.parameters() if p.requires_grad and p.is_floating_point()]; opt=torch.optim.AdamW(ps,lr=a.lr,weight_decay=0.01); B=8; steps=a.epochs*((len(tr)+B-1)//B); sch=torch.optim.lr_scheduler.OneCycleLR(opt,a.lr,total_steps=steps+1,pct_start=.1)
    t=time.time(); w=torch.zeros(26,device=dev); w[KEY]=1
    for ep in range(a.epochs):
        idx=r.permutation(len(tr)); tot=0
        for i in range(0,len(idx),B):
            b=[aug(tr[j],r) for j in idx[i:i+B]]; X,Y=m(torch.tensor(np.stack([x for x,_ in b])).to(dev)); k=torch.tensor(np.stack([k for _,k in b]),dtype=torch.float32).to(dev); v=(k[...,2]>0)*w
            l=((kl(X,target(k[...,0],384))+kl(Y,target(k[...,1],512)))*v).sum()/v.sum().clamp(min=1); opt.zero_grad(); l.backward(); torch.nn.utils.clip_grad_norm_(ps,1.); opt.step(); sch.step(); tot+=l.item()*len(b)
        print(f'fold {f} ep {ep} loss {tot/len(tr):.3f} {time.time()-t:.0f}s',flush=True)
    return m
if a.final:
    m=fit(S,0).cpu().eval(); p=os.path.join(a.out,f'rtmpose-{a.model}-ralph.onnx')
    torch.onnx.export(m,torch.zeros(1,3,IH,IW),p,input_names=['input'],output_names=['simcc_x','simcc_y'],opset_version=17,dynamo=False)
    import onnxruntime as ort; x=norm(crop(S[0],matrix(S[0]['box'])))[None]; o=ort.InferenceSession(p).run(None,{'input':x}); print('exported',p,'largest difference after export',abs(o[0]-m(torch.tensor(x))[0].detach().numpy()).max())
else:
    B0={n:[] for n in ('m','l')}; N=[]; rows=[]
    for f in range(a.folds):
        if a.only>=0 and f!=a.only: continue
        tr=[s for s in S if fold[s['clip']]!=f]; te=[s for s in S if fold[s['clip']]==f]
        if a.frac<1: tr=[tr[i] for i in np.random.RandomState(100+f).permutation(len(tr))[:round(a.frac*len(tr))]]
        if not tr or not te: continue
        for n in B0: B0[n]+=errs(predict(load_model(n),te),te)
        e=errs(predict(fit(tr,f),te),te); N+=e; rows.append(dict(fold=f,train=len(tr),test=len(te),clips=sorted({s['clip'] for s in te}),current_m=summ(B0['m'][-len(te):])['all'],current_l=summ(B0['l'][-len(te):])['all'],new=summ(e)['all'])); print(json.dumps(rows[-1]),flush=True)
    tot=dict(args=vars(a),frames=len(N),current_m=summ(B0['m']),current_l=summ(B0['l']),new=summ(N),folds=rows); json.dump(tot,open(os.path.join(a.out,'results.json'),'w'),indent=1)
    for n in ('current_m','current_l','new'): print('TOTAL',n,json.dumps(tot[n]))
