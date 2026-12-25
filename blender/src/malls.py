"""Fórum, Debrecen Plaza, Nagypiac, Kálvin tér, Hal köz and the shop signs of the centre.
Outlines and shop names come from OpenStreetMap, shapes from the licensed photographs listed in docs/ASSETS.md; heights are read off
those pictures. Sides that no free picture shows (west side of Fórum, back of Plaza, most of Hal köz) are approximations.
Lettering is plain type, no company logo is copied."""
import random
from lib import *
from houses import text, cas, trim, ped, cornice, band, irail, balcony, shopf, gate, vous, rust, quoins, plinth, wallp, pipe, awning, tone
ST, GL, DK, WH = 'stoneF', 'glassB', 'c:#23282b', 'c:#eef0ef'

# ---------------------------------------------------------------- parts
def wall(f, k, x0, x1, y0, y1, ops=(), z=0, depth=.3): panel(f, k, x0, x1, y0, y1, list(ops), depth, z=z)
def grid(f, x0, x1, y0, y1, dx=1.5, dy=1.4, z=0, k=GL, fr='m:#4c5a62', r=None, t=.045):
    """Curtain wall: one glass sheet, a few lighter panes, slim bars."""
    if x1 - x0 < .1: return
    f.add(k, [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [(0, 1, 2, 3)]); n, m = max(1, round((x1 - x0) / dx)), max(1, round((y1 - y0) / dy)); w, h = (x1 - x0) / n, (y1 - y0) / m
    for i in range(n + 1): f.box(fr, x0 + i * w - t / 2, x0 + i * w + t / 2, y0, y1, z, z + .06, back=False)
    for j in range(m + 1): f.box(fr, x0, x1, y0 + j * h - t / 2, y0 + j * h + t / 2, z, z + .05, back=False)
    if r:
        for _ in range(round(n * m * .16)): i, j = r.randrange(n), r.randrange(m); a, b = x0 + i * w, y0 + j * h; f.add('glassC', [(a, b, z + .01), (a + w, b, z + .01), (a + w, b + h, z + .01), (a, b + h, z + .01)], [(0, 1, 2, 3)])
def cap(w, plan, y, k='roof2'): w.tris(k, [plan], y)
def parapet(w, plan, y, h=.6, k=ST): w.sweep(k, plan, [(0, y - .02), (.05, y), (.05, y + h), (-.35, y + h + .03), (-.35, y)])
def vol(w, plan, y0, y1, side, pk=ST, ph=.6):
    """Block on a plan [x, north]; side(f, W, i) draws every face."""
    plan = ccw(plan)
    for i, a in enumerate(plan):
        b = plan[(i + 1) % len(plan)]; L = math.dist(a, b)
        if L > .05: side(w.at(frame(a, b)), L, i)
    cap(w, plan, y1); parapet(w, plan, y1, ph, pk); return plan
def shop(f, x, w, y0=.06, y1=3.6, r=None, door=False, k=DK, depth=.3): o = O(x, y0, y1, w, depth=depth); shopf(f, o, k, r, door=door, lit=True); return o
def letters(f, s, x, y, z, size, mat='signW', width=None):
    if width: size = min(size, width / max(1, len(s)) / .62)
    text(f, s, x, y, z, size, mat, 'sans', max(.012, size * .06))
def names(f, l, x0, x1, y, z, size=.6, mat='signW'):
    if not l: return
    w = (x1 - x0) / len(l); [letters(f, s, x0 + (i + .5) * w, y, z, size, mat, w * .86) for i, s in enumerate(l)]
def units(p, plan, y, r, n=10, s=1.6):
    xs, ys = [q[0] for q in plan], [q[1] for q in plan]
    for _ in range(n * 4):
        x, v = r.uniform(min(xs), max(xs)), r.uniform(min(ys), max(ys))
        if n and inside(x, v, plan) and min(segdist(x, v, a, c)[0] for a, c in zip(plan, plan[1:] + plan[:1])) > 3.5: n -= 1; q = p.at(x, y, -v, ry=.4); a = r.uniform(.8, s); q.box('zinc', -a, a, 0, r.uniform(1, 2.2), -a * .6, a * .6)
def lerp(a, b, t): return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
def off(a, b, x, d):
    """Point x metres along a->b, d metres inwards."""
    L = math.dist(a, b); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); return (a[0] + u[0] * x - u[1] * d, a[1] + u[1] * x + u[0] * d)

