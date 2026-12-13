"""Whimsical billboards and island pieces for the archipelago mocks."""
import math, random
INK = '#2a211b'

def shadow(cx, cy, rx, ry, op=0.28):
    return f'<ellipse cx="{cx:.1f}" cy="{cy:.1f}" rx="{rx:.1f}" ry="{ry:.1f}" fill="#000" opacity="{op}"></ellipse>'

def cottage(cx, cy, s=1.0):
    """Pip's mushroom cottage: a red spotted cap over cream walls, a glowing round window, smoke."""
    S = lambda v: v * s
    out = f'<ellipse cx="{cx:.1f}" cy="{cy - S(14):.1f}" rx="{S(46):.1f}" ry="{S(30):.1f}" fill="url(#mp-warm)" opacity="0.9"></ellipse>'
    out += shadow(cx, cy, S(26), S(9))
    out += f'<path d="M{cx-S(17):.1f} {cy:.1f} C{cx-S(19):.1f} {cy-S(14):.1f} {cx-S(16):.1f} {cy-S(26):.1f} {cx-S(13):.1f} {cy-S(30):.1f} H{cx+S(13):.1f} C{cx+S(16):.1f} {cy-S(26):.1f} {cx+S(19):.1f} {cy-S(14):.1f} {cx+S(17):.1f} {cy:.1f} Z" fill="#efe4c8" stroke="{INK}" stroke-width="{S(1.3):.1f}"></path>'
    out += f'<path d="M{cx+S(6):.1f} {cy-S(26):.1f} C{cx+S(12):.1f} {cy-S(18):.1f} {cx+S(14):.1f} {cy-S(8):.1f} {cx+S(13):.1f} {cy:.1f}" fill="none" stroke="#d8ccb0" stroke-width="{S(3):.1f}" opacity="0.8"></path>'
    out += f'<path d="M{cx-S(5):.1f} {cy+S(0.5):.1f} V{cy-S(12):.1f} a{S(5):.1f} {S(5):.1f} 0 0 1 {S(10):.1f} 0 V{cy+S(0.5):.1f} Z" fill="#8a5a3a" stroke="{INK}" stroke-width="{S(1.1):.1f}"></path><circle cx="{cx+S(2.5):.1f}" cy="{cy-S(5):.1f}" r="{S(0.9):.1f}" fill="#f3c55e"></circle>'
    out += f'<circle cx="{cx-S(10):.1f}" cy="{cy-S(18):.1f}" r="{S(4.2):.1f}" fill="#ffe9a8" stroke="{INK}" stroke-width="{S(1.1):.1f}"></circle><path d="M{cx-S(10):.1f} {cy-S(22.2):.1f} V{cy-S(13.8):.1f} M{cx-S(14.2):.1f} {cy-S(18):.1f} H{cx-S(5.8):.1f}" stroke="#c9a565" stroke-width="{S(0.8):.1f}"></path>'
    out += f'<circle cx="{cx+S(10):.1f}" cy="{cy-S(18):.1f}" r="{S(3.4):.1f}" fill="#ffe9a8" stroke="{INK}" stroke-width="{S(1):.1f}"></circle>'
    # chimney then cap
    out += f'<rect x="{cx+S(8):.1f}" y="{cy-S(52):.1f}" width="{S(6):.1f}" height="{S(14):.1f}" fill="#8c8a80" stroke="{INK}" stroke-width="{S(1):.1f}"></rect>'
    out += f'<path d="M{cx-S(26):.1f} {cy-S(27):.1f} C{cx-S(28):.1f} {cy-S(52):.1f} {cx+S(28):.1f} {cy-S(52):.1f} {cx+S(26):.1f} {cy-S(27):.1f} C{cx+S(14):.1f} {cy-S(22):.1f} {cx-S(14):.1f} {cy-S(22):.1f} {cx-S(26):.1f} {cy-S(27):.1f} Z" fill="#c9503a" stroke="{INK}" stroke-width="{S(1.4):.1f}"></path>'
    for dx, dy, r in ((-14, -34, 3.4), (-2, -42, 4), (11, -33, 3), (19, -29, 2.2), (-21, -29, 2.2), (4, -31, 2.4)):
        out += f'<ellipse cx="{cx+S(dx):.1f}" cy="{cy+S(dy):.1f}" rx="{S(r):.1f}" ry="{S(r*0.8):.1f}" fill="#fbf2e0"></ellipse>'
    out += f'<path d="M{cx-S(20):.1f} {cy-S(36):.1f} C{cx-S(12):.1f} {cy-S(46):.1f} {cx+S(4):.1f} {cy-S(47):.1f} {cx+S(12):.1f} {cy-S(43):.1f}" fill="none" stroke="#e58a6f" stroke-width="{S(1.4):.1f}" opacity="0.8"></path>'
    for k, d in enumerate(('0s', '-1.3s', '-2.6s')):
        out += f'<circle class="gh-smoke" style="animation-delay: {d}; transform-origin: {cx+S(11):.1f}px {cy-S(54):.1f}px" cx="{cx+S(11):.1f}" cy="{cy-S(56):.1f}" r="{S(3.2):.1f}" fill="#d9cfb8" opacity="0"></circle>'
    return out

