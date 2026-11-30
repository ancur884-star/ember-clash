// The match: rounds, the timer, hit resolution, projectiles, particles, hitstop
// and the KO slow-mo. The world owns both fighters and advances them one fixed
// step at a time; the renderer only paints what is here.

import { ARENAS, FIELD, FIGHTERS, FIGHTER, MOVES, PROJECTILE, ROUNDS_TO_WIN, ROUND_TIME, STEP } from './config.js';
import { createFighter, resetRound, separate, attackBox, bodyBox, isBlocking, updateFighter, ST_KO, ST_WIN } from './fighter.js';
import { range } from './random.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const INTRO_FRAMES = 78;
const ROUND_END_FRAMES = 110;
const SLOWMO_FRAMES = 55;

/** A fresh match. `mode` is '2p' (two humans) or 'cpu' (player 1 vs the AI). */
export function createWorld(random, mode) {
  const world = {
    random,
    mode,
    p1: null,
    p2: null,
    phase: PHASE_INTRO,
    phaseTime: 0,
    round: 1,
    timerFrames: ROUND_TIME * 60,
    projectiles: [],
    particles: [],
    numbers: [],
    hitstop: 0,
    slowmo: 0,
    shake: 0,
    events: [],
    roundWinner: null,
    matchWinner: null,
    time: 0,
    // The arena this match plays on (dusk rooftop or the night rain roof).
    arena: ARENAS[0],
    // Character select: each player's highlighted fighter and lock-in.
    select: { p1: 0, p2: 1, p1Locked: false, p2Locked: false },
    // Combo state per attacker: consecutive hits inside the window, and the
    // best combo each side has reached this match (for the play-test).
    combo: { p1: { count: 0, timer: 0 }, p2: { count: 0, timer: 0 } },
    comboMax: { p1: 0, p2: 0 },
    // Frames left on the super flash (the white-gold wash after a super).
    superFlash: 0,
  };
  world.p1 = createFighter(FIGHTERS[0], 380, 1);
  world.p2 = createFighter(FIGHTERS[1], 900, -1);
  return world;
}

/** Swap in the fighters the players picked on the select screen. */
export function assignFighters(world, def1, def2) {
  world.p1 = createFighter(def1, 380, 1);
  world.p2 = createFighter(def2, 900, -1);
}

/** Pick one of the two arenas at random for this match. */
export function pickArena(world) {
  world.arena = ARENAS[Math.floor(world.random() * ARENAS.length)];
}

/** Reset the whole match: round 1, no wins, fresh timer. */
export function resetMatch(world) {
  world.p1.roundWins = 0;
  world.p2.roundWins = 0;
  world.round = 1;
  world.matchWinner = null;
  world.roundWinner = null;
  startRound(world);
}

/** Set both fighters at their corners and open the round with its banner. */
export function startRound(world) {
  resetRound(world.p1, 380, 1);
  resetRound(world.p2, 900, -1);
  world.projectiles.length = 0;
  world.timerFrames = ROUND_TIME * 60;
  world.phase = PHASE_INTRO;
  world.phaseTime = 0;
  world.roundWinner = null;
  world.hitstop = 0;
  world.slowmo = 0;
  world.shake = 0;
  world.superFlash = 0;
  world.combo.p1.count = 0;
  world.combo.p1.timer = 0;
  world.combo.p2.count = 0;
  world.combo.p2.timer = 0;
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function spawnSparks(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = range(world.random, 0, Math.PI * 2);
    const v = range(world.random, speed * 0.4, speed);
    world.particles.push({
      kind: 'spark', x, y,
      vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 60,
      life: range(world.random, 10, 18), maxLife: 18, color,
      size: range(world.random, 2, 4),
    });
  }
}

function spawnDust(world, x, y, count) {
  for (let i = 0; i < count; i += 1) {
    world.particles.push({
      kind: 'dust', x: x + range(world.random, -18, 18), y: y - range(world.random, 0, 6),
      vx: range(world.random, -40, 40), vy: range(world.random, -70, -10),
      life: range(world.random, 18, 30), maxLife: 30, color: '#8d7fa8',
      size: range(world.random, 4, 9),
    });
  }
}

function spawnNumber(world, x, y, text, color) {
  world.numbers.push({ x, y, vy: -90, life: 34, maxLife: 34, text, color });
}

/** How many steps a combo stays alive between hits (60 at 60 Hz: a full
 * second, so a combo survives a step back or a super wind-up). */
const COMBO_WINDOW = 60;

