"""Református Nagytemplom. Plan from OSM, elevations measured from licensed photographs; ornament modelled by hand.
Local frame: u east along the main front, y up from the terrace, z towards Kossuth tér."""
from lib import *
CX, CY, UX, UY, BASE = -7, 57.65, .938, .347, .6
ROT = math.atan2(UY, UX); ROOT = T(CX, BASE, -CY, ry=ROT)
PL, CB, C0, C1 = 1.35, 2.24, 15.35, 16.3
def local(x, y): a, b = x - CX, y - CY; return a * UX + b * UY, -(-a * UY + b * UX)

# ---------------------------------------------------------------- ornament
def volute(p, k, r, side, z):
    """Ionic spiral with a raised fillet and an eye."""
    pts = []
    for i in range(64): t = i / 63; a = PI / 2 + side * -t * 5.2 * PI; q = r * (1 - t) ** 1.15 * .92 + r * .1; pts.append((math.cos(a) * q, math.sin(a) * q, z + t * r * .22))
    p.tube(k, pts, lambda t: r * (.135 - .085 * t), 6); p.at(0, 0, z).at(rx=PI / 2).cyl(k, r * .96, r * .96, .03, 24, y=-.015)
    p.at(0, 0, z + r * .2, s=(1, 1, .7)).ball(k, r * .19, 10, 6)
def garland(p, k, x0, x1, y, z, sag, r=.075, n=9):
    pts = [(x0 + (x1 - x0) * i / 24, y - sag * 4 * (i / 24) * (1 - i / 24), z + .05 * math.sin(PI * i / 24)) for i in range(25)]
    p.tube(k, pts, lambda t: r * (.55 + .75 * math.sin(PI * t)), 7)
    for i in range(1, n): t = i / n; p.at(x0 + (x1 - x0) * t, y - sag * 4 * t * (1 - t), z + .07, s=(1, .8, .7)).ball(k, r * (.75 + .55 * math.sin(PI * t)), 7, 5)
def ionic(w):
    """Capital with paired volutes, egg-and-dart echinus and a hanging garland. Origin at the top of the shaft."""
    p = P(); k = 'chWhite'; r = w * .235
    p.lathe(k, [(w * .455, -.06), (w * .49, -.03), (w * .455, 0), (w * .46, .08), (w * .5, .13), (w * .56, .3), (w * .52, .4)], 32)
    for i in range(20):
        a = 2 * PI * i / 20; q = p.at(ry=a); q.at(0, .24, w * .54, rx=.25, s=(.062, .11, .05)).ball(k, 1, 8, 6); q.at(0, .24, w * .54, ry=0).at(ry=PI / 20).box(k, -.008, .008, .16, .34, -.02, .05)
    p.box(k, -w * .5, w * .5, .3, .6, -w * .42, w * .46)
    for y0, y1, e in ((.6, .68, .54), (.68, .76, .6), (.76, .95, .66)): p.box(k, -w * e, w * e, y0, y1, -w * (e - .1), w * (e - .06))
    for s in (-1, 1):
        q = p.at(s * w * .5, .33)
        q.at(rx=PI / 2).lathe(k, [(0, -w * .48), (r, -w * .48), (r * .72, -w * .15), (r * .66, 0), (r * .72, w * .15), (r, w * .5), (0, w * .5)], 24)
        volute(q, k, r, s, w * .5)
        for j in range(4): q.at(0, -r - .1 - j * .13, w * .5, s=(1, 1.3, .8)).ball(k, .085 - j * .015, 8, 6)
    garland(p, k, -w * .46, w * .46, .16, w * .55, .42); return p.g
