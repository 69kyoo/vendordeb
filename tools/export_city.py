"""OpenStreetMap extract (ODbL) -> public/data/city.json + blender/assets/roofs.bin. Local metres: x east, y north, origin 47.5315N 21.6245E.
Run: python tools/export_city.py   (needs shapely>=2.1, numpy)
Every height is either 'measured' (from photos), 'levels' (OSM building:levels) or 'estimated' (rule of thumb)."""
import json,math,random,struct,os,sys
import numpy as np
from shapely.geometry import Polygon,LineString,Point,MultiPolygon,box,MultiLineString
from shapely.ops import unary_union,linemerge,split
from shapely import constrained_delaunay_triangles as cdt, set_precision
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from roads import CAR,Network
R=os.path.join(os.path.dirname(__file__),'..')
D=json.load(open(os.path.join(R,'data/osm-extract.json'),encoding='utf8'))['elements']
LA,LO=47.5315,21.6245;KX=111320*math.cos(math.radians(LA))
P=lambda g:((g['lon']-LO)*KX,(g['lat']-LA)*111195)
AREA=box(-430,-480,430,480)
NEAR=(-330,-400,420,470) # playable area, same as BOUNDS in src/sim/bounds.ts
r2=lambda c:[round(v,2) for v in c]
def geom(e):
    if e['type']=='way':
        p=[P(g) for g in e['geometry']]
        return Polygon(p).buffer(0) if len(p)>3 and p[0]==p[-1] else None
    ls={'outer':[],'inner':[]}
    for m in e.get('members',[]):
        if 'geometry' in m and m['role'] in ls: ls[m['role']].append(LineString([P(g) for g in m['geometry']]))
    def polys(l):
        if not l:return Polygon()
        m=linemerge(l) if len(l)>1 else l[0];m=[m] if m.geom_type=='LineString' else list(m.geoms)
        return unary_union([Polygon(x.coords).buffer(0) for x in m if len(x.coords)>3 and x.is_ring])
    return polys(ls['outer']).difference(polys(ls['inner']))
def parts(g):
    if g is None or g.is_empty:return []
    return [x for x in getattr(g,'geoms',[g]) if x.geom_type=='Polygon' and x.area>.3]
def ring(p):return [r2(c) for c in list(p.exterior.coords)[:-1]]
def pj(p):return [ring(p)]+[[r2(c) for c in list(i.coords)[:-1]] for i in p.interiors]
T=lambda e:e.get('tags',{})

