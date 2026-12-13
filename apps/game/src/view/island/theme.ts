/**
 * A world's palette as token names (`--ff-world-<world>-<key>` in theme.css), grouped the way the
 * prototype's THEMES are (`art/island/geo2.py`): pairs are lit and shaded.
 */

import type { World, WorldKey } from '../tokens.ts';
import type { Token } from './paint.ts';

export interface Theme {
  readonly sky: readonly [Token, Token, Token];
  readonly line: Token;
  readonly grass: readonly [Token, Token];
  readonly cap: readonly [Token, Token];
  readonly side: readonly [Token, Token];
  readonly path: Token;
  readonly kerb: readonly [Token, Token];
  readonly soil: Token;
  readonly water: Token;
  readonly leaf: readonly [Token, Token];
  readonly bloom: readonly [Token, Token, Token];
  readonly arch: Token;
  /** The plinth's four layers, top to bottom, each [left face, right face]. */
  readonly plinth: readonly (readonly [Token, Token])[];
}

export function worldTheme(world: World): Theme {
  const w = (k: WorldKey): Token => `world-${world}-${k}`;
  return {
    sky: [w('sky-top'), w('sky-mid'), w('sky-low')],
    line: w('line'),
    grass: [w('grass'), w('grass-alt')],
    cap: [w('cap'), w('cap-lo')],
    side: [w('side'), w('side-lo')],
    path: w('path'),
    kerb: [w('kerb'), w('kerb-lo')],
    soil: w('soil'),
    water: w('water'),
    leaf: [w('leaf'), w('leaf-lo')],
    bloom: [w('bloom-1'), w('bloom-2'), w('bloom-3')],
    arch: w('arch'),
    plinth: [[w('plinth-1'), w('plinth-1-lo')], [w('plinth-2'), w('plinth-2-lo')], [w('plinth-3'), w('plinth-3-lo')], [w('plinth-4'), w('plinth-4-lo')]],
  };
}
