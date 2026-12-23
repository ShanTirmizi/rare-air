# Downloads Swiss survey tiles (swissALTI3D, SWISSIMAGE) and wide-area tiles around the Matterhorn.
import requests, sys, os, json, concurrent.futures as cf
R='raw/'; s=requests.Session(); s.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=24,max_retries=3))
def get(u,p):
    if os.path.exists(p) and os.path.getsize(p)>0: return 1
    r=s.get(u,timeout=60)
    if r.status_code!=200: return 0
    open(p+'.t','wb').write(r.content); os.rename(p+'.t',p); return 1
def stac(col):
    u=f'https://data.geo.admin.ch/api/stac/v0.9/collections/{col}/items?bbox=7.62,45.93,7.79,46.06&limit=100'; best={}
    while u:
        j=s.get(u,timeout=60).json()
        for f in j['features']:
            t=f['id'].split('_')[-1]; y=int(f['id'].split('_')[-2])
            if t not in best or best[t][0]<y: best[t]=(y,f['assets'])
        u=next((l['href'] for l in j['links'] if l['rel']=='next'),None)
    return best
jobs=[]
D=stac('ch.swisstopo.swissalti3d'); I=stac('ch.swisstopo.swissimage-dop10')
def inb(t):
    e,n=map(int,t.split('-')); return 2615<=e<=2625 and 1088<=n<=1099
for t,(y,a) in D.items():
    if inb(t):
        k=next(k for k in a if '_2_2056' in k and k.endswith('.tif')); jobs.append((a[k]['href'],R+f'dem_{t}.tif'))
        if 2616<=int(t[:4])<=2618 and 1090<=int(t[5:])<=1093:
            pass
for t,(y,a) in I.items():
    if inb(t):
        k=next(k for k in a if '_2_2056' in k); jobs.append((a[k]['href'],R+f'img_{t}.tif'))
json.dump({t:[a[k]['href'] for k in a if '_0.1_' in k][0] for t,(y,a) in I.items() if inb(t)},open('hires.json','w'))
json.dump({t:[a[k]['href'] for k in a if '_0.5_' in k and k.endswith('.tif')][0] for t,(y,a) in D.items() if inb(t)},open('hidem.json','w'))
import math
def tiles(z,half,lat=45.9763,lon=7.6586):
    n=2**z; dx=half/(111320*math.cos(math.radians(lat))); dy=half/111320
    X=lambda l:int((l+180)/360*n); Y=lambda a:int((1-math.asinh(math.tan(math.radians(a)))/math.pi)/2*n)
    return [(z,x,y) for x in range(X(lon-dx),X(lon+dx)+1) for y in range(Y(lat+dy),Y(lat-dy)+1)]
for z,h in((13,23000),(10,86000)):
    for z,x,y in tiles(z,h): jobs.append((f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',R+f'ter_{z}_{x}_{y}.png'))
for z,h in((13,23000),(11,86000)):
    for z,x,y in tiles(z,h): jobs.append((f'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg',R+f's2_{z}_{x}_{y}.jpg'))
print(len(D),len(I),len(jobs),flush=True)
with cf.ThreadPoolExecutor(20) as ex: res=list(ex.map(lambda j:get(*j),jobs))
print('ok',sum(res),'fail',[j[1] for j,r in zip(jobs,res) if not r][:10])
