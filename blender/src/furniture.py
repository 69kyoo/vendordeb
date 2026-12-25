"""Lamps, catenary, benches, signals and signs at OSM positions (plus a few read from the tower photograph)."""
import random
from lib import *
from ground import Ground, dens
from houses import text
def lamp():
    p = P(); k = 'lampiron'; p.lathe(k, [(.42, 0), (.42, .16), (.38, .2), (.38, .42), (.34, .5), (.3, .56), (.32, .66), (.27, .8), (.2, 1.1), (.19, 1.7), (.25, 1.8), (.25, 1.92), (.19, 2.0), (.17, 2.35), (.21, 2.42), (.21, 2.52), (.16, 2.6), (.13, 6), (.17, 6.05), (.18, 6.12), (.17, 6.2), (.12, 6.28), (.1, 10.6), (.15, 10.66), (.15, 10.82), (.09, 10.9), (.07, 12.4), (.02, 12.5)], 20)
    for i in range(12): p.at(ry=2 * PI * i / 12).tube(k, [(0, .85, .262), (0, 1.1, .2), (0, 1.68, .19)], .016, 5)
    p.at(0, 3.6, 0, rx=PI / 2).torus(k, .74, .03, 36, 8)
    for i in range(6): a = i * PI / 3; q = p.at(ry=a); q.box(k, .1, .74, 3.585, 3.615, -.015, .015); q.at(.74, 3.7, 0).lathe('black', [(0, -.22), (.12, -.18), (.19, -.08), (.21, 0)], 12); q.at(.42, 3.45, 0).torus(k, .13, .012, 16, 5)
    sc = [(0, 11.8, 0), (-.12, 12.2, 0)] + [(-.72 + math.cos(-PI / 2 + i / 32 * PI * 3.1) * .72 * (1 - i / 42), 13.1 + math.sin(-PI / 2 + i / 32 * PI * 3.1) * .72 * (1 - i / 42), 0) for i in range(33)]; p.tube(k, sc, .032, 7, smooth=2)
    for s in (1, -1):
        q = p.at(s=(s, 1, 1)); q.tube(k, [(0, 9.2, 0), (.9, 9.35, 0), (2.1, 9.3, 0)], .035, 7, smooth=6); q.tube(k, [(0, 8.2, 0), (.5, 8.35, 0), (1, 8.8, 0), (1.6, 9.28, 0)], .026, 6, smooth=6); q.at(.45, 8.95, 0).torus(k, .24, .018, 20, 5); q.at(.95, 9.12, 0).torus(k, .14, .018, 16, 5); q.at(1.5, 9.5, 0).torus(k, .12, .015, 16, 5)
        l = q.at(2.05, 8.62, 0); l.lathe(k, [(.02, .7), (.05, .62), (.08, .56), (.07, .4), (.16, .32), (.27, .16), (.34, .06), (.36, 0), (.33, 0), (.2, .16)], 24); l.at(0, -.02, 0, s=(1, 1.15, 1)).ball('lamp', .2, 16, 10); l.at(0, -.28, 0).ball(k, .035, 8, 6)
    p.tube('zinc', [(0, 7.2, 0), (2.4, 7.05, 0), (5, 6.9, 0)], .03, 7); p.tube('zinc', [(0, 8.4, 0), (2.4, 7.6, 0), (5, 6.95, 0)], .014, 5); p.at(5, 6.75, 0).cyl('terra', .04, .04, .14, 8)
    for y in (1.35, 5.2): p.at(0, y, 0).cyl(k, .22 if y < 2 else .16, .22 if y < 2 else .16, .05, 16)
    return p.g
def street():
    p = P(); k = 'lampiron'; p.lathe(k, [(.18, 0), (.18, .1), (.14, .16), (.13, .7), (.1, .78), (.09, 1), (.055, 6.2)], 14); p.tube(k, [(0, 6.1, 0), (.25, 6.5, 0), (.8, 6.62, 0)], .035, 7, smooth=6); q = p.at(.85, 6.46, 0, s=(1.3, .6, 1)); q.lathe('black', [(.26, 0), (.25, .1), (.18, .2), (0, .26)], 18); q.at(0, 0, 0, s=(1, .4, 1)).ball('lamp', .22, 14, 8); return p.g
