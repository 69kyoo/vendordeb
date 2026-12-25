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
def clip(l, r=640):
    out, cur = [], []
    for q in dens(l, 4):
        if math.hypot(q[0], q[1]) < r: cur.append(q)
        elif cur: out.append(cur); cur = []
    return [c for c in out + [cur] if len(c) > 1]
def pieces(l, on, gap, first=0):
    """Cuts a line into painted strokes that follow its bends."""
    d = dens(l, .5); at = [0]
    for a, b in zip(d, d[1:]): at.append(at[-1] + math.dist(a, b))
    k = first
    while k < at[-1] - .4: q = [v for v, s in zip(d, at) if k - .01 <= s <= k + on + .01]; k += on + gap; (len(q) > 1) and (yield q)
def paint(p, city):
    """Lane lines, stop lines, bus stops, parking bays and direction arrows, worked out in tools/roads.py."""
    y = ROAD + .006
    for k, l in city['marks']:
        if k == 'dash': [ribbon(p, 'paint', q, .12, y) for q in pieces(l, 3, 3, 1)]
        elif k == 'double': [ribbon(p, 'paint', l, .12, y, o) for o in (-.12, .12)]
        else: ribbon(p, 'paintY' if k == 'bus' else 'paint', l, {'stop': .5, 'bay': .1}.get(k, .12), y)
    for x, z, a, t in city['arrows']:
        c, s = math.cos(a), math.sin(a); F = lambda q: [(x + u * c - v * s, y, -(z + u * s + v * c)) for u, v in q]; face = lambda q: p.add('paint', F(q), [tuple(range(len(q)))])
        face([(0, -.08), (3.2 if 'S' in t else 2.2, -.08), (3.2 if 'S' in t else 2.2, .08), (0, .08)])
        if 'S' in t: face([(3.2, -.28), (4.8, 0), (3.2, .28)])
        for n, g in (('L', 1), ('R', -1)):
            if n in t:
                e = 1.3 if 'S' in t else 2.05; q = [(e, .08 * g), (e + .75, .62 * g), (e + .95, .62 * g), (e + .25, .08 * g)]; h = [(e + .45, .6 * g), (e + 1.25, .6 * g), (e + .95, 1.2 * g)]
                for f in (q, h): face(f if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(f, f[1:] + f[:1])) > 0 else f[::-1])
def ramps(p, city, G):
    """Dropped kerbs with a tactile strip where a crossing meets the pavement."""
    ends = [(x + sg * -math.sin(a) * w / 2, y + sg * math.cos(a) * w / 2) for x, y, a, w in city['zebra'] for sg in (-1, 1)]
    for l in city['curbs']:
        d = dens(l, .5)
        for e in ends:
            q = [v for v in d if math.dist(v, e) < 1.9]
            if len(q) < 4 or math.dist(q[0], q[-1]) < 1.5: continue
            m = len(q) // 2; o = offset(q, .4)[m]; g = 1 if G.road(*o) else -1; n = len(q)
            A, B = offset(q, g * .08), offset(q, g * .55); v = [(a[0], .014, -a[1]) for a in A] + [(b[0], ROAD + .004, -b[1]) for b in B]; f = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]
            p.add('curb', v, f if g < 0 else [t[::-1] for t in f]); ribbon(p, 'tactile', q, .4, .008, -g * .42)
def ironwork(p, city, G):
    """Manhole covers along the lanes and gullies beside the kerbs."""
    import random; r = random.Random(11); disc = lambda x, z: (p.at(x, ROAD + .002, -z).cyl('castiron', .32, .32, .005, 24), p.at(x, ROAD + .002, -z).cyl('groove', .36, .36, .003, 24))
    for w in city['roads']:
        d = dens(w['l'], 1); k = r.randint(6, 18); o = r.choice((-.9, .9, 1.4))
        while k < len(d) - 2:
            q = offset(d[k - 1:k + 2], o)[1]
            if abs(q[0]) < 480 and abs(q[1]) < 520 and G.road(*q): disc(*q)
            k += r.randint(22, 38)
    for l in city['curbs']:
        d = dens(l, 1); k = r.randint(4, 14)
        while k < len(d) - 2:
            for g in (-1, 1):
                q = offset(d[k - 1:k + 2], g * .36)[1]
                if G.road(*q) and abs(q[0]) < 480 and abs(q[1]) < 520:
                    a, b = d[k - 1], d[k + 1]; h = p.at(q[0], ROAD + .002, -q[1], ry=math.atan2(b[1] - a[1], b[0] - a[0])); h.box('groove', -.25, .25, 0, .003, -.2, .2); [h.box('castiron', -.25 + i * .072, -.215 + i * .072, .003, .008, -.2, .2) for i in range(7)]; break
            k += r.randint(24, 34)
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
        dx, dy = math.cos(a), math.sin(a); n = max(2, int(w))
        for i in range(n): s = i - (n - 1) / 2; cx, cy = x - dy * s, y + dx * s; ribbon(p, 'paint', [(cx - dx * 1.7, cy - dy * 1.7), (cx + dx * 1.7, cy + dy * 1.7)], .5, ROAD + .006)
    paint(p, city)
    ramps(p, city, G)
    obj('Szegélyek és jelek', p.g.mesh('Szegélyek és jelek', mats), c='Talaj')
    p = P(); hy = lambda e: lambda q: (ROAD if G.road(*q) else 0) + e
    for l in city['tracks']:
        for c in clip(dens(smooth(l, 8), 1), 540):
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
    ironwork(p, city, G)
    obj('Fedlapok és folyókák', p.g.mesh('Fedlapok', mats), c='Talaj')
