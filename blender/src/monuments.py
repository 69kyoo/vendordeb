"""Statues, fountain, pyramid, kiosk, terrace. Positions from OSM; figure sculpts are the project's own approximations."""
import os, random, numpy as np, bpy
from lib import *
from houses import text, cornice, band
import mats as MM
def model(name, k, M, mats, c='Szobrok', cut=None):
    b = open(os.path.join(MM.ROOT, 'blender/assets/models', name + '.bin'), 'rb').read(); nv, nt = np.frombuffer(b, np.uint32, 2); v = np.frombuffer(b, np.float32, nv * 3, 8).reshape(-1, 3); f = np.frombuffer(b, np.uint32, nt * 3, 8 + nv * 12).reshape(-1, 3)
    if cut: x = cut(v); f = f[~x[f].any(1)]
    me = bpy.data.meshes.get('Szobor ' + name)
    if not me: me = bpy.data.meshes.new('Szobor ' + name); me.from_pydata(np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).tolist(), [], f.tolist()); me.shade_smooth(); me.materials.append(mats(k))
    return obj('Szobor ' + name, me, M, c)
def blk(p, k, w, h, d, y, n=0, x=0, z=0, c=.02):
    """Bevelled stone course with butt joints."""
    q = p.at(x, y, z); s = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]; q.sweep(k, s, [(0, 0), (0, h - c), (-c, h), (-min(w, d) / 2 + .001, h)])
    for i in range(1, n): t = -w / 2 + w * i / n; [q.box('joint', t - .004, t + .004, 0, h - c, *sorted((e * d / 2, e * (d / 2 + .0015)))) for e in (-1, 1)]; q.box('joint', t - .004, t + .004, h, h + .0015, -d / 2 + c, d / 2 - c)