# ---------- buildings ----------
HIST=Polygon([(-160,-380),(-160,300),(170,300),(170,-380)])
# ground floor set back from the outline: metres all round, or the recesses of the two Fórum portals
BASE={121177949:2.4,445512691:1.5,135802973:[[(334.4,92.9),(330.9,97.4),(342.8,106.6),(346.2,102.1),(347,98),(338,91)],[(295.3,284.6),(293.4,278.8),(282.6,282.8),(284.6,288.6)]]}
# height, roof kind, roof rise, style, tint  | measured from photographs unless noted
KEY={
 304275917:dict(h=10.4,roof='mansard',rh=5,style='key',c='#e3d28a'),
 312561587:dict(h=12.2,roof='hip',rh=4.6,style='key',c='#e6c48f'),
 380776570:dict(h=17.6,roof='hip',rh=3.4,style='key',c='#dcb95e'),
 312561588:dict(h=18.8,roof='mansard',rh=5.5,style='key',c='#b3aca0'),
 4191898:dict(h=17.5,roof='flat',rh=.9,style='key',c='#84b394'),
 244469677:dict(h=25,roof='flat',rh=1,style='key',c='#9a948a'),
 3305555:dict(h=17,roof='hip',rh=5,style='key',c='#e2cdbb'),
 4194111:dict(h=24,roof='mansard',rh=5,style='key',c='#d7877a'),
 3305554:dict(h=14.8,roof='hip',rh=5,style='key',c='#e6dcaa'),
 312561580:dict(h=24.5,roof='flat',rh=1,style='key',c='#c9c8c0'),
 4194112:dict(h=20,roof='mansard',rh=5,style='key',c='#b9b6aa'),
 4194109:dict(h=20,roof='flat',rh=1,style='block',c='#c4c0b4'),
 312722615:dict(h=17,roof='hip',rh=5,style='key',c='#c99a63'),
 312722626:dict(h=17,roof='hip',rh=5,style='key',c='#c99a63'),
 312176642:dict(h=12.4,roof='hip',rh=5,style='key',c='#e3bd8a'),
 312561591:dict(h=20,roof='mansard',rh=5,style='key',c='#a99f92'),
 487010953:dict(h=20,roof='mansard',rh=5,style='key',c='#a99f92'),
 312556662:dict(h=15.4,roof='hip',rh=4.5,style='key',c='#ddd09a'),
 4197773:dict(h=15.5,roof='hip',rh=5.5,style='classic',c='#efe3b4'),
 312556660:dict(h=14,roof='hip',rh=5,style='classic',c='#eadfae'),
 135802973:dict(h=12.6,roof='flat',rh=1,style='key',c='#dcd6c8'),   # Fórum: lower part, the towers stand on it (blender/src/malls.py)
 186465879:dict(h=14.5,roof='hip',rh=4,style='key',c='#a8523a'),   # Új városháza
 458592664:dict(h=15.5,roof='flat',rh=.5,style='key',c='#d9c083'),
 486975920:dict(h=15,roof='hip',rh=4,style='key',c='#c79a55'),
 486980111:dict(h=17,roof='flat',rh=.6,style='key',c='#8a7c70'),
 486144742:dict(h=9.4,roof='hip',rh=3.6,style='key',c='#c3c1bd'),
 121177949:dict(h=15.4,roof='flat',rh=1,style='key',c='#d9dad8'),   # Debrecen Plaza
 445512691:dict(h=21,roof='flat',rh=1,style='key',c='#c9683a'),     # Nagypiac
 486171960:dict(h=14.6,roof='flat',rh=1,style='key',c='#e4dfd0'),   # Halköz üzletház
}
def hipRoof(poly,kind,rh,h,steps):
    """Roof surface as triangles; height is a function of the distance from the eaves (mitred insets follow the straight skeleton)."""
    lo,hi=0,60
    while hi-lo>.05:
        m=(lo+hi)/2
        if poly.buffer(-m).is_empty:hi=m
        else:lo=m
    dm=max(lo,.3)
    if kind=='mansard':
        k=min(1.6,dm*.5);f=lambda d:rh*.72*min(1,d/k)+rh*.28*max(0,min(1,(d-k)/max(.1,min(dm,6)-k)));ds=[0,k]+list(np.linspace(k,dm,steps)[1:])
    else:
        sl=min(.78,rh/max(dm,.5)) if dm<7 else rh/7
        f=lambda d:min(d,7.)*sl;ds=list(np.linspace(0,min(dm,7.),steps+1))+([dm] if dm>7.2 else [])
    out=[];prev=poly
    def V(p):return f(min(dm,poly.exterior.distance(p) if not poly.interiors else poly.boundary.distance(p)))
    for d in ds[1:]:
        nx=poly.buffer(-min(d,dm-.02),join_style='mitre',mitre_limit=8)
        band=prev.difference(nx) if d<ds[-1] else prev
        for b in parts(band) if d<ds[-1] else [q for q in parts(prev) ]:
            for t in cdt(b).geoms:
                out.append([(x,y,h+V(Point(x,y))) for x,y in list(t.exterior.coords)[:3]])
        prev=nx
        if nx.is_empty:break
    return out
