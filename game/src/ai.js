// The CPU opponent: a simple reading fighter. It walks into range, picks a move
// for the distance, sometimes blocks when the player winds up, and sometimes
// jumps in. Decisions refresh every few frames so it feels human, not frame-perfect.

import { pick, range } from './random.js';

export function createAI(random) {
  let decideIn = 0;
  let plan = { left: false, right: false, jump: false, block: false, jab: false, kick: false, heavy: false, special: false };
  let blockFor = 0;

  function idle() {
    return { left: false, right: false, jump: false, block: false, jab: false, kick: false, heavy: false, special: false };
  }

  return {
    /** The CPU's input for this step, given the world and its fighter. */
    nextInput(world, me, foe) {
      const out = idle();
      if (world.phase !== 'fight') return out;
      const dist = Math.abs(foe.x - me.x);
      const toward = foe.x > me.x ? 'right' : 'left';

      // Hold a block for a few frames once started.
      if (blockFor > 0) {
        blockFor -= 1;
        out.block = true;
        return out;
      }

      // The player is mid-attack and close: sometimes raise a guard.
      if (foe.state === 'attack' && dist < 190 && random() < 0.3) {
        blockFor = Math.floor(range(random, 8, 18));
        out.block = true;
        return out;
      }

      if (decideIn > 0) {
        decideIn -= 1;
        return plan;
      }
      decideIn = Math.floor(range(random, 8, 18));
      plan = idle();

      if (dist > 240) {
        // Out of range: close in, sometimes with a jump-in.
        plan[toward] = true;
        if (random() < 0.12) plan.jump = true;
        // A full meter is a super: the CPU fires it more eagerly than a
        // regular special, and the fighter upgrades the key on its own.
        if (me.meter >= 100 && random() < 0.4) plan.special = true;
        else if (me.meter >= 50 && random() < 0.25) plan.special = true;
      } else if (dist > 130) {
        // Kick range: step in or throw a kick.
        if (random() < 0.55) plan.kick = true;
        else plan[toward] = true;
      } else {
        // In close: jab, heavy, or a step back to breathe.
        const move = pick(random, ['jab', 'jab', 'kick', 'heavy', 'retreat', 'special']);
        if (move === 'retreat') plan[toward === 'right' ? 'left' : 'right'] = true;
        else if (move === 'special') {
          if (me.meter >= 50) plan.special = true;
          else plan.jab = true;
        } else plan[move] = true;
      }
      return plan;
    },
  };
}