# ---------------------------------------------------------------- Fórum
def forum(w, b, poly, r, city):
    q = lambda x, y: min(poly, key=lambda v: math.dist(v, (x, y))); A, B, C_, D, E = q(256, 298), q(296, 284), q(309, 281), q(381, 128), q(327, 86); H = 12.6
    # Csapó utca: sign tower, stone portal, dark shop front, then the round tower
    f = w.at(frame(E, D)); L = math.dist(E, D); wall(f, ST, 46, L, 0, H); wall(f, ST, 26, 46, 9.4, H); grid(f, 26, 46, 3.9, 9.4, 2, 1.8, -.05, r=r); [shop(f, x, 4.7, .06, 3.8, r, i == 1) for i, x in enumerate((28.5, 33.5, 38.5, 43.5))]; f.box(ST, 26, 46, 3.78, 3.95, -.05, .06)
    names(f, ['House', 'Deichmann', 'dm'], 27, 45, 7.4, .1, .95); names(f, ['Cafe Frei', 'inmedio', 'Bershka'], 27, 45, 5.6, .1, .7)
    grid(f, 10, 25, 0, 10.2, 2, 2.05, -5.9, r=r); [f.box(DK, x - .06, x + .06, 0, 2.6, -5.9, -5.75) for x in (14, 15.4, 16.8, 18.2, 19.6)]; f.box(DK, 14, 19.6, 2.55, 2.7, -5.9, -5.72); letters(f, 'FÓRUM', 17.2, 4.6, -5.7, 2.0); f.box('soffit', 9.5, 25, 10.1, 10.25, -6, 0)
    for x, s in ((10, 1), (25, -1)): f.at(x, 0, 0 if s < 0 else -6, ry=s * PI / 2 if s < 0 else -PI / 2).box(ST, 0, 6, 0, 10.2, -.02, .02)
    f.cham(ST, 9.2, 26, 10.2, 12.9, 0, .9, .03); f.box(ST, 9.2, 26, 10.2, 12.9, -6, 0); f.cham(ST, 23.2, 25, 0, 10.2, -.9, .9, .03); wall(f, ST, 25, 26, 0, 10.2)
    T0, T1, T2, T3 = off(E, D, -.3, -.3), off(E, D, 9.2, -.3), off(E, D, 9.2, 12), off(E, D, -.3, 12)
    def tower(g, W, i):
        if i == 2: wall(g, ST, 0, W, 0, 24); return
        wall(g, 'c:#2c3134', 0, W, 0, .5); grid(g, 0, W, .5, 24, 1.55, 1.15, r=r)
        if i in (0, 3): names(g, ['H&M'], .6, W - .6, 21.2, .1, 1.5); [names(g, [s], 1, W - 1, 18.8 - j * 1.9, .1, 1.0) for j, s in enumerate(('MediaMarkt', 'CCC', 'New Yorker', 'Rossmann', 'Leroy Café'))]
    vol(w, [T0, T1, T2, T3], 0, 24, tower, 'zinc', .3)
    round_tower(f.at(53, 0, -15.3), r, math.radians(118))
    # Rákóczi utca: glass corner with stone fins, stone wedge with the name, long plain front
    f = w.at(frame(D, C_)); L = math.dist(D, C_); g0 = off(D, C_, 0, 0); plan = [g0, off(D, C_, 34, 0), off(D, C_, 34, 11), off(D, C_, 4, 9)]
    def corner(g, W, i): grid(g, 0, W, 0, 16.5, 2.1, 1.85, r=r)
    vol(w, plan, 0, 16.5, corner, ST, .5); [f.box(ST, x - .22, x + .22, 0, 17, -.1, .75) for x in (.3, 1.5, 2.7, 3.9)]
    f.prism(ST, [(19, 0), (72, 0), (72, 11.6), (43, 11.6)], 0, .55); letters(f, 'FÓRUM', 57, 8.4, .6, 1.7, 'c:#6f787c'); names(f, ["Levi's", 'Zara', 'Budmil', 'C&A'], 46, 71, 6.2, .6, .7, 'c:#6f787c'); f.box('zinc', 58, 66, 0, 4.2, .5, .6); [f.box('c:#6c7274', 58, 66, .35 + j * .35, .38 + j * .35, .6, .62) for j in range(11)]; wall(f, ST, 34, 72, 0, H)
    grid(f, 34, 128, H, 16.4, 2.4, 1.3, -3, r=r); f.box(ST, 34, 128, 16.4, 17, -3.4, -2.9); f.box('roof2', 34, 128, 16.9, 17, -20, -3)
    ops = []; x = 74.5
    while x < L - 18: ops += [O(x + 4.2, 6.4, 8.6, 7.6, depth=.35), O(x + 4.2, 9.8, 11.4, 7.6, depth=.35)] + ([O(x + 4.2, .06, 3.7, 7.6, depth=.3)] if round((x - 74.5) / 9) % 2 == 0 else []); x += 9
    wall(f, ST, 72, L - 16, 0, H, ops); [shopf(f, o, DK, r, lit=True) if o.y0 < 1 else strip(f, o, r) for o in ops]
    # northern corner: glass prow on a limestone foot, portal, blue band with shop names
    P1 = off(D, C_, L - 16, -.1)
    def prow(g, W, i):
        wall(g, ST, 0, W, 0, 4.2)
        if i < 3: grid(g, 0, W, 4.2, 26.5, 1.8, 1.5, r=r)
        else: wall(g, ST, 0, W, 4.2, 26.5)
    S = [P1, off(D, C_, L, -.1), (B[0], B[1] + .1), off(D, C_, L - 13, 13)]; vol(w, S, 0, 26.5, prow, 'zinc', .3)
    f = w.at(frame(B, A)); L = math.dist(B, A); grid(f, 1, 12.5, 0, 9, 2, 1.8, -4.9, r=r); letters(f, 'FÓRUM', 6.7, 5.2, -4.7, 1.5); f.box('soffit', .5, 12.5, 8.9, 9.05, -5, 0); f.box(ST, .3, 13.2, 9, H, -5, .7); f.box(ST, 11.9, 13.2, 0, 9, -.6, .7)
    f.at(12.5, 0, 0, ry=PI / 2).box(ST, 0, 5, 0, 9, -.02, .02); f.at(1, 0, -5, ry=-PI / 2).box(ST, 0, 5, 0, 9, -.02, .02)
    ops = [O(13.4 + (i + .5) * 5.85, .9, 3.9, 4.6) for i in range(5)]; wall(f, ST, 12.5, L, 0, 7.6, ops); [shopf(f, o, DK, r, lit=True) for o in ops]; grid(f, 13.2, L, 7.6, 11.6, 2.1, 1.35, r=r); wall(f, ST, 13.2, L, 11.6, H); wall(f, ST, 12.5, 13.2, 7.6, H)
    names(f, ['H&M', 'CCC', 'Vision Express', 'Rossmann'], 14, L - 1, 9.95, .1, 1.05); names(f, ['MediaMarkt', 'Starbucks', 'House', 'iStyle'], 14, L - 1, 8.35, .1, .85)
    # west side: no free picture, so plain stone with shop windows; names of the shops that OSM places behind it
    i0, i1 = poly.index(A), poly.index(E); idx = []; i = i0
    while i != i1: idx.append(i); i = (i + 1) % len(poly)
    pois = [(x, y, n) for x, y, n, k in city['pois'] if k in ('shop', 'food') and inside(x, y, poly)]
    for i in idx:
        a, c = poly[i], poly[(i + 1) % len(poly)]; W = math.dist(a, c); f = w.at(frame(a, c)); n = max(1, round(W / 7.5)); d = W / n; ops = []
        for j in range(n): ops += [O((j + .5) * d, .06, 3.7, d - 1.6)] if d > 3 else []; ops += [O((j + .5) * d, 7.6, 9.8, d - 1.0, depth=.35)] if d > 3 else []
        wall(f, ST, 0, W, 0, H, ops); [shopf(f, o, DK, r, door=k % 4 == 0, lit=True) if o.y0 < 1 else strip(f, o, r) for k, o in enumerate(ops)]; f.box(ST, 0, W, 5.6, 5.8, 0, .12)
        l = sorted((segdist(x, y, a, c)[1] * W, m) for x, y, m in pois if segdist(x, y, a, c)[0] < 26 and .04 < segdist(x, y, a, c)[1] < .96); last = -9
        for x, m in l:
            j = int(x / d); 
            if j > last: letters(f, m, (j + .5) * d, 4.35, .05, .75, 'c:#3a4248', d - 1.4); last = j
    cap(w, poly, H); parapet(w, poly, H, .7)
    # parking decks over the northern half
    deck = [(258.5, 292), (245, 212), (262, 195), (303, 226), (322, 243), (304, 274), (296, 279)]
    def decks(g, W, i):
        ops = [O(W / 2, y, y + 1.55, W - 1.6, depth=1.2) for y in (13.9, 16.7)] if W > 5 else []; wall(g, 'pl:#dfe0dc@.3', 0, W, H, 19.4, ops, depth=1.2); [(g.box('black', o.x - o.w / 2, o.x + o.w / 2, o.y0, o.y1, -1.3, -1.2), g.box('zinc', o.x - o.w / 2, o.x + o.w / 2, o.y0 + .5, o.y0 + .56, -.2, -.14)) for o in ops]
        for o in ops: n = max(1, round(W / 8)); [g.box('concrete', o.x - o.w / 2 + o.w * j / n - .2, o.x - o.w / 2 + o.w * j / n + .2, o.y0, o.y1, -.7, -.3) for j in range(1, n)]
    vol(w, deck, H, 19.4, decks, 'pl:#dfe0dc@.3', .8); units(w, ccw(deck), 19.4, r, 6); units(w, poly, H, r, 12)
def strip(f, o, r):
    """Long dark window with mullions."""
    a, b, z = o.x - o.w / 2, o.x + o.w / 2, -o.get('depth', .3); grid(f, a, b, o.y0, o.y1, 1.3, 3, z, r=r)
def round_tower(p, r, slab):
    """Round tower: glass drum behind upright limestone fins, metal rim, high stone slab on the street corner side."""
    R, H = 14.3, 28; n = 64; p.lathe(GL, [(R - .9, 0), (R - .9, H)], 64); p.lathe('roof2', [(R, H + .05), (0, H + .05)], 48); p.lathe('zinc', [(R - .2, H - .2), (R + .55, H - .1), (R + .75, H + .1), (R + .75, H + .55), (R + .3, H + .75), (R - .3, H + .75)], 64)
    for i in range(n):
        a = 2 * PI * (i + .5) / n; q = p.at(ry=a).at(0, 0, R - .9); wd = .5 if i % 4 else .85; q.box(ST, -wd, wd * .15, 0, H - .2, -.05, .95 if i % 2 else .7)
        for j in range(9):
            if (i * 5 + j * 3) % 7 < 2: q.box(ST, -.5, .7, j * 3.1 + .2, j * 3.1 + (2.9 if (i + j) % 3 else 1.5), -.05, .2)
        [q.box('m:#5d6a70', .05, .75, j * 3.1, j * 3.1 + .12, -.05, .1, back=False) for j in range(1, 10)]
    p.lathe(ST, [(9, H), (9, 31.5), (9.3, 31.6), (9.3, 31.9), (0, 31.9)], 40); q = p.at(ry=slab)
    q.cham(ST, -4.6, 4.6, 0, 33, 4, R + .35, .04)
    for x in (-5.5, 5.5): q.box(ST, x - 1, x + 1, 0, 31, 6, R - .2); [q.box('glassD', *sorted((x - .55 * s, x + .5 * s)), j * 2.9 + .5, j * 2.9 + 2.9, R - .2, R - .14, back=False) for j in range(1, 10) for s in (1,)]

