// The game's rules and state, with no drawing and no browser in it: nine seeded regions,
// the adventurer, foes, gear, the quest, stance combat, and the pass that changes on the
// way back. step() advances one turn and returns what happened as bit flags, so the caller
// can react without the world knowing about screens or sound.
import { FOES, GEAR, MAP, PALETTE, PLAYER, QUESTS, REGION_NAMES, REGIONS, TILE } from './config.js';
import { createRandom, int, pick } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;      // the adventurer was hit
export const EVENT_KILL = 2;     // a foe died
export const EVENT_PICKUP = 4;   // gear picked up
export const EVENT_GATE = 8;     // changed region
export const EVENT_OBJECTIVE = 16; // quest objective done
export const EVENT_STIR = 32;    // the pass changed
export const EVENT_WIN = 64;     // walked home with the quest done
export const EVENT_OVER = 128;   // death ends the run
export const EVENT_ENGAGE = 256; // an encounter opened a choice
export const EVENT_BLOCKED = 512; // tried to cross something without the gear

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

function key(x, y) { return x + ',' + y; }

export function createWorld(seed) {
  const random = createRandom(seed);
  const questKey = pick(random, ['relic', 'curse', 'beast']);
  const quest = QUESTS[questKey];

  // ---- map generation: rooms joined by L corridors, one region at a time ----
  function genRegion(index) {
    const cols = MAP.cols, rows = MAP.rows;
    const tiles = [];
    for (let y = 0; y < rows; y += 1) {
      tiles.push(new Array(cols).fill(TILE.wall));
    }
    const rooms = [];
    const roomCount = int(random, 6, 8);
    for (let i = 0; i < roomCount; i += 1) {
      const w = int(random, 5, 11), h = int(random, 4, 7);
      const x = int(random, 1, cols - w - 2), y = int(random, 1, rows - h - 2);
      for (let ry = y; ry < y + h; ry += 1) {
        for (let rx = x; rx < x + w; rx += 1) tiles[ry][rx] = TILE.floor;
      }
      rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) });
    }
    // Corridors join each room to the next, so the region is always connected.
    for (let i = 1; i < rooms.length; i += 1) {
      let x = rooms[i - 1].cx, y = rooms[i - 1].cy;
      const tx = rooms[i].cx, ty = rooms[i].cy;
      while (x !== tx) { tiles[y][x] = TILE.floor; x += Math.sign(tx - x); }
      while (y !== ty) { tiles[y][x] = TILE.floor; y += Math.sign(ty - y); }
      tiles[y][x] = TILE.floor;
    }
    return { tiles, rooms, foes: [], items: [], changed: new Set(), dark: index >= 5 };
  }

  function carve(region, x, y, tile) {
    if (x > 0 && y > 0 && x < MAP.cols - 1 && y < MAP.rows - 1) region.tiles[y][x] = tile;
  }

  function floorTiles(region) {
    const out = [];
    for (let y = 1; y < MAP.rows - 1; y += 1) {
      for (let x = 1; x < MAP.cols - 1; x += 1) {
        if (region.tiles[y][x] === TILE.floor) out.push({ x, y });
      }
    }
    return out;
  }

  function randomFloor(region) {
    const floors = floorTiles(region);
    return floors.length ? pick(random, floors) : { x: 2, y: 2 };
  }

  const regions = [];
  for (let i = 0; i < REGIONS; i += 1) regions.push(genRegion(i));

  // Gates: region n (1-based) has '<' back and '>' onward, except the ends. The gates
  // sit in the first and last rooms so the chain is always walkable — and the onward
  // gate sits in the room FARTHEST from the entry, so every region is a crossing,
  // never a two-step corridor. Region 1 also holds the trailhead '<': the way out
  // once the quest is done.
  for (let i = 0; i < REGIONS; i += 1) {
    const r = regions[i];
    if (i === 0) {
      const room = r.rooms[0];
      carve(r, room.cx, room.cy, TILE.gateUp);
      r.gateUp = { x: room.cx, y: room.cy };
    }
    if (i > 0) {
      const room = r.rooms[0];
      carve(r, room.cx, room.cy, TILE.gateUp);
      r.gateUp = { x: room.cx, y: room.cy };
    }
    if (i < REGIONS - 1) {
      let far = r.rooms[r.rooms.length - 1];
      let farD = -1;
      for (const room of r.rooms) {
        const d = Math.max(Math.abs(room.cx - r.rooms[0].cx), Math.abs(room.cy - r.rooms[0].cy));
        if (d > farD) { farD = d; far = room; }
      }
      carve(r, far.cx, far.cy, TILE.gateDown);
      r.gateDown = { x: far.cx, y: far.cy };
    }
  }

  // The quest's gate: the objective is ringed on all eight sides by the danger the clue
  // names, so the clue is always true — the corridor in is cut by the ring, and only the
  // gear it names lets the adventurer through.
  const last = regions[REGIONS - 1];
  const objRoom = last.rooms[last.rooms.length - 1];
  const obj = { x: objRoom.cx, y: objRoom.cy };
  function ring(x, y, tile) {
    for (const [dx, dy] of DIRS) carve(last, x + dx, y + dy, tile);
  }
  if (questKey === 'relic') {
    ring(obj.x, obj.y, TILE.chasm);
    carve(last, obj.x, obj.y, TILE.relic);
    last.objective = { x: obj.x, y: obj.y, kind: 'relic' };
  } else if (questKey === 'curse') {
    ring(obj.x, obj.y, TILE.cursed);
    carve(last, obj.x, obj.y, TILE.shrine);
    last.objective = { x: obj.x, y: obj.y, kind: 'shrine' };
  } else {
    ring(obj.x, obj.y, TILE.rockfall);
    last.objective = { x: obj.x, y: obj.y, kind: 'beast' };
  }
  // A floor tile with at least three open neighbours is a room tile, never the only link
  // of a corridor: dangers placed here can always be walked around, never a soft-lock.
  function roomyTile(region) {
    const floors = floorTiles(region).filter((p) => {
      let n = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (region.tiles[p.y + dy][p.x + dx] === TILE.floor) n += 1;
      }
      return n >= 3;
    });
    return floors.length ? pick(random, floors) : null;
  }
  // Some cursed patches in the late regions, and a few chasms and rockfalls elsewhere.
  for (let i = 6; i < REGIONS; i += 1) {
    for (let n = 0; n < 6; n += 1) {
      const p = roomyTile(regions[i]);
      if (p) carve(regions[i], p.x, p.y, TILE.cursed);
    }
  }
  for (let i = 1; i < REGIONS - 1; i += 1) {
    const p = roomyTile(regions[i]);
    if (p) carve(regions[i], p.x, p.y, pick(random, [TILE.chasm, TILE.rockfall, TILE.chasm]));
  }

  // ---- foes ----
  function foeKindFor(regionIndex) {
    const roll = random();
    if (regionIndex >= 7) return roll < 0.45 ? 'troll' : roll < 0.8 ? 'wraith' : 'wolf';
    if (regionIndex >= 4) return roll < 0.5 ? 'wraith' : roll < 0.8 ? 'wolf' : 'bat';
    return roll < 0.55 ? 'wolf' : 'bat';
  }
  function spawnFoe(region, kind, x, y) {
    const def = FOES[kind];
    const foe = { kind, glyph: def.glyph, name: def.name, hp: def.hp, maxHp: def.hp,
      damage: def.damage, speed: def.speed, sense: def.sense, score: def.score,
      color: def.color, x, y, cool: 0, stirred: false };
    region.foes.push(foe);
    return foe;
  }
  for (let i = 0; i < REGIONS; i += 1) {
    const count = 1 + Math.floor(i / 3);
    for (let n = 0; n < count; n += 1) {
      const p = randomFloor(regions[i]);
      if (regions[i].tiles[p.y][p.x] !== TILE.floor) continue;
      spawnFoe(regions[i], foeKindFor(i), p.x, p.y);
    }
  }
  // The beast waits in region 9 when the quest names it, ringed by its rockfall lair.
  if (questKey === 'beast') {
    spawnFoe(last, 'beast', obj.x, obj.y);
  }

  // ---- gear ----
  // Guaranteed early: torch in region 1, rope by region 2, picks by region 3, a ward
  // charm by region 6, a keen blade by region 7. Each one is placed in its region's
  // gate room, so any adventurer walking to the next region passes it by — the quest
  // can never strand for want of the gear its clue names.
  function placeGear(regionIndex, kind) {
    const r = regions[regionIndex];
    const p = randomFloor(r);
    r.items.push({ kind, glyph: GEAR[kind].glyph, x: p.x, y: p.y });
  }
  function placeGearNearGate(regionIndex, kind) {
    const r = regions[regionIndex];
    // The room holding this region's onward gate (or the last room, where there is none).
    let room = r.rooms[r.rooms.length - 1];
    if (r.gateDown) {
      const found = r.rooms.find((rm) => rm.cx === r.gateDown.x && rm.cy === r.gateDown.y);
      if (found) room = found;
    }
    for (let tries = 0; tries < 12; tries += 1) {
      const x = int(random, room.x, room.x + room.w - 1);
      const y = int(random, room.y, room.y + room.h - 1);
      if (r.tiles[y][x] === TILE.floor) {
        r.items.push({ kind, glyph: GEAR[kind].glyph, x, y });
        return;
      }
    }
    placeGear(regionIndex, kind);
  }
  placeGearNearGate(0, 'torch');
  placeGearNearGate(int(random, 0, 1), 'rope');
  placeGearNearGate(int(random, 1, 2), 'picks');
  placeGearNearGate(int(random, 4, 5), 'charm');
  placeGearNearGate(int(random, 5, 6), 'blade');
  for (let i = 0; i < REGIONS; i += 1) {
    placeGear(i, 'ration');
    if (random() < 0.6) placeGear(i, pick(random, ['ration', 'picks', 'torch']));
  }

  // ---- state ----
  const startRoom = regions[0].rooms[0];
  const player = { x: startRoom.cx, y: startRoom.cy, hp: PLAYER.maxHp, maxHp: PLAYER.maxHp,
    gear: { torch: 0, rope: 0, picks: 0, ration: 0, charm: 0, blade: 0 },
    guarded: false, lured: null };
  // The adventurer starts with a torch in hand: the dark is the mountain's, not the player's.
  player.gear.torch = 1;

  const clue = 'CLUE: ' + quest.name + ' — the goal waits in the Ninth Reach, and ' + quest.gateText + '.';
  const state = {
    seed, quest, clue, regions, player,
    region: 0, turns: 0, score: 0, kills: 0,
    objectiveDone: false, stirred: false, over: false, won: false,
    deathCause: '', engaged: null, log: [],
    highGround: false,
  };

  function log(msg) {
    state.log.push(msg);
    if (state.log.length > 6) state.log.shift();
  }

  function tileAt(region, x, y) {
    if (x < 0 || y < 0 || x >= MAP.cols || y >= MAP.rows) return TILE.wall;
    return region.tiles[y][x];
  }

  function foeAt(region, x, y) {
    for (const f of region.foes) if (f.x === x && f.y === y && f.hp > 0) return f;
    return null;
  }

  function itemAt(region, x, y) {
    return region.items.find((it) => it.x === x && it.y === y) || null;
  }

  function dist(ax, ay, bx, by) { return Math.max(Math.abs(ax - bx), Math.abs(ay - by)); }

  function sightRadius() {
    let r = player.gear.torch > 0 ? PLAYER.sightTorch : PLAYER.sightBase;
    if (state.stirred) r += PLAYER.sightBlizzard;
    return Math.max(2, r);
  }

  function canEnter(region, x, y) {
    const t = tileAt(region, x, y);
    if (t === TILE.wall) return { ok: false, why: 'stone' };
    if (t === TILE.chasm && player.gear.rope < 1) return { ok: false, why: 'chasm' };
    if (t === TILE.rockfall && player.gear.picks < 1) return { ok: false, why: 'rockfall' };
    if (t === TILE.cursed && player.gear.charm < 1) return { ok: false, why: 'cursed' };
    return { ok: true, tile: t };
  }

  function movePlayer(dx, dy) {
    const region = regions[state.region];
    const nx = player.x + dx, ny = player.y + dy;
    const foe = foeAt(region, nx, ny);
    if (foe) {
      state.engaged = foe;
      log('A ' + foe.name + ' bars the way — choose: [A]ttack [G]uard [L]ure [R]etreat.');
      return EVENT_ENGAGE;
    }
    const check = canEnter(region, nx, ny);
    if (!check.ok) {
      if (check.why === 'chasm') log('A chasm yawns ahead — you need ROPE (=) to cross.');
      else if (check.why === 'rockfall') log('Rockfall blocks the way — you need CLIMBING PICKS (^).');
      else if (check.why === 'cursed') log('Cursed ground burns cold — you need a WARD CHARM (&).');
      return EVENT_BLOCKED;
    }
    const tile = check.tile;
    if (tile === TILE.rockfall) {
      player.gear.picks -= 1;
      region.tiles[ny][nx] = TILE.floor;
      log('You clear the rockfall with a pick. Picks left: ' + player.gear.picks + '.');
    }
    player.x = nx; player.y = ny;
    // High ground: standing on a room's edge tile beside a wall fights better.
    state.highGround = tileAt(region, nx, ny - 1) === TILE.wall;
    return EVENT_NONE;
  }

  function pickup() {
    const region = regions[state.region];
    const item = itemAt(region, player.x, player.y);
    if (!item) return EVENT_NONE;
    region.items = region.items.filter((it) => it !== item);
    if (item.kind === 'ration') {
      player.gear.ration += 1;
      log('Picked up a RATION (%). Press U to eat one and heal 6.');
    } else {
      player.gear[item.kind] += 1;
      log('Picked up ' + GEAR[item.kind].name.toUpperCase() + ' (' + item.glyph + ') — ' + GEAR[item.kind].blurb + '.');
    }
    return EVENT_PICKUP;
  }

  function gateStep() {
    const region = regions[state.region];
    const t = tileAt(region, player.x, player.y);
    if (t === TILE.gateDown && state.region < REGIONS - 1) {
      state.region += 1;
      const next = regions[state.region];
      player.x = next.gateUp.x; player.y = next.gateUp.y;
      state.engaged = null;
      player.hp = Math.min(player.maxHp, player.hp + 2); // catching your breath at the gate
      log('You climb into ' + REGION_NAMES[state.region] + ' — region ' + (state.region + 1) + ' of 9. (+2 HP, breath caught.)');
      return EVENT_GATE;
    }
    if (t === TILE.gateUp && state.region > 0) {
      state.region -= 1;
      const prev = regions[state.region];
      player.x = prev.gateDown.x; player.y = prev.gateDown.y;
      state.engaged = null;
      player.hp = Math.min(player.maxHp, player.hp + 2);
      log('You descend back into ' + REGION_NAMES[state.region] + ' — region ' + (state.region + 1) + ' of 9. (+2 HP, breath caught.)');
      return EVENT_GATE;
    }
    if (t === TILE.gateUp && state.region === 0 && state.objectiveDone) {
      state.won = true;
      state.over = true;
      state.score += 500;
      log('You walk out of the pass, quest done. The mountain lets you go — this time.');
      return EVENT_WIN;
    }
    return EVENT_NONE;
  }

  function checkObjective() {
    const region = regions[state.region];
    const o = region.objective;
    if (!o || state.objectiveDone || state.region !== REGIONS - 1) return EVENT_NONE;
    if (player.x === o.x && player.y === o.y) {
      if (o.kind === 'relic') {
        region.tiles[o.y][o.x] = TILE.floor;
        state.objectiveDone = true;
        state.score += 300;
        log('You lift the SKY-RELIC from the stone. Now walk the pass home — it will not stay quiet.');
        return EVENT_OBJECTIVE;
      }
      if (o.kind === 'shrine') {
        state.objectiveDone = true;
        state.score += 300;
        log('The shrine flares and the curse breaks like ice. Now walk the pass home.');
        return EVENT_OBJECTIVE;
      }
    }
    if (o.kind === 'beast') {
      const beast = region.foes.find((f) => f.kind === 'beast');
      if (beast && beast.hp <= 0) {
        state.objectiveDone = true;
        state.score += 300;
        log('The Pale Beast falls. Silence rolls down the pass. Now walk home.');
        return EVENT_OBJECTIVE;
      }
    }
    return EVENT_NONE;
  }

  // ---- the pass changes on the way back ----
  function stir() {
    if (state.stirred) return EVENT_NONE;
    state.stirred = true;
    for (let i = 0; i < REGIONS; i += 1) {
      const r = regions[i];
      // Rockfalls block old corridors — only on room tiles, so no corridor is ever cut
      // in two and the pass stays walkable.
      const floors = floorTiles(r).filter((p) => {
        if (p.x === player.x && p.y === player.y && i === state.region) return false;
        let n = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (r.tiles[p.y + dy][p.x + dx] === TILE.floor) n += 1;
        }
        return n >= 3;
      });
      for (let n = 0; n < 4 && floors.length; n += 1) {
        const p = pick(random, floors);
        if (r.tiles[p.y][p.x] === TILE.floor) {
          r.tiles[p.y][p.x] = TILE.rockfall;
          r.changed.add(key(p.x, p.y));
        }
      }
      // …and rubble-choked shortcuts open where the wall gave way.
      for (let n = 0; n < 3; n += 1) {
        const x = int(random, 2, MAP.cols - 3), y = int(random, 2, MAP.rows - 3);
        if (r.tiles[y][x] === TILE.wall) {
          r.tiles[y][x] = TILE.rubble;
          r.changed.add(key(x, y));
        }
      }
      // The stirred dead walk again, harder than before.
      for (let n = 0; n < 2; n += 1) {
        const p = randomFloor(r);
        if (r.tiles[p.y][p.x] !== TILE.floor || foeAt(r, p.x, p.y)) continue;
        const f = spawnFoe(r, foeKindFor(i), p.x, p.y);
        f.hp += 3; f.maxHp += 3; f.damage += 1; f.stirred = true;
      }
    }
    log('THE MOUNTAIN STIRS — rockfalls block the old way, new gaps open, the dead walk again.');
    return EVENT_STIR;
  }

  // ---- combat: the ordinary encounter's choice ----
  function playerDamage() {
    let d = PLAYER.baseDamage;
    if (player.gear.blade > 0) d += 2;
    if (state.highGround) d += 1;
    if (player.guarded) d += 2; // a guarded fighter strikes back harder
    return d;
  }

  function resolveChoice(choice) {
    const foe = state.engaged;
    if (!foe || foe.hp <= 0) { state.engaged = null; return EVENT_NONE; }
    let events = EVENT_NONE;
    const adjacent = dist(player.x, player.y, foe.x, foe.y) === 1;
    if (choice === 'strike') {
      const d = playerDamage();
      foe.hp -= d;
      player.guarded = false;
      log('You strike the ' + foe.name + ' for ' + d + '.');
      if (foe.hp <= 0) {
        state.kills += 1; state.score += foe.score;
        player.hp = Math.min(player.maxHp, player.hp + 1); // a kill steadies the heart
        log('The ' + foe.name + ' falls. +' + foe.score + ' score, +1 HP.');
        state.engaged = null;
        events |= EVENT_KILL;
        if (foe.kind === 'beast') events |= checkObjective();
      } else {
        events |= foeAttacks(foe);
      }
    } else if (choice === 'guard') {
      player.guarded = true;
      log('You raise your guard — the next blow will glance off, your next strike will bite.');
      events |= foeAttacks(foe, 0.5);
    } else if (choice === 'lure') {
      // The foe lunges and overextends: its blow this turn misses, but it will strike
      // harder next turn (+1). A lure already spent cannot be spent again — the foe
      // is watching for it, and strikes with the bonus instead.
      if (foe.lured) {
        log('The ' + foe.name + ' is watching for the trick — it strikes now, harder.');
        events |= foeAttacks(foe);
      } else {
        foe.lured = true;
        log('You step back and beckon — the ' + foe.name + ' lunges past, off balance. Its next blow will be harder (+1).');
      }
    } else if (choice === 'retreat') {
      state.engaged = null;
      player.guarded = false;
      // Step back to the tile farthest from the foe, if it is free.
      let bx = player.x, by = player.y, best = -1;
      for (const [dx, dy] of DIRS) {
        const nx = player.x + dx, ny = player.y + dy;
        if (foeAt(regions[state.region], nx, ny) || !canEnter(regions[state.region], nx, ny).ok) continue;
        const d = dist(nx, ny, foe.x, foe.y);
        if (d > best) { best = d; bx = nx; by = ny; }
      }
      if (best > 0) { player.x = bx; player.y = by; log('You give ground, watching the ' + foe.name + '.'); }
      else log('No room to retreat — you hold your ground.');
      events |= foeAttacks(foe, 0.5);
    }
    return events;
  }

  function foeAttacks(foe, factor = 1) {
    if (foe.hp <= 0) return EVENT_NONE;
    let d = Math.max(0, Math.round(foe.damage * factor));
    if (foe.lured) {
      // A lured foe strikes harder once it recovers, then its balance returns.
      foe.lured = false;
      d += 1;
    }
    if (player.guarded && factor === 1) d = Math.max(0, d - 1);
    if (d > 0) {
      player.hp -= d;
      log('The ' + foe.name + ' hits you for ' + d + ' (HP ' + Math.max(0, player.hp) + '/' + player.maxHp + ').');
      if (player.hp <= 0) {
        state.over = true;
        state.deathCause = 'Slain by a ' + foe.name + ' in ' + REGION_NAMES[state.region] + '.';
        log('You fall. The mountain keeps its dead.');
        return EVENT_HIT | EVENT_OVER;
      }
      return EVENT_HIT;
    }
    log('The ' + foe.name + '’s blow glances off your guard.');
    return EVENT_NONE;
  }

  // ---- foes take their turn ----
  function foesAct() {
    const region = regions[state.region];
    let events = EVENT_NONE;
    for (const foe of region.foes) {
      if (foe.hp <= 0 || state.over) continue;
      if (foe.cool > 0) { foe.cool -= 1; continue; }
      if (foe.speed === 2) { foe.cool = 1; }
      const d = dist(foe.x, foe.y, player.x, player.y);
      if (d > foe.sense) continue;
      if (d === 1) {
        if (state.engaged === foe) continue; // the choice already resolved this foe
        events |= foeAttacks(foe);
        if (state.over) break;
        continue;
      }
      // Step toward the adventurer, preferring the axis that closes the gap, never
      // through walls, chasms or other foes. A foe in a choke point can only come one at a time.
      const dx = Math.sign(player.x - foe.x), dy = Math.sign(player.y - foe.y);
      const tries = Math.abs(player.x - foe.x) >= Math.abs(player.y - foe.y)
        ? [[dx, 0], [0, dy], [dx, dy], [0, -dy], [-dx, 0]]
        : [[0, dy], [dx, 0], [dx, dy], [-dx, 0], [0, -dy]];
      for (const [mx, my] of tries) {
        const nx = foe.x + mx, ny = foe.y + my;
        if (mx === 0 && my === 0) continue;
        const t = tileAt(region, nx, ny);
        if (t === TILE.wall || t === TILE.chasm || t === TILE.rockfall) continue;
        if (foeAt(region, nx, ny)) continue;
        if (nx === player.x && ny === player.y) continue;
        foe.x = nx; foe.y = ny;
        break;
      }
    }
    return events;
  }

  function endTurn(events) {
    state.turns += 1;
    // Cursed ground without a charm saps the unwary.
    const region = regions[state.region];
    if (tileAt(region, player.x, player.y) === TILE.cursed && player.gear.charm < 1 && state.turns % 3 === 0) {
      player.hp -= 1;
      log('The cursed ground saps you (-1 HP).');
      if (player.hp <= 0) {
        state.over = true;
        state.deathCause = 'The curse of the pass took you in ' + REGION_NAMES[state.region] + '.';
        return events | EVENT_OVER;
      }
    }
    return events;
  }

  // ---- public step ----
  // action: { move:[dx,dy] } | { choice:'strike'|'guard'|'lure'|'retreat' } |
  //         { use:'ration' } | { wait:true }
  function step(action) {
    if (state.over) return EVENT_NONE;
    let events = EVENT_NONE;
    if (action.choice) {
      events |= resolveChoice(action.choice);
      if (state.objectiveDone && !state.stirred) events |= stir();
      if (!state.over) events |= foesAct();
      return endTurn(events);
    }
    if (action.move && state.engaged) {
      // Engaged means the choice is owed: walking away free would make the encounter
      // meaningless, so the move is refused until the player chooses.
      log('You are engaged with the ' + state.engaged.name + ' — choose: [A]ttack [G]uard [L]ure [R]etreat.');
      return EVENT_ENGAGE;
    }
    if (action.use === 'ration') {
      if (player.gear.ration > 0 && player.hp < player.maxHp) {
        player.gear.ration -= 1;
        player.hp = Math.min(player.maxHp, player.hp + 6);
        log('You eat a ration (+6 HP, now ' + player.hp + '/' + player.maxHp + ').');
        // Eating in front of an engaged foe costs you: it strikes while you chew.
        if (state.engaged && state.engaged.hp > 0) events |= foeAttacks(state.engaged);
      } else if (player.gear.ration < 1) log('No rations left.');
      else log('Already at full health.');
      events |= foesAct();
      return endTurn(events);
    }
    if (action.move) {
      events |= movePlayer(action.move[0], action.move[1]);
      if (events & EVENT_ENGAGE) return endTurn(events); // the choice waits for a key
      if (events & EVENT_BLOCKED) return events; // a refused step costs no turn
      events |= pickup();
      events |= gateStep();
      if (state.over) return endTurn(events);
      events |= checkObjective();
      if (state.objectiveDone && !state.stirred) events |= stir();
      if (!state.over) events |= foesAct();
      return endTurn(events);
    }
    // wait a turn
    events |= foesAct();
    return endTurn(events);
  }

  function reset(newSeed) {
    return createWorld(newSeed);
  }

  return {
    state, step, reset, sightRadius, tileAt, foeAt, itemAt, dist,
    canEnter: (x, y) => canEnter(regions[state.region], x, y).ok,
    log,
    // Exposed for the screenshot stager and tests.
    _regions: regions, _stir: stir, _checkObjective: checkObjective,
  };
}

