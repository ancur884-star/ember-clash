// One fighter: physics, poses and the attack state machine. Combat resolution
// (who a live attack box touches) lives in world.js; this file owns a single
// fighter's body, its moves and its state.

import { FIELD, FIGHTER, MOVES } from './config.js';

export const ST_IDLE = 'idle';
export const ST_WALK = 'walk';
export const ST_JUMP = 'jump';
export const ST_ATTACK = 'attack';
export const ST_HIT = 'hit';
export const ST_BLOCK = 'block';
export const ST_KO = 'ko';
export const ST_WIN = 'win';

/** A fighter standing at `x` (feet), facing `facing` (1 = right, -1 = left). */
export function createFighter(def, x, facing) {
  return {
    def,
    x,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing,
    onGround: true,
    health: FIGHTER.maxHealth,
    meter: 0,
    roundWins: 0,
    state: ST_IDLE,
    stateTime: 0,
    attack: null,
    attackFrame: 0,
    attackHit: false,
    hitstun: 0,
    blockstun: 0,
    walkPhase: 0,
    koTime: 0,
    // Input buffering: a press stays usable for a few steps, so an attack hit
    // just before the fighter is free still comes out (see noteInput).
    buffer: null,
    bufferFrames: 0,
    jumpBuffer: 0,
  };
}

/** Put a fighter back at its corner for a new round (round wins are kept). */
export function resetRound(f, x, facing) {
  f.x = x;
  f.y = FIELD.groundY;
  f.vx = 0;
  f.vy = 0;
  f.facing = facing;
  f.onGround = true;
  f.health = FIGHTER.maxHealth;
  f.meter = 0;
  f.state = ST_IDLE;
  f.stateTime = 0;
  f.attack = null;
  f.attackFrame = 0;
  f.attackHit = false;
  f.hitstun = 0;
  f.blockstun = 0;
  f.koTime = 0;
  f.buffer = null;
  f.bufferFrames = 0;
  f.jumpBuffer = 0;
}

export function canAct(f) {
  return f.state !== ST_KO && f.state !== ST_WIN && f.hitstun <= 0 && f.blockstun <= 0
    && f.state !== ST_ATTACK;
}

/** Start a move; returns false when it cannot start (busy, airborne, no meter). */
export function startAttack(f, name) {
  if (!canAct(f)) return false;
  const move = MOVES[name];
  if (!move) return false;
  if (name === 'special' && f.meter < 50) return false;
  if (name === 'super' && f.meter < FIGHTER.maxMeter) return false;
  if (name === 'airKick' && f.onGround) return false;
  if (name !== 'airKick' && !f.onGround) return false;
  f.attack = name;
  f.attackFrame = 0;
  f.attackHit = false;
  f.state = ST_ATTACK;
  f.stateTime = 0;
  if (name === 'special') f.meter -= 50;
  if (name === 'super') f.meter = 0;
  return true;
}

/** The body box an attack can hit (feet-anchored, narrower than the sprite). */
export function bodyBox(f) {
  return {
    x: f.x - FIGHTER.width / 2 + 8,
    y: f.y - FIGHTER.height,
    w: FIGHTER.width - 16,
    h: FIGHTER.height,
  };
}

/**
 * The live attack box, or null. Jab/kick/heavy reach forward from the chest;
 * the air kick reaches down-forward; the special spawns a projectile instead.
 */
export function attackBox(f) {
  if (f.state !== ST_ATTACK || !f.attack) return null;
  const move = MOVES[f.attack];
  if (f.attackFrame < move.startup || f.attackFrame >= move.startup + move.active) return null;
  if (f.attack === 'special' || f.attack === 'super') return null;
  const front = f.x + f.facing * (FIGHTER.width / 2);
  const reach = move.reach * f.def.reach;
  if (f.attack === 'airKick') {
    return { x: Math.min(front, front + f.facing * reach), y: f.y - 70, w: reach, h: 70, move: f.attack };
  }
  const height = f.attack === 'kick' ? 60 : 44;
  const top = f.y - 128;
  return {
    x: f.facing > 0 ? front : front - reach,
    y: top,
    w: reach,
    h: height,
    move: f.attack,
  };
}

export function isBlocking(f) {
  return f.state === ST_BLOCK;
}

/** How many steps a pressed attack or jump stays buffered (10 at 60 Hz: a
 * forgiving window, so a press made during a long recovery still comes out). */
const BUFFER_FRAMES = 10;

/**
 * Remember a fresh attack or jump press for a few steps. The latest press wins;
 * a buffer that never expires would fire long after the player changed their
 * mind, so it ages out on its own (see ageBuffers).
 */
function noteInput(f, input) {
  if (input.jab) { f.buffer = 'jab'; f.bufferFrames = BUFFER_FRAMES; }
  if (input.kick) { f.buffer = 'kick'; f.bufferFrames = BUFFER_FRAMES; }
  if (input.heavy) { f.buffer = 'heavy'; f.bufferFrames = BUFFER_FRAMES; }
  if (input.special) { f.buffer = 'special'; f.bufferFrames = BUFFER_FRAMES; }
  if (input.jump) f.jumpBuffer = BUFFER_FRAMES;
}