rnd=random.Random(7)
B=[];roofs=[];nr=0;stat={}
PASTEL=['#e8dcb8','#e2cfa2','#ddc18f','#d9cbb7','#cfc6b2','#e6d6c0','#d8b79a','#c9c2b4','#e9e2d0','#cdbb9a','#d6c9a8','#c7b299','#dfd3c3']
SKIP={135454615,120183535}
def emit(i,p,t,k=None):
    global nr
    p=p.simplify(.18)
    if p.geom_type!='Polygon' or p.area<6:return
    c=p.centroid;a=p.area;bt=t['building'];src='estimated';far=c.distance(Point(0,-60))
    r=random.Random(i)
    if k:src='measured';o=dict(k)
    else:
        lv=t.get('building:levels')
        if lv:n=int(float(lv));src='levels'
        elif bt in('outbuilding','garages','garage','shed','roof','service','guardhouse'):n=1
        elif bt=='house':n=1
        elif bt=='apartments':n=4 if a<450 else 5
        elif bt in('school','public','dormitory','office','hotel','commercial'):n=3
        elif a<70:n=1
        elif HIST.contains(c):n=2 if a<650 else 3
        else:n=1 if a<260 else 2
        fh=2.85 if bt=='apartments' and n>4 else 3.6 if HIST.contains(c) else 3.2
        h=n*fh+(1.1 if n>1 else .4)
        if bt=='roof':h=3.4
        block=n>=5 or bt=='apartments' and n>3
        flat=block or bt in('outbuilding','garages','roof','service','commercial') or a>2600
        o=dict(h=round(h,2),roof='flat' if flat else 'hip',rh=.5 if flat else round(r.uniform(3,4.6),1),style='block' if block else 'plain' if n==1 and a<90 or bt in('outbuilding','garages','roof','service') else 'house' if n==1 else r.choice(['classic','classic','shop']) if HIST.contains(c) else 'classic',c=r.choice(PASTEL),n=n)
        if block:o['c']=r.choice(['#d3d0c8','#cfcabd','#d9d3c2','#c9cdca'])
    stat[src]=stat.get(src,0)+1
    b=dict(id=i,p=ring(p),src=src,**o)
    if p.interiors:b['holes']=pj(p)[1:]
    if i in BASE:b['base']=ring(p.buffer(-BASE[i],join_style='mitre') if type(BASE[i]) in(int,float) else p.difference(unary_union([Polygon(q) for q in BASE[i]])))
    if t.get('name'):b['name']=t['name']
    if o['roof']!='flat':
        tr=hipRoof(p.buffer(.45,join_style='mitre',mitre_limit=2.5),o['roof'],o['rh'],o['h'],6 if far<200 else 3)
        b['roof0']=nr;b['roofN']=len(tr);nr+=len(tr);roofs.extend(tr)
    b['roofC']=r.choice([0,0,0,1]) if o['roof']!='flat' else 2
    if i in(312561588,4194112,487010953,312561591,304275917):b['roofC']=1
    if i in(312561587,3305555,3305554,4197773,312556660):b['roofC']=0
    B.append(b)
def cut(p,a,b):
    "split polygon by the infinite line a-b; returns [left,right]"
    dx,dy=b[0]-a[0],b[1]-a[1];l=math.hypot(dx,dy);dx/=l;dy/=l;K=300
    half=Polygon([(a[0]-dx*K,a[1]-dy*K),(a[0]+dx*K,a[1]+dy*K),(a[0]+dx*K-dy*K,a[1]+dy*K+dx*K),(a[0]-dx*K-dy*K,a[1]-dy*K+dx*K)])
    return p.intersection(half),p.difference(half)
allb=[]
for e in D:
    t=T(e)
    if 'building' not in t or e['type'] not in('way','relation'):continue
    g=geom(e)
    if g is None or t['building']=='ruins':continue
    allb.append(g)
    if not AREA.contains(g.centroid) or e['id'] in SKIP:continue
    for q in parts(g):
        if e['id']==312722617:
            # one OSM outline holds two houses: white Piac u. 17 (north) and pink Piac u. 19 (south)
            l,rr=cut(q,(-1.9,-161),(-32.9,-172))
            for w in parts(l):emit(e['id'],w,t,dict(h=15,roof='hip',rh=4,style='key',c='#cf8f8a'))
            for w in parts(rr):emit(e['id'],w,t,dict(h=9.2,roof='hip',rh=4,style='key',c='#d9dcdc'))
        else:emit(e['id'],q,t,KEY.get(e['id']))
