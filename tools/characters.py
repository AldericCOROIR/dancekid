"""Models the three DanceKid dancers from signed distance fields and writes assets/dancers-data.js.

Every garment is its own small mesh, skinned to the skeleton that assets/dancers.js animates.
Usage: python3 tools/characters.py            (needs numpy)
"""
import base64, json, struct, sys
from pathlib import Path
import numpy as np

# ---------------------------------------------------------------- skeleton (metres, T-pose, +x = dancer's left, +z = front)
J = dict(hips=(0, .90, 0), spine=(0, 1.0, 0), chest=(0, 1.14, 0), neck=(0, 1.345, -.012), head=(0, 1.42, 0),
         clavL=(.03, 1.30, 0), armL=(.155, 1.30, -.01), foreL=(.395, 1.30, -.015), handL=(.615, 1.30, 0),
         thighL=(.088, .865, 0), shinL=(.10, .475, .01), footL=(.105, .085, -.015), toeL=(.115, .03, .105))
TIP = dict(hips=(0, .99, 0), spine=(0, 1.13, 0), chest=(0, 1.31, 0), neck=(0, 1.42, 0), head=(0, 1.62, 0),
           clavL=(.14, 1.30, 0), armL=(.39, 1.30, -.015), foreL=(.61, 1.30, 0), handL=(.72, 1.30, 0),
           thighL=(.10, .48, .01), shinL=(.105, .09, -.015), footL=(.112, .035, .09), toeL=(.12, .03, .17))
PARENT = dict(hips=None, spine='hips', chest='spine', neck='chest', head='neck', clavL='chest', armL='clavL', foreL='armL',
              handL='foreL', thighL='hips', shinL='thighL', footL='shinL', toeL='footL')
def mirror(t): return (-t[0], t[1], t[2])
for d in (J, TIP):
    for k in [k for k in d if k.endswith('L')]: d[k[:-1] + 'R'] = mirror(d[k])
for k in [k for k in PARENT if k.endswith('L')]:
    p = PARENT[k]; PARENT[k[:-1] + 'R'] = p[:-1] + 'R' if p.endswith('L') else p
BASE = list(J)          # shared bones, dynamic ones (hair, ears, skirt) are appended per dancer

# ---------------------------------------------------------------- distance field helpers. A field maps (N,3) points to N distances.
def V(*a): return np.array(a, np.float32)
def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def cone(a, b, ra, rb, flat=1.):            # round cone, optional depth squash
    a, b = V(*a), V(*b)
    def f(p):
        q = p.copy(); q[:, 2] = a[2] + (q[:, 2] - a[2]) / flat; ab = b - a
        t = np.clip((q - a) @ ab / (ab @ ab), 0, 1)
        return (np.linalg.norm(q - a - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t)) * min(1, flat)
    return f
def chain(pts, k=.03, flat=1.):             # pts: (x,y,z,r)
    fs = [cone(a[:3], b[:3], a[3], b[3], flat) for a, b in zip(pts, pts[1:])]
    return union(*fs, k=k)
def ball(c, r):
    c, r = V(*c), V(*(r if hasattr(r, '__len__') else (r,) * 3))
    def f(p):
        q = p - c; k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (r * r), axis=1) + 1e-6
        return np.where(k0 < 1e-3, -r.min(), k0 * (k0 - 1) / k1)
    return f
def box(c, h, r=.01, rot=None):
    c, h = V(*c), V(*h) - r
    def f(p):
        q = p - c
        if rot is not None: q = q @ rot
        q = np.abs(q) - h
        return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
    return f
def torus(c, R, r, axis=1, sq=(1, 1, 1)):
    c, sq = V(*c), V(*sq)
    def f(p):
        q = (p - c) / sq; o = [i for i in range(3) if i != axis]
        return np.hypot(np.hypot(q[:, o[0]], q[:, o[1]]) - R, q[:, axis]) - r
    return f
def union(*fs, k=.02):
    def f(p):
        d = fs[0](p)
        for g in fs[1:]: d = smin(d, g(p), k)
        return d
    return f
def cut(f, *planes, k=.006):                # keep the side where n.p < d
    def g(p):
        d = f(p)
        for n, o in planes: n = V(*n); n = n / np.linalg.norm(n); d = smax(d, p @ n - o, k)
        return d
    return g