def lantern_string(x1, y1, x2, y2, sag=14, n=5, cols=('#f2a7bd', '#ffe9a8', '#a8e6bb', '#ffc35e', '#cdb8ff')):
    mx, my = (x1 + x2) / 2, (y1 + y2) / 2 + sag * 2
    out = f'<path d="M{x1:.1f} {y1:.1f} Q{mx:.1f} {my:.1f} {x2:.1f} {y2:.1f}" fill="none" stroke="{INK}" stroke-width="0.9"></path>'
    for k in range(n):
        t = (k + 1) / (n + 1)
        x = (1 - t) ** 2 * x1 + 2 * t * (1 - t) * mx + t * t * x2
        y = (1 - t) ** 2 * y1 + 2 * t * (1 - t) * my + t * t * y2
        c = cols[k % len(cols)]
        out += f'<g class="gh-sway" style="transform-origin: {x:.1f}px {y:.1f}px; animation-delay: {-k*0.4:.1f}s"><circle cx="{x:.1f}" cy="{y+5:.1f}" r="9" fill="url(#mp-glow)" opacity="0.55"></circle><path d="M{x:.1f} {y:.1f} v1.5" stroke="{INK}" stroke-width="0.8"></path><ellipse cx="{x:.1f}" cy="{y+5:.1f}" rx="3.4" ry="4.2" fill="{c}" stroke="{INK}" stroke-width="0.8"></ellipse><path d="M{x-2.6:.1f} {y+5:.1f} h5.2" stroke="{INK}" stroke-width="0.4" opacity="0.6"></path></g>'
    return out

def swing(bx, by, s=1.0):
    """A rope swing hanging from (bx, by)."""
    L = 22 * s
    return f'<g class="gh-swing" style="transform-origin: {bx:.1f}px {by:.1f}px"><path d="M{bx-5*s:.1f} {by:.1f} V{by+L:.1f} M{bx+5*s:.1f} {by:.1f} V{by+L:.1f}" stroke="#8a6a45" stroke-width="{0.9*s:.1f}"></path><rect x="{bx-7*s:.1f}" y="{by+L-1:.1f}" width="{14*s:.1f}" height="{3*s:.1f}" rx="1" fill="#d9b98a" stroke="{INK}" stroke-width="0.8"></rect></g>'

def whirligig(cx, cy, s=1.0):
    hx, hy = cx, cy - 30 * s
    out = shadow(cx, cy, 6 * s, 2.5 * s) + f'<path d="M{cx:.1f} {cy:.1f} V{hy:.1f}" stroke="#6b5a48" stroke-width="{1.6*s:.1f}"></path>'
    blades = ''
    for k, c in enumerate(('#f2a7bd', '#fbf2e0', '#a8d8e6', '#ffe9a8')):
        a = k * 90
        blades += f'<path transform="rotate({a} {hx:.1f} {hy:.1f})" d="M{hx:.1f} {hy:.1f} C{hx+3*s:.1f} {hy-6*s:.1f} {hx+9*s:.1f} {hy-9*s:.1f} {hx+12*s:.1f} {hy-5*s:.1f} C{hx+9*s:.1f} {hy-1*s:.1f} {hx+4*s:.1f} {hy:.1f} {hx:.1f} {hy:.1f} Z" fill="{c}" stroke="{INK}" stroke-width="0.8"></path>'
    out += f'<g class="gh-spin" style="transform-origin: {hx:.1f}px {hy:.1f}px">{blades}</g><circle cx="{hx:.1f}" cy="{hy:.1f}" r="{1.8*s:.1f}" fill="#f3c55e" stroke="{INK}" stroke-width="0.7"></circle>'
    return out