kis=[geom(e) for e in D if e['id']==120183535][0]
l_,r_=cut(kis,(37,-310),(40,-321));nave=max((*parts(l_),*parts(r_)),key=lambda g:g.area)
emit(120183535,nave,{'building':'church','name':'Református Kistemplom'},dict(h=11,roof='hip',rh=6.5,style='nave',c='#ece6d2'))
BU=unary_union([b.buffer(0) for b in allb]).intersection(AREA.buffer(30))
import shapely
B4,B6,B8,B3=[BU.buffer(k) for k in(.4,.6,.8,.3)]
for g_ in(BU,B4,B6,B8,B3):shapely.prepare(g_)

# ---------- ground regions (non-overlapping, highest priority first) ----------
W={'tertiary':7.2,'secondary':9,'tertiary_link':5,'residential':6,'service':3.6,'living_street':5,'unclassified':6,'pedestrian':6,'footway':2.2,'cycleway':2,'path':1.6,'steps':2.4}
lines=[(e,LineString([P(g) for g in e['geometry']])) for e in D if e['type']=='way' and len(e.get('geometry',[]))>1]
hw=lambda *k:[(e,l) for e,l in lines if T(e).get('highway') in k and T(e).get('area')!='yes' and T(e).get('tunnel')!='yes']
buf=lambda L,extra=0,cap='flat':unary_union([l.buffer(W[T(e)['highway']]/2+extra,cap_style=cap,join_style='round',quad_segs=4) for e,l in L]) if L else Polygon()
poly=lambda f:unary_union([g for e in D if e['type'] in('way','relation') and 'building' not in T(e) and f(T(e)) for g in [geom(e)] if g is not None and not g.is_empty] or [Polygon()])
tracks=[l for e,l in lines if T(e).get('railway')=='tram']
TR=unary_union(tracks)
NET=Network(hw(*CAR),D,BU);road=NET.area
serv=unary_union([l.buffer((5.8 if T(e).get('lanes')=='2' else W[T(e)['highway']])/2,cap_style='round',join_style='round',quad_segs=4) for e,l in hw('service','living_street')])
square=poly(lambda t:t.get('highway')=='pedestrian')
ped=buf(hw('pedestrian'),0,'round');foot=buf(hw('footway','steps','path'),0,'round');cyc=buf(hw('cycleway'),0,'round')
walk=road.buffer(2.6)
park=poly(lambda t:t.get('leisure') in('park','playground') or t.get('landuse') in('grass','religious') or t.get('natural') in('scrub','wood'))
bed=poly(lambda t:t.get('landuse')=='flowerbed')
parking=poly(lambda t:t.get('amenity')=='parking' and t.get('parking')!='underground')
water=poly(lambda t:t.get('natural')=='water')
corr=TR.buffer(3.0,cap_style='flat',join_style='round')
# stop 'Kossuth tér': platform extent measured in the tower photograph
plat=TR.buffer(4.6).difference(TR.buffer(3).buffer(-1.6)).intersection(box(0,-70,40,-14))
# measured from the georeferenced tower photograph (see docs/ASSETS.md)
BEDS=[[(1.9,2.9),(1.4,-10),(-2.3,-11.1),(-11.2,-.6)],[(1.5,-15.1),(3.1,-15.5),(1.3,-31.4),(-.6,-31.4)],[(2.5,-36),(4.6,-36),(2.7,-54.5),(.6,-54.5)],[(3.9,-59.3),(6.4,-59.3),(4.5,-74),(1.7,-74)],
      [(24.6,8),(27.4,8.6),(30,-4),(27,-4.6)],[(27.6,-10.5),(30.4,-9.8),(34.6,-27),(31.8,-27.6)],[(33,-32.5),(35.8,-31.8),(40.6,-51),(37.8,-51.6)],[(39,-55.6),(41.8,-55),(46,-72),(43.2,-72.6)]]
