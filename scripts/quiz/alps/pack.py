# De-lights the photos, derives normals and ambient occlusion, and packs web assets.
import numpy as np, gzip, json, os, subprocess, concurrent.futures as cf
from PIL import Image; from scipy import ndimage as nd
from build_levels import LV
N=2048; OUT='../../public/rare-air/alps'; os.makedirs(OUT,exist_ok=True)
H=[np.load(f'h{i}.npy') for i in range(5)]
ES,NS=2617048.1,1091673.1
def normals(h,r):
    gy,gx=np.gradient(h,r); n=np.stack([-gx,-gy,np.ones_like(h)],-1); return n/np.linalg.norm(n,axis=-1,keepdims=True) # x east, y south(z), up
def shadow(h,r,az,el,dist=2500):
    # soft visibility toward a sun at compass azimuth az, elevation el
    dx,dy=np.sin(az),-np.cos(az); t=np.tan(el); vis=np.full(h.shape,9.,np.float32); d=r*1.5
    yy,xx=np.mgrid[0:h.shape[0],0:h.shape[1]].astype(np.float32)
    while d<dist:
        s=nd.map_coordinates(h,[yy+dy*d/r,xx+dx*d/r],order=1,mode='nearest'); vis=np.minimum(vis,(h+t*d-s)/d*18); d*=1.13
    return np.clip(vis*.5+.5,0,1)
lin=lambda c:(c/255.)**2.2
# find the photo's sun on level 1
h=H[1][::8,::8]; c=lin(np.asarray(Image.open('c1.png').resize((256,256),Image.BOX)).astype(np.float32)); lum=np.log(c.mean(-1)+.01); n=normals(h,20.)
best=max(((np.corrcoef(lum.ravel(),(n@np.array([np.sin(a)*np.cos(e),-np.cos(a)*np.cos(e),np.sin(e)])).clip(0).ravel()*shadow(h,20.,a,e).ravel())[0,1],a,e) for a in np.radians(range(100,230,10)) for e in np.radians(range(20,65,6))))
print('photo sun az %.0f el %.0f corr %.2f'%(np.degrees(best[1]),np.degrees(best[2]),best[0])); az,el=best[1:]
L=np.array([np.sin(az)*np.cos(el),-np.cos(az)*np.cos(el),np.sin(el)])
def ao(h,r,steps,ndir=12):
    acc=np.zeros_like(h)
    for k in range(ndir):
        a=2*np.pi*k/ndir; m=np.zeros_like(h)
        for s in steps:
            q=nd.shift(h,(round(np.sin(a)*s),round(np.cos(a)*s)),order=0,mode='nearest'); m=np.maximum(m,(q-h)/(s*r))
        acc+=1-m/np.sqrt(1+m*m)
    return acc/ndir
wideAO=nd.zoom(ao(H[3][::2,::2],40.,[1,2,3,5,8,13,21,40]),2,order=1)
def one(l):
    e,nn,s=LV[l]; r=s*1000/N; h=H[l]; n=normals(h,r); c=lin(np.asarray(Image.open(f'c{l}.png')).astype(np.float32))
    if l<3:
        sh=shadow(h[::2,::2],r*2,az,el); sh=nd.zoom(sh,2,order=1); d=(n@L).clip(0)*sh
        light=np.stack([.17+1.0*d,.215+1.0*d,.33+1.0*d],-1)/1.0
        a=c/light*.8; lit=np.clip(d*3,0,1)[...,None]; g=a@np.array([.35,.45,.2]); g=g[...,None]*1.15; bl=np.clip((a[...,2:3]/(a[...,0:1]*.5+a[...,1:2]*.5+1e-3)-1.02)*5,0,1); a=a*(1-bl*.88)+g*np.array([.97,1,1.04])*bl*.88
    else: a=c*(.95 if l==3 else 1.0)/np.stack([.45+.75*(n@L).clip(0)]*3,-1)*1.0
    a=a.clip(0,None); m=a.max(-1,keepdims=True); a=a/np.maximum(1,m/.92)
    Image.fromarray(((a**(1/2.2))*255).clip(0,255).astype(np.uint8)).save(f'a{l}.png')
    A=ao(h[::2,::2],r*2,[1,2,3,5,8,13,24]); A=nd.zoom(A,2,order=1)
    if l<4:
        e3,n3,s3=LV[3]; r3=s3*1000/N; ys,xs=np.mgrid[0:N,0:N].astype(np.float32); X=e*1000-s*500+(xs+.5)*r; Y=nn*1000+s*500-(ys+.5)*r
        A=np.minimum(A,nd.map_coordinates(wideAO,[(n3*1000+s3*500-Y)/r3-.5,(X-(e3*1000-s3*500))/r3-.5],order=1,mode='nearest')) if l<3 else np.minimum(A,wideAO)
    enc=lambda v:((v*.5+.5)*255).clip(0,255).astype(np.uint8)
    g=np.concatenate([enc(n[...,0]),enc(n[...,1]),(A*255).clip(0,255).astype(np.uint8)],0); Image.fromarray(g).save(f'n{l}.png')
    sz={}
    for tag,px in(('hi',2048),('lo',1024)):
        q=str(74 if tag=='hi' else 68); rs=[] if px==N else ['-resize',str(px),str(px)]
        subprocess.run(['cwebp','-quiet','-m','6','-q',q,*rs,f'a{l}.png','-o',f'{OUT}/{tag}-c{l}.webp'],check=True)
        rs=[] if px==N else ['-resize',str(px),str(px*3)]
        subprocess.run(['cwebp','-quiet','-m','6','-q','58' if tag=='hi' else '58',*rs,f'n{l}.png','-o',f'{OUT}/{tag}-n{l}.webp'],check=True)
        M=1024 if tag=='hi' else 512; k=N//M; b=h.reshape(M,k,M,k).mean((1,3))
        step=[.2,.25,.4,1.,2.][l]; lo=float(b.min()); q=np.round((b-lo)/step).astype(np.int32)
        p=np.zeros_like(q); p[1:,1:]=q[:-1,1:]+q[1:,:-1]-q[:-1,:-1]; p[0,1:]=q[0,:-1]; p[1:,0]=q[:-1,0]; d=q-p; z=np.where(d>=0,d*2,-d*2-1).astype(np.uint16)
        raw=(z&255).astype(np.uint8).tobytes()+(z>>8).astype(np.uint8).tobytes(); open(f'{OUT}/{tag}-h{l}.bin','wb').write(gzip.compress(raw,9))
        for t in 'cnh': sz[tag+t]=os.path.getsize(f'{OUT}/{tag}-{t}{l}.'+('bin' if t=='h' else 'webp'))//1024
        sz.setdefault('meta',{})[tag]=dict(lo=lo,step=step,n=M)
    print(l,sz,flush=True); return dict(x=e*1000-ES,z=-(nn*1000-NS),size=s*1000,lo=sz['meta']['hi']['lo'],loLo=sz['meta']['lo']['lo'],step=step)
if __name__=='__main__':
    with cf.ThreadPoolExecutor(3) as ex: meta=list(ex.map(one,range(5)))
    json.dump(meta,open(f'{OUT}/levels.json','w')); print(meta)
