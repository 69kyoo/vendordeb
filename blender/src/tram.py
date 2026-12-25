"""Articulated tram of the type seen on the square (white and blue, no. 504), after a licensed photograph; interior simplified."""
from lib import *
from ground import dens, smooth
from houses import text
HW = 1.2
def scaled(pl, e): x = [q[0] for q in pl]; c = (min(x) + max(x)) / 2; h = max(x) - c; return [(c + (a - c) * (1 - e / h), b * (1 - e / HW)) for a, b in pl]
def loft(p, k, pl, lv):
    n = len(pl); v = [(x, y, -z) for e, y in lv for x, z in scaled(pl, e)]; p.add(k, v, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(lv) - 1) for i in range(n)] + [tuple((len(lv) - 1) * n + i for i in range(n))])
NOSE = [(0, -HW), (.5, -1.19), (1.0, -1.1), (1.35, -.95), (1.52, -.7), (1.6, -.35), (1.62, 0), (1.6, .35), (1.52, .7), (1.35, .95), (1.0, 1.1), (.5, 1.19), (0, HW)]
def side(q, L, spec):
    ops = [O(x, .42 if d else 1.42, 2.62, w, .12, 'door' if d else 'win') for x, w, d in spec]
    for k, a, b in (('ty', .55, .72), ('tb', .38, .55), ('tb', .72, 1.05), ('tw', 1.05, 2.78), ('tb', 2.78, 2.95)):
        cut = sorted((o.x - o.w / 2, o.x + o.w / 2) for o in ops if o.kind == 'door' and b <= 1.06)
        if k == 'tw': panel(q, k, 0, L, a, b, [O(o.x, max(o.y0, a), o.y1, o.w, o.arch) for o in ops], .05); continue
        x = 0
        for l, r in cut + [(L, L)]: q.box(k, x, l, a, b, -.05, .004 if k == 'ty' else 0); x = r
    for o in ops:
        q.ring('rubber', o.path(.03), O(o.x, o.y0 + .04, o.y1 - .04, o.w - .08, .1).path(), -.04, .012); q.poly('glass', o.path(), -.02)
        if o.kind == 'door': [q.box('tw', o.x + s * o.w / 4 - o.w / 4 + .05, o.x + s * o.w / 4 + o.w / 4 - .05, .46, .98, -.03, -.005) for s in (-1, 1)]; q.box('rubber', o.x - .025, o.x + .025, .42, 2.6, -.03, .015); q.box('rubber', o.x - o.w / 2, o.x + o.w / 2, .34, .42, -.35, .02)
        else: q.box('rubber', o.x - o.w / 2, o.x + o.w / 2, 2.12, 2.15, -.03, .008)