def well(cx, cy, s=1.0):
    S = lambda v: v * s
    out = shadow(cx, cy + S(1), S(14), S(5))
    out += f'<path d="M{cx-S(11):.1f} {cy-S(10):.1f} V{cy:.1f} A{S(11):.1f} {S(4.5):.1f} 0 0 0 {cx+S(11):.1f} {cy:.1f} V{cy-S(10):.1f} Z" fill="#b0aa9c" stroke="{INK}" stroke-width="1"></path>'
    out += f'<path d="M{cx-S(11):.1f} {cy-S(5):.1f} A{S(11):.1f} {S(4.5):.1f} 0 0 0 {cx+S(11):.1f} {cy-S(5):.1f}" fill="none" stroke="{INK}" stroke-width="0.6" opacity="0.5"></path>'
    out += f'<ellipse cx="{cx:.1f}" cy="{cy-S(10):.1f}" rx="{S(11):.1f}" ry="{S(4.5):.1f}" fill="#2f4f76" stroke="{INK}" stroke-width="1"></ellipse><ellipse cx="{cx+S(2):.1f}" cy="{cy-S(10.5):.1f}" rx="{S(3):.1f}" ry="{S(1):.1f}" fill="#f1e8d4" opacity="0.7"></ellipse>'
    out += f'<path d="M{cx-S(10):.1f} {cy-S(10):.1f} V{cy-S(30):.1f} M{cx+S(10):.1f} {cy-S(10):.1f} V{cy-S(30):.1f}" stroke="#6b4a33" stroke-width="{S(2):.1f}"></path>'
    out += f'<path d="M{cx-S(15):.1f} {cy-S(27):.1f} L{cx:.1f} {cy-S(38):.1f} L{cx+S(15):.1f} {cy-S(27):.1f} Z" fill="#b8432c" stroke="{INK}" stroke-width="1"></path>'
    out += f'<path d="M{cx:.1f} {cy-S(29):.1f} V{cy-S(20):.1f}" stroke="{INK}" stroke-width="0.6"></path><path d="M{cx-S(3):.1f} {cy-S(20):.1f} h{S(6):.1f} l{-S(1):.1f} {S(5):.1f} h{-S(4):.1f} Z" fill="#8a6a45" stroke="{INK}" stroke-width="0.7"></path>'
    return out

def frog_pad(cx, cy, s=1.0):
    S = lambda v: v * s
    out = f'<path d="M{cx:.1f} {cy:.1f} m{S(10):.1f} 0 a{S(10):.1f} {S(4.5):.1f} 0 1 1 {-S(3):.1f} {-S(3.2):.1f} L{cx:.1f} {cy:.1f} Z" fill="#4c8152" stroke="{INK}" stroke-width="0.8"></path>'
    out += f'<g class="gh-hop" style="transform-origin: {cx:.1f}px {cy:.1f}px"><ellipse cx="{cx-S(1):.1f}" cy="{cy-S(3):.1f}" rx="{S(5):.1f}" ry="{S(3.6):.1f}" fill="#7fae73" stroke="{INK}" stroke-width="0.8"></ellipse>'
    out += f'<circle cx="{cx-S(4):.1f}" cy="{cy-S(6.5):.1f}" r="{S(1.9):.1f}" fill="#9cc58c" stroke="{INK}" stroke-width="0.7"></circle><circle cx="{cx+S(1.5):.1f}" cy="{cy-S(6.5):.1f}" r="{S(1.9):.1f}" fill="#9cc58c" stroke="{INK}" stroke-width="0.7"></circle>'
    out += f'<circle cx="{cx-S(4):.1f}" cy="{cy-S(6.7):.1f}" r="{S(0.8):.1f}" fill="{INK}"></circle><circle cx="{cx+S(1.5):.1f}" cy="{cy-S(6.7):.1f}" r="{S(0.8):.1f}" fill="{INK}"></circle><path d="M{cx-S(4):.1f} {cy-S(3):.1f} q{S(2.7):.1f} {S(1.6):.1f} {S(5.4):.1f} 0" fill="none" stroke="{INK}" stroke-width="0.6"></path></g>'
    return out

def lily(cx, cy, s=1.0, flower=False):
    out = f'<path d="M{cx:.1f} {cy:.1f} m{6*s:.1f} 0 a{6*s:.1f} {2.8*s:.1f} 0 1 1 {-2*s:.1f} {-2*s:.1f} L{cx:.1f} {cy:.1f} Z" fill="#4c8152" stroke="{INK}" stroke-width="0.6"></path>'
    if flower:
        out += f'<use href="#mp-rose" x="{cx-3*s:.1f}" y="{cy-5*s:.1f}" width="{6*s:.1f}" height="{6*s:.1f}"></use>'
    return out

