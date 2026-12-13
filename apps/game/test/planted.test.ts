import { describe, expect, it } from 'vitest';
import { ROSE_BED, type Spot } from '../src/state/island/catalog.ts';
import { draws, openByChapters, openSpots, parsePlanted, serializePlanted, suggestedSpot } from '../src/state/island/planted.ts';
import { ROSE_BED_ISLAND } from '../src/state/island/rose-bed.ts';

const all = () => true;
const upTo = (k: number) => (s: Spot) => s.chapter <= k;
const parse = (v: unknown) => {
  const problems: string[] = [];
  return { planted: parsePlanted(v, ROSE_BED_ISLAND, ROSE_BED, problems), problems };
};

describe('planted pieces', () => {
  it('keeps a good planting, in the island\'s spot order, and writes it back the same', () => {
    const { planted, problems } = parse({ pool: 'still', path: 'gravel', 'bed-1': ROSE_BED_ISLAND.spots.find((s) => s.id === 'bed-1')!.looks[0]!.id });
    expect(problems).toEqual([]);
    expect([...planted.keys()]).toEqual(ROSE_BED_ISLAND.spots.map((s) => s.id).filter((id) => planted.has(id)));
    expect(planted.get('path')).toBe('gravel');
    expect(parse(serializePlanted(planted, ROSE_BED_ISLAND)).planted).toEqual(planted);
  });

  it('plants nothing for a missing or wrong-type value', () => {
    expect(parse(undefined)).toEqual({ planted: new Map(), problems: [] });
    for (const bad of [null, 'path', 7, ['path', 'gravel'], true]) {
      const r = parse(bad);
      expect(r.planted.size).toBe(0);
      expect(r.problems).toEqual(['planted is not an object']);
    }
  });

  it('drops unknown spots, looks a spot does not offer, and non-string looks', () => {
    const { planted, problems } = parse({ path: 'lava', pool: 3, moat: 'deep', __proto__: { path: 'gravel' }, 'tree-1': 'round' });
    expect([...planted]).toEqual([['tree-1', 'round']]);
    expect(problems.some((p) => p.startsWith('planted: dropped'))).toBe(true);
    expect(problems.filter((p) => p.endsWith('not one of its looks; dropped'))).toHaveLength(2);
    // A look the island draws nothing for (the bridge, drawn with the chain) is never planted from a save.
    expect(parse({ bridge: 'plank' }).planted.size).toBe(0);
  });

  it('a JSON "__proto__" key is a plain key, never a planting', () => {
    const { planted } = parse(JSON.parse('{"__proto__": {"path": "gravel"}, "constructor": "x"}'));
    expect(planted.size).toBe(0);
  });

  it('keeps a planting whatever chapters are open (it was paid for), and drops one built on a spot that is not planted', () => {
    expect([...parse({ path: 'flagstones', 'tree-4': 'round' }).planted.keys()]).toEqual(['path', 'tree-4']);
    // The waterfall pours from the pool; without the pool it goes too.
    const falls = parse({ waterfall: 'falls' });
    expect(falls.planted.size).toBe(0);
    expect(falls.problems).toContain("planted.waterfall: built on a spot that isn't planted; dropped");
    expect(parse({ pool: 'lily', waterfall: 'falls' }).planted.has('waterfall')).toBe(true);
  });

  it('suggests one spot to glow: a restore spot first, then the cheapest the coins cover (B3)', () => {
    const spot = (id: string) => ROSE_BED.find((s) => s.id === id)!;
    const [path, tree, bed, pool] = [spot('path'), spot('tree-1'), spot('bed-1'), spot('pool')];
    expect(suggestedSpot([tree, bed, path], 500)).toBe(path); // restore before grow, though not the first listed
    expect(suggestedSpot([tree, bed, pool], 500)).toBe(pool); // restore, though dearer than both
    expect(suggestedSpot([tree, bed, pool], pool.price - 1)).toBe(tree); // the pool not covered: the cheapest grow
    expect(suggestedSpot([tree, bed], tree.price - 1)).toBeUndefined();
  });

  it('lists the open spots cheapest first, leaving out planted, closed and unsupported ones', () => {
    const open = openSpots(new Map([['path', 'gravel']]), ROSE_BED_ISLAND, ROSE_BED, upTo(2));
    const ids = open.map((s) => s.id);
    expect(ids).not.toContain('path');
    expect(ids).not.toContain('lamps'); // chapter 3
    expect(ids).toContain('gateway'); // built on the path, which is planted
    expect(open.map((s) => s.price)).toEqual([...open.map((s) => s.price)].sort((a, b) => a - b));
    expect(openSpots(new Map(), ROSE_BED_ISLAND, ROSE_BED, upTo(2)).map((s) => s.id)).not.toContain('gateway');
  });

  it('never offers a spot whose looks draw nothing, and every Rose Bed spot now draws', () => {
    // With everything a spot is built on planted, only the spots that draw nothing are left out.
    const everything = new Map(ROSE_BED_ISLAND.spots.map((s) => [s.id, s.looks[0]!.id]));
    for (const spot of ROSE_BED_ISLAND.spots) {
      const rest = new Map([...everything].filter(([id]) => id !== spot.id));
      expect(openSpots(rest, ROSE_BED_ISLAND, ROSE_BED, all).some((s) => s.id === spot.id)).toBe(spot.looks.some(draws));
    }
    const ids = openSpots(new Map(), ROSE_BED_ISLAND, ROSE_BED, all).map((s) => s.id);
    expect(ids).toContain('pots');
    expect(ROSE_BED_ISLAND.spots.filter((s) => !s.looks.some(draws)).map((s) => s.id)).toEqual([]);
    expect(openSpots(new Map([['path', 'gravel']]), ROSE_BED_ISLAND, ROSE_BED, all).map((s) => s.id)).toContain('bridge');
    expect(ids).toContain('path');
  });

  it('opens chapter k\'s spots once the first k − 1 chapters are finished', () => {
    const chapters = [['a', 'b'], ['c'], ['d']];
    const at = (solved: string[]) => [1, 2, 3, 4, 5].filter((k) => openByChapters(chapters, new Set(solved))({ chapter: k } as Spot));
    expect(at([])).toEqual([1]);
    expect(at(['a'])).toEqual([1]);
    expect(at(['a', 'b'])).toEqual([1, 2]);
    // A later chapter finished out of order opens nothing past the first gap.
    expect(at(['a', 'b', 'd'])).toEqual([1, 2]);
    expect(at(['a', 'b', 'c', 'd'])).toEqual([1, 2, 3, 4]);
  });
});
