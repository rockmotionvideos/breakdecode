# Loads a "Download my labels" file. Never commit that file: it holds pictures of people.
import json,glob,base64,io,os,numpy as np
from PIL import Image
MEAN=np.array([123.675,116.28,103.53],np.float32); STD=np.array([58.395,57.12,57.375],np.float32)
IW,IH=192,256
FLIP=[0,2,1,4,3,6,5,8,7,10,9,12,11,14,13,16,15,17,18,19,21,20,23,22,25,24]
KEY=[17,9,10,15,16,24,25,11,12,13,14,5,6,7,8]
def load(labels=None, packs=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','review','pack*.json')):
    """labels file -> samples; clip name and the model's original guess are recovered by matching the picture to its pack."""
    pk={i['img']:i for f in sorted(glob.glob(packs)) for i in json.load(open(f))['items']}
    its=json.load(open(labels))['items'] if labels else [dict(img=k,w=v['w'],h=v['h'],kp=[[a,b,1] if c>.3 else [0,0,0] for a,b,c in v['kp']]) for k,v in pk.items()]
    out=[]
    for it in its:
        p=pk.get(it['img'])
        if p is None: print('no matching pack frame, skipped'); continue
        im=np.array(Image.open(io.BytesIO(base64.b64decode(it['img'].split(',',1)[1]))).convert('RGB'))
        g=np.array(p['kp'],np.float32); kp=np.array(it['kp'],np.float32)
        v=g[:,2]>.3; x0,y0=g[v,:2].min(0); x1,y1=g[v,:2].max(0); size=float(np.hypot(x1-x0,y1-y0)); mx=(x1-x0)*.12+14; my=(y1-y0)*.12+14  # same margins as boxFromKp in js/pose.js
        moved=(kp[:,2]>0)&(np.hypot(*(kp[:,:2]-g[:,:2]).T)>.2)
        out.append(dict(im=im,kp=kp,guess=g,box=(x0-mx,y0-my,x1+mx,y1+my),clip=p['src'],moved=moved,size=size))
    return out
def matrix(box,rot=0,scale=1,shift=(0,0)):
    x0,y0,x1,y1=box; c=np.array([(x0+x1)/2,(y0+y1)/2]); w=(x1-x0)*1.25; h=(y1-y0)*1.25
    w=max(w,h*IW/IH)*scale; c=c+np.array(shift)*w; s=IW/w; a=np.deg2rad(rot)
    R=s*np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]])
    return np.hstack([R,(np.array([IW/2,IH/2])-R@c)[:,None]])