// Breadth-first path over walkable tiles of one region (foes are treated as open by
// default: the walker engages them). `avoid` is a set of "x,y" keys treated as blocked,
// so the walker can steer around foes. Tiles the adventurer cannot cross without gear
// (chasm without rope, rockfall without picks, cursed ground without a charm) are
// blocked. Returns a list of [x,y] steps, or null.
export function findPath(world, regionIndex, from, to, avoid) {
  // Two passes: first with rockfall fully blocked (never spend a pick to shorten a
  // walk), then allowing only the goal's ring (the beast's lair is ringed by it).
  return findPathPass(world, regionIndex, from, to, avoid, false)
    ?? findPathPass(world, regionIndex, from, to, avoid, true);
}

function findPathPass(world, regionIndex, from, to, avoid, allowRing) {
  const region = world._regions[regionIndex];
  const gear = world.state.player.gear;
  const start = key(from.x, from.y), goal = key(to.x, to.y);
  const goalRing = new Set();
  for (const [dx, dy] of DIRS) goalRing.add(key(to.x + dx, to.y + dy));
  const prev = new Map([[start, null]]);
  const queue = [from];
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head];
    head += 1;
    if (key(cur.x, cur.y) === goal) {
      const path = [];
      let node = cur;
      while (node) { path.unshift([node.x, node.y]); node = prev.get(key(node.x, node.y)); }
      return path.slice(1);
    }
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      const k = key(nx, ny);
      if (prev.has(k)) continue;
      if (avoid && avoid.has(k)) continue;
      const t = world.tileAt(region, nx, ny);
      if (t === TILE.wall) continue;
      if (t === TILE.chasm && gear.rope < 1) continue;
      if (t === TILE.rockfall && !(allowRing && gear.picks > 0 && goalRing.has(k))) continue;
      if (t === TILE.cursed && gear.charm < 1) continue;
      prev.set(k, cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}