def cat_on_bench(cx, cy, s=1.0):
    """A sleeping cat curled on top of a bench drawn at (cx, cy) bottom-centre."""
    S = lambda v: v * s
    y = cy - S(14)
    out = f'<ellipse cx="{cx-S(4):.1f}" cy="{y-S(3):.1f}" rx="{S(8):.1f}" ry="{S(4.5):.1f}" fill="#8c8a80" stroke="{INK}" stroke-width="0.8"></ellipse>'
    out += f'<path d="M{cx+S(4):.1f} {y-S(2):.1f} c{S(5):.1f} {S(1):.1f} {S(6):.1f} {-S(4):.1f} {S(3):.1f} {-S(6):.1f}" fill="none" stroke="#8c8a80" stroke-width="{S(2.4):.1f}" stroke-linecap="round"></path>'
    out += f'<circle cx="{cx-S(10):.1f}" cy="{y-S(5):.1f}" r="{S(3.6):.1f}" fill="#9a988e" stroke="{INK}" stroke-width="0.8"></circle><path d="M{cx-S(13):.1f} {y-S(7):.1f} l{S(0.6):.1f} {-S(3.4):.1f} l{S(2):.1f} {S(2):.1f} M{cx-S(9):.1f} {y-S(8.2):.1f} l{S(1.4):.1f} {-S(3):.1f} l{S(1.2):.1f} {S(3):.1f}" fill="#9a988e" stroke="{INK}" stroke-width="0.7"></path>'
    out += f'<path d="M{cx-S(11.5):.1f} {y-S(5):.1f} q{S(1):.1f} {S(0.8):.1f} {S(2):.1f} 0" fill="none" stroke="{INK}" stroke-width="0.6"></path>'
    out += f'<text class="gh-zz" x="{cx-S(8):.1f}" y="{y-S(12):.1f}" font-family="Figtree, sans-serif" font-size="{S(7):.1f}" font-weight="700" fill="#d9cfb8">z</text><text class="gh-zz" style="animation-delay: -1.4s" x="{cx-S(4):.1f}" y="{y-S(17):.1f}" font-family="Figtree, sans-serif" font-size="{S(5.5):.1f}" font-weight="700" fill="#d9cfb8">z</text>'
    return out

def snail(cx, cy, s=1.0):
    S = lambda v: v * s
    return (f'<path d="M{cx-S(7):.1f} {cy:.1f} H{cx+S(4):.1f} q{S(3):.1f} 0 {S(3):.1f} {-S(3):.1f}" fill="#d9cfb8" stroke="{INK}" stroke-width="0.7"></path>'
            f'<path d="M{cx+S(6):.1f} {cy-S(3):.1f} l{S(1):.1f} {-S(3):.1f} M{cx+S(7):.1f} {cy-S(3):.1f} l{S(2.4):.1f} {-S(2.4):.1f}" stroke="{INK}" stroke-width="0.6"></path>'
            f'<circle cx="{cx-S(1.5):.1f}" cy="{cy-S(4):.1f}" r="{S(4.2):.1f}" fill="#e3b968" stroke="{INK}" stroke-width="0.8"></circle><path d="M{cx-S(1.5):.1f} {cy-S(4):.1f} m{-S(0.8):.1f} 0 a{S(1):.1f} {S(1):.1f} 0 1 1 {S(1.6):.1f} {S(0.8):.1f} a{S(2.2):.1f} {S(2.2):.1f} 0 1 1 {-S(3):.1f} {-S(1.8):.1f}" fill="none" stroke="#b8893f" stroke-width="0.8"></path>')

