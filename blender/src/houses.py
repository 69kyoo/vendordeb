"""Buildings. Footprints from OSM; the frontages round the square are modelled bay by bay after licensed photographs,
everything else gets a parametric facade (an approximation)."""
import random, bpy
from lib import *
from church import acanthus, garland, shell
TEXTS = []
def text(p, s, x, y, z, size, mat, font=None, ex=.02): TEXTS.append((s, p.M @ T(x, y, z), size, mat, font, ex))

# ---------------------------------------------------------------- parts
def cas(p, o, k='c:#f1efe8', d=.24, tr=.68, cols=2, r=None, cur=True):
    """Casement window with transom, glazing and a room or curtains behind."""
    w = o.w / 2; z = -o.get('depth', d); q = o.path(); p.poly('glass', q, z + .02); H = o.y1 - o.y0; t = .065
    if r and cur:
        c = r.random(); zc = z - .12
        if c < .55:
            e = w * (.35 + .5 * r.random())
            for s in (-1, 1): p.box('curtain', *sorted((o.x + s * w, o.x + s * (w - e * .8))), o.y0, o.y1, zc, zc + .01)
        elif c < .8: p.box('curtain', o.x - w, o.x + w, o.y0 + (H * r.random() * .7), o.y1, zc, zc + .01)
    p.box('room', o.x - w - .1, o.x + w + .1, o.y0 - .1, o.y1 + .1, z - .72, z - .7); niche(p, o.x - w - .1, o.x + w + .1, o.y0 - .1, o.y1 + .1, z - .72, z)
    p.ring(k, q, O(o.x, o.y0 + t + .02, o.y1 - t, o.w - 2 * t, max(0, o.arch - t * .6)).path(), z - .02, z + .07)
    ty = o.y0 + H * tr if tr else o.y1; hx = lambda x: o.y1 if not o.arch else o.y1 - o.arch + o.arch * math.sqrt(max(0, 1 - (x / w) ** 2))
    for i in range(1, cols): x = -w + 2 * w * i / cols; p.box(k, o.x + x - .045, o.x + x + .045, o.y0, hx(x), z, z + .09)
    if tr: p.box(k, o.x - w, o.x + w, ty - .05, ty + .05, z, z + .1)
    if cols == 2 and H > 1.7:
        for s in (-1, 1): p.box(k, *sorted((o.x + s * .045, o.x + s * w)), o.y0 + (ty - o.y0) * .52 - .015, o.y0 + (ty - o.y0) * .52 + .015, z, z + .05)
def trim(p, k, o, g=.16, z=.07, sill=True, sg=.1):
    p.ring(k, o.path(g, 0), o.path(), -.02, z); p.ring(k, o.path(g + .035, 0), o.path(g - .05, 0), -.01, z + .03, inside=True)
    if sill: p.run(k, o.x - o.w / 2 - g - sg, o.x + o.w / 2 + g + sg, [(0, o.y0 - .16), (.09, o.y0 - .13), (.17, o.y0 - .07), (.19, o.y0 - .04), (.19, o.y0), (-.05, o.y0 + .02)])
def ped(p, k, x, y, w, rise=.4, z=.28, seg=False):
    p.run(k, x - w, x + w, [(0, y), (.08, y + .01), (.1, y + .05), (z * .85, y + .09), (z, y + .13), (z, y + .18), (0, y + .2)])
    if seg: a = O(x, y, y + .2 + rise, 2 * w, rise).path()[2:]; p.prism(k, a, 0, .08); b = O(x, y, y + .32 + rise, 2 * w + .1, rise).path()[2:]; p.ring(k, b, a, 0, z, closed=False)
    else:
        p.prism(k, [(x - w + .05, y + .18), (x + w - .05, y + .18), (x, y + .18 + rise)], 0, .08); a = math.atan2(rise, w); L = math.hypot(rise, w)
        for s in (-1, 1): p.at(x + s * w / 2, y + .18 + rise / 2, 0, rz=-s * a).run(k, -L / 2 - .02, L / 2 + .02, [(0, 0), (z * .8, .02), (z, .06), (z, .12), (0, .14)])
def cons(p, k, x, y, w=.2, h=.42, z=.3):
    """Scrolled console, top at y."""
    prof = [(0, y - h), (z * .28, y - h * .96), (z * .42, y - h * .82), (z * .36, y - h * .62), (z * .5, y - h * .4), (z * .85, y - h * .26), (z, y - h * .12), (z, y), (0, y)]; p.run(k, x - w / 2, x + w / 2, prof)
def cornice(p, k, x0, x1, y, h=.8, z=.65, br=0, dent=0):
    f = lambda t: y + h * t; p.run(k, x0, x1, [(0, y), (.08, f(.02)), (.1, f(.12)), (.06, f(.16)), (.06, f(.44)), (.14, f(.5)), (.18, f(.58)), (z * .8, f(.62)), (z * .82, f(.8)), (z * .9, f(.86)), (z, f(.96)), (z, f(1)), (-.3, f(1.04))])
    if br: n = max(1, round((x1 - x0) / br)); [cons(p, k, x0 + (i + .5) * (x1 - x0) / n, f(.6), br * .28, h * .44, z * .7) for i in range(n)]
    if dent: n = max(1, round((x1 - x0) / dent)); [p.box(k, x0 + (i + .25) * (x1 - x0) / n, x0 + (i + .75) * (x1 - x0) / n, f(.46), f(.58), 0, .22, back=False) for i in range(n)]
def band(p, k, x0, x1, y, h=.22, z=.12): p.run(k, x0, x1, [(0, y), (z * .6, y + h * .1), (z * .7, y + h * .4), (z, y + h * .55), (z, y + h * .85), (0, y + h)])
def pil(p, k, x, w, y0, y1, z=.14, cap=None):
    p.box(k, x - w / 2, x + w / 2, y0, y1, -.01, z); p.run(k, x - w / 2 - .05, x + w / 2 + .05, [(z, y0), (z + .06, y0 + .02), (z + .06, y0 + .3), (z, y0 + .36)])
    if cap == 'cor':
        q = p.at(x, y1 - .75)
        for n, y, h in ((4, 0, .38), (3, .2, .42)): [acanthus(q.at((i - (n - 1) / 2) * w / n, y, z), k, w / n, h, .12, 5) for i in range(n)]
        for s in (-1, 1): q.at(s * w * .46, .6, z + .1).torus(k, .07, .035, 12, 5)
        p.run(k, x - w * .62, x + w * .62, [(z, y1 - .12), (z + .14, y1 - .1), (z + .16, y1), (0, y1)])
    else: p.run(k, x - w / 2 - .07, x + w / 2 + .07, [(z, y1 - .3), (z + .04, y1 - .27), (z + .04, y1 - .2), (z + .1, y1 - .1), (z + .1, y1), (0, y1)])
def balu(p, k, x0, x1, y, z, h=.85, w=.3, piers=0):
    """Stone balustrade; y = floor, z = centre line."""
    p.box(k, x0, x1, y, y + .1, z - w / 2, z + w / 2); p.run(k, x0, x1, [(z - w / 2, y + h - .12), (z + w / 2 - .03, y + h - .12), (z + w / 2, y + h - .09), (z + w / 2, y + h - .03), (z + w / 2 - .04, y + h), (z - w / 2, y + h)]); n = max(1, round((x1 - x0) / .24)); s = h - .22
    for i in range(n): p.at(x0 + (i + .5) * (x1 - x0) / n, y + .1, z).lathe(k, [(.06, 0), (.06, .06 * s), (.035, .12 * s), (.075, .38 * s), (.07, .48 * s), (.035, .8 * s), (.055, .94 * s), (.055, s)], 8)
    if piers:
        m = max(1, round((x1 - x0) / piers))
        for i in range(m + 1): x = x0 + (x1 - x0) * i / m; p.box(k, x - .2, x + .2, y, y + h + .04, z - w / 2 - .03, z + w / 2 + .03)
def irail(p, x0, x1, y, z, d=0, h=1.0, k='m:#4a5a60', orn=True):
    """Wrought-iron balcony railing; with depth d the sides return to the wall."""
    def side(q, L):
        for yy, t in ((y + h - .02, .025), (y + .08, .014), (y + h - .16, .012)): q.box(k, 0, L, yy - t, yy + t, -t, t)
        n = max(1, round(L / .13))
        for i in range(n + 1): x = L * i / n; q.box(k, x - .008, x + .008, y + .08, y + h, -.008, .008)
        if orn: m = max(1, round(L / .52)); [(q.at((i + .5) * L / m, y + .46, 0).torus(k, .15, .012, 14, 4), q.at((i + .5) * L / m, y + .46, 0).torus(k, .07, .01, 10, 4)) for i in range(m)]
    side(p.at(x0, 0, z), x1 - x0)
    if d: side(p.at(x0, 0, z, ry=PI / 2), d); side(p.at(x1, 0, z, ry=PI / 2), d)
def balcony(p, k, x0, x1, y, d=1.05, stone=False, nc=0, rk='m:#4a5a60'):
    p.run(k, x0 - .05, x1 + .05, [(0, y - .3), (d * .86, y - .24), (d * .9, y - .18), (d, y - .14), (d, y - .02), (0, y)]); n = nc or max(2, round((x1 - x0) / 1.7))
    for i in range(n): cons(p, k, x0 + .25 + (x1 - x0 - .5) * i / (n - 1), y - .24, .24, .75, d * .85)
    if stone: balu(p, k, x0, x1, y, d - .17, .95, .28, piers=x1 - x0); [balu(p.at(x, 0, 0, ry=PI / 2), k, .28 - d, 0, y, 0, .95, .24) for x in (x0 + .12, x1 - .12)]
    else: irail(p, x0 + .04, x1 - .04, y, d - .08, d - .08, k=rk)
def awning(p, k, x0, x1, y, d=1.6, drop=.7, fr='c:#d9d4c8'):
    n = max(1, round((x1 - x0) / 2.6)); pts = [(.05, y), (d * .5, y - drop * .46), (d, y - drop)]
    m = n * 6
    for a, b in zip(pts, pts[1:]): p.add(k, [(x0 + (x1 - x0) * i / m, q[1] - (.02 if i % 6 == 3 else 0), q[0]) for q in (b, a) for i in range(m + 1)], [(i, i + 1, m + 2 + i, m + 1 + i) for i in range(m)])
    v = [(x0 + (x1 - x0) * i / (n * 10), y - drop - e * (.24 + .04 * math.cos(i * 2 * PI / 5)), d + .004) for e in (1, 0) for i in range(n * 10 + 1)]; p.add(k, v, [(i, i + 1, n * 10 + 2 + i, n * 10 + 1 + i) for i in range(n * 10)])
    for s in range(n + 1): x = x0 + (x1 - x0) * s / n; p.tube(fr, [(x, y - .95, .05), (x, y - drop - .03, d - .02)], .014, 5); p.tube(fr, [(x, y - .02, .04), (x, y - drop - .03, d - .02)], .012, 5)
    p.tube(fr, [(x0, y - drop - .01, d - .01), (x1, y - drop - .01, d - .01)], .025, 6); p.box(fr, x0, x1, y - .03, y + .12, 0, .14)
def niche(p, x0, x1, y0, y1, zb, zf, ks=('room',) * 4):
    """Side walls, floor and ceiling behind a window, so that nobody looks into the hollow building at a slant."""
    for k, (a, b) in zip(ks, (((x0, y0), (x0, y1)), ((x1, y1), (x1, y0)), ((x1, y0), (x0, y0)), ((x0, y1), (x1, y1)))): p.add(k, [(*a, zb), (*b, zb), (*b, zf), (*a, zf)], [(0, 1, 2, 3)])
def shopf(p, o, k='c:#2b2f2d', r=None, sign=True, door=False, lit=False):
    """Glazed shopfront with stall riser and fascia."""
    w = o.w / 2; z = -o.get('depth', .25); q = o.path(); p.poly('glass', q, z + .02); p.box('roomLit' if lit else 'room', o.x - w, o.x + w, o.y0, o.y1, z - 2.2, z - 2.15); niche(p, o.x - w, o.x + w, o.y0, o.y1, z - 2.2, z, ('c:#8d857a', 'c:#8d857a', 'c:#6b5a48', 'c:#c9c4b8'))
    if r: [p.box('c:' + r.choice(['#c9b59a', '#7a3b32', '#39556b', '#ddd6c6', '#4c6a4a']), x - .22, x + .22, .35, .35 + r.uniform(.4, 1.5), z - .7 - r.random(), z - .6) for x in [o.x - w + .5 + i * .9 for i in range(int(o.w / .9))]]
    p.ring(k, q, O(o.x, o.y0 + .1, o.y1 - .08, o.w - .16, max(0, o.arch - .05)).path(), z - .03, z + .08); n = max(1, round(o.w / 1.5))
    for i in range(1, n): x = o.x - w + o.w * i / n; p.box(k, x - .035, x + .035, o.y0, o.y1 - o.arch * .3, z, z + .07)
    if not door: p.box(k, o.x - w, o.x + w, o.y0, o.y0 + .42, z - .02, z + .05)
    else: x = o.x - o.w / 2 / max(1, n) if n % 2 == 0 else o.x; p.box(k, o.x - w, o.x + w, o.y0 + 2.25, o.y0 + 2.33, z, z + .07); p.at(x + .12, 1.05, z + .1).cyl('brass', .012, .012, .35, 6)
def gate(p, o, k='door'):
    w = o.w / 2; z = -.35; sp = o.y1 - o.arch; p.poly(k, o.path(), z)
    for s in (-1, 1):
        for y0, y1 in ((.1, .3), (.36, .66), (.72, .97)): a, b = sorted((o.x + s * .1, o.x + s * (w - .1))); p.cham(k, a, b, o.y0 + (sp - o.y0) * y0, o.y0 + (sp - o.y0) * y1, z, z + .06, .03)
    p.box(k, o.x - .05, o.x + .05, o.y0, sp, z, z + .1); p.box(k, o.x - w, o.x + w, sp - .06, sp + .06, z, z + .12)
def vous(p, k, o, g=.42, z=.07, n=9, key=True):
    """Radiating blocks round an arch."""
    r0 = o.w / 2 + .02; R = (r0 * r0 + o.arch ** 2) / (2 * o.arch); cy = o.y1 - R; a0 = math.atan2(o.y1 - o.arch - cy, r0)
    for i in range(n):
        a, b = a0 + (PI - 2 * a0) * i / n + .012, a0 + (PI - 2 * a0) * (i + 1) / n - .012; m = i == n // 2 and key; e = R + g + (.14 if m else 0); p.prism(k, [(o.x + math.cos(t) * q, cy + math.sin(t) * q) for q, t in ((R, a), (e, a), (e, (a + b) / 2), (e, b), (R, b))], 0, z + (.07 if m else 0))
def rust(p, k, x0, x1, y0, y1, ops, h=.42, z=.05, g=.03):
    n = max(1, round((y1 - y0) / h)); h = (y1 - y0) / n
    for i in range(n):
        a, b = y0 + i * h, y0 + (i + 1) * h; cut = []
        for o in ops:
            if b < o.y0 or a > o.y1 + .45: continue
            e = o.w / 2 + .03
            if o.arch and b > o.y1 - o.arch: R = (o.w * o.w / 4 + o.arch ** 2) / (2 * o.arch) + .45; cy = o.y1 + .45 - R; e = math.sqrt(max(0, R * R - (max(a, cy) - cy) ** 2)) + .02
            cut.append((o.x - e, o.x + e))
        x = x0
        for l, r in sorted(cut) + [(x1, x1)]: p.cham(k, x, l, a + g, b, 0, z, .015); x = max(x, r)
def quoins(p, k, x, y0, y1, s=1, h=.4, w=.55, z=.06):
    n = round((y1 - y0) / h)
    for i in range(n): p.cham(k, *sorted((x, x + s * (w if i % 2 else w * .62))), y0 + i * (y1 - y0) / n + .015, y0 + (i + 1) * (y1 - y0) / n, 0, z, .015)