def minus(f, g, k=.006): return lambda p: smax(f(p), -g(p), k)
def grow(f, r): return lambda p: f(p) - r
def shell(f, t): return lambda p: np.abs(f(p)) - t
def both(f):                                # mirror a left-side field
    def g(p): q = p.copy(); q[:, 0] = np.abs(q[:, 0]); return f(q)
    return g
def folds(f, amp, fn): return lambda p: f(p) + amp * fn(p)
def roty(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], np.float32)
def rotz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], np.float32)
def rotx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]], np.float32)

# ---------------------------------------------------------------- surface nets
def mesh(f, lo, hi, h):
    lo, hi = np.array(lo, np.float32), np.array(hi, np.float32)
    n = np.ceil((hi - lo) / h).astype(int) + 1
    g = np.stack(np.meshgrid(*[lo[i] + h * np.arange(n[i]) for i in range(3)], indexing='ij'), -1).astype(np.float32)
    v = np.concatenate([f(c) for c in np.array_split(g.reshape(-1, 3), max(1, n.prod() // 400000))]).reshape(n)
    s = v < 0
    acc = np.zeros((*(n - 1), 3), np.float32); cnt = np.zeros(n - 1, np.float32)
    quads = []
    for ax in range(3):
        a = [slice(None)] * 3; b = [slice(None)] * 3; a[ax] = slice(0, -1); b[ax] = slice(1, None)
        va, vb = v[tuple(a)], v[tuple(b)]; e = np.argwhere(s[tuple(a)] != s[tuple(b)])
        if not len(e): continue
        t = va[tuple(e.T)] / (va[tuple(e.T)] - vb[tuple(e.T)]); pt = e.astype(np.float32); pt[:, ax] += t
        o1, o2 = (ax + 1) % 3, (ax + 2) % 3
        ring = []
        for d1, d2 in ((0, 0), (-1, 0), (-1, -1), (0, -1)):
            c = e.copy(); c[:, o1] += d1; c[:, o2] += d2; ring.append(c)
            ok = ((c >= 0) & (c < n - 1)).all(1)
            np.add.at(acc, tuple(c[ok].T), pt[ok]); np.add.at(cnt, tuple(c[ok].T), 1)
        q = np.stack(ring, 1); ok = ((q >= 0) & (q < n - 1)).all((1, 2)); q = q[ok]
        flip = s[tuple(a)][tuple(e.T)][ok]
        q[~flip] = q[~flip][:, ::-1]; quads.append(q)
    q = np.concatenate(quads); used = cnt > 0
    index = -np.ones(cnt.shape, np.int64); index[used] = np.arange(used.sum())
    p = lo + h * (acc[used] / cnt[used][:, None]); q = index[tuple(np.moveaxis(q, -1, 0))]
    def normal(p, e=.0015):
        g = np.stack([f(p + e * np.eye(3, dtype=np.float32)[i]) - f(p - e * np.eye(3, dtype=np.float32)[i]) for i in range(3)], 1)
        return g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-9)
    for _ in range(2): p = p - normal(p) * np.clip(f(p), -h * .5, h * .5)[:, None]
    nrm = normal(p, h * .25)
    tri = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
    # Winding must follow the normals
    fn = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]])
    if (fn * nrm[tri[:, 0]]).sum() < 0: tri = tri[:, ::-1]
    return p.astype(np.float32), nrm.astype(np.float32), tri

# ---------------------------------------------------------------- shared anatomy
LEG = both(chain([(.088, .885, -.004, .088), (.098, .66, .0, .068), (.10, .475, .012, .050), (.103, .34, -.012, .051), (.105, .10, -.012, .033)], .03))
TORSO = union(chain([(0, .905, -.004, .118), (0, 1.02, 0, .098), (0, 1.17, .002, .118), (0, 1.245, 0, .112)], .05, .74),
              both(cone((.05, 1.29, -.006), (.15, 1.295, -.01), .055, .052)), k=.05)
