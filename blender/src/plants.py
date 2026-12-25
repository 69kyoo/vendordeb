"""Trees (own EZ-Tree meshes, MIT), hedges, beds, baskets and lawn built from real leaf geometry."""
import json, os, random, numpy as np, bpy
from lib import *
import mats as MM
A = os.path.join(MM.ROOT, 'blender', 'assets'); R = np.random.default_rng(5)
def raw(name, V, n, mats, mi, uv=None):
    """Mesh of independent n-gons from a (count, n, 3) y-up array."""
    c = len(V); me = bpy.data.meshes.new(name); v = V.reshape(-1, 3); me.vertices.add(c * n); me.loops.add(c * n); me.polygons.add(c); me.vertices.foreach_set('co', np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).astype(np.float32).ravel()); me.loops.foreach_set('vertex_index', np.arange(c * n, dtype=np.int32)); me.polygons.foreach_set('loop_start', np.arange(0, c * n, n, dtype=np.int32))
    [me.materials.append(m) for m in mats]; me.polygons.foreach_set('material_index', np.asarray(mi, np.int32)); me.update(calc_edges=True); return me
def unit(a): return a / np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9)
def cards(p, nrm, s, jit=.7):
    """Pointed leaves facing roughly along nrm."""
    n = len(p); N_ = unit(nrm + (R.random((n, 3)) - .5) * 2 * jit); a = unit(np.cross(N_, R.random((n, 3)) - .5)); b = np.cross(N_, a); s = np.broadcast_to(np.asarray(s), (n,))[:, None]; return np.stack([p - a * s, p - b * s * .5 + N_ * s * .12, p + a * s, p + b * s * .5 + N_ * s * .12], 1)
def crown(v, nb):
    """Rounded cone of the square's trees after the tower photograph; the same outline as in the game's vegetation.ts."""
    low = v[nb:, 1].min(); y = np.where(v[:, 1] < low, v[:, 1] / max(low, .01) * .12, .12 + .88 * (v[:, 1] - low) / (1 - low)); r = np.hypot(v[:, 0], v[:, 2]); n = 16; b = np.clip((y * n).astype(int), 0, n - 1)
    f = lambda t: .35 * math.sqrt(min(1, max(0, (t - .1) / .16))) * max(0, 1 - max(0, (t - .3) / .72) ** 1.7) ** .62
    s = [np.clip(f((i + .5) / n) / max(np.quantile(r[nb:][b[nb:] == i], .88), 1e-4), .35, 2.2) if (b[nb:] == i).any() else 1 for i in range(n)]; at = lambda t: np.interp(t * n - .5, np.arange(n), s)
    m = np.where(y < .12, 1 + (at(.12) - 1) * np.clip(y / .12, 0, 1) ** 2, at(y)); return np.stack([v[:, 0] * m, y, v[:, 2] * m], 1).astype(np.float32)
def tree(name, k, mats):
    d = json.load(open(os.path.join(A, name + '.json'))); v, uv, idx, mi = [], [], [], []; o = 0
    for m, q in enumerate((d['b'], d['l'])): p = np.array(q['p'], np.float32).reshape(-1, 3); v.append(p); uv.append(np.array(q['u'], np.float32).reshape(-1, 2)); i = np.array(q['i'], np.int32); idx.append(i + o); o += len(p); mi.append(np.full(len(i) // 3, m, np.int32))
    lp, lu, li = v[1], uv[1], idx[1]; cy = lp[:, 1].mean()
    for j, (t, e) in enumerate(((1.9, .93), (4.1, .86)) if k == 1 else ((2.2, .9),)): # fuller crowns: extra leaf shells inside the outline
        c_, s_ = math.cos(t), math.sin(t); q = np.stack([(lp[:, 0] * c_ + lp[:, 2] * s_) * e, cy + (lp[:, 1] - cy) * e, (-lp[:, 0] * s_ + lp[:, 2] * c_) * e], 1); v.append(q.astype(np.float32)); uv.append(lu); idx.append(li - len(v[0]) + o); o += len(q); mi.append(mi[1])
    nb = len(v[0]); v, uv, idx, mi = map(np.concatenate, (v, uv, idx, mi)); h = float(v[:, 1].max()); v = v / h
    if k < 2: v = crown(v, nb)
    me = bpy.data.meshes.new('Fa ' + name); me.vertices.add(len(v)); me.vertices.foreach_set('co', np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).ravel()); me.loops.add(len(idx)); me.loops.foreach_set('vertex_index', idx); me.polygons.add(len(mi)); me.polygons.foreach_set('loop_start', np.arange(0, len(idx), 3, dtype=np.int32)); me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv[idx].ravel()); me.materials.append(mats(f'bark{k}')); me.materials.append(mats(f'leaf{k}')); me.polygons.foreach_set('material_index', mi); me.update(calc_edges=True); me.shade_smooth(); return me