def taper(p, k, a, b, h, y): v = [(sx * r, yy, sz * r) for r, yy in ((a, y), (b, y + h)) for sx, sz in ((-1, 1), (1, 1), (1, -1), (-1, -1))]; p.add(k, v, [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)] + [(4, 5, 6, 7)])
def build(city, roofs, mats, mk):
    from church import garland
    p = P(); m = 'marble'
    # Kossuth statue, 1914
    R = T(-28.52, 0, -3.7, ry=.12); q = p.at(R)
    for w, h, d, y, n in ((10.4, .18, 6.2, 0, 8), (9.2, .2, 5.4, .18, 7), (8.4, .5, 4.6, .38, 5), (6.6, .42, 3.6, .88, 4)): blk(q, m, w, h, d, y, n)
    for s in (-1, 1): blk(q, m, 2, .25, 2.2, 1.3, 0, s * 2.3, .3); blk(q, m, 1.5, .5, 1.6, .88, 0, s * 3.6, 0)
    blk(q, m, 2.1, 1.5, 2.1, 1.3); q.sweep(m, [(-1.05, -1.05), (1.05, -1.05), (1.05, 1.05), (-1.05, 1.05)], [(0, 2.72), (.06, 2.74), (.12, 2.8), (.12, 2.88), (.02, 2.94), (-.2, 2.95)]); taper(q, m, .905, .72, 2.7, 2.9); q.sweep(m, [(-.74, -.74), (.74, -.74), (.74, .74), (-.74, .74)], [(0, 5.5), (.05, 5.53), (.13, 5.6), (.13, 5.7), (-.7, 5.74)])
    f = q.at(0, 2.05, 1.05); f.box(m, -.5, .5, -.55, .55, 0, .05); f.ring(m, O(0, -.55, .55, 1).path(), O(0, -.47, .47, .84).path(), .05, .09)
    for i in range(26): a = 2 * PI * i / 26; f.at(math.cos(a) * .3, math.sin(a) * .36, .07, rz=a + PI / 2, s=(.07, .035, .03)).ball(m, 1, 6, 4)
    text(q.at(0, 4.85, .79, rx=-.068), 'KOSSUTH', 0, 0, 0, .23, 'black', ex=.006); s = 1.9; model('kossuth', 'bronze', R @ T(0, 5.72, 0, s=s), mats); model('group1', 'bronze', R @ T(-2.4, 1.5, .3, s=1.18), mats); model('group2', 'bronze', R @ T(2.4, 1.5, .3, s=1.18), mats, cut=lambda v: (v[:, 1] > 2.0) & (v[:, 0] < .5)); flag(q.at(2.4, 1.5, .3, s=1.18))
    def statue(x, y, n, h, ph, ry, name):
        q = p.at(x, 0, -y, ry=ry); blk(q, m, 2.4, .3, 2.4, 0); blk(q, m, 1.7, .35, 1.7, .3); taper(q, m, .66, .58, ph - .65, .65); q.sweep(m, [(-.58, -.58), (.58, -.58), (.58, .58), (-.58, .58)], [(0, ph - .1), (.12, ph - .02), (.16, ph + .02), (.16, ph + .14), (-.5, ph + .15)]); text(q, name, 0, ph * .7, .64, .2, 'black', ex=.005); model(n, 'bronze', T(x, ph + .15, -y, ry=ry, s=h / 1.8), mats)
    statue(-14.12, 134.58, 'bocskai', 3, 3.1, PI, 'BOCSKAI'); statue(89.86, 186.54, 'citizen', 2.7, 2.6, 0, 'CSOKONAI'); statue(-59.9, 16.36, 'citizen', 1.9, 1, 1, 'SZABÓ LŐRINC'); model('family', 'bronze', T(53.03, .35, -135.48, ry=-1.3, s=1.1), mats); blk(p.at(53.03, 0, -135.48, ry=-1.3), m, 2.6, .35, 1.8, 0)
    q = p.at(6.99, 0, -125.41); blk(q, m, 3, .3, 3, 0); blk(q, m, 1.9, 1.7, 1.9, .3); blk(q, m, 2.1, .2, 2.1, 2); q.lathe(m, [(.6, 2.2), (.6, 2.3), (.5, 2.4), (.5, 2.5), (.42, 7), (.5, 7.1), (.5, 7.2)], 32); blk(q, m, 1.2, .35, 1.2, 7.2); q.at(0, 7.95, 0).ball('bronze', .42, 20, 12)
    # glass pyramid over the ruins: place from OSM, size and orientation read off a photograph (about half a metre of doubt)
    q = p.at(-44.18, 0, -50.79, ry=math.atan2(.347, .938)); br, wh = 'brickD', 'c:#e9eaea'; H0, b, hp = .78, 4.15, 3.0; r = random.Random(12)
    W = [(-6.0, -9.5), (6.9, -9.5), (6.9, 6.0), (-6.0, 6.0)]
    for (x0, z0), (x1, z1) in zip(W, W[1:] + W[:1]): # low garden wall with a brick coping
        a, e = sorted((x0, x1)), sorted((z0, z1)); q.box(br, a[0] - .19, a[1] + .19, -.05, .66, e[0] - .19, e[1] + .19); q.box(br, a[0] - .23, a[1] + .23, .66, .74, e[0] - .23, e[1] + .23)
    q.box(br, -b - .12, b + .12, -.05, H0 - .06, -b - .12, b + .12); q.box('zinc', -b - .1, b + .1, H0 - .06, H0, -b - .1, b + .1); ap = Vector((0, H0 + hp, 0)); cs = [Vector(c) for c in ((-b, H0, b), (b, H0, b), (b, H0, -b), (-b, H0, -b))]
    for i in range(4): # south, east, north, west
        A, B = cs[i], cs[(i + 1) % 4]; mid = (A + B) / 2; u = (B - A).normalized(); q.add('pyrClear' if i in (0, 2) else 'pyrBlue', [A, B, ap], [(0, 1, 2)]); at = lambda s, t: mid.lerp(ap, t) + u * (s * b * (1 - t))
        q.tube('zinc', [A, ap], .045, 6); q.tube('zinc', [A, B], .045, 6)
        for t in (.28, .55, .8): q.tube('zinc', [at(-1, t), at(1, t)], .022, 5)
        for s in (-.66, -.33, 0, .33, .66): q.tube('zinc', [at(s, 0), mid + u * (s * b) + (ap - mid) * (1 - abs(s))], .022, 5)
        if i in (0, 2): # stepped white strips lying on the clear faces
            f = q.at(ry=PI if i == 2 else 0)
            for t, x0, x1 in ((.05, -1.02, 1.0), (.3, -1.05, .82), (.52, -1.1, .95), (.7, -1.15, .8), (.84, -1.2, 1.1)): w = b * (1 - t); z = w; f.box(wh, x0 * w, x1 * w, H0 + hp * t + .05, H0 + hp * t + .13, z - .05, z + .3); [f.box('zinc', e * w - .02, e * w + .02, H0 + hp * t - .1, H0 + hp * t + .05, z - .1, z + .1) for e in (x0 + .12, x1 - .12)]
        for j in range(17): # slender rods scattered over the faces
            t, s = r.uniform(.03, .8), r.uniform(-.95, .95); c = at(s, t); q.at(c.x, c.y - .05, c.z).cyl('c:#9a7fae' if j % 3 else 'zinc', .016, .012, r.uniform(.5, 1.5), 4)
    for j in range(64): # the lilac bundle over the apex
        a, d = j * 2.39996, .95 * math.sqrt((j + .5) / 64); q.at(math.cos(a) * d, H0 + hp - .1 - d * hp / b, math.sin(a) * d).cyl('c:#87639c' if j % 4 else 'c:#b29cc0', .024, .018, 2.35 - 1.15 * d + r.uniform(-.35, .3) + d * hp / b, 5)
    k = q.at(-3.2, 0, 7.6); k.lathe('black', [(.24, 0), (.27, .05), (.29, .95), (.33, .98), (.33, 1.08), (.22, 1.12), (.2, .9), (0, .88)], 16)
    for x, z in ((-9.2, 5.8), (-10.1, 6.5), (-9.0, 6.9), (-10.9, 5.9)): # square pots with shrubs
        k = q.at(x, 0, z, ry=r.random()); k.sweep('black', [(-.2, -.2), (.2, -.2), (.2, .2), (-.2, .2)], [(0, 0), (.1, .62), (.12, .62), (.12, .68), (.05, .68), (.03, .58)]); k.box('soil', -.2, .2, .5, .58, -.2, .2); k.at(0, .92, 0, s=(1, .9, 1)).ball('hedgeCore', .26, 10, 7)
        for _ in range(420): a = r.random() * 2 * PI; e = r.random() * 2 - 1; c = math.sqrt(1 - e * e); d = r.uniform(.24, .47); k.at(math.cos(a) * c * d, .95 + e * d * .85, math.sin(a) * c * d, ry=r.random() * 6, rx=r.random() * 6).add('hedge', [(-.035, 0, 0), (0, -.012, .075), (.035, 0, 0), (0, .012, -.075)], [(0, 1, 2, 3)])
    # medallion
    n = 64; p.add('img:medallion.png', [(-24.2 + math.cos(2 * PI * i / n) * 1.75, .006, 11.1 - math.sin(2 * PI * i / n) * 1.75) for i in range(n)], [tuple(range(n))], [[(.5 + math.cos(2 * PI * i / n) / 2, .5 + math.sin(2 * PI * i / n) / 2) for i in range(n)]])
    fountain(p, city, mats); bushes(p, city, mats)
    # kiosk
    q = p.at(5, 0, 100); g = 'greenPaint'; q.lathe(g, [(1.3, 0), (1.3, .15), (1.22, .2), (1.22, 2.5), (1.35, 2.55), (1.6, 2.62), (1.62, 2.75), (1.55, 2.8)], 8); q.lathe('copper', [(1.55, 2.8), (1.2, 3.0), (.7, 3.35), (.3, 3.7), (.12, 3.78), (.1, 3.95)], 8); q.at(0, 4.05, 0).ball('gold', .13, 12, 8)
    for i in range(8): f = q.at(ry=PI / 8 + i * PI / 4).at(0, 0, 1.22 * math.cos(PI / 8)); f.box('room', -.36, .36, 1.0, 2.2, .005, .01); f.box('glass', -.36, .36, 1.0, 2.2, .012, .02); f.ring(g, O(0, .94, 2.26, .84).path(), O(0, 1.0, 2.2, .72).path(), 0, .06); f.box(g, -.018, .018, 1, 2.2, .01, .045); f.cham(g, -.36, .36, .3, .84, 0, .04, .03); f.box('gold', -.4, .4, 2.36, 2.39, 0, .02); [cons_(f, s * .43) for s in (-1, 1)]
    q = p.at(2, 0, 106)
    for s in (-1, 1): q.at(s * .7, 0, 0).lathe(g, [(.16, 0), (.16, .1), (.09, .2), (.07, .4), (.06, 3.3)], 14)
    q.box(g, -.95, .95, 2.6, 3.35, -.12, .12); q.box(g, -1, 1, 3.35, 3.42, -.16, .16); [(e.box('black', -.85, .85, 2.7, 3.25, .121, .125), text(e, '14:50', 0, 2.82, .127, .42, 'amber', ex=.002)) for e in (q, q.at(ry=PI))]
    q = p.at(5, 0, 116); q.lathe(m, [(1.35, 0), (1.35, .12), (1.22, .16), (1.15, .85), (1.25, .9), (1.25, 1.0), (.95, 1.0), (.95, .3)], 8); q.lathe('water', [(0, .7), (.95, .7)], 8)
    for i in range(8): a = i * PI / 4; q.tube('iron', [(math.cos(a) * 1.05, 1, math.sin(a) * 1.05), (math.cos(a) * 1.05, 2.3, math.sin(a) * 1.05), (math.cos(a) * .9, 2.9, math.sin(a) * .9), (math.cos(a) * .4, 3.25, math.sin(a) * .4), (0, 3.35, 0)], .028, 6, smooth=5)
    q.at(0, 2.3, 0, rx=PI / 2).torus('iron', 1.05, .03, 32, 6); q.at(0, 3.45, 0).ball('gold', .1, 10, 8)
    obj('Emlékművek és kisépítmények', p.g.mesh('Emlékművek', mats), c='Szobrok')
    # café terrace
    pa = P(); n = 8; r = 1.75; pa.lathe('zinc', [(.3, 0), (.3, .06), (.05, .08), (.03, .12), (.03, 2.75)], 14); v = [(math.sin(2 * PI * i / 32) * r * e * (1 - .025 * (i % 4 == 2)), y - (.03 if i % 4 == 2 and e > .1 else 0), math.cos(2 * PI * i / 32) * r * e) for e, y in ((.02, 2.95), (.5, 2.68), (1, 2.4), (1.005, 2.2)) for i in range(32)]; pa.add('cloth', v, [(j * 32 + (i + 1) % 32, j * 32 + i, (j + 1) * 32 + i, (j + 1) * 32 + (i + 1) % 32)[::-1] for j in range(3) for i in range(32)])
    for i in range(8): a = 2 * PI * i / 8; pa.tube('zinc', [(0, 2.86, 0), (math.sin(a) * 1.7, 2.38, math.cos(a) * 1.7)], .009, 4); pa.tube('zinc', [(0, 2.2, 0), (math.sin(a) * .85, 2.6, math.cos(a) * .85)], .008, 4)
    ta = P(); ta.lathe('black', [(.24, 0), (.24, .02), (.04, .05), (.03, .1), (.03, .71)], 16); ta.cyl('wood', .38, .38, .03, 28, .71); ta.at(.1, .74, .05).lathe('marble', [(.03, 0), (.045, .07), (.04, .07), (.028, .01)], 12); ta.at(.1, .74, .05).cyl('marble', .07, .075, .008, 14)
    ch = P()
    for i in range(6): ch.box('wood', -.21, .21, .44, .46, -.2 + i * .068, -.145 + i * .068)
    for i in range(3): ch.at(0, .6 + i * .1, .21 + i * .02, rx=.15).box('wood', -.2, .2, 0, .07, 0, .015)
    for s in (-1, 1): ch.tube('black', [(s * .2, 0, .25), (s * .2, .45, .19), (s * .2, .88, .27)], .011, 6, smooth=4); ch.tube('black', [(s * .2, 0, -.22), (s * .19, .44, -.19), (s * .19, .44, .19)], .011, 6)
    it = []; rr = random.Random(8)
    def table(x, y, a): it.append(('Asztal', T(x, 0, -y, ry=rr.random() * 6))); [it.append(('Szék', T(x + math.sin(a + k * 2.094) * .68, 0, -y + math.cos(a + k * 2.094) * .68, ry=a + k * 2.094 + rr.uniform(-.2, .2)))) for k in range(3)]
    for k in range(4): t = k / 3; x, y = 25.2 + 1.8 * (1 - t), 28 - t * 14; it.append(('Napernyő', T(x, 0, -y, ry=.39))); table(x + .1, y - 1.7, k); table(x + 1.1, y + .2, k * 2 + 1)
    for k in range(5): t = (k + .5) / 5; x, y = 28.2 + 3.1 * t - 2.6, 31.6 - 12 * t - .6; table(x, y, k * 1.3)
    mk({'Napernyő': pa.g, 'Asztal': ta.g, 'Szék': ch.g}, it, I, 'Terasz'); kistemplom(mats)