def bench():
    p = P()
    for i in range(5): p.box('wood', -.92, .92, .435, .47, -.14 + i * .092, -.065 + i * .092)
    for i in range(4): p.at(0, .56 + i * .105, -.16 - i * .03, rx=-.24).box('wood', -.92, .92, 0, .08, 0, .03)
    for s in (-.72, 0, .72): p.tube('iron', [(s, 0, .34), (s, .22, .27), (s, .42, .3), (s, .43, 0), (s, .43, -.14), (s, .7, -.21), (s, .98, -.3)], .02, 7, smooth=4); p.tube('iron', [(s, 0, -.3), (s, .2, -.2), (s, .43, -.12)], .02, 7, smooth=4); p.tube('iron', [(s, .43, .28), (s, .64, .27), (s, .67, .1), (s, .67, -.18)], .016, 6, smooth=4) if s else None; [p.box('iron', s - .03, s + .03, 0, .015, z - .04, z + .04) for z in (.34, -.3)]
    return p.g
def binn():
    p = P(); p.lathe('greenPaint', [(.2, .1), (.22, .12), (.24, .85), (.26, .87), (.26, .92), (.22, .92), (.2, .2)], 20); p.lathe('black', [(.24, 0), (.24, .03), (.06, .06), (.06, .1), (.2, .1)], 16); [p.at(ry=2 * PI * i / 20).box('greenPaint', -.018, .018, .14, .84, .22, .25) for i in range(20)]; p.at(0, 1.12, 0).lathe('greenPaint', [(.27, 0), (.2, .08), (0, .12)], 20); [p.at(ry=i * PI * 2 / 3).box('black', -.01, .01, .9, 1.13, .22, .24) for i in range(3)]; return p.g
def bike(): p = P(); p.tube('zinc', [(-.4, 0, 0), (-.4, .62, 0), (-.28, .8, 0), (.28, .8, 0), (.4, .62, 0), (.4, 0, 0)], .026, 10, smooth=6); [p.at(s * .4, 0, 0).cyl('zinc', .06, .06, .012, 12) for s in (-1, 1)]; return p.g
def hydrant(): p = P(); k = 'c:#b3281f'; p.lathe(k, [(.16, 0), (.16, .06), (.09, .08), (.09, .68), (.13, .72), (.13, .86), (.09, .93), (.03, .97), (0, 1)], 18); q = p.at(0, .62, 0, rz=PI / 2); q.cyl(k, .055, .055, .38, 12, -.19); [q.cyl(k, .075, .075, .04, 6, y) for y in (-.2, .16)]; return p.g
def planter(): p = P(); p.lathe('curb', [(.42, 0), (.44, .03), (.6, .52), (.66, .55), (.66, .66), (.58, .66), (.55, .56), (0, .57)], 32); p.cyl('soil', .56, .56, .02, 24, .58); return p.g
def signal():
    p = P(); p.lathe('zinc', [(.11, 0), (.11, .3), (.06, .36), (.05, 3.4), (0, 3.44)], 14); q = p.at(0, 2.5, .12); q.cham('black', -.15, .15, 0, .92, 0, .2, .02); q.box('black', -.2, .2, -.05, .97, -.005, .0)
    for i, c in enumerate(('#5a1512', '#5a4312', '#1fbf62')): l = q.at(0, .74 - i * .29, .2); l.at(rx=PI / 2).cyl('c:' + c, .1, .1, .012, 20); n = 14; l.add('black', [(math.cos(PI * j / n) * .115, math.sin(PI * j / n) * .115, z) for z in (0, .16) for j in range(n + 1)], [(j, j + 1, n + 2 + j, n + 1 + j) for j in range(n)] + [(j + 1, j, n + 1 + j, n + 2 + j) for j in range(n)])
    return p.g
def flagpole(q, H=22):
    """Tall tapered mast in front of the pyramid with the national flag hanging in folds; height read off a photograph."""
    k = 'c:#aeb4ba'; q.lathe(k, [(.36, 0), (.36, .04), (.3, .06), (.29, .3), (.27, 1), (.075, H), (0, H + .05)], 20); q.at(0, H + .1, 0).ball('gold', .11, 12, 8); y1 = H - 3.2; q.tube('zinc', [(0, y1 + .25, 0), (.42, y1 + .3, 0)], .03, 6); q.tube('iron', [(.36, y1 + .3, 0), (.36, 1.4, 0)], .008, 4)
    n, m, L = 26, 18, 4.8; rows = [] # the hoist runs down the line, the fly falls beside it, so the stripes hang almost upright
    for i in range(n + 1):
        t = i / n; w = .5 + .42 * math.sin(PI * min(1, t * 1.15)) + .1 * t; rows.append([(.36 + (j / m - .28) * w * .95 + .1 * math.sin(t * 7), y1 + .2 - L * t - .5 * (j / m) * t ** .5 - .25 * math.sin(j / m * PI) * t, .17 * math.sin(j / m * 13 + t * 3.2) * (.35 + .65 * t) + .05 * math.sin(t * 9 + j)) for j in range(m + 1)])
    for c, a in (('c:#c22b35', 0), ('c:#f1efe9', 6), ('c:#2f7a4d', 12)):
        v = [r[j] for r in rows for j in range(a, a + 7)]; f = [(i * 7 + j, (i + 1) * 7 + j, (i + 1) * 7 + j + 1, i * 7 + j + 1) for i in range(n) for j in range(6)]; q.add(c, v, f); q.add(c, [(x, y, z - .008) for x, y, z in v], [g[::-1] for g in f])