mbeds=unary_union([Polygon(b).buffer(0) for b in BEDS])
church=[geom(e) for e in D if e['id']==135454615][0]
AR=AREA
used=Polygon();REG=[]
def add(name,g,lift=0,simp=.06):
    global used
    g=g.intersection(AR).difference(used);g=unary_union(parts(g.buffer(-.02).buffer(.02))) if not g.is_empty else g
    used=unary_union([used,g]);REG.append((name,g.simplify(simp)))
sq=square.difference(road)
add('water',water)
add('bed',unary_union([bed,mbeds]).difference(road).difference(corr))
add('platform',plat)
add('tram',corr.difference(road))
add('road',road)
# Hal köz: the paved, wet middle of the little park round the fountain
HALK=Polygon([(-108+s*6.2*.937-t*7.7*.349,-241+s*6.2*.349+t*7.7*.937) for s,t in((-1,-1),(1,-1),(1,1),(-1,1))])
add('square',unary_union([sq.difference(park.difference(square)),HALK]))
add('lane',serv.difference(park.buffer(-3)))
add('cycle',cyc.difference(sq))
add('foot',unary_union([foot,ped]))
add('parking',parking)
add('grass',park)
add('walk',walk)
add('yard',AR)
regions={n:[pj(q) for q in parts(g)] for n,g in REG}
rd=dict(REG)['road'];shapely.prepare(rd);curbs=[]
near=box(*NEAR)
for q in parts(rd):
    for rg in [q.exterior,*q.interiors]:
        l=LineString(rg.coords).intersection(near)
        for s in getattr(l,'geoms',[l]):
            if s.geom_type=='LineString' and s.length>1:curbs.append([r2(c) for c in s.simplify(.05).coords])
marks,arrows=NET.marks(near)
zeb=[]
rl=hw('tertiary','secondary','residential')
ZW=lambda e,l,p:sum(NET.by[e['id']].sides(l.project(p)))-.6
for e in D:
    if e['type']=='node' and T(e).get('highway')=='crossing' and T(e).get('crossing:markings')!='no' and T(e).get('crossing') not in('unmarked',):
        p=Point(P(e))
        for ee,l in rl:
            if l.distance(p)<.3 and near.contains(p):
                s=l.project(p);a=l.interpolate(max(0,s-1));b=l.interpolate(min(l.length,s+1));zeb.append([round(p.x,2),round(p.y,2),round(math.atan2(b.y-a.y,b.x-a.x),3),round(ZW(ee,l,p),2)]);break

# ---------- vegetation ----------
moved={'kerb':0,'gone':0};shapely.prepare(road);RINGS={}
def kerb(x,y,gap,far=3.5):
    p=Point(x,y)
    if road.distance(p)>=gap:return x,y
    if gap not in RINGS:e=road.buffer(gap+.05);RINGS[gap]=[r for g in getattr(e,'geoms',[e]) for r in(g.exterior,*g.interiors)]
    r=min(RINGS[gap],key=lambda r:r.distance(p));q=r.interpolate(r.project(p))
    if q.distance(p)>far+gap or BU.contains(q):moved['gone']+=1;return None
    moved['kerb']+=1;return q.x,q.y
trees=[];blocked=unary_union([BU.buffer(1.8),road.buffer(.4),TR.buffer(3)])
def tree(x,y,k,h,src):
    q=kerb(x,y,.7)
    if not q:return
    x,y=q
    if AREA.contains(Point(x,y)) and not B8.contains(Point(x,y)) and all((x-a[0])**2+(y-a[1])**2>15 for a in trees):trees.append([round(x,2),round(y,2),k,round(h,1),src])
for x,y in [(4,12),(3,9),(2,5),(4,2)]:tree(x,y,1,5.2,'photo')
for b in BEDS[4:]:
    a=np.mean(b[:2],0);c=np.mean(b[2:],0);n=max(2,round(np.hypot(*(c-a))/6.5))
    for i in range(n):q=a+(c-a)*(i+.5)/n;tree(q[0],q[1],1,rnd.uniform(6.6,8.2),'photo')
for b in BEDS[1:4]:
    a=np.mean(b[:2],0);c=np.mean(b[2:],0)
    for i in range(2):q=a+(c-a)*(i+.5)/2;tree(q[0],q[1],1,rnd.uniform(4.5,5.5),'photo')