def cons_(f, x): f.box('greenPaint', x - .03, x + .03, .2, 2.5, -.02, .05)
def flag(p):
    n, m = 22, 10; v = [(.56 - .98 * i / n, 2.47 - .5 * j / m - .16 * (i / n) ** 1.5 + .025 * math.sin(i * .9 + j * .3), -.1 + .09 * (i / n) ** .6 * math.sin(i / n * 7.5 + j * .22) + e) for e in (0, .012) for i in range(n + 1) for j in range(m + 1)]; w = m + 1; o = (n + 1) * w; f = [(i * w + j, i * w + j + 1, (i + 1) * w + j + 1, (i + 1) * w + j) for i in range(n) for j in range(m)]; p.add('bronze', v, [q[::-1] for q in f] + [tuple(o + a for a in q) for q in f]); p.tube('bronze', [(.56, 1.9, -.1), (.555, 2.62, -.1)], .02, 8)
def phoenix(p):
    """Bird rising from the flames; hand-built after a licensed photograph, faces +x."""
    k = 'whiteStone'; r = random.Random(6)
    def feather(q, L, w, bend=.12):
        n = 9; v = []
        for i in range(n + 1): t = i / n; a = w * (math.sin(PI * min(1, t * .62 + .12)) * (1 if t < .8 else math.sqrt(max(0, 1 - ((t - .8) / .2) ** 2)))); v += [(-a, L * t, bend * L * t * t - .03 * w), (-a * .5, L * t, bend * L * t * t + .012), (0, L * t, bend * L * t * t + .03), (a * .5, L * t, bend * L * t * t + .012), (a, L * t, bend * L * t * t - .03 * w)]
        q.add(k, v, [(i * 5 + j, i * 5 + j + 1, i * 5 + j + 6, i * 5 + j + 5) for i in range(n) for j in range(4)])
        q.add(k, [(x, y, z - .02) for x, y, z in v], [(i * 5 + j + 5, i * 5 + j + 6, i * 5 + j + 1, i * 5 + j) for i in range(n) for j in range(4)])
    b = p.at(-.05, .5, 0, rz=-.55, s=(.36, .62, .34)); b.ball(k, 1, 28, 20)
    for i in range(170): # overlapping scales on the breast
        y = 1 - 2 * (i + .5) / 170; a = i * 2.39996; e = math.sqrt(1 - y * y); b2 = p.at(-.05, .5, 0, rz=-.55); n_ = Vector((math.cos(a) * e, y, math.sin(a) * e)); b2.at(n_.x * .36, n_.y * .62, n_.z * .34, s=(.055, .06, .055)).ball(k, 1, 7, 5)
    neck = [(.14, .82, 0), (.27, 1.05, 0), (.27, 1.3, 0), (.17, 1.5, 0), (.14, 1.68, 0), (.21, 1.84, 0)]; p.tube(k, neck, lambda t: .19 * (1 - t) ** 1.3 + .07, 16, smooth=8)
    h = p.at(.24, 1.9, 0, rz=.5); h.at(s=(.135, .1, .1)).ball(k, 1, 16, 12)
    for s, e in ((1, .32), (-1, .1)): h.tube(k, [(.09, .02 * s, 0), (.22, .03 + .05 * s + e * .1, 0), (.34, .02 + .1 * s + e * .15, 0)], lambda t: .05 * (1 - t) + .006, 8, smooth=4)
    [h.at(.05, .03, s * .085).ball(k, .022, 8, 6) for s in (-1, 1)]
    for i in range(5): feather(h.at(-.06, .07, 0, rz=.9 - i * .24).at(ry=PI / 2 if i % 2 else 0), .24 - .02 * abs(i - 2), .035, .3)
    for s in (-1, 1): # wings swept up and back, three rows of feathers
        w = p.at(-.12, .78, s * .2, ry=s * .3, rx=s * .16); arm = [(0, 0, 0), (-.16, .32, .02 * s), (-.3, .72, .05 * s), (-.52, 1.12, .08 * s), (-.8, 1.4, .1 * s)]; w.tube(k, arm, lambda t: .13 * (1 - t) + .035, 12, smooth=6); c = catmull([Vector(q) for q in arm], 8)
        for row, (n, L0, L1, wd, off) in enumerate(((13, .62, 1.0, .085, 0), (12, .42, .6, .075, .03), (11, .24, .34, .06, .06))):
            for i in range(n): t = i / (n - 1); q = c[min(len(c) - 1, int(t * (len(c) - 1)))]; ang = 2.15 - 1.35 * t; feather(w.at(q.x, q.y, q.z + s * off, rz=ang + r.uniform(-.03, .03), s=(1, 1, s)), L0 + (L1 - L0) * t, wd, .1)
    for i in range(7): feather(p.at(-.3, .3, (i - 3) * .05, rz=1.75 + .1 * abs(i - 3), ry=(i - 3) * .06), .75 - .05 * abs(i - 3), .07, .2)
