import { describe, expect, it } from 'vitest';
import { GLADE_ISLAND } from '../src/state/island/glade.ts';
import { MYSTERY_ISLET, ORCHARD_ISLAND } from '../src/state/island/orchard.ts';
import { ROSE_BED_ISLAND } from '../src/state/island/rose-bed.ts';
import { checkIsland, checkLayout } from '../src/state/island/rules.ts';
import { fullyPlanted, resolveIsland } from '../src/state/island/types.ts';
import type { Island, Planted } from '../src/state/island/types.ts';

const ISLANDS: readonly Island[] = [ROSE_BED_ISLAND, ORCHARD_ISLAND, GLADE_ISLAND, MYSTERY_ISLET];

/** Every state worth checking: nothing planted, everything planted, and each look of each spot on the full island. */
function states(island: Island): [string, Planted][] {
  const full = fullyPlanted(island);
  const out: [string, Planted][] = [['nothing planted', new Map()], ['fully planted', full]];
  for (const spot of island.spots) {
    for (const look of spot.looks.slice(1)) out.push([`${spot.id}: ${look.id}`, new Map([...full, [spot.id, look.id]])]);
  }
  return out;
}

describe('the placement rules hold on every island (garden-worlds.md section 8)', () => {
  for (const island of ISLANDS) {
    it(`${island.id}: the layout's spots and fixed pieces don't overlap`, () => {
      expect(checkLayout(island)).toEqual([]);
    });
    for (const [name, planted] of states(island)) {
      it(`${island.id}, ${name}`, () => {
        expect(checkIsland(resolveIsland(island, planted))).toEqual([]);
      });
    }
    if (island.friend) {
      it(`${island.id}: its friend moves in only once asked, and keeps the rules`, () => {
        const friend = island.friend!;
        expect(resolveIsland(island, fullyPlanted(island)).props).not.toContain(friend);
        for (const planted of [new Map(), fullyPlanted(island)]) {
          const r = resolveIsland(island, planted, true);
          expect(r.props).toContain(friend);
          expect(checkIsland(r)).toEqual([]);
        }
      });
    }
  }
});

