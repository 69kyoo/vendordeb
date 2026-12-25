"""Paving, carriageways, kerbs, markings and rails; all outlines from OpenStreetMap."""
from lib import *
ROAD = -.1
def offset(l, d):
    o = []
    for i, p in enumerate(l):
        a, b = l[max(i - 1, 0)], l[min(i + 1, len(l) - 1)]; L = math.dist(a, b) or 1; o.append((p[0] - (b[1] - a[1]) / L * d, p[1] + (b[0] - a[0]) / L * d))
    return o
def dens(l, step):
    o = []
    for a, b in zip(l, l[1:]): n = max(1, round(math.dist(a, b) / step)); o += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n)]
    return o + [tuple(l[-1])]
def smooth(l, n=6): return [(v.x, v.y) for v in catmull([Vector((x, y, 0)) for x, y in l], n)]
class Ground:
    def __init__(s, city): s.roads = [(p, min(q[0] for q in p[0]), max(q[0] for q in p[0]), min(q[1] for q in p[0]), max(q[1] for q in p[0])) for p in city['regions']['road']]
    def road(s, x, y): return any(a <= x <= b and c <= y <= d and inside(x, y, p[0]) and not any(inside(x, y, h) for h in p[1:]) for p, a, b, c, d in s.roads)
def ribbon(p, k, l, w, y, off=0):
    A, B = offset(l, off - w / 2), offset(l, off + w / 2); n = len(l); ys = y if callable(y) else lambda q: y
    p.add(k, [(a[0], ys(q), -a[1]) for a, q in zip(A, l)] + [(b[0], ys(q), -b[1]) for b, q in zip(B, l)], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)])
def clip(l, r=430):
    out, cur = [], []
    for q in dens(l, 4):
        if math.hypot(q[0], q[1]) < r: cur.append(q)
        elif cur: out.append(cur); cur = []
    return [c for c in out + [cur] if len(c) > 1]
def build(city, roofs, mats, mk):
    G = Ground(city); names = {'square': 'Kossuth tér burkolat', 'tram': 'Villamospálya', 'road': 'Úttest', 'platform': 'Peron', 'walk': 'Járdák', 'grass': 'Gyep', 'bed': 'Ágyások', 'water': 'Medencék alja', 'foot': 'Sétányok', 'cycle': 'Kerékpárutak', 'lane': 'Szervizutak', 'parking': 'Parkolók', 'yard': 'Udvarok'}
    for n, polys in city['regions'].items():
        p = P(); m = {'parking': 'lane', 'water': 'square', 'bed': 'soil'}.get(n, n)
        for q in polys:
            own = n == 'bed' and any(inside(sum(v[0] for v in b) / len(b), sum(v[1] for v in b) / len(b), q[0]) for b in city['beds'])
            p.tris('square' if own else m, q, ROAD if n == 'road' else 0)
        if n == 'bed': [(p.tris('soil', [b], .02), p.sweep('curb', ccw(b), [(.06, 0), (.06, .05), (-.04, .06), (-.04, .02)])) for b in city['beds']]
        obj(names.get(n, n), p.g.mesh(names.get(n, n), mats), c='Talaj')
    p = P(); p.tris('land', [[(-1500, -1500), (1500, -1500), (1500, 1500), (-1500, 1500)]], -.14); obj('Távoli talaj', p.g.mesh('Távoli talaj', mats), c='Talaj')
    p = P()
    for l in city['curbs']:
        for c in clip(l):
            A, B = offset(c, -.085), offset(c, .085); n = len(c); v = [(a[0], y, -a[1]) for s, y in ((A, ROAD), (A, .004), (A, .016), (B, .016), (B, .004), (B, ROAD)) for a in s]; p.add('curb', v, [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(5) for i in range(n - 1)])
    for x, y, a, w in city['zebra']:
        dx, dy = math.cos(a), math.sin(a); n = int(w)
        for i in range(n): s = i - (n - 1) / 2; cx, cy = x - dy * s, y + dx * s; ribbon(p, 'paint', [(cx - dx * 1.7, cy - dy * 1.7), (cx + dx * 1.7, cy + dy * 1.7)], .5, ROAD + .006)
    for l in city['marks']:
        d = dens(l, 3)
        for i in range(1, len(d) - 1, 2):
            if G.road(*d[i]) and G.road(*d[i + 1]): ribbon(p, 'paint', d[i:i + 2], .12, ROAD + .006)
    obj('Szegélyek és jelek', p.g.mesh('Szegélyek és jelek', mats), c='Talaj')
    p = P(); hy = lambda e: lambda q: (ROAD if G.road(*q) else 0) + e
    for l in city['tracks']:
        for c in clip(dens(smooth(l, 8), 1), 420):
            for s in (-1, 1): ribbon(p, 'groove', c, .2, hy(.003), s * .74); ribbon(p, 'rail', c, .068, hy(.011), s * .752); ribbon(p, 'rail', c, .022, hy(.009), s * .685)
    obj('Sínek', p.g.mesh('Sínek', mats), c='Talaj')
    # drain channels along the track bed and covers in the paving
    import random; r = random.Random(3); p = P()
    for x, y in [(-3, 18), (8, -30), (-15, -20), (-20, 25), (3, -70), (24, -48), (-9, -88), (12, 33), (30, -84), (-22, -8), (6, 12)]:
        q = p.at(x, .003, -y, ry=r.random() * 3); q.cyl('castiron', .33, .33, .006, 28)
        for i in range(-4, 5): e = math.sqrt(max(0, .28 ** 2 - (i * .06) ** 2)); q.box('castiron', -e, e, .005, .011, i * .06 - .012, i * .06 + .012)
    tr = [l for l in city['tracks'] if len(l) == 40]
    for l, s in zip(tr, (-1, 1)):
        for c in clip([q for q in smooth(l, 8) if -150 < q[1] < 60], 200): ribbon(p, 'castiron', dens(c, 1), .16, .004, 2.35)
    obj('Fedlapok és folyókák', p.g.mesh('Fedlapok', mats), c='Talaj')