def bushes(p, city, mats):
    """Paved ring and bollards by the fountain and the clipped shrubs of the tower photograph; places read off that picture, about 2 m accurate."""
    C_, R0, R1 = (-19.3, -63.4), 9.3, 11.6; n = 60; at = lambda r, a: (C_[0] + math.cos(a) * r, .007, -(C_[1] + math.sin(a) * r)); A = [math.radians(-88 + 170 * i / n) for i in range(n + 1)]
    p.add('ringPave', [at(r, a) for r in (R0, R1) for a in A], [(i, n + 1 + i, n + 2 + i, i + 1) for i in range(n)])
    for r in (R0, R1): p.add('curb', [(x, .014, z) for x, _, z in (at(r + e, a) for e in (-.08, .08) for a in A)], [(i, n + 1 + i, n + 2 + i, i + 1) for i in range(n)])
    for i in range(8): x, _, z = at(10.45, math.radians(-4 + i * 11.5)); p.at(x, 0, z).lathe('castiron', [(.14, 0), (.14, .06), (.1, .1), (.095, .42), (.13, .46), (.13, .5), (.08, .58), (0, .61)], 14)
    lf = P(); r = random.Random(21)
    def leaf(q, n_): a = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))); lf.at(Matrix.Translation(q) @ (Vector(n_) + a * .35).to_track_quat('Z', 'Y').to_matrix().to_4x4()).add('hedge', [(-.05, 0, 0), (0, -.03, .012), (.05, 0, 0), (0, .03, .012)], [(0, 1, 2, 3)])
    def clump(x, y, h, R, sy, N):
        p.at(x, h, -y, s=(R - .06, sy - .06, R - .06)).ball('hedgeCore', 1, 20, 14)
        for i in range(N): v = 1 - 2 * (i + .5) / N; a = i * 2.39996; e = math.sqrt(1 - v * v); m = 1 + r.uniform(-.03, .05); leaf((x + math.cos(a) * e * R * m, h + v * sy * m, -y + math.sin(a) * e * R * m), (math.cos(a) * e, v, math.sin(a) * e))
    X, Y = -6.7, -90.4; q = p.at(X, 0, -Y); q.lathe('curb', [(1.95, 0), (1.95, .16), (1.78, .18), (1.75, .1)], 40); q.lathe('soil', [(0, .12), (1.76, .1)][::-1], 40)
    for i in range(5): a = i * 2 * PI / 5; clump(X + math.cos(a) * .95, Y + math.sin(a) * .95, .72, .72, .68, 900)
    clump(X, Y, 1.35, .85, 1.0, 1200)
    x, y, R, H = -39.0, 1.3, 1.45, 3.3; q = p.at(x, 0, -y); q.lathe('hedgeCore', [(R - .06, 0), (R - .06, H - .12), (R - .2, H - .05), (0, H - .04)], 28)
    for i in range(5200): a = r.random() * 2 * PI; m = R + r.uniform(-.03, .05); leaf((x + math.cos(a) * m, r.random() * H, -y + math.sin(a) * m), (math.cos(a), 0, math.sin(a)))
    for i in range(1300): a = r.random() * 2 * PI; e = math.sqrt(r.random()) * R; leaf((x + math.cos(a) * e, H + r.uniform(-.03, .05), -y + math.sin(a) * e), (0, 1, 0))
    x, y, w, d, H = -26.0, -43.2, 1.4, 1.0, 1.7; q = p.at(x, 0, -y); q.box('hedgeCore', -w + .06, w - .06, 0, H - .06, -d + .06, d - .06)
    for i in range(3600):
        u, v, t = r.uniform(-1, 1), r.random(), r.random() * (2 * w + 2 * d + 1.6); s = r.choice((-1, 1)); m = r.uniform(-.03, .05)
        c, n_ = ((u * w, v * H, s * (d + m)), (0, 0, s)) if t < 2 * w else (((s * (w + m), v * H, u * d), (s, 0, 0)) if t < 2 * w + 2 * d else ((u * w, H + m, (2 * v - 1) * d), (0, 1, 0))); leaf((x + c[0], c[1], -y + c[2]), n_)
    obj('Nyírt bokrok levelei', lf.g.mesh('Nyírt bokrok levelei', mats), c='Nyírt bokrok')
