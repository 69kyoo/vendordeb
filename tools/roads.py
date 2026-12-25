"""Carriageways with their real number of lanes. OSM lane tags first, then data/lanes.json (counted on aerial imagery), then a rule of
thumb by class; every road keeps the source of its number. Lane widths are the usual ones for a town, not surveyed."""
import json,math,os
from collections import defaultdict
from shapely.geometry import LineString,Point,Polygon
from shapely.ops import unary_union
CAR=('tertiary','secondary','tertiary_link','residential','unclassified')
SEEN=json.load(open(os.path.join(os.path.dirname(__file__),'../data/lanes.json'),encoding='utf8'))
PARK=2.1;GUTTER=.5;STEP=2
LANE=lambda n,cls,one:3.25 if n>=4 else 3.3 if n>=3 or cls!='residential' and n==2 else (3.75 if n==1 else 2.85)
class Road:
    def __init__(s,e,line):
        t=e['tags'];s.id=e['id'];s.t=t;s.line=line;s.cls=t['highway'];s.name=t.get('name','');s.one=t.get('oneway')=='yes';s.nodes=e.get('nodes') or [];q=SEEN.get(str(s.id),{})
        if 'lanes' in t:s.runs=[(0,int(t['lanes']))];s.src='osm'
        elif 'runs' in q or 'lanes' in q:s.runs=[tuple(r) for r in q.get('runs',[(0,q.get('lanes'))])];s.src='imagery'
        else:s.runs=[(0,1 if s.one or s.cls=='tertiary_link' else 2)];s.src='estimated'
        s.park=q.get('park');s.bay=q.get('bay');s.cyc={'left':0,'right':0}
        for k in s.cyc:
            if 'lane' in(t.get('cycleway'),t.get('cycleway:both'),t.get('cycleway:'+k)):s.cyc[k]=1.4
        s.w0=s.w1=None
    def n(s,d):return [n for a,n in s.runs if d>=a][-1]
    def lane(s,d):n=s.n(d);return LANE(n,s.cls,s.one)
    def own(s,d):
        """Metres of carriageway to the left and right of the middle of the moving lanes."""
        h=s.n(d)*s.lane(d)/2+GUTTER/2;return h+s.cyc['left']+(PARK if s.park=='left' else 0),h+s.cyc['right']+(PARK if s.park=='right' else 0)
    def sides(s,d):
        L=s.line.length;l,r=s.own(d)
        for a,_ in s.runs[1:]: # a run fades into the next one
            if abs(d-a)<12:k=(d-a+12)/24;p,q=s.own(a-.01),s.own(a+.01);l,r=(p[i]+(q[i]-p[i])*k for i in(0,1))
        if s.bay:k=max(0,min(1,(d-s.bay[1]+9)/9,(s.bay[2]+9-d)/9));l,r=(l+3*k,r) if s.bay[0]=='left' else(l,r+3*k)
        for w,x in((s.w0,d),(s.w1,L-d)):
            T=min(14 if not w or sum(w)>.8*sum(s.own(d)) else 34,L/2)
            if w and x<T:k=x/T;k=k*k*(3-2*k);l,r=w[0]+(l-w[0])*k,w[1]+(r-w[1])*k
        return l,r
    def width(s):return round(max(sum(s.own(a)) for a,_ in s.runs),2)
    def at(s,d):
        a=s.line.interpolate(max(0,d-.6));b=s.line.interpolate(min(s.line.length,d+.6));p=s.line.interpolate(d);L=a.distance(b) or 1;return p.x,p.y,(b.x-a.x)/L,(b.y-a.y)/L
    def off(s,d,o):x,y,dx,dy=s.at(d);return x-dy*o,y+dx*o
    def strip(s,a,b,f):
        L=s.line.length;a,b=max(0,a),min(L,b);v=sorted({a,b,*(s.line.project(Point(c)) for c in s.line.coords if a<s.line.project(Point(c))<b),*(a+(b-a)*i/max(1,round((b-a)/STEP)) for i in range(max(1,round((b-a)/STEP))+1))})
        return [s.off(d,f(d)) for d in v]
    def poly(s):
        q=[];g=lambda k:s.strip(0,s.line.length,lambda d:s.sides(d)[0] if k else -s.sides(d)[1]);l,r=g(1),g(0)
        for i in range(0,len(l)-1,8):q.append(Polygon([*l[i:i+9],*r[i:i+9][::-1]]).buffer(.01,join_style='mitre'))
        q+=[Point(c).buffer(min(s.sides(s.line.project(Point(c)))),quad_segs=6) for c in s.line.coords];return unary_union(q).simplify(.02)
