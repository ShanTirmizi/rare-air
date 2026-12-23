import numpy as np, json, math; from PIL import Image; from scipy import ndimage as nd; from pyproj import Transformer
from skimage.graph import route_through_array; from build_levels import LV
ES,NS=2617048.1,1091673.1; OUT='../../public/rare-air/alps/'; H=[np.load(f'h{i}.npy') for i in range(5)]
def px(l,x,z): e,n,s=LV[l]; r=s*1000/2048; return ((n*1000+s*500)-(NS-z))/r-.5, ((x+ES)-(e*1000-s*500))/r-.5
def hgt(x,z):
    x,z=np.atleast_1d(np.asarray(x,float)),np.atleast_1d(np.asarray(z,float)); o=np.full(x.shape,np.nan)
    for l in range(4):
        i,j=px(l,x,z); ok=np.isnan(o)&(i>1)&(j>1)&(i<2046)&(j<2046); o[ok]=nd.map_coordinates(H[l],[i[ok],j[ok]],order=1)
    return o
tf=Transformer.from_crs(4326,2056,always_xy=True); J=json.load(open('osm.json'))['elements']; B=[]
for w in J:
    n=(w.get('tags') or {}).get('name','')
    if (w.get('tags') or {}).get('tourism')=='alpine_hut':
        c=w.get('center',w); e,nn=tf.transform(c['lon'],c['lat']); print('hut',n,round(e-ES),round(NS-nn),hgt(e-ES,NS-nn))
    if 'geometry' not in w: continue
    g=np.array([tf.transform(p['lon'],p['lat']) for p in w['geometry']]); g=np.c_[g[:,0]-ES,NS-g[:,1]]
    best=None
    for a in np.radians(np.arange(0,90,6)):
        R=np.array([[np.cos(a),np.sin(a)],[-np.sin(a),np.cos(a)]]); q=g@R.T; lo,hi=q.min(0),q.max(0); ar=np.prod(hi-lo)
        if best is None or ar<best[0]: best=(ar,a,(lo+hi)/2@R,hi-lo)
    ar,a,c,sz=best
    if ar<25 or sz.max()>90: continue
    if sz[1]>sz[0]: a+=math.pi/2; sz=sz[::-1]
    lv=float((w['tags'].get('building:levels') or '0').split(';')[0] or 0) if (w['tags'].get('building:levels') or '0').replace('.','').isdigit() else 0
    B.append((c[0],c[1],sz[0],sz[1],(lv*3 if lv else min(5+ar**.5*.45,16)),a))
B=np.array(B); y=hgt(B[:,0],B[:,1]); print('buildings',len(B),y.min(),y.max())
np.c_[B[:,0],y,B[:,1],B[:,2:]].astype(np.float32).tofile(OUT+'houses.bin')
# trees: dark green in the photo
rng=np.random.default_rng(4); a=np.asarray(Image.open('a2.png')).astype(np.float32); a=nd.gaussian_filter(a,(1,1,0)); lum=a.mean(-1); gr=a[...,1]-a[...,0]
h=H[2]; m=(lum<92)&(gr>-2)&(a[...,1]>a[...,2]+4)&(h<2350)&(h>1500); gy,gx=np.gradient(h,5.); m&=np.hypot(gx,gy)<1.4; m=nd.binary_opening(m,iterations=1)
I,Jx=np.nonzero(m); print('forest px',len(I)); e,n,s=LV[2]
X=(e*1000-s*500)+(Jx+rng.random(len(I)))*5-ES; Z=NS-((n*1000+s*500)-(I+rng.random(len(I)))*5)
path=np.array([[6600,-4700],[5600,-4100],[4600,-3500],[3600,-2700]]); d=np.min([np.hypot(X-p[0],Z-p[1]) for p in path],0); keep=rng.random(len(X))<np.clip(1.5-d/1900,0.06,1)
X,Z=X[keep],Z[keep]; k=rng.permutation(len(X))[:46000]; X,Z=X[k],Z[k]; np.c_[X,hgt(X,Z),Z].astype(np.float32).tofile(OUT+'trees.bin'); print('trees',len(X))
Image.fromarray((m*255).astype(np.uint8)).resize((700,700)).save('trees.png')
# route: Zermatt -> Schwarzsee -> Hoernli hut -> ridge -> summit
def leg(l,p,q,ridge):
    h=H[l][::2,::2] if l else H[l][::2,::2]; r=LV[l][2]*1000/1024; g=np.hypot(*np.gradient(h,r)); tpi=h-nd.gaussian_filter(h,18/(r/2.5) if ridge else 6)
    cost=(1+np.exp(-tpi/6)*6) if ridge else (1+g*g*14)
    A=[int(v/2) for v in px(l,*p)]; C=[int(v/2) for v in px(l,*q)]; P,_=route_through_array(cost,A,C,fully_connected=True,geometric=True); P=np.array(P,float); P=nd.gaussian_filter1d(P,2.,axis=0,mode='nearest')
    e,n,s=LV[l]; return np.c_[(e*1000-s*500)+(P[:,1]*2+1)*r/2-ES, NS-((n*1000+s*500)-(P[:,0]*2+1)*r/2)]
hut=(1318,-1012)
for w in J:
    if 'rnli' in (w.get('tags') or {}).get('name','') and (w.get('tags') or {}).get('tourism')=='alpine_hut':
        c=w.get('center',w); e,nn=tf.transform(c['lon'],c['lat']); hut=(e-ES,NS-nn)
e,nn=tf.transform(7.7095,45.9925); sch=(e-ES,NS-nn); zer=(6900,-4600)
R=np.r_[leg(2,zer,sch,False),leg(1,sch,hut,False) if abs(px(1,*sch)[1]-1024)<1000 else leg(2,sch,hut,False),leg(0,hut,(0,0),True)]
y=hgt(R[:,0],R[:,1]); L=np.r_[0,np.cumsum(np.hypot(np.hypot(*np.diff(R,axis=0).T),np.diff(y)))]; t=np.linspace(0,L[-1],420); P=np.c_[np.interp(t,L,R[:,0]),np.interp(t,L,y),np.interp(t,L,R[:,1])]
json.dump([[round(float(v),1) for v in p] for p in P],open(OUT+'route.json','w')); print('route',len(P),P[0],P[len(P)//2],P[-1],'hut',hut)