def finial(p, k, x, y, z, s=1):
    q = p.at(x, y, z, s=s); q.box(k, -.24, .24, 0, .5, -.24, .24); q.lathe(k, [(.3, .5), (.3, .56), (.14, .66), (.1, .8), (.2, .95), (.26, 1.15), (.34, 1.2), (.3, 1.3), (.14, 1.42), (.06, 1.6), (0, 1.65)], 16)
def plinth(p, k, x0, x1, ops, h=.55, z=.08):
    x = x0
    for o in sorted((o for o in ops if o.y0 < h), key=lambda o: o.x) + [None]:
        e = o.x - o.w / 2 if o else x1
        if e > x: p.run(k, x, e, [(z, -.15), (z, h - .06), (0, h)])
        if o: x = o.x + o.w / 2
def pipe(p, x, H, k='zinc'):
    p.at(x, 0, .13).cyl(k, .055, .055, H, 8); [p.at(x, y, .13).cyl(k, .068, .068, .05, 8) for y in (1.5, 4, 7, 10, 13) if y < H]
def wallp(p, k, W, y0, y1, ops, **a): panel(p, k, 0, W, y0, y1, ops, .28, **a)

# ---------------------------------------------------------------- frontages round the square
def peach(p, W, H, r):
    k, y, w = 'pl:#ecc06c', 'brickO', 'pl:#ece3cf'; g = H * .49; up = [O(W * u, H * .575, H * .795, 1.12) for u in (.16, .38, .61, .835)]; lo = [O(W * u, .15, 3.75, 2.3, .75, depth=.4) for u in (.17, .5, .83)]
    wallp(p, k, W, -.1, g, lo); wallp(p, y, W, g, H - .9, up); wallp(p, w, W, H - .9, H, [])
    for i, o in enumerate(lo): shopf(p, o, 'c:#3a2a20', r, door=i == 1); vous(p, k, o, .32); text(p, 'Árkád Kávézó', W * .5, 4.35, .06, .62, 'black', 'script') if i == 1 else None
    for o in up:
        cas(p, o, r=r); trim(p, w, o, .2); ped(p, w, o.x, o.y1 + .42, 1.02, .42, .3); [cons(p, w, o.x + s * .86, o.y1 + .42, .16, .55, .22) for s in (-1, 1)]; [pil(p, w, o.x + s * .82, .2, o.y0, o.y1 + .1, .1) for s in (-1, 1)]
        p.box(w, o.x - .95, o.x + .95, g + .25, o.y0 - .16, 0, .1); n = 8; [p.at(o.x - .72 + i * 1.44 / 7, g + .32, .13).lathe(w, [(.05, 0), (.03, .08), (.065, .28), (.03, .5), (.05, .58)], 8) for i in range(n)]
    band(p, w, 0, W, g, .26, .17); quoins(p, w, 0, g + .3, H - .9); quoins(p, w, W, g + .3, H - .9, -1); cornice(p, w, 0, W, H - .85, .85, .62, dent=.3); plinth(p, 'curb', 0, W, lo); pipe(p, .1, H - .6); awning(p, 'cloth', .3, W + 1.5, 3.5, 4.6, 1.0)
    for x in (.35, W * .5, W + 1.4): p.at(x, 0, 4.5).cyl('c:#d9d4c8', .035, .035, 2.5, 8)
def cream(p, W, H, r):
    k, t = 'pl:#ecc9a2', 'pl:#efe4cd'; g = H * .5; up = [O(W * u, H * .575 if i in (0, 3) else H * .53, H * .8, 1.1) for i, u in enumerate((.14, .38, .61, .855))]; lo = [O(W * u, .12 if i == 1 else .7, 3.9, 1.7, .85, depth=.35) for i, u in enumerate((.14, .38, .62, .87))]
    wallp(p, 'pl:#e8bf66', W, -.1, g, lo); wallp(p, k, W, g, H, up); rust(p, 'pl:#e8bf66', 0, W, .6, g - .1, lo, .46, .035)
    for i, o in enumerate(lo): (gate(p, O(o.x, o.y0, o.y1, o.w, o.arch), 'door') if i == 1 else cas(p, o, 'c:#3d2a1e', .35, .72)); vous(p, 'pl:#e8bf66', o, .36, .06)
    for o in up: cas(p, o, r=r); trim(p, t, o, .17, sill=False); p.run(t, o.x - .85, o.x + .85, [(0, o.y1 + .36), (.1, o.y1 + .38), (.26, o.y1 + .48), (.28, o.y1 + .56), (0, o.y1 + .6)]); garland(p, t, o.x - .45, o.x + .45, o.y1 + .33, .05, .1, .03, 5)
    for i in range(5): pil(p, t, W * (.02 + .24 * i), .28, g + .3, H - .8, .06)
    band(p, t, 0, W, g, .28, .16); balcony(p, t, W * .26, W * .7, g + .32, 1.15, True, 3); cornice(p, t, 0, W, H - .8, .8, .6, .6); balu(p, t, .2, W - .2, H + .05, .15, .85, .26, 2.4); plinth(p, 'curb', 0, W, lo, .65); pipe(p, W - .1, H - .5); lantern(p, W * .27, 3.2)
def lantern(p, x, y): p.tube('iron', [(x, y + .5, 0), (x, y + .62, .25), (x, y + .45, .45)], .016, 5, smooth=4); q = p.at(x, y, .45); q.lathe('iron', [(0, .45), (.12, .32), (.13, .28)], 6); q.lathe('lamp', [(.07, 0), (.11, .28)], 6); q.lathe('iron', [(0, -.05), (.07, 0)], 6)
def yellow(p, W, H, r):
    """Former county savings bank: brick wings and a three-bay centre with giant half columns."""
    k, b = 'pl:#e9bc55', 'brickY'; g = H * .355; c0, c1 = W * .262, W * .81; cx = [W * u for u in (.352, .535, .718)]; big = [O(x, H * .425, H * .735, 2.65, True, depth=.45) for x in cx]; sd = [O(W * u, H * .43, H * .575, 1.35) for u in (.115, .905)]; lo = [O(x, .12, 4.6, 2.5, True, depth=.45) for x in cx] + [O(W * u, .7, 4.1, 1.7, True, depth=.4) for u in (.065, .165, .88, .965)]
    q = p.at(0, 0, .55)
    wing = lambda l: [o for o in l if o.x < c0 or o.x > c1]
    for a, e in ((0, c0), (c1, W)): panel(p, k, a, e, -.1, g, wing(lo), .28); panel(p, b, a, e, g, H - 1.6, sd, .28); panel(p, k, a, e, H - 1.6, H - .7, [], .28); rust(p, k, a, e, .6, g - .2, wing(lo), .45); cornice(p, k, a, e, H - 1.5, .85, .6, dent=.32); band(p, k, a, e, g, .3, .18)
    panel(q, k, c0, c1, -.1, g, lo, .4); panel(q, b, c0, c1, g, H - 3.2, big, .4); panel(q, k, c0, c1, H - 3.2, H, [], .4); [p.box(k, x - .001, x + .001, -.1, H, 0, .55) for x in (c0 + .001, c1 - .001)]; rust(q, k, c0, c1, .6, g - .2, lo, .45)
    for o in lo:
        P_ = q if c0 < o.x < c1 else p; mid = abs(o.x - cx[1]) < .1; (gate(P_, o) if mid else cas(P_, o, 'c:#4a3826', .4, .66, 4 if o.w > 2 else 2)); vous(P_, k, o, .45, .1, 11)
        if o.w > 2: lantern(P_, o.x + 1.9, 3.3)
    for o in big:
        z = -.42; cas(q, o, 'c:#4a3b2c', .42, .46, 4); [q.box('c:#4a3b2c', o.x - 1.3, o.x + 1.3, y - .015, y + .015, z, z + .05) for y in (o.y0 + .8, o.y1 - 1.9, o.y1 - 1.3, o.y1 - .7)]; ped(q.at(0, 0, -.32), 'c:#4a3b2c', o.x, o.y0 + 2.4, .7, .25, .12)
        q.ring(k, o.path(.42, 0)[2:], o.path(.05, 0)[2:], 0, .16, closed=False); q.ring(k, o.path(.48, 0)[2:], o.path(.34, 0)[2:], 0, .22, closed=False); [pil(q, k, o.x + s * 1.58, .34, g + 1.0, o.y1 - o.arch + .1, .14) for s in (-1, 1)]; q.prism(k, [(o.x - .14, o.y1 - .02), (o.x + .14, o.y1 - .02), (o.x + .22, o.y1 + .55), (o.x - .22, o.y1 + .55)], 0, .32); balu(q, k, o.x - 1.4, o.x + 1.4, g + .3, .12, .8, .24)
        [q.at(o.x + s * 1.7, o.y1 + .1, .02, rx=PI / 2).cyl(k, .22, .22, .06, 20) for s in (-1, 1)]
    ds = [c0 + .45, (cx[0] + cx[1]) / 2, (cx[1] + cx[2]) / 2, c1 - .45]; y0, y1 = g + .32, H - 2.7
    for x in ds:
        c = q.at(x, 0, .12); c.box(k, -.46, .46, y0, y0 + .85, -.2, .5); prof = [(.36, y0 + .85), (.4, y0 + .93), (.36, y0 + 1.02), (.32, y0 + 1.08)]; c.lathe(k, prof, 20); n = 16; h0, h1 = y0 + 1.08, y1 - .8
        c.add(k, [(math.sin(a) * R, y, math.cos(a) * R) for y, R0 in ((h0, .31), (h0 + (h1 - h0) * .4, .305), (h1, .265)) for i in range(n * 4) for a in [2 * PI * i / (n * 4)] for R in [R0 * (1 - .07 * (i % 4 != 0) - .03 * (i % 4 == 2))]], [(j * n * 4 + i, j * n * 4 + (i + 1) % (n * 4), (j + 1) * n * 4 + (i + 1) % (n * 4), (j + 1) * n * 4 + i) for j in range(2) for i in range(n * 4)])
        for lay, (m, y, hh, R) in enumerate(((8, h1, .42, .27), (8, h1 + .22, .46, .27))): [acanthus(c.at(ry=2 * PI * (i + lay * .5) / m).at(0, y, R), k, .22, hh, .13, 5) for i in range(m)]
        [c.at(ry=PI / 4 + i * PI / 2).at(0, h1 + .66, .42).torus(k, .07, .035, 12, 5) for i in range(4)]; c.cyl(k, .27, .34, .7, 16, h1); c.box(k, -.46, .46, y1 - .12, y1, -.2, .46)
        q.box(k, x - .42, x + .42, y1, H - 1.6, 0, .55); finial(q, k, x, H + .1, .3, 1.15); q.box(k, x - .32, x + .32, H - 1.0, H + .1, 0, .5)
    q.run(k, c0, c1, [(0, y1), (.18, y1 + .02), (.18, y1 + .3), (.24, y1 + .34), (.24, y1 + .6), (.1, y1 + .64), (.1, y1 + 1.1)]); cornice(q, k, c0 - .1, c1 + .1, H - 1.65, .8, .85, .55); q.box(k, c0, c1, H - .9, H - .1, -.3, .2); balu(q, k, c0 + .4, c1 - .4, H - .1, .22, 1.05, .28); band(q, k, c0, c1, g, .3, .2)
    for o in sd: cas(p, o, 'c:#4a3b2c', r=r); trim(p, k, o, .2); ped(p, k, o.x, o.y1 + .35, 1.05, .42, .3); [pil(p, k, o.x + s * .85, .2, o.y0, o.y1 + .1, .1) for s in (-1, 1)]; p.box(k, o.x - .95, o.x + .95, g + .4, o.y0 - .16, 0, .09); p.ring(k, O(o.x, H * .69, H * .745, 1.7).path(.12), O(o.x, H * .69, H * .745, 1.7).path(), 0, .08); p.box(k, o.x - .85, o.x + .85, H * .69, H * .745, 0, .03)
    quoins(p, k, 0, g + .4, H - 1.6); quoins(p, k, W, g + .4, H - 1.6, -1); plinth(p, 'curb', 0, c0, lo); plinth(p, 'curb', c1, W, lo); plinth(q, 'curb', c0, c1, lo); pipe(p, .12, H - 1.2)
def grey(p, W, H, r):
    """Art-nouveau apartment house in grey ashlar, with two bay windows and iron balconies."""
    k, t, bl = 'ashlarG', 'pl:#aaa294@.6', 'c:#7fa0b8'; g = H * .245; us = (.05, .24, .47, .70, .93); fl = [(H * .3, H * .435), (H * .56, H * .69), (H * .8, H * .92)]; ops = []
    for i, (a, b) in enumerate(fl):
        for j, u in enumerate(us):
            if i == 0 and j in (1, 3): continue
            ops.append(O(W * u, a, b, 1.5 if j in (0, 4) else 1.95))
    sh = [O(W * .1, .12, 3.6, 2.6, .5), O(W * .3, .12, 3.7, 5.2), O(W * .55, .12, 3.7, 3.4), O(W * .8, .12, 3.7, 5.0)]
    wallp(p, k, W, -.1, H, ops + sh)
    for i, o in enumerate(sh): shopf(p, o, 'c:#1f3f33', r, door=i in (0, 2))
    awning(p, 'clothG', W * .19, W * .62, 4.05, 1.1, .5); awning(p, 'clothG', W * .67, W * .93, 4.15, 2.0, .9); p.box('c:#1f3f33', W * .17, W * .95, 4.1, 4.5, 0, .12)
    for o in ops:
        cas(p, o, bl if r.random() < .5 else 'c:#ece9e0', .25, .72, 3 if o.w > 1.7 else 2, r); trim(p, t, o, .12, .05)
        if o.y0 > H * .75: shell(p.at(o.x, o.y1 + .2, .0), t, .34); [p.at(o.x + s * .55, o.y1 + .32, .05, s=(1.2, .7, .4)).ball(t, .17, 9, 6) for s in (-1, 1)]
        elif o.y0 > H * .5: garland(p, t, o.x - .8, o.x + .8, o.y1 + .75, .08, .3, .07, 9); p.at(o.x, o.y1 + .55, .06, s=(1, 1.2, .4)).ball(t, .22, 10, 7)
    for c in (.24, .70): # canted bays with a balcony on top
        x = W * c; w0, w1, d, y0, y1 = 2.75, 1.7, .95, H * .24, H * .485; pts = [(x - w0, 0), (x - w1, d), (x + w1, d), (x + w0, 0)]
        for (a, za), (b, zb) in zip(pts, pts[1:]):
            L = math.hypot(b - a, zb - za); f = p.at(a, 0, za, ry=-math.atan2(zb - za, b - a)); ow = [O(L / 2, y0 + 1.1, y1 - .7, L - .5)]; panel(f, t, 0, L, y0, y1, ow, .16); cas(f, ow[0], bl, .15, .7, 3 if L > 2 else 1, r); band(f, t, 0, L, y0 + .75, .14, .06)
        poly = [(a, z) for a, z in pts]; p.add(t, [(a, y0, z) for a, z in poly] + [(x, y0 - .9, 0)], [(1, 0, 4), (2, 1, 4), (3, 2, 4)]); p.add(t, [(a + (.12 if a > x else -.12), y1, z + (.12 if z else 0)) for a, z in poly], [(0, 1, 2, 3)]); irail(p, x - w0 + .1, x + w0 - .1, y1, .95, .95, k='m:#7d9095')
    balcony(p, t, W * .40, W * .54, H * .27, .95, rk='m:#7d9095'); band(p, t, 0, W, g, .3, .18); band(p, t, 0, W, H * .52, .2, .1); band(p, t, 0, W, H * .755, .16, .07)
    for u in (.145, .345, .585, .815): pil(p, t, W * u, .5, H * .53, H - 1.2, .09, 'cor')
    cornice(p, t, 0, W, H - 1.0, 1.0, .85, .75); plinth(p, 'curb', 0, W, sh, .5); pipe(p, W - .12, H - .9)
