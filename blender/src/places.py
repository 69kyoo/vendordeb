"""Places remodelled one by one: Phoenix fountain, south-east pool, clipped shrubs, statue garden, garden wall by the church, Csapó corner.
Outlines come from OpenStreetMap where it has them; shapes follow the licensed photographs listed in docs/ASSETS.md. Sizes read off pictures are approximations."""
import random
from lib import *
O_ = (-18.4, -63.5)       # centre of the arcs in the OSM outline of the Phoenix fountain
COL = (-18.31, -63.41)    # the column with the bird, OSM
R_LOW, R_HIGH, R_IN = 7.0, 9.0, 4.6
rad = math.radians
def arc(c, r, a0, a1, step=.35):
    n = max(2, round(abs(rad(a1 - a0)) * r / step)); return [(c[0] + math.cos(rad(a0 + (a1 - a0) * i / n)) * r, c[1] + math.sin(rad(a0 + (a1 - a0) * i / n)) * r) for i in range(n + 1)]
def joints(g, line, prof, step=.9, closed=False, k='jointL'):
    """Thin mortar lines across a swept kerb, one every `step` metres."""
    d = 0; l = line + line[:1] if closed else line
    for a, b in zip(l, l[1:]):
        L = math.dist(a, b)
        if d + L >= step and L > .02: x = step - d; g.at(frame(a, b)).run(k, x - .004, x + .004, [(o + (.003 if i < len(prof) / 2 else -.003), y + (.003 if 0 < i < len(prof) - 1 else 0)) for i, (o, y) in enumerate(prof)], ends=False); d = L - x
        else: d += L
def flat(g, k, a, b, y):
    """Strip between two lines with the same number of points, seen from above; a is the outer one."""
    n = len(a); g.add(k, [(x, y, -z) for x, z in a] + [(x, y, -z) for x, z in b], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)])
def ringpave(g, k, c, r0, r1, a0=0, a1=360, y=.007): n = max(8, round(rad(a1 - a0) * r1 / .5)); s = rad(a1 - a0) * r1 / n; flat(g, k, arc(c, r1, a0, a1, s), arc(c, r0, a0, a1, s * r0 / r1), y)
class Water:
    """Ballistic jets made of strands and droplets; the game adds moving drops at the same places (src/sim/world/fountain.ts)."""
    def __init__(s, g, seed=4): s.g = g; s.r = random.Random(seed)
    def jet(s, x, y, z, vx, vy, vz, n, w=.03, end=None):
        r, end = s.r, y if end is None else end; Tt = (vy + math.sqrt(vy * vy + 2 * 9.81 * (y - end))) / 9.81
        s.g.tube('foam', [(x + vx * t, y + vy * t - 4.905 * t * t, z + vz * t) for t in [Tt * i / 14 for i in range(15)]], lambda t: w * (.6 + .8 * t) * (.8 + .4 * r.random()), 6)
        for _ in range(n): t = Tt * r.random() ** .7; e = .05 + .16 * t; s.g.at(x + vx * t + r.gauss(0, e * .5), max(end, y + vy * t - 4.905 * t * t + r.gauss(0, e * .4)), z + vz * t + r.gauss(0, e * .5)).ball('foam', r.uniform(.006, .018), 5, 3)

