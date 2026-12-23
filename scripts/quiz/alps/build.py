# Nested square levels around the Matterhorn, coarse to fine, on the Swiss grid (EPSG:2056).
import numpy as np, glob, os, json, math, sys, concurrent.futures as cf
import rasterio
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_origin
from rasterio.windows import from_bounds
from PIL import Image
from scipy import ndimage as nd
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif',GDAL_HTTP_MULTIRANGE='YES')
N=2048
LV=[(2617.30,1091.95,2.56),(2618.20,1092.60,5.12),(2620.50,1094.00,10.24),(2619.0,1093.0,40.96),(2619.0,1093.0,163.84)]
def T(l):
    e,n,s=LV[l]; r=s*1000/N; return from_origin(e*1000-s*500,n*1000+s*500,r,r),r
def merc(z,kind):
    fs=glob.glob(f'raw/{kind}_{z}_*'); xy=[tuple(map(int,f.rsplit('.',1)[0].split('_')[-2:])) for f in fs]
    x0,x1=min(x for x,_ in xy),max(x for x,_ in xy); y0,y1=min(y for _,y in xy),max(y for _,y in xy)
    out=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256,3),np.uint8)
    for f,(x,y) in zip(fs,xy): out[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=np.asarray(Image.open(f).convert('RGB'))
    w=2*math.pi*6378137/2**z; o=math.pi*6378137
    return out,from_origin(-o+x0*w,o-y0*w,w/256,w/256)
def warp(a,tr,l,res=Resampling.cubic):
    out=np.zeros((N,N),np.float32); reproject(a.astype(np.float32),out,src_transform=tr,src_crs='EPSG:3857',dst_transform=T(l)[0],dst_crs='EPSG:2056',resampling=res); return out
print('wide'); 
def ter(z): a,t=merc(z,'ter'); a=a.astype(np.float32); return a[...,0]*256+a[...,1]+a[...,2]/256-32768,t
H13,T13=ter(13); H10,T10=ter(10); S13,TS13=merc(13,'s2'); S11,TS11=merc(11,'s2')
def local(l,kind,bands):
    out=np.full((bands,N,N),np.nan,np.float32); tr,r=T(l); e,n,s=LV[l]
    def rd(job):
        f,dst=job
        with rasterio.open(f) as ds:
            b=ds.bounds; px=int(round((b.right-b.left)/r)); 
            a=ds.read(indexes=list(range(1,bands+1)),out_shape=(bands,px,px),resampling=Resampling.average).astype(np.float32)
            if bands==1: a[a<-100]=np.nan
            else: a[:,a.max(0)<=1]=np.nan; a[:,a.min(0)>=255]=np.nan
        return a,round((b.left-tr.c)/r),round((tr.f-b.top)/r)
    if l==0:
        src=json.load(open('hidem.json' if bands==1 else 'hires.json')); jobs=[('/vsicurl/'+u,0) for t,u in src.items() if 2616<=int(t[:4])<=2618 and 1090<=int(t[5:])<=1093]
    else: jobs=[(f,0) for f in glob.glob(f'raw/{kind}_*.tif')]
    with cf.ThreadPoolExecutor(6) as ex:
        for a,x,y in ex.map(rd,jobs):
            h,w=a.shape[1:]; x0,y0,x1,y1=max(x,0),max(y,0),min(x+w,N),min(y+h,N)
            if x1<=x0 or y1<=y0: continue
            out[:,y0:y1,x0:x1]=a[:,y0-y:y1-y,x0-x:x1-x]
    return out
for l in range(5):
    if os.path.exists(f'h{l}.npy') and '-f' not in sys.argv: continue
    wide=warp(H13,T13,l) if l<4 else warp(H10,T10,l)
    if l<4: rgb=np.stack([warp(S13[...,k],TS13,l) for k in range(3)])
    else: rgb=np.stack([warp(S11[...,k],TS11,l) for k in range(3)])
    r=T(l)[1]
    if l<3:
        d=local(l,'dem',1)[0]; m=np.isnan(d); print(l,'dem missing',m.mean())
        if m.any():
            idx=nd.distance_transform_edt(m,return_distances=False,return_indices=True)
            diff=(d-wide); diff=diff[idx[0],idx[1]]; diff=nd.gaussian_filter(diff,40/r+2); dist=nd.distance_transform_edt(m)*r
            fill=wide+diff*np.exp(-dist/600); d=np.where(m,fill,d)
        h=d
        c=local(l,'img',3); m=np.isnan(c[0]); print(l,'img missing',m.mean())
        ok=~m
        for k in range(3): # match satellite colour to the aerial photo
            a=rgb[k]; a=(a-a[ok].mean())/a[ok].std()*np.nanstd(c[k])*.8+np.nanmean(c[k]); c[k]=np.where(m,a,c[k])
        rgb=c
    else: h=wide
    np.save(f'h{l}.npy',h.astype(np.float32)); Image.fromarray(np.clip(np.moveaxis(rgb,0,-1),0,255).astype(np.uint8)).save(f'c{l}.png')
    print(l,h.min(),h.max(),np.unravel_index(h.argmax(),h.shape),flush=True)
