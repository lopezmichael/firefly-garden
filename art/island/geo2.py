"""Geometric isometric renderer, v2: flat colour with a soft outline, per-world themes, raised planters, a bigger kit."""
import math, random
INK = '#2a211b'

THEMES = {
    'rose': dict(name='Rose Bed', sky=('#17163a', '#2a2552', '#4a3866'), line='#3b2745',
                 grass=('#86b89a', '#7cb092'), cap=('#5f8f76', '#4c7663'), side=('#e3b796', '#a8746f'), path='#efe2cc', rim='#efe2cc',
                 box=('#f0d6bd', '#c4928a'), soil='#5a3d44', water='#79c1cf', leaf=('#6fae8c', '#4e8a72'), bloom=('#f4a3b8', '#f7c1cd', '#e98aa3'),
                 taper=[('#c99a82', '#8f6170'), ('#a57a79', '#74506a'), ('#82606f', '#5b4061'), ('#634a66', '#463357')], arch='#6f4a58'),
    'orchard': dict(name='Orchard', sky=('#241a38', '#5a3a58', '#b2675c'), line='#4a2a36',
                 grass=('#a9c78b', '#9fbf82'), cap=('#7c9a63', '#677f52'), side=('#f2c79c', '#bb8166'), path='#f6e6c8', rim='#f6e6c8',
                 box=('#e9b98a', '#a9704f'), soil='#6a4636', water='#86c6c4', leaf=('#9cc77f', '#6f9a5e'), bloom=('#ef8a6f', '#f3c55e', '#e66a5a'),
                 taper=[('#d29a7c', '#995e5c'), ('#b07a6e', '#7c4c56'), ('#8a5e64', '#5f3f52'), ('#6a4a5c', '#48334a')], arch='#7a4a46'),
    'glade': dict(name='Mushroom Glade', sky=('#0c1d2a', '#14363f', '#285757'), line='#14302f',
                 grass=('#5fa596', '#56998b'), cap=('#3f7a6e', '#33665c'), side=('#93b8a6', '#5b8274'), path='#d8e6d6', rim='#d8e6d6',
                 box=('#a9c7b4', '#6d8f80'), soil='#2f3f3a', water='#6fd0c8', leaf=('#57a08a', '#3c7a68'), bloom=('#8ff0e0', '#c99be0', '#bdf5ec'),
                 taper=[('#6f9688', '#47685f'), ('#56786e', '#38544d'), ('#425d57', '#2c433f'), ('#324744', '#223432')], arch='#2c4a45'),
    'meadow': dict(name='Moon Meadow', sky=('#11173a', '#26376a', '#5868a2'), line='#283055',
                 grass=('#aebfd8', '#a3b5d0'), cap=('#8392b3', '#6f7d9e'), side=('#dadfee', '#9198b8'), path='#eef0f7', rim='#eef0f7',
                 box=('#c9cfe3', '#8a91b0'), soil='#454a68', water='#9fd4ec', leaf=('#9fb2cf', '#7486a8'), bloom=('#ffffff', '#e6ecf5', '#cdb8ff'),
                 taper=[('#a7add0', '#6e7398'), ('#878daf', '#585d82'), ('#6c7193', '#474b6c'), ('#545877', '#383b58')], arch='#4f5577'),
    'lantern': dict(name='Lantern Walk', sky=('#170f28', '#3a1f3c', '#7a4138'), line='#3d2228',
                 grass=('#7fa77e', '#76a076'), cap=('#5e7f5d', '#4d6a4d'), side=('#eab983', '#a9704e'), path='#f2dcb4', rim='#f2dcb4',
                 box=('#d9a46c', '#99643f'), soil='#4f3428', water='#7fb8c4', leaf=('#6f9e70', '#4f7d55'), bloom=('#ffc35e', '#ff9a5e', '#ffe9a8'),
                 taper=[('#c58e68', '#8a5648'), ('#a06f58', '#6f4440'), ('#7d5650', '#55363c'), ('#5e4248', '#402a36')], arch='#6b3f36'),
    'koi': dict(name='Koi Pond', sky=('#0d2035', '#1d4864', '#3f8296'), line='#163a4a',
                 grass=('#7cc3a8', '#73b99f'), cap=('#589882', '#4a826f'), side=('#f2d4bb', '#c28d8a'), path='#f7ece0', rim='#f7ece0',
                 box=('#e8c3ac', '#ad7f7d'), soil='#41474f', water='#6fd3dc', leaf=('#6ab39a', '#4c907b'), bloom=('#ff9a7a', '#fbf2e0', '#f08a4b'),
                 taper=[('#c99c96', '#8e6874'), ('#a37f84', '#6f5268'), ('#80667a', '#58435c'), ('#62506a', '#43354f')], arch='#5a4256'),
    'stone': dict(name='Stone Bridge', sky=('#16172b', '#30304d', '#5d5879'), line='#2c2a40',
                 grass=('#93b393', '#89aa8a'), cap=('#6d8c6f', '#5b775e'), side=('#cec8da', '#8b85a6'), path='#e7e3ee', rim='#e7e3ee',
                 box=('#bdb6cc', '#7f7898'), soil='#46424f', water='#8fb9cf', leaf=('#82a885', '#5f8a66'), bloom=('#cdb8ff', '#f2a7bd', '#ffffff'),
                 taper=[('#a39cb8', '#6c6688'), ('#857e9c', '#555070'), ('#6a6481', '#433f5a'), ('#524d68', '#353148')], arch='#4f4a66'),
    'greenhouse': dict(name='Old Greenhouse', sky=('#10202a', '#2c4a4c', '#7a9a78'), line='#1f3a34',
                 grass=('#9fd09c', '#95c793'), cap=('#73a571', '#618d60'), side=('#f1e5cd', '#b7a385'), path='#f8f2e2', rim='#f8f2e2',
                 box=('#d9cdb0', '#9c8b6c'), soil='#4a4434', water='#a8e0d0', leaf=('#86c38a', '#5f9a66'), bloom=('#fff1c4', '#f2a7bd', '#a8e6bb'),
                 taper=[('#bfae8e', '#857258'), ('#9a8b70', '#68594a'), ('#7a6e5c', '#51463e'), ('#5e5650', '#3e3834')], arch='#5a5040'),
}