# ---------------------------------------------------------------- Debrecen Plaza
PLAZA = {'e': ["McDonald's", 'dm', 'Cinema City', 'Pepco', 'Háda', 'Sportisimo'], 's': ['Debrecen Plaza', 'Aldi', 'Cinema City', 'TEDi', 'Benu', 'Sinsay'], 'w': ['Regio Játék', 'TEDi', 'Háda'], 'n': ["McDonald's", 'Pizza Hut', 'Cinema City']}
BOARD = {"McDonald's": ('c:#b3261e', 'signW'), 'dm': ('c:#f0efe9', 'c:#1c2f6b'), 'Háda': ('c:#f0efe9', 'c:#a3245a'), 'Pepco': ('c:#1f4fa8', 'signW'), 'Cinema City': ('c:#20262c', 'signW'), 'Aldi': ('c:#17306b', 'signW'), 'Debrecen Plaza': ('c:#a3282b', 'signW')}
def board(f, s, x, y, W=5.2, H=1.5):
    k, t = BOARD.get(s, ('c:#2d343b', 'signW')); f.cham(k, x - W / 2, x + W / 2, y, y + H, .1, .42, .03); size = min(H * .66, W * .86 / len(s) / .6); letters(f, s, x, y + (H - size * .72) / 2, .43, size, t)
def plaza(w, b, poly, r, city):
    """Recessed glass ground floor behind dark red columns, grey clinker first floor with bunches of slots, stepped white tiled blocks above."""
    base = ccw(b['base']); n = len(poly); near_ = lambda q: min(math.dist(q, (80, 364)), 200); st = {}
    for i, a in enumerate(base):
        c = base[(i + 1) % len(base)]; W = math.dist(a, c)
        if W < .3: continue
        f = w.at(frame(a, c)); m = max(1, round(W / 6)); d = W / m
        for j in range(m):
            x = (j + .5) * d
            if (j * 7 + i * 3) % 5 < 3 and d > 2: o = O(x, .06, 3.7, d - .3); wall(f, 'sheetG', j * d, (j + 1) * d, 0, 4.5, [o]); shopf(f, o, 'c:#3a4044', r, door=j % 3 == 0, lit=True)
            else: wall(f, 'sheetG', j * d, (j + 1) * d, 0, 4.5); [f.box('c:#4c5357', j * d + e * d / 5 - .03, j * d + e * d / 5 + .03, 0, 4.5, 0, .05, back=False) for e in range(5)]
    w.tris('c:#c9cbc8', [poly], 4.42)
    for i, a in enumerate(poly):
        c = poly[(i + 1) % n]; W = math.dist(a, c); f = w.at(frame(a, c)); nx, ny = (c[1] - a[1]) / max(W, .01), -(c[0] - a[0]) / max(W, .01); side = 'e' if nx > .75 else 'w' if nx < -.75 else 'n' if ny > 0 else 's'
        if W < 1.6: f.box('zinc', 0, W, 4.4, 9.5, -.1, .04); wall(f, 'tileW', 0, W, 9.5, 13.6); continue
        for j in range(max(1, round(W / 8.5))): f.at((j + .5) * W / max(1, round(W / 8.5)), 0, -.75).cyl('c:#5a1d21', .3, .3, 4.45, 14)
        f.box('c:#e9eae8', 0, W, 4.3, 4.62, -.05, .1); ops = []; x = 4.5
        while x < W - 4: k = 7 if round(x) % 3 else 1; k = min(k, int((W - x - 1) / .95)); ops += [O(x + e * .95, 5.7, 9.0, .42, depth=.22) for e in range(k)]; x += k * .95 + r.uniform(4, 6.5)
        wall(f, 'brickG', 0, W, 4.6, 9.5, ops); [(f.add('glassD', [(o.x - .21, o.y0, -.2), (o.x + .21, o.y0, -.2), (o.x + .21, o.y1, -.2), (o.x - .21, o.y1, -.2)], [(0, 1, 2, 3)]), f.box('m:#6d787d', o.x - .21, o.x + .21, 7.3, 7.38, -.2, -.14, back=False)) for o in ops]; f.box('c:#e9eae8', 0, W, 9.42, 9.62, -.05, .16)
        m = max(1, round(W / 13.5)); d = W / m
        for j in range(m):
            x0, x1 = j * d + (.65 if j else 0), (j + 1) * d - (.65 if j < m - 1 else 0); g = max(12.7, 15.6 - near_(lerp(a, c, (j + .5) / m)) / 26); f.box('tileW', x0, x1, 9.6, g, -4, .12); f.box('zinc', x0 - .05, x1 + .05, g, g + .12, -4.05, .2)
            if j < m - 1: f.box(GL, x1, x1 + 1.3, 9.6, g - 1.0, -3.8, -.35); [f.box('m:#8fa3ad', x1, x1 + 1.3, y, y + .06, -.36, -.28, back=False) for y in (10.8, 12.0)]
            u = st.get(side, 0); l = PLAZA[side]
            if u < len(l) and d > 9: board(f, l[u], (x0 + x1) / 2, 11.0, min(6.2, d * .55)); st[side] = u + 1
    cap(w, poly, 12.5); units(w, poly, 12.5, r, 22, 2.4); f = w.at(frame(min(poly, key=lambda q: math.dist(q, (7, 365))), min(poly, key=lambda q: math.dist(q, (79, 363))))); f.box('m:#6d787d', 30, 44, 4.3, 4.6, 0, 2.6); letters(f, 'DEBRECEN PLAZA', 37, 4.75, 2.4, .8, 'signW')