# ---------------------------------------------------------------- Phoenix fountain
def relief(g, A, B, seed=5):
    """Terracotta wall of relief tiles with an openwork band and a wavy glazed coping."""
    L = math.dist(A, B); r = random.Random(seed); top = lambda x: 1.02 + .34 * x / L + .07 * math.sin(x * 2.3) + .04 * math.sin(x * 5.1); low = lambda x: .62 + .2 * x / L; f0 = g.at(frame(A, B)); n = 22
    f0.prism('terra', [(0, 0), (L, 0)] + [(L * (1 - i / n), low(L * (1 - i / n))) for i in range(n + 1)], -.14, .14, True)
    f0.tube('mosaicG', [(L * i / 44, top(L * i / 44), .03 * math.sin(i * .9)) for i in range(45)], lambda t: .1 + .025 * math.sin(t * 40), 10); f0.tube('terraL', [(L * i / 44, top(L * i / 44) - .1, 0) for i in range(45)], .075, 8)
    # openwork: branches near the column, bottles and spindles in the middle, a pierced panel at the outer end
    for i in range(20): x = L * .3 * (i + .5) / 20; f0.tube('terraL', [(x, low(x) - .04, r.uniform(-.05, .05)), (x + r.uniform(-.13, .13), (low(x) + top(x)) / 2, r.uniform(-.06, .06)), (max(.03, x + r.uniform(-.13, .13)), top(x) - .08, 0)], lambda t: .026 + .022 * abs(2 * t - 1), 6, smooth=4)
    for i in range(12): x = L * (.33 + .3 * i / 12); h = top(x) - low(x) - .08; e = r.uniform(.045, .075); f0.at(x, low(x), 0).lathe('terra' if i % 3 else 'terraL', [(e, 0), (e * 1.25, h * .2), (e * (.5 if i % 2 else 1.1), h * .55), (e * .55, h * .8), (e, h)], 10)
    x0, x1 = L * .66, L * .99; m = 26; f0.prism('terra', [(x0, low(x0)), (x1, low(x1))] + [(x1 + (x0 - x1) * i / m, top(x1 + (x0 - x1) * i / m) - .06) for i in range(m + 1)], -.07, .07, True)
    for s in (0, 1):
        f = f0 if not s else f0.at(L, 0, 0, ry=PI); at = (lambda x: x) if not s else (lambda x: L - x)
        for i in range(24): x = x0 + .1 + (x1 - x0 - .2) * ((i * .618) % 1); y = low(x) + .07 + (top(x) - low(x) - .25) * ((i * .381) % 1); q = f.at(at(x), y, .071); q.at(rx=PI / 2).cyl('black', .045, .045, .004, 14); q.torus('terraL', .05, .012, 14, 5)
        nx = round(L / .52); w = L / nx
        for i in range(nx):
            for j in range(2):
                xx = (i + .5) * w; y0, y1 = (.02, .32) if j == 0 else (.34, low(at(xx)) - .05); x = xx; q = f.at(x, 0, .14); q.cham('terra' if (i + j) % 3 else 'terraL', -w / 2 + .008, w / 2 - .008, y0, y1, 0, .018 + .012 * r.random(), .012); cy = (y0 + y1) / 2; kind = r.randrange(5); q = q.at(r.uniform(-.06, .06), cy, .03, rz=r.uniform(-.6, .6))
                if kind == 0: q.tube('terraL', [(math.cos(t * .55) * (.02 + .007 * t), math.sin(t * .55) * (.02 + .007 * t), .01) for t in range(16)], .013, 5)
                elif kind == 1: q.prism('terraL', [(-.15, -.08), (.13, -.1), (.04, .1)], 0, .025); q.prism('terra', [(-.08, -.05), (.07, -.06), (.02, .04)], .025, .035)
                elif kind == 2: [q.at(-.13 + .065 * u, .04 * math.sin(u * 1.4), .008, s=(1, .7, .5)).ball('terraL', .045, 8, 6) for u in range(5)]
                elif kind == 3: [q.box('terraL', -.14 + .05 * u, .14 - .02 * u, -.09 + .045 * u, -.05 + .045 * u, 0, .03 - .004 * u) for u in range(4)]
                else: q.torus('terraL', .075, .018, 16, 5); q.ball('terraL', .03, 8, 6)