def build(city, roofs, mats, mk):
    sp = [[tree(n + s, k, mats) for s in '12'] for k, n in enumerate(('ash', 'aspen', 'oak'))]
    g = P(); n = 24; hole = lambda a, e: (math.cos(a) * e, math.sin(a) * e); sq = lambda a, e: (lambda c, s: (c / max(abs(c), abs(s)) * e, s / max(abs(c), abs(s)) * e))(math.cos(a), math.sin(a)); A_ = [2 * PI * (i + .5) / n for i in range(n)]
    q = g.at(rx=-PI / 2); q.ring('castiron', [sq(a, .7) for a in A_], [sq(a, .64) for a in A_], 0, .014); q.ring('castiron', [hole(a, .27) for a in A_], [hole(a, .22) for a in A_], 0, .014); q.poly('soil', [hole(a, .68) for a in A_], .004)
    for a in A_: q.at(rz=a).box('castiron', .26, .66 / max(abs(math.cos(a)), abs(math.sin(a))), -.02, .02, 0, .012)
    [q.ring('castiron', [sq(a, e + .02) for a in A_], [sq(a, e - .02) for a in A_], 0, .0125) for e in (.38, .51)]; grate = g.g.mesh('Faveremrács', mats); paved = [r for k in ('square', 'walk') for r in city['regions'].get(k, [])]
    for x, y, *_ in city['trees']:
        if math.hypot(x, y) < 230 and any(inside(x, y, r[0]) and not any(inside(x, y, h) for h in r[1:]) for r in paved) and not any(inside(x, y, b) for b in city['beds']): obj('Faveremrács', grate, T(x, .003, -y, ry=.06), 'Utcabútorok')
    for x, y, k, h, *_ in city['trees']: r = random.Random(round(x * 91 + y * 57)); w = h * (.92 + r.random() * .2); obj('Fa', sp[k][r.randrange(2)], T(x, -.03, -y, ry=r.random() * 6.28, s=(w, h, w)), 'Fák')
    g = P(); L_, N_, S_ = [], [], []
    def run(a, b, w, h):
        L = math.dist(a, b)
        if L < .3: return
        dx, dy = (b[0] - a[0]) / L, (b[1] - a[1]) / L; g.at(frame(a, b)).box('hedgeCore', -w * .35, L + w * .35, 0, h - .06, -w / 2 + .07, w / 2 - .07); n = int(L * (2 * h + w) * 330); t = R.random(n) * (L + w) - w / 2; s = R.random(n) * (2 * h + w); o = np.where(s < h, -w / 2, np.where(s < 2 * h, w / 2, (s - 2 * h) - w / 2)); y = np.where(s < h, s, np.where(s < 2 * h, s - h, h)); nn = np.where(s < h, -1, np.where(s < 2 * h, 1, 0)); j = R.normal(0, .025, n)
        L_.append(np.stack([a[0] + dx * t - dy * (o + j * nn), y + j * (nn == 0), -(a[1] + dy * t + dx * (o + j * nn))], 1)); N_.append(np.stack([-dy * nn, (nn == 0) * 1.0, -dx * nn], 1)); S_.append(.026 + R.random(n) * .022)
    F = []
    for poly in city['beds']:
        q = ccw(poly); cx = sum(v[0] for v in q) / len(q); cy = sum(v[1] for v in q) / len(q); ins = lambda d: [(x + (cx - x) / math.hypot(x - cx, y - cy) * d, y + (cy - y) / math.hypot(x - cx, y - cy) * d) for x, y in q]; e = ins(.45); [run(v, e[(i + 1) % len(e)], .62, .78) for i, v in enumerate(e)]; F.append(ins(.85))
    for h in city['hedges']: [run(a, b, .7, 1.1) for a, b in zip(h, h[1:]) if min(segdist((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, u, v)[0] for q in city['beds'] for u, v in zip(q, q[1:] + q[:1])) > 2]
    s = np.concatenate(S_); obj('Sövények levelei', raw('Sövénylevelek', cards(np.concatenate(L_), np.concatenate(N_), s), 4, [mats('hedge')], np.zeros(len(s))), c='Növényzet'); obj('Sövények magja', g.g.mesh('Sövénymag', mats), c='Növényzet')
    def scatter(poly, den):
        xs = [v[0] for v in poly]; ys = [v[1] for v in poly]; n = int((max(xs) - min(xs)) * (max(ys) - min(ys)) * den); p = np.stack([R.uniform(min(xs), max(xs), n), R.uniform(min(ys), max(ys), n)], 1); return p[mask(p, poly)]
    def mask(p, poly):
        r = np.zeros(len(p), bool); a = np.asarray(poly); b = np.roll(a, 1, 0)
        for (x0, y0), (x1, y1) in zip(a[:, :2], b[:, :2]):
            if y0 != y1: r ^= ((y0 > p[:, 1]) != (y1 > p[:, 1])) & (p[:, 0] < (x1 - x0) * (p[:, 1] - y0) / (y1 - y0) + x0)
        return r
    V, m = [], []
    for q in F:
        p = scatter(q, 420); n = len(p); fl = R.random(n) < .1; kind = 1 + (np.floor(np.abs(np.sin(np.floor(p[:, 0] * 1.2) * 12.9 + np.floor(p[:, 1] * 1.2) * 78.2)) * 3)).astype(int) % 3; y = .08 + R.random(n) * .2 + fl * .1; V.append(cards(np.stack([p[:, 0], y, -p[:, 1]], 1), np.tile([0., 1, 0], (n, 1)), np.where(fl, .032, .05), .6)); m.append(np.where(fl, kind, 0))
    obj('Ágyások növényei', raw('Ágyások növényei', np.concatenate(V), 4, [mats(k) for k in ('ivy', 'fl0', 'fl1', 'fl2')], np.concatenate(m)), c='Növényzet')
    # hanging baskets on the big lamps, plants in the tubs
    def bunch(c, r0, n, sag): d = unit(R.normal(size=(n, 3))); d[:, 1] = np.where(d[:, 1] < -.5, -d[:, 1], d[:, 1]); p = d * r0 * (.75 + R.random((n, 1)) * .4); p[:, 1] = np.where(p[:, 1] < 0, p[:, 1] * sag, p[:, 1] * .75); f = R.random(n) < .28; return cards(p + c, d, np.where(f, .026, .04)), np.where(f, np.where(R.random(n) < .75, 1, 2), 0)
    b = [bunch(np.array([math.cos(k * PI / 3) * .74, 3.76, -math.sin(k * PI / 3) * .74]), .3, 420, 1.4) for k in range(6)]; M3 = [mats(k) for k in ('ivy', 'fl0', 'fl1')]; me = raw('Virágkosarak', np.concatenate([x[0] for x in b]), 4, M3, np.concatenate([x[1] for x in b])); [obj('Virágkosarak', me, T(q[0], 0, -q[1], ry=q[2]), 'Növényzet') for q in city['furniture']['lampC']]
    v, k = bunch(np.array([0, .72, 0]), .56, 1500, .5); me = raw('Virágtartó növény', v, 4, M3, k); [obj('Virágtartó növény', me, T(q[0], 0, -q[1]), 'Növényzet') for q in city['furniture']['planter']]
    # lawn blades round the square, thinner with distance
    V = []
    for poly in city['regions']['grass']:
        xs = [v[0] for v in poly[0]]; ys = [v[1] for v in poly[0]]
        if min(xs) > 60 or max(xs) < -90 or min(ys) > 60 or max(ys) < -130: continue
        q = poly[0]; p = scatter(q, 420); p = p[(p[:, 0] > -90) & (p[:, 0] < 60) & (p[:, 1] > -130) & (p[:, 1] < 60)]
        for h in poly[1:]: p = p[~mask(p, h)]
        d = np.hypot(p[:, 0] + 28, p[:, 1] + 20); p = p[R.random(len(p)) < np.clip(1.15 - d / 70, .12, 1)]; n = len(p)
        if not n: continue
        a = R.random(n) * 6.283; h = .05 + R.random(n) * .05; w = .006; e = R.normal(0, .025, (n, 2)); c, s = np.cos(a) * w, np.sin(a) * w; z = np.zeros(n); V.append(np.stack([np.stack([p[:, 0] - c, z, -p[:, 1] - s], 1), np.stack([p[:, 0] + c, z, -p[:, 1] + s], 1), np.stack([p[:, 0] + e[:, 0], h, -p[:, 1] + e[:, 1]], 1)], 1))
    if V: V = np.concatenate(V); print('blades', len(V)); obj('Fűszálak', raw('Fűszálak', V, 3, [mats('blade')], np.zeros(len(V))), c='Növényzet')
