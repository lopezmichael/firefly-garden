"""Draws the reference Rose Bed island as an SVG: the target the game's TypeScript renderer is checked against.

    python3 art/island/render.py [out.svg] [--empty]

`geo2.py` and `whimsy.py` are the design prototype that drew the canvas boards (rounds 5 and 6). This
script is the Rose Bed part of those boards with the phone chrome taken off: the island at 1x, fully
planted (or, with --empty, with only the free pieces: the cottage, the cone trees and the snail).
Reference only; nothing here is built into the game.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from geo2 import Geo, Props, sky_defs
from whimsy import lantern_string, frog_pad, lily, snail

W, H, OX, OY = 420, 470, 210, 120

# The boards' page defined these (gen.py): the lanterns' glow and the lily's rose. Without them the
# lanterns lose their glow and the lily its flower.
BOARD_DEFS = ('<radialGradient id="mp-glow"><stop offset="0" stop-color="#fff6cf" stop-opacity="1"></stop><stop offset="0.35" stop-color="#ffe9a8" stop-opacity="0.7"></stop>'
              '<stop offset="1" stop-color="#f3c55e" stop-opacity="0"></stop></radialGradient>'
              '<symbol id="mp-rose" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="#f2a7bd" stroke="#2a211b" stroke-width="1.3"></circle>'
              '<path d="M10 10 m-1 0 a1.5 1.5 0 1 1 2.5 1.2 a3 3 0 1 1 -4.6 -2.6 a4.6 4.6 0 1 1 6.8 4.4" fill="none" stroke="#a8324f" stroke-width="1.2" stroke-linecap="round"></path></symbol>')


def bench(x, y, T, pr):
    """The quiet nook's bench with the sleeping cat (the round 6 cat: ears behind the head)."""
    st = pr.st(0.8)
    return (pr.shadow(x, y, 13, 4) + f'<path d="M{x-14:.1f} {y-8:.1f} L{x:.1f} {y-1:.1f} L{x+14:.1f} {y-8:.1f} L{x:.1f} {y-15:.1f} Z" fill="{T["box"][0]}"{st}></path>'
            f'<path d="M{x-14:.1f} {y-8:.1f} L{x:.1f} {y-1:.1f} V{y+2:.1f} L{x-14:.1f} {y-5:.1f} Z" fill="{T["side"][0]}"{st}></path><path d="M{x:.1f} {y-1:.1f} L{x+14:.1f} {y-8:.1f} V{y-5:.1f} L{x:.1f} {y+2:.1f} Z" fill="{T["side"][1]}"{st}></path>'
            f'<ellipse cx="{x-1:.1f}" cy="{y-12:.1f}" rx="7.5" ry="4" fill="#8b8a9e"{st}></ellipse>'
            f'<path d="M{x-11.6:.1f} {y-14.6:.1f} Q{x-11.9:.1f} {y-19.4:.1f} {x-11.0:.1f} {y-19.6:.1f} Q{x-9.6:.1f} {y-18.2:.1f} {x-8.9:.1f} {y-16.6:.1f} Z" fill="#a3a2b5"{st}></path>'
            f'<path d="M{x-7.6:.1f} {y-16.6:.1f} Q{x-6.6:.1f} {y-19.6:.1f} {x-5.6:.1f} {y-19.2:.1f} Q{x-5.0:.1f} {y-17.0:.1f} {x-5.0:.1f} {y-14.8:.1f} Z" fill="#a3a2b5"{st}></path>'
            f'<path d="M{x-11.1:.1f} {y-16.0:.1f} L{x-10.9:.1f} {y-18.3:.1f} L{x-9.9:.1f} {y-16.9:.1f} Z M{x-6.9:.1f} {y-16.6:.1f} L{x-6.0:.1f} {y-18.4:.1f} L{x-5.7:.1f} {y-16.2:.1f} Z" fill="#e7b3c0"></path>'
            f'<circle cx="{x-8.3:.1f}" cy="{y-13.6:.1f}" r="3.6" fill="#a3a2b5"{st}></circle>'
            f'<path d="M{x-10.1:.1f} {y-13.4:.1f} q0.7 0.6 1.4 0 M{x-7.7:.1f} {y-13.4:.1f} q0.7 0.6 1.4 0" fill="none" stroke="{T["line"]}" stroke-width="0.5" stroke-linecap="round"></path>'
            f'<path d="M{x+5.8:.1f} {y-11.5:.1f} q4 -0.5 3.2 -4" fill="none" stroke="#8b8a9e" stroke-width="2" stroke-linecap="round"></path>')