def lerp(a, b, t):
    return a + (b - a) * t

class Geo:
    """line: False (none), 'soft' (themed outline on edges and props only), True (ink on everything)."""
    def __init__(self, ox, oy, tw=40, th=20, line='soft', theme='rose'):
        self.ox, self.oy, self.tw, self.th, self.line = ox, oy, tw, th, line
        self.T = THEMES[theme]
        self.tiles, self.items, self.faces = {}, [], {}
        self.slab = 16

    def P(self, i, j, z=0):
        return (self.ox + (i - j) * self.tw / 2, self.oy + (i + j) * self.th / 2 - z)
    def pts(self, *ps):
        return ' '.join(f'{x:.1f},{y:.1f}' for x, y in ps)
    def lc(self):
        return INK if self.line is True else self.T['line']
    def st(self, role='face'):
        if self.line is True: return f' stroke="{INK}" stroke-width="0.9" stroke-linejoin="round"'
        if self.line == 'soft' and role == 'face': return f' stroke="{self.T["line"]}" stroke-width="0.9" stroke-linejoin="round" stroke-opacity="0.9"'
        return ''
    def poly(self, ps, fill, role='face'):
        return f'<polygon points="{self.pts(*ps)}" fill="{fill}"{self.st(role)}></polygon>'
    def seg(self, a, b, w=1.0, op=0.9):
        return f'<path d="M{a[0]:.1f} {a[1]:.1f} L{b[0]:.1f} {b[1]:.1f}" stroke="{self.lc()}" stroke-width="{w}" stroke-opacity="{op}" stroke-linecap="round"></path>'
    def set(self, i, j, kind='grass', e=0, **kw):
        self.tiles[(i, j)] = dict(kind=kind, e=e, **kw)
    def add(self, i, j, svg, sub=0.5):
        self.items.append(((i + j + 1 + sub, i), svg))

    def prism(self, i0, i1, j0, j1, zl, zt, top, left=None, right=None, cap=None, show_l=True, show_r=True, rim=True, edges=None):
        """edges: which top edges get an outline in soft mode: subset of 'LRBF' (L = j1 edge, R = i1 edge, B = j0 edge, F = i0 edge)."""
        P = self.P
        left = left or self.T['side'][0]; right = right or self.T['side'][1]
        zl, zr = zl if isinstance(zl, tuple) else (zl, zl)
        o = ''
        if show_l and zt > zl:
            o += self.poly([P(i0, j1, zt), P(i1, j1, zt), P(i1, j1, zl), P(i0, j1, zl)], left)
            if cap and zt - zl > 4: o += self.poly([P(i0, j1, zt), P(i1, j1, zt), P(i1, j1, zt - 3.5), P(i0, j1, zt - 3.5)], cap[0], 'top')
        if show_r and zt > zr:
            o += self.poly([P(i1, j0, zt), P(i1, j1, zt), P(i1, j1, zr), P(i1, j0, zr)], right)
            if cap and zt - zr > 4: o += self.poly([P(i1, j0, zt), P(i1, j1, zt), P(i1, j1, zt - 3.5), P(i1, j0, zt - 3.5)], cap[1], 'top')
        if top: o += self.poly([P(i0, j0, zt), P(i1, j0, zt), P(i1, j1, zt), P(i0, j1, zt)], top, 'top')
        if rim and self.line is not True:
            a, b, c = P(i0, j1, zt), P(i1, j1, zt), P(i1, j0, zt)
            if show_l: o += f'<path d="M{a[0]:.1f} {a[1]+0.9:.1f} L{b[0]:.1f} {b[1]+0.9:.1f}" stroke="#ffffff" stroke-opacity="0.32" stroke-width="1.2"></path>'
            if show_r: o += f'<path d="M{b[0]:.1f} {b[1]+0.9:.1f} L{c[0]:.1f} {c[1]+0.9:.1f}" stroke="#ffffff" stroke-opacity="0.16" stroke-width="1.2"></path>'
        if self.line == 'soft':
            E = edges if edges is not None else ('L' if show_l else '') + ('R' if show_r else '')
            if 'L' in E: o += self.seg(P(i0, j1, zt), P(i1, j1, zt))
            if 'R' in E: o += self.seg(P(i1, j0, zt), P(i1, j1, zt))
            if 'B' in E: o += self.seg(P(i0, j0, zt), P(i1, j0, zt))
            if 'F' in E: o += self.seg(P(i0, j0, zt), P(i0, j1, zt))
        return o

    def face_pt(self, i, j, side, z0, z1, u, v):
        z = lerp(z0, z1, v)
        return self.P(i + u, j + 1, z) if side == 'L' else self.P(i + 1, j + u, z)

    def arch(self, i, j, side, z0, z1, kind):
        F = lambda u, v: self.face_pt(i, j, side, z0, z1, u, v)
        h = z1 - z0
        w0, w1 = (0.34, 0.66) if kind == 'door' else (0.3, 0.7) if kind == 'arch' else (0.38, 0.62)
        vb, vt = (0.0, min(0.72, 22 / max(h, 1))) if kind != 'window' else (0.45, 0.75)
        bl, br, tl, tr = F(w0, vb), F(w1, vb), F(w0, vt), F(w1, vt)
        mx, my = (tl[0] + tr[0]) / 2, (tl[1] + tr[1]) / 2
        r = math.hypot(tr[0] - tl[0], tr[1] - tl[1]) / 2
        d = f'M{bl[0]:.1f} {bl[1]:.1f} L{tl[0]:.1f} {tl[1]:.1f} Q{tl[0]:.1f} {tl[1]-r*1.25:.1f} {mx:.1f} {my-r*1.25:.1f} Q{tr[0]:.1f} {tr[1]-r*1.25:.1f} {tr[0]:.1f} {tr[1]:.1f} L{br[0]:.1f} {br[1]:.1f} Z'
        st = self.st()
        if kind == 'door':
            o = f'<ellipse cx="{mx:.1f}" cy="{(bl[1]+tl[1])/2:.1f}" rx="16" ry="14" fill="url(#gm-glow)" opacity="0.9"></ellipse><path d="{d}" fill="#ffd98a"{st}></path>'
            o += f'<path d="M{(bl[0]+br[0])/2:.1f} {(bl[1]+br[1])/2:.1f} L{mx:.1f} {my-r*0.9:.1f}" stroke="#e8b45e" stroke-width="0.8"></path>'
            # the step lies on the ground in front of the door, in the plane of that ground
            g0 = self.P(i + 0.38, j + 1, z0) if side == 'L' else self.P(i + 1, j + 0.38, z0)
            g1 = self.P(i + 0.62, j + 1, z0) if side == 'L' else self.P(i + 1, j + 0.62, z0)
            g2 = self.P(i + 0.62, j + 1.16, z0) if side == 'L' else self.P(i + 1.16, j + 0.62, z0)
            g3 = self.P(i + 0.38, j + 1.16, z0) if side == 'L' else self.P(i + 1.16, j + 0.38, z0)
            return o + f'<polygon points="{self.pts(g0, g1, g2, g3)}" fill="{self.T["path"]}"{st}></polygon>'
        dark = self.T['arch'] if side == 'L' else self.T['taper'][2][1]
        return f'<path d="{d}" fill="{dark}"{st}></path>'

    def stairs(self, i, j, axis, z0, z1, n=4):
        o = ''
        for k in range(n):
            a, b = k / n, (k + 1) / n
            zt = z1 - (z1 - z0) * k / n
            if axis == 'i': o += self.prism(i + a, i + b, j, j + 1, z0 - self.slab, zt, self.T['path'])
            else: o += self.prism(i, i + 1, j + a, j + b, z0 - self.slab, zt, self.T['path'])
        return o

    def planter(self, i, j, e, h=9, inset=0.1, soil=None):
        """A raised planter box sitting on tile (i, j) at height e."""
        a, b = i + inset, i + 1 - inset
        c, d = j + inset, j + 1 - inset
        T = self.T
        o = self.prism(a, b, c, d, e, e + h, T['box'][0], left=T['box'][0], right=T['box'][1], edges='LRBF')
        P = self.P
        q = [P(a + .1, c + .1, e + h), P(b - .1, c + .1, e + h), P(b - .1, d - .1, e + h), P(a + .1, d - .1, e + h)]
        o += self.poly(q, soil or T['soil'], 'top')
        return o

    def check_faces(self, stairs):
        """Placement rules for wall features. A door needs walkable ground (grass or path, lower, not a stair) in
        front of it and no door beside it on the same wall or round the corner; a window or arch needs a wall
        at least 10 px tall (13 for a door), scaled to the tile size. Anything that breaks a rule is downgraded and reported in self.warnings."""
        self.warnings = []
        doors = set()
        for key in sorted(self.faces, key=lambda k: (k[0] + k[1], k[0], k[2])):
            i, j, side = key
            kind = self.faces[key]
            t = self.tiles.get((i, j))
            front = (i, j + 1) if side == 'L' else (i + 1, j)
            ft = self.tiles.get(front)
            low = ft['e'] if ft else -self.slab
            if t is None or t['e'] - low < 10 * self.tw / 40:
                self.warnings.append(f'{key}: wall too low for {kind}, removed'); del self.faces[key]; continue
            if kind == 'door':
                beside = [(i + 1, j, 'L'), (i - 1, j, 'L'), (i, j, 'R')] if side == 'L' else [(i, j + 1, 'R'), (i, j - 1, 'R'), (i, j, 'L')]
                why = None
                if ft is None: why = 'opens onto air'
                elif ft['kind'] not in ('grass', 'path') or front in stairs: why = f"opens onto {ft['kind'] if front not in stairs else 'stairs'}"
                elif t['e'] - ft['e'] < 13 * self.tw / 40: why = 'wall too low'
                elif any(b in doors for b in beside): why = 'next to another door'
                if why:
                    self.warnings.append(f'{key}: door {why}, made a window'); self.faces[key] = 'window'
                else:
                    doors.add(key)

    def render(self, stairs=None):
        stairs = stairs or {}
        self.check_faces(stairs)
        out = []
        base = -self.slab
        TL = self.tiles; T = self.T
        for (i, j), t in TL.items():
            if (i, j) in stairs:
                ax, z0, z1 = stairs[(i, j)]
                out.append(((i + j, i, 0), self.stairs(i, j, ax, z0, z1)))
                continue
            e, k = t['e'], t['kind']
            nl, nr = TL.get((i, j + 1)), TL.get((i + 1, j))
            nb, nf = TL.get((i, j - 1)), TL.get((i - 1, j))
            ll = nl['e'] if nl else base
            lr = nr['e'] if nr else base
            edges = ('L' if ll < e else '') + ('R' if lr < e else '') + ('B' if (nb is None or nb['e'] < e) else '') + ('F' if (nf is None or nf['e'] < e) else '')
            grass = T['grass'][(i + j) % 2]
            s = ''
            if k in ('pool', 'planter'):
                # a basin or bed that merges with same-kind neighbours: rims only on outer sides
                same = lambda t: t is not None and t['kind'] == k and t['e'] == e
                m = 0.12
                a0 = 0 if same(nf) else m; a1 = 1 if same(nr) else 1 - m
                b0 = 0 if same(nb) else m; b1 = 1 if same(nl) else 1 - m
                spill = t.get('spill', '')
                if 'L' in spill: b1 = 1
                if 'R' in spill: a1 = 1
                P = self.P
                if k == 'pool':
                    s += self.prism(i, i + 1, j, j + 1, (min(ll, e), min(lr, e)), e, None, show_l=ll < e, show_r=lr < e, edges=edges)
                    wz = e - 4; R = T['rim']
                    strip = lambda u0, u1, v0, v1: self.poly([P(i + u0, j + v0, e), P(i + u1, j + v0, e), P(i + u1, j + v1, e), P(i + u0, j + v1, e)], R, 'top')
                    if b0 > 0: s += strip(0, 1, 0, b0)
                    if a0 > 0: s += strip(0, a0, 0, 1)
                    s += self.poly([P(i + a0, j + b0, wz), P(i + a1, j + b0, wz), P(i + a1, j + b1, wz), P(i + a0, j + b1, wz)], T['water'], 'top')
                    if b0 > 0: s += self.poly([P(i + a0, j + b0, e), P(i + a1, j + b0, e), P(i + a1, j + b0, wz), P(i + a0, j + b0, wz)], T['taper'][1][1], 'top')
                    if a0 > 0: s += self.poly([P(i + a0, j + b0, e), P(i + a0, j + b1, e), P(i + a0, j + b1, wz), P(i + a0, j + b0, wz)], T['taper'][2][1], 'top')
                    if a1 < 1: s += strip(a1, 1, 0, 1)
                    if b1 < 1: s += strip(0, 1, b1, 1)
                    if 'L' in edges or 'R' in edges or 'B' in edges or 'F' in edges:
                        s += self.prism(i, i + 1, j, j + 1, e, e, None, show_l=False, show_r=False, rim=False, edges=edges)
                    if (i + j) % 2 == 0:
                        x1, y1 = P(i + .35, j + .5, wz); x2, y2 = P(i + .65, j + .5, wz)
                        s += f'<path d="M{x1:.1f} {y1:.1f} L{x2:.1f} {y2:.1f}" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round" opacity="0.5"></path>'
                else:
                    h = t.get('h', 4)
                    s += self.prism(i, i + 1, j, j + 1, (min(ll, e), min(lr, e)), e, grass, cap=T['cap'], show_l=ll < e, show_r=lr < e, edges=edges)
                    # the bed: one low stone kerb around the whole bed, soil heaped inside
                    kl = not same(nl); kr = not same(nr)
                    ke = ('L' if kl else '') + ('R' if kr else '') + ('B' if not same(nb) else '') + ('F' if not same(nf) else '')
                    s += self.prism(i + (0.04 if a0 else 0), i + (0.96 if a1 < 1 else 1), j + (0.04 if b0 else 0), j + (0.96 if b1 < 1 else 1), e, e + h,
                                    T['box'][0], left=T['box'][0], right=T['box'][1], show_l=kl, show_r=kr, rim=False, edges=ke)
                    o0 = a0 if a0 else -0.02; o1 = a1 if a1 < 1 else 1.02; p0 = b0 if b0 else -0.02; p1 = b1 if b1 < 1 else 1.02
                    s += self.poly([P(i + o0, j + p0, e + h), P(i + o1, j + p0, e + h), P(i + o1, j + p1, e + h), P(i + o0, j + p1, e + h)], T['soil'], 'top')
            else:
                top = T['path'] if k == 'path' else grass
                s += self.prism(i, i + 1, j, j + 1, (min(ll, e), min(lr, e)), e, top, cap=None if k == 'path' else T['cap'], show_l=ll < e, show_r=lr < e, edges=edges)
            for side, low in (('L', ll), ('R', lr)):
                f = self.faces.get((i, j, side))
                if f and low < e: s += self.arch(i, j, side, low, e, f)
            out.append(((i + j, i, 0), s))
        out += [((k[0], k[1], 1), v) for k, v in self.items]
        out.sort(key=lambda x: x[0])
        return ''.join(v for _, v in out)

    def spill_sheet(self, i0, i1, j, e, drop, side='L'):
        """Water leaving a pool over its outer lip and falling down the cliff, flush with the face, fading out below."""
        P = self.P; wz = e - 4
        assert side == 'L'
        a, b = P(i0, j + 1, wz), P(i1, j + 1, wz)
        gid = f'fallfade{int(a[0])}{int(a[1])}'
        o = f'<defs><linearGradient id="{gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{self.T["water"]}"></stop><stop offset="0.6" stop-color="{self.T["water"]}" stop-opacity="0.85"></stop><stop offset="1" stop-color="{self.T["water"]}" stop-opacity="0"></stop></linearGradient></defs>'
        o += f'<polygon points="{a[0]:.1f},{a[1]:.1f} {b[0]:.1f},{b[1]:.1f} {b[0]:.1f},{b[1]+drop:.1f} {a[0]:.1f},{a[1]+drop:.1f}" fill="url(#{gid})"></polygon>'
        o += f'<path d="M{a[0]:.1f} {a[1]:.1f} L{b[0]:.1f} {b[1]:.1f}" stroke="#ffffff" stroke-width="1.6" stroke-opacity="0.8" stroke-linecap="round"></path>'
        for f in (0.25, 0.55, 0.8):
            x, y = lerp(a[0], b[0], f), lerp(a[1], b[1], f)
            o += f'<path class="gh-fall" d="M{x:.1f} {y+3:.1f} V{y+drop*0.8:.1f}" stroke="#ffffff" stroke-opacity="0.55" stroke-width="1.6" stroke-dasharray="7 9"></path>'
        return o

    def top_of(self, i, j):
        t = self.tiles[(i, j)]
        z = t['e'] + (t.get('h', 4) if t['kind'] == 'planter' else (-4 if t['kind'] == 'pool' else 0))
        return self.P(i + .5, j + .5, z)

    def plinth(self, layers=4, h=18):
        foot = set(self.tiles); out = ''; z = -self.slab
        for L in range(layers):
            if L: foot = {(i, j) for (i, j) in foot if all((i + di, j + dj) in foot for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)))}
            if not foot: break
            lc, rc = self.T['taper'][min(L, 3)]
            zl = z - h
            for (i, j) in sorted(foot, key=lambda t: (t[0] + t[1], t[0])):
                sl, sr = (i, j + 1) not in foot, (i + 1, j) not in foot
                P = self.P
                if sl: out += self.poly([P(i, j + 1, z), P(i + 1, j + 1, z), P(i + 1, j + 1, zl), P(i, j + 1, zl)], lc)
                if sr: out += self.poly([P(i + 1, j, z), P(i + 1, j + 1, z), P(i + 1, j + 1, zl), P(i + 1, j, zl)], rc)
                if L == 1 and (i * 3 + j) % 4 == 0:
                    if sl: out += self.arch(i, j, 'L', zl + 2, z, 'arch')
                    if sr: out += self.arch(i, j, 'R', zl + 2, z, 'arch')
            z = zl
        return out