def phoenix_fountain(p, city):
    from monuments import phoenix
    g = P(); W = Water(g); w, cr = 'whiteStone', 'pl:#ecdcb4@.35'; X, Y = COL; r = random.Random(4)
    # raised basin in the north-west: long straight copings that meet at the column, overflow lip between them
    out = [arc(O_, R_HIGH, 109, 199)[0]] + arc(O_, R_HIGH, 109, 199)[1:]; a, b = arc(O_, 2.5, 199, 109, .2)[0], arc(O_, 2.5, 199, 109, .2)[-1]; lip = arc(O_, 2.5, 199, 109, .2); line = [b] + out + [a]; pool = out + lip
    g.tris('poolBlue', [pool], .42); g.tris('water', [pool], .93); g.sweep(cr, line, [(.02, 0), (.02, .1), (0, .12), (0, .84)], closed=False); g.sweep('poolBlue', line, [(-.3, .95), (-.3, .42)], closed=False)
    cope = [(0, .82), (.13, .84), (.17, .88), (.17, 1.0), (.13, 1.07), (.04, 1.1), (-.28, 1.1), (-.35, 1.07), (-.37, 1.0), (-.37, .88), (-.3, .86)]; g.sweep(cr, line, cope, closed=False); joints(g, line, cope, 1.15); joints(g, line, [(0, .12), (0, .83)], .62)
    for y in (.36, .6): g.sweep('joint', line, [(.0015, y), (.0015, y + .006)], closed=False)
    for q, s in ((a, 1), (b, -1)): c = p.at(0, 0, 0); an = math.atan2(q[1] - O_[1], q[0] - O_[0]); e = g.at(q[0], 0, -q[1], ry=an); e.box(cr, -.06, .1, 0, 1.1, -.34 if s < 0 else -.16, .16 if s < 0 else .34)
    g.sweep(cr, lip, [(0, 0), (0, .8), (.06, .86), (.06, .92), (-.08, .92), (-.3, .8)], closed=False); joints(g, lip, [(0, .02), (0, .8)], .5); g.sweep('foam', lip, [(.07, .93), (.13, .8), (.18, .5), (.21, .1)], closed=False)
    tiles = ('c:#b98f4e', 'c:#6b7f86', 'c:#a45f43', 'c:#d5b67a') # painted tiles behind the falling water, only hinted at
    for i in range(1, len(lip) - 2): f = g.at(frame(lip[i], lip[i + 1])); [f.box(tiles[r.randrange(4)], .03 + u * .055, .03 + u * .055 + r.uniform(.02, .05), .2 + r.random() * .12, .34 + r.random() * .34, 0, .004, back=False) for u in range(3)]
    # low crescent pool in the east with its rounded double rim
    rim = [(.5, 0), (.5, .13), (.46, .18), (.4, .2), (.2, .21), (.21, .33), (.17, .4), (.08, .45), (-.03, .46), (-.13, .43), (-.18, .36), (-.18, .02)]; o = arc(O_, R_LOW, -70, 109); g.sweep(w, o, rim, closed=False); joints(g, o, rim, .95)
    inn = [(.17, .02), (.17, .36), (.1, .44), (0, .46), (-.1, .44), (-.17, .36), (-.17, .0)]; i_ = arc(O_, R_IN, -15, 109); g.sweep(w, i_, inn, closed=False); joints(g, i_, inn, .8); q = g.at(i_[0][0], 0, -i_[0][1]); q.lathe(w, [(.22, 0), (.22, .37), (.13, .45), (0, .47)], 20)
    n = 60; A, B = arc(O_, R_LOW - .15, -70, 109, .37), arc(O_, R_IN, -70, 109, .37 * R_IN / (R_LOW - .15)); m = min(len(A), len(B)); g.tris('crazy', [arc(O_, R_LOW - .1, -70, 109) + arc(O_, R_IN, 109, -70)], .1); g.tris('waterG', [arc(O_, R_LOW - .1, -70, 109) + arc(O_, R_IN, 109, -70)], .33)
    # marble sheet that slopes from the crescent down to the column, with glazed cones along its edge
    rs = [(R_IN, .3), (3.8, .24), (2.8, .16), (1.9, .1)]; P_ = [[(x, h, -y) for x, y in arc(O_, R, -70, -15, rad(55) * R / 18)] for R, h in rs]
    for k, dy in (('crazy', 0), ('waterG', .02)): g.add(k, [(x, y + dy, z) for l in P_ for x, y, z in l], [(j * 19 + i, j * 19 + i + 1, (j + 1) * 19 + i + 1, (j + 1) * 19 + i) for j in range(3) for i in range(18)])
    e = arc(O_, R_IN, -70, -15, rad(55) * R_IN / 18); g.add('crazy', [(x, h, -y) for h in (.3, .1) for x, y in e], [(i, i + 1, 20 + i, 19 + i) for i in range(18)])
    for i, an in enumerate((-62, -49, -36, -23)): x, y = O_[0] + math.cos(rad(an)) * 2.7, O_[1] + math.sin(rad(an)) * 2.7; q = g.at(x, .14, -y); q.lathe('mosaicG' if i % 2 else 'mosaic', [(.17, 0), (.13, .16), (.06, .3), (0, .33)], 14); W.jet(x, .44, -y, -math.cos(rad(an)) * 1.15, 2.7, math.sin(rad(an)) * 1.15, 26, .018, .12)
    # inner pool round the column
    ip = arc(O_, R_IN, -15, 109) + arc(O_, 2.5, 109, 290, .3); g.tris('crazy', [ip], .012); g.tris('waterG', [ip], .1); ed = arc(O_, 2.5, 199, 290, .3); g.sweep(w, ed, [(.12, 0), (.12, .16), (.1, .19), (-.1, .19), (-.12, .16), (-.12, 0)], closed=False)
    ra = arc(O_, 2.75, 203, 286, .25) # curved steel railing
    for y, t in ((1.0, .026), (.52, .016), (.24, .012)): g.tube('zinc', [(x, y, -z) for x, z in ra], t, 8)
    for i in range(0, len(ra), 5): g.at(ra[i][0], 0, -ra[i][1]).cyl('zinc', .024, .024, 1.0, 8)
    for i in range(len(ra) - 1): x, z = ra[i]; g.at(x, .24, -z).cyl('zinc', .004, .004, .28, 4, cap=False)
    relief(g, (O_[0] + math.cos(rad(-69)) * 2.3, O_[1] + math.sin(rad(-69)) * 2.3), (O_[0] + math.cos(rad(-71)) * 7.35, O_[1] + math.sin(rad(-71)) * 7.35))
    # column: smooth drum, studded shaft, dark rings, verdigris bowl, gilded flames, bird
    q = g.at(X, 0, -Y); q.lathe(w, [(.52, 0), (.5, .5), (.47, .78), (.47, .86), (.42, .9), (.4, .96), (.385, 1.9), (.36, 1.98), (.3, 2.02)], 36)
    for j in range(11):
        for i in range(22): an = 2 * PI * (i + .5 * (j % 2)) / 22; q.at(ry=an).at(0, 1.03 + j * .078, .397 - j * .001, s=(.6, 1, .6)).ball(w, .026, 7, 5)
    for j in range(4): q.lathe('blackS', [(.3, 2.0 + j * .1), (.36, 2.02 + j * .1), (.37, 2.05 + j * .1), (.36, 2.08 + j * .1), (.3, 2.1 + j * .1)], 30)
    q.lathe('verdigris', [(.32, 2.4), (.36, 2.44), (.38, 2.56), (.48, 2.72), (.56, 2.86), (.6, 2.95), (.56, 2.97), (.3, 2.93), (0, 2.93)], 32)
    for i in range(16): q.at(ry=2 * PI * i / 16).tube('verdigris', [(0, 2.46, .38), (0, 2.62, .43), (0, 2.8, .55), (0, 2.93, .6)], .03, 5)
    for i in range(150): an = i * 2.4; e = .1 + .52 * math.sqrt((i + .5) / 150); h = .38 + r.random() * .34; q.tube('gold', [(math.sin(an) * e * .85, 2.9, math.cos(an) * e * .85), (math.sin(an) * e * 1.18, 2.9 + h * .5, math.cos(an) * e * 1.18), (math.sin(an + .25) * e * 1.04, 2.9 + h, math.cos(an + .25) * e * 1.04)], lambda t: .05 * math.sin(PI * (.18 + .8 * t)) + .003, 6, smooth=3)
    phoenix(g.at(X, 3.2, -Y, ry=rad(-20))); g.at(X, 3.2, -Y, ry=rad(-20)).at(.26, 1.16, 0, rz=-.15).at(rx=PI / 2).torus('verdigris', .15, .035, 18, 6)
    # jets of the raised basin
    c = (O_[0] + math.cos(rad(154)) * 5.4, O_[1] + math.sin(rad(154)) * 5.4)
    for _ in range(9): W.jet(c[0] + r.gauss(0, .06), .93, -c[1] + r.gauss(0, .06), r.gauss(0, .12), 6.6 - r.random() * 1.6, r.gauss(0, .12), 50, .035)
    for k in range(14): an = rad(116 + k * 5.8); W.jet(O_[0] + math.cos(an) * 8.2, .93, -(O_[1] + math.sin(an) * 8.2), -math.cos(an) * 2.3, 3.6, math.sin(an) * 2.3, 14, .011)
    for an, R in ((124, 4.2), (142, 3.4), (166, 3.4), (184, 4.2)): x, y = O_[0] + math.cos(rad(an)) * R, O_[1] + math.sin(rad(an)) * R; W.jet(x, .93, -y, .02, 1.9, .02, 12, .04)
    # setts in rings, drain channel, granite bollards
    ringpave(g, 'settF', O_, R_LOW + .5, 11.8, -71, 112); ringpave(g, 'settF', O_, 2.6, 11.8, 199, 289); ringpave(g, 'castiron', O_, 8.35, 8.52, -71, 112, .012)
    for R in (11.8,): ringpave(g, 'curb', O_, R - .08, R + .08, 199, 472, .013)
    for i in range(9): an = rad(-14 + i * 13); p.at(O_[0] + math.cos(an) * 10.2, 0, -(O_[1] + math.sin(an) * 10.2)).lathe('granite', [(.25, 0), (.25, .4), (.235, .43), (0, .435)], 24)
    for an in (192, 205, 224, 240, 262): q = p.at(O_[0] + math.cos(rad(an)) * 13.2, 0, -(O_[1] + math.sin(rad(an)) * 13.2), ry=rad(an)); q.box('concrete', -.24, .24, 0, .95, -.24, .24); q.box('mosaicD' if an % 2 else 'mosaicG', -.22, .22, .95, 2.65, -.22, .22); q.box('concrete', -.25, .25, 2.65, 2.7, -.25, .25)
    return g