describe('the rules catch what they are for', () => {
  const full = () => resolveIsland(ROSE_BED_ISLAND, fullyPlanted(ROSE_BED_ISLAND));
  const withIsland = (change: (i: Island) => Island) => {
    const island = change(ROSE_BED_ISLAND);
    return checkIsland(resolveIsland(island, fullyPlanted(island)));
  };

  it('a door onto the void (rule 1)', () => {
    expect(withIsland((i) => ({ ...i, faces: [...i.faces, { i: 8, j: 5, side: 'R', kind: 'door' }] })))
      .toContain('door at (8, 5) R: opens onto the void');
  });

  it('a door onto a bed, and side by side with another (rules 1 and 2)', () => {
    const problems = withIsland((i) => ({ ...i, faces: [...i.faces, { i: 1, j: 5, side: 'L', kind: 'door' }, { i: 2, j: 5, side: 'L', kind: 'door' }] }));
    expect(problems).toContain('door at (2, 5) L: opens onto a planter');
    expect(problems).toContain('door at (2, 5) L: next to another door');
  });

  it('a window on a wall too low for it (rule 3)', () => {
    expect(withIsland((i) => ({ ...i, faces: [...i.faces, { i: 6, j: 6, side: 'L', kind: 'window' }] })))
      .toContain('window at (6, 6) L: the wall is 0 px, under 10');
  });

  it('a waterfall with no open lip (rule 5)', () => {
    const r = full();
    const closed = new Map(r.tiles);
    closed.set('4,8', { i: 4, j: 8, e: 0, kind: 'pool' });
    expect(checkIsland({ ...r, tiles: closed })).toContain('waterfall at (4, 8): not from a pool open on its L side');
  });

  it('a piece off its tile, in the water, or over the void (rules 7, 9 and 10)', () => {
    const problems = withIsland((i) => ({
      ...i,
      props: [...i.props, { kind: 'round-tree', i: 7, j: 1, sub: 0.6, u: 0.9 }, { kind: 'lily', i: 7, j: 2, sub: 0.6 }, { kind: 'lamp', i: 9, j: 9, sub: 0.6 }],
    }));
    expect(problems).toContain('round-tree at (7, 1): its base leaves its tile');
    expect(problems).toContain('lily at (7, 2): stands on grass, not in a pool');
    expect(problems).toContain('lamp at (9, 9): over the void');
  });

  it('a lamp hidden behind a tree (rule 8)', () => {
    expect(withIsland((i) => ({ ...i, props: [...i.props, { kind: 'lamp', i: 7, j: 5, sub: 0.7 }] })))
      .toContain('lamp at (7, 5): hidden behind round-tree at (8, 6)');
  });

  it('stairs with no path into them, and a path in pieces (rule 11)', () => {
    const r = full();
    const cut = new Map(r.tiles);
    cut.set('4,4', { i: 4, j: 4, e: 14, kind: 'grass' });
    const problems = checkIsland({ ...r, tiles: cut });
    expect(problems).toContain('stairs at (5, 4): no path at (4, 4)');
    expect(problems.some((p) => p.startsWith('the path is in'))).toBe(true);
  });

  it('doors at an inside corner, both opening onto one tile (rule 2)', () => {
    const r = full();
    const raised = new Map(r.tiles);
    raised.set('6,4', { i: 6, j: 4, e: 14, kind: 'grass' });
    const doors = [...r.faces, { i: 5, j: 5, side: 'R', kind: 'door' } as const, { i: 6, j: 4, side: 'L', kind: 'door' } as const];
    expect(checkIsland({ ...r, tiles: raised, faces: doors })).toContain('door at (6, 4) L: next to another door');
  });

  it('a waterfall that leaves at the wrong height (rule 5)', () => {
    const r = full();
    expect(checkIsland({ ...r, waterfalls: r.waterfalls.map((w) => ({ ...w, e: 14 })) })).toContain('waterfall at (4, 8): leaves at 14, the pool is at 0');
  });

  it('a piece scaled past its tile, and a lily across the pool\'s rim (rules 7 and 9)', () => {
    const problems = withIsland((i) => ({
      ...i, props: [...i.props, { kind: 'round-tree', i: 7, j: 1, sub: 0.6, scale: 3 }, { kind: 'lily', i: 4, j: 8, sub: 0.6, u: 0.85 }],
    }));
    expect(problems).toContain('round-tree at (7, 1): its base leaves its tile');
    expect(problems).toContain("lily at (4, 8): crosses its pool's rim");
  });

  it('stairs planted with no path at all (rule 11)', () => {
    expect(checkIsland(resolveIsland(ROSE_BED_ISLAND, new Map([['stairs', 'stone']])))).toContain('stairs at (5, 4): no path at (6, 4)');
  });

  it('an overhang held by nothing, too thin, below the ground, or under stairs (rule 13)', () => {
    const r = full();
    const tiles = new Map(r.tiles);
    // A shelf jutting from the top terrace's back wall at (0, 1) is held; one floating free is not.
    tiles.set('0,9', { i: 0, j: 9, e: 14, kind: 'grass', under: 6 });
    tiles.set('-1,1', { i: -1, j: 1, e: 20, kind: 'grass', under: 16 });
    tiles.set('-1,2', { i: -1, j: 2, e: 4, kind: 'grass', under: -2 });
    const problems = checkIsland({ ...r, tiles, stairs: [...r.stairs, { i: -1, j: 1, axis: 'i', z0: 16, z1: 20 }] });
    expect(problems).toContain('overhang at (0, 9): nothing holds it up');
    expect(problems).toContain('overhang at (-1, 1): the slab is 4 px, under 6');
    expect(problems).toContain('overhang at (-1, 1): has stairs on it');
    expect(problems).toContain('overhang at (-1, 2): hangs below the ground');
    expect(problems).not.toContain('overhang at (-1, 1): nothing holds it up');
  });

  it('an overhang held only through another overhang, and a run of them held by nothing (rule 13)', () => {
    const r = full();
    const tiles = new Map(r.tiles);
    // (-1, 1) is held by the top terrace at (0, 1); (-2, 1) only by (-1, 1); (-4, 1) and (-5, 1) by each other alone.
    for (const [i, e] of [[-1, 28], [-2, 28], [-4, 28], [-5, 28]] as const) tiles.set(`${i},1`, { i, j: 1, e, kind: 'grass', under: 14 });
    const problems = checkIsland({ ...r, tiles });
    expect(problems).not.toContain('overhang at (-2, 1): nothing holds it up');
    expect(problems).toContain('overhang at (-4, 1): nothing holds it up');
    expect(problems).toContain('overhang at (-5, 1): nothing holds it up');
  });

  it('a door onto the air under an overhang (rule 1)', () => {
    const r = full();
    const tiles = new Map(r.tiles);
    tiles.set('8,6', { ...tiles.get('8,6')!, under: 4 });
    expect(checkIsland({ ...r, tiles, faces: [...r.faces, { i: 7, j: 6, side: 'R', kind: 'door' }] })).toContain('door at (7, 6) R: opens onto the void');
  });

  it('a spot whose button sits on a fixed piece, or on another spot', () => {
    const at = (id: string, i: number, j: number) => ROSE_BED_ISLAND.spots.map((s) => (s.id === id ? { ...s, at: { i, j } } : s));
    expect(checkLayout({ ...ROSE_BED_ISLAND, spots: at('bridge', 2, 0) })).toContain('(2, 0) is used by both the fixed cone-tree and spot bridge');
    expect(checkLayout({ ...ROSE_BED_ISLAND, spots: at('waterfall', 5, 8) })).toContain('(5, 8) is used by both spot pool and spot waterfall');
  });

  it('two spots planting on one tile', () => {
    const spot = ROSE_BED_ISLAND.spots.find((s) => s.id === 'tree-1')!;
    const clash = { ...spot, id: 'clash' };
    expect(checkLayout({ ...ROSE_BED_ISLAND, spots: [...ROSE_BED_ISLAND.spots, clash] })).toContain('(3, 0) is used by both spot tree-1 and spot clash');
  });
});