# ----------------------------------------------------------------- props
class Props:
    """Prop drawings in a theme and line mode. Light from the upper left: each shape has a lit half and a shaded half."""
    def __init__(self, theme='rose', line='soft'):
        self.T, self.line = THEMES[theme], line
    def st(self, w=1.0):
        if self.line is True: return f' stroke="{INK}" stroke-width="{w}" stroke-linejoin="round"'
        if self.line == 'soft': return f' stroke="{self.T["line"]}" stroke-width="{w}" stroke-linejoin="round"'
        return ''
    def shadow(self, x, y, rx, ry):
        return f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{rx:.1f}" ry="{ry:.1f}" fill="#20182e" opacity="0.28"></ellipse>'

    def sphere_tree(self, x, y, s=1.0, fruit=None):
        R = 13 * s; c1, c2 = self.T['leaf']; st = self.st()
        o = self.shadow(x, y, 11 * s, 4.5 * s)
        o += f'<path d="M{x-1.8*s:.1f} {y:.1f} V{y-16*s:.1f} H{x+1.8*s:.1f} V{y:.1f} Z" fill="{self.T["side"][1]}"{st}></path>'
        cy = y - 16 * s - R + 3 * s
        o += f'<circle cx="{x:.1f}" cy="{cy:.1f}" r="{R:.1f}" fill="{c2}"></circle>'
        o += f'<path d="M{x:.1f} {cy-R:.1f} A{R:.1f} {R:.1f} 0 0 0 {x:.1f} {cy+R:.1f} A{R*0.55:.1f} {R:.1f} 0 0 1 {x:.1f} {cy-R:.1f} Z" fill="{c1}"></path>'
        o += f'<circle cx="{x:.1f}" cy="{cy:.1f}" r="{R:.1f}" fill="none"{st}></circle>'
        if fruit:
            for dx, dy in ((-6, -3), (4, 5), (-2, 7), (7, -6)):
                o += f'<circle cx="{x+dx*s:.1f}" cy="{cy+dy*s:.1f}" r="{2*s:.1f}" fill="{fruit}"{self.st(0.6)}></circle>'
        return o

    def cone_tree(self, x, y, s=1.0):
        h, w = 40 * s, 9 * s; c1, c2 = self.T['leaf']
        o = self.shadow(x, y, 9 * s, 3.5 * s)
        o += f'<path d="M{x:.1f} {y-h:.1f} L{x-w:.1f} {y-2:.1f} Q{x:.1f} {y+2:.1f} {x+w:.1f} {y-2:.1f} Z" fill="{c2}"></path>'
        o += f'<path d="M{x:.1f} {y-h:.1f} L{x-w:.1f} {y-2:.1f} Q{x-w/2:.1f} {y+0.5:.1f} {x:.1f} {y:.1f} Z" fill="{c1}"></path>'
        o += f'<path d="M{x:.1f} {y-h:.1f} L{x-w:.1f} {y-2:.1f} Q{x:.1f} {y+2:.1f} {x+w:.1f} {y-2:.1f} Z" fill="none"{self.st()}></path>'
        return o

    def dome(self, x, y, s=1.0, blooms=True):
        w = h = 12 * s; c1, c2 = self.T['leaf']
        o = self.shadow(x, y + 1, 12 * s, 4 * s) if not blooms else ''
        o += f'<path d="M{x-w:.1f} {y:.1f} A{w:.1f} {h:.1f} 0 0 1 {x+w:.1f} {y:.1f} Q{x:.1f} {y+4*s:.1f} {x-w:.1f} {y:.1f} Z" fill="{c2}"></path>'
        o += f'<path d="M{x-w:.1f} {y:.1f} A{w:.1f} {h:.1f} 0 0 1 {x+1:.1f} {y-h:.1f} Q{x-4*s:.1f} {y-h*0.4:.1f} {x-1*s:.1f} {y+2.5*s:.1f} Q{x-w/2:.1f} {y+2*s:.1f} {x-w:.1f} {y:.1f} Z" fill="{c1}"></path>'
        o += f'<path d="M{x-w:.1f} {y:.1f} A{w:.1f} {h:.1f} 0 0 1 {x+w:.1f} {y:.1f} Q{x:.1f} {y+4*s:.1f} {x-w:.1f} {y:.1f} Z" fill="none"{self.st()}></path>'
        if blooms:
            b = self.T['bloom']
            for (dx, dy), c in zip(((-6, -6), (3, -10), (7, -3), (-1, -2), (-8, -1)), (b[0], b[1], b[2], b[1], b[2])):
                o += f'<circle cx="{x+dx*s:.1f}" cy="{y+dy*s:.1f}" r="{2.5*s:.1f}" fill="{c}"{self.st(0.5)}></circle>'
        return o

    def sapling(self, x, y, s=1.0):
        c1, c2 = self.T['leaf']; st = self.st(0.7)
        return (f'<path d="M{x:.1f} {y:.1f} V{y-9*s:.1f}" stroke="{self.T["side"][1]}" stroke-width="1.4"></path>'
                f'<path d="M{x:.1f} {y-6*s:.1f} q-6 -1 -7 -6 q5 0 7 6 z" fill="{c1}"{st}></path><path d="M{x:.1f} {y-8*s:.1f} q6 -2 6 -7 q-5 1 -6 7 z" fill="{c2}"{st}></path>')

    def hedge(self, x, y, s=1.0):
        c1, c2 = self.T['leaf']; st = self.st()
        w, h = 16 * s, 12 * s
        return (self.shadow(x, y, 15 * s, 5 * s) + f'<path d="M{x-w:.1f} {y-h*.5:.1f} L{x:.1f} {y:.1f} L{x+w:.1f} {y-h*.5:.1f} L{x+w:.1f} {y-h*1.5:.1f} L{x:.1f} {y-h*2:.1f} L{x-w:.1f} {y-h*1.5:.1f} Z" fill="{c2}"></path>'
                f'<path d="M{x-w:.1f} {y-h*1.5:.1f} L{x:.1f} {y-h:.1f} L{x+w:.1f} {y-h*1.5:.1f} L{x:.1f} {y-h*2:.1f} Z" fill="{c1}"></path><path d="M{x-w:.1f} {y-h*.5:.1f} L{x:.1f} {y:.1f} L{x:.1f} {y-h:.1f} L{x-w:.1f} {y-h*1.5:.1f} Z" fill="{c1}" opacity="0.75"></path>'
                f'<path d="M{x-w:.1f} {y-h*.5:.1f} L{x:.1f} {y:.1f} L{x+w:.1f} {y-h*.5:.1f} L{x+w:.1f} {y-h*1.5:.1f} L{x:.1f} {y-h*2:.1f} L{x-w:.1f} {y-h*1.5:.1f} Z M{x-w:.1f} {y-h*1.5:.1f} L{x:.1f} {y-h:.1f} L{x+w:.1f} {y-h*1.5:.1f} M{x:.1f} {y-h:.1f} V{y:.1f}" fill="none"{st}></path>')

    def lamp(self, x, y, s=1.0):
        st = self.st(0.8)
        return (self.shadow(x, y, 5 * s, 2 * s) + f'<circle cx="{x:.1f}" cy="{y-28*s:.1f}" r="{18*s:.1f}" fill="url(#gm-glow)"></circle>'
                f'<rect x="{x-2*s:.1f}" y="{y-24*s:.1f}" width="{4*s:.1f}" height="{24*s:.1f}" fill="{self.T["path"]}"{st}></rect><rect x="{x:.1f}" y="{y-24*s:.1f}" width="{2*s:.1f}" height="{24*s:.1f}" fill="{self.T["box"][1]}" opacity="0.6"></rect>'
                f'<circle cx="{x:.1f}" cy="{y-28.5*s:.1f}" r="{4.4*s:.1f}" fill="#fff1c4"{st}></circle>')

    def mushroom(self, x, y, s=1.0, glow=True):
        b = self.T['bloom']; st = self.st(0.8)
        o = (f'<circle cx="{x:.1f}" cy="{y-12*s:.1f}" r="{18*s:.1f}" fill="url(#gm-teal)"></circle>' if glow else '')
        o += f'<path d="M{x-2.5*s:.1f} {y:.1f} V{y-10*s:.1f} H{x+2.5*s:.1f} V{y:.1f} Z" fill="#eef4ea"{st}></path>'
        o += f'<path d="M{x-10*s:.1f} {y-9*s:.1f} A{10*s:.1f} {9*s:.1f} 0 0 1 {x+10*s:.1f} {y-9*s:.1f} Z" fill="{b[0]}"></path>'
        o += f'<path d="M{x-10*s:.1f} {y-9*s:.1f} A{10*s:.1f} {9*s:.1f} 0 0 1 {x:.1f} {y-18*s:.1f} Q{x-3*s:.1f} {y-13*s:.1f} {x-1*s:.1f} {y-9*s:.1f} Z" fill="#ffffff" opacity="0.5"></path>'
        o += f'<path d="M{x-10*s:.1f} {y-9*s:.1f} A{10*s:.1f} {9*s:.1f} 0 0 1 {x+10*s:.1f} {y-9*s:.1f} Z" fill="none"{st}></path>'
        return o

    def stone(self, x, y, s=1.0, h=22):
        st = self.st(0.8)
        L, R = self.T['side']
        H = h * s
        return (self.shadow(x, y, 7 * s, 2.5 * s) + f'<path d="M{x-5*s:.1f} {y-2*s:.1f} L{x:.1f} {y:.1f} L{x:.1f} {y-H:.1f} L{x-4*s:.1f} {y-H+2*s:.1f} Z" fill="{L}"{st}></path>'
                f'<path d="M{x:.1f} {y:.1f} L{x+5*s:.1f} {y-2*s:.1f} L{x+4*s:.1f} {y-H+2*s:.1f} L{x:.1f} {y-H:.1f} Z" fill="{R}"{st}></path><path d="M{x-4*s:.1f} {y-H+2*s:.1f} L{x:.1f} {y-H-2*s:.1f} L{x+4*s:.1f} {y-H+2*s:.1f} L{x:.1f} {y-H:.1f} Z" fill="#ffffff" opacity="0.7"{st}></path>')

    def cottage(self, x, y, s=1.0, cap=('#e2777f', '#c25563')):
        st = self.st(1.1); S = lambda v: v * s
        o = f'<ellipse cx="{x:.1f}" cy="{y-S(14):.1f}" rx="{S(52):.1f}" ry="{S(34):.1f}" fill="url(#gm-glow)" opacity="0.55"></ellipse>'
        o += self.shadow(x, y, S(24), S(8))
        o += f'<path d="M{x-S(17):.1f} {y-S(30):.1f} V{y-S(3):.1f} A{S(17):.1f} {S(6):.1f} 0 0 0 {x+S(17):.1f} {y-S(3):.1f} V{y-S(30):.1f} Z" fill="#f3e6d3"></path>'
        o += f'<path d="M{x+S(4):.1f} {y-S(30):.1f} V{y+S(2.6):.1f} A{S(17):.1f} {S(6):.1f} 0 0 0 {x+S(17):.1f} {y-S(3):.1f} V{y-S(30):.1f} Z" fill="#d8c3b0"></path>'
        o += f'<path d="M{x-S(17):.1f} {y-S(30):.1f} V{y-S(3):.1f} A{S(17):.1f} {S(6):.1f} 0 0 0 {x+S(17):.1f} {y-S(3):.1f} V{y-S(30):.1f}" fill="none"{st}></path>'
        o += f'<path d="M{x-S(6):.1f} {y+S(2.4):.1f} V{y-S(11):.1f} A{S(5):.1f} {S(5):.1f} 0 0 1 {x+S(4):.1f} {y-S(11):.1f} V{y+S(2.8):.1f} Z" fill="#ffd98a"{st}></path>'
        o += f'<circle cx="{x-S(10.5):.1f}" cy="{y-S(19):.1f}" r="{S(3.6):.1f}" fill="#ffd98a"{st}></circle>'
        o += f'<rect x="{x+S(8):.1f}" y="{y-S(56):.1f}" width="{S(6):.1f}" height="{S(14):.1f}" fill="#bfa694"{st}></rect>'
        o += f'<path d="M{x-S(27):.1f} {y-S(28):.1f} A{S(27):.1f} {S(24):.1f} 0 0 1 {x+S(27):.1f} {y-S(28):.1f} Q{x:.1f} {y-S(21):.1f} {x-S(27):.1f} {y-S(28):.1f} Z" fill="{cap[1]}"></path>'
        o += f'<path d="M{x-S(27):.1f} {y-S(28):.1f} A{S(27):.1f} {S(24):.1f} 0 0 1 {x+S(1):.1f} {y-S(52):.1f} Q{x-S(9):.1f} {y-S(38):.1f} {x-S(4):.1f} {y-S(23.5):.1f} Q{x-S(16):.1f} {y-S(24.5):.1f} {x-S(27):.1f} {y-S(28):.1f} Z" fill="{cap[0]}"></path>'
        for dx, dy, r in ((-15, -35, 3.4), (-3, -45, 3.8), (10, -36, 3.0), (19, -30, 2.2), (-20, -29, 2.0), (2, -31, 2.4)):
            o += f'<ellipse cx="{x+S(dx):.1f}" cy="{y+S(dy):.1f}" rx="{S(r):.1f}" ry="{S(r*0.78):.1f}" fill="#fbf2e6"></ellipse>'
        o += f'<path d="M{x-S(27):.1f} {y-S(28):.1f} A{S(27):.1f} {S(24):.1f} 0 0 1 {x+S(27):.1f} {y-S(28):.1f} Q{x:.1f} {y-S(21):.1f} {x-S(27):.1f} {y-S(28):.1f} Z" fill="none"{st}></path>'
        for k, d in enumerate(('0s', '-1.3s', '-2.6s')):
            o += f'<circle class="gh-smoke" style="animation-delay: {d}; transform-origin: {x+S(11):.1f}px {y-S(56):.1f}px" cx="{x+S(11):.1f}" cy="{y-S(58):.1f}" r="{S(3.4):.1f}" fill="#e9dccb" opacity="0"></circle>'
        return o

    def gate(self, x, y, s=1.0):
        st = self.st(0.9); S = lambda v: v * s; T = self.T
        o = ''
        for dx in (-14, 14):
            o += f'<rect x="{x+S(dx)-S(3):.1f}" y="{y-S(30):.1f}" width="{S(6):.1f}" height="{S(30):.1f}" fill="{T["path"]}"{st}></rect><rect x="{x+S(dx):.1f}" y="{y-S(30):.1f}" width="{S(3):.1f}" height="{S(30):.1f}" fill="{T["box"][1]}" opacity="0.55"></rect>'
        o += f'<path d="M{x-S(17):.1f} {y-S(29):.1f} A{S(17):.1f} {S(15):.1f} 0 0 1 {x+S(17):.1f} {y-S(29):.1f} L{x+S(11):.1f} {y-S(29):.1f} A{S(11):.1f} {S(9):.1f} 0 0 0 {x-S(11):.1f} {y-S(29):.1f} Z" fill="{T["path"]}"{st}></path>'
        for (dx, dy), c in zip(((-12, -40), (-4, -44), (6, -43), (13, -38)), T['bloom'] + T['bloom'][:1]):
            o += f'<circle cx="{x+S(dx):.1f}" cy="{y+S(dy):.1f}" r="{S(2.5):.1f}" fill="{c}"{self.st(0.5)}></circle>'
        return o

    def column(self, x, y, s=1.0, h=34):
        st = self.st(0.9); T = self.T; S = lambda v: v * s
        o = self.shadow(x, y, S(8), S(3))
        o += f'<path d="M{x-S(6):.1f} {y-S(2):.1f} V{y-S(h):.1f} A{S(6):.1f} {S(2.5):.1f} 0 0 1 {x+S(6):.1f} {y-S(h):.1f} V{y-S(2):.1f} A{S(6):.1f} {S(2.5):.1f} 0 0 1 {x-S(6):.1f} {y-S(2):.1f} Z" fill="{T["path"]}"{st}></path>'
        o += f'<path d="M{x+S(1):.1f} {y-S(0.2):.1f} V{y-S(h)+S(2.4):.1f} A{S(6):.1f} {S(2.5):.1f} 0 0 0 {x+S(6):.1f} {y-S(h):.1f} V{y-S(2):.1f} A{S(6):.1f} {S(2.5):.1f} 0 0 1 {x+S(1):.1f} {y-S(0.2):.1f} Z" fill="{T["box"][1]}" opacity="0.5"></path>'
        o += f'<ellipse cx="{x:.1f}" cy="{y-S(h):.1f}" rx="{S(8):.1f}" ry="{S(3.2):.1f}" fill="{T["rim"]}"{st}></ellipse>'
        return o

    def firefly(self, x, y, s=1.0, cls='ff-mote'):
        return f'<g class="{cls}"><circle cx="{x:.1f}" cy="{y:.1f}" r="{9*s:.1f}" fill="url(#gm-glow)"></circle><circle cx="{x:.1f}" cy="{y:.1f}" r="{2*s:.1f}" fill="#fff6cf"></circle></g>'

    def waterfall(self, x1, y1, x2, y2, drop):
        st = self.st(0.8); w = self.T['water']
        o = f'<polygon points="{x1:.1f},{y1:.1f} {x2:.1f},{y2:.1f} {x2:.1f},{y2+drop:.1f} {x1:.1f},{y1+drop:.1f}" fill="{w}"{st}></polygon>'
        for f in (0.3, 0.65):
            x = lerp(x1, x2, f); y = lerp(y1, y2, f)
            o += f'<path class="gh-fall" d="M{x:.1f} {y:.1f} V{y+drop:.1f}" stroke="#ffffff" stroke-opacity="0.65" stroke-width="2" stroke-dasharray="8 10"></path>'
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2 + drop
        for dx, r in ((-10, 7), (0, 9), (10, 6)):
            o += f'<circle class="gh-puff" cx="{mx+dx:.1f}" cy="{my:.1f}" r="{r}" fill="#eaf6f6" opacity="0.75"></circle>'
        return o

    def koi(self, x, y, s=1.0):
        o = ''
        for dx, dy, c, a in ((-6, -1, self.T['bloom'][0], -20), (5, 2, '#fbf2e0', 25)):
            o += f'<ellipse cx="{x+dx*s:.1f}" cy="{y+dy*s:.1f}" rx="{4.6*s:.1f}" ry="{1.8*s:.1f}" fill="{c}" transform="rotate({a} {x+dx*s:.1f} {y+dy*s:.1f})"{self.st(0.5)}></ellipse>'
        return o

    def glass(self, x, y, s=1.0, w=18, d=18, h=26):
        """A small glasshouse: pale frames, warm inside."""
        st = self.st(0.9); S = lambda v: v * s
        A = (x - S(w), y - S(w) / 2); B = (x, y); C = (x + S(d), y - S(d) / 2)
        up = lambda p, z: (p[0], p[1] - S(z))
        o = self.shadow(x, y - S(4), S(20), S(7))
        for p, q, col in ((A, B, '#fff4cf'), (B, C, '#f0dca6')):
            o += f'<polygon points="{p[0]:.1f},{p[1]:.1f} {q[0]:.1f},{q[1]:.1f} {up(q, h)[0]:.1f},{up(q, h)[1]:.1f} {up(p, h)[0]:.1f},{up(p, h)[1]:.1f}" fill="{col}"{st}></polygon>'
            for f in (0.33, 0.66):
                a = (lerp(p[0], q[0], f), lerp(p[1], q[1], f))
                o += f'<path d="M{a[0]:.1f} {a[1]:.1f} V{a[1]-S(h):.1f}" stroke="{self.T["line"] if self.line else "#c9b98f"}" stroke-width="0.8"></path>'
        R1 = up((lerp(A[0], C[0], .5), lerp(A[1], C[1], .5) - S(w) / 2 + S(4)), h + 14)
        At, Bt, Ct = up(A, h), up(B, h), up(C, h)
        o += f'<polygon points="{At[0]:.1f},{At[1]:.1f} {Bt[0]:.1f},{Bt[1]:.1f} {Ct[0]:.1f},{Ct[1]:.1f} {R1[0]:.1f},{R1[1]:.1f}" fill="#d8f1ea"{st}></polygon>'
        o += f'<path d="M{Bt[0]:.1f} {Bt[1]:.1f} L{R1[0]:.1f} {R1[1]:.1f}" stroke="{self.T["line"]}" stroke-width="0.8"></path>'
        return o