# ---------------------------------------------------------------- south-east pool
def se_pool(p, city, g):
    pts = next(ccw(q[0]) for q in city['regions']['water'] if math.dist(q[0][0], (39.6, -108)) < 12); n = len(pts); l = []
    for i in range(n): a, b, c, d = (Vector((*pts[(i + k) % n], 0)) for k in (-1, 0, 1, 2)); l += [(v.x, v.y) for v in (.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for t in (0, .25, .5, .75))]
    pool = ccw(l); cx, cy = sum(q[0] for q in pool) / len(pool), sum(q[1] for q in pool) / len(pool); W = Water(g, 9); st = 'pl:#e3d3ac@.35'; r = random.Random(3)
    g.tris('poolT', [pool], .1); g.tris('water', [pool], .44); prof = [(0, 0), (0, .5), (.07, .52), (.09, .56), (.09, .61), (.05, .64), (-.26, .64), (-.3, .61), (-.3, .56)]; g.sweep(st, pool, prof); joints(g, pool, prof, .8, True); g.sweep('poolBlue', pool, [(-.26, .57), (-.26, .1)])
    ax = max(pool, key=lambda q: math.dist(q, (cx, cy))); an = math.atan2(ax[1] - cy, ax[0] - cx)
    for k in range(4): q = g.at(cx, 0, -cy, ry=an + k * PI / 2); q.box('poolD', 1.3, 6.2 if k % 2 == 0 else 4.0, .1, .16, -.42, .42)
    for k in range(6): a = an + .5 + k * PI / 3; e = 3.0; g.at(cx + math.cos(a) * e, .12, -(cy + math.sin(a) * e), ry=k, s=(.55, .16, .4)).ball('poolD', 1, 10, 6)
    q = g.at(cx, 0, -cy); q.lathe(st, [(1.45, .1), (1.45, .42), (1.38, .47), (0, .47)], 40); q.lathe(st, [(.56, .47), (.5, .8), (.38, 1.7), (.4, 1.95)], 10); q.lathe('mosaicT', [(.36, 1.72), (.75, 1.82), (1.15, 2.0), (1.42, 2.24), (1.52, 2.42)], 36); q.lathe(st, [(1.5, 2.4), (1.62, 2.41), (1.66, 2.45), (1.66, 2.6), (1.62, 2.64), (1.42, 2.64), (1.38, 2.55)], 14); q.lathe('water', [(1.42, 2.6), (0, 2.6)], 28)
    for i in range(14): q.at(ry=2 * PI * i / 14).box('joint', -.004, .004, 2.41, 2.642, 1.4, 1.664)
    for i in range(14): # veils of water between dry gaps, as in the photographs
        a0 = 2 * PI * i / 14 + .05; q.lathe('foam', [(1.67, 2.62), (1.74, 2.4), (1.8, 1.8), (1.83, .46)], 4, a0, a0 + r.uniform(.18, .4)) if i % 4 else None
    for i in range(16): a = i * 2.4; e = .5 * math.sqrt((i + .5) / 16); W.jet(cx + math.cos(a) * e, 2.6, -cy + math.sin(a) * e, math.cos(a) * .12, 5.2 - 1.8 * e - r.random(), math.sin(a) * .12, 24, .024)
    for k in range(8):
        a = an + PI / 8 + k * PI / 4; e = min(math.dist(pool[i], (cx, cy)) for i in range(len(pool)) if abs((math.atan2(pool[i][1] - cy, pool[i][0] - cx) - a + PI) % (2 * PI) - PI) < .35) - .9; c, s = math.cos(a), math.sin(a); g.tube('brass', [(cx + c * (e + .16), .3, -(cy + s * (e + .16))), (cx + c * e, .62, -(cy + s * e))], .028, 7); W.jet(cx + c * e, .62, -(cy + s * e), -c * 1.35, 4.0, s * 1.35, 26, .026, .44); W.jet(cx + c * (e + .5), .44, -(cy + s * (e + .5)), .02, 1.7, .02, 8, .035)
    ringpave(p, 'settS', (cx, cy), 2, 8.6, y=.005); return cx, cy