def mushrooms(cx, cy, s=1.0, glow_col='#a8e6e0', cap='#7fd1c9', big=False):
    S = lambda v: v * s
    out = ''
    spots = [(-6, 0, 1.0), (4, 1, 0.75), (0, -1, 1.3 if big else 0.9)]
    for dx, dy, k in spots:
        x, y = cx + S(dx), cy + S(dy)
        out += f'<circle cx="{x:.1f}" cy="{y-S(8*k):.1f}" r="{S(9*k):.1f}" fill="url(#gh-teal)" opacity="0.8"></circle>'
        out += f'<path d="M{x-S(1.6*k):.1f} {y:.1f} V{y-S(7*k):.1f} H{x+S(1.6*k):.1f} V{y:.1f} Z" fill="#efe4c8" stroke="{INK}" stroke-width="0.7"></path>'
        out += f'<path d="M{x-S(6*k):.1f} {y-S(6*k):.1f} C{x-S(6*k):.1f} {y-S(13*k):.1f} {x+S(6*k):.1f} {y-S(13*k):.1f} {x+S(6*k):.1f} {y-S(6*k):.1f} Z" fill="{cap}" stroke="{INK}" stroke-width="0.8"></path>'
        out += f'<circle cx="{x-S(2*k):.1f}" cy="{y-S(9*k):.1f}" r="{S(1*k):.1f}" fill="#f1fffd"></circle><circle cx="{x+S(2.4*k):.1f}" cy="{y-S(8*k):.1f}" r="{S(0.8*k):.1f}" fill="#f1fffd"></circle>'
    return out

def cloud(cx, cy, s=1.0, op=0.3, cls='gh-drift'):
    out = f'<g class="{cls}" opacity="{op}">'
    for dx, dy, r in ((-18, 2, 9), (-6, -4, 12), (8, -2, 11), (20, 3, 8), (0, 5, 10)):
        out += f'<ellipse cx="{cx+dx*s:.1f}" cy="{cy+dy*s:.1f}" rx="{r*s*1.3:.1f}" ry="{r*s*0.75:.1f}" fill="#c9d4e6"></ellipse>'
    return out + '</g>'