def acanthus(p, k, w, h, curl, n=9):
    """Lobed leaf that bends outwards at the tip."""
    rows = []; m = 6
    for i in range(n + 1):
        t = i / n; y = h * (1.08 * math.sin(min(1, t * .8 + .0) * PI / 2) - (.22 * max(0, t - .75) / .25)); z = curl * t ** 3 + .02; half = w / 2 * (.62 + .5 * math.sin(PI * min(1, t * .95 + .12))) * (1 - .55 * max(0, t - .8) / .2) * (1 + .16 * math.cos(t * PI * 7)); row = []
        for j in range(m + 1): s = j / m * 2 - 1; row.append((s * half, y - abs(s) * .05 * h, z - abs(s) ** 2 * w * .22 + (.02 if j == m // 2 else 0) + .012 * math.cos(s * PI * 3)))
        rows.append(row)
    v = [q for r in rows for q in r]; f = [(i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j) for i in range(n) for j in range(m)]; p.add(k, v, f)
def corinthian(w=1.44, h=1.6, d=.34):
    p = P(); k = 'chWhite'; b = [(-w * .46, 0), (w * .46, 0), (w * .52, h * .84), (-w * .52, h * .84)]; p.prism(k, b, -.05, d * .7); p.run(k, -w * .5, w * .5, [(0, -.1), (d + .03, -.09), (d + .06, -.045), (d + .03, 0), (0, .01)])
    for r, (n, y, hh, z) in enumerate(((5, 0, h * .5, d * .72), (4, h * .18, h * .62, d * .72))):
        for i in range(n): x = (i - (n - 1) / 2) * w * .94 / n; acanthus(p.at(x, y, z), k, w / n * 1.05, hh, .2 + .05 * r)
    for s in (-1, 1):
        q = p.at(s * w * .47, h * .74, d + .12); pts = [(math.cos(PI / 2 + s * -t * .33) * .19 * (1 - t / 17), math.sin(PI / 2 + s * -t * .33) * .19 * (1 - t / 17), t * .004) for t in range(16)]; q.tube(k, pts, .035, 6); q.ball(k, .06, 8, 6)
        p.tube(k, [(s * w * .1, h * .4, d * .8), (s * w * .2, h * .68, d + .05), (s * w * .36, h * .84, d + .1)], .035, 6, smooth=5)
        for t in (0, 1): p.at(s * w * (.1 + .02 * t), h * .72, d + .1).torus(k, .1, .025, 14, 5)
    p.at(0, h * .9, d + .14, s=(1, 1, .5)).ball(k, .13, 10, 8)
    for i in range(8): a = i * PI / 4; p.at(math.cos(a) * .13, h * .9 + math.sin(a) * .13, d + .14, s=(1, 1, .5)).ball(k, .065, 7, 5)
    p.box(k, -w * .62, w * .62, h * .86, h * .93, -.05, d + .08); p.box(k, -w * .66, w * .66, h * .93, h * 1.02, -.05, d + .14); return p.g
def shell(p, k, r):
    """Fluted fan in the belfry arch."""
    n = 11; m = 12; v = []; f = []
    for i in range(n * 8 + 1):
        a = PI * i / (n * 8); fl = abs(math.sin(i / 8 * PI))
        for j in range(m + 1): t = j / m; q = r * (.13 + .87 * t) * (1 - .06 * (1 - fl) * t); v.append((math.cos(a) * q, math.sin(a) * q, .02 + .2 * fl ** .7 * t ** .8 * (1 - .25 * t) + .1 * (1 - t)))
    for i in range(n * 8):
        for j in range(m): f.append((i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j))
    p.add(k, v, f); p.lathe(k, [(0, .34)] if False else [(r * .2, 0), (r * .19, .1), (0, .2)], 14)
def baluster(h=1.12, k='chWhite'):
    p = P(); s = h / 1.12; b = .085
    p.box(k, -b, b, 0, .09 * s, -b, b); p.box(k, -b, b, 1.03 * s, 1.12 * s, -b, b)
    p.lathe(k, [(r, y * s) for r, y in ((.075, .09), (.08, .12), (.06, .15), (.05, .19), (.062, .25), (.092, .36), (.1, .44), (.092, .53), (.07, .66), (.05, .82), (.046, .9), (.06, .93), (.074, .97), (.074, 1.03))], 14); return p.g
def urn():
    """Lidded vase on the attic, after the tower photograph."""
    p = P(); k = 'chWhite'; p.box(k, -.33, .33, 0, .16, -.33, .33)
    p.lathe(k, [(.28, .16), (.3, .22), (.26, .3), (.2, .36), (.17, .5), (.2, .62), (.27, .78), (.3, .95), (.3, 1.12), (.26, 1.2), (.24, 1.26), (.3, 1.3), (.52, 1.38), (.55, 1.44), (.5, 1.5), (.36, 1.58), (.22, 1.72), (.16, 1.82), (.18, 1.88), (.13, 1.96), (.06, 2.06), (0, 2.1)], 24)
    for i in range(12): a = 2 * PI * i / 12; p.at(ry=a).at(0, .95, .3, s=(.03, .17, .025)).ball(k, 1, 6, 5)
    return p.g
def column():
    p = P(); p.box('chStone', -1.03, 1.03, 0, .34, -1.0, 1.03)
    p.lathe('chStone', [(.98, .34), (1.04, .4), (1.04, .48), (.98, .56), (.88, .6), (.85, .68), (.89, .74), (.94, .79), (.93, .87), (.86, .92), (.82, .95)], 48)
    prof = [(.86, .92), (.82, 1.0)] + [(.8 - .1 * (i / 14) ** 1.8, 1.02 + (C0 - PL - 1.02 - .16) * i / 14) for i in range(15)] + [(.76, C0 - PL - .13), (.76, C0 - PL - .07), (.7, C0 - PL - .04), (.7, C0 - PL)]
    p.lathe('chTrim', prof, 48); return p.g

# ---------------------------------------------------------------- walls
def window(p, o, k='frame', d=.42, bars=2, step=.66):
    """Glazed opening: outer frame, meeting stile, glazing bars and a dim room behind."""
    r = o.w / 2; z = -d; q = o.path(); p.poly('glass', q, z + .03); p.box('roomLit' if o.arch else 'room', o.x - r - .25, o.x + r + .25, o.y0 - .2, o.y1 + .2, z - 1.0, z - .98)
    p.ring(k, q, O(o.x, o.y0 + .09, o.y1 - .08, o.w - .17, o.arch - .06 if o.arch else 0).path(), z, z + .1); H = o.y1 - o.y0
    def bar(x0, x1, y0, y1, e): p.box(k, o.x + x0, o.x + x1, y0, y1, z, z + e)
    bar(-.05, .05, o.y0, o.y1 - .03, .13)
    for s in (-.5, .5): bar(s * r - .018, s * r + .018, o.y0, o.y1 - (.135 * o.w / 2 if o.arch else 0), .07)
    n = max(2, round(H / step))
    for i in range(1, n):
        y = o.y0 + H * i / n; c = r
        if o.arch and y > o.y1 - r: c = math.sqrt(max(0, r * r - (y - o.y1 + r) ** 2))
        t = .035 if i == round(n * .6) else .018; bar(-c, c, y - t, y + t, .1 if t > .02 else .07)
def door(p, o, k='door', d=.42):
    r = o.w / 2; z = -d; sp = o.y1 - o.arch; p.poly(k, O(o.x, o.y0, sp, o.w).path(), z); p.poly('glass', O(o.x, sp, o.y1, o.w, o.arch).path(), z + .04); p.box('roomLit', o.x - r, o.x + r, sp, o.y1, z - .6, z - .58)
    p.box(k, o.x - r, o.x + r, sp - .1, sp + .1, z, z + .2); p.run(k, o.x - r, o.x + r, [(z + .2, sp + .02), (z + .26, sp + .06), (z + .26, sp + .1), (z, sp + .12)])
    for i in range(1, 6): a = i * PI / 6; p.at(o.x, sp + .1, z + .05, rz=a).box(k, .28, r - .02, -.022, .022, 0, .07)
    p.at(o.x, sp + .1, z + .08).torus(k, .28, .03, 14, 6, 0, PI); p.box(k, o.x - .06, o.x + .06, o.y0, sp - .1, z, z + .13)
    for s in (-1, 1):
        a, b = sorted((o.x + s * .1, o.x + s * (r - .04))); H = sp - .1 - o.y0
        for y0, y1 in ((.04, .3), (.33, .62), (.65, .97)):
            A, B = o.y0 + H * y0, o.y0 + H * y1; p.ring(k, O((a + b) / 2, A, B, b - a).path(), O((a + b) / 2, A + .09, B - .09, b - a - .18).path(), z, z + .08); p.cham(k, a + .14, b - .14, A + .14, B - .14, z, z + .075, .04)
        p.at(o.x + s * .14, o.y0 + 1.1, z + .16, rx=PI / 2).torus('brass', .055, .012, 14, 6)
        for j in (0.18, .5, .82): p.box('iron', o.x + s * (r - .06) - .02, o.x + s * (r - .06) + .02, o.y0 + H * j - .1, o.y0 + H * j + .1, z, z + .11)
def surround(p, k, o, g, z=.11, sill=True):
    q = o.path(g, 0); p.ring(k, q, o.path(), -.02, z); p.ring(k, o.path(g + .06, 0), o.path(g * .62, 0), -.02, z + .035, inside=False)
    if sill: p.run(k, o.x - o.w / 2 - g - .12, o.x + o.w / 2 + g + .12, [(-.05, o.y0 - .22), (.12, o.y0 - .2), (.2, o.y0 - .1), (.26, o.y0 - .08), (.26, o.y0 - .02), (-.02, o.y0 + .02)])
def hood(p, k, x, y, w, rise=.62, z=.42):
    """Triangular pediment on a small frieze and consoles."""
    p.box(k, x - w * .74, x + w * .74, y, y + .34, -.02, .13); prof = [(.1, y + .34), (.17, y + .36), (.19, y + .4), (z * .8, y + .44), (z * .84, y + .5), (z, y + .52), (z, y + .57), (0, y + .58)]; p.run(k, x - w, x + w, prof)
    p.prism(k, [(x - w + .06, y + .56), (x + w - .06, y + .56), (x, y + .56 + rise)], 0, .17); a = math.atan2(rise, w); L = math.hypot(rise, w)
    for s in (-1, 1): q = p.at(x + s * w / 2, y + .57 + rise / 2, 0, rz=-s * a); q.run(k, -L / 2 - .03, L / 2 + .02, [(0, 0), (z * .72, .02), (z * .8, .07), (z, .09), (z, .16), (0, .18)])
    for s in (-1, 1): p.at(x + s * w * .82, y + .1, .1, s=(1, 1.5, 1)).at(ry=PI / 2).at(0, 0, -.09).prism(k, [(-.1, -.18), (.05, -.14), (.12, 0), (.16, .16), (-.1, .16)], 0, .18, True)
def rustic(p, k, x0, x1, y0, y1, ops, h=.48, z=.075):
    """Channelled rustication with radiating voussoirs round the arched openings."""
    n = max(1, round((y1 - y0) / h)); h = (y1 - y0) / n; g = .02; R = {}
    for o in ops:
        r0 = o.w / 2 + (.42 if o.kind == 'door' else .24); sp = o.y1 - o.w / 2; r1 = min(r0 + 1.18, y1 - sp - .02); R[o] = (r0, sp, r1); m = 13
        for i in range(m):
            a, b = PI * i / m + .012, PI * (i + 1) / m - .012; e = r1 if i % 2 == 0 else r1 * .9; q = [(r0, a), (e, a), (e, (a + b) / 2), (e, b), (r0, b)]; c = [(o.x + math.cos(t) * u, sp + math.sin(t) * u) for u, t in q]; mx = sum(t[0] for t in c) / 5; my = sum(t[1] for t in c) / 5
            zz = z + (.05 if i == m // 2 else 0); f = [(mx + (u - mx) * .965, my + (v - my) * .965) for u, v in c]; nn = 5
            p.add(k, [(u, v, 0) for u, v in c] + [(u, v, zz - .02) for u, v in c] + [(u, v, zz) for u, v in f], [(10, 11, 12, 13, 14)] + [(i2 + t * nn, (i2 + 1) % nn + t * nn, (i2 + 1) % nn + (t + 1) * nn, i2 + (t + 1) * nn) for t in (0, 1) for i2 in range(nn)])
    for i in range(n):
        a, b = y0 + i * h, y0 + (i + 1) * h; cut = []; my = (a + b) / 2
        for o in ops:
            r0, sp, r1 = R[o]
            if b < o.y0 - .2 or my > sp + r1: continue
            c = r0 if my < sp else max(math.sqrt(max(0, r1 * r1 - (max(a, sp) - sp) ** 2)), 0) + .015
            if c > 0: cut.append((o.x - c, o.x + c))
        x = x0
        for l, r in sorted(cut) + [(x1, x1)]:
            L = l - x; m = max(1, round(L / 1.45)) if L > 2.2 else 1
            for j in range(m): p.cham(k, x + L * j / m + (g if j else 0) / 2, x + L * (j + 1) / m - g / 2, a + g, b, 0, z, .022)
            x = max(x, r)
def wall(p, X, ops, rough=True):
    x0, x1 = -X, X; up = [o for o in ops if o.kind == 'upper']; lo = [o for o in ops if o.kind != 'upper']
    panel(p, 'chWall', x0, x1, -.65, C1 + .1, ops, .5)
    for o in ops:
        if o.kind == 'door': door(p, o); surround(p, 'chStone', o, .34, .15, False)
        else: window(p, o); surround(p, 'chTrim', o, .2 if o.kind == 'upper' else .17)
        if o.kind == 'upper': hood(p, 'chTrim', o.x, o.y1 + .2, 1.48)
    if X > .8 and rough: rustic(p, 'chWall', x0, x1, PL + .06, 7.3, lo)
    a = x0
    for d in sorted((o for o in ops if o.kind == 'door'), key=lambda o: o.x) + [None]:
        e = d.x - d.w / 2 - .42 if d else x1; prof = [(.2, -.65), (.2, .5), (.17, .54), (.17, PL - .14), (.13, PL - .06), (0, PL + .06)]; p.run('chStone', a, e, prof); n = round((e - a) / 1.3)
        for i in range(1, n): x = a + (e - a) * i / n; p.box('joint', x - .006, x + .006, 0, PL - .1, .16, .202)
        if d: a = d.x + d.w / 2 + .42
    # string courses with the little fluted frieze between them
    p.run('chTrim', x0, x1, [(0, 7.34), (.12, 7.38), (.17, 7.42), (.17, 7.52), (.06, 7.56), (0, 7.57)]); p.run('chTrim', x0, x1, [(0, 8.24), (.09, 8.28), (.12, 8.36), (.2, 8.42), (.24, 8.5), (.24, 8.6), (0, 8.66)]); n = int((x1 - x0) / .36)
    for i in range(n):
        x = x0 + (i + .5) * (x1 - x0) / n; p.box('chTrim', x - .05, x + .05, 7.6, 8.18, -.01, .085); p.at(x + (x1 - x0) / n / 2, 8.12, 0).prism('chTrim', [(math.cos(PI * j / 6) * .13, math.sin(PI * j / 6) * .11) for j in range(7)], 0, .07) if i < n - 1 else None
def pilaster(p, x, w=1.35, base='chStone'):
    p.box('chStone', x - w / 2 - .17, x + w / 2 + .17, -.65, PL, -.1, .5); p.box(base, x - w / 2 - .14, x + w / 2 + .14, PL, PL + .34, -.1, .46)
    p.run(base, x - w / 2 - .1, x + w / 2 + .1, [(.42, PL + .34), (.45, PL + .42), (.45, PL + .5), (.36, PL + .58), (.34, PL + .68), (.39, PL + .74), (.38, PL + .84), (.3, PL + .89)]); p.box('chTrim', x - w / 2, x + w / 2, PL + .88, C0 + .05, -.1, .28); p.run('chTrim', x - w / 2 - .05, x + w / 2 + .05, [(.28, C0 - .16), (.34, C0 - .13), (.34, C0 - .06), (.28, C0 - .03)])
    k = 'chWhite'; q = p.at(x, C0); r = w * .22; q.box(k, -w * .5, w * .5, .02, .6, -.1, .38)
    for i in range(6): q.at((i - 2.5) * w * .15, .2, .4, s=(.06, .1, .05)).ball(k, 1, 8, 6)
    q.box(k, -w * .56, w * .56, .6, .72, -.1, .46); q.box(k, -w * .64, w * .64, .72, .95, -.1, .54)
    for s in (-1, 1):
        c = q.at(s * w * .48, .34); c.at(0, 0, .2, rx=PI / 2).cyl(k, r, r, .4, 24, y=-.2); volute(c, k, r, s, .41)
        for j in range(3): c.at(0, -r - .09 - j * .12, .38).ball(k, .075 - j * .014, 8, 6)
    garland(q, k, -w * .44, w * .44, .2, .43, .36, .06, 7)

CORN = [(0, 16.25), (.06, 16.3), (.06, 16.62), (.1, 16.66), (.1, 16.94), (.16, 16.98), (.22, 17.06), (.22, 17.12), (.05, 17.16), (.05, 18.12), (.12, 18.18), (.16, 18.24), (.16, 18.3), (.2, 18.32), (.2, 18.7), (.5, 18.74), (.76, 18.78), (.78, 18.82), (.78, 19.08), (.84, 19.12), (.9, 19.2), (1.0, 19.34), (1.06, 19.4), (1.06, 19.5), (-.6, 19.66)]
def dentils(p, x0, x1, off):
    n = max(1, round((x1 - x0) / .4))
    for i in range(n): x = x0 + (i + .5) * (x1 - x0) / n; p.box('chTrim', x - .1, x + .1, 18.36, 18.66, off + .15, off + .44, back=False)
def pediment(p, hw, rise, depth, clock, off):
    y = 19.6; a = math.atan2(rise, hw); L = math.hypot(rise, hw); p.prism('chWall', [(-hw + .3, y), (hw - .3, y), (0, y + rise - .1)], -.1, off + .0)
    k2 = .62; p.ring('chTrim', [(-hw * k2, y + .9), (hw * k2, y + .9), (0, y + .9 + rise * k2)], [(-hw * k2 + .75, y + 1.08), (hw * k2 - .75, y + 1.08), (0, y + .9 + rise * k2 - .26)], off, off + .06)
    for s in (-1, 1):
        r = p.at(s * hw / 2, y + rise / 2, 0, rz=-s * a); l0, l1 = (-L / 2 - .5, L / 2 + .02) if s < 0 else (-L / 2 - .02, L / 2 + .5)
        r.run('chTrim', l0, l1, [(off, -.74), (off + .06, -.7), (off + .12, -.62), (off + .16, -.6), (off + .16, -.28), (off + .46, -.24), (off + .74, -.2), (off + .76, -.16), (off + .76, .06), (off + .84, .1), (off + .98, .28), (off + 1.04, .33), (off + 1.04, .42), (-depth, .44)]); r.box('chRoof', l0 - .04, l1, .42, .47, -depth, off + 1.1); n = round(L / .4)
        for i in range(n): x = -L / 2 + (i + .5) * L / n; r.box('chTrim', x - .1, x + .1, -.56, -.27, off + .1, off + .42, back=False)
    if clock:
        q = p.at(0, 22.6, off); q.add('dialW', [(math.cos(2 * PI * i / 48) * 1.0, math.sin(2 * PI * i / 48) * 1.0, .09) for i in range(48)], [tuple(range(48))], [[(.5 + math.cos(2 * PI * i / 48) / 2, .5 + math.sin(2 * PI * i / 48) / 2) for i in range(48)]]); q.at(0, 0, .08).torus('chWhite', 1.05, .08, 48, 8); q.at(0, 0, .04).torus('chTrim', 1.2, .09, 48, 8); hands(q.at(0, 0, .1), 1, 'iron')
    else: q = p.at(0, y + rise * .4, off); q.at(rx=PI / 2).cyl('glass', .6, .6, .04, 28); q.at(0, 0, .04).torus('chTrim', .68, .1, 32, 8); [q.at(0, 0, .05, rz=i * PI / 4).box('frame', -.6, .6, -.02, .02, 0, .04) for i in range(4)]
def hands(q, r, k):
    for a, l, w in ((2 * PI * (14 + 50 / 60) / 12, .5, .055), (2 * PI * 50 / 60, .78, .038)): q.at(rz=-a).prism(k, [(-w * r, -.16 * r), (w * r, -.16 * r), (w * .6 * r, l * r), (0, (l + .1) * r), (-w * .6 * r, l * r)], .01 + l * .03, .035 + l * .03)
    q.at(rx=PI / 2).cyl(k, .07 * r, .07 * r, .07, 14)

# ---------------------------------------------------------------- towers
def tower(p, inst):
    R = 4.3; sq = [(-R, -R), (R, -R), (R, R), (-R, R)]
    p.sweep('chWall', sq, [(0, 19), (0, 26.1)]); p.sweep('chTrim', sq, [(0, 26.1), (.08, 26.16), (.12, 26.3), (.2, 26.36), (.34, 26.5), (.44, 26.62)]); p.sweep('chWhite', sq, [(.44, 26.62), (.5, 26.66), (.5, 26.9), (0, 27)]); p.sweep('chWhite', sq, [(0, 21.44), (.07, 21.48), (.12, 21.56), (.12, 21.96), (0, 22.02)])
    for i in range(4):
        f = p.at(ry=i * PI / 2).at(0, 0, R)
        for s in (-1, 1): f.box('chTrim', s * 3.2 - .72, s * 3.2 + .72, 22, 26.1, 0, .12)
        f.box('room', -.75, .75, 23.2, 24.1, .005, .012); [f.box('louvre', -.75, .75, y, y + .03, .02, .1) for y in (23.3, 23.5, 23.7, 23.9)]; f.ring('chTrim', O(0, 23.2, 24.1, 1.5).path(.18), O(0, 23.2, 24.1, 1.5).path(), 0, .11); f.run('chTrim', -1.05, 1.05, [(0, 22.95), (.14, 22.98), (.17, 23.06), (0, 23.08)])
        w = O(0, 27.1, 32.3, 2.5); sh = O(0, 33.1, 34.75, 3.3, 1.65); sm = [O(s * 1.45, 35.75, 36.75, 1) for s in (-1, 1)]; panel(f, 'chTrim', -R, R, 26.9, 37.4, [w, sh, *sm], .5); f.box('room', -2.2, 2.2, 27, 37, -.9, -.62)
        for j in range(22): f.at(0, 27.22 + j * .235, -.24, rx=.62).box('louvre', -1.2, 1.2, -.018, .018, -.13, .13)
        f.ring('louvre', w.path(), O(0, 27.2, 32.2, 2.3).path(), -.4, -.14); f.box('louvre', -.05, .05, 27.1, 32.3, -.34, -.1)
        for o in sm: f.ring('frame', o.path(), O(o.x, o.y0 + .07, o.y1 - .07, .86).path(), -.4, -.32); f.box('frame', o.x - .025, o.x + .025, o.y0, o.y1, -.4, -.33); f.box('frame', o.x - .5, o.x + .5, 36.22, 36.27, -.4, -.33); f.poly('glass', o.path(), -.37); f.run('chTrim', o.x - .62, o.x + .62, [(0, 35.6), (.08, 35.62), (.1, 35.72), (0, 35.75)])
        f.poly('chWhite', sh.path(), -.4); shell(f.at(0, 33.12, -.4), 'chWhite', 1.6); f.ring('chTrim', O(0, 33.1, 35.15, 4.1, 2.05).path()[2:], sh.path()[2:], 0, .16, closed=False); f.ring('chTrim', O(0, 33.1, 35.23, 4.26, 2.13).path()[2:], O(0, 33.1, 34.98, 3.76, 1.88).path()[2:], 0, .22, closed=False)
        f.run('chTrim', -2.35, 2.35, [(0, 32.66), (.12, 32.7), (.16, 32.8), (.26, 32.9), (.3, 32.96), (.3, 33.06), (0, 33.12)]); f.prism('chTrim', [(-.17, 34.55), (.17, 34.55), (.26, 35.55), (-.26, 35.55)], 0, .32)
        for s in (-1, 1): f.box('chTrim', s * 1.62 - .25, s * 1.62 + .25, 27, 32.66, 0, .12); [f.cham('chTrim', s * 1.62 - .25 + (0 if j % 2 else -.0), s * 1.62 + .25 + 0, 27.65 + j * .62, 28.24 + j * .62, .1, .17, .02) for j in range(8)]
        f.box('chWhite', -1.55, 1.55, 26.94, 27.08, 0, .46); f.run('chWhite', -1.55, 1.55, [(.12, 28.12), (.44, 28.12), (.46, 28.16), (.46, 28.24), (.12, 28.28)]); [inst.append(('baluster', f.M @ T(-1.32 + j * .33, 27.06, .28, s=(1.1, .95, 1.1)))) for j in range(9)]
        for s in (-1, 1):
            x = s * 3.2; f.box('chTrim', x - .72, x + .72, 27.6, 35.7, -.05, .3); f.run('chTrim', x - .86, x + .86, [(-.05, 27), (.44, 27), (.44, 27.34), (.4, 27.4), (.42, 27.5), (.34, 27.6), (.3, 27.64)]); f.run('chTrim', x - .77, x + .77, [(.3, 35.5), (.36, 35.53), (.36, 35.6), (.3, 35.63)]); inst.append(('corinthian', f.M @ T(x, 35.7, 0)))
            f.at(x, 38.5, .3, s=(1, 1, .5)).ball('chTrim', .24, 14, 8); f.at(x, 38.5, .32).torus('chTrim', .34, .05, 24, 6)
        # segmental pediment
        c = 4.95; rise = 1.75; rad = (c * c + rise * rise) / (2 * rise); a0 = math.asin(c / rad); y0 = 39.85 + rise - rad; n = 28
        arc = lambda q, e=1: [(math.cos(PI / 2 - a0 * e + 2 * a0 * e * j / n) * q, y0 + math.sin(PI / 2 - a0 * e + 2 * a0 * e * j / n) * q) for j in range(n + 1)]
        f.prism('chTrim', [*arc(rad)], -.3, .3); f.ring('chTrim', arc(rad + .08), arc(rad - .34), .3, .82, closed=False); f.ring('chTrim', arc(rad + .16), arc(rad - .14), .7, .98, closed=False); f.ring('chTrim', arc(rad - .62, .86), arc(rad - .74, .86), .3, .38, closed=False)
        ar = arc(rad + .17); f.add('chRoof', [(x, y, z) for z in (1.04, -R) for x, y in ar], [(j, j + 1, n + 2 + j, n + 1 + j) for j in range(n)]); f.add('chRoof', [(x, y + d, 1.04) for d in (0, -.06) for x, y in ar], [(j + 1, j, n + 1 + j, n + 2 + j) for j in range(n)])
        # clock housing on the dome
        q = p.at(ry=i * PI / 2); h = q.at(0, 47, 3.1, rx=PI / 2); h.lathe('copper', [(1.95, -1.0), (1.95, .5), (2.02, .56), (2.02, .7), (1.9, .78), (1.86, 1.06), (1.7, 1.12)], 40); d = q.at(0, 47, 4.24); d.add('dial', [(math.cos(2 * PI * j / 48) * 1.68, math.sin(2 * PI * j / 48) * 1.68, 0) for j in range(48)], [tuple(range(48))], [[(.5 + math.cos(2 * PI * j / 48) / 2, .5 + math.sin(2 * PI * j / 48) / 2) for j in range(48)]]); hands(d, 1.55, 'chWhite')
        q.box('copper', -.95, .95, 41.75, 43.0, 3.7, 4.2); q.box('room', -.72, .72, 41.92, 42.82, 4.2, 4.21); q.ring('copper', O(0, 41.92, 42.82, 1.44).path(.1), O(0, 41.92, 42.82, 1.44).path(), 4.2, 4.27)
        for s in (-1, 1): g = p.at(ry=i * PI / 2 + s * .62); g.box('copper', -.8, .8, 41.75, 43.0, 4.0, 4.07); garland(g, 'gold', -.6, .6, 42.8, 4.12, .4, .07, 8); [(g.at(e, 42.82, 4.12).ball('gold', .11, 8, 6), g.at(e, 42.45, 4.12, s=(.06, .3, .06)).ball('gold', 1, 8, 6)) for e in (-.6, .6)]
    p.sweep('chTrim', sq, [(.05, 37.3), (.3, 37.32), (.36, 37.38), (.36, 37.72), (.42, 37.76), (.42, 38.06), (.48, 38.12), (.3, 38.16), (.3, 38.9), (.36, 38.96), (.4, 39.04), (.72, 39.1), (.76, 39.16), (.78, 39.42), (.86, 39.52), (.96, 39.72), (.98, 39.86), (-1, 39.95)])
    p.box('chRoof', -R + .3, R - .3, 39.8, 40.7, -R + .3, R - .3); dome = [(3.88, 43.75), (3.86, 44.8), (3.84, 45.6), (3.74, 47), (3.62, 47.7), (3.45, 48.4), (3.23, 49.1), (2.95, 49.7), (2.6, 50.3), (2.2, 50.8), (1.75, 51.25), (1.3, 51.6), (.9, 51.82), (.55, 51.95)]
    p.lathe('copper', [(4.15, 40.2), (4.15, 41.4), (4.22, 41.46), (4.22, 41.56), (4.02, 41.62), (4.02, 43.2), (4.12, 43.26), (4.24, 43.36), (4.24, 43.6), (3.98, 43.7)] + dome + [(.55, 52.1), (.45, 52.2), (.45, 52.6)], 72)
    for i in range(24): a = 2 * PI * (i + .5) / 24; p.tube('copper', [(math.sin(a) * r, y, math.cos(a) * r) for r, y in dome], .045, 5)
    for y, r in ((45.6, 3.87), (48.4, 3.48), (50.3, 2.63)): p.at(0, y, 0, rx=PI / 2).torus('copper', r, .025, 64, 4)
    p.lathe('verdigris', [(.45, 52.4), (.4, 52.75), (.55, 52.9), (.8, 53.15), (1.02, 53.6), (1.06, 54.0), (.96, 54.4), (.7, 54.75), (.4, 54.92), (.2, 55.1), (.12, 55.6)], 28); [p.at(ry=i * PI / 6).tube('verdigris', [(0, y, r + .01) for r, y in ((.55, 52.9), (.8, 53.15), (1.02, 53.6), (1.06, 54.0), (.96, 54.4), (.7, 54.75), (.4, 54.92))], .03, 5) for i in range(12)]
    p.cyl('iron', .09, .04, 4.7, 8, 55.3); p.at(0, 55.9, 0, rx=PI / 2).torus('iron', .26, .035, 18, 6); p.at(0, 56.8, 0).ball('gold', .16, 12, 8); p.prism('iron', [(.05, 57.6), (.8, 57.7), (1.25, 57.5), (1.0, 57.95), (1.25, 58.35), (.8, 58.25), (.05, 58.35)], -.015, .015, True)
    for i in range(8): p.at(0, 60.1, 0, rz=i * PI / 4).at(0, .18, 0).cyl('gold', .075, .005, .5, 4)
    p.at(0, 60.1, 0).ball('gold', .16, 10, 8); p.at(3.6, 40.7, -3.6).cyl('iron', .015, .01, 1.2, 5)

def build(city, roofs, mats, mk_inst):
    p = P(); inst = []
    plan = [list(local(x, y)) for x, y in city['church']]; fr = [i for i, q in enumerate(plan) if abs(q[1]) < 1]; e = max(plan[i][0] for i in fr); w = min(plan[i][0] for i in fr)
    for i in fr: plan[i] = [e if plan[i][0] > 0 else w, 0]
    N = ccw([(u, -v) for u, v in plan]); n = len(N)
    U = lambda x: O(x, 8.8, 13, 1.8, kind='upper'); L = lambda x: O(x, 1.97, 5.83, 1.7, True); D = lambda x, w=1.75, y1=5.83: O(x, .02, y1, w, True, 'door')
    # which way each wall faces decides its elevation; the entablature steps forward over the pilasters
    def role(i):
        a, b = N[i], N[(i + 1) % n]; ln = math.dist(a, b); mu = abs(a[0] + b[0]) / 2
        if abs(a[1]) < .01 and abs(b[1]) < .01: return 'front'
        if ln > 14 and abs(b[0] - a[0]) < 1 and mu > 22: return 'side'
        if ln > 9 and mu > 27: return 'end'
        return 'diag' if 5 < ln < 9.5 and mu > 24 else 'back'
    o = .72; SB, SO, TO = 11, .45, .3; breaks, ends = [], []
    for i in range(n):
        X = math.dist(N[i], N[(i + 1) % n]) / 2; k = role(i); at_end = N[i][1] > N[(i + 1) % n][1] # side walls: is the front corner at the right?
        if k == 'front': breaks.append([(-20.75, o), (-20.75, 0), (-17.2, 0), (-17.2, o), (17.2, o), (17.2, 0), (20.75, 0), (20.75, o)]); ends.append((o, o))
        elif k == 'side': z = X - SB; breaks.append([(z, 0), (z, SO)] if at_end else [(-z, SO), (-z, 0)]); ends.append((0, SO) if at_end else (SO, 0))
        elif k == 'end': breaks.append([(-X + 1.75, TO), (-X + 1.75, 0), (X - 1.75, 0), (X - 1.75, TO)]); ends.append((TO, TO))
        elif k == 'diag':
            l, q = (role((i - 1) % n) == 'end'), (role((i + 1) % n) == 'end'); lz, rz = 1.55, X - 1.9; breaks.append(([(-X + lz, TO), (-X + lz, 0)] if l else [(-X + .35, 0), (-X + .35, TO), (-X + 1.9, TO), (-X + 1.9, 0)]) + ([(X - lz, 0), (X - lz, TO)] if q else [(rz, 0), (rz, TO), (X - .35, TO), (X - .35, 0)])); ends.append((TO if l else 0, TO if q else 0))
        else: breaks.append([]); ends.append((0, 0))
    def corner(i):
        A, B, C = N[i - 1], N[i], N[(i + 1) % n]; l0, l1 = math.dist(A, B), math.dist(B, C); u, v = ((B[0] - A[0]) / l0, (B[1] - A[1]) / l0), ((C[0] - B[0]) / l1, (C[1] - B[1]) / l1); p0, p1 = ends[i - 1][1], ends[i][0]; cr = u[0] * v[1] - u[1] * v[0]
        P0 = (B[0] + u[1] * p0, B[1] - u[0] * p0); P1 = (B[0] + v[1] * p1, B[1] - v[0] * p1)
        if abs(cr) < 1e-3: return P0
        t = ((P1[0] - P0[0]) * v[1] - (P1[1] - P0[1]) * v[0]) / cr; return (P0[0] + u[0] * t, P0[1] + u[1] * t)
    ent = []
    for i in range(n):
        a, b = N[i], N[(i + 1) % n]; ln = math.dist(a, b); ent.append(corner(i))
        if ln < .3: continue
        d_ = ((b[0] - a[0]) / ln, (b[1] - a[1]) / ln)
        for x, z in breaks[i]: ent.append((a[0] + d_[0] * (x + ln / 2) + d_[1] * z, a[1] + d_[1] * (x + ln / 2) - d_[0] * z))
        f = p.at(frame(a, b) @ T(ln / 2)); X = ln / 2; front = abs(a[1]) < .01 and abs(b[1]) < .01
        if front:
            wall(f, X, [U(x) for x in (0, 5.25, -5.25, 10.5, -10.5, 18.5, -18.5)] + [L(x) for x in (5.25, -5.25, 18.5, -18.5)] + [D(0, 2.06, 6.05), D(10.5), D(-10.5)])
            for u in (2.65, 7.85, 13.15, 15.72, 21.9):
                for s in (-1, 1): inst.append(('column', f.M @ T(s * u, PL, .02))); inst.append(('ionic', f.M @ T(s * u, C0, .02)))
            # the entablature steps forward over the columns
            for l, r, of in ((-23.05, -20.75, o), (-20.7, -17.25, 0), (-17.2, 17.2, o), (17.25, 20.7, 0), (20.75, 23.05, o)): dentils(f, l, r, of)
            pediment(f, 17.5, 8.4, 3, True, o + .02)
            for l, r in ((-X - SO, -20.75), (-17.2, 17.2), (20.75, X + SO)): f.box('chTrim', l, r, 16.24, 16.27, -.05, o)
            for s in (-1, 1): lantern(f.at(s * 1.95, 3.6, .2)); lantern(f.at(s * 8.75, 3.6, .2)); lantern(f.at(s * 12.0, 3.6, .2))
        elif role(i) == 'side':
            s = 1 if a[1] > b[1] else -1; q = f.at(s * (X - SB / 2)); c = f.at(-s * SB / 2); cx = X - SB / 2; e = .22 # tower bay stands forward of the connecting bay
            wall(q.at(0, 0, e), SB / 2, [U(-s * .3), L(-s * .3)]); wall(c, cx, [U(0)])
            q.at(0, 0, 0).box('chWall', -s * SB / 2, -s * (SB / 2 - .01), -.65, 16.35, 0, e); q.box('chWall', s * SB / 2, s * (SB / 2 - .01), -.65, 16.35, 0, e)
            [q.box('chStone', t * SB / 2 - (0 if t < 0 else .02), t * SB / 2 + (.02 if t < 0 else 0), -.65, PL, 0, e + .2) for t in (-1, 1)]
            for u in (-SB / 2 + .95, SB / 2 - .95): pilaster(q.at(0, 0, e), u, 1.3, 'chTrim')
            q.box('chTrim', -SB / 2, SB / 2, 16.24, 16.27, -.05, SO)
            v = c.at(0, 17.35, .055); v.poly('room', [(.5, 0)] + [(math.cos(PI * j / 14) * .5, math.sin(PI * j / 14) * .5) for j in range(1, 15)], .02); arc = lambda R: [(math.cos(PI * j / 14) * R, math.sin(PI * j / 14) * R) for j in range(15)]; v.ring('chTrim', arc(.62), arc(.5), 0, .07, closed=False); v.box('chTrim', -.66, .66, -.09, 0, 0, .09)
            g = c.at(s * .6, 0, -1.0); g.box('chimney', -.8, .8, 19.3, 21.1, -.45, .45); g.box('chRoof', -.88, .88, 21.1, 21.2, -.53, .53)
            pipe(f.at(-s * (X - .16), 0, .12))
        elif role(i) in ('end', 'diag'):
            end = role(i) == 'end'; wall(f, X, [U(0), D(0) if end else L(0)], False)
            for t in (-1, 1): inner = not end and role((i + t) % n) != 'end'; u = t * (X - (1.12 if inner else .78)); pilaster(f, u, 1.12, 'chTrim'); l, r = sorted((t * (X - (1.9 if inner else 1.55 if not end else 1.75)), t * (X - (.35 if inner else 0)))); f.box('chTrim', l, r, 16.24, 16.27, -.05, TO)
        else:
            rear = a[1] > 40 and b[1] > 40; m = max(0, int((ln - 1.6) / 5.1)); ang = math.atan2(b[1] - a[1], b[0] - a[0]); xs = [(j - (m - 1) / 2) * (5.4 if rear else 5.1) for j in range(m)]; ch = not rear and 5 < ln < 9.5 and abs(math.sin(2 * ang)) > .6
            wall(f, X, [] if ln < 2 else [U(x) for x in xs] + [D(x) if (rear and abs(x) < 1) or (ch and m == 1) else L(x) for x in xs]); dentils(f, -X, X, 0)
            if rear: [pilaster(f, u) for u in (-X + .8, -2.7, 2.7, X - .8)]; pediment(f, X + .2, 5.4, 7, False, .1)
            elif ln > 6:
                for s in (-1, 1): pilaster(f, s * (X - .85), 1.15); ln > 12 and pilaster(f, s * (X - 2.3), 1.15)
            if ln < 5: pipe(f.at(X - .12, 0, .3))
    p.sweep('chTrim', ent, CORN)
    # attic with balustrade and vases
    at = [(-14.7, 3), (14.7, 3), (14.7, 8.5), (-14.7, 8.5)]; p.sweep('chTrim', at, [(0, 19), (0, 21.46), (.07, 21.5), (.1, 21.56), (.1, 21.96), (0, 22.02), (0, 25.9), (.12, 26), (.16, 26.32), (.26, 26.38), (.42, 26.48), (.5, 26.56), (.5, 26.78), (-.1, 26.86)]); p.box('chRoof', -14.6, 14.6, 26.6, 26.86, -8.4, -3.1)
    p.run('chWhite', -14.6, 14.6, [(-3.35, 26.84), (-2.78, 26.84), (-2.78, 27.0), (-2.84, 27.04), (-3.35, 27.04)]); p.run('chWhite', -14.6, 14.6, [(-3.35, 28.14), (-2.84, 28.14), (-2.78, 28.18), (-2.76, 28.3), (-2.82, 28.38), (-3.35, 28.4)]); ped = [-13.6 + i * 5.44 for i in range(6)]
    for u in ped: p.box('chWhite', u - .44, u + .44, 26.84, 28.36, -3.5, -2.66); p.box('chWhite', u - .5, u + .5, 28.36, 28.48, -3.56, -2.6); inst.append(('urn', p.M @ T(u, 28.48, -3.08)))
    for u in (-13.6, -8.16, 8.16, 13.6): p.box('chTrim', u - .6, u + .6, 22.02, 25.9, -3, -2.86)
    u = -14.3
    while u < 14.4:
        if all(abs(u - q) > .52 for q in ped): inst.append(('baluster', p.M @ T(u, 27.02, -3.07, s=(1.15, 1.0, 1.15))))
        u += .335
    for s in (-1, 1): tower(p.at(s * 18.95, 0, -6.1), inst)
    # main roof: one ridge across the transepts, hipped at both ends; the peaks were measured on a photograph from the west
    RU, RY, RZ = 15.3, 27.0, -28.2
    def eave(i, e=.5):
        A, B, C = N[i - 1], N[i], N[(i + 1) % n]; l0, l1 = math.dist(A, B), math.dist(B, C); n0, n1 = ((B[1] - A[1]) / l0, -(B[0] - A[0]) / l0), ((C[1] - B[1]) / l1, -(C[0] - B[0]) / l1); d = 1 + n0[0] * n1[0] + n0[1] * n1[1]; return Vector((B[0] + (n0[0] + n1[0]) / d * e, 19.58, -(B[1] + (n0[1] + n1[1]) / d * e)))
    top = lambda v: Vector((max(-RU, min(RU, v.x)), RY, RZ))
    for i in range(n):
        a, b = eave(i), eave((i + 1) % n); c, d = top(b), top(a)
        for q in ((a, b, c), (a, c, d)):
            nn = (q[1] - q[0]).cross(q[2] - q[0])
            if nn.length < 1e-3: continue
            nn.normalize(); g = math.hypot(nn.x, nn.z); dx, dz = (-nn.x / g, -nn.z / g) if g > .02 else (0, 1); p.add('chRoof', q, [(0, 1, 2)], [[(v.x * -dz + v.z * dx, (v.x * dx + v.z * dz) / max(nn.y, .2)) for v in q]])
    p.tube('chRoof', [(-RU, RY, RZ), (RU, RY, RZ)], .09, 6)
    for s in (-1, 1): p.at(s * RU, RY - .15, RZ).lathe('terra', [(.34, 0), (.3, .25), (.14, .35), (.12, .6), (.24, .75), (.27, .95), (.2, 1.15), (.08, 1.3), (.06, 1.7), (.1, 1.76), (0, 1.9)], 14)
    # terrace: four steps all round, pavement on top
    for i, o in enumerate((3.9, 3.5, 3.1, 2.7)): y = -.6 + i * .15; p.sweep('chStone', N, [(o - .02, y - .02), (o - .02, y + .11), (o + .02, y + .125), (o + .02, y + .145), (o + .01, y + .15), (o - .45 if i < 3 else -.3, y + .15)])
    for s in (-1, 1):
        for x in (5.9, 7.0): topiary(p.at(s * x, 0, 1.7))
        rail(p.at(s * 14.5, 0, 0)); p.box('iron', s * 19.6 - 1.5, s * 19.6 + 1.5, 0, .05, 2.3, 2.5); p.box('lamp', s * 19.6 - 1.45, s * 19.6 + 1.45, .05, .09, 2.33, 2.47)
    lib = mats; o = obj('Nagytemplom', p.g.mesh('Nagytemplom', lib), ROOT, 'Nagytemplom')
    mk_inst({'column': column(), 'ionic': ionic(1.52), 'corinthian': corinthian(), 'baluster': baluster(), 'urn': urn()}, inst, ROOT, 'Nagytemplom'); return o
def pipe(g):
    g.cyl('iron', .08, .08, 18.6, 10, 0); [g.cyl('iron', .1, .1, .06, 10, y) for y in (1.2, 4.5, 8, 11.5, 15)]; g.at(0, 18.5, 0).cyl('iron', .09, .2, .35, 10)
def lantern(q):
    q.tube('iron', [(0, .35, -.2), (0, .55, .05), (0, .5, .3), (0, .38, .34)], .018, 6, smooth=5); q.box('iron', -.06, .06, .2, .5, -.22, -.18); l = q.at(0, 0, .34); l.lathe('iron', [(.02, .38), (.14, .27), (.15, .24)], 6); l.lathe('lamp', [(.07, 0), (.13, .24)], 6); l.lathe('iron', [(0, -.06), (.08, -.02), (.08, 0)], 6); [l.at(ry=i * PI / 3).tube('iron', [(0, 0, .075), (0, .25, .14)], .008, 4) for i in range(6)]
def topiary(q):
    import random; r = random.Random(int(q.M[0][3] * 7)); q.lathe('terra', [(0, 0), (.24, 0), (.3, .34), (.34, .36), (.34, .44), (.3, .44), (.28, .38), (0, .38)], 24); q.cyl('bark', .025, .02, .5, 6, .38); q.at(0, 1.1, 0).ball('hedgeCore', .36, 14, 10)
    for i in range(1100): a = r.random() * 2 * PI; z = r.random() * 2 - 1; c = math.sqrt(1 - z * z); q.at(math.cos(a) * c * .4, 1.1 + z * .4, math.sin(a) * c * .4, ry=r.random() * 6, rx=r.random() * 6).add('hedge', [(-.02, 0, 0), (0, -.012, .035), (.02, 0, 0), (0, .012, -.035)], [(0, 1, 2, 3)])
def rail(q):
    pts = [(0, .95, 2.4), (0, .95, 2.75), (0, .35, 4.0)]; q.tube('zinc', pts, .022, 8)
    for z, y in ((2.5, 0), (3.95, -.6)): q.cyl('zinc', .02, .02, .95 if y == 0 else .97, 8, y) if False else q.at(0, y, z).cyl('zinc', .02, .02, .95, 8)