def sky_defs():
    return '''<radialGradient id="gm-glow"><stop offset="0" stop-color="#fff1c4" stop-opacity="0.95"></stop><stop offset="0.4" stop-color="#ffd98a" stop-opacity="0.45"></stop><stop offset="1" stop-color="#ffd98a" stop-opacity="0"></stop></radialGradient>
<radialGradient id="gm-teal"><stop offset="0" stop-color="#bdf5ec" stop-opacity="0.8"></stop><stop offset="0.45" stop-color="#7fd1c9" stop-opacity="0.3"></stop><stop offset="1" stop-color="#7fd1c9" stop-opacity="0"></stop></radialGradient>
<radialGradient id="gm-moonglow"><stop offset="0" stop-color="#fbecd9" stop-opacity="0.35"></stop><stop offset="1" stop-color="#fbecd9" stop-opacity="0"></stop></radialGradient>
<radialGradient id="gm-haze" cx="0.5" cy="0.6" r="0.6"><stop offset="0" stop-color="#ffffff" stop-opacity="0.12"></stop><stop offset="1" stop-color="#ffffff" stop-opacity="0"></stop></radialGradient>''' + ''.join(
        f'<linearGradient id="sky-{k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{t["sky"][0]}"></stop><stop offset="0.55" stop-color="{t["sky"][1]}"></stop><stop offset="1" stop-color="{t["sky"][2]}"></stop></linearGradient>' for k, t in THEMES.items())