# ---------------------------------------------------------------- greenery and garden furniture
class Leaves:
    """Small clipped-hedge leaves laid over simple cores."""
    def __init__(s, core): s.l = P(); s.p = core; s.r = random.Random(21)
    def leaf(s, q, n): r = s.r; a = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))); s.l.at(Matrix.Translation(q) @ (Vector(n) + a * .35).to_track_quat('Z', 'Y').to_matrix().to_4x4()).add('hedge' if r.random() < .6 else 'hedgeL', [(-.048, 0, 0), (0, -.03, .012), (.048, 0, 0), (0, .03, .012)], [(0, 1, 2, 3)])
    def ball(s, x, y, h, R, sy, N, tip=1):
        """tip < 1 narrows the top, which turns the ball into a cone."""
        rr = lambda v: (1 if v < 0 else 1 - (1 - tip) * v); prof = [(math.sin(PI * j / 14) * rr(-math.cos(PI * j / 14)) * (R - .06) if 0 < j < 14 else 0, -math.cos(PI * j / 14) * (sy - .06)) for j in range(15)]; s.p.at(x, h, -y).lathe('hedgeCore', prof, 20)
        for i in range(N): v = 1 - 2 * (i + .5) / N; a = i * 2.39996; e = math.sqrt(1 - v * v) * rr(v); m = 1 + s.r.uniform(-.03, .05); s.leaf((x + math.cos(a) * e * R * m, h + v * sy * m, -y + math.sin(a) * e * R * m), (math.cos(a) * e, v + (1 - tip) * .4, math.sin(a) * e))
    def block(s, x, y, w, d, H, ry=0, dens=330):
        """Clipped box: w along the local x axis, d deep, H high."""
        M = T(x, 0, -y, ry=ry); w, d = w / 2, d / 2; s.p.at(M).box('hedgeCore', -w + .06, w - .06, 0, H - .06, -d + .06, d - .06); R = M.to_3x3(); r = s.r
        for nx, nz, a, b in ((0, 1, w, d), (0, -1, w, d), (1, 0, d, w), (-1, 0, d, w)):
            for _ in range(round(2 * a * H * dens)): u, v = r.uniform(-a, a), r.random() * H; m = b + r.uniform(-.03, .05); s.leaf(M @ Vector((u if nz else nx * m, v, nz * m if nz else u)), R @ Vector((nx, 0, nz)))
        for _ in range(round(4 * w * d * dens)): s.leaf(M @ Vector((r.uniform(-w, w), H + r.uniform(-.03, .05), r.uniform(-d, d))), (0, 1, 0))