# ---------------------------------------------------------------- Nagypiac
def nagypiac(w, b, poly, r, city):
    """Market hall: terracotta panels, ribbon windows, dark red block, glass corner, grey sheet band on slim columns, outside stairs."""
    q = lambda x, y: min(poly, key=lambda v: math.dist(v, (x, y))); A, B, S, E = q(192, 133), q(250, 174), q(213, 84), q(278, 136); base = ccw(b['base'])
    for i, a in enumerate(base):
        c = base[(i + 1) % len(base)]; W = math.dist(a, c); f = w.at(frame(a, c)); m = max(1, round(W / 7)); d = W / m; mid = lerp(a, c, .5); nw = mid[1] > 140 and mid[0] < 245
        for j in range(m):
            x = (j + .5) * d; go = (i + j) % 3 != 0 and not nw
            if go: o = O(x, .06, 3.9, d - .5); wall(f, 'panelO', j * d, (j + 1) * d, 0, 5, [o]); shopf(f, o, DK, r, door=j % 2 == 0, lit=True)
            elif nw and j % 4 != 3: wall(f, 'sheetG', j * d, (j + 1) * d, 3.6, 5); wall(f, 'sheetG', j * d, j * d + .5, 0, 3.6); wall(f, 'sheetG', (j + 1) * d - .5, (j + 1) * d, 0, 3.6); grid(f, j * d + .5, (j + 1) * d - .5, 0, 3.6, 1.5, 1.8, -.2, r=r)
            else: wall(f, 'sheetG' if nw else 'panelO', j * d, (j + 1) * d, 0, 5)
    w.tris('c:#8d9092', [poly], 4.95)
    for i, a in enumerate(poly):
        c = poly[(i + 1) % len(poly)]; W = math.dist(a, c); f = w.at(frame(a, c)); m = max(2, round(W / 7)); [f.at(.5 + (W - 1) * j / (m - 1), 0, -.55).cyl('m:#7d8487', .16, .16, 5, 10) for j in range(m)]
        if c == A: f.prism('sheetG', [(0, 4.9), (W - 7, 4.9), (W - 4.5, 9.9), (0, 8.6)], -.3, .55); grid(f, W - 7, W, 5, 9.7, 1.4, 1.5, -.3, r=r); f.box('zinc', W - 7, W, 4.85, 5.05, -.3, .6)
        else:
            ops = [O((j + .5) * W / max(1, round(W / 9)), 6.3, 8.6, W / max(1, round(W / 9)) - 1.4, depth=.25) for j in range(max(1, round(W / 9)))] if W > 6 else []; wall(f, 'panelO' if i % 2 else 'panelY', 0, W, 4.9, 10, ops); [strip(f, o, r) for o in ops]
        f.box('zinc', 0, W, 4.86, 4.98, -.1, .1)
    cap(w, poly, 10); parapet(w, poly, 10, .5, 'zinc'); units(w, poly, 10, r, 10)
    # office wing along the north-west side
    wing = ccw([A, B, lerp(B, E, .36), (202, 119.4)])
    def side(f, W, i):
        a = wing[i]; front = a == B
        if not front and a == A: grid(f, 0, 6, 10, 21.2, 1.5, 1.3, .1, r=r); wall(f, 'panelO', 6, W, 10, 20.4); return
        e = W - 21 if front else W; ops = [O(e / 2, y, y + 1.35, e - 1.6, depth=.2) for y in (11.2, 14.1, 17.0)]; wall(f, 'panelO', 0, e, 10, 20.2, ops); [strip(f, o, r) for o in ops]
        for o in ops: [f.box('c:#d8dcdb', x - .5, x + .5, o.y0 + .7, o.y1, -.18, -.15, back=False) for x in [o.x - o.w / 2 + r.random() * o.w * .96 + .5 for _ in range(int(o.w / 5))]]
        if front: f.box('panelR', e, e + 6.5, 9.9, 21, -8, .25); wall(f, 'panelO', e + 6.5, e + 12, 10, 21.2); f.box('louvreG', e + 8.7, e + 9.7, 10.2, 20.8, .0, .06); grid(f, e + 12, W, 9.8, 21.2, 1.5, 1.3, .1, r=r); names(f, ['Nagypiac'], e + 1, e + 11.5, 18.2, .3, 1.1)
    vol(w, wing, 10, 20.4, side, 'zinc', .5); units(w, wing, 20.4, r, 8)
    # west side towards Kálvin tér: projecting roof, slanted dark red wall, stairs with a glass railing
    f = w.at(frame(q(196, 118), S)); W = math.dist(q(196, 118), S); f.prism('zinc', [(-3, 10.1), (W + 5, 10.5), (W + 5, 10.95), (-3, 10.75)], -6, 3.4); [f.at(x, 0, 2.6).cyl('m:#6d7478', .14, .14, 10.2, 10) for x in (2, W + 2.5)]; f.prism('panelR', [(W - 9, 4.9), (W - 3.5, 4.9), (W - 5, 10.2), (W - 11, 10.2)], -.5, .7); grid(f, 8, W - 12, 5.1, 9.9, 1.7, 1.6, .06, r=r)
    n = 22
    for i in range(n): x = W - 4 - i * .95; h = (i + 1) * 5 / n; f.box('concrete', x - .95, x, 0, h, .25, 2.4)
    x0, x1 = W - 4, W - 4 - n * .95; f.tube('zinc', [(x0, 1.15, 2.35), (x1, 6.05, 2.35)], .03, 6); [f.at(x0 + (x1 - x0) * i / 12, i * 5 / 12 + .1, 2.35).cyl('zinc', .02, .02, 1.05, 6) for i in range(13)]; f.prism('stoneF', [(x1, 4.75), (x0, -.1), (x0, .25), (x1, 5.25)][::-1], 2.4, 2.55); f.box('concrete', x1 - 3.2, x1, 4.75, 5, 0, 2.4)
    f = w.at(frame(S, q(251, 116))); W = math.dist(S, q(251, 116)); f.box('c:#2a3033', W * .5 - 5.5, W * .5 + 5.5, 4.2, 5.6, 0, .35); letters(f, 'NAGYPIAC', W * .5, 4.5, .37, 1.15, 'signY'); grid(f, W * .5 - 5, W * .5 + 5, 0, 4.2, 1.6, 2, -.02, r=r)

# ---------------------------------------------------------------- Kálvin tér
def struts(p, x, y0, y1, z=1.05, k='timber'):
    for dx, zz in ((-.75, z), (0, z * 1.05), (.75, z)): p.tube(k, [(x + dx * .12, y0, .28), (x + dx, y1, zz)], .075, 5)
def pointed(p, W, H):
    n = max(1, round(W / 4.4))
    for i in range(n):
        q = p.at((i + .5) * W / n, H + .35, -.25); q.prism('timber', [(-.85, 0), (.85, 0), (.85, 1.7), (0, 2.9), (-.85, 1.7)], -2.4, 0); q.poly('glass', [(-.5, .35), (.5, .35), (.5, 1.65), (0, 2.2), (-.5, 1.65)], .02); q.ring(WH, [(-.58, .27), (.58, .27), (.58, 1.7), (0, 2.32), (-.58, 1.7)], [(-.5, .35), (.5, .35), (.5, 1.65), (0, 2.2), (-.5, 1.65)], 0, .07); q.box(WH, -.03, .03, .3, 2.1, .02, .06)
        q.add('roof3', [(-1.1, 1.5, .35), (0, 3.05, .35), (1.1, 1.5, .35), (-1.1, 1.5, -2.6), (0, 3.05, -2.6), (1.1, 1.5, -2.6)], [(0, 1, 4, 3), (1, 2, 5, 4)])