def build(city, roofs, mats, mk):
    F = city['furniture']; G = Ground(city); gy = lambda x, y: -.1 if G.road(x, y) else 0; it = []
    def place(k, l, turn=0): [it.append((k, T(q[0], gy(q[0], q[1]), -q[1], ry=(q[2] if len(q) > 2 else 0) + turn))) for q in l]
    place('Kandeláber', F['lampC']); place('Utcai lámpa', F['lampS']); place('Pad', F['bench'], PI / 2); place('Szemetes', F['bin']); place('Tűzcsap', F['hydrant']); place('Virágtartó', F['planter']); place('Jelzőlámpa', F['signal'], PI / 2)
    for x, y, a in F['bike']:
        if math.hypot(x - 5, y + 100) > 3: [it.append(('Kerékpártámasz', T(x - math.sin(a) * k * .8, gy(x, y), -(y + math.cos(a) * k * .8), ry=a))) for k in (-1, 0, 1)]
    mk({'Kandeláber': lamp(), 'Utcai lámpa': street(), 'Pad': bench(), 'Szemetes': binn(), 'Tűzcsap': hydrant(), 'Virágtartó': planter(), 'Jelzőlámpa': signal(), 'Kerékpártámasz': bike()}, it, I, 'Utcabútorok')
    p = P()
    for x, y, a in F['flag']: q = p.at(x, 0, -y); flagpole(q)
    for x, y, a, n in F['stop']:
        q = p.at(x, gy(x, y), -y, ry=a); q.cyl('zinc', .035, .035, 2.85, 10); q.box('c:#1d4fa0', -.02, .02, 2.38, 2.82, .03, .47); q.box('c:#f4f4f2', -.024, .024, 2.5, 2.72, .12, .38); q.box('c:#f5f3ec', -.012, .012, 2.12, 2.34, .03, .95)
        if n and math.hypot(x, y) < 260: [text(q.at(s * .013, 0, .49, ry=s * PI / 2), n, 0, 2.19, 0, .11, 'black', ex=.001) for s in (-1, 1)]
    for x, y, a, n in F['sign']:
        q = p.at(x, 0, -y, ry=a); q.cyl('zinc', .035, .035, 2.8, 10); q.box('c:#f6f4ee', 0, 1.15, 2.4, 2.7, .035, .05); q.ring('black', O(.575, 2.41, 2.69, 1.13).path(), O(.575, 2.425, 2.675, 1.1).path(), .045, .052)
        if math.hypot(x, y) < 260: text(q, n, .575, 2.51, .051, .13, 'black', ex=.001)
    for l in city['fences']:
        for a, b in zip(l, l[1:]):
            L = math.dist(a, b)
            if not .2 <= L <= 90: continue
            q = p.at(frame(a, b)); [q.box('iron', 0, L, h, h + .04, -.015, .015) for h in (.23, 1.33)]; n = round(L / .14)
            for i in range(n + 1): q.box('iron', L * i / n - .008, L * i / n + .008, .02, 1.45, -.008, .008)
    obj('Táblák és kerítések', p.g.mesh('Táblák', mats), c='Utcabútorok'); w = P()
    for t in city['tracks']:
        for a, b in zip(t, t[1:]):
            if min(math.hypot(*a), math.hypot(*b)) > 420: continue
            L = math.dist(a, b); w.tube('black', [(a[0], 5.6, -a[1]), (b[0], 5.6, -b[1])], .009, 4); m = max(1, round(L / 25)); pt = [(a[0] + (b[0] - a[0]) * i / (m * 6), 6.8 - .35 * 4 * ((i % 6) / 6) * (1 - (i % 6) / 6), -(a[1] + (b[1] - a[1]) * i / (m * 6))) for i in range(m * 6 + 1)]; w.tube('black', pt, .008, 4); [w.tube('black', [q, (q[0], 5.6, q[2])], .004, 3) for q in pt[::3]]
    obj('Felsővezeték', w.g.mesh('Felsővezeték', mats), c='Utcabútorok')