def fountain(p, city, mats):
    pool = next(ccw(r[0]) for r in city['regions']['water'] if len(r[0]) == 26); r = random.Random(4); g = P(); b = 'pl:#e6d9bd@.4'; w = 'whiteStone'
    g.tris('water', [pool], 1.12); g.tris('mosaic', [pool], .5); g.sweep(b, pool, [(.12, 0), (.12, 1.02)]); g.sweep('mosaic', pool, [(-.24, 1.05), (-.24, .5)]); g.sweep(w, pool, [(.12, 1.02), (.34, 1.04), (.38, 1.1), (.38, 1.24), (.34, 1.3), (.24, 1.33), (-.16, 1.33), (-.22, 1.3), (-.24, 1.24), (-.24, 1.0)]); n = len(pool)
    for i in range(n):
        a, c = pool[i], pool[(i + 1) % n]; L = math.dist(a, c)
        if L < .3: continue
        f = g.at(frame(a, c)); m = max(1, round(L / 1.1))
        for j in range(m + 1): x = L * j / m; f.run('joint', x - .003, x + .003, [(.12, 1.018), (.342, 1.038), (.382, 1.1), (.382, 1.24), (.342, 1.302), (.24, 1.332), (-.16, 1.332), (-.222, 1.302), (-.242, 1.24)]) if 0 < j < m else None; f.box('joint', x - .003, x + .003, 0, 1.02, .1, .1215)
        f.box('joint', 0, L, .5, .505, .1, .1215)
    X, Y = -18.31, -63.41; C_ = (-19.3, -63.4); R = 8.1; arc = [(C_[0] + math.cos(math.radians(201 + k / 40 * 91)) * R, C_[1] + math.sin(math.radians(201 + k / 40 * 91)) * R) for k in range(41)]
    g.tris('crazy', [arc + [(X, Y)]], .05); g.tris('water', [arc + [(X, Y)]], .13); g.sweep(w, arc[::-1], [(-.28, 0), (-.31, .2), (-.28, .34), (-.18, .43), (0, .46), (.18, .43), (.28, .34), (.31, .2), (.3, .03)], closed=False)
    for k in range(0, 41, 4): a = math.radians(201 + k / 40 * 91); q = g.at(arc[k][0], 0, -arc[k][1], ry=a); q.run('joint', -.32, .32, [(-.004, .1), (-.004, .462), (.004, .462), (.004, .1)]) if False else None
    # centre column, bowl, gilded flames, phoenix
    q = g.at(X, 0, -Y); q.lathe(w, [(.55, 0), (.55, .7), (.5, .78), (.44, .82), (.42, 2.05), (.46, 2.1), (.46, 2.2)], 32); q.lathe('mosaic', [(.42, 2.2), (.42, 2.45), (.46, 2.5)], 32); q.lathe('verdigris', [(.46, 2.5), (.44, 2.6), (.56, 2.8), (.7, 2.95), (.74, 3.02), (.66, 3.02), (.3, 2.95), (0, 2.95)], 32)
    for i in range(110): a = i * 2.4; e = .12 + .56 * math.sqrt((i + .5) / 110); h = .5 + r.random() * .35; q.tube('gold', [(math.sin(a) * e * .8, 2.93, math.cos(a) * e * .8), (math.sin(a) * e * 1.05, 2.93 + h * .5, math.cos(a) * e * 1.05), (math.sin(a + .2) * e * .92, 2.93 + h, math.cos(a + .2) * e * .92)], lambda t: .07 * (1 - t) ** .7 + .004, 5, smooth=3)
    phoenix(g.at(X, 3.3, -Y, ry=.75))
    # coral-like mosaic wall on the left side
    A, B = (-20.2, -63.7), (-26.4, -65.9); f = g.at(frame(A, B)); L = math.dist(A, B); top = lambda x: 1.0 + .16 * math.sin(x * 1.6) - .06 * x; f.prism('terra', [(0, 0), (L, 0), (L, .28)] + [(L * (1 - i / 12), .28 + .07 * math.sin(i)) for i in range(13)], -.22, .22, True)
    f.tube('mosaic', [(L * i / 30, top(L * i / 30), 0) for i in range(31)], .17, 10)
    for i in range(46): x = L * (i + .5) / 46; f.tube('pl:#c9a184@.5', [(x, .25, r.uniform(-.12, .12)), (x + r.uniform(-.25, .25), .55, r.uniform(-.14, .14)), (min(L, max(0, x + r.uniform(-.2, .2))), top(x) - .08, 0)], lambda t: .045 + .04 * abs(2 * t - 1), 7, smooth=4)
    # steps beside the raised basin
    # water: ballistic jets made of strands and droplets
    def jet(x, y, z, vx, vy, vz, n, s=.03):
        Tt = 2 * vy / 9.81; pts = [(x + vx * t, y + vy * t - 4.905 * t * t, z + vz * t) for t in [Tt * i / 14 for i in range(15)]]; g.tube('foam', pts, lambda t: s * (.6 + .8 * t) * (.8 + .4 * r.random()), 6)
        for _ in range(n): t = Tt * r.random() ** .7; e = .05 + .16 * t; g.at(x + vx * t + r.gauss(0, e * .5), max(y, y + vy * t - 4.905 * t * t + r.gauss(0, e * .4)), z + vz * t + r.gauss(0, e * .5)).ball('foam', r.uniform(.006, .018), 5, 3)
    for _ in range(9): jet(-22 + r.gauss(0, .06), 1.12, 60.2 + r.gauss(0, .06), r.gauss(0, .12), 6.4 - r.random() * 1.6, r.gauss(0, .12), 50, .035)
    for k in range(9): a = math.radians(60 + k * 14); jet(C_[0] + math.cos(a) * 7, 1.12, -(C_[1] + math.sin(a) * 7), -math.cos(a) * 1.3, 3, math.sin(a) * 1.3, 24, .014)
    for k in range(5): a = math.radians(215 + k * 15); jet(X + math.cos(a) * 1.1, .13, -(Y + math.sin(a) * 1.1), math.cos(a) * 1.5, 4.1, -math.sin(a) * 1.5, 34, .02)
    obj('Főnix-szökőkút', g.g.mesh('Főnix-szökőkút', mats), c='Szökőkút')