def parklamp():
    """Low garden lamp: lantern hanging in an oval hoop."""
    p = P(); k = 'iron'; p.lathe(k, [(.2, 0), (.2, .08), (.15, .12), (.14, .5), (.17, .54), (.12, .62), (.08, .8), (.06, 1.2), (.075, 1.25), (.05, 1.32), (.042, 3.5), (.07, 3.55), (.07, 3.62), (.03, 3.7)], 16)
    p.tube(k, [(math.sin(a) * .34, 4.25 - math.cos(a) * .56, 0) for a in [2 * PI * i / 30 for i in range(30)]], .022, 7, closed=True)
    for s in (-1, 1): p.tube(k, [(0, 3.5, 0), (s * .16, 3.62, 0), (s * .3, 3.95, 0)], .015, 5, smooth=5); p.at(s * .43, 4.25, 0).torus(k, .07, .012, 14, 5); p.at(s * .12, 3.34, 0).torus(k, .09, .011, 14, 5)
    q = p.at(0, 4.12, 0); q.lathe('lamp', [(.08, -.14), (.13, .16)], 6); q.lathe(k, [(0, -.2), (.05, -.18), (.09, -.14), (.085, -.12)], 6); q.lathe(k, [(.15, .15), (.16, .18), (.08, .3), (.03, .36), (.02, .68)], 6); [q.at(ry=i * PI / 3).tube(k, [(0, -.14, .08), (0, .16, .132)], .008, 4) for i in range(6)]; p.at(0, 4.88, 0).ball(k, .04, 8, 6); return p.g
def threearm():
    p = P(); k = 'iron'; p.lathe(k, [(.24, 0), (.24, .1), (.18, .16), (.17, .62), (.21, .68), (.13, .8), (.08, 1.1), (.09, 1.16), (.06, 1.25), (.05, 4.0), (.09, 4.06), (.05, 4.14), (.035, 4.9), (0, 5.0)], 16)
    for i in range(4):
        q = p.at(ry=i * 2 * PI / 3).at(0, 0, .58) if i < 3 else p.at(0, .62, 0)
        if i < 3: p.at(ry=i * 2 * PI / 3).tube(k, [(0, 3.7, .04), (0, 3.86, .3), (0, 3.78, .52), (0, 3.98, .58)], .02, 6, smooth=6); p.at(ry=i * 2 * PI / 3).at(0, 3.62, .2, ry=PI / 2).torus(k, .1, .012, 14, 5)
        q = q.at(0, 4.12, 0); q.lathe('lamp', [(.07, -.12), (.12, .16)], 6); q.lathe(k, [(0, -.16), (.08, -.12)], 6); q.lathe(k, [(.14, .15), (.08, .28), (.02, .38), (0, .42)], 6); [q.at(ry=j * PI / 3).tube(k, [(0, -.12, .07), (0, .16, .122)], .007, 4) for j in range(6)]
    return p.g
def tub():
    """Square planter: red boards in a dark iron frame."""
    p = P(); h = .36
    for i in range(4):
        q = p.at(ry=i * PI / 2); [q.box('c:#8e2f28', -h + .04 + j * .1, -h + .13 + j * .1, .12, .72, h - .03, h - .005) for j in range(7)]; [q.box('iron', -h, h, y, y + .045, h - .02, h + .012) for y in (.09, .4, .7)]; q.box('iron', -h - .012, -h + .05, 0, .84, h - .05, h + .012); q.at(-h + .02, .88, h - .02).ball('iron', .045, 8, 6)
    p.box('soil', -h + .03, h - .03, .6, .68, -h + .03, h - .03); return p.g
def cylbin(): p = P(); p.lathe('c:#7f8583', [(.21, 0), (.22, .02), (.22, .92), (.24, .95), (.24, 1.0), (.18, 1.0), (.17, .8), (0, .78)], 24); [p.at(0, y, 0).lathe('c:#5c6261', [(.222, 0), (.228, .01), (.222, .02)], 24) for y in (.2, .7)]; return p.g
def bench_iron():
    from furniture import bench; return bench()
def wicker():
    p = P(); k = 'c:#8a6b48'
    for i in range(9): p.box(k, -.24, .24, .42 + .001 * (i % 2), .45, -.24 + i * .054, -.2 + i * .054)
    for j in range(9): y = .46 + j * .046; p.tube(k, [(-.27, y - .06, -.2), (-.27, y, .1), (-.2, y + .02, .27), (.2, y + .02, .27), (.27, y, .1), (.27, y - .06, -.2)], .019, 5, smooth=3)
    for sx in (-1, 1): [p.tube(k, [(sx * .23, 0, z), (sx * .23, .44, z * .95)], .018, 6) for z in (-.22, .24)]
    p.box('tentW', -.22, .22, .45, .5, -.22, .22); return p.g