NECK = cone((0, 1.30, -.012), (0, 1.44, .0), .046, .042)
ARM = both(chain([(.150, 1.30, -.01, .049), (.27, 1.30, -.012, .044), (.395, 1.30, -.015, .036), (.47, 1.30, -.01, .038), (.615, 1.30, 0, .026)], .02))
HEADC = (0, 1.545, .018)
HEAD = union(ball(HEADC, (.106, .118, .114)), ball((0, 1.487, .042), (.076, .068, .074)), k=.05)
NOSE = ball((0, 1.517, .132), (.013, .017, .014))
EARS = both(ball((.108, 1.528, .008), (.016, .028, .02)))
def hand(p):                                # relaxed open hand, thumb forward
    o = V(.615, 1.30, 0); q = p.copy(); q[:, 0] = np.abs(q[:, 0]); q = (q - o) / 1.22
    d = ball((.048, 0, .002), (.046, .020, .038))(q)
    d = smin(d, cone((-.01, 0, 0), (.03, 0, 0), .022, .026)(q), .02)
    for z, l, w in ((.028, .062, .0), (.010, .070, .006), (-.009, .064, .004), (-.027, .050, -.004)):
        d = smin(d, chain([(.074, 0, z, .0105), (.074 + l * .55, -.006, z * 1.15, .0098), (.074 + l, -.020, z * 1.2, .0088)], .008)(q), .007)
    d = smin(d, chain([(.022, -.004, .026, .013), (.045, -.008, .054, .0115), (.074, -.010, .068, .0098)], .01)(q), .012)
    return d * 1.22
def shoe(top=.11, sole=.030, wide=1.):      # chunky trainer, returns (upper, sole)
    up = union(ball((.113, .062, .055), (.056 * wide, .052, .125)), cone((.106, .07, -.02), (.106, top, -.018), .054 * wide, .050), ball((.107, .06, -.035), (.052 * wide, .055, .055)), k=.035)
    foot = union(box((.115, 0, .10), (.060 * wide, .2, .075), .055), box((.107, 0, -.02), (.052 * wide, .2, .075), .05), k=.05)
    up = cut(up, ((0, -1, 0), -sole * .8))
    def s(p): return smax(foot(p), np.abs(p[:, 1] - sole * .55) - sole * .55, .010)
    return both(up), both(s)
def heart(c, s):
    def f(p):
        x = np.abs(p[:, 0] - c[0]) / s; y = (p[:, 1] - c[1]) / s + .1
        d = np.hypot(np.maximum(x - .42, 0) * 1.0 + np.minimum(x - .42, 0) * .9, y - .32) - .50
        e = (x * .74 - y * .70) - .42 ; e = np.maximum(e, y - .45)
        lower = np.maximum((x + -.0) * .76 + -(y + .92) * .65, y - .38)
        return np.minimum(d, lower) * s
    return f
def lens(shape, z0, thick, curve=5.0):      # extrude a 2D outline on a curved face plane
    def f(p):
        z = z0 - curve * p[:, 0] ** 2
        return smax(shape(p), np.abs(p[:, 2] - z) - thick, .004)
    return f