def kalvinB(p, W, H, r):
    """Courtyard side of the shopping row: brick piers, cream plaster, dark timber brackets under the eaves, cross-braced white shop windows."""
    k = 'pl:#e6d8b4'; e = 'brickR'
    if W < 2.6: wallp(p, e, W, -.1, H, []); return
    n = max(1, round(W / 4.3)); w = W / n; ops = []
    for i in range(n): x = (i + .5) * w; ops += [O(x, .06 if i % 3 == 1 else 1.0, 3.7, w - 1.35, .0 if i % 2 else .5, depth=.25), O(x, 5.7, 7.6, min(2, w - 1.7), depth=.2)]
    wallp(p, k, W, -.1, H, ops)
    for j, o in enumerate(ops):
        if j % 2: cas(p, o, WH, .2, .66, 3, r)
        else:
            shopf(p, o, WH, r, door=o.y0 < .5, lit=True); z = -.16
            if o.y0 > .5: p.box('concrete', o.x - o.w / 2 - .05, o.x + o.w / 2 + .05, 0, 1.0, 0, .1); [p.tube(WH, [(o.x, 2.7, z), (o.x + s * o.w * .46, 3.6 - o.arch * .8, z)], .035, 4) for s in (-1, 1)]
            if (j // 2) % 2 == 0: p.box('c:#6d1f2a', o.x - w / 2 + .4, o.x + w / 2 - .4, 4.05, 4.6, 0, .28)
    for i in range(n + 1): x = i * w; a, b = max(0, x - .45), min(W, x + .45); p.box(e, a, b, -.1, 6.2, 0, .3); p.box('curb', a - .04, b + .04, 6.2, 6.42, 0, .36); struts(p, min(max(x, .3), W - .3), 6.4, H - .05)
    p.box('timber', 0, W, H - .22, H, 0, 1.15); pointed(p, W, H)
def rendezveny(p, W, H, r):
    """North wing with the function hall: pale classicist front of two storeys, paired windows, brown-red gate."""
    k, t = 'pl:#d9d2c6', 'pl:#ebe6db'; n = max(1, round(W / 3.3)); w = W / n; g = round(n * .68); g = g if n > 6 else -1; lo = [O((i + .5) * w, .06 if i == g else 1.25, 4.1 if i == g else 3.7, 2.4 if i == g else 1.35, depth=.3) for i in range(n)]; up = [O((i + .5) * w, 5.9, 8.0, 1.2) for i in range(n)]
    wallp(p, k, W, -.1, H, lo + up); rust(p, k, 0, W, .8, 4.6, lo, .5, .04); band(p, t, 0, W, 4.75, .3, .16); band(p, t, 0, W, 5.45, .16, .1); plinth(p, 'curb', 0, W, lo, .75, .08); cornice(p, t, 0, W, H - .7, .7, .5, dent=.35)
    for i, o in enumerate(lo): (gate(p, o, 'c:#5e2620') if i == g else cas(p, o, 'c:#6b2f27', .24, .68, 2, r)); trim(p, t, o, .16, .07)
    for i, o in enumerate(up): cas(p, o, 'c:#6b2f27', .22, .68, 2, r); trim(p, t, o, .14, .06); p.run(t, o.x - .85, o.x + .85, [(0, 8.25), (.2, 8.32), (.22, 8.4), (0, 8.43)])
    if g > 0: letters(p, 'CENTRUM RENDEZVÉNYTEREM', (g + .5) * w, 4.27, .1, .34, 'black')
def varoshaza(p, W, H, r):
    """New town hall: brick piers through all floors, pale bands, tall blue-grey windows above; stairs and a fan canopy at the entrance."""
    k, e = 'pl:#ddd2b8', 'brickR'
    if W < 2.6: wallp(p, e, W, -.1, H, []); return
    n = max(1, round(W / 3.9)); w = W / n; ops = []; en = W > 27
    for i in range(n): x = (i + .5) * w; ops += [O(x, .9, 2.6, w - 1.3, depth=.3), O(x, 4.3, 5.9, w - 1.3, depth=.3), O(x, 7.3, H - 1.5, w - 1.5, .5, depth=.4)]
    wallp(p, k, W, -.1, H, ops)
    for j, o in enumerate(ops):
        if j % 3 < 2: cas(p, o, 'c:#5a4a3f', .3, 0, 3, r)
        else: q = o.path(); p.poly('glassL', q, -.36); p.ring('c:#8ba0ab', q, O(o.x, o.y0 + .1, o.y1 - .1, o.w - .2, .45).path(), -.38, -.26); [p.box('c:#8ba0ab', o.x - o.w / 2, o.x + o.w / 2, y, y + .08, -.36, -.28) for y in (8.8, 10.3, 11.8) if y < o.y1 - .5]; p.box('c:#8ba0ab', o.x - .04, o.x + .04, o.y0, o.y1, -.36, -.28)
    for i in range(n + 1): a, b = max(0, i * w - .4), min(W, i * w + .4); p.box(e, a, b, -.1, H - .8, 0, .35); p.box('concrete', a - .05, b + .05, H - .8, H - .6, 0, .42)
    cornice(p, 'pl:#cbbd9f', 0, W, H - .6, .6, .6)
    if en:
        c = W / 2; [p.box('brickR', c - 5, c + 5, 0, .16 * (6 - i), .36, .36 + .42 * (i + 1)) for i in range(6)]
        for s in (-1, 1): p.tube('greenPaint', [(c + s * 4.9, 1.9, .4), (c + s * 4.9, 1.0, 3.0)], .035, 6); [p.at(c + s * 4.9, 0, .5 + j * 1.2).cyl('greenPaint', .025, .025, 1.7 - j * .38, 6) for j in range(3)]
        fan = [(math.cos(PI * i / 12) * 4.2, math.sin(PI * i / 12) * 1.3) for i in range(13)]; p.add('c:#d8c98c', [(c + x, 3.6 + y * .75, .4) for x, y in fan] + [(c + x * .98, 3.4 + y * .45, 3.1) for x, y in fan], [(i, i + 1, 14 + i, 13 + i) for i in range(12)]); [p.tube('greenPaint', [(c + fan[i][0], 3.6 + fan[i][1] * .75, .4), (c + fan[i][0] * .98, 3.4 + fan[i][1] * .45, 3.1)], .03, 5) for i in range(0, 13, 2)]
        letters(p, 'ÚJ VÁROSHÁZA', c, 3.05, .37, .42, 'c:#3a5a48'); p.box('c:#2f3a36', c - 1.6, c + 1.6, 1.0, 2.95, .02, .3)
def zenblokk(p, W, H, r):
    """Yellow-beige block with horizontal grooves and square white windows."""
    k = 'pl:#d9c083@.3'
    if W < 2.2: wallp(p, k, W, -.1, H, []); return
    n = max(1, round(W / 3.4)); w = W / n; ops = [O((i + .5) * w, y, y + (1.55 if j < 4 else .75), 1.25) for i in range(n) for j, y in enumerate((1.5, 4.6, 7.6, 10.5, 13.4))]; wallp(p, k, W, -.1, H, ops); [cas(p, o, WH, .16, 0, 2, r) for o in ops]; [p.box('pl:#9c8350', 0, W, y, y + .06, 0, .012, back=False) for y in (1.2, 2.3, 3.4, 4.4, 5.5, 6.6, 7.5)]; band(p, 'pl:#cbb06f', 0, W, 9.7, .3, .18); band(p, 'pl:#cbb06f', 0, W, 12.7, .25, .16); cornice(p, 'pl:#cbb06f', 0, W, H - .5, .5, .55); plinth(p, 'curb', 0, W, [], .9, .08); pipe(p, .3, H - .5)
def kodaly(p, W, H, r):
    """Ornate ochre palace of the music school: rusticated arches below, tall arched windows between half columns above."""
    k, t = 'pl:#c79a55@.6', 'pl:#d8b87e@.55'
    if W < 2.6: wallp(p, k, W, -.1, H, []); return
    n = max(1, round(W / 3.5)); w = W / n; g = 5.2; m = n > 6; lo = [O((i + .5) * w, .1 if i == n // 2 else 1.1, 4.1, 1.7, .85, depth=.4) for i in range(n)]; up = [O((i + .5) * w, 6.7, 10.6, 1.5, .75, depth=.32) for i in range(n)]; at = [O((i + .5) * w, 12.1, 13.3, 1.1) for i in range(n)]
    wallp(p, k, W, -.1, H, lo + up + at); rust(p, k, 0, W, .8, g - .2, lo, .5, .06)
    for i, o in enumerate(lo): (gate(p, o) if o.y0 < .5 else cas(p, o, 'c:#4a3326', .36, .66, 2, r)); vous(p, t, o, .4, .08)
    for o in up: cas(p, o, 'c:#4a3326', .3, .62, 2, r); trim(p, t, o, .16, .08); ped(p, t, o.x, o.y1 + .28, 1.0, .35, .26)
    for o in at: cas(p, o, 'c:#4a3326', .22, 0, 2, r); trim(p, t, o, .12, .05)
    band(p, t, 0, W, g, .35, .22); band(p, t, 0, W, 11.4, .3, .2); cornice(p, t, 0, W, H - .95, .95, .8, .8, .3); plinth(p, 'curb', 0, W, lo, .8, .1)
    from houses import pil
    [pil(p, t, min(max(i * w, .3), W - .3), .5, g + .35, 11.4, .16) for i in range(n + 1)]
    if m: ped(p, t, W / 2, H - .1, min(7, W / 4), 2.2, .5)
def greybrick(p, W, H, r):
    """Grey-brown clinker block of the thirties with short iron balconies; shops on the ground floor."""
    k = 'brickK'
    if W < 2.4: wallp(p, k, W, -.1, H, []); return
    n = max(1, round(W / 3.6)); w = W / n; g = 4.2; lo = [O((i + .5) * w, .06, 3.3, w - .8, depth=.3) for i in range(n)]; up = [O((i + .5) * w, g + .9 + j * 3.05, g + 2.5 + j * 3.05, 1.7) for i in range(n) for j in range(4)]; wallp(p, 'concrete', W, -.1, g, lo); wallp(p, k, W, g, H, up); [shopf(p, o, 'c:#3a2a22', r, door=i % 2 == 0, lit=True) for i, o in enumerate(lo)]
    for q, o in enumerate(up):
        cas(p, o, WH, .16, 0, 3, r); p.box('concrete', o.x - 1, o.x + 1, o.y0 - .1, o.y0, 0, .1)
        if (q // 4) % 3 == 1: y = o.y0 - .8; p.box('concrete', o.x - 1.5, o.x + 1.5, y - .14, y, 0, 1.05); irail(p, o.x - 1.45, o.x + 1.45, y, 1.0, 1.0, .95, 'iron', False)
    band(p, 'concrete', 0, W, g - .15, .25, .14); p.box('concrete', 0, W, H - .3, H, 0, .5)

# ---------------------------------------------------------------- Hal köz
def halhaz(p, W, H, r):
    """Grey historic house: arched doors below, windows with small gables above."""
    k, t = 'pl:#c3c1bd', 'pl:#e4e2dc'; n = max(1, round(W / 3.1)); w = W / n
    if W < 2.4: wallp(p, k, W, -.1, H, []); return
    lo = [O((i + .5) * w, .06 if i % 2 == 0 else .8, 3.4, 1.6, .8, depth=.3) for i in range(n)]; up = [O((i + .5) * w, 5.5, 7.5, 1.1) for i in range(n)]; wallp(p, k, W, -.1, H, lo + up); rust(p, k, 0, W, .6, 4.1, lo, .48, .035)
    for i, o in enumerate(lo): shopf(p, o, 'c:#2a2d2e', r, door=o.y0 < .5, lit=True); vous(p, t, o, .26, .05)
    for o in up: cas(p, o, 'c:#4d3a2e', .22, .66, 2, r); trim(p, t, o, .14, .06); ped(p, t, o.x, 7.75, .85, .32, .22)
    band(p, t, 0, W, 4.4, .28, .15); cornice(p, t, 0, W, H - .7, .7, .5, .7); plinth(p, 'curb', 0, W, lo, .5, .06)
def simonffy(p, W, H, r):
    """Corner palaces of Simonffy utca: ochre stone courses with dark arched shops, grey-brown clinker above with ochre dressings."""
    k, t, e = 'pl:#dfa65c@.45', 'pl:#e8bd78@.4', 'brickP'
    if W < 2.6: wallp(p, k, W, -.1, H, []); return
    n = max(1, round(W / 3.5)); w = W / n; g = 5.6; lo = [O((i + .5) * w, .06, 4.5, 2.35, 1.17, depth=.35) for i in range(n)]; u1 = [O((i + .5) * w, 7.1, 9.6, 1.45, .4) for i in range(n)]; u2 = [O((i + .5) * w, 12.1, 14.4, 1.25) for i in range(n)]
    wallp(p, k, W, -.1, g, lo); wallp(p, e, W, g, H, u1 + u2); rust(p, k, 0, W, .7, g - .2, lo, .45, .05)
    for i, o in enumerate(lo): shopf(p, o, 'c:#181a1b', r, door=i % 2 == 1, lit=True); vous(p, k, o, .34, .08)
    for i, o in enumerate(u1):
        cas(p, o, 'c:#efe9da', .26, .66, 2, r); trim(p, t, o, .2, .1); ped(p, t, o.x, o.y1 + .3, 1.05, .45, .28, seg=i % 2 == 0)
        if i % 4 == 2: balcony(p, t, o.x - 1.4, o.x + 1.4, 6.6, 1.0, True, 2)
        else: p.box(t, o.x - .95, o.x + .95, 6.2, 6.95, 0, .12)
    for o in u2: cas(p, o, 'c:#efe9da', .24, .66, 2, r); trim(p, t, o, .18, .08)
    band(p, t, 0, W, g - .1, .4, .22); band(p, t, 0, W, 11.0, .35, .18); cornice(p, t, 0, W, H - 1.1, 1.1, .85, .8, .3); quoins(p, t, 0, g + .3, H - 1.1); quoins(p, t, W, g + .3, H - 1.1, -1); plinth(p, 'curb', 0, W, lo, .6, .09); pipe(p, .2, H - 1)
def dome(p, y, s=1):
    """Black ribbed onion dome with a lantern."""
    q = p.at(0, y, 0, s=s); q.lathe('pl:#e8dcc0@.5', [(2.5, -1.2), (2.5, .5), (2.75, .6), (2.75, .9), (2.4, .95)], 16); prof = [(2.35, .9), (2.6, 1.6), (2.65, 2.4), (2.35, 3.3), (1.75, 4.0), (1.0, 4.5), (.75, 4.7)]; q.lathe('slate', prof, 24); [q.at(ry=2 * PI * i / 12).tube('black', [(0, b, a + .02) for a, b in prof], .06, 5) for i in range(12)]; q.lathe('slate', [(.8, 4.7), (.95, 4.8), (.7, 4.95), (.62, 5.9), (.95, 6.05), (.8, 6.3), (.35, 6.8), (.12, 7.3), (.05, 8.8), (0, 8.85)], 14); q.at(0, 7.6, 0).ball('gold', .16, 10, 8)
def bay(p, H):
    """Polygonal oriel on the corner, resting on a carved foot."""
    t, k = 'pl:#e8bd78@.4', 'pl:#dfa65c@.45'; n = 8; p = p.at(ry=PI / 8); p.lathe('verdigris', [(.3, 4.6), (1.0, 5.2), (1.75, 5.9), (1.9, 6.1)], n); p.lathe(k, [(1.8, 6.1), (1.8, H - 1.2), (2.1, H - 1), (2.2, H - .6), (1.8, H - .5)], n); c = 1.8 * math.cos(PI / 8)
    for i in range(n):
        q = p.at(ry=2 * PI * i / n + PI / 8).at(0, 0, c)
        for y in (7.0, 12.0): o = O(0, y, y + 2.5, .75, .2); q.poly('glass', o.path(), .02); q.ring(t, o.path(.12), o.path(), 0, .1); q.box('c:#efe9da', -.03, .03, y, y + 2.45, .02, .07)
        q.box(t, -.7, .7, 10.4, 10.8, 0, .14)
def halkoz(p, W, H, r):
    """Halköz üzletház: limestone slabs below, cream plaster above, louvred corner bays, glass and steel canopy."""
    k = 'pl:#ece4cd@.25'; n = max(1, round(W / 4.6)); w = W / n; g = 4.4; lo = [O((i + .5) * w, .06, 3.5, w - 1.2, depth=.35) for i in range(n)]; up = [O((i + .5) * w + s * .9, g + .9 + j * 3.2, g + 2.9 + j * 3.2, .8) for i in range(1, n - 1) for j in range(3) for s in (-1, 1)]; wallp(p, 'stoneF', W, -.1, g, lo); wallp(p, k, W, g, H, up)
    for i, o in enumerate(lo):
        if i % 4 == 3: p.box('louvreG', o.x - o.w / 2, o.x + o.w / 2, 0, 3.5, -.32, -.26); [p.box('zinc', o.x - o.w / 2, o.x + o.w / 2, y * .22, y * .22 + .06, -.26, -.2, back=False) for y in range(1, 16)]
        else: shopf(p, o, DK, r, door=i % 2 == 0, lit=True)
    for o in up: cas(p, o, 'c:#3f474b', .18, 0, 1, r); p.box('zinc', o.x - .45, o.x + .45, o.y0 - .06, o.y0, 0, .08)
    for a, b in ((0, w), (W - w, W)): grid(p, a, b, g + .3, H - .3, 1.2, 1.55, .5, r=r); [p.box('m:#9aa2a5', x, x + .07, g + .2, H - .2, .55, .95) for x in [a + .2 + i * .42 for i in range(int((b - a) / .42))]]; [p.box('m:#6d787d', a, b, y, y + .12, 0, .95) for y in (g + .2, g + 3.4, g + 6.6, H - .3)]
    p.box('m:#4c555a', -.5, W + .5, H, H + .22, -.5, 1.5); p.box('zinc', 0, W, g - .08, g + .06, 0, .14)
    if W > 45:
        c = W * .42; p.add('glassL', [(c - 4, 5.0, 0), (c + 4, 5.0, 0), (c + 4, 4.1, 2.9), (c - 4, 4.1, 2.9)], [(0, 1, 2, 3)]); [p.tube('zinc', [(c + x, 5.0, 0), (c + x, 4.08, 2.9)], .04, 5) for x in (-4, -2, 0, 2, 4)]; p.tube('zinc', [(c - 4, 4.08, 2.9), (c + 4, 4.08, 2.9)], .05, 6)
        q = p.at(W - w - .6, 0, .06); [text(q, s, 0, 11.6 - i * .85, 0, .72, 'c:#39424a', 'sans', .05) for i, s in enumerate('HALKÖZ')]
def kigyo(p, W, H, r):
    """Pharmacy house at the start of Széchenyi utca: peach upper floor, orange ground floor with black arched shop fronts."""
    k, t, l = 'pl:#ecc9a6', 'pl:#f0e6d2', 'pl:#dd9c55'; n = max(1, round(W / 3.7)); w = W / n; g = 5.3
    if W < 2.4: wallp(p, k, W, -.1, H, []); return
    lo = [O((i + .5) * w, .06, 4.1, 1.75, .87, depth=.3) for i in range(n)]; up = [O((i + .5) * w, 7.0, 9.4, 1.35) for i in range(n)]; wallp(p, l, W, -.1, g, lo); wallp(p, k, W, g, H, up)
    for i, o in enumerate(lo): shopf(p, o, 'c:#1b1b1a', r, door=i % 3 == 0, lit=True); arc = O(o.x, o.y0, o.y1, o.w, o.arch); p.ring(t, arc.path(.34)[2:], arc.path()[2:], 0, .09, closed=False); p.box(t, o.x - w / 2, o.x - o.w / 2 - .02, 3.0, 3.25, 0, .09); p.box(t, o.x + o.w / 2 + .02, o.x + w / 2, 3.0, 3.25, 0, .09)
    for o in up: cas(p, o, 'c:#1d1d1c', .2, .6, 2, r); trim(p, t, o, .16, .06); p.run(t, o.x - .95, o.x + .95, [(0, 10.0), (.18, 10.07), (.2, 10.16), (0, 10.2)])
    band(p, t, 0, W, g - .05, .3, .15); cornice(p, t, 0, W, H - .8, .8, .65); quoins(p, t, 0, g + .3, H - .8); quoins(p, t, W, g + .3, H - .8, -1); plinth(p, 'curb', 0, W, lo, .9, .06)
    if 15 < W < 24: text(p, 'KÍGYÓ PATIKA', lo[0].x, 4.62, .1, .26, 'black', 'sans'); p.box('c:#2f6b4a', lo[0].x - .7, lo[0].x + .7, 3.05, 3.4, -.05, .03); text(p, 'PATIKA', lo[0].x, 3.12, .035, .22, 'signW', 'sans', .005)

MALL = {135802973: forum, 121177949: plaza, 445512691: nagypiac}
OWN = {'kalvinB': kalvinB, 'rendezveny': rendezveny, 'varoshaza': varoshaza, 'zenblokk': zenblokk, 'kodaly': kodaly, 'greybrick': greybrick, 'halhaz': halhaz, 'simonffy': simonffy, 'halkoz': halkoz, 'kigyo': kigyo}
ALL = {186465879: 'varoshaza', 458592664: 'zenblokk', 486975920: 'kodaly', 486980111: 'greybrick', 486144742: 'halhaz', 312722615: 'simonffy', 312722626: 'simonffy', 486171960: 'halkoz', 312176642: 'kigyo'}
NEAR = [(-100, -245, 62), (120, 190, 60), (205, 60, 45), (200, 160, 40), (225, 25, 40), (275, 55, 45)] # full detail also round these spots: x, y, radius
CORNER = {312722615: (15, -212), 312722626: (17, -220)}
def street(x, y):
    """Fronts on the pedestrian part of Csapó utca: its ground floors are shops throughout (see the photographs in docs/ASSETS.md). Which shop is where is known only for the named ones."""
    return min(segdist(x, y, (92, -62), (239, 2))[0], segdist(x, y, (239, 2), (335, 78))[0]) < 17
def pick(i, fn, x, y):
    """The shopping row on Kálvin tér shows a different face on each side."""
    return fn if i != 304275917 else 'rendezveny' if y > 153 and x < 152 else 'kalvinB' if x > 112 else fn

# ---------------------------------------------------------------- shop signs
SIGN = [('c:#20342c', 'signW'), ('c:#5a1f22', 'signW'), ('c:#1f2f4a', 'signW'), ('c:#262626', 'signY'), ('c:#6b5836', 'signW'), ('c:#ece6d6', 'black'), ('c:#8a4a22', 'signW')]
def signs(city, polys):
    """Every shop, café and bank that OSM knows, put on the nearest open frontage: {building: {edge: [(metres along it, name)]}}."""
    out = {}
    for x, y, n, k in city['pois']:
        if k == 'stop' or any(b['id'] in MALL and inside(x, y, p) for b, p in zip(city['buildings'], polys)): continue
        best = None
        for bi, p in enumerate(polys):
            if min(abs(x - v[0]) + abs(y - v[1]) for v in p) > 130: continue
            for i, a in enumerate(p):
                c = p[(i + 1) % len(p)]; L = math.dist(a, c)
                if L < 3: continue
                d, t = segdist(x, y, a, c); m = lerp(a, c, t); q = off(a, c, t * L, -1)
                if d < 14 and (best is None or d < best[0]) and not any(inside(*q, o) for o in polys): best = (d, bi, i, min(max(t * L, 1.3), L - 1.3))
        if best:
            l = out.setdefault(best[1], {}).setdefault(best[2], [])
            if all(abs(best[3] - o[0]) > 2.4 for o in l): l.append((best[3], n))
    return out
def blade(p, x, name, r, y=3.55):
    """Sign standing out from the wall on an iron bracket."""
    k, t = SIGN[sum(map(ord, name)) % len(SIGN)]; W = min(1.7, max(.8, .13 * len(name))); q = p.at(x, 0, W + .3, ry=PI / 2); q.box(k, 0, W, y, y + .5, -.035, .035); q.tube('iron', [(-.05, y + .62, 0), (W + .3, y + .62, 0)], .02, 5); [q.box('iron', e - .01, e + .01, y + .48, y + .62, -.01, .01) for e in (.15, W - .15)]; s = min(.3, W * .9 / len(name) / .6)
    text(q, name, W / 2, y + .25 - s * .36, .037, s, t, 'sans', .004); text(q.at(W / 2, 0, 0, ry=PI), name, 0, y + .25 - s * .36, .037, s, t, 'sans', .004)
def fascia(p, x, w, y, name):
    k, t = SIGN[sum(map(ord, name)) % len(SIGN)]; p.cham(k, x - w / 2, x + w / 2, y, y + .62, 0, .16, .02); s = min(.4, w * .88 / len(name) / .6); text(p, name, x, y + .31 - s * .36, .165, s, t, 'sans', .012)

# ---------------------------------------------------------------- Hal köz square
def halkoz_ter(p, city, mk):
    """Shallow stone fountain with thin arched jets and a bronze lattice boat on a cushion-shaped stone; café terraces round it.
    Position of basin and sculpture: OSM. The shapes were modelled by eye, there is no freely licensed picture of the square."""
    from places import Water, Leaves
    c = (-108, -241); g = p.at(c[0], 0, -c[1], ry=math.atan2(.349, .937)); slab, e = 'granite', 'settW'
    g.box('settW', -5.4, 5.4, 0, .03, -7, 7); g.add('waterG', [(-5.2, .07, 6.8), (5.2, .07, 6.8), (5.2, .07, -6.8), (-5.2, .07, -6.8)], [(0, 1, 2, 3)])
    for x0, x1, z0, z1 in ((-5.7, 5.7, 6.8, 7.2), (-5.7, 5.7, -7.2, -6.8), (-5.7, -5.2, -6.8, 6.8), (5.2, 5.7, -6.8, 6.8)): g.box(slab, x0, x1, 0, .12, z0, z1)
    for x0, x1, z0, z1, h in ((-3.6, 3.4, -4.6, -.7, .2), (-3.0, 4.0, -.4, 3.2, .14), (-1.8, 2.4, -4.0, -1.4, .3), (-4.4, .2, 3.5, 6.2, .14)): g.box(slab, x0, x1, .02, h, z0, z1)
    s = p.at(-106, 0, 244, ry=.45); prof = [(1.0, .26), (1.32, .4), (1.45, .68), (1.38, 1.0), (1.1, 1.24), (.6, 1.34), (0, 1.36)]; s.at(s=(1.25, 1, .85)).lathe('stoneC', prof, 28); s.at(0, .8, 0, s=(1.28, 1, .88)).at(rx=PI / 2).torus('stoneC', 1.42, .07, 32, 6)
    n, m = 30, 7; P_ = lambda u, v: (u * 2.75, 1.36 + .34 * abs(u) ** 2 + .42 * v * v * (1 - .7 * u * u), v * 1.2 * math.sqrt(max(0, 1 - abs(u) ** 2.2)))
    for q in range(-8, 9):
        for sgn in (-1, 1): pts = [P_(u, v) for u, v in ((-1 + 2 * i / n, sgn * (q / 8 * 1.4 + (-1 + 2 * i / n) * 1.3)) for i in range(n + 1)) if abs(v) <= 1]; s.tube('bronze', pts, .045, 5) if len(pts) > 1 else None
    for v in (-1, 1): s.tube('bronze', [P_(-1 + 2 * i / n, v) for i in range(n + 1)], .06, 6)
    s.tube('bronze', [P_(-1 + 2 * i / n, 0) for i in range(n + 1)], .07, 6); w = Water(g, 7)
    for i in range(4): z = -5.6 + i * 3.6; w.jet(-5.0, .12, z, 2.9 * .9, 6.4, .5, 12, .022, .1); w.jet(5.0, .12, z + 1.2, -2.7, 6.1, -.4, 12, .022, .1)
    for i in range(7): w.jet(-3 + i, .2, 4.9, .3, 2.6, .5, 4, .014, .1)
    it = []; put = lambda k, x, y, a=0: it.append((k, T(x, 0, -y, ry=a)))
    U = random.Random(3)
    def terrace(a, b, n, d, k):
        for i in range(n):
            q = off(a, b, math.dist(a, b) * (i + .5) / n, -d); put(k, *q, .35)
            for j in range(2):
                x, y = off(a, b, math.dist(a, b) * (i + .5) / n + (j * 2 - 1) * 1.1, -d - .2); put('Kávézóasztal', x, y)
                for e in range(3): t = e * 2.09 + j + i; put('Fonott szék', x + math.sin(t) * .66, y - math.cos(t) * .66, t)
    terrace((-99.5, -207.5), (-97, -214.5), 1, 2.2, 'Fehér napernyő')
    terrace((-80, -247), (-91, -217), 5, 2.6, 'Sárga napernyő'); terrace((-124, -247), (-128, -237), 2, 2.4, 'Fehér napernyő')
    A, B = (-62, -247.5), (5, -221); L = math.dist(A, B); m = 11 # coloured umbrellas over Simonffy utca, a summer decoration
    for i in range(m):
        q = lerp(A, B, (i + .5) / m); f = p.at(frame(off(A, B, L * (i + .5) / m, 4.6), off(A, B, L * (i + .5) / m, -4.6))); W = 9.2; f.tube('black', [(0, 7.0, 0), (W / 2, 6.75, 0), (W, 7.0, 0)], .008, 4)
        for j in range(3): x, y = off(A, B, L * (i + .5) / m + U.uniform(-.7, .7), (j - 1) * 2.4); it.append((f'Esernyő {(i * 2 + j * 3) % 5}', T(x, 5.95 + U.uniform(-.15, .15), -y, ry=U.random() * 3, rx=U.uniform(-.2, .2))))
    return it
def umbrella(k):
    p = P(); n = 8; rim = [(math.cos(2 * PI * i / n) * .62, 0, math.sin(2 * PI * i / n) * .62) for i in range(n)]; mid = [(math.cos(2 * PI * i / n) * .36, .2, math.sin(2 * PI * i / n) * .36) for i in range(n)]
    p.add(k, [(0, .3, 0)] + mid + rim, [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)] + [(1 + i, 1 + (i + 1) % n, 1 + n + (i + 1) % n, 1 + n + i) for i in range(n)]); p.at(0, -.5, 0).cyl('black', .012, .012, .85, 5); p.tube('black', [(0, -.5, 0), (.03, -.57, 0), (.08, -.56, 0), (.09, -.5, 0)], .012, 4); return p.g
def canopy():
    """Folded triangular shelter of the Csapó utca pedestrian zone with a bench on a concrete block."""
    p = P(); a, b, c, d = (-2.6, 3.5, -1.3), (2.6, 3.0, -1.3), (2.6, 3.7, 1.3), (-2.6, 2.9, 1.3); m = (0, 2.75, 0)
    for u, v in ((a, b), (b, c), (c, d), (d, a)): p.add('tentW', [u, v, m], [(0, 1, 2)]); p.tube('m:#33383b', [u, v], .05, 6); p.tube('m:#33383b', [u, m], .035, 5)
    for x in (-1.9, 1.9): p.tube('m:#33383b', [(x, 0, -.5), (x * 1.3, 3.2, -1.2)], .06, 6); p.tube('m:#33383b', [(x, 0, -.5), (x * 1.3, 3.1, 1.2)], .05, 6)
    p.cham('concrete', -2.2, 2.2, 0, .42, -.75, -.25, .03); [p.box('wood', -2.1, 2.1, .42, .47, z, z + .12) for z in (-.74, -.59, -.44)]; return p.g
def build(city, roofs, mats, mk):
    p = P(); it = halkoz_ter(p, city, mk); obj('Hal köz szökőkút', p.g.mesh('Hal köz szökőkút', mats), c='Szobrok')
    from places import wicker
    pr = {f'Esernyő {i}': umbrella(k) for i, k in enumerate(('c:#c8322d', 'c:#1f5fb4', 'c:#e58a1f', 'c:#2f8a4a', 'c:#e2c02a'))}
    for n, k in (('Fehér napernyő', 'tentW'), ('Sárga napernyő', 'c:#dcc88a')):
        pa = P(); pa.lathe('zinc', [(.32, 0), (.32, .07), (.05, .1), (.03, .14), (.03, 2.75)], 12); s4 = [(-1.45, -1.45), (1.45, -1.45), (1.45, 1.45), (-1.45, 1.45)]; pa.add(k, [(0, 2.95, 0)] + [(x, 2.4, z) for x, z in s4] + [(x, 2.2, z) for x, z in s4], [(0, 1 + (i + 1) % 4, 1 + i) for i in range(4)] + [(1 + i, 1 + (i + 1) % 4, 5 + (i + 1) % 4, 5 + i) for i in range(4)]); pr[n] = pa.g
    ta = P(); ta.lathe('black', [(.24, 0), (.24, .02), (.04, .05), (.03, .71)], 14); ta.cyl('wood', .38, .38, .03, 24, .71); pr['Kávézóasztal'] = ta.g; pr['Fonott szék'] = wicker()
    pr = {'Hal köz ' + k: g for k, g in pr.items()}; it = [('Hal köz ' + k, M) for k, M in it]; hang = [q for q in it if 'Esernyő' in q[0]]; mk({k: pr[k] for k in {q[0] for q in hang}}, hang, I, 'Díszek'); rest = [q for q in it if 'Esernyő' not in q[0]]; mk({k: pr[k] for k in {q[0] for q in rest}}, rest, I, 'Utcabútorok')
    line = [(131, -44.2), (145, -38.2), (159, -32.2), (173, -26.3), (187, -20.4), (201, -14.4)]; mk({'Csapó utcai árnyékoló': canopy()}, [('Csapó utcai árnyékoló', T(x, 0, -y, ry=math.atan2(.4, .917))) for x, y in line], I, 'Utcabútorok')