for e in D:
    if T(e).get('natural')=='tree' and e['type']=='node':x,y=P(e);tree(x,y,0,rnd.uniform(8,12),'osm')
for e,l in lines:
    if T(e).get('natural')=='tree_row':
        n=max(1,round(l.length/7.5))
        for i in range(n+1):q=l.interpolate(i/n,normalized=True);tree(q.x,q.y,rnd.choice([0,0,1]),rnd.uniform(8,11.5),'osm-row')
for q in parts(park.difference(blocked).buffer(-1.6)):
    n=int(q.area/115);x0,y0,x1,y1=q.bounds
    for _ in range(n*4):
        x,y=rnd.uniform(x0,x1),rnd.uniform(y0,y1)
        if q.contains(Point(x,y)) and n>0 and all((x-a[0])**2+(y-a[1])**2>42 for a in trees):tree(x,y,rnd.choice([0,0,1,2]),rnd.uniform(7,13),'scatter');n-=1

# ---------- furniture ----------
F=dict(bench=[],bin=[],hydrant=[],bike=[],stop=[],signal=[],lampS=[],lampC=[],memorial=[],fountain=[],planter=[],sign=[],flag=[])
def nearDir(p):
    b=min((l for e,l in lines if T(e).get('highway') or T(e).get('railway')=='tram'),key=lambda l:l.distance(p));s=b.project(p);q=b.interpolate(s);return math.atan2(q.y-p.y,q.x-p.x) if q.distance(p)>.3 else 0
M={'bench':('amenity','bench'),'bin':('amenity','waste_basket'),'hydrant':('emergency','fire_hydrant'),'bike':('amenity','bicycle_parking'),'stop':('highway','bus_stop'),'signal':('highway','traffic_signals'),'fountain':('amenity','fountain'),'planter':('man_made','planter'),'flag':('man_made','flagpole')}
for e in D:
    if e['type']!='node':continue
    t=T(e)
    for k,(a,b) in M.items():
        if t.get(a)==b:
            p=Point(P(e))
            if not AREA.contains(p) or BU.contains(p):continue
            d=math.radians(90-float(t['direction'])) if t.get('direction','').replace('.','').isdigit() else nearDir(p)
            if k=='signal':
                l=min((l for _,l in rl),key=lambda l:l.distance(p));s=l.project(p);a1=l.interpolate(max(0,s-1));b1=l.interpolate(min(l.length,s+1));th=math.atan2(b1.y-a1.y,b1.x-a1.x);rr=NET.nearest(p);o=rr.sides(rr.line.project(p))[1]+.7;p=Point(p.x+math.sin(th)*o,p.y-math.cos(th)*o);d=th+math.pi
            q=kerb(p.x,p.y,.5,8)
            if not q:continue
            p=Point(q);F[k].append([round(p.x,2),round(p.y,2),round(d,2)]+([t['name']] if k=='stop' and 'name' in t else []))
    if t.get('historic')=='memorial' or t.get('tourism')=='artwork':
        x,y=P(e);F['memorial'].append([round(x,2),round(y,2),t.get('memorial') or t.get('artwork_type') or '',t.get('name','')])
# benches seen along the hedge beds
for b in BEDS[1:4]:
    a,c=np.array(b[0]),np.array(b[3])
    if c[1]>a[1]:a,c=c,a
    for i in range(4):q=a+(c-a)*(i+.5)/4;F['bench'].append([round(q[0]-.75,2),round(q[1],2),3.05])