def wall_by_church(q, W):
    """Garden wall round the glass pyramid and the arched gate towards the church. q: local frame of the pyramid, W: corners."""
    br, st = 'brickW', 'granite'; gx, gw = 1.2, 1.15
    def seg(a, b, z0, z1): # one straight stretch
        x0, x1 = sorted((a, b)); z0, z1 = sorted((z0, z1)); q.box(br, x0 - .19, x1 + .19, -.05, .62, z0 - .19, z1 + .19); q.box(st, x0 - .26, x1 + .26, .62, .74, z0 - .26, z1 + .26)
        L = max(x1 - x0, z1 - z0); n = max(1, round(L / 1.2))
        for i in range(1, n): t = i / n; (q.box('joint', x0 + L * t - .005, x0 + L * t + .005, .62, .7415, z0 - .2615, z1 + .2615) if x1 - x0 > z1 - z0 else q.box('joint', x0 - .2615, x1 + .2615, .62, .7415, z0 + L * t - .005, z0 + L * t + .005))
    (xa, zn), (xb, _), (_, zs), _ = W; seg(xa, xb, zs, zs); seg(xa, xa, zn, zs); seg(xb, xb, zn, zs); seg(xa, gx - gw - .75, zn, zn); seg(gx + gw + .75, xb, zn, zn)
    for i, x in enumerate((-4.4, -1.6, 1.6, 4.4)): q.box('wood', x - .8, x + .8, .74, .79, zs - .2, zs + .2) # boards to sit on
    f = q.at(gx, 0, zn + .27); H = 3.45; op = O(0, 0, 2.95, 2 * gw, True); arch = op.path()
    for s in (1, -1):
        h = f if s > 0 else f.at(0, 0, -.54, ry=PI); panel(h, br, -gw - .62, gw + .62, 0, H, [op], .27); r = op.w / 2
        for j in range(9): a, b = (PI * j / 9 + .012, PI * (j + 1) / 9 - .012); e = .3 if j != 4 else .42; cy = 2.95 - r; h.prism(st, [(math.cos(t) * u, cy + math.sin(t) * u) for u, t in ((r, a), (r + e, a), (r + e, (a + b) / 2), (r + e, b), (r, b))], 0, .05 if j != 4 else .09)
        for sx in (-1, 1): [h.cham(st, *sorted((sx * gw, sx * (gw + (.34 if j % 2 else .48)))), j * .3 + .01, j * .3 + .29, 0, .05, .015) for j in range(6)]
        h.run(st, -gw - .72, gw + .72, [(0, H), (.1, H + .03), (.14, H + .1), (.14, H + .18), (-.27, H + .34)])
    for sx in (-1, 1): f.box(br, sx * (gw + .62) - .001, sx * (gw + .62) + .001, 0, H, -.54, 0)
    g = f.at(0, 0, -.27); [g.box('iron', -gw, gw, y, y + .05, -.02, .02) for y in (.12, 1.1, 1.78)]; hy = lambda x: 1.8 + math.sqrt(max(0, gw * gw - x * x))
    for i in range(19): x = -gw + .06 + (2 * gw - .12) * i / 18; g.box('iron', x - .01, x + .01, .05, hy(x) - .02, -.01, .01)
    for sx in (-1, 1): g.at(sx * gw / 2, 1.44, 0).torus('iron', .24, .014, 24, 5); g.at(sx * gw / 2, 1.44, 0).torus('iron', .12, .012, 18, 5); g.at(sx * gw / 2, .6, 0).torus('iron', .3, .014, 24, 5)
    g.box('iron', -.03, .03, .05, 2.9, -.03, .03); g.at(.12, 1.15, .04).ball('brass', .035, 8, 6)