def kistemplom(mats):
    p = P(); k = 'whiteStone'; q = [(37, -310), (40, -321), (48, -318), (44.6, -307)]; q = ccw(q); h = 28.5
    for i in range(4):
        a, b = q[i], q[(i + 1) % 4]; L = math.dist(a, b); f = p.at(frame(a, b)); ops = [O(L / 2, 21, 25, 1.6, True), O(L / 2, 13, 15.6, 1.2, True), O(L / 2, 7, 9.4, 1.2, True)]; panel(f, k, 0, L, -.1, h, ops, .4)
        for o in ops: f.poly('louvre', o.path(), -.35); f.ring(k, o.path(.2, 0), o.path(), 0, .1)
        for y in (5.3, 11, 18.5): band(f, k, 0, L, y, .4, .28)
        q2 = f.at(L / 2, 26.9, .02); q2.at(rx=PI / 2).cyl('chWhite', .85, .85, .06, 32); q2.at(0, 0, .06).torus('iron', .85, .05, 32, 6)
        for j in range(1, 5): f.box(k, L * j / 5 - .4, L * j / 5 + .4, h + 1.3, h + 2.1, -.3, .3)
    p.sweep(k, q, [(0, h - .3), (.35, h), (.35, h + 1.3), (-.35, h + 1.3), (-.35, h)]); p.tris('roof2', [q], h + .1)
    for x, y in q:
        c = p.at(x, h - .6, -y); c.lathe(k, [(.3, -1.4), (1.0, -.5), (1.35, 0), (1.35, 3.2), (1.0, 3.2), (1.0, 2.4), (0, 2.4)], 20); [c.at(ry=i * PI / 3).box(k, -.32, .32, 3.2, 3.95, 1.0, 1.36) for i in range(6)]
    obj('Kistemplom tornya', p.g.mesh('Kistemplom tornya', mats), c='Házak – környék')