for i in range(4):q=np.array([-9.5,.7])+np.array([10.5,2.8])*(i+.5)/4;F['bench'].append([round(q[0],2),round(q[1],2),1.83])
# street lamps along carriageways (spacing estimated, not surveyed)
occ=[]
for e,l in hw('tertiary','residential','pedestrian'):
    if not near.intersects(l):continue
    n=int(l.length//28)
    for i in range(n):
        s=(i+.5)*l.length/max(n,1);a=l.interpolate(s);b=l.interpolate(min(l.length,s+.5));th=math.atan2(b.y-a.y,b.x-a.x);o=(NET.by[e['id']].sides(s)[0] if e['id'] in NET.by else W[T(e)['highway']]/2)+.7;p=Point(a.x-math.sin(th)*o,a.y+math.cos(th)*o)
        if B4.contains(p) or rd.contains(p) or not near.contains(p) or TR.distance(p)<4 or any((p.x-u)**2+(p.y-v)**2<400 for u,v in occ) or square.contains(p) and p.y>-90:continue
        occ.append((p.x,p.y));F['lampS'].append([round(p.x,2),round(p.y,2),round(th-math.pi/2,2)])
# historic catenary / lantern posts: first ones measured, the rest continue at the measured ~20 m rhythm beside the tracks
meas=[(18.2,23.3,1),(17.2,10.7,1),(17.1,-1.3,1),(-.1,-16.6,0),(1.0,-37.2,0),(1.8,-59.1,0),(5,-76,0),(30.5,-78,1)]
lc=[[*m[:2],m[2],'photo'] for m in meas]
main=max((l for l in tracks),key=lambda l:l.length)
W2=TR.buffer(4.4,cap_style='flat')
for q in parts(W2)[:3]:
    ex=q.exterior;n=int(ex.length/21)
    for i in range(n):
        p=ex.interpolate((i+.3)*21)
        if not(-330<p.y<455) or any((p.x-m[0])**2+(p.y-m[1])**2<260 for m in lc) or B6.contains(p) or rd.contains(p):continue
        lc.append([round(p.x,2),round(p.y,2),0,'rhythm'])
for m in lc:
    p=Point(m[0],m[1]);s=TR.interpolate(TR.project(p));m[2]=round(math.atan2(s.y-p.y,s.x-p.x),2)
F['lampC']=lc
# street names at real junctions
seen=set()
for e,l in hw('tertiary','residential','pedestrian','living_street'):
    n=T(e).get('name');
    if not n or n in seen or not near.intersects(l):continue
    pt=l.intersection(near).interpolate(3) if l.intersection(near).geom_type=='LineString' else None
    if pt is None:continue
    a=l.project(pt);b=l.interpolate(min(l.length,a+1));th=math.atan2(b.y-pt.y,b.x-pt.x);o=(NET.by[e['id']].sides(a)[0] if e['id'] in NET.by else W[T(e)['highway']]/2)+.9;q=Point(pt.x-math.sin(th)*o,pt.y+math.cos(th)*o)
    if B3.contains(q) or rd.contains(q) or square.contains(q) and q.y>-60:continue
    seen.add(n);F['sign'].append([round(q.x,2),round(q.y,2),round(th,2),n])
fences=[[r2(c) for c in l.coords] for e,l in lines if T(e).get('barrier') in('fence','wall','retaining_wall') and near.intersects(l)]
hedges=[[r2(c) for c in l.coords] for e,l in lines if T(e).get('barrier')=='hedge' and near.intersects(l)]
places=[]
for e,l in lines:
    n=T(e).get('name')
    if n and T(e).get('highway') in('tertiary','residential','pedestrian','living_street','service','footway') and near.intersects(l):places.append([n,[r2(c) for c in l.simplify(1).coords]])
sqs=[[T(e)['name'],pj(q)] for e in D if e['type'] in('way','relation') and T(e).get('name') and (T(e).get('highway')=='pedestrian' and (T(e).get('area')=='yes' or e['type']=='relation') or T(e).get('leisure')=='park') for q in parts(geom(e))]
# roads with motor traffic (for the sound of traffic) and what OSM knows about monuments (for the cards in the game)
W={'tertiary':1,'tertiary_link':.8,'residential':.35,'living_street':.15}
traffic=[[W[T(e)['highway']],[r2(c) for c in l.simplify(1).coords]] for e,l in lines if T(e).get('highway') in W and near.intersects(l)]
def info(e):
    t=T(e);x,y=P(e) if e['type']=='node' else geom(e).representative_point().coords[0]
    return [round(x,2),round(y,2),t['name'],t.get('memorial') or t.get('artwork_type') or t.get('historic') or 'artwork',t.get('artist_name',''),t.get('start_date',''),t.get('inscription','')]
infos=[info(e) for e in D if T(e).get('name') and (T(e).get('historic') in('memorial','monument','archaeological_site') or T(e).get('tourism')=='artwork') and (e['type']=='node' or geom(e))]
# named shops and services for the map: position, name, kind
def kind(t):
    a,s=t.get('amenity'),t.get('shop')
    if a in('restaurant','cafe','fast_food','bar','pub','ice_cream','biergarten','food_court') or s in('bakery','pastry','confectionery','coffee'):return 'food'
    if a in('theatre','cinema','library','arts_centre') or t.get('tourism') in('museum','gallery'):return 'fun'
    if a in('bank','pharmacy','post_office','clinic','doctors','dentist','police','townhall') or t.get('tourism') in('hotel','hostel','guest_house','apartment','information'):return 'help'
    if s and s!='vacant' or a=='marketplace':return 'shop'
    if t.get('railway')=='tram_stop' or t.get('highway')=='bus_stop' or a in('parking','taxi') and t.get('access')!='private':return 'stop'
pois=[]
for e in D:
    t=T(e);k=kind(t)
    if not k or not t.get('name'):continue
    g=Point(P(e)) if e['type']=='node' else geom(e)
    if g is None or g.is_empty:continue
    q=g if e['type']=='node' else g.representative_point()
    if near.contains(q) and t['name'][0]!='[' and not any(o[2]==t['name'] and math.hypot(o[0]-q.x,o[1]-q.y)<45 for o in pois):pois.append([round(q.x,1),round(q.y,1),t['name'],k])
pois.sort(key=lambda o:(o[3],o[2]))
c0=np.array([(-29+15)/2,(49.5+65.8)/2]);fx=np.array([.938,.347]);bk=np.array([-.347,.938])
half=Polygon([tuple(c0+fx*u+bk*d) for u,d in((-60,4.2),(60,4.2),(60,80),(-60,80))])
ctr=hipRoof(max(parts(church.intersection(half)),key=lambda g:g.area).buffer(1.1,join_style='mitre',mitre_limit=2),'hip',7.2,0,10)
churchRoof=[nr,len(ctr)];roofs.extend(ctr)
roads=[dict(id=r.id,name=r.name,lanes=max(n for _,n in r.runs),w=r.width(),lw=round(r.lane(0),2),src=r.src,l=[r2(c) for c in r.line.coords]) for r in NET.roads if near.intersects(r.line)]
city=dict(churchRoof=churchRoof,origin=[LA,LO],osm=json.load(open(os.path.join(R,'data/osm-extract.json'),encoding='utf8')).get('osm3s',{}).get('timestamp_osm_base'),buildings=B,regions=regions,curbs=curbs,marks=marks,arrows=arrows,roads=roads,zebra=zeb,tracks=[[r2(c) for c in l.coords] for l in tracks if l.length>2],trees=trees,furniture=F,fences=fences,hedges=hedges,beds=[[r2(c) for c in b] for b in BEDS],streets=places,pois=pois,traffic=traffic,info=infos,squares=sqs,church=ring(church),kistemplom=ring([geom(e) for e in D if e['id']==120183535][0]))
os.makedirs(os.path.join(R,'public/data'),exist_ok=True)
json.dump(city,open(os.path.join(R,'public/data/city.json'),'w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
np.array(roofs,dtype='<f4').tofile(os.path.join(R,'blender/assets/roofs.bin'))
print('buildings',len(B),stat,'roof tris',nr,'trees',len(trees),{k:len(v) for k,v in F.items()},'zebra',len(zeb),'curbs',len(curbs))
print({n:(len(v),sum(len(r) for p in v for r in p)) for n,v in regions.items()})
from collections import Counter
print('roads',len(roads),Counter(r['src'] for r in roads),'marks',Counter(k for k,_ in marks),'arrows',len(arrows),'moved',moved)