def shut(p, o, f, k='c:#e6e3da', z=-.13):
    """Roller shutter let down over the fraction f of an opening, with its box and slats."""
    w = o.w / 2 - .05; y = o.y1 - (o.y1 - o.y0) * f; n = max(1, round((o.y1 - .16 - y) / .16)); h = (o.y1 - .16 - y) / n; p.box(k, o.x - w, o.x + w, o.y1 - .18, o.y1, z - .04, z + .07, back=False)
    for i in range(n): a, b = y + i * h, y + (i + 1) * h; p.add(k, [(o.x - w, a, z), (o.x + w, a, z), (o.x + w, a + h * .3, z + .03), (o.x - w, a + h * .3, z + .03), (o.x + w, b, z), (o.x - w, b, z)], [(0, 1, 2, 3), (3, 2, 4, 5)])
def ac(p, x, y, z):
    """Outdoor unit of an air conditioner."""
    k = 'c:#dcdad2'; p.box(k, x - .4, x + .4, y, y + .56, z, z + .28); q = p.at(x - .1, y + .28, z + .285); q.at(rx=PI / 2).cyl('c:#4a4c4c', .22, .22, .006, 16); [q.torus(k, R, .008, 14, 4) for R in (.08, .15, .22)]; [p.box('iron', x + s * .3 - .02, x + s * .3 + .02, y - .05, y, z - .1, z + .28) for s in (-1, 1)]
def zhood(p, t, x, w, y, z=.32):
    """Straight window hood on a moulding, covered with sheet metal."""
    p.run(t, x - w, x + w, [(0, y), (.1, y + .02), (z * .9, y + .12), (z, y + .22), (0, y + .24)]); p.run('zinc', x - w - .03, x + w + .03, [(z + .03, y + .2), (z + .03, y + .235), (0, y + .32), (0, y + .24)])
GK, GB, GT = 'pl:#74aa84', 'pl:#a3c2bd', 'pl:#e3c57c'
def parapet(p, W, H, e):
    """Closed piers with a sunk panel at both ends, balusters between, all under one coping."""
    c = 'pl:#d3d6cb'; b = H + .04
    for x0, x1 in ((0, e), (W - e, W)): p.box(GK, x0, x1, b, b + .86, -.12, .2); p.ring(GK, [(x0 + .35, b + .18), (x1 - .35, b + .18), (x1 - .35, b + .68), (x0 + .35, b + .68)], [(x0 + .42, b + .25), (x1 - .42, b + .25), (x1 - .42, b + .61), (x0 + .42, b + .61)], .19, .24)
    if W - 2 * e > 1: balu(p, c, e, W - e, b, .06, .86, .26, 4.2)
    p.run(c, -.02, W + .02, [(-.16, b + .84), (.24, b + .84), (.27, b + .88), (.27, b + .95), (-.16, b + .98)])
def gwall(p, W, H, r, top, mid, lo, e, twin=()):
    """Shared parts of the green house: rusticated ground floor, ochre trims, hoods, parapet."""
    k, b, t, fr = GK, GB, GT, 'c:#f1efe6'; g = H * .36; two = [O(o.x + s * .5, o.y0, o.y1, .78) for i, o in enumerate(mid) if i in twin for s in (-1, 1)]; one = [o for i, o in enumerate(mid) if i not in twin]; up = top + one + two; hole = top + one + [O(mid[i].x, mid[i].y0, mid[i].y1 + .1, 1.95) for i in twin]
    wallp(p, b, W, -.1, g, lo); wallp(p, k, W, g, H, up); rust(p, b, 0, W, .5, g - .1, lo, .5, .045); rust(p, k, .3, W - .3, g + 1.0, H - 1.05, hole, .52, .014, .012)
    for i, o in enumerate(lo):
        d = o.y0 < .3; shopf(p, o, 'c:#4a3a2c' if d else 'c:#3a3f3c', r, door=d); p.box('c:#4a3a2c' if d else 'c:#3a3f3c', o.x - o.w / 2, o.x + o.w / 2, o.y1 - o.arch - .06, o.y1 - o.arch + .05, -.4, -.27); [p.at(o.x, o.y1 - o.arch, -.38, rz=a).box('c:#3a3f3c', 0, o.w * .47, -.018, .018, 0, .06) for a in (PI / 4, PI / 2, PI * .75)]
        vous(p, b, o, .42, .07, 9, True); p.ring(t, o.path(-.015, 0), o.path(-.09, 0), -.24, .015)
        if not d: p.run(t, o.x - o.w / 2 - .12, o.x + o.w / 2 + .12, [(0, o.y0 - .16), (.12, o.y0 - .12), (.14, o.y0 - .02), (0, o.y0)])
    for o in up: cas(p, o, fr, .2, 0 if o in top else .7, 1 if o.w < 1 else 2, r); (shut(p, o, r.choice((.25, .5, .75, 1)), 'c:#e9e2d0') if r.random() < .3 else None)
    for o in top: trim(p, t, o, .17, .06, True, .04)
    for i, o in enumerate(mid):
        a = O(o.x, o.y0, o.y1, 1.78 if i in twin else o.w); trim(p, t, a, .17, .07, True, .06); w = a.w / 2 + .3; [cons(p, t, o.x + s * (w - .06), o.y1 + .46, .17, .55, .24) for s in (-1, 1)]
        if i in twin: p.box(t, o.x - .11, o.x + .11, o.y0, o.y1, -.1, .1); zhood(p, t, o.x, w + .12, o.y1 + .44)
        else: ped(p, t, o.x, o.y1 + .44, w + .14, .42, .32); a_ = math.atan2(.42, w + .14); L = math.hypot(.42, w + .14); [p.at(o.x + s * (w + .14) / 2, o.y1 + .83, 0, rz=-s * a_).run('zinc', -L / 2 - .04, L / 2 + .04, [(.35, .13), (.35, .16), (0, .18), (0, .15)]) for s in (-1, 1)]
        [p.box(t, o.x + s * (w - .16) - .1, o.x + s * (w - .16) + .1, g + .36, o.y0 - .16, 0, .09) for s in (-1, 1)]; p.box(b, o.x - w + .3, o.x + w - .3, g + .42, o.y0 - .24, 0, .03)
    band(p, t, 0, W, g, .34, .17); band(p, t, 0, W, mid[0].y0 - .2, .12, .08); p.run(k, 0, W, [(0, H - .95), (.1, H - .93), (.12, H - .75), (0, H - .72)]); cornice(p, t, 0, W, H - .72, .62, .58, dent=.36); p.run('zinc', -.02, W + .02, [(.61, H - .13), (.61, H - .08), (.0, H + .05), (0, H)])
    for x in (.16, e, W - e, W - .16) if e > .5 else (.16, W - .16): p.box(t, x - .13, x + .13, g + .34, H - .95, 0, .05)
    parapet(p, W, H, max(e, .9)); plinth(p, 'curb', 0, W, lo, .5); g_ = 'verdigris'; pipe(p, e + .35 if e > .5 else .45, H - .8, g_); p.box(g_, (e if e > .5 else .1) + .2, (e if e > .5 else .1) + .5, H - .95, H - .62, .03, .3)
def green(p, W, H, r):
    """Three storeys in light green with ochre trims, after the tower photograph and a panorama of the square."""
    top = [O(W * u, H * .735, H * .835, 1.55) for u in (.075, .275, .37, .47, .58, .69, .93)]; mid = [O(W * u, H * .43, H * .585, 1.4) for u in (.07, .255, .47, .69, .94)]; lo = [O(W * u, .75 if 0 < i < 7 else .12, 4.1 if 0 < i < 7 else 4.6, 1.55 if 0 < i < 7 else 2.2, True, depth=.4) for i, u in enumerate((.055, .21, .3, .39, .48, .57, .66, .93))]
    gwall(p, W, H, r, top, mid, lo, W * .148, (1, 2, 3)); awning(p.at(0, 0, .05), 'cloth', W * .175, W * .34, 4.75, 2.0, .85); [lantern(p, W * u, 3.6) for u in (.115, .435, .615, .86)]
def greenB(p, W, H, r):
    """Return front of the same house towards Csapó utca: the parts are the square's, their number is assumed; the oriel on the splayed corner is in the tower photograph."""
    g = H * .36; n = max(1, round(W / 4.3)); w = W / n
    if W > 5: gwall(p, W, H, r, [O((i + .5) * w, H * .735, H * .835, 1.55) for i in range(n)], [O((i + .5) * w, H * .43, H * .585, 1.4) for i in range(n)], [O((i + .5) * w, .12 if i % 3 == 0 else .75, 4.4, 2.3, True, depth=.4) for i in range(n)], 0); return
    c, x = 'c:#ece8da', W / 2; lo = [O(x, .12, 4.5, 2.1, True, depth=.4)]; top = [O(x, H * .755, H * .845, 1.4)]; wallp(p, GB, W, -.1, g, lo); wallp(p, GK, W, g, H, top); rust(p, GB, 0, W, .5, g - .1, lo, .5, .045); shopf(p, lo[0], 'c:#4a3a2c', r, door=True); vous(p, GB, lo[0], .42, .07); cas(p, top[0], 'c:#f1efe6', .2, 0, 2, r); trim(p, GT, top[0], .17, .06)
    y0, y1 = g + .35, H * .665; pts = [(x - 1.35, 0), (x - .8, .8), (x + .8, .8), (x + 1.35, 0)]
    for (a, za), (b, zb) in zip(pts, pts[1:]): L = math.hypot(b - a, zb - za); f = p.at(a, 0, za, ry=-math.atan2(zb - za, b - a)); o = O(L / 2, y0 + 1.0, y1 - .5, L - .3); panel(f, c, 0, L, y0, y1, [o], .12); cas(f, o, 'c:#f4f2ea', .12, .7, 2 if L > 1.2 else 1, r); band(f, GT, 0, L, y0 + .78, .14, .07); cornice(f, c, -.03, L + .03, y1 - .32, .32, .2)
    p.add(GT, [(a, y0, z) for a, z in pts] + [(x, y0 - .8, 0)], [(1, 0, 4), (2, 1, 4), (3, 2, 4)]); p.add('zinc', [(a + (.15 if a > x else -.15), y1, z + (.18 if z else 0)) for a, z in pts] + [(x - .7, y1 + .55, 0), (x + .7, y1 + .55, 0)], [(0, 1, 4), (1, 2, 5, 4), (2, 3, 5)])
    band(p, GT, 0, W, g, .34, .17); cornice(p, GT, 0, W, H - .72, .62, .58, dent=.36); p.run('zinc', -.02, W + .02, [(.61, H - .13), (.61, H - .08), (0, H + .05), (0, H)]); parapet(p, W, H, .9); plinth(p, 'curb', 0, W, lo, .5)
def brown(p, W, H, r):
    """Post-war apartment block faced in grey-brown stone. On the front to the square pairs of balcony doors stand in shallow plastered recesses; the other fronts are plain, as on the tower photograph."""
    k, t, bk = 'ashlarB', 'pl:#b0a48e', 'pl:#857b6d@.8'; n = max(1, round(W / 3.6)); w = W / n; g = 4.3; fh = (H - g - .9) / 6; ops = []; sh = []; front = 40 < W < 50; wh = 'c:#f0eee7'
    pair = [i for i in range(n - 1) if i % 4 == 0] if front else []; busy = {j for i in pair for j in (i, i + 1)}; rec = [O((i + 1) * w, g + .45, H - .75, 2 * w - .7, depth=.4) for i in pair]
    for i in range(n):
        x = (i + .5) * w; sh.append(O(x, .1, 3.0, w - .5)); ty = 1.75
        if W > 50: ty = {3: .95, 4: 2.9}.get(i, 1.75) # narrow and wide windows next to the downpipe at the corner
        if i not in busy: ops += [O(x, g + 1.0 + j * fh, g + 2.55 + j * fh, min(ty, w - .6)) for j in range(6)]
    wallp(p, k, W, g, H, ops + rec); wallp(p, 'c:#2b332f', W, -.1, g, sh)
    for o in ops:
        white = r.random() < .8; cas(p, o, wh if white else 'c:#6a4a34', .18, 0, 1 if o.w < 1 else 4 if o.w > 2.5 else 2 if r.random() < .7 else 3, r); trim(p, t, o, .1, .05, True, .02); f = r.random()
        if f < .42: shut(p, o, r.choice((.2, .35, .5, .5, .8, 1)), 'c:#e9e6dd' if f < .33 else 'c:#c3a98a')
        if .9 < f and o.x > 1.5: ac(p, o.x + o.w / 2 + .62, o.y0 - .1, .06)
    for q_ in rec:
        q = p.at(0, 0, -.4); a, b = q_.x - q_.w / 2, q_.x + q_.w / 2; oo = []; ys = [g + .92 + j * fh for j in range(6)]
        for y in ys: oo += [O(q_.x + s * 1.78 + d, y + (.04 if door else .85), y + 2.15, 1.0, door=door, depth=.16) for s in (-1, 1) for d, door in ((-.52 * s, True), (.52 * s, False))]
        panel(q, bk, a, b, q_.y0, q_.y1, oo, .16)
        for o in oo:
            cas(q, o, wh, .16, 0, 1, r); q.ring('c:#dcd8cc', o.path(.05, 0), o.path(), -.01, .03)
            if o.get('door'): q.box(wh, o.x - .42, o.x + .42, o.y0 + .06, o.y0 + .62, -.13, -.09); q.box('zinc', o.x + .33, o.x + .36, o.y0 + 1.0, o.y0 + 1.12, -.09, -.04)
        for j, y in enumerate(ys):
            u, v = a - .12, b + .12; p.run('pl:#8f8779@.8', u, v, [(-.4, y - .24), (.78, y - .24), (.86, y - .22), (.92, y - .16), (.94, y - .1), (.92, y - .04), (.86, y), (-.4, y + .01)]); irail(p, u + .06, v - .06, y, .86, .86, 1.0, 'iron', False); p.box('iron', u + .06, v - .06, y + .7, y + .715, .852, .868)
            for s in (-1, 1): # each flat has its own shutters and awning
                f = r.random(); two = [o for o in oo if abs(o.y1 - y - 2.15) < .01 and (o.x - q_.x) * s > 0]
                if f < .45: h = r.choice((.25, .4, .6)); [shut(q, o, h, 'c:#eceae2', -.1) for o in two]
                if f > .4: x0, x1 = sorted((q_.x + s * .55, q_.x + s * 2.95)); p.box('c:#2a3a34', x0, x1, y + 2.36, y + 2.42, -.4, .1); q.at(x0, y + 2.3, .2, rz=-PI / 2).cyl('clothG', .075, .075, x1 - x0, 8); q.box('clothG', x0, x1, y + 2.06, y + 2.26, .24, .25)
            if r.random() < .55: ac(q, q_.x + r.uniform(-.1, .1), y + (.12 if r.random() < .5 else 1.35), .02)
            if r.random() < .5: x = r.uniform(a + .5, b - .5); p.at(x, y, .45).lathe('terra', [(0, 0), (.13, 0), (.19, .3), (.0, .28)], 10); p.at(x, y + .4, .45, s=(1, .8, 1)).ball('hedge', .24, 8, 5)
    for i, o in enumerate(sh): shopf(p, o, 'c:#20312b', r, door=i % 3 == 1); p.box('c:#18221e', o.x - o.w / 2, o.x + o.w / 2, 2.42, 2.5, -.25, -.12); p.box('black', o.x - o.w / 2, o.x + o.w / 2, .1, .5, -.2, -.14)
    p.box('c:#1d4336', 0, W, 3.1, 3.95, 0, .16); [p.run('c:#2a5a49', 0, W, [(.16, y), (.21, y + .02), (.21, y + .07), (.16, y + .09)]) for y in (3.1, 3.86)]
    for i in range(n + 1): p.box('c:#24302b', max(0, i * w - .25), min(W, i * w + .25), .1, 3.1, 0, .05)
    for i in range(n):
        if i % 3 != 1: awning(p.at(0, 0, .1), 'clothG', i * w + .15, (i + 1) * w - .15, 3.9, 1.05, .55, 'iron')
        else: [p.at(i * w + w * u, 3.98, .2).box('iron', -.02, .02, 0, .04, 0, .35) or p.at(i * w + w * u, 3.93, .55).lathe('zinc', [(0, .1), (.1, .06), (.12, 0)], 8) for u in (.25, .75)]
    band(p, t, 0, W, g - .2, .25, .22); cornice(p, t, 0, W, H - .6, .6, .7); plinth(p, 'curb', 0, W, sh, .35, .06)
    if W > 16: [pipe(p, x, H - .5) for x in ([(i + 2) * w + .02 for i in pair] if front else [3 * w + .1, (n - 3) * w])]