describe('the Rose Bed', () => {
  it('has one chapter stone per chapter of its area, as does the Orchard', async () => {
    const manifest = (await import('../../../levels/manifest.json')).default as { chapters: { area: string }[] };
    for (const island of [ROSE_BED_ISLAND, ORCHARD_ISLAND]) {
      expect(island.stones.length).toBe(manifest.chapters.filter((c) => c.area === island.area).length);
    }
  });

  it('a save never reaches drawing unchecked: unknown spots and looks are skipped', () => {
    const r = resolveIsland(ROSE_BED_ISLAND, new Map([['no-such-spot', 'x'], ['bed-1', 'no-such-look']]));
    expect(r.props).toEqual(ROSE_BED_ISLAND.props);
  });
});

describe('each island and its priced catalog (state/island/catalog.ts) agree', async () => {
  const { ORCHARD, ROSE_BED } = await import('../src/state/island/catalog.ts');
  for (const [island, catalog] of [[ROSE_BED_ISLAND, ROSE_BED], [ORCHARD_ISLAND, ORCHARD]] as const) {
    describe(island.area, () => {
      it('has the same spots', () => {
        expect(island.spots.map((s) => s.id).sort()).toEqual(catalog.map((s) => s.id).sort());
      });

      it('opens every spot no earlier than the spots it is built on (world-economy.md)', () => {
        const chapter = new Map(catalog.map((s) => [s.id, s.chapter]));
        const late = catalog.flatMap((s) => (s.requires ?? []).filter((r) => (chapter.get(r) ?? 99) > s.chapter).map((r) => `${s.id} opens before ${r}`));
        expect(late).toEqual([]);
      });

      // The rules on the full island don't show a spot that leans on one opening later: check what a
      // player can really have, each chapter's spots, and each spot with only what it requires.
      const planted = (ids: readonly string[]) => new Map(island.spots.filter((s) => ids.includes(s.id)).map((s) => [s.id, s.looks[0]!.id]));
      for (const k of [1, 2, 3, 4, 5]) {
        it(`keeps the rules with chapters 1 to ${k}'s spots planted`, () => {
          expect(checkIsland(resolveIsland(island, planted(catalog.filter((s) => s.chapter <= k).map((s) => s.id))))).toEqual([]);
        });
      }
      it('keeps the rules with each spot planted with only what it requires', () => {
        const need = new Map(catalog.map((s) => [s.id, s.requires ?? []]));
        const closure = (id: string): string[] => [id, ...(need.get(id) ?? []).flatMap(closure)];
        const broken = catalog.flatMap((s) => checkIsland(resolveIsland(island, planted(closure(s.id)))).map((p) => `${s.id}: ${p}`));
        expect(broken).toEqual([]);
      });

      it('names each spot\'s first look as the catalog\'s first option', () => {
        const first = new Map(catalog.map((s) => [s.id, s.options[0]]));
        expect(island.spots.filter((s) => s.looks[0]!.name !== first.get(s.id)).map((s) => s.id)).toEqual([]);
      });
    });
  }
});