function ageBuffers(f) {
  if (f.bufferFrames > 0) {
    f.bufferFrames -= 1;
    if (f.bufferFrames === 0) f.buffer = null;
  }
  if (f.jumpBuffer > 0) f.jumpBuffer -= 1;
}

/** One fixed step of a fighter: movement, jumps, blocks, attacks, stun, gravity. */
export function updateFighter(f, input, opponent, events) {
  f.stateTime += 1;
  noteInput(f, input);
  ageBuffers(f);

  // Knockout: the fighter stays down.
  if (f.state === ST_KO) {
    f.koTime += 1;
    f.vx *= 0.9;
    f.x += f.vx / 60;
    return;
  }

  // Face the opponent whenever free to turn.
  if (f.state !== ST_ATTACK && f.hitstun <= 0) {
    f.facing = opponent.x >= f.x ? 1 : -1;
  }

  // Stun ticks down; the fighter is shoved back and cannot act.
  if (f.hitstun > 0) {
    f.hitstun -= 1;
    f.state = ST_HIT;
    f.x += f.vx / 60;
    f.vx *= 0.86;
    if (f.hitstun === 0) f.state = ST_IDLE;
    return;
  }
  if (f.blockstun > 0) {
    f.blockstun -= 1;
    f.state = ST_BLOCK;
    f.x += f.vx / 60;
    f.vx *= 0.8;
    if (f.blockstun === 0) f.state = ST_IDLE;
    return;
  }

  // An attack runs its frames; at the end the fighter is free again.
  if (f.state === ST_ATTACK) {
    const move = MOVES[f.attack];
    f.attackFrame += 1;
    const total = move.startup + move.active + move.recovery;
    // A heavy lunge carries the fighter forward during its active frames.
    if (f.attack === 'heavy' && f.attackFrame >= move.startup && f.attackFrame < move.startup + move.active) {
      f.x += f.facing * 130 / 60;
    }
    if (f.attackFrame >= total) {
      f.attack = null;
      f.state = ST_IDLE;
      f.stateTime = 0;
    }
    applyGravity(f, events);
    clampStage(f);
    return;
  }

  // Ground control: walk, jump, block, and starting attacks. A buffered
  // attack fires on the first step the fighter is free again.
  if (f.onGround) {
    if (input.block) {
      f.state = ST_BLOCK;
      f.vx = 0;
    } else if (f.jumpBuffer > 0) {
      f.jumpBuffer = 0;
      f.vy = FIGHTER.jumpVelocity;
      f.onGround = false;
      f.state = ST_JUMP;
      f.stateTime = 0;
      events.push({ type: 'jump', x: f.x, y: f.y });
    } else {
      let dir = 0;
      if (input.left) dir -= 1;
      if (input.right) dir += 1;
      // Moving away from the opponent while they are close is a step back.
      if (dir !== 0) {
        f.state = ST_WALK;
        f.walkPhase += 0.22;
        f.x += dir * FIGHTER.walkSpeed * f.def.speed / 60;
      } else {
        f.state = ST_IDLE;
      }
      if (f.buffer) {
        const move = f.buffer;
        f.buffer = null;
        // The special key at a full meter fires the super instead: one key,
        // one clear rule, and the biggest moment in the match.
        const actual = move === 'special' && f.meter >= FIGHTER.maxMeter ? 'super' : move;
        if (startAttack(f, actual)) events.push({ type: actual, fighter: f });
      }
    }
  } else {
    // Air control: steer a little, and kick in the air.
    let dir = 0;
    if (input.left) dir -= 1;
    if (input.right) dir += 1;
    f.x += dir * FIGHTER.walkSpeed * f.def.speed * 0.55 / 60;
    if (f.buffer === 'kick' || f.buffer === 'jab') {
      f.buffer = null;
      startAttack(f, 'airKick');
    }
  }

  applyGravity(f, events);
  clampStage(f);
}

function applyGravity(f, events) {
  if (f.onGround) return;
  f.vy += FIGHTER.gravity / 60;
  f.y += f.vy / 60;
  if (f.y >= FIELD.groundY) {
    f.y = FIELD.groundY;
    f.vy = 0;
    f.onGround = true;
    if (f.state === ST_JUMP || f.state === ST_ATTACK) {
      f.state = ST_IDLE;
      f.attack = null;
      events.push({ type: 'land', x: f.x, y: f.y });
    }
  }
}

function clampStage(f) {
  const margin = 46;
  if (f.x < margin) f.x = margin;
  if (f.x > FIELD.width - margin) f.x = FIELD.width - margin;
}

/** The two fighters may not pass through each other on the ground. */
export function separate(a, b) {
  if (!a.onGround || !b.onGround) return;
  const minGap = 58;
  const gap = b.x - a.x;
  if (Math.abs(gap) >= minGap) return;
  const push = (minGap - Math.abs(gap)) / 2;
  const dir = gap >= 0 ? 1 : -1;
  a.x -= dir * push;
  b.x += dir * push;
  clampStage(a);
  clampStage(b);
}