/** Resolve one hit: block, damage, stun, knockback, meter, sparks, and the KO. */
function applyHit(world, attacker, defender, move, isProjectile, attackerKey) {
  const isSuper = move === MOVES.super;
  // The super breaks guard: blocking does nothing against it.
  const blocked = !isSuper && isBlocking(defender) && defender.onGround
    && Math.sign(defender.facing) === Math.sign(attacker.x - defender.x);
  const hx = defender.x + defender.facing * -20;
  const hy = defender.y - 120;
  if (blocked) {
    // A blocked hit breaks the attacker's combo: the defender got away.
    world.combo[attackerKey].count = 0;
    world.combo[attackerKey].timer = 0;
    defender.health = Math.max(1, defender.health - FIGHTER.blockChip);
    defender.blockstun = 7;
    defender.vx = defender.facing * -140;
    defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + 4);
    attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + 3);
    attacker.attackHit = true; // one attack connects once, blocked or not
    spawnSparks(world, hx, hy, '#7dd3fc', 6, 260);
    spawnNumber(world, hx, hy - 20, 'BLOCK', '#7dd3fc');
    world.events.push({ type: 'block' });
    world.hitstop = Math.max(world.hitstop, 2);
    return;
  }
  // Combo: consecutive hits inside the window, with +2 damage from 3 hits on.
  const combo = world.combo[attackerKey];
  combo.count += 1;
  combo.timer = COMBO_WINDOW;
  world.comboMax[attackerKey] = Math.max(world.comboMax[attackerKey], combo.count);
  const damage = Math.round(move.damage * attacker.def.power) + (combo.count >= 3 ? 2 : 0);
  defender.health -= damage;
  defender.hitstun = move.hitstun;
  defender.vx = defender.facing * -move.knockback;
  defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + 5);
  attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + move.meter);
  attacker.attackHit = true;
  world.hitstop = Math.max(world.hitstop, move.hitstop);
  world.shake = Math.max(world.shake, move.damage >= 10 ? 7 : 3);
  spawnSparks(world, hx, hy, '#ffd166', move.damage >= 10 ? 14 : 9, 420);
  spawnNumber(world, hx, hy - 20, String(damage), '#ffffff');
  world.events.push({ type: move.damage >= 10 ? 'heavyHit' : 'hit' });
  if (defender.health <= 0) {
    defender.health = 0;
    defender.state = ST_KO;
    defender.koTime = 0;
    defender.vx = defender.facing * -320;
    world.roundWinner = attacker;
    world.phase = PHASE_ROUND_END;
    world.phaseTime = 0;
    world.slowmo = SLOWMO_FRAMES;
    world.shake = 12;
    spawnSparks(world, defender.x, defender.y - 90, '#ff5a4e', 26, 520);
    world.particles.push({
      kind: 'ring', x: defender.x, y: defender.y - 80, vx: 0, vy: 0,
      life: 26, maxLife: 26, color: '#ffd166', size: 6,
    });
    world.events.push({ type: 'ko' });
  }
}

function resolveAttacks(world) {
  for (const [key, attacker, defender] of [['p1', world.p1, world.p2], ['p2', world.p2, world.p1]]) {
    const box = attackBox(attacker);
    if (!box || attacker.attackHit) continue;
    if (boxesOverlap(box, bodyBox(defender))) {
      applyHit(world, attacker, defender, MOVES[box.move], false, key);
    }
  }
}

function updateProjectiles(world) {
  for (let i = world.projectiles.length - 1; i >= 0; i -= 1) {
    const p = world.projectiles[i];
    p.x += p.vx * STEP;
    p.life -= STEP;
    p.trail = (p.trail ?? 0) + 1;
    if (p.trail % 2 === 0) {
      world.particles.push({
        kind: 'flame', x: p.x - Math.sign(p.vx) * 20, y: p.y + range(world.random, -8, 8),
        vx: -Math.sign(p.vx) * 30, vy: range(world.random, -40, -10),
        life: 16, maxLife: 16, color: p.color, size: range(world.random, 3, 6),
      });
    }
    const target = p.owner === world.p1 ? world.p2 : world.p1;
    const key = p.owner === world.p1 ? 'p1' : 'p2';
    const box = p.kind === 'super'
      ? { x: p.x - 46, y: p.y - 30, w: 92, h: 60 }
      : { x: p.x - PROJECTILE.width / 2, y: p.y - PROJECTILE.height / 2, w: PROJECTILE.width, h: PROJECTILE.height };
    if (boxesOverlap(box, bodyBox(target))) {
      applyHit(world, p.owner, target, p.kind === 'super' ? MOVES.super : MOVES.special, true, key);
      world.projectiles.splice(i, 1);
      continue;
    }
    if (p.life <= 0 || p.x < 20 || p.x > FIELD.width - 20) world.projectiles.splice(i, 1);
  }
}

function updateParticles(world) {
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= 1;
    if (p.kind === 'spark' || p.kind === 'flame') {
      p.vy += 420 / 60;
      p.x += p.vx / 60;
      p.y += p.vy / 60;
    } else if (p.kind === 'dust') {
      p.vy -= 20 / 60;
      p.x += p.vx / 60;
      p.y += p.vy / 60;
    } else if (p.kind === 'ring') {
      p.size += 14;
    }
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.numbers.length - 1; i >= 0; i -= 1) {
    const n = world.numbers[i];
    n.life -= 1;
    n.y += n.vy / 60;
    if (n.life <= 0) world.numbers.splice(i, 1);
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - 0.5);
}