def arcade(p, W, H, r):
    """Shopping arcade of the 1980s: deep round arches, lattice bay windows and a dark timber frieze."""
    k, d = 'pl:#ecd98f', 'timber'; n = max(1, round(W / 4.9)); w = W / n; ops = [O((i + .5) * w, -.1, 3.75, 3.1, True, depth=3.2) for i in range(n)] if W > 3.5 else []; y0, y1 = H * .415, H * .87
    wallp(p, k, W, -.1, H * .87, ops); p.box(d, 0, W, H * .87, H, -.1, .12); p.box(d, 0, W, H * .985, H + .1, -.1, .55)
    for i in range(int(W / .95) if W > 2 else 0): q = p.at((i + .5) * W / int(W / .95), H * .93, .14); q.torus('c:#8b7f76', .4, .025, 18, 5); [q.at(rz=a).box('c:#8b7f76', -.4, .4, -.018, .018, -.015, .02) for a in (0, PI / 4, PI / 2, -PI / 4)]
    for o in ops:
        x = o.x; p.box('room', x - w / 2, x + w / 2, 0, 3.8, -5.6, -5.5); p.box(k, x - w / 2, x + w / 2, 3.78, 3.88, -5.6, -.12); p.box(k, x - w / 2, x + w / 2, 2.9, 3.8, -3.22, -3.1); [p.box(k, x + min(e, e * w / 2.4), x + max(e, e * w / 2.4), 0, 2.9, -3.22, -3.1) for e in (-1.2, 1.2)]; s = O(x, .1, 2.9, 2.4, depth=0); shopf(p.at(0, 0, -3.1), s, 'c:#4b2a22', r); p.ring(k, o.path(.2, 0)[2:], o.path(.0, 0)[2:], 0, .05, closed=False); z = .55
        p.box('c:#2a2220', x - 1.6, x + 1.6, y0 + .45, y1, 0, z - .12); p.box('glass', x - 1.55, x + 1.55, y0 + .5, y1 - .1, z - .12, z - .08); [p.box(d, x + e - .05, x + e + .05, y0 + .3, y1, 0, z) for e in (-1.6, 1.6)]
        c = 'c:#d8cba8'; q = p.at(x, 0, z)
        for yy in (y0 + .55, y0 + 1.15, y0 + 1.75, y1 - .06): q.box(c, -1.62, 1.62, yy - .03, yy + .03, -.03, .03)
        for e in (-1.6, -.8, 0, .8, 1.6): q.box(c, e - .025, e + .025, y0 + .3, y0 + 1.75 if abs(e) < 1.5 else y1, -.03, .03)
        cy = y0 + 1.75; [q.at(0, cy, 0).torus(c, R, .03, 28, 5, 0, PI) for R in (.45, 1.05, 1.55)]; [q.at(0, cy, 0, rz=PI * i / 8).box(c, .2, 1.75 if i in (0, 8) else min(1.62 / max(.05, abs(math.cos(PI * i / 8))), (y1 - cy) / max(.05, math.sin(PI * i / 8))), -.022, .022, -.025, .025) for i in range(9)]
        q.tube(c, [(-1.62, y0 + .28, 0), (-.8, y0 + .02, 0), (0, y0 - .06, 0), (.8, y0 + .02, 0), (1.62, y0 + .28, 0)], .035, 6, smooth=5); p.add(d, [(x - 1.6, y0 + .45, 0), (x + 1.6, y0 + .45, 0), (x + 1.6, y0 + .45, z - .1), (x - 1.6, y0 + .45, z - .1)], [(0, 1, 2, 3)])
        for s in (-1, 1): p.box('wood', x + s * 1.95 - .3, x + s * 1.95 + .3, 0, .55, .15, .65)
    if W > 3.5: [lantern(p, i * w if 0 < i < n else (.25 if i == 0 else W - .25), H * .3) for i in range(n + 1)] # warm lights on the piers, after the evening photograph
    plinth(p, 'curb', 0, W, ops, .35, .05)