def section(L, spec, nose=0):
    """x runs forwards from 0 to L; nose adds a cab at x = L."""
    p = P(); side(p.at(0, 0, HW), L, spec); side(p.at(L, 0, -HW, ry=PI), L, [(L - x, w, d) for x, w, d in spec]); pl = [(0, -HW), (L, -HW)] + ([(L + x, z) for x, z in NOSE[1:-1]] if nose else []) + [(L, HW), (0, HW)]
    loft(p, 'tw', pl, [(0, 2.95), (.03, 3.05), (.12, 3.16), (.3, 3.27), (.7, 3.34)]); p.box('rubber', .05, L, .32, .4, -HW + .06, HW - .06); p.box('c:#6d7276', 0, L + nose, .86, .9, -HW + .06, HW - .06); [p.box('c:#d9dbd8', x - .02, x + .02, .9, 2.95, -HW + .05, HW - .05, back=True) if nose and x > 1 else None for x in (L + .1,)]
    for x0, x1 in ((.7, 2.6), (3.2, 5.4)): p.box('c:#d4d7d8', x0, min(x1, L - .5), 3.3, 3.56, -.7, .7) if x0 < L - 1 else None; [p.box('rubber', x0 + .15 + i * .14, x0 + .22 + i * .14, 3.38, 3.5, -.705, .705) for i in range(int((min(x1, L - .5) - x0 - .3) / .14))] if x0 < L - 1 else None
    x = .9
    while x < L - .8:
        for z in (-.78, .78):
            if not any(d and abs(x - a) < w / 2 + .4 for a, w, d in spec): s = p.at(x, .9, z); s.box('seat', -.22, .2, .4, .47, -.35, .35); s.at(-.24, .42, 0, rz=.12).box('seat', -.03, .03, 0, .6, -.35, .35); s.box('rubber', -.05, .05, 0, .4, -.05, .05)
        p.at(x + .35, .9, .4).cyl('ty', .017, .017, 2, 8); x += .85
    [p.tube('ty', [(.3, 2.72, z), (L - .3, 2.72, z)], .016, 6) for z in (-.4, .4)]
    for x in ([L / 2] if L < 4 else [2.0, L - 1.7]):
        p.box('rubber', x - 1.05, x + 1.05, .3, .48, -.55, .55)
        for s in (-1, 1):
            for z in (-1, 1): w = p.at(x + s * .9, .33, z * .752, rx=PI / 2); w.lathe('rail', [(0, -.06), (.33, -.06), (.33, .06), (.2, .05), (.12, .08), (0, .08)], 28)
    if nose:
        q = p.at(L, 0, 0); N = NOSE; ang = [math.radians(a) for a in range(0, 1)]
        for k, a, b, o0, o1 in (('tb', .3, .55, .02, .03), ('ty', .55, .72, .035, .035), ('tb', .72, 1.42, 0, 0), ('tw', 1.42, 1.62, 0, -.01), ('glass', 1.62, 2.72, -.03, -.16), ('tw', 2.72, 2.83, -.15, -.13), ('tb', 2.83, 2.95, -.1, 0)): q.sweep(k, N, [(o0, a), (o1, b)], closed=False)
        q.sweep('rubber', N, [(-.01, 1.6), (.012, 1.6), (.012, 1.68), (-.03, 1.68)], closed=False); q.sweep('rubber', N, [(-.15, 2.66), (-.125, 2.66), (-.12, 2.73), (-.16, 2.73)], closed=False); [q.tube('rubber', [(N[i][0], 1.62, -N[i][1]), (N[i][0] - .13, 2.72, -N[i][1] * .95)], .04, 6) for i in (0, 3, 9, 12)]; q.sweep('rubber', N, [(.02, .72), (.05, .74), (.05, .78), (0, .8)], closed=False)
        q.box('rubber', .55, 1.2, .9, 1.55, -.85, .85); q.box('c:#8e8f8a', 1.0, 1.36, 1.8, 2.45, -.5, .5) if False else None; q.box('seat', .05, .5, 1.3, 1.4, -.25, .25); q.box('seat', .0, .08, 1.35, 2.1, -.25, .25)
        f = q.at(1.62, 0, 0, ry=PI / 2)
        for s in (-1, 1): h = q.at(1.545, .94, s * .66, ry=PI / 2 - s * .3); h.cham('c:#8c9092', -.27, .27, -.13, .13, -.05, .04, .02); h.at(s * -.1, 0, .04, rx=PI / 2).lathe('led', [(.1, 0), (.09, .02), (0, .03)], 18); h.at(s * -.1, 0, .035).torus('zinc', .1, .014, 20, 5); h.box('c:#a0231c', *sorted((s * .08, s * .2)), -.07, .07, .03, .048)
        text(f, '504', 0, .84, .012, .24, 'tw', 'sans', ex=.004); f.at(0, 1.27, -.01, rx=PI / 2).cyl('tw', .17, .17, .03, 28); f.at(0, 1.27, .022).prism('c:#a8322b', [(-.08, .09), (.08, .09), (.08, -.02), (0, -.1), (-.08, -.02)][::-1], 0, .006); f.at(0, 1.27, .022).torus('gold', .13, .008, 28, 5)
        f.at(0, 2.52, -.17).box('black', -.55, .55, -.1, .1, -.02, .0); text(f, '1  NAGYÁLLOMÁS', 0, 2.47, -.165, .13, 'amber', 'sans', ex=.002)
        for s in (-1, 1): f.tube('rubber', [(s * .1, 1.5, .03), (s * .1 + .25, 2.1, -.07)], .012, 5); f.at(s * .1 + .25, 2.05, -.055, rz=-.25).box('rubber', -.012, .012, -.38, .38, 0, .015); q.tube('rubber', [(.9, 2.8, s * 1.08), (1.5, 2.75, s * 1.35), (1.55, 2.5, s * 1.38)], .016, 6); q.box('rubber', 1.5, 1.56, 2.0, 2.5, s * 1.38 - .1, s * 1.38 + .1)
    return p.g