def build(city, roofs, mats, mk):
    from ground import Ground
    p = P(); g = phoenix_fountain(p, city); se_pool(p, city, g); obj('Szökőkutak', g.g.mesh('Szökőkutak', mats), c='Szökőkút')
    L = Leaves(p)
    # shrubs in a low round planter, with setts laid round it
    X, Y = -6.7, -90.4; q = p.at(X, 0, -Y); q.lathe('granite', [(2.0, 0), (2.0, .3), (1.95, .34), (1.72, .34), (1.7, .24)], 48); q.lathe('soil', [(1.72, .25), (0, .3)], 40); ringpave(p, 'settB', (X, Y), 2.0, 5.4); ringpave(p, 'curb', (X, Y), 5.36, 5.5, y=.012); joints(p, arc((X, Y), 2.0, 0, 360, .2), [(0, .01), (0, .3), (-.05, .34), (-.28, .34)], .78)
    for i in range(6): a = i * PI / 3 + .3; L.ball(X + math.cos(a) * 1.18, Y + math.sin(a) * 1.18, .78 + .06 * (i % 2), .6, .56, 640)
    L.ball(X, Y, 1.75, .92, 1.65, 1900, .22)
    # tall clipped blocks behind the statue and a low hedge at the corner of the path
    row = [(-37.6, 9.3, 3.1, .28), (-38.5, 6.5, 2.55, .28), (-39.3, 3.7, 3.35, .22), (-39.9, .9, 2.75, .15), (-40.1, -1.9, 3.2, -.35), (-38.3, -4.2, 2.6, -.85)]
    for x, y, H, t in row: L.block(x, y, 2.35, 1.5, H, PI / 2 - t)
    L.block(-26.0, -43.2, 2.8, 2.0, 1.7); L.block(-31.2, 11.2, 5.4, .55, .5, PI / 2 + 1.12 - PI / 2 - .85)
    bed = next(ccw(q[0]) for q in city['regions']['bed'] if math.dist(q[0][0], (-39.9, 23.2)) < 2); kp = [(.09, 0), (.09, .1), (.06, .13), (-.05, .13), (-.07, .1), (-.07, 0)]; p.sweep('granite', bed, kp); joints(p, bed, kp, 1.0, True)
    b2 = ccw([(36.2, -118.6), (41.2, -120.2), (38.4, -125.6)]); p.tris('soil', [b2], .02); p.sweep('granite', b2, kp); joints(p, b2, kp, 1.0, True) # small bed by the south-east pool, place read off a photograph
    for q in city['regions']['grass']: # granite kerbs round the lawns by the statue
        if any(math.dist(v, (-34, 0)) < 24 for v in q[0]): kl = ccw(q[0]); p.sweep('granite', kl, [(.07, 0), (.07, .05), (.05, .07), (-.05, .07), (-.07, .05), (-.07, 0)])
    it = []; put = lambda k, x, y, a=0: it.append((k, T(x, 0, -y, ry=a)))
    for x, y in ((-46.9, 5), (-42.9, -7.4), (-33.4, -16.3), (-44.0, 15.2), (-61.5, 40.5), (-55.5, 52.5)): put('Kerti lámpa', x, y, .4)
    for x, y in ((-46.4, 8.6), (-46.2, 1.4), (-40.6, -10.9), (-37.0, -14.2)): put('Kerti pad', x, y, math.atan2(x + 33, -(y - 1)))
    for x, y in ((37.4, -94.6), (33.4, -97.6), (45.6, -79.2), (47.8, -81.4), (50, -84), (31.8, -112.6), (-1.6, -86.2), (-2.4, -95.2)): put('Virágláda', x, y, .25)
    for x, y in ((48.6, -76.4),): put('Háromkarú lámpa', x, y)
    for x, y in ((-52.6, 45.2), (-59.2, 57), (46.4, -76.6), (35.2, -99.2)): put('Hengeres szemetes', x, y)
    for i, y in enumerate((45.4, 50.2, 57.6)):
        put('Fehér napernyő', -67, y, .1)
        for k in range(2): x_, y_ = -67.5 + k * 1.3, y - .8 + k * 1.5; put('Kávézóasztal', x_, y_); [put('Fonott szék', x_ + math.sin(k + j * 2.09) * .66, y_ - math.cos(k + j * 2.09) * .66, k + j * 2.09) for j in range(3)]
    G = Ground(city); [print('on the road:', k, [round(v, 1) for v in M.translation]) for k, M in it if G.road(M.translation.x, -M.translation.z)]
    pa = P(); pa.lathe('zinc', [(.32, 0), (.32, .07), (.05, .1), (.03, .14), (.03, 2.75)], 14); s4 = [(-1.55, -1.55), (1.55, -1.55), (1.55, 1.55), (-1.55, 1.55)]; pa.add('tentW', [(0, 2.95, 0)] + [(x, 2.35, z) for x, z in s4] + [(x, 2.15, z) for x, z in s4], [(0, 1 + (i + 1) % 4, 1 + i) for i in range(4)] + [(1 + i, 1 + (i + 1) % 4, 5 + (i + 1) % 4, 5 + i) for i in range(4)]); [pa.tube('zinc', [(0, 2.88, 0), (x * .98, 2.33, z * .98)], .012, 4) for x, z in s4]
    ta = P(); ta.lathe('black', [(.24, 0), (.24, .02), (.04, .05), (.03, .71)], 16); ta.cyl('wood', .38, .38, .03, 28, .71)
    mk({'Kerti lámpa': parklamp(), 'Kerti pad': bench_iron(), 'Virágláda': tub(), 'Háromkarú lámpa': threearm(), 'Hengeres szemetes': cylbin(), 'Fehér napernyő': pa.g, 'Kávézóasztal': ta.g, 'Fonott szék': wicker()}, it, I, 'Utcabútorok')
    for k, M in it:
        if k == 'Virágláda':
            x, y = M.translation.x, -M.translation.z; L.ball(x, y, .95, .36, .34, 260)
            for _ in range(60): a, v = L.r.random() * 6.28, L.r.uniform(-.1, 1); e = math.sqrt(1 - v * v); p.at(x + math.cos(a) * e * .38, .95 + v * .36, -y + math.sin(a) * e * .38).ball('fl1', .03, 6, 4)
    obj('Újramodellezett helyszínek', p.g.mesh('Újramodellezett helyszínek', mats), c='Szobrok'); obj('Nyírt bokrok levelei', L.l.g.mesh('Nyírt bokrok levelei', mats), c='Nyírt bokrok')
