// Every tuning number, name and colour in one place. The playfield is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below depends on screen size.
// WHEN THE MOUNTAIN CALLS — an original ASCII roguelike. No libraries, no network.

export const FIELD = { width: 1280, height: 720 };

// One region's map, in tiles. 56 wide x 26 high fits the map pane at 15x20 px cells.
export const MAP = { cols: 56, rows: 26 };
export const REGIONS = 9;

export const PLAYER = {
  maxHp: 20,
  baseDamage: 3,
  sightBase: 4,
  sightTorch: 7,
  sightBlizzard: -1,
};

// Region names, in crossing order. The ninth is always the objective region.
export const REGION_NAMES = [
  'The Low Trail',
  'The Old Shrine',
  'The Frozen Falls',
  'The Goat Track',
  'The Hollow Pines',
  'The Dark Stair',
  'The Cursed Shelf',
  'The High Wind',
  'The Ninth Reach',
];

export const QUESTS = {
  relic: {
    key: 'relic',
    name: 'Recover the Relic',
    short: 'RELIC',
    objective: 'Find the Sky-Relic in the Ninth Reach and carry it back to the Low Trail.',
    gate: 'rope',
    gateText: 'a chasm blocks the way — carry ROPE to cross it',
    foe: null,
  },
  curse: {
    key: 'curse',
    name: 'Break the Curse',
    short: 'CURSE',
    objective: 'Reach the shrine in the Ninth Reach and break the curse upon the pass.',
    gate: 'charm',
    gateText: 'cursed ground guards the shrine — carry a WARD CHARM to stand on it',
    foe: null,
  },
  beast: {
    key: 'beast',
    name: 'Drive Out the Beast',
    short: 'BEAST',
    objective: 'Slay the Pale Beast in the Ninth Reach, then walk the pass home.',
    gate: 'picks',
    gateText: 'a rockfall seals the beast’s lair — carry CLIMBING PICKS to clear it',
    foe: 'beast',
  },
};

// Foes. damage is what they deal on a hit; hp is what they take; speed 1 = every turn,
// 2 = every other turn. sense is how far they notice the adventurer.
export const FOES = {
  wolf: { glyph: 'w', name: 'grey wolf', hp: 5, damage: 1, speed: 2, sense: 4, score: 25, color: '#b8a88a' },
  bat: { glyph: 'b', name: 'cave bat', hp: 3, damage: 1, speed: 1, sense: 4, score: 15, color: '#9a8fc0' },
  wraith: { glyph: 'W', name: 'pale wraith', hp: 8, damage: 2, speed: 2, sense: 5, score: 40, color: '#7fd4d4' },
  troll: { glyph: 'T', name: 'stone troll', hp: 14, damage: 3, speed: 2, sense: 4, score: 60, color: '#8fae7a' },
  beast: { glyph: 'B', name: 'Pale Beast', hp: 10, damage: 3, speed: 1, sense: 9, score: 200, color: '#e8b13c' },
};

// Gear. glyph is what a pickup looks like on the map; gate names what it opens.
export const GEAR = {
  torch: { glyph: '*', name: 'Torch', blurb: 'light in the dark (sight 7)' },
  rope: { glyph: '=', name: 'Rope', blurb: 'cross chasms' },
  picks: { glyph: '^', name: 'Climbing Picks', blurb: 'clear rockfall (1 each)' },
  ration: { glyph: '%', name: 'Ration', blurb: 'eat to heal 6 (U)' },
  charm: { glyph: '&', name: 'Ward Charm', blurb: 'stand on cursed ground' },
  blade: { glyph: '/', name: 'Keen Blade', blurb: '+2 damage' },
};

// Tiles.
export const TILE = {
  wall: '#', floor: '.', gateDown: '>', gateUp: '<', chasm: '~', rockfall: 'X',
  cursed: '%', rubble: ':', shrine: 'Y', relic: '$',
};

export const PALETTE = {
  backdrop: '#0d0f14',
  panel: '#151923',
  panelEdge: '#2a3040',
  text: '#e8e4d8',
  muted: '#8b93a3',
  dim: '#4a5060',
  header: '#e8b13c',
  quest: '#7fd4d4',
  clue: '#c9a86a',
  hp: '#e5534b',
  hpBack: '#33201f',
  player: '#ffd94d',
  wall: '#5a6274',
  floor: '#232838',
  floorLit: '#2e3448',
  gate: '#7fd4d4',
  chasm: '#3d6a8a',
  rockfall: '#8a6a3d',
  cursed: '#7a4a8a',
  rubble: '#6a5a3d',
  shrine: '#e8b13c',
  relic: '#ffd94d',
  changed: '#e5534b',
  foe: '#e5534b',
  choice: '#ffd94d',
  banner: '#e5534b',
};

export const FONT = '"IBM Plex Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace';
export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'mountain-calls.best';