def build_rose(planted=True):
    g = Geo(OX, OY, 40, 20, 'soft', 'rose'); pr = Props('rose', 'soft'); T = g.T; P = g.P
    for i in range(9):
        for j in range(9):
            if (i, j) in ((8, 0), (0, 8)): continue
            g.set(i, j, 'grass', 28 if (i <= 2 and j <= 2) else 14 if (i <= 5 and j <= 5) else 0)
    beds = [(6, 6), (7, 6), (6, 7), (7, 7), (4, 1), (5, 1), (4, 2), (5, 2), (0, 4), (1, 4), (0, 5), (1, 5), (2, 6), (3, 6), (2, 7), (3, 7)]
    if planted:
        for b in beds: g.tiles[b].update(kind='planter', h=4)
        for p in ((8, 4), (7, 4), (6, 4), (4, 4), (3, 4), (2, 4), (2, 2), (1, 2), (5, 4), (2, 3)): g.tiles[p]['kind'] = 'path'
        for w in ((4, 8), (5, 8)): g.tiles[w].update(kind='pool', spill='L')
    stairs = {(5, 4): ('i', 0, 14), (2, 3): ('j', 14, 28)}
    g.faces.update({(0, 2, 'L'): 'door', (1, 2, 'L'): 'window', (2, 1, 'R'): 'door', (4, 5, 'L'): 'door', (5, 5, 'L'): 'window'})
    if planted:
        g.faces.update({(2, 0, 'R'): 'arch', (5, 0, 'R'): 'arch', (5, 2, 'R'): 'window', (5, 3, 'R'): 'arch', (3, 5, 'L'): 'arch',
                        (1, 8, 'L'): 'window', (7, 8, 'L'): 'window', (8, 2, 'R'): 'window', (8, 7, 'R'): 'window'})
        for b in beds:
            x, y = g.top_of(*b); g.add(b[0], b[1], pr.dome(x, y + 2, 0.85, True), 0.6)
    x, y = P(1.1, 1.1, 28); g.add(1, 1, pr.cottage(x, y, 1.15), 0.7)
    for (i, j) in ((0, 0), (2, 0), (0, 2)):
        x, y = g.top_of(i, j); g.add(i, j, pr.cone_tree(x, y, 1.0), 0.6)
    if planted:
        for (i, j, f) in ((3, 0, None), (0, 3, None), (8, 2, T['bloom'][0]), (1, 7, None), (8, 6, None)):
            x, y = g.top_of(i, j); g.add(i, j, pr.sphere_tree(x, y, 1.0, fruit=f), 0.6)
        for (i, j) in ((6, 5), (4, 3), (3, 3), (6, 3)):
            x, y = g.top_of(i, j); g.add(i, j, pr.lamp(x, y, 0.95), 0.7)
        x, y = P(8.5, 4.5, 0); g.add(8, 4, pr.gate(x, y + 2, 0.8), 0.95)
        x, y = g.top_of(5, 6); g.add(5, 6, bench(x, y, T, pr), 0.6)
        x, y = g.top_of(4, 8); g.add(4, 8, frog_pad(x, y, 0.62), 0.7)
        x, y = g.top_of(5, 8); g.add(5, 8, lily(x, y + 1, 0.6, True), 0.7)
        (x1, y1), (x2, y2) = g.top_of(3, 0), g.top_of(0, 3)
        g.items.append(((8.5, 3), lantern_string(x1, y1 - 40, x2, y2 - 40, 16, 6)))
    x, y = g.top_of(3, 2); g.add(3, 2, snail(x, y, 1.0), 0.7)
    fall = g.spill_sheet(4.12, 5.88, 8, 0, 150) if planted else ''
    out = g.plinth(4, 18) + g.render(stairs) + fall
    for w in g.warnings: print('warning:', w, file=sys.stderr)
    return out


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    out = args[0] if args else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out', 'rose-bed.svg')
    os.makedirs(os.path.dirname(out) or '.', exist_ok=True)
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><defs>{sky_defs()}{BOARD_DEFS}</defs>'
           f'<rect width="{W}" height="{H}" fill="url(#sky-rose)"/>{build_rose("--empty" not in sys.argv)}</svg>')
    open(out, 'w').write(svg)
    print(out)
