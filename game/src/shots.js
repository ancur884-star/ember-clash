// The screenshot scenes behind ?shot=title|fight|ko|winner. Each one plays the
// real rules forward from a fresh world, steered by scripted inputs (walk in,
// trade blows, throw a special), so the frame is what a short match really
// looks like — and the same seed always gives the same frame.

import { ARENAS, STEP } from './config.js';
import { createAI } from './ai.js';
import { stepWorld, PHASE_FIGHT, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';
import { SCREEN_FIGHT, SCREEN_MATCH_END, SCREEN_SELECT, SCREEN_TITLE } from './render.js';

const IDLE = { left: false, right: false, jump: false, block: false, jab: false, kick: false, heavy: false, special: false };

function step(world, i1, i2) {
  stepWorld(world, { p1: i1 ?? IDLE, p2: i2 ?? IDLE });
}

/** Step until the fight phase begins (the intro banner has played). */
function throughIntro(world) {
  for (let i = 0; i < 120 && world.phase !== PHASE_FIGHT; i += 1) step(world);
}

/**
 * Land heavy blows on a passive defender until the round ends in a KO.
 * The attacker keeps its heavy edge held, so the input buffer re-fires the
 * move the moment the last one recovers.
 */
function heavyKo(world, attacker) {
  const defender = attacker === 1 ? world.p2 : world.p1;
  for (let i = 0; i < 2400 && world.phase !== PHASE_ROUND_END; i += 1) {
    const me = attacker === 1 ? world.p1 : world.p2;
    const dist = Math.abs(defender.x - me.x);
    let input = { ...IDLE };
    if (dist > 130) {
      input = { ...IDLE, [defender.x > me.x ? 'right' : 'left']: true };
    } else {
      input = { ...IDLE, heavy: true };
    }
    step(world, attacker === 1 ? input : IDLE, attacker === 2 ? input : IDLE);
  }
  // A few slow-mo frames in, the K.O. banner is up and the loser is down.
  for (let i = 0; i < 14; i += 1) step(world);
}

/** Let the round-end pause play out and the next round (or the match) begin. */
function throughRoundEnd(world) {
  for (let i = 0; i < 400 && world.phase === PHASE_ROUND_END; i += 1) step(world);
}

/**
 * Stage the named scene and return the screen to draw over it.
 * title: the character-select screen (P1 on Sable, P2 on Kira, both locked).
 * fight: mid-fight on the rain rooftop, a 3-hit combo up and a super in flight.
 * ko: the K.O. moment. winner: the match-end screen after two rounds.
 */
export function stageShot(name, world) {
  if (name === 'title') {
    world.select = { p1: 2, p2: 0, p1Locked: true, p2Locked: true };
    return { screen: SCREEN_SELECT };
  }
  if (name === 'fight') {
    // The rain rooftop for this shot: the new arena on show.
    world.arena = ARENAS[1];
    throughIntro(world);
    const ai1 = createAI(world.random);
    const ai2 = createAI(world.random);
    for (let i = 0; i < 520; i += 1) {
      const i1 = ai1.nextInput(world, world.p1, world.p2);
      const i2 = ai2.nextInput(world, world.p2, world.p1);
      step(world, i1, i2);
      if (world.phase !== PHASE_FIGHT) break;
    }
    if (world.phase === PHASE_ROUND_END) {
      // The AIs ended the round early: play it out and start the next one.
      throughRoundEnd(world);
      throughIntro(world);
    }
    if (world.phase === PHASE_FIGHT) {
      // Full health for a clean frame, then close the distance.
      world.p1.health = 100;
      world.p2.health = 100;
      for (let i = 0; i < 60 && Math.abs(world.p2.x - world.p1.x) > 90; i += 1) {
        const dir = world.p2.x > world.p1.x ? 'right' : 'left';
        step(world, { ...IDLE, [dir]: true }, IDLE);
      }
      // Three quick jabs on a passive P2: the buffer re-fires each jab as
      // soon as the last one recovers, inside the 60-frame combo window.
      for (let i = 0; i < 90 && world.combo.p1.count < 3; i += 1) {
        step(world, { ...IDLE, jab: true }, IDLE);
      }
      // Wait out the last jab's recovery (the loop exits the moment the
      // hit lands, mid-attack), then step back so the super wave has room
      // to travel: fired point-blank it hits at once and never shows.
      for (let i = 0; i < 30 && world.p1.state === 'attack'; i += 1) step(world);
      for (let i = 0; i < 25; i += 1) step(world, { ...IDLE, left: true }, IDLE);
      // Full meter, then the super. Stop the moment the attack starts —
      // waiting for the wave to exist lets it hit and vanish before the
      // shot — then a few steps so it is mid-flight, flash still up.
      world.p1.meter = 100;
      for (let i = 0; i < 60 && world.p1.attack !== 'super'; i += 1) {
        step(world, { ...IDLE, special: true }, IDLE);
      }
      for (let i = 0; i < 3; i += 1) step(world);
    }
    return { screen: SCREEN_FIGHT };
  }
  if (name === 'ko') {
    throughIntro(world);
    heavyKo(world, 1);
    return { screen: SCREEN_FIGHT };
  }
  if (name === 'winner') {
    throughIntro(world);
    heavyKo(world, 1);
    throughRoundEnd(world);
    throughIntro(world);
    heavyKo(world, 1);
    throughRoundEnd(world);
    return { screen: world.phase === PHASE_MATCH_END ? SCREEN_MATCH_END : SCREEN_FIGHT };
  }
  return { screen: SCREEN_TITLE };
}

// Re-exported so main.js can name the step length in one place.
export { STEP };