def white(p, W, H, r):
    """Hotel wing of the 1960s-70s: concrete fins and a glazed shop floor."""
    k = 'concrete'; g = 4.6; n = max(1, round(W / 2.5)); w = W / n; m = 6; fh = (H - g - 1.1) / m; ops = [O((i + .5) * w, g + .95 + j * fh, g + 2.65 + j * fh, w - .62) for i in range(n) for j in range(m)] if W > 3 else []; sh = [O((i + .5) * W / max(1, n // 2), .1, 3.3, W / max(1, n // 2) - .4) for i in range(n // 2)] if W > 5 else []
    wallp(p, k, W, g, H, ops); wallp(p, 'pl:#c9c6bd', W, -.1, g, sh)
    for o in ops: cas(p, o, 'c:#e8e6df', .22, 0, 2, r)
    for j in range(m + 1): p.box(k, 0, W, g + .72 + j * fh, g + .9 + j * fh, 0, .16)
    if ops: [p.run(k, i * w - .11, i * w + .11, [(0, g), (.42, g + .1), (.42, H - .7), (0, H - .5)]) for i in range(n + 1)]
    for i, o in enumerate(sh): shopf(p, o, 'c:#8c2f2a' if i % 5 < 2 else 'c:#4c5254', r, door=i % 3 == 1)
    p.box('pl:#d6d3ca', 0, W, 3.5, g + .1, 0, 1.0 if sh else .1); p.box(k, 0, W, H - .5, H + .5, -.2, .5)
def bika(p, W, H, r, main=False):
    """Aranybika: glazed ground floor between stone piers, balcony line, projecting bays, portico."""
    k, t = 'pl:#dccfae@.5', 'pl:#e6dcc2@.45'; g = 5.3; n = max(1, round(W / 3.45)); w = W / n; fh = (H - g - 1.3) / 4; proj = [i for i in range(n) if W > 30 and (i in (1, 2, n - 3, n - 2) or abs(i - n * .5) < 1.6 or i in (n // 4, n * 3 // 4))]; lo = [O((i + .5) * w, .1, 4.4, w - .95, .35, depth=.5) for i in range(n)]; ops = [O((i + .5) * w, g + .75 + j * fh, g + 2.75 + j * fh, 1.5 if i in proj else 1.2, .28 if j == 3 else 0) for i in range(n) for j in range(4)]
    wallp(p, t, W, -.1, g, lo); wallp(p, k, W, g, H, [o for o in ops if int(o.x / w) not in proj])
    for i, o in enumerate(lo): shopf(p, o, 'c:#4b4f4c', r, door=i % 5 == 2); [pil(p, t, o.x + s * w / 2, .55, .1, g - .3, .16) for s in ((-1, 1) if i == n - 1 else (-1,))]
    band(p, t, 0, W, g - .3, .4, .3); bl = 'm:#8fa9b8'
    for i in range(n):
        x0, x1 = i * w, (i + 1) * w; oo = [o for o in ops if x0 < o.x < x1]; q = p
        if i in proj:
            q = p.at(0, 0, .75); panel(q, k, x0, x1, g - .1, H, oo, .28); [q.box(k, x, x + .001, g - .1, H, -.75, 0) for x in (x0, x1 - .001)]; q.add(k, [(x0, g - .1, -.75), (x1, g - .1, -.75), (x1, g - .1, 0), (x0, g - .1, 0)], [(0, 1, 2, 3)]); [cons(p, t, x, g - .1, .3, .9, .7) for x in (x0 + .3, x1 - .3)]; [pil(q, t, x, .32, g + .2, H - 1.2, .1, 'cor') for x in (x0 + .2, x1 - .2)]
        for j, o in enumerate(oo):
            cas(q, o, 'c:#6f8794' if i in proj else 'c:#e8e4d8', .24, .7, 3 if i in proj else 2, r); trim(q, t, o, .13, .06)
            if j == 1: ped(q, t, o.x, o.y1 + .22, .95, .35, .24, seg=True)
            if j == 2: garland(q, t, o.x - .6, o.x + .6, o.y1 + .5, .06, .2, .05, 7)
            if j == 3: p_ = q.at(o.x, o.y1 + .4, .05, s=(1, 1.2, .5)); p_.ball(t, .2, 9, 6)
        if i not in proj: irail(p, x0, x1, g + .1, .85, 0, .95, bl); (balcony(p, t, x0 + .5, x1 - .5, g + .62 + 2 * fh, .85, rk=bl) if i % 2 else None)
        cornice(q, t, x0, x1, H - 1.0, 1.0, .75, .7)
    p.run(t, 0, W, [(0, g - .1), (.9, g - .02), (.95, g + .02), (.95, g + .12), (0, g + .14)])
    if main: # portico in front of the entrance; its place along the front is measured on the tower photograph
        bikatop(p, W, H, r); a, b, d = W * .62, W * .78, 4.2
        for x in [a + .4 + (b - a - .8) * i / 4 for i in range(5)]:
            for e in ((0, .1) if x in () else (0,)): c = p.at(x, 0, d - .5); c.box(t, -.36, .36, 0, .5, -.36, .36); c.lathe(t, [(.32, .5), (.34, .58), (.28, .66), (.27, .7), (.235, 3.7), (.29, 3.74), (.33, 3.9)], 20); c.box(t, -.36, .36, 3.9, 4.05, -.36, .36)
        p.box(t, a, b, 4.05, 4.75, .1, d); cornice(p.at(0, 0, d), t, a - .2, b + .2, 4.4, .5, .35, dent=.3); balu(p, t, a, b, 4.85, d - .2, .95, .28, (b - a) / 4); [balu(p.at(x, 0, 0, ry=PI / 2), t, -d + .3, 0, 4.85, 0, .95, .28) for x in (a + .15, b - .15)]; text(p, 'GRAND HOTEL ARANYBIKA', (a + b) / 2, 4.12, d + .02, .42, 'gold'); bull(p.at((a + b) / 2, 4.9, d - .2), t)
        for x0, x1 in ((W * .47, a - .6), (b + .6, W * .93)): awning(p.at(0, 0, .8), 'clothG', x0, x1, 4.35, 2.7, 1.25); n = max(1, round((x1 - x0) / 2.6)); [p.at(0, 0, .8).box('tentW', x0 + (i + .5) * (x1 - x0) / n - .5, x0 + (i + .5) * (x1 - x0) / n + .5, 2.92, 3.04, 2.706, 2.712) for i in range(n)]
def bull(p, t):
    """Curved gable over the portico with the golden bull in a wreath and the lettering on top; proportions read off photographs."""
    w = 2.5; hy = lambda x: .75 + 1.35 * math.exp(-(x / 1.15) ** 2) + .12 * (abs(x) > 2.1); n = 40; o = [(-w, 0), (w, 0)] + [(w - 2 * w * i / n, hy(w - 2 * w * i / n)) for i in range(n + 1)]; p.prism(t, o, -.22, .22, True); l = o[2:]; p.ring(t, [(x, y + .14) for x, y in l], l, -.28, .3, closed=False)
    q = p.at(0, 1.05, .23); q.at(rx=PI / 2).cyl('c:#5c5a50', .66, .66, .03, 36); [q.at(math.cos(i * PI / 14) * .72, math.sin(i * PI / 14) * .72, .03, rz=i * PI / 14, s=(.6, 1.2, .5)).ball(t, .085, 8, 5) for i in range(28)]
    b = q.at(0, -.05, .07); b.at(-.02, .08, 0, s=(.36, .19, .1)).ball('gold', 1, 16, 10); b.at(.27, .15, 0, s=(.17, .19, .1)).ball('gold', 1, 12, 8); b.at(.44, .2, .02, rz=-.5, s=(.13, .085, .075)).ball('gold', 1, 10, 7)
    for x, y in ((-.27, -.3), (-.17, -.31), (.2, -.31), (.31, -.27)): b.tube('gold', [(x, .02, 0), (x + .015, y * .55, 0), (x - .01, y, .01)], lambda u: .05 - .022 * u, 7)
    for s in (-1, 1): b.tube('gold', [(.42, .27, .02 * s), (.46, .37, .06 * s), (.53, .41, .05 * s)], lambda u: .02 * (1 - u) + .004, 6)
    b.tube('gold', [(-.37, .14, 0), (-.45, .05, .02), (-.43, -.16, .02)], .014, 5); text(p, 'HOTEL', 0, 2.28, 0, .5, 'gold', ex=.04)
def slope(p, k, q):
    """Roof plane with texture coordinates along and down the slope."""
    q = [Vector(v) for v in q]; nn = (q[1] - q[0]).cross(q[2] - q[0]).normalized()
    if nn.y < 0: q = q[::-1]; nn = -nn
    g = math.hypot(nn.x, nn.z); dx, dz = (-nn.x / g, -nn.z / g) if g > .02 else (0, 1); p.add(k, q, [tuple(range(len(q)))], [[(v.x * -dz + v.z * dx, (v.x * dx + v.z * dz) / max(nn.y, .2)) for v in q]])
def hip(p, k, x0, x1, z0, z1, i0, i1, y0, y1):
    """Four roof planes between two inset rectangles; z0 is the front edge, z1 the back one."""
    A, B = ([(x0 + i, y, z0 - i), (x1 - i, y, z0 - i), (x1 - i, y, z1 + i), (x0 + i, y, z1 + i)] for i, y in ((i0, y0), (i1, y1)))
    for j in range(4): n = (j + 1) % 4; slope(p, k, [A[j], A[n], B[n], B[j]])
    return B
def gable(p, x, y, w=2.6, h=3.4):
    """Stone attic front with a pair of windows and a curved head."""
    t = 'pl:#dcd6c6@.55'; f = p.at(x, y, 0); o = O(0, 0, h, 2 * w * .72, .8); f.prism(t, o.path(), -2.6, .02)
    for s in (-1, 1): a = O(s * .75, .55, h - .95, .95); f.poly('glass', a.path(), .04); f.ring('c:#e8e4d8', a.path(.1), a.path(), .02, .1); f.box(t, s * w * .72 - .2, s * w * .72 + .2, 0, h - .5, 0, .2); f.at(s * w * .72, h - .3, .05).ball(t, .24, 10, 8)
    q = o.path()[2:]; f.ring(t, [(u, v + .22) for u, v in q], q, -.1, .3, closed=False); f.at(0, h + .5, .1, s=(1, 1.3, 1)).ball(t, .28, 10, 8)
def turret(p, x, H, z=.35, R=1.5):
    """Slim eight-sided oriel turret that ends in a small bell-shaped dome."""
    t = 'pl:#d2ccbb@.55'; q = p.at(x, 0, z).at(ry=PI / 8); c = R * math.cos(PI / 8); q.lathe(t, [(0, 6.6), (.35, 6.7), (.8, 7.3), (R * .9, 7.9), (R + .12, 8.1), (R + .12, 8.35), (R, 8.45), (R, H - .5), (R + .2, H - .3), (R + .25, H), (R, H + .1), (R, H + 2.2), (R + .2, H + 2.35), (R + .3, H + 2.6), (R + .1, H + 2.7)], 8)
    prof = [(R + .1, H + 2.7), (R * .95, H + 3.4), (R * .72, H + 4.2), (R * .42, H + 5.0), (R * .3, H + 5.5), (R * .34, H + 5.7), (R * .12, H + 6.2), (.05, H + 7.6), (0, H + 7.7)]; q.lathe('slate', prof, 8); q.at(0, H + 7.8, 0).ball('gold', .12, 8, 6); fh = (H - 5.3 - 1.3) / 4
    for a in (-1, 0, 1):
        f = p.at(x, 0, z).at(ry=a * PI / 4).at(0, 0, c)
        for y0, y1 in [(5.3 + .75 + j * fh, 5.3 + 2.75 + j * fh) for j in range(1, 4)] + [(H + .6, H + 1.9)]: o = O(0, y0, y1, .72, .2); f.poly('glass', o.path(), .02); f.ring('c:#6f8794', o.path(.02), o.path(-.06), 0, .06); f.ring('pl:#dcd6c6@.55', o.path(.12), o.path(.02), 0, .1)
def tent(p, x0, x1, z0, z1, y=2.7, n=4):
    """White marquee of a terrace: a row of low hipped roofs with a short valance and tables' railing below."""
    w = (x1 - x0) / n; zm = (z0 + z1) / 2
    for i in range(n):
        a, b = x0 + i * w, x0 + (i + 1) * w; A = [(a, y, z1), (b, y, z1), (b, y, z0), (a, y, z0)]; R_ = [(a + w * .3, y + .75, zm), (b - w * .3, y + .75, zm)]
        p.add('tentW', A + R_, [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4)]); p.add('tentW', A + [(u, y - .28, v) for u, _, v in A], [(4 + j, 4 + (j + 1) % 4, (j + 1) % 4, j) for j in range(4)])
    for i in range(n + 1):
        for z in (z0 + .08, z1 - .08): p.at(min(max(x0 + i * w, x0 + .08), x1 - .08), 0, z).cyl('zinc', .045, .045, y, 8)
    for i in range(n): a, b = x0 + i * w + .12, x0 + (i + 1) * w - .12; (p.box('greenPaint', a, b, 0, .55, z1 - .45, z1 - .12), p.box('hedgeCore', a + .05, b - .05, .55, .95, z1 - .42, z1 - .15)) if i != n // 2 else None
def bikatop(p, W, H, r):
    """Roofscape of the main front read from the tower photograph: north pavilion, two turrets, attic fronts, terrace."""
    a = W * .8; k = 'pl:#d2ccbb@.55'; p.box(k, a, W, H - .2, H + .7, -13.5, .1); cornice(p, k, a - .1, W + .05, H + .1, .7, .55)
    B = hip(p, 'slate', a, W, .1, -13.5, .1, 1.9, H + .8, H + 4.6); (x0, y, z0), (x1, _, _), (_, _, z1), _ = B; [p.tube('zinc', [B[j], B[(j + 1) % 4]], .07, 6) for j in range(4)]
    m = (z0 + z1) / 2; e = (x1 - x0) / 2 - .4; hip(p, 'roof1', x0, x1, z0, z1, 0, min(e, (z0 - z1) / 2 - .1), y, y + 4.2); xm = (x0 + x1) / 2
    for s in (-1, 1): p.at(xm, y + 4.15, m + s * ((z0 - z1) / 2 - e)).lathe('zinc', [(.22, 0), (.3, .2), (.1, .5), (.05, 1.5), (0, 1.6)], 10)
    gable(p, (a + W) / 2, H + .7); gable(p, W * .575, H + .3, 2.3, 3.0); turret(p, W * .63, H); turret(p, W * .79, H); tent(p, W * .19, W * .52, 2.1, 6.4)
def modern(p, W, H, r, front=False, end=False):
    """Northern hotel wing of the 1970s: shop floor, five storeys of paired windows between thin mullions, sloping roof band with a dark recess."""
    k, t, g = 'ashlarL', 'pl:#dcd5c4@.45', 5.0; n = 10 if front else max(1, round(W / 3.0)); fh = (H - g - .35) / 5; m = 6.4 if end else 0; w = (W - m) / n
    ops = [O(m + (i + .5) * w, g + .95 + j * fh, g + 2.4 + j * fh, 1.05 if end and i == 0 else w - .75, depth=.18) for i in range(n) for j in range(5)]; lo = [O((i + .5) * W / n, .45, 3.35, W / n - .3, depth=.3) for i in range(n)]
    wallp(p, k if end else t, W, g, H, ops); wallp(p, 'pl:#c9c2b2@.5', W, -.1, g, lo)
    for o in ops:
        cas(p, o, 'c:#e9e7e0', .18, 0, 3 if o.w > 1.5 else 2, r); p.run('c:#e9e7e0', o.x - o.w / 2 - .06, o.x + o.w / 2 + .06, [(0, o.y0 - .1), (.12, o.y0 - .07), (.12, o.y0 - .02), (0, o.y0)])
        if not end: p.box('pl:#b9c0bf@.4', o.x - o.w / 2, o.x + o.w / 2, o.y0 - .82, o.y0 - .14, 0, .03)
    if not end: [p.box(k, i * w - .11 if i else 0, i * w + .11 if i < n else W, g, H, 0, .2) for i in range(n + 1)]
    for i, o in enumerate(lo): shopf(p, o, 'c:#4b4f4c', r, sign=False, door=i % 4 == 1)
    p.box('pl:#d8d4c8@.35', 0, W, 3.5, 4.75, 0, .5); p.box('zinc', 0, W, 4.75, 4.83, 0, .56); p.box('soffit', 0, W, 3.44, 3.5, 0, .5) # fascia over the shops, red at the southern end; no lettering is modelled
    if front: p.box('shopRed', .4, W * .2, 3.55, 4.7, .5, .56); [p.box('shopRed', W * a, W * a + 2.2, 3.95, 4.3, .5, .53) for a in (.27, .45, .66)]
    # sloping band: frame of light sheet, a dark recess with white fins
    y0, y1, dz = H + 1.03, H + 3.7, 2.3; at = lambda x, v: (min(x, W - dz * v) if front else max(x, dz * v), y0 + (y1 - y0) * v, .1 - dz * v); u0_, u1_ = (0, W - dz) if front else (dz, W) # the two fronts meet in a mitre
    if front or end:
        a, b = (.10, .93) if front else (.3, .86); q = lambda u0, u1, v0, v1, k_: slope(p, k_, [at(W * u0, v0), at(W * u1, v0), at(W * u1, v1), at(W * u0, v1)]); q(0, a, 0, 1, 'sheetL'); q(b, 1, 0, 1, 'sheetL'); q(a, b, 0, .12, 'sheetL'); q(a, b, .82, 1, 'sheetL'); x0, x1 = W * a, W * b
        p.add('black', [(x0, y0 + .3, -1.9), (x1, y0 + .3, -1.9), (x1, y1 - .4, -1.9), (x0, y1 - .4, -1.9)], [(0, 1, 2, 3)]); p.add('black', [at(x0, .12), at(x1, .12), (x1, y0 + .3, -1.9), (x0, y0 + .3, -1.9)], [(0, 1, 2, 3)])
        for i in range(1, 9 if front else 5): x = x0 + (x1 - x0) * i / (9 if front else 5); p.add('c:#e9e7e0', [(x - .45, y0 + .25, .0), (x + .45, y0 + .25, .0), (x, y0 + 1.45, -.75)], [(0, 1, 2)])
        p.box('sheetL', u0_, u1_, y1 - .05, y1 + .06, -dz - 2.2, -dz + .15); p.box('curb', u0_ if front else u0_ + 2.1, u1_ - 2.1 if front else u1_, H, y1, -dz - 2.2, -dz - 2.1)
        for x in ((.0,) if front else (W,)): p.add('sheetL', [(x, y0, .1), (x, y1, .1 - dz), (x, y1, -dz - 2.2), (x, y0, -dz - 2.2)], [(0, 1, 2, 3), (3, 2, 1, 0)])
    if front: # plant boxes in a row behind it
        for i in range(8): x = W * (i + .6) / 8.4; p.box('m:#4c4f50', x - 1.25, x + 1.25, H + .2, y1 + .75 + .25 * (i % 2), -7.6, -5.4); p.box('zinc', x - 1.3, x + 1.3, y1 + .75 + .25 * (i % 2), y1 + .83 + .25 * (i % 2), -7.65, -5.35)
def modernE(p, W, H, r): modern(p, W, H, r, front=True)
def modernN(p, W, H, r): modern(p, W, H, r, end=True)
PK, PT, PB, PL_ = 'pl:#8d8070@.75', 'pl:#a59986@.65', 'c:#27434c', 'pl:#dbd7ca@.5'
def rope(p, x, y0, y1, k=PT, w=.2):
    """Moulded strip with a row of bosses, the leading ornament of the Hatvan utca house."""
    p.box(k, x - w / 2, x + w / 2, y0, y1, -.01, .05, back=False); n = max(1, round((y1 - y0) / .42)); h = (y1 - y0) / n; [p.cham(k, x - w * .36, x + w * .36, y0 + i * h + .05, y0 + (i + 1) * h - .05, .05, .11, .04) for i in range(n)]
def relief(p, x, y0, y1, w, k=PT, rich=True):
    """Framed panel between two storeys; the carving is only suggested."""
    p.ring(k, [(x - w / 2, y0), (x + w / 2, y0), (x + w / 2, y1), (x - w / 2, y1)], [(x - w / 2 + .1, y0 + .1), (x + w / 2 - .1, y0 + .1), (x + w / 2 - .1, y1 - .1), (x - w / 2 + .1, y1 - .1)], -.01, .08)
    if rich: m = (y0 + y1) / 2; h = y1 - y0; e = min(.16, w * .15); p.cham(k, x - w / 2 + e, x + w / 2 - e, y0 + .18, y1 - .18, 0, .05, .02); p.at(x, m, .05, s=(1, 1.35, .45)).ball(k, min(.17, w * .16), 9, 6); [p.at(x + s * w * .22, m + v * h * .1, .05, rz=s * v * .7, s=(1.6, .6, .5)).ball(k, min(.13, w * .1), 8, 5) for s in (-1, 1) for v in ((-1, 1) if w > 1 else (0,))]
def eyebrow(p, x, y, z, w=2.6, h=1.0):
    q = p.at(x, y, z); a = O(0, 0, h, w, h * .98); q.poly('glass', a.path(), .02); q.ring('c:#5b5d5a', a.path(.02)[2:], a.path(-.09)[2:], .0, .06, closed=False); [q.box('c:#5b5d5a', u - .025, u + .025, 0, h * (.95 if u == 0 else .72), .02, .06) for u in (-w * .24, 0, w * .24)]
    o = a.path(.16)[2:]; o = [(o[0][0] + .35, -.05)] + o + [(o[-1][0] - .35, -.05)]; m = len(o); q.add('c:#43454a', [(u, v, .3) for u, v in o] + [(u * .9, v, -2.4) for u, v in o], [(i, i + 1, m + i + 1, m + i) for i in range(m - 1)]); i_ = [(u * .93, v - .08) for u, v in o]; q.ring('c:#43454a', o, i_, .1, .3, closed=False)
def wrows(H, g=5.3): fh = (H - g - .5) / 3; return [(g + .3 + j * fh, g + 3.2 + j * fh) for j in range(3)], fh
def pwin(p, o, r):
    """Window with small panes in the upper light and a brown or salmon roller shutter."""
    fr = r.choice(('c:#38473f', 'c:#e6e1d4', 'c:#4a4038')); cas(p, o, fr, .28, .66, 2 if o.w > 1.15 else 1, r); f = r.random(); y = o.y0 + (o.y1 - o.y0) * .66; m = max(2, round(o.w / .32))
    if f < .5: shut(p, o, r.choice((.35, .45, .6, 1, 1)), r.choice(('c:#7d5a49', 'c:#7d5a49', 'c:#b98c6d', 'c:#a98468')), -.17)
    else: [p.box(fr, o.x - o.w / 2 + o.w * i / m - .012, o.x - o.w / 2 + o.w * i / m + .012, y, o.y1, -.27, -.22, back=False) for i in range(1, m)]; p.box(fr, o.x - o.w / 2, o.x + o.w / 2, (y + o.y1) / 2 - .012, (y + o.y1) / 2 + .012, -.27, -.22, back=False)
    p.run('verdigris', o.x - o.w / 2 - .06, o.x + o.w / 2 + .06, [(0, o.y0 - .07), (.12, o.y0 - .06), (.12, o.y0 - .03), (0, o.y0 + .01)])
def pshop(p, L, r, c, g=5.3, pier=True):
    """Shopfront of blue-green iron pilasters, coloured glass fascia, latticed fanlights and display windows; no lettering."""
    m = max(1, round(L / 4.6)); w = L / m; e = .24 if pier else .05; sh = [O((i + .5) * w, .12, 2.95, w - (1.5 if pier and w > 3 else 2 * e + .06), depth=.22) for i in range(m)]; fan = [O(o.x, 3.1, 3.75, o.w, depth=.12) for o in sh]; panel(p, PB, 0, L, -.1, g, sh + fan, .22)
    for i, (o, f) in enumerate(zip(sh, fan)):
        a, b = i * w, (i + 1) * w; shopf(p, o, PB, r, door=pier and i % 2 == 0); p.box('c:#2c3335', f.x - f.w / 2, f.x + f.w / 2, f.y0, f.y1, -.13, -.1); n = max(2, round(f.w / .22)); [p.box('c:#71807f', f.x - f.w / 2 + f.w * j / n - .01, f.x - f.w / 2 + f.w * j / n + .01, f.y0, f.y1, -.1, -.07, back=False) for j in range(1, n)]; [p.box('c:#71807f', f.x - f.w / 2, f.x + f.w / 2, y - .01, y + .01, -.1, -.07, back=False) for y in (3.26, 3.42, 3.58)]
        p.box(c, a + e, b - e, 4.02, 4.86, 0, .06); j = round((w - 2 * e) / 1.1); [p.box(PB, a + e + (w - 2 * e) * q / j - .012, a + e + (w - 2 * e) * q / j + .012, 4.02, 4.86, .06, .075, back=False) for q in range(1, j)]; [p.box(c, *sorted((o.x + s * (o.w / 2 + .05), o.x + s * (w / 2 - e))), .55, 3.75, 0, .05) for s in (-1, 1)]
    if pier: [(p.box(PB, max(0, x - .22), min(L, x + .22), 0, 4.95, 0, .2), p.box(PB, max(0, x - .3), min(L, x + .3), 0, .5, 0, .26), p.box(PB, max(0, x - .1), min(L, x + .1), .7, 3.7, .2, .235), p.box(PB, max(0, x - .28), min(L, x + .28), 3.82, 3.98, 0, .26)) for x in (i * w for i in range(m + 1))]
    p.run(PB, -.04, L + .04, [(0, 3.8), (.12, 3.82), (.14, 3.94), (0, 3.98)]); p.run(PB, -.08, L + .08, [(0, 4.88), (.2, 4.92), (.22, 5.02), (.34, 5.1), (.38, 5.24), (.38, g), (0, g + .05)]); n = max(1, round(L / .3)); [p.box(PB, L * (i + .25) / n, L * (i + .7) / n, 4.98, 5.1, .2, .3, back=False) for i in range(n)]
def pbay(p, L, H, kd, r, c=None):
    """One bay of the house: W single window, P corner pavilion, T three narrow windows, w one side of a rounded bay, S plain bay of Múzeum utca, B window with round balconies, O tall ornament, - blank."""
    g = 5.3; rows, fh = wrows(H); q = p.at(0, 0, .32) if kd == 'P' else p; at = {'W': [(L / 2, 1.75)], 'P': [(L / 2, 2.0)], 'B': [(L / 2, 1.9)], 'T': [(L / 2 + s * 1.28, .98) for s in (-1, 0, 1)], 'w': [(L / 2, L - .34)], 'S': [(L / 2, 1.2)]}.get(kd, []); ops = [O(x, a, b, w) for x, w in at for a, b in rows]; panel(q, PK, 0, L, g, H, ops, .28)
    if kd == 'P': [p.box(PK, *sorted((x, x + s * .02)), 0, H, 0, .32) for x, s in ((0, 1), (L, -1))]
    for o in ops: pwin(q, o, r)
    for x, w in at:
        for j in (0, 1): relief(q, x, rows[j][1] + .32, rows[j + 1][0] - .32, w * .84, rich=kd != 'S')
        if kd == 'P': relief(q, x, H - 1.3, H - .62, w * .84)
    if kd in 'WPTB': e = (at[-1][0] - at[0][0] + at[0][1]) / 2 + .2; [rope(q, L / 2 + s * e, g + .1, H - .85) for s in (-1, 1)]; q.box(PT, L / 2 - e - .1, L / 2 + e + .1, H - .85, H - .66, -.01, .09); [q.box(PT, x - .08, x + .08, g + .1, H - .6, -.01, .035) for x in (.3, L - .3) if L > 2 * e + 1.2]
    if kd == 'T': [q.box(PT, L / 2 + s * .64 - .13, L / 2 + s * .64 + .13, g + .1, H - .85, -.01, .1) for s in (-1, 1)]
    if kd == 'w': [q.box(PT, *sorted((x, x + s * .13)), g + .1, H - .7, -.05, .1) for x, s in ((0, 1), (L, -1))]
    if kd == 'S': [q.box(PT, *sorted((x, x + s * .3)), 1.0, H - .6, -.01, .09) for x, s in ((0, 1), (L, -1))]
    if kd == 'O': [rope(q, L / 2 + s * L * .3, g + .5, H - 1.5, w=.2) for s in (-1, 1)]; q.box(PT, L / 2 - .07, L / 2 + .07, g + .5, H - 1.2, 0, .07); a = O(L / 2, g + .3, H - .8, L * .84, True); q.ring(PT, a.path(.0, 0), a.path(-.07, 0), -.01, .09); shell(q.at(L / 2, H - 1.35, .04), PT, .26); [relief(q, L / 2, y, y + .7, .42) for y in (g + 3.6, g + 8.3)]
    if kd == 'B':
        for a, b in rows[1:]: v = q.at(L / 2, a - .28, 0); v.lathe(PT, [(.02, -.55), (.7, -.3), (1.25, -.08), (1.32, 0), (1.32, .14), (0, .16)], 18, -PI / 2, PI / 2); [v.at(math.sin(u) * 1.22, .14, math.cos(u) * 1.22).box('iron', -.01, .01, 0, .95, -.01, .01) for u in [PI * (i / 26 - .5) for i in range(27)]]; [v.tube('iron', [(math.sin(PI * (i / 16 - .5)) * 1.22, y, math.cos(PI * (i / 16 - .5)) * 1.22) for i in range(17)], .02, 5) for y in (.24, 1.08)]
    if c: pshop(q, L, r, c, pier=kd not in 'wO-')
    else:
        lo = [O(L / 2, 1.75, 4.15, 1.2)] if kd in 'SWPB' else []; panel(q, PK, 0, L, -.1, g, lo, .28); [(pwin(q, o, r), trim(q, PT, o, .1, .04)) for o in lo]; band(q, PT, -.02, L + .02, g - .35, .3, .12); plinth(q, 'curb', 0, L, [], .95, .1)
        if kd == 'S': q.box('black', L / 2 - .35, L / 2 + .35, .3, .75, .09, .105)
    q.run(PT, -.05, L + .05, [(0, H - .62), (.08, H - .6), (.1, H - .42), (.24, H - .36), (.28, H - .2), (.5, H - .1), (.54, H + .02), (0, H + .05)])
    if kd == 'P': pavroof(q, L, H)
def pavroof(p, L, H):
    """Steep hipped cap of a corner pavilion with a round attic window and a stone finial."""
    a, b, d = -.6, L + .6, -L; y = H + .06; p.box('soffit', a, b, H - .02, y, d, .6); B = [(0, y), (.42, y + .55), (.72, y + 1.6), (.95, y + 3.3)]
    for (i0, y0), (i1, y1) in zip(B, B[1:]): hip(p, 'c:#43454a', a, b, .6, d, i0, i1, y0, y1)
    p.box('zinc', a + .85, b - .85, y + 3.28, y + 3.42, d + .85, -.25); hip(p, 'c:#43454a', a + .9, b - .9, -.3, d + .9, 0, min(b - a - 1.8, -d - 1.2) / 2 - .02, y + 3.4, y + 4.7); p.at(L / 2, y + 4.55, (d + .6) / 2).lathe(PL_, [(.24, 0), (.26, .15), (.13, .25), (.12, .4), (.27, .55), (.3, .75), (.2, .95), (.06, 1.05), (.1, 1.15), (0, 1.25)], 12); p.run('zinc', a, b, [(.6, y - .06), (.72, y - .03), (.74, y + .1), (.7, y + .1), (.6, y + .02)]); eyebrow(p, L / 2, y + .75, .0, min(2.0, L * .42), .85)
def ptower(p, L, H, r):
    """Stair tower towards Hatvan utca: rounded oriel over the gate, white shaft, eight-sided bell stage and copper dome."""
    g = 5.3; f = p.at(0, 0, .3); x = L / 2; w0, w1, d = 1.75, .95, .85; o = O(x, .1, 3.7, 1.9, depth=.4); rows, fh = wrows(H); s_ = 'ashlarL'; panel(f, s_, 0, L, -.1, g, [o], .4); gate(f, o); f.ring('pl:#cdc2ac', o.path(.2, 0), o.path(), -.02, .08); panel(f, PK, 0, x - w0, g, H, []); panel(f, PK, x + w0, L, g, H, []); [p.box(s_ if y < g else PK, *sorted((a, a + e * .02)), y, z, 0, .3) for a, e in ((0, 1), (L, -1)) for y, z in ((-.1, g), (g, H))]
    [rope(f, a, g + .1, H - .7, w=.26) for a in (.25, .75, L - .75, L - .25) if min(abs(a - x + w0), abs(a - x - w0)) > .1]; band(f, PT, 0, L, g - .1, .25, .14); pts = [(x - w0, 0), (x - w1, d), (x + w1, d), (x + w0, 0)]
    for (a, za), (b, zb) in zip(pts, pts[1:]):
        l = math.hypot(b - a, zb - za); q = f.at(a, 0, za, ry=-math.atan2(zb - za, b - a)); oo = [O(l / 2, y0, y1, l - .36) for y0, y1 in rows]; panel(q, PK, 0, l, g - .3, H, oo, .24); [pwin(q, u, r) for u in oo]; [relief(q, l / 2, rows[j][1] + .32, rows[j + 1][0] - .32, (l - .36) * .84) for j in (0, 1)]; [q.box(PT, *sorted((u, u + e * .13)), g, H - .6, -.03, .09) for u, e in ((0, 1), (l, -1))]; q.run(PT, -.06, l + .06, [(0, H - .6), (.1, H - .55), (.14, H - .3), (.34, H - .15), (.36, H), (0, H + .04)])
    for i, (s0, y0, s1, y1) in enumerate(((1, g - .3, .8, g - .62), (.8, g - .62, .45, g - .95), (.45, g - .95, .12, g - 1.15))): f.add(PT, [(x + (a - x) * s, y, z * s) for s, y in ((s1, y1), (s0, y0)) for a, z in pts], [(j, j + 1, 5 + j, 4 + j) for j in range(3)])
    f.add(PT, [(x + (a - x) * .12, g - 1.15, z * .12) for a, z in pts], [(3, 2, 1, 0)]); f.add('c:#43454a', [(a + (.2 if a > x else -.2), H + .03, z + (.25 if z else 0)) for a, z in pts] + [(x, H + .8, -.05)], [(0, 1, 4), (1, 2, 4), (2, 3, 4)]); f.run(PT, 0, L, [(0, H - .45), (.12, H - .4), (.3, H - .15), (.32, H), (0, H + .04)])
    c = f.at(x, H, -L / 2 + .15); h = L / 2 - .15; k = PL_; h1, h2, h3 = 4.8, 5.95, 10.4; c.box(k, -h, h, -.1, h1, -h, h)
    for i in range(4):
        q = c.at(ry=i * PI / 2).at(0, 0, h); [rope(q, s * u, .1, h1 - .25, k, .24) for s in (-1, 1) for u in (h - .15, h - .75)]; relief(q, 0, 1.7, 3.3, 1.7, k); q.run(k, -h - .1, h + .1, [(0, h1 - .22), (.1, h1 - .16), (.16, h1 - .04), (.16, h1), (0, h1 + .02)]); q.box(k, -h, h, h1, h2, -h, .06); [relief(q.at(0, 0, .06), (j - 2.5) * h / 3.1, h1 + .15, h2 - .15, h / 3.8, k) for j in range(6)]; q.run(k, -h - .12, h + .12, [(.06, h2 - .06), (.18, h2), (.18, h2 + .08), (0, h2 + .1)])
        n_ = c.at(ry=i * PI / 2 + PI / 4).at(0, h2, 2.3); n_.box(k, -.38, .38, 0, 1.15, -.3, .38); n_.box('black', -.17, .17, .25, .9, .38, .39); n_.run('verdigris', -.5, .5, [(-.3, 1.15), (.5, 1.12), (.5, 1.2), (-.3, 1.42)]) # small hoods on the corners
    a8 = c.at(ry=PI / 8); a8.lathe(k, [(2.4, h2), (2.28, h3 - .3), (2.42, h3 - .2), (2.46, h3)], 8); co = math.cos(PI / 8); a8.lathe('verdigris', [(2.56, h3 - .04), (2.5, h3 + .1), (1.75, h3 + .5)], 8)
    for i in range(8):
        q = c.at(ry=i * PI / 4).at(0, 0, 2.31 * co); [rope(q, s * .72, h2 + .1, h3 - .35, k, .2) for s in (-1, 1)]
        if i % 2 == 0: q.box('black', -.24, .24, h2 + .35, h3 - .65, -.02, .03); q.ring(k, O(0, h2 + .35, h3 - .65, .48).path(.12), O(0, h2 + .35, h3 - .65, .48).path(), 0, .1)
        else: q.box(k, -.2, .2, h2 + 1.6, h3 - .5, 0, .09)
    pr = [(1.8, 0), (1.84, .4), (1.76, 1.0), (1.55, 1.7), (1.22, 2.4), (.82, 3.0), (.52, 3.5), (.36, 4.0), (.2, 4.45), (.07, 4.7), (.05, 6.1), (0, 6.12)]; c.lathe('chRoof', [(a, h3 + .45 + b) for a, b in pr], 24); [c.tube('verdigris', [(math.sin(2 * PI * i / 16) * (a + .01), h3 + .45 + b, math.cos(2 * PI * i / 16) * (a + .01)) for a, b in pr[1:9]], .035, 5) for i in range(16)]; c.at(0, h3 + 6.65, 0).ball('verdigris', .3, 12, 8)
def bez(q, n=48): return [tuple(sum(math.comb(len(q) - 1, j) * t ** j * (1 - t) ** (len(q) - 1 - j) * v[c] for j, v in enumerate(q)) for c in (0, 1)) for i in range(n + 1) for t in [i / n]]
def along(P_, d):
    """Point at distance d on a polyline."""
    for a, b in zip(P_, P_[1:]):
        L = math.dist(a, b)
        if d <= L + 1e-6: return (a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L)
        d -= L
    return P_[-1]
OCH, FON = 'c:#c6aa68', 'c:#7d9540'
# Hatvan utca 1 / Múzeum utca 2, the Bishop's Palace: three outlines of the map are one building. A run is (outline points, or the control points of a curve; bays as kind and width; shopfront colour)
PAL = {487010953: [([(-71.08, 72.96), (-71.323, 87.58)], (('P', 5.4), ('W', 9.2)), OCH, 0), ([(-71.323, 87.58), (-71.351, 89.46), (-72.9, 90.99), (-74.78, 91.0)], (('-', .7), ('w', 1.3), ('w', 1.3), ('w', 1.3), ('-', .7)), OCH, 1), ([(-74.78, 91.0), (-78.4, 91.02)], (('W', 1),), OCH, 0), ([(-78.4, 91.02), (-104.15, 91.18)], (('S', 1),) * 9, None, 0), ([(-77.53, 73.06), (-71.08, 72.96)], (('W', 1),), OCH, 0), ([(-77.6, 56.23), (-77.53, 73.06)], (('B', 3.5), ('W', 2.9), ('bow', 4), ('W', 2.9), ('B', 3.5)), None, 0)],
 312561591: [([(-81.84, 34.68), (-77.557, 36.355)], (('T', 1),), FON, 0), ([(-77.557, 36.355), (-73.58, 37.91), (-70.05, 43.18), (-70.23, 46.58)], (('O', 1.05), ('O', 1.05), ('w', 1.3), ('w', 1.3), ('w', 1.3), ('O', 1.1), ('O', 1.1), ('w', 1.3), ('w', 1.3), ('w', 1.3), ('-', .6)), FON, 1), ([(-70.23, 46.58), (-70.75, 56.23)], (('W', 4.2), ('P', 5.4)), FON, 0), ([(-70.75, 56.23), (-77.6, 56.23)], (('W', 1),), FON, 0)],
 312561589: [([(-94.25, 31.5), (-81.84, 34.68)], (('P', 4.2), ('W', 3.1), ('tower', 5.5)), 'c:#3b5a4a', 0)]}
def palace(w, bid, poly, H, r, cov):
    """Draws all walls and the slate mansard; returns nothing. Fronts not listed above stand in yards and stay plain."""
    done = []; ro = []
    for q, bays, c, cv in PAL[bid]:
        P_ = bez(q) if cv else q; L = sum(math.dist(a, b) for a, b in zip(P_, P_[1:])); s = L / sum(b[1] for b in bays); d = 0; done.append(q)
        for kd, l in bays:
            a, b = along(P_, d), along(P_, min(d + l * s, L)); d += l * s; l = math.dist(a, b); f = w.at(frame(a, b))
            if kd == 'tower': ptower(f, l, H, r)
            elif kd == 'bow': pbow(f, l, H, r)
            else: pbay(f, l, H, kd, r, c if not (bid == 487010953 and kd == 'B') else OCH)
        if len(q) == 2 and not cv and bid != 312561589 and len(bays) < 4: v = w.at(frame(*q)); pipe(v, L - .12, H - .5, 'verdigris'); v.box('verdigris', L - .3, L + .02, H - .7, H - .25, .02, .34)
        if len(q) == 2 and bays[0][0] in 'ST': v = w.at(frame(*q)); [eyebrow(v, L * u, H + .95, .05) for u in ((.5,) if L < 6 else (.2, .5, .8))]
        if cv and bid == 312561591: a, b = along(P_, L * .38), along(P_, L * .5); eyebrow(w.at(frame(a, b)), 0, H + .95, .0)
    for a, b in zip(poly, poly[1:] + poly[:1]):
        L = math.dist(a, b); m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        if L < .05 or any(segdist(*m, u, v)[0] < .3 for q in done for u, v in zip(q, q[1:])): continue
        f = w.at(frame(a, b)); n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L)
        if cov(m[0] + n[0] * .8, m[1] + n[1] * .8) or L < 2.4: wallp(f, PK, L, -.1, H, [])
        else: k = max(1, round(L / 3.2)); [pbay(f.at(i * L / k, 0, 0), L / k, H, 'S', r) for i in range(k)]
    R = [q for q in poly if min(math.dist(q, z) for z in ((-92.85, 68.53), (-93.81, 70.23), (-92.45, 72.25))) > .1] # a small stair turret in the yard keeps a flat top
    for q, _, _, cv in PAL[bid]:
        if cv:
            for z in q[1:-1] if bid == 312561591 else [(-71.38, 90.98)]:
                i = min(range(len(R)), key=lambda i: math.dist(R[i], z)); R.pop(i)
            R[i:i] = bez(q, 10)
    prof = [(.5, H), (.52, H + .12), (.2, H + .75), (-.35, H + 1.9), (-.95, H + 3.2), (-1.05, H + 3.4), (-3.0, H + 4.3)]; (w.tris('roof2', [[(-90.53, 68.12), (-89.83, 72.15), (-92.45, 72.25), (-93.81, 70.23), (-92.85, 68.53)]], H - .02) if bid == 487010953 else None); w.sweep('c:#43454a', R, prof); w.sweep('zinc', R, [(-.93, H + 3.14), (-.86, H + 3.24), (-.95, H + 3.42), (-1.1, H + 3.44)]); w.sweep('verdigris', R, [(.52, H + .02), (.55, H - .06), (.63, H - .08), (.69, H), (.7, H + .1), (.66, H + .1), (.62, H), (.52, H + .06)])
    top = Geo(); P(top).sweep('c:#43454a', R, [(-3.0, 0), (-3.0, 1)]); w.tris('c:#43454a', [[(top.v[i * 2][0], -top.v[i * 2][2]) for i in range(len(R))]], H + 4.3)
    xs, ys = [q[0] for q in R], [q[1] for q in R]
    for _ in range(9): # chimneys along the ridge
        x, y = r.uniform(min(xs), max(xs)), r.uniform(min(ys), max(ys)); d = min(segdist(x, y, a, c)[0] for a, c in zip(R, R[1:] + R[:1])) if inside(x, y, R) else 0
        if d > 2.6: q = w.at(x, H + 5.3, -y); q.box(PL_, -.4, .4, -2.6, 0, -.3, .3); q.box('curb', -.48, .48, 0, .1, -.38, .38); [q.at(s * .2, .1, 0).cyl('terra', .1, .085, .4, 10) for s in (-1, 1)]
def pbow(p, L, H, r):
    """Middle of the entrance court: rounded oriel with a stone balcony over the double passage."""
    g = 5.3; rows, fh = wrows(H); n = 5; R = L * .62; am = math.asin(min(.95, (L / 2 - .3) / R)); pts = [(L / 2 + math.sin(a) * R, (math.cos(a) - math.cos(am)) * R) for a in [am * (2 * i / n - 1) for i in range(n + 1)]]; [panel(p, PK, a, b, g, H, []) for a, b in ((0, .3), (L - .3, L))]
    for i, ((a, za), (b, zb)) in enumerate(zip(pts, pts[1:])):
        l = math.hypot(b - a, zb - za); q = p.at(a, 0, za, ry=-math.atan2(zb - za, b - a)); oo = [O(l / 2, y0, y1, l - .2) for y0, y1 in rows] if 0 < i < n - 1 else []; panel(q, PK, 0, l, g, H, oo, .2); [pwin(q, o, r) for o in oo]; [relief(q, l / 2, rows[j][1] + .32, rows[j + 1][0] - .32, l * .8) for j in (0, 1) if oo]; (None if oo else rope(q, l / 2, g + .1, H - .7)); q.run(PT, -.05, l + .05, [(0, H - .6), (.1, H - .55), (.28, H - .2), (.5, H - .1), (.54, H + .02), (0, H + .05)]); y = rows[2][0] - .25; q.run(PT, -.12, l + .12, [(0, y - .5), (.3, y - .32), (.62, y - .1), (.66, y), (.0, y + .02)]); q.box(PT, -.12, l + .12, y, y + .95, .5, .64); relief(q.at(0, 0, .64), l / 2, y + .12, y + .85, l * .8)
    s = 'pl:#b9b3a6@.6'; W = L + 4.6; f = p.at(-2.3, 0, .55); ga = [O(W * u, -.1, 3.6, W * .33, depth=.6) for u in (.27, .73)]; panel(f, s, 0, W, -.1, g + .15, ga, .6); f.box(s, 0, W, g + .1, g + .2, -.55, .08); [f.box(s, a, a + .001, -.1, g + .15, -.55, 0) for a in (0, W)]; panel(p, PK, 0, L, -.1, g, [])
    for o in ga: f.poly('room', o.path(), -.6); [f.box('iron', o.x - o.w / 2 + o.w * i / 18 - .012, o.x - o.w / 2 + o.w * i / 18 + .012, 0, 3.6, -.5, -.47) for i in range(19)]; [f.box('iron', o.x - o.w / 2, o.x + o.w / 2, y - .03, y + .03, -.51, -.46) for y in (.15, 1.9, 3.0)]
    [lantern(f, x, 3.9) for x in (.35, W - .35)]
def kalvin17(p, W, H, r):
    k, t, b = 'pl:#ead9a4', 'pl:#efe3ba', 'brickP'; n = max(1, round(W / 3.35)); w = W / n; g = H * .455; up = [O((i + .5) * w, H * .53, H * .715, 1.25) for i in range(n)]; lo = [O((i + .5) * w, 1.5, 4.2, 1.35) for i in range(n)]
    if W > 20: m = n // 2; lo[m] = O((m + .5) * w, .1, 4.3, 1.9, .5, depth=.4)
    wallp(p, k, W, -.1, g, lo); wallp(p, b, W, g, H - 1.6, up); wallp(p, t, W, H - 1.6, H, []); rust(p, k, 0, W, 1.1, g - .15, lo, .5, .045)
    for o in lo: gate(p, o) if o.y0 < 1 else cas(p, o, 'c:#4d4034', .25, .7, 2, r)
    for i, o in enumerate(up): cas(p, o, 'c:#4d4034', .25, .7, 2, r); trim(p, t, o, .22, .1); ped(p, t, o.x, o.y1 + .35, 1.05, .4, .28); [cons(p, t, o.x + s * .8, o.y1 + .35, .15, .4, .2) for s in (-1, 1)]; p.box(t, o.x - .85, o.x + .85, g + .3, o.y0 - .15, 0, .08); p.at(o.x, o.y1 + 1.45, .02, rx=PI / 2).lathe(t, [(.34, 0), (.34, .06), (.26, .09), (.22, .05), (0, .07)], 24)
    [pil(p, t, min(max(i * w, .32), W - .32), .55, g + .3, H - 1.4, .13, 'cor') for i in range(n + 1)]; band(p, t, 0, W, g - .05, .36, .2); cornice(p, t, 0, W, H - 1.45, 1.4, .8, .7); p.run('pl:#c9bb90', 0, W, [(.12, -.1), (.12, .95), (.04, 1.05), (0, 1.06)])
    if W > 20: balcony(p, t, W * .5 - 1.8, W * .5 + 1.8 + w * .5, g + .32, 1.2, True, 3)
def sub(p, W, H, r):
    k, t = 'pl:#dfe3e2', 'pl:#8f979a'; n = max(1, round(W / 2.9)); w = W / n; up = [O((i + .5) * w, H * .59, H * .84, 1.15) for i in range(n)]; lo = [O((i + .5) * w, .1 if i % 2 else .75, 2.95, 1.35, True) for i in range(n)]
    wallp(p, k, W, -.1, H, up + lo)
    for i, o in enumerate(lo): shopf(p, o, 'c:#30363a', r, door=bool(i % 2)); trim(p, t, o, .1, .03, False)
    for o in up: cas(p, o, 'c:#3b4247', .16, .66, 2, r); trim(p, t, o, .14, .05); p.box(t, o.x - .6, o.x + .6, o.y1 + .2, o.y1 + .42, 0, .05)
    band(p, k, 0, W, H * .5, .3, .14); band(p, k, 0, W, H * .43, .16, .08); cornice(p, k, 0, W, H - .55, .55, .5); plinth(p, t, 0, W, lo, .6)
def pink(p, W, H, r):
    k, t, s_ = 'pl:#cf7f7d', 'pl:#e7c4b4', 'pl:#c9b7a4'; g = H * .335; n = max(1, round(W / 5.2)); w = W / n; ops = [O((i + .5) * w + s * .78, y0, y1, 1.15, True) for i in range(n) for s in (-1, 1) for y0, y1 in ((H * .42, H * .59), (H * .705, H * .865))] if W > 3 else []; lo = [O((i + .5) * w, .1, 4.1, 3.1, 1.2, depth=.4) for i in range(n)] if W > 3 else []
    wallp(p, k, W, g, H, ops); wallp(p, s_, W, -.1, g, lo); rust(p, s_, 0, W, .4, g - .1, lo, .42, .04)
    for i, o in enumerate(lo): shopf(p, o, 'c:#3b2a22', r, door=i % 2 == 0); vous(p, s_, o, .4, .08)
    for o in ops: cas(p, o, 'c:#efe6da', .22, .62, 2, r); trim(p, t, o, .16, .07)
    if W > 3: [pil(p, t, min(max(i * w, .3), W - .3), .45, g + .3, H - 1, .12, 'cor') for i in range(n + 1)]; [(balcony(p, t, (i + .5) * w - 1.8, (i + .5) * w + 1.8, y, 1.0) if i % 2 == 0 else None) for i in range(n) for y in (H * .405, H * .69)]
    band(p, t, 0, W, g, .3, .2); band(p, t, 0, W, H * .65, .25, .14); cornice(p, t, 0, W, H - .9, .9, .7, .6)
def piac18(p, W, H, r):
    k, t = 'pl:#e3cab4', 'pl:#efe6d6'; n = max(1, round(W / 3.7)); w = W / n; g = H * .3; m = n // 2; lo = [O((i + .5) * w, .1 if i == m else 1.1, 4.4 if i == m else 3.9, 2.3 if i == m else 1.5, True, depth=.35) for i in range(n)]; a = [O((i + .5) * w, H * .38, H * .53, 1.3) for i in range(n)]; b = [O((i + .5) * w, H * .68, H * .85, 1.35 if abs(i - m) > 1 else 1.7, 0 if abs(i - m) > 1 else True) for i in range(n)]
    wallp(p, k, W, g, H, a + b); wallp(p, t, W, -.1, g, lo); rust(p, 'pl:#dcc0a8', 0, W, .6, g - .1, lo, .42, .06)
    for i, o in enumerate(lo): (gate(p, o) if i == m and W > 20 else cas(p, o, 'c:#46382d', .3, .66, 2, r)); vous(p, t, o, .4, .08)
    for o in a: cas(p, o, 'c:#46382d', .24, .7, 2, r); trim(p, t, o, .16, .06); p.run(t, o.x - 1, o.x + 1, [(0, o.y1 + .3), (.22, o.y1 + .4), (.24, o.y1 + .5), (0, o.y1 + .53)]); p.at(o.x, o.y1 + .28, .06, s=(1, 1.2, .5)).ball(t, .16, 9, 6)
    for o in b: cas(p, o, 'c:#46382d', .24, .7, 2, r); trim(p, t, o, .18, .07); (ped(p, t, o.x, o.y1 + .35, 1.1, .4, .3), [cons(p, t, o.x + s * .85, o.y1 + .35, .16, .5, .2) for s in (-1, 1)]) if not o.arch else None
    band(p, t, 0, W, g, .3, .18); band(p, t, 0, W, H * .61, .3, .2); cornice(p, t, 0, W, H - 1.1, 1.1, .85, .8); quoins(p, t, 0, g + .3, H - 1.1); quoins(p, t, W, g + .3, H - 1.1, -1); plinth(p, 'curb', 0, W, lo, .8)
    if W > 30: balcony(p, t, W * .5 - w * 1.4, W * .5 + w * 1.4, H * .625, 1.1, True, 4)
OWN = {'modern': modern, 'modernE': modernE, 'modernN': modernN, 'peach': peach, 'cream': cream, 'yellow': yellow, 'grey': grey, 'green': green, 'greenB': greenB, 'brown': brown, 'arcade': arcade, 'white': white, 'bika': bika, 'kalvin17s': kalvin17, 'kalvin17e': kalvin17, 'subE': sub, 'subN': sub, 'pink': pink, 'piac18w': piac18, 'piac18n': piac18}
SPLIT = [(312561587, 'peach', (28.2, 31.6), (31.3, 19.6)), (312561587, 'cream', (31.3, 19.6), (34.3, 10.2)), (380776570, 'yellow', (34.3, 10.2), (41.2, -16.6)), (312561588, 'grey', (41.2, -16.6), (48, -37.2)), (4191898, 'green', (48, -37.2), (55.6, -63.5)), (4191898, 'greenB', (55.59, -63.64), (58.62, -65.82)), (4191898, 'greenB', (58.62, -65.82), (94.07, -53.73)), (4194112, 'bika', (-8, -139), (-39, -77)), (4194109, 'modernE', (-39.1, -77.9), (-51.5, -51.3)), (4194109, 'modernN', (-51.5, -51.3), (-81.8, -63.2)), (3305555, 'piac18w', (54, -146), (68, -187)), (312556662, 'kalvin17s', (-85, 102), (-70, 102)), (312556662, 'kalvin17e', (-70, 102), (-70, 139)), (312722617, 'subE', (-1.9, -161), (-5, -150)), (312722617, 'subN', (-5, -150), (-36, -160))]
ALL = {304275917: 'arcade', 244469677: 'brown', 312561580: 'white', 312722617: 'pink', 3305555: 'piac18n', 4194112: 'bika', 4194109: 'modern'}

def generic(p, W, H, r, st, n, col, sg=()):
    """Parametric stand-in for frontages without a usable photograph."""
    k = 'pl:' + col; t = 'pl:' + tone(col, .5); fr = r.choice(['c:#efece3', 'c:#4a3a2d', 'c:#e6e2d6'])
    if W < 2: wallp(p, k, W, -.1, H, []); return
    b = max(1, round(W / (3.6 if st == 'block' else 3.1))); w = W / b
    if st in ('house', 'plain'):
        ops = [O((i + .5) * w, 1.0, min(H - .7, 2.6), 1.15) for i in range(b) if st == 'house' or i % 3 == 0]; gi = b // 2 if W > 12 and st == 'house' else -1
        if gi >= 0: ops[gi] = O((gi + .5) * w, .05, min(H - .5, 2.8), 2.2, .35)
        wallp(p, k, W, -.1, H, ops); [gate(p, o) if o.w > 2 else (cas(p, o, fr, .16, .7, 2, r), trim(p, t, o, .13, .04)) for o in ops]; cornice(p, t, 0, W, H - .4, .4, .35); plinth(p, 'curb', 0, W, ops, .5, .05); return
    fh = H / n if st == 'block' else (H - 1.6) / n; g = fh * (1 if st == 'block' else 1.15); ar = r.random() < .55; ops = []; lo = []; hd = r.randrange(3)
    for i in range(b):
        x = (i + .5) * w; lo.append(O(x, .1 if st == 'shop' or i == b // 2 else .95, g - .75, w - .9 if st == 'shop' else 1.4, .35 if st == 'shop' else ar))
        for j in range(1, n): y = g + (j - 1) * (H - g - (.3 if st == 'block' else .9)) / (n - 1); ops.append(O(x, y + .85, y + (2.3 if st == 'block' else min(2.95, fh - .5)), 1.7 if st == 'block' else 1.15))
    named = {}
    for x, s in sg: named.setdefault(min(int(x / w), b - 1), s) # bays with a shop that OSM knows
    for i in named: lo[i] = O((i + .5) * w, .06, g - 1.0, w - .8)
    wallp(p, k, W, g, H, ops); wallp(p, t if st != 'block' else k, W, -.1, g, lo)
    for i, s in named.items(): malls.fascia(p, (i + .5) * w, w - .5, g - .85, s)
    for i, o in enumerate(lo): shopf(p, o, 'c:#33302c', r, door=i % 2 == 0, lit=True) if st == 'shop' or i in named or o.y0 < .5 else (cas(p, o, fr, .24, .66, 2, r), trim(p, t, o, .12, .05))
    for q, o in enumerate(ops):
        cas(p, o, fr, .2, 0 if st == 'block' else .68, 2, r)
        if st == 'block': p.box(t, o.x - .95, o.x + .95, o.y0 - .1, o.y0, 0, .1); (irail(p, o.x - 1.3, o.x + 1.3, o.y0 - .85, 1.0, 1.0, 1.0, 'm:#5c6468', False), p.box(t, o.x - 1.35, o.x + 1.35, o.y0 - 1.0, o.y0 - .85, 0, 1.1)) if int(o.x / w) % 4 == 2 else None
        else: trim(p, t, o, .14, .06); (ped(p, t, o.x, o.y1 + .25, .95, .32, .24, hd == 2) if q % (n - 1) == 0 and hd else p.run(t, o.x - .85, o.x + .85, [(0, o.y1 + .25), (.18, o.y1 + .32), (.2, o.y1 + .4), (0, o.y1 + .43)]))
    if st != 'block': band(p, t, 0, W, g - .1, .28, .15); cornice(p, t, 0, W, H - .8, .8, .6, .75 if hd == 1 else 0, .32 if hd == 2 else 0); quoins(p, t, 0, g + .2, H - .8); quoins(p, t, W, g + .2, H - .8, -1); pipe(p, .2, H - .5)
    plinth(p, 'curb', 0, W, lo, .5, .06)
def tone(c, f): return '#' + ''.join('%02x' % round(int(c[i:i + 2], 16) * (1 - f) + 245 * f) for i in (1, 3, 5))
def far(p, W, H, r, st, n, col):
    k = 'pl:' + quant(col); p.box(k, 0, W, -.1, H, -.05, 0, back=False)
    if W < 2: return
    b = max(1, round(W / 3.3)); w = W / b; n = max(1, n or round(H / 3.4)); fh = H / n
    for i in range(b):
        for j in range(n): x = (i + .5) * w; y = j * fh + fh * .3; p.box('c:#e6e2d6', x - .68, x + .68, y - .08, y + fh * .5 + .08, 0, .05, back=False); p.box('farglass', x - .58, x + .58, y, y + fh * .5, 0, .06, back=False)
    p.box('c:#d8d2c6', 0, W, H - .35, H, 0, .35)
def quant(c): return '#' + ''.join('%02x' % (round(int(c[i:i + 2], 16) / 24) * 24 if round(int(c[i:i + 2], 16) / 24) * 24 < 256 else 240) for i in (1, 3, 5))

# ---------------------------------------------------------------- roofs
def roof(b, roofs, poly, Mi, mats, near, r, others):
    p = P(M=Mi); H = b['h']
    if b['roof'] == 'flat':
        ph = max(b['rh'], .5) if b['style'] == 'key' else .4; p.tris('roof2', [poly] + [list(map(tuple, h)) for h in b.get('holes') or []], H - .05); p.sweep('curb', poly, [(0, H), (.06, H + .02), (.06, H + ph), (-.34, H + ph + .04), (-.3, H - .05)])
        if near:
            xs = [q[0] for q in poly]; ys = [q[1] for q in poly]
            for _ in range(14):
                x, y = r.uniform(min(xs), max(xs)), r.uniform(min(ys), max(ys))
                if inside(x, y, poly) and min(segdist(x, y, a, c)[0] for a, c in zip(poly, poly[1:] + poly[:1])) > 2: q = p.at(x, H, -y, ry=.4); w = r.uniform(.5, 1.3); q.box('zinc', -w, w, 0, r.uniform(.6, 1.8), -w * .6, w * .6); q.at(w + .5, 0, 0).cyl('zinc', .12, .12, 1.1, 10)
    elif 'roof0' in b:
        m = f"roof{b['roofC']}"
        for t in range(b['roof0'], b['roof0'] + b['roofN']):
            q = [Vector((roofs[(t * 3 + k) * 3], roofs[(t * 3 + k) * 3 + 2], -roofs[(t * 3 + k) * 3 + 1])) for k in range(3)]; nn = (q[1] - q[0]).cross(q[2] - q[0])
            if nn.length < 1e-5: continue
            if nn.y < 0: q = q[::-1]; nn = -nn
            nn.normalize(); g = math.hypot(nn.x, nn.z); dx, dz = (-nn.x / g, -nn.z / g) if g > .02 else (0, 1); p.add(m, q, [(0, 1, 2)], [[(v.x * -dz + v.z * dx, (v.x * dx + v.z * dz) / max(nn.y, .2)) for v in q]])
        p.sweep('soffit', poly, [(0, H + .0), (.5, H + .03), (.52, H + .1)])
        if near:
            p.sweep('zinc', poly, [(.5, H + .02), (.52, H - .06), (.6, H - .1), (.68, H - .06), (.7, H + .05), (.67, H + .05), (.64, H - .04), (.58, H - .05), (.54, H + .02)]); cx = sum(q[0] for q in poly) / len(poly); cy = sum(q[1] for q in poly) / len(poly)
            for i in range(9):
                e = r.choice(poly); t = .3 + r.random() * .45; x, y = e[0] + (cx - e[0]) * t, e[1] + (cy - e[1]) * t
                if not inside(x, y, poly): continue
                d = min(segdist(x, y, a, c)[0] for a, c in zip(poly, poly[1:] + poly[:1]))
                if d < 1.3 or d > 9: continue
                top = H + min(b['rh'], d * .75) + 1.4; q = p.at(x, top, -y, ry=.0); q.box('chimney', -.45, .45, -3, 0, -.3, .3); q.box('curb', -.53, .53, 0, .1, -.38, .38); [q.at(s * .22, .1, 0).cyl('terra', .1, .085, .35, 10) for s in (-1, 1)]
    o = obj((b.get('name') or 'Ház') + ' tető', p.g.mesh('Tető', mats), Mi.inverted(), 'Házak – tér' if near else 'Házak – környék'); return o
def dormers(p, W, H, kind, k='roof1'):
    if kind == 'tri': # triangular attic windows of the arcade
        n = max(1, round(W / 4.9))
        for i in range(n):
            x = (i + .5) * W / n; q = p.at(x, H + 1.1, -.45); q.add('glass', [(-.75, 0, .02), (.75, 0, .02), (.32, 1.25, .02), (-.32, 1.25, .02)], [(0, 1, 2, 3)]); q.ring('timber', [(-1.0, -.12), (1.0, -.12), (.42, 1.45), (-.42, 1.45)], [(-.75, 0), (.75, 0), (.32, 1.25), (-.32, 1.25)], -.2, .12); q.add('roof3', [(-1.0, -.12, .12), (-.42, 1.45, .12), (.42, 1.45, .12), (1.0, -.12, .12), (-1.0, -.12, -.6), (-.42, 1.45, -2.2), (.42, 1.45, -2.2), (1.0, -.12, -.6)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6)])
    else:
        n = max(1, round(W / 5.2))
        for i in range(n):
            x = (i + .5) * W / n; q = p.at(x, H + .55, -.3); o = O(0, .5, 2.0, 1.15, .3); q.prism('pl:#b9b2a4@.6', [(-.95, 0), (.95, 0), (.95, 2.0), (-.95, 2.0)], -2.6, 0); q.poly('glass', o.path(), .02); q.ring('c:#e6e2d6', o.path(.1), o.path(), 0, .1); q.box('c:#e6e2d6', -.03, .03, .5, 1.98, 0, .06); arc = O(0, 0, 2.5, 2.3, .5).path()[2:]; q.ring('pl:#b9b2a4@.6', [(a, b + .14) for a, b in arc], arc, -.1, .25, closed=False); q.prism('pl:#b9b2a4@.6', arc, -.1, .05); q.add('chRoof', [(a, b + .15, z) for z in (.25, -3) for a, b in arc], [(j, j + 1, len(arc) + j + 1, len(arc) + j) for j in range(len(arc) - 1)])
def bikadome(p):
    """South corner tower: eight-sided stage with pinnacles, steep concave slate helm, open lantern and spire."""
    t, k = 'pl:#dcd6c6@.55', 'slate'; n = 8; c = math.cos(PI / n); p = p.at(ry=PI / 8)
    p.lathe(t, [(4.5, 14), (4.5, 20.3), (4.9, 20.5), (5.0, 21.0), (4.6, 21.1), (4.45, 21.2), (4.45, 24.0), (4.8, 24.2), (4.95, 24.6), (4.5, 24.7)], n)
    prof = [(4.65, 24.7), (4.2, 25.5), (3.65, 26.6), (3.1, 27.9), (2.65, 29.3), (2.3, 30.8), (2.1, 32.0)]; p.lathe(k, prof, n)
    p.lathe('zinc', [(2.1, 32), (2.45, 32.1), (2.45, 32.35), (1.7, 32.4)], n); p.lathe('room', [(.95, 32.4), (.95, 34.4)], n); [p.at(ry=2 * PI * i / n).at(0, 32.4, 1.55).cyl('c:#e6e2d6', .13, .11, 2.0, 8) for i in range(n)]; p.lathe('zinc', [(1.6, 34.4), (1.95, 34.5), (1.95, 34.7), (1.8, 34.75)], n)
    p.lathe(k, [(1.8, 34.75), (1.5, 35.4), (.9, 36.2), (.45, 37.0), (.3, 37.6), (.38, 37.9), (.1, 38.4), (.05, 41), (0, 41.1)], n); p.at(0, 39.4, 0).ball('gold', .2, 10, 8)
    for i in range(n):
        a = 2 * PI * i / n; p.tube('zinc', [(math.sin(a) * (q + .03), y, math.cos(a) * (q + .03)) for q, y in prof], .1, 6); q = p.at(ry=a + PI / n).at(0, 0, 4.45 * c); o = O(0, 21.7, 23.5, 1.5, True); q.poly('glass', o.path(), .03); q.ring(t, o.path(.16), o.path(), 0, .14); q.box('c:#e8e4d8', -.04, .04, 21.7, 23.4, .03, .09)
        if i % 2 == 0: # small gabled windows at the foot of the helm
            f = p.at(ry=a + PI / n).at(0, 0, 3.55 * c); g = O(0, 25.3, 26.9, 1.0, True); f.prism(t, g.path(.28), -.8, .7); f.poly('glass', g.path(), .73); f.ring('c:#e8e4d8', g.path(.12), g.path(), .7, .8)
        else: f = p.at(ry=a + PI / n).at(0, 0, 4.7); f.lathe(t, [(.5, 21), (.5, 24.9), (.62, 25.0), (.62, 25.25), (.5, 25.3)], 8); f.lathe(k, [(.58, 25.3), (.4, 26.0), (.18, 26.9), (.05, 28.2), (0, 28.25)], 8); f.at(0, 28.3, 0).ball('gold', .1, 8, 6)
def build(city, roofs, mats, mk):
    global malls
    from matlib import DEF, flat
    import malls; OWN.update(malls.OWN); ALL.update(malls.ALL)
    import mats as MM
    DEF['farglass'] = lambda: flat('Távoli ablak', '#20282c', .12); near_c = (2, -25); bs = city['buildings']; bb = []
    for b in bs: q = ccw(b['p']); bb.append((q, min(x for x, _ in q) - 1, max(x for x, _ in q) + 1, min(y for _, y in q) - 1, max(y for _, y in q) + 1))
    SG = malls.signs(city, [q[0] for q in bb])
    def covered(x, y, me): return any(i != me and a <= x <= c and d <= y <= e and inside(x, y, q) for i, (q, a, c, d, e) in enumerate(bb))
    for bi, b in enumerate(bs):
        poly = bb[bi][0]; d = min(segdist(near_c[0], near_c[1] * 1, a, c)[0] for a, c in zip(poly, poly[1:] + poly[:1])); near = d < 165 or b['id'] in ALL or any(math.dist(q, (x, y)) < e for q in poly for x, y, e in malls.NEAR)
        if d > 700 or b['style'] == 'nave': pass
        t0 = len(TEXTS); r = random.Random(b['id']); L, i0 = max((math.dist(a, poly[(i + 1) % len(poly)]), i) for i, a in enumerate(poly)); a, c = poly[i0], poly[(i0 + 1) % len(poly)]; M0 = frame(a, c); Mi = M0.inverted(); g = Geo(); H = b['h']; name = b.get('name') or {'peach': 'Kossuth tér – Árkád Kávézó'}.get('') or f"Épület {b['id']}"; w = P(g, Mi)
        if b['id'] in malls.MALL: malls.MALL[b['id']](w, b, poly, r, city); TEXTS[t0:] = [(x[0], M0 @ x[1], *x[2:]) for x in TEXTS[t0:]]; obj(name, g.mesh(name, mats), M0, 'Házak – tér'); continue
        if b['id'] in PAL: # one building in the photographs; the map's 15.5 m for the Hatvan utca part is an estimate, the eaves are level
            palace(w, b['id'], poly, 20.0, r, lambda x, y: covered(x, y, bi)); obj(name, g.mesh(name, mats), M0, 'Házak – tér'); continue
        for ring_, hole in [(poly, False)] + [(ccw(h)[::-1], True) for h in b.get('holes') or []]:
            for i, u in enumerate(ring_):
                v = ring_[(i + 1) % len(ring_)]; W = math.dist(u, v)
                if W < .05: continue
                segs = []
                for (bid, tex, A, B) in SPLIT:
                    if bid != b['id'] or hole: continue
                    (da, ta), (db, tb) = segdist(*A, u, v), segdist(*B, u, v)
                    if da < 2.6 and db < 2.6 and tb - ta > .02 and (tb - ta) * W > .6 * math.dist(A, B): segs.append([ta, tb, tex])
                segs.sort()
                if segs:
                    if segs[0][0] * W < 1.6: segs[0][0] = 0
                    if (1 - segs[-1][1]) * W < 1.6: segs[-1][1] = 1
                    o = []; t = 0
                    for s in segs: o += ([[t, s[0], None]] if s[0] - t > .01 else []) + [s]; t = s[1]
                    if t < .99: o.append([t, 1, None])
                    segs = o
                else: segs = [[0, 1, None]]
                for ta, tb, tex in segs:
                    A = (u[0] + (v[0] - u[0]) * ta, u[1] + (v[1] - u[1]) * ta); B = (u[0] + (v[0] - u[0]) * tb, u[1] + (v[1] - u[1]) * tb); l = math.dist(A, B); f = w.at(frame(A, B)); n = [(B[1] - A[1]) / l, -(B[0] - A[0]) / l]; mx, my = (A[0] + B[0]) / 2 + n[0] * .8, (A[1] + B[1]) / 2 + n[1] * .8
                    if covered(mx, my, bi) and not tex: wallp(f, 'pl:' + b['c'] if near else 'pl:' + quant(b['c']), l, -.1, H, []); continue
                    fn = tex or (ALL.get(b['id']) if not hole and l > 2.2 else None)
                    fn = fn and malls.pick(b['id'], fn, mx, my); sg = [] if hole or segs != [[0, 1, None]] and not tex else [((x / W - ta) * W, s) for x, s in SG.get(bi, {}).get(i, []) if ta <= x / W <= tb]
                    if near and (fn or b['style'] in ('house', 'plain')): [malls.blade(f, x, s, r, min(3.55, H - 1.2)) for x, s in sg]
                    if fn: OWN[fn](f, l, H, r, **({'main': True} if tex == 'bika' else {})); (dormers(f, l, H, 'tri') if fn == 'arcade' and l > 4 and d < 200 else dormers(f, l, H, 'seg') if fn == 'grey' and tex and b['roof'] != 'flat' else None)
                    elif b['style'] == 'nave': wallp(f, 'whiteStone', l, -.1, H, [])
                    elif near and not hole: generic(f, l, H, r, 'shop' if malls.street(mx, my) else b['style'] if b['style'] != 'key' else 'classic', b.get('n') or max(2, round(H / 3.9)), b['c'], sg)
                    else: far(f, l, H, r, b['style'], b.get('n') or 0, b['c'])
        if b['id'] in malls.CORNER: q = min(poly, key=lambda v: math.dist(v, malls.CORNER[b['id']])); e = (sum(v[0] for v in poly) / len(poly) - q[0], sum(v[1] for v in poly) / len(poly) - q[1]); m = math.hypot(*e); malls.bay(w.at(q[0] + e[0] / m * .4, 0, -(q[1] + e[1] / m * .4)), H); malls.dome(w.at(q[0] + e[0] / m * 3.2, 0, -(q[1] + e[1] / m * 3.2)), H + 1.2)
        if b['id'] == 4194112: q = min(poly, key=lambda q: math.dist(q, (-8.46, -139.61))); bikadome(w.at(q[0] - 3.4, 0, -(q[1] + 1.6)))
        TEXTS[t0:] = [(x[0], M0 @ x[1], *x[2:]) for x in TEXTS[t0:]]
        o = obj(name, g.mesh(name, mats), M0, 'Házak – tér' if near else 'Házak – környék'); roof(b, roofs, poly, Mi, mats, near, r, bs)
    flush(mats)
def flush(mats):
    font = {}
    for s, M, size, mat, fnt, ex in TEXTS:
        c = bpy.data.curves.new('Felirat ' + s, 'FONT'); c.body = s; c.size = size; c.resolution_u = 12 if size > 1.2 else 3; c.extrude = ex; c.align_x = 'CENTER'; c.materials.append(mats(mat)); path = {'script': 'C:/Windows/Fonts/segoesc.ttf', 'sans': 'C:/Windows/Fonts/arialbd.ttf'}.get(fnt, 'C:/Windows/Fonts/georgiab.ttf')
        try: font.setdefault(path, bpy.data.fonts.load(path, check_existing=True)); c.font = font[path]; c.font.pack()
        except RuntimeError: pass
        o = obj('Felirat ' + s, c, M, 'Feliratok'); o.matrix_world = C @ M @ I
    TEXTS.clear()