def balloon(cx, cy, s=1.0):
    S = lambda v: v * s
    out = f'<g class="gh-balloon">'
    out += f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{S(28):.1f}" fill="url(#mp-glow)" opacity="0.25"></circle>'
    out += f'<path d="M{cx-S(14):.1f} {cy:.1f} C{cx-S(14):.1f} {cy-S(22):.1f} {cx+S(14):.1f} {cy-S(22):.1f} {cx+S(14):.1f} {cy:.1f} C{cx+S(14):.1f} {cy+S(8):.1f} {cx+S(5):.1f} {cy+S(13):.1f} {cx+S(4):.1f} {cy+S(17):.1f} H{cx-S(4):.1f} C{cx-S(5):.1f} {cy+S(13):.1f} {cx-S(14):.1f} {cy+S(8):.1f} {cx-S(14):.1f} {cy:.1f} Z" fill="#f2a7bd" stroke="{INK}" stroke-width="1"></path>'
    out += f'<path d="M{cx-S(5):.1f} {cy-S(16):.1f} C{cx-S(8):.1f} {cy-S(4):.1f} {cx-S(6):.1f} {cy+S(10):.1f} {cx-S(3):.1f} {cy+S(17):.1f} L{cx+S(3):.1f} {cy+S(17):.1f} C{cx+S(6):.1f} {cy+S(10):.1f} {cx+S(8):.1f} {cy-S(4):.1f} {cx+S(5):.1f} {cy-S(16):.1f} Q{cx:.1f} {cy-S(17.5):.1f} {cx-S(5):.1f} {cy-S(16):.1f} Z" fill="#fbf2e0" stroke="{INK}" stroke-width="0.7"></path>'
    out += f'<path d="M{cx-S(4):.1f} {cy+S(17):.1f} L{cx-S(4):.1f} {cy+S(23):.1f} M{cx+S(4):.1f} {cy+S(17):.1f} L{cx+S(4):.1f} {cy+S(23):.1f}" stroke="{INK}" stroke-width="0.7"></path>'
    out += f'<rect x="{cx-S(5):.1f}" y="{cy+S(23):.1f}" width="{S(10):.1f}" height="{S(6):.1f}" rx="1" fill="#c9a66b" stroke="{INK}" stroke-width="0.8"></rect>'
    out += f'<circle cx="{cx:.1f}" cy="{cy+S(21):.1f}" r="{S(3):.1f}" fill="{INK}"></circle><circle cx="{cx-S(1):.1f}" cy="{cy+S(20.6):.1f}" r="{S(0.7):.1f}" fill="#fff"></circle><circle cx="{cx+S(1.2):.1f}" cy="{cy+S(20.6):.1f}" r="{S(0.7):.1f}" fill="#fff"></circle>'
    out += f'<circle cx="{cx:.1f}" cy="{cy+S(25):.1f}" r="{S(3):.1f}" fill="#a8e6bb" opacity="0.9"></circle>'
    return out + '</g>'

def waterfall(x1, y1, x2, y2, drop):
    """A thin fall pouring from the edge segment (x1,y1)-(x2,y2) straight down `drop` px into mist."""
    out = f'<polygon points="{x1:.1f},{y1:.1f} {x2:.1f},{y2:.1f} {x2+2:.1f},{y2+drop:.1f} {x1-2:.1f},{y1+drop:.1f}" fill="#8fb3c9" opacity="0.85" stroke="{INK}" stroke-width="0.7"></polygon>'
    for f in (0.25, 0.55, 0.8):
        x = x1 + (x2 - x1) * f; y = y1 + (y2 - y1) * f
        out += f'<path class="gh-fall" d="M{x:.1f} {y:.1f} V{y+drop:.1f}" stroke="#eaf3f8" stroke-width="1.2" stroke-dasharray="6 9" opacity="0.9"></path>'
    mx, my = (x1 + x2) / 2, (y1 + y2) / 2 + drop
    out += cloud(mx, my + 2, 0.55, 0.55, 'gh-puff')
    return out

def rope_bridge(p1, p2, sag=16, n=11, lit=True, dim=False):
    (x1, y1), (x2, y2) = p1, p2
    mx, my = (x1 + x2) / 2, (y1 + y2) / 2 + sag
    q = lambda t, a, c, b: (1 - t) ** 2 * a + 2 * t * (1 - t) * c + t * t * b
    out = f'<g opacity="{0.55 if dim else 1}">'
    rail = lambda off: f'M{x1:.1f} {y1-off:.1f} Q{mx:.1f} {my-off+4:.1f} {x2:.1f} {y2-off:.1f}'
    for k in range(n + 1):
        t = k / n
        x, y = q(t, x1, mx, x2), q(t, y1, my, y2)
        out += f'<path d="M{x:.1f} {y:.1f} V{y-12 + 2*math.sin(t*math.pi):.1f}" stroke="#6b5a48" stroke-width="0.6"></path>'
    for k in range(n):
        t = (k + .5) / n
        x, y = q(t, x1, mx, x2), q(t, y1, my, y2)
        out += f'<path d="M{x-2.6:.1f} {y-2.4:.1f} L{x+2.6:.1f} {y-2.4:.1f} L{x+3.4:.1f} {y+2.4:.1f} L{x-1.8:.1f} {y+2.4:.1f} Z" fill="#c9a66b" stroke="{INK}" stroke-width="0.6"></path>'
    out += f'<path d="{rail(12)}" fill="none" stroke="#8a6a45" stroke-width="1.3"></path>'
    for (x, y) in (p1, p2):
        out += f'<path d="M{x:.1f} {y+2:.1f} V{y-18:.1f}" stroke="#6b4a33" stroke-width="2.2"></path>'
    if lit:
        for (x, y) in (p1, p2):
            out += f'<circle cx="{x:.1f}" cy="{y-21:.1f}" r="11" fill="url(#mp-glow)" opacity="0.8"></circle><rect x="{x-2.6:.1f}" y="{y-24:.1f}" width="5.2" height="6" rx="1.2" fill="#ffe9a8" stroke="{INK}" stroke-width="0.7"></rect>'
    return out + '</g>'

def signpost(cx, cy, s=1.0):
    S = lambda v: v * s
    return (shadow(cx, cy, S(5), S(2)) + f'<path d="M{cx:.1f} {cy:.1f} V{cy-S(24):.1f}" stroke="#6b4a33" stroke-width="{S(2):.1f}"></path>'
            f'<path d="M{cx-S(2):.1f} {cy-S(22):.1f} H{cx+S(14):.1f} L{cx+S(18):.1f} {cy-S(19):.1f} L{cx+S(14):.1f} {cy-S(16):.1f} H{cx-S(2):.1f} Z" fill="#d9b98a" stroke="{INK}" stroke-width="0.8"></path>'
            f'<path d="M{cx+S(1):.1f} {cy-S(13):.1f} H{cx-S(12):.1f} L{cx-S(16):.1f} {cy-S(10):.1f} L{cx-S(12):.1f} {cy-S(7):.1f} H{cx+S(1):.1f} Z" fill="#c9a66b" stroke="{INK}" stroke-width="0.8"></path>')

def shooting_star(x, y):
    return f'<path class="gh-shoot" d="M{x:.1f} {y:.1f} l-46 18" stroke="url(#gh-trail)" stroke-width="2" stroke-linecap="round"></path>'