def bellows():
    p = P(); n = 9
    for i in range(n): x = -.42 + .84 * i / (n - 1); e = .0 if i % 2 else .08; o = [(-1.12 + e, .5), (1.12 - e, .5), (1.12 - e, 3.0), (.95 - e, 3.15 - e), (-.95 + e, 3.15 - e), (-1.12 + e, 3.0)]; pts = [(x, y, z) for z, y in o]; prev = pts if i == 0 else prev; m = 6; (p.add('rubber', prev + pts, [(j, (j + 1) % m, m + (j + 1) % m, m + j) for j in range(m)]) if i else None); prev = pts
    return p.g
def panto():
    p = P(); k = 'c:#a8322b'; p.box('zinc', -.6, .6, 3.56, 3.62, -.6, .6); [p.at(x, 3.36, z).cyl('terra', .05, .05, .2, 8) for x in (-.5, .5) for z in (-.5, .5)]; t = 5.58
    for s in (-1, 1): p.tube(k, [(-.45, 3.64, s * .5), (.75, 4.55, s * .16)], .028, 6); p.tube(k, [(.75, 4.55, s * .16), (-.15, t - .08, s * .45)], .02, 6)
    p.tube(k, [(.75, 4.55, -.2), (.75, 4.55, .2)], .03, 6); p.tube(k, [(-.15, t - .08, -.45), (-.15, t - .08, .45)], .02, 6); [p.tube('black', [(-.15 + d, t - .16, -.86), (-.15 + d, t - .02, -.62), (-.15 + d, t, -.45), (-.15 + d, t, .45), (-.15 + d, t - .02, .62), (-.15 + d, t - .16, .86)], .018, 6, smooth=3) for d in (-.12, .12)]; return p.g
def build(city, roofs, mats, mk):
    t = next(l for l in city['tracks'] if len(l) == 40 and l[0][1] < 0); l = dens(smooth(t, 3), .5); i0 = min(range(len(l)), key=lambda i: math.dist(l[i], (16.6, -31))); s = l[i0:] # from the cab northwards
    acc = [0]
    for a, b in zip(s, s[1:]): acc.append(acc[-1] + math.dist(a, b))
    def at(d):
        import bisect
        i = min(bisect.bisect_right(acc, d) - 1, len(s) - 2); f = (d - acc[i]) / (acc[i + 1] - acc[i]); return (s[i][0] + (s[i + 1][0] - s[i][0]) * f, s[i][1] + (s[i + 1][1] - s[i][1]) * f)
    A = [(1.3, 1.25, 0), (2.9, 1.25, 1), (4.5, 1.35, 0), (6.05, 1.35, 0), (7.75, 1.25, 1), (9.0, .75, 0)]; M_ = [(1.0, 1.3, 0), (2.5, 1.2, 1), (4.0, 1.3, 0)]; d = 1.6
    for name, L, spec, nose, rev in (('Villamos A', 9.6, A, 1.6, 0), ('Villamos középső', 5.0, M_, 0, 0), ('Villamos B', 9.6, A, 1.6, 1)):
        a, b = at(d), at(d + L); n = TEX = None
        M = frame(b, a) if not rev else frame(a, b); obj(name, section(L, spec, nose).mesh(name, mats), M, 'Villamos')
        import houses
        for j, x in enumerate(houses.TEXTS):
            if x[0] in ('504', '1  NAGYÁLLOMÁS') and len(x) == 6 and x[1] is not None and not getattr(x, 'done', 0): houses.TEXTS[j] = D((x[0], M @ x[1], *x[2:]))
        if name == 'Villamos középső': obj('Áramszedő', panto().mesh('Áramszedő', mats), M @ T(L / 2, 0, 0), 'Villamos')
        d += L
        if not rev: a, b = at(d + .8), at(d); obj('Harmonika', bellows().mesh('Harmonika', mats), frame(a, b) @ T(.4, 0, 0), 'Villamos'); d += .8
class D(tuple): done = 1