/** One fixed step of the match. Inputs are { p1, p2 } player states. */
export function stepWorld(world, inputs) {
  world.time += 1;
  world.events.length = 0;

  // Hitstop freezes the fighters; particles keep falling.
  if (world.hitstop > 0) {
    world.hitstop -= 1;
    updateParticles(world);
    return;
  }

  // KO slow-mo: the world advances one step in three.
  if (world.slowmo > 0) {
    world.slowmo -= 1;
    updateParticles(world);
    if (world.slowmo % 3 !== 0) return;
  }

  world.phaseTime += 1;

  if (world.phase === PHASE_INTRO) {
    updateParticles(world);
    if (world.phaseTime >= INTRO_FRAMES) {
      world.phase = PHASE_FIGHT;
      world.phaseTime = 0;
      world.events.push({ type: 'fight' });
    }
    return;
  }

  if (world.phase === PHASE_ROUND_END) {
    updateParticles(world);
    updateFighter(world.p1, { left: false, right: false, jump: false, block: false, jab: false, kick: false, heavy: false, special: false }, world.p2, world.events);
    updateFighter(world.p2, { left: false, right: false, jump: false, block: false, jab: false, kick: false, heavy: false, special: false }, world.p1, world.events);
    if (world.phaseTime >= ROUND_END_FRAMES) {
      endRound(world);
    }
    return;
  }

  if (world.phase === PHASE_MATCH_END) {
    updateParticles(world);
    return;
  }

  // PHASE_FIGHT: the timer, the fighters, the hits.
  if (world.timerFrames > 0) {
    world.timerFrames -= 1;
    if (world.timerFrames === 0) {
      endRoundByTime(world);
      return;
    }
  }

  // Combo windows age out, and the super flash fades.
  for (const key of ['p1', 'p2']) {
    const c = world.combo[key];
    if (c.timer > 0) {
      c.timer -= 1;
      if (c.timer === 0) c.count = 0;
    }
  }
  if (world.superFlash > 0) world.superFlash -= 1;

  const ev1 = [];
  const ev2 = [];
  updateFighter(world.p1, inputs.p1, world.p2, ev1);
  updateFighter(world.p2, inputs.p2, world.p1, ev2);
  separate(world.p1, world.p2);
  for (const e of [...ev1, ...ev2]) {
    if (e.type === 'super') {
      // The cinematic super: a giant wave, a screen flash, and slow-mo.
      const f = e.fighter;
      world.projectiles.push({
        kind: 'super',
        x: f.x + f.facing * 60,
        y: f.y - 118,
        vx: f.facing * 660,
        owner: f,
        life: 1.6,
        color: f.def.glow,
      });
      world.superFlash = 30;
      world.slowmo = Math.max(world.slowmo, 24);
      world.shake = Math.max(world.shake, 10);
      world.particles.push({
        kind: 'ring', x: f.x + f.facing * 60, y: f.y - 118, vx: 0, vy: 0,
        life: 22, maxLife: 22, color: f.def.glow, size: 8,
      });
      spawnSparks(world, f.x + f.facing * 60, f.y - 118, f.def.glow, 22, 520);
      world.events.push({ type: 'super' });
    } else if (e.type === 'special') {
      const f = e.fighter;
      world.projectiles.push({
        kind: 'special',
        x: f.x + f.facing * 60,
        y: f.y - 118,
        vx: f.facing * PROJECTILE.speed,
        owner: f,
        life: PROJECTILE.life,
        color: f.def.glow,
      });
      world.events.push({ type: 'special' });
    } else if (e.type === 'land') {
      spawnDust(world, e.x, e.y, 5);
    } else if (e.type === 'jump') {
      spawnDust(world, e.x, e.y, 4);
    }
  }
  world.events.push(...ev1.filter((e) => e.type !== 'special' && e.type !== 'land' && e.type !== 'jump'));
  world.events.push(...ev2.filter((e) => e.type !== 'special' && e.type !== 'land' && e.type !== 'jump'));
  resolveAttacks(world);
  updateProjectiles(world);
  updateParticles(world);
}

function endRoundByTime(world) {
  const a = world.p1;
  const b = world.p2;
  if (a.health === b.health) {
    // A draw replays the round: no win is awarded.
    world.events.push({ type: 'draw' });
    startRound(world);
    return;
  }
  world.roundWinner = a.health > b.health ? a : b;
  world.phase = PHASE_ROUND_END;
  world.phaseTime = 0;
  world.events.push({ type: 'timeup' });
}

function endRound(world) {
  const winner = world.roundWinner;
  if (winner) winner.roundWins += 1;
  if (winner && winner.roundWins >= ROUNDS_TO_WIN) {
    world.matchWinner = winner;
    world.phase = PHASE_MATCH_END;
    world.phaseTime = 0;
    winner.state = ST_WIN;
    const loser = winner === world.p1 ? world.p2 : world.p1;
    loser.state = ST_KO;
    world.events.push({ type: 'matchEnd' });
  } else {
    world.round += 1;
    startRound(world);
  }
}

/** Whole seconds left on the round timer. */
export function timerSeconds(world) {
  return Math.ceil(world.timerFrames / 60);
}