def turn(a,b):return abs((b-a+math.pi)%(2*math.pi)-math.pi)
class Network:
    def __init__(s,ways,D,solid):
        """ways: (element, line) of every road for cars; solid: outlines nothing may run into."""
        s.roads=[Road(e,l) for e,l in ways];s.by={r.id:r for r in s.roads};s.ends=defaultdict(list)
        s.xy={}
        for r in s.roads:
            for i,(n,c) in enumerate(zip(r.nodes,r.line.coords)):
                s.xy[n]=c
                if i:s.ends[n].append((r,-1))
                if i<len(r.nodes)-1:s.ends[n].append((r,1))
        s.cross={n for n,l in s.ends.items() if len(l)>2}
        # roads that simply go on under another id share their width at the joint; big junctions keep the full width
        for n,l in s.ends.items():
            for r,k in l:
                end=0 if n==r.nodes[0] else 1 if n==r.nodes[-1] else None
                if end is None:continue
                me=s.dir(r,n,k);best=None
                for q,j in l:
                    if q is r:continue
                    t=turn(me,s.dir(q,n,j)+math.pi)
                    if t<.6 and(best is None or t<best[0]):best=(t,q,j)
                if not best:continue
                _,q,j=best;d=0 if n==q.nodes[0] else q.line.length if n==q.nodes[-1] else q.line.project(Point(s.xy[n]));o=q.own(min(d,q.line.length));m=r.own(0 if end==0 else r.line.length)
                if (k==1)==(j==1):o=o[::-1] # the ways are drawn against each other
                if not(r.one!=q.one):v=tuple((a+b)/2 for a,b in zip(o,m))
                else:v=m if r.one else tuple(a*.68 for a in m) # two one-way roads run together: the broad road opens up behind the tip of the island
                if end==0:r.w0=v
                else:r.w1=v
        g=unary_union([r.poly() for r in s.roads]).simplify(.02)
        # corners: kerbs turn in an arc, but only at junctions, so that medians between two carriageways stay
        near=unary_union([Point(s.xy[n]).buffer(max(max(r.own(0)) for r,_ in s.ends[n])+9) for n in s.cross])
        round_=g.buffer(5).buffer(-5).difference(g).intersection(near);g=unary_union([g,*[p for p in getattr(round_,'geoms',[round_]) if p.area<70]])
        s.area=g.difference(solid.intersection(g.buffer(4,quad_segs=2)).buffer(1.4,join_style='mitre')).buffer(-.6,quad_segs=4).buffer(.6,quad_segs=4).simplify(.02)
        s.stops=s.busstops(D)
        s.lights={e['id'] for e in D if e['type']=='node' and e.get('tags',{}).get('highway')=='traffic_signals'}
        s.zebra={e['id'] for e in D if e['type']=='node' and e.get('tags',{}).get('highway')=='crossing' and e['tags'].get('crossing:markings')!='no' and e['tags'].get('crossing')!='unmarked'}
    def busstops(s,D):
        from math import cos,radians
        return [((e['lon']-21.6245)*111320*cos(radians(47.5315)),(e['lat']-47.5315)*111195) for e in D if e['type']=='node' and e.get('tags',{}).get('highway')=='bus_stop']
    def dir(s,r,n,k):
        d=r.line.project(Point(s.xy[n]));x,y,_,_=r.at(d);p=r.line.interpolate(min(r.line.length,d+8) if k==1 else max(0,d-8));return math.atan2(p.y-y,p.x-x)
    def nearest(s,p):return min(s.roads,key=lambda r:r.line.distance(p))
    def marks(s,near):
        """Painted lines and arrows: [kind, points] and [x, y, angle, which], from the lane numbers."""
        M=[];A=[];stops=[]
        for r in s.roads:
            L=r.line.length;cut=[]
            for n in r.nodes:
                if n not in s.cross:continue
                d=r.line.project(Point(s.xy[n]));me=[s.dir(r,n,k) for q,k in s.ends[n] if q is r];w=0
                for q,k in s.ends[n]:
                    if q is r:continue
                    a=min(turn(m,s.dir(q,n,k)+(math.pi if len(me)==1 else 0)) for m in me);a=min(a,abs(math.pi-a))
                    if a>.45:w=max(w,max(q.own(q.line.project(Point(s.xy[n]))))/max(.6,math.sin(a)))
                if w:cut.append((d-w-1.5,d+w+1.5))
            z=[r.line.project(Point(s.xy[n])) for n in r.nodes if n in s.zebra];cut+=[(d-2.6,d+2.6) for d in z];cut.sort();free=[];p=0
            for a,b in cut:
                if a>p:free.append((p,a))
                p=max(p,b)
            if p<L:free.append((p,L))
            sig=[r.line.project(Point(s.xy[n])) for n in r.nodes if n in s.lights]
            for a0,b0 in free:
                for i,(ra,n) in enumerate(r.runs):
                    rb=r.runs[i+1][0] if i+1<len(r.runs) else 1e9;a,b=max(a0,ra+(12 if i else 0)),min(b0,rb-(12 if rb<1e9 else 0))
                    if b-a<4 or r.t.get('lane_markings')=='no' and r.src!='imagery' or n<2:continue
                    w=r.lane(a);fwd=n if r.one else int(r.t.get('lanes:forward',(n+1)//2))
                    if not r.one and n==2 and r.cls=='residential' and 'lanes' not in r.t:continue # side streets carry no centre line
                    at=lambda i:(lambda d:n*w/2-i*w) # offset of line i, counted from the left edge
                    before=lambda d:any(0<=x-d<40 for x,_ in cut);after=lambda d:any(0<=d-y<40 for _,y in cut)
                    for i in range(1,n):
                        mid=not r.one and i==n-fwd;q=a
                        cl=[('double' if n>=4 else 'solid' if b-a<45 else 'dash') if mid else None]
                        if mid:M.append([cl[0],r.strip(a,b,at(i))]);continue
                        up=i>n-fwd or r.one # this line divides lanes that run along the way
                        s1=min(b,max(a,b-22)) if up and before(b) else b;s0=a if up or not after(a) else min(b,a+22)
                        if s1-s0>3:M.append(['dash',r.strip(s0,s1,at(i))])
                        if s1<b-3:M.append(['solid',r.strip(s1,b,at(i))])
                        if s0>a+3:M.append(['solid',r.strip(a,s0,at(i))])
                    for up in(1,0):
                        if not up and r.one:continue
                        k=fwd if up else n-fwd;d=b if up else a;end=(b0 if up else a0)
                        if abs(d-end)>.1 or not k or not any(abs((x if up else y)-d)<.2 for x,y in cut):continue
                        if d<1 or d>L-1:continue
                        edge=lambda j:(n*w/2-(n-fwd+j)*w) if up else (n*w/2-j*w)
                        if any(abs(x-d)<14 for x in sig) or any(0<=(x-d if up else d-x)<4 for x in z):
                            o=.4 if up else -.4;M.append(['stop',[r.off(d-o,edge(0)-.15),r.off(d-o,edge(k)+.15)]]);stops.append((r,d))
                        if k<2 or b-a<16:continue
                        near_=[q for q in r.nodes if q in s.cross and -2<(r.line.project(Point(s.xy[q]))-d)*(1 if up else -1)<32]
                        if not near_:continue
                        node=min(near_,key=lambda q:abs(r.line.project(Point(s.xy[q]))-d-(8 if up else -8)));go=s.exits(r,node,up);tag=r.t.get('turn:lanes') if up else None
                        for j in range(k):
                            m=j if up else k-1-j # counted from the driver's left
                            t=[q for q in(tag.split('|')[m] if tag and tag.count('|')==k-1 else '').replace('through','S').replace('slight_left','L').replace('left','L').replace('slight_right','R').replace('right','R').split(';') if q in('S','L','R')]
                            if not t:
                                t=['S'] if 'S' in go else []
                                if 'L' in go and m==0:t=['L'] if k>2 or not t else ['L']+t
                                if 'R' in go and m==k-1:t=t+['R'] if k<4 or not t else ['R']
                                t=t or [sorted(go)[0]] if go else ['S']
                            c=(edge(j)+edge(j+1))/2
                            for back in(7,26):
                                if b-a<back+5:continue
                                e=d-back if up else d+back;x,y=r.off(e,c);_,_,dx,dy=r.at(e);A.append([round(x,2),round(y,2),round(math.atan2(dy,dx)+(0 if up else math.pi),3),''.join(q for q in 'LSR' if q in t)])
                if b0-a0>6:
                    for side,sg in(('left',1),('right',-1)):
                        if r.cyc[side]:M.append(['solid',r.strip(a0,b0,lambda d:sg*(r.n(d)*r.lane(d)/2+.05))])
                        if r.park==side:
                            o=lambda d:sg*(r.n(d)*r.lane(d)/2+r.cyc[side]+GUTTER/2);k=int((b0-a0-6)//5.5)
                            for i in range(k+1):e=a0+3+i*5.5;M.append(['bay',[r.off(e,o(e)),r.off(e,o(e)+sg*(PARK-.15))]])
        for e in s.stops: # yellow zigzag along the kerb at every bus stop
            p=Point(e);r=s.nearest(p)
            if r.line.distance(p)>18:continue
            d=r.line.project(p);x,y,dx,dy=r.at(d);sg=1 if dx*(p.y-y)-dy*(p.x-x)>0 else -1;c=lambda q:sg*(r.sides(q)[0 if sg>0 else 1]-1.3)
            a,b=max(2,d-8),min(r.line.length-2,d+8)
            if b-a>8:k=int((b-a)//2);M.append(['bus',[r.off(a+(b-a)*i/k,c(a+(b-a)*i/k)+(.7 if i%2 else -.7)) for i in range(k+1)]])
        safe=s.area.buffer(-.12);inside=lambda q:near.contains(Point(q));keep=[]
        for k,l in M:
            g=LineString(l).intersection(safe)
            keep+=[[k,[[round(x,2),round(y,2)] for x,y in q.coords]] for q in getattr(g,'geoms',[g]) if q.geom_type=='LineString' and q.length>(.8 if k in('bay','stop') else 2) and near.intersects(q)]
        return keep,[q for q in A if inside(q[:2])]
    def exits(s,r,n,up):
        """Which ways lead on from this junction for somebody arriving on r."""
        come=s.dir(r,n,-1 if up else 1)+math.pi;o=set()
        for q,k in s.ends[n]:
            if q is r and k==(-1 if up else 1) or q.one and k<0:continue
            a=(s.dir(q,n,k)-come+math.pi)%(2*math.pi)-math.pi
            if abs(a)<2.7:o.add('S' if abs(a)<.6 else 'L' if a>0 else 'R')
        return o