def disc2(c, r): return lambda p: np.hypot(p[:, 0] - c[0], p[:, 1] - c[1]) - r
def bone(name, parent, pos, **k): return dict(name=name, parent=parent, pos=pos, **k)
ALLARM = ['chest', 'clavL', 'armL', 'foreL', 'handL', 'clavR', 'armR', 'foreR', 'handR']
ALLLEG = ['hips', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']
CORE = ['hips', 'spine', 'chest', 'neck']
BODYB = ((-.30, .72, -.24), (.30, 1.45, .24))
LEGS = ((-.32, .0, -.2), (.32, 1.02, .24)); ARMS = ((-.80, 1.15, -.2), (.80, 1.46, .2)); FACE = ((-.17, 1.38, -.16), (.17, 1.72, .19))
def feet(top): return ((-.22, -.01, -.13), (.22, top, .22))

def part(name, f, bounds, h, mat, bones, sig=.016): return dict(name=name, f=f, b=bounds, h=h, mat=mat, bones=bones, sig=sig)
def common(skin=0, glove=0, lips=True):
    return [part('head', union(HEAD, NOSE, EARS, k=.012), FACE, .0085, skin, ['head']),
            part('neck', NECK, ((-.09, 1.25, -.09), (.09, 1.46, .09)), .013, skin, ['chest', 'neck', 'head']),
            part('hands', hand, ((-.80, 1.2, -.08), (.80, 1.36, .14)), .0068, glove, ['foreL', 'handL', 'foreR', 'handR'], .012)]

# Material slots, coloured in assets/dancers.js: 0 skin, 1 hair, 2 top, 3 second top, 4 trim, 5 bottom, 6 sock, 7 shoe, 8 sole, 9 lens, 10 frame, 11 accessory, 12 accessory 2
def nova():                                 # cat-ear headset, swept hair, bomber jacket, baggy trousers
    sweep = [chain([(-.05 + .035 * i, 1.655 - .008 * abs(i - 1), .07 - .01 * i, .046), (-.03 + .045 * i, 1.715 + .012 * i, .055, .044), (.03 + .045 * i, 1.752 + .010 * i, .01, .030), (.075 + .040 * i, 1.768, -.05, .012)], .03) for i in range(3)]
    fringe = chain([(-.07, 1.640, .085, .034), (-.02, 1.668, .112, .032), (.05, 1.672, .118, .024), (.10, 1.650, .110, .010)], .02)
    back = cut(union(ball((0, 1.572, -.012), (.121, .122, .122)), ball((0, 1.47, -.075), (.075, .07, .05)), k=.03), ((0, -.55, 1), -.825), ((0, -1, .15), -1.425))
    hair = union(back, *sweep, fringe, k=.018)
    band = cut(torus((0, 1.56, 0), .128, .013, 2, (1, 1.12, 1.5)), ((0, -1, 0), -1.545))
    cups = both(box((.128, 1.535, .004), (.024, .042, .038), .02))
    ear = both(cut(union(cone((.078, 1.70, -.0), (.098, 1.775, 0), .034, .006, .55), k=.01), ((0, 0, 0.0001), 1)))
    jacket = union(grow(TORSO, .024), chain([(0, .965, -.0, .124), (0, 1.04, 0, .128), (0, 1.16, 0, .134)], .04, .80), k=.03)
    open_front = lambda p: np.maximum(np.abs(p[:, 0]) - (.028 + .16 * np.clip(p[:, 1] - 1.0, 0, 1)), .02 - p[:, 2])
    sl = both(chain([(.14, 1.30, -.01, .070), (.27, 1.295, -.012, .066), (.40, 1.295, -.014, .058), (.53, 1.297, -.004, .056), (.575, 1.30, 0, .036)], .02))
    sl = folds(sl, .0035, lambda p: np.sin(np.abs(p[:, 0]) * 95 + p[:, 1] * 30))
    pants = union(both(chain([(.090, .87, -.004, .104), (.106, .66, 0, .092), (.112, .47, .010, .080), (.114, .30, -.002, .084), (.110, .17, -.004, .070), (.107, .125, -.008, .050)], .03)), cone((0, .93, 0), (0, .90, 0), .118, .118, .82), k=.03)
    pants = cut(folds(pants, .003, lambda p: np.sin(p[:, 1] * 75 + np.abs(p[:, 0]) * 40) * np.exp(-((p[:, 1] - .28) / .16) ** 2)), ((0, 1, 0), .975))
    up, so = shoe(.125, .040, 1.12)
    visor = lens(box((0, 1.556, 0), (.094, .030, 9), .022), .152, .011, 6.2)
    return dict(name='Nova', bones=[bone('hairA', 'head', (.0, 1.69, .03), tip=(.09, 1.76, -.03), k=90, c=9)],
      parts=common(0, 0) + [
        part('hair', hair, ((-.17, 1.36, -.18), (.24, 1.82, .18)), .0095, 1, ['head', 'hairA'], .03),
        part('visor', visor, ((-.14, 1.50, .02), (.14, 1.61, .18)), .0062, 9, ['head']),
        part('band', band, ((-.17, 1.5, -.05), (.17, 1.76, .05)), .008, 11, ['head']),
        part('cups', cups, ((-.18, 1.47, -.06), (.18, 1.60, .07)), .0085, 12, ['head']),
        part('ears', ear, ((-.17, 1.64, -.06), (.17, 1.80, .06)), .0075, 11, ['head']),
        part('tee', cut(grow(TORSO, .010), ((0, 1, 0), 1.335), ((0, -1, 0), -.90), ((1, 0, 0), .082), ((-1, 0, 0), .082), ((0, .35, -1), .45)), BODYB, .015, 3, CORE + ['clavL', 'clavR']),
        part('jacket', minus(cut(jacket, ((0, 1, 0), 1.352), ((0, -1, 0), -.985)), open_front, .012), BODYB, .0125, 2, CORE + ['clavL', 'armL', 'clavR', 'armR']),
        part('collar', cut(torus((0, 1.348, -.004), .074, .020, 1, (1, 1.2, .92)), ((0, .2, 1), .325)), ((-.13, 1.29, -.13), (.13, 1.40, .13)), .0095, 4, ['chest', 'neck'], .03),
        part('hem', minus(cut(shell(union(chain([(0, .975, 0, .128), (0, 1.0, 0, .128)], .02, .82), k=.01), .012), ((0, 1, 0), 1.008), ((0, -1, 0), -.968)), open_front), ((-.17, .93, -.15), (.17, 1.05, .15)), .0095, 4, ['hips', 'spine']),
        part('sleeves', sl, ARMS, .013, 3 + 10, ALLARM),
        part('cuffs', both(cone((.572, 1.30, 0), (.592, 1.30, 0), .040, .038)), ((.5, 1.24, -.07), (.65, 1.36, .07)) and ((-.65, 1.24, -.07), (.65, 1.36, .07)), .009, 4, ['foreL', 'handL', 'foreR', 'handR']),
        part('pants', pants, LEGS, .0145, 5, ALLLEG),
        part('shoe', up, feet(.19), .0105, 7, ['shinL', 'footL', 'toeL', 'shinR', 'footR', 'toeR'], .02),
        part('sole', so, feet(.06), .0095, 8, ['footL', 'toeL', 'footR', 'toeR'], .02)])

def lila():                                 # bunny-ear headband, long ponytail, crop top, flared skirt, striped socks
    cap = cut(union(ball((0, 1.572, -.008), (.122, .124, .124)), ball((0, 1.50, -.07), (.085, .08, .05)), k=.03), ((0, -.62, 1), -.878), ((0, -1, .1), -1.44))
    side = both(chain([(.075, 1.655, .078, .032), (.108, 1.60, .078, .026), (.122, 1.52, .066, .021), (.112, 1.43, .062, .008)], .015))
    bang = chain([(-.02, 1.678, .080, .036), (-.065, 1.652, .105, .028), (-.10, 1.60, .100, .014)], .02)
    bang2 = chain([(.01, 1.676, .085, .034), (.06, 1.655, .105, .026), (.09, 1.62, .102, .012)], .02)
    tail = chain([(0, 1.66, -.115, .036), (0, 1.70, -.185, .060), (0, 1.60, -.255, .078), (0, 1.43, -.270, .074), (0, 1.25, -.262, .058), (0, 1.09, -.25, .034), (0, 1.0, -.235, .008)], .035)
    tail = folds(tail, .006, lambda p: np.sin(np.arctan2(p[:, 2] + .25, p[:, 0]) * 5 + p[:, 1] * 9))
    ears = both(union(cone((.050, 1.70, .0), (.085, 1.84, -.01), .020, .034, .5), cone((.085, 1.84, -.01), (.100, 1.955, -.012), .034, .008, .5), k=.02))
    inner = both(cone((.057, 1.735, .016), (.093, 1.905, .008), .010, .012, .5))
    band = cut(torus((0, 1.56, .008), .127, .011, 2, (1, 1.1, 1.8)), ((0, -1, 0), -1.56))
    def frame(r): return lens(lambda p: heart((.047, 1.552), .036)(np.c_[np.abs(p[:, 0]), p[:, 1:]]) - r, .152, .008 if r else .010, 5.4)
    top = cut(grow(TORSO, .013), ((0, -1, 0), -1.045), ((0, 1, 0), 1.330))
    strap = both(chain([(.075, 1.335, .06, .016), (.085, 1.365, -.01, .016), (.075, 1.325, -.07, .016)], .01))
    puff = both(union(ball((.185, 1.30, -.01), (.078, .080, .076)), k=.02))
    warm = both(chain([(.40, 1.30, -.014, .040), (.50, 1.30, -.008, .046), (.60, 1.30, 0, .046)], .02))
    def skirt(p):
        y = p[:, 1]; r = np.hypot(p[:, 0], p[:, 2] * 1.12); a = np.arctan2(p[:, 2], p[:, 0])
        t = np.clip((.985 - y) / .25, 0, 1.1); R = .108 + .135 * t ** .85 + .012 * t * np.sin(a * 11)
        d = (r - R) * .80
        return smax(np.abs(d) - .0105, np.maximum(y - .985, .735 - y), .008)
    legs = cut(LEG, ((0, 1, 0), .90)); socks = cut(grow(LEG, .008), ((0, 1, 0), .60), ((0, -1, 0), -.09))
    up, so = shoe(.235, .062, 1.10)
    return dict(name='Lila', bones=[bone('tail1', 'head', (0, 1.68, -.15), tip=(0, 1.50, -.27), k=60, c=6.5), bone('tail2', 'tail1', (0, 1.46, -.268), tip=(0, 1.24, -.262), k=42, c=5), bone('tail3', 'tail2', (0, 1.24, -.262), tip=(0, 1.0, -.235), k=34, c=4.2),
        bone('earL', 'head', (.055, 1.72, 0), tip=(.10, 1.95, -.01), k=110, c=6), bone('earR', 'head', (-.055, 1.72, 0), tip=(-.10, 1.95, -.01), k=95, c=5.5),
        bone('skFL', 'hips', (.06, .97, .07), tip=(.11, .74, .17), leg='L', k=70, c=8), bone('skFR', 'hips', (-.06, .97, .07), tip=(-.11, .74, .17), leg='R', k=70, c=8),
        bone('skBL', 'hips', (.06, .97, -.07), tip=(.11, .74, -.17), leg='L', k=60, c=7), bone('skBR', 'hips', (-.06, .97, -.07), tip=(-.11, .74, -.17), leg='R', k=60, c=7)],
      parts=common(0, 0) + [
        part('hair', union(cap, side, bang, bang2, k=.016), ((-.17, 1.38, -.17), (.17, 1.74, .16)), .0092, 1, ['head']),
        part('tail', tail, ((-.13, .96, -.38), (.13, 1.79, -.05)), .013, 1, ['head', 'tail1', 'tail2', 'tail3'], .035),
        part('tie', torus((0, 1.668, -.132), .034, .017, 2, (1, 1, 1.2)), ((-.08, 1.59, -.18), (.08, 1.74, -.08)), .008, 12, ['head']),
        part('ears', ears, ((-.17, 1.64, -.06), (.17, 1.98, .06)), .0095, 11, ['head', 'earL', 'earR'], .02),
        part('inner', inner, ((-.13, 1.70, -.02), (.13, 1.94, .04)), .0075, 12, ['earL', 'earR'], .02),
        part('band', band, ((-.17, 1.52, -.05), (.17, 1.74, .06)), .008, 11, ['head']),
        part('frame', frame(.0085), ((-.15, 1.48, .02), (.15, 1.62, .18)), .0058, 10, ['head']),
        part('lens', frame(.0), ((-.15, 1.48, .02), (.15, 1.62, .18)), .0062, 9, ['head']),
        part('body', cut(TORSO, ((0, 1, 0), 1.35), ((0, -1, 0), -.88)), BODYB, .015, 0, CORE + ['clavL', 'armL', 'clavR', 'armR']),
        part('arms', ARM, ARMS, .0125, 0, ALLARM),
        part('top', union(top, strap, k=.012), BODYB, .0125, 2, CORE + ['clavL', 'clavR']),
        part('puff', puff, ((-.3, 1.2, -.12), (.3, 1.42, .12)), .012, 3, ['chest', 'clavL', 'armL', 'clavR', 'armR'], .03),
        part('warm', warm, ((-.67, 1.23, -.08), (.67, 1.37, .08)), .0105, 6, ['foreL', 'handL', 'foreR', 'handR', 'armL', 'armR']),
        part('skirt', skirt, ((-.29, .72, -.27), (.29, 1.0, .27)), .0110, 5, ['hips', 'skFL', 'skFR', 'skBL', 'skBR'], .035),
        part('belt', torus((0, .985, 0), .112, .017, 1, (1, 1.2, .86)), ((-.15, .94, -.13), (.15, 1.03, .13)), .010, 4, ['hips', 'spine']),
        part('shorts', cut(union(grow(LEG, .012), cone((0, .92, 0), (0, .88, 0), .108, .10, .85), k=.03), ((0, -1, 0), -.735), ((0, 1, 0), .95)), LEGS, .015, 4 + 9, ALLLEG),
        part('legs', legs, LEGS, .015, 0, ALLLEG),
        part('socks', socks, LEGS, .0125, 6, ALLLEG),
        part('shoe', up, feet(.31), .0112, 7, ['shinL', 'footL', 'toeL', 'shinR', 'footR', 'toeR'], .02),
        part('sole', so, feet(.08), .0100, 8, ['footL', 'toeL', 'footR', 'toeR'], .02)])

def sol():                                  # big afro, headphones with round bear ears, hoodie, long shorts
    rng = np.random.default_rng(5); dirs = rng.normal(size=(150, 3)); dirs /= np.linalg.norm(dirs, axis=1)[:, None]
    dirs = np.array([d for d in dirs if d[1] > -.55 and not (d[2] > .35 and d[1] < .30)], np.float32)
    c0 = V(0, 1.615, -.018)
    core = cut(ball(c0, (.150, .140, .142)), ((0, -.75, 1), -1.095))
    def afro(p):
        d = core(p)
        for v in dirs: d = smin(d, np.linalg.norm(p - c0 - v * V(.146, .136, .138), axis=1) - .036, .016)
        return d
    band = cut(torus((0, 1.60, .004), .176, .015, 2, (1, 1.02, 1.6)), ((0, -1, 0), -1.56))
    cups = both(box((.146, 1.535, .006), (.030, .054, .048), .026))
    ears = both(ball((.118, 1.775, .0), (.046, .046, .024))); inner = both(ball((.121, 1.777, .018), (.027, .027, .014)))
    hood = union(grow(TORSO, .034), chain([(0, .92, 0, .140), (0, 1.02, 0, .138), (0, 1.18, 0, .140)], .04, .84), k=.03)
    hood = cut(folds(hood, .003, lambda p: np.sin(p[:, 1] * 60 + p[:, 0] * 25) * np.exp(-((p[:, 1] - 1.0) / .09) ** 2)), ((0, 1, 0), 1.352), ((0, -1, 0), -.862))
    cowl = union(torus((0, 1.348, -.016), .086, .032, 1, (1, 1.15, .98)), ball((0, 1.315, -.105), (.088, .062, .045)), k=.03)
    sl = both(chain([(.14, 1.298, -.01, .076), (.27, 1.292, -.012, .071), (.40, 1.295, -.014, .063), (.52, 1.298, -.006, .060), (.572, 1.30, 0, .038)], .02))
    sl = folds(sl, .0038, lambda p: np.sin(np.abs(p[:, 0]) * 85 - p[:, 1] * 30))
    shorts = cut(union(both(chain([(.092, .87, 0, .108), (.112, .66, 0, .100), (.122, .50, .008, .098), (.122, .42, .008, .098)], .03)), cone((0, .92, 0), (0, .88, 0), .124, .12, .84), k=.03), ((0, -1, 0), -.455), ((0, 1, 0), .95))
    socks = cut(grow(LEG, .009), ((0, 1, 0), .335), ((0, -1, 0), -.08))
    up, so = shoe(.135, .042, 1.16)
    def lenses(r): return lens(lambda p: np.hypot(np.abs(p[:, 0]) - .046, p[:, 1] - 1.553) - .034 - r, .152, .008 if r else .010, 5.4)
    bridge = lens(box((0, 1.560, 0), (.02, .005, 9), .004), .154, .007, 5.4)
    strings = both(chain([(.030, 1.318, .118, .0065), (.034, 1.25, .137, .0065), (.032, 1.19, .140, .009)], .005))
    return dict(name='Sol', bones=[bone('puff', 'head', (0, 1.58, -.01), tip=(0, 1.76, -.02), k=120, c=8), bone('cords', 'chest', (0, 1.32, .11), tip=(0, 1.18, .14), k=70, c=5)],
      parts=common(0, 0) + [
        part('afro', afro, ((-.23, 1.42, -.24), (.23, 1.84, .18)), .0128, 1, ['head', 'puff'], .05),
        part('frame', union(lenses(.0085), bridge, k=.004), ((-.15, 1.48, .02), (.15, 1.62, .18)), .0058, 10, ['head']),
        part('lens', lenses(0), ((-.15, 1.48, .02), (.15, 1.62, .18)), .0062, 9, ['head']),
        part('band', band, ((-.21, 1.5, -.05), (.21, 1.82, .06)), .0088, 11, ['head']),
        part('cups', cups, ((-.21, 1.45, -.07), (.21, 1.62, .08)), .0092, 12, ['head']),
        part('ears', ears, ((-.19, 1.70, -.05), (.19, 1.84, .05)), .0088, 11, ['head']),
        part('inner', inner, ((-.17, 1.73, -.01), (.17, 1.82, .04)), .0075, 12, ['head']),
        part('hoodie', hood, BODYB, .0135, 2, CORE + ['clavL', 'armL', 'clavR', 'armR']),
        part('cowl', cowl, ((-.15, 1.22, -.19), (.15, 1.42, .13)), .0105, 3, ['chest', 'neck'], .05),
        part('strings', strings, ((-.06, 1.16, .08), (.06, 1.34, .17)), .0062, 4, ['chest', 'cords'], .03),
        part('sleeves', sl, ARMS, .0135, 13, ALLARM),
        part('cuffs', both(cone((.570, 1.30, 0), (.594, 1.30, 0), .043, .040)), ((-.66, 1.24, -.07), (.66, 1.36, .07)), .0095, 4, ['foreL', 'handL', 'foreR', 'handR']),
        part('shorts', shorts, LEGS, .0145, 5, ALLLEG),
        part('legs', cut(LEG, ((0, 1, 0), .56)), LEGS, .015, 0, ALLLEG),
        part('socks', socks, LEGS, .0120, 6, ALLLEG),
        part('shoe', up, feet(.20), .0105, 7, ['shinL', 'footL', 'toeL', 'shinR', 'footR', 'toeR'], .02),
        part('sole', so, feet(.06), .0095, 8, ['footL', 'toeL', 'footR', 'toeR'], .02)])

def segment(p, a, b):
    a, b = V(*a), V(*b); ab = b - a; t = np.clip((p - a) @ ab / (ab @ ab + 1e-9), 0, 1)
    return np.linalg.norm(p - a - t[:, None] * ab, axis=1)
def build(c):
    names = BASE + [b['name'] for b in c['bones']]
    pos = {**J, **{b['name']: b['pos'] for b in c['bones']}}; tip = {**TIP, **{b['name']: b['tip'] for b in c['bones']}}
    out, tris, n = [], [], 0
    for q in c['parts']:
        # Phone budget: large soft shapes are sampled coarser than thin details
        p, nr, t = mesh(q['f'], *q['b'], q['h'] * (1.75 if q['h'] >= .012 else 1.45))
        d = np.stack([segment(p, pos[b], tip[b]) for b in q['bones']], 1)
        w = np.exp(-(d - d.min(1, keepdims=True)) / q['sig'])
        for i, b in enumerate(q['bones']):       # never pull a limb with the opposite one
            if b[-1] in 'LR' and b not in BASE[:5]: w[:, i] *= 1 / (1 + np.exp(np.clip(-p[:, 0] * (1 if b[-1] == 'L' else -1) / .012, -50, 50)))
        k = np.argsort(-w, 1)[:, :4]; w = np.take_along_axis(w, k, 1); w /= w.sum(1, keepdims=True)
        ids = np.array([names.index(b) for b in q['bones']])[k]
        if ids.shape[1] < 4: ids = np.pad(ids, ((0, 0), (0, 4 - ids.shape[1]))); w = np.pad(w, ((0, 0), (0, 4 - w.shape[1])))
        out.append((p, nr, np.full(len(p), q['mat']), ids, w)); tris.append(t + n); n += len(p)
    p, nr, mat, ids, w = (np.concatenate(a) for a in zip(*out)); tris = np.concatenate(tris)
    ao = np.zeros(len(p), np.float32)                         # bake contact shading between garments
    for i, h in enumerate((.02, .045, .09)):
        s = np.min([q['f'](p + nr * h) for q in c['parts']], 0); ao += np.clip((h - s) / h, 0, 1.4) * (.5, .3, .2)[i]
    ao = np.clip(1 - .85 * ao, .15, 1)
    qw = np.round(w * 255).astype(int); qw[:, 0] += 255 - qw.sum(1)
    buf = np.zeros(len(p), np.dtype([('p', '<i2', 3), ('ao', '<u2'), ('n', 'i1', 3), ('m', 'u1'), ('i', 'u1', 4), ('w', 'u1', 4)]))
    buf['p'] = np.round(p * 16000); buf['ao'] = ao * 32767; buf['n'] = np.round(nr * 127); buf['m'] = mat; buf['i'] = ids; buf['w'] = np.clip(qw, 0, 255)
    assert len(p) < 65536
    print(c['name'], len(p), 'vertices', len(tris), 'triangles', file=sys.stderr)
    b64 = lambda a: base64.b64encode(a.tobytes()).decode()
    parents = [names.index(PARENT[b]) if PARENT[b] else -1 for b in BASE] + [names.index(b['parent']) for b in c['bones']]
    return dict(name=c['name'], bones=names, parents=parents, rest=[[round(x, 4) for x in pos[b]] for b in names],
                springs=[{k: b[k] for k in ('name', 'tip', 'k', 'c', 'leg') if k in b} for b in c['bones']], verts=b64(buf), tris=b64(tris.astype('<u2')))
if __name__ == '__main__':
    data = [build(c()) for c in (nova, lila, sol)]
    Path(__file__).resolve().parent.parent.joinpath('assets/dancers-data.js').write_text('// Generated by tools/characters.py\nconst DANCER_DATA=' + json.dumps(data, separators=(',', ':')) + ';\n')
