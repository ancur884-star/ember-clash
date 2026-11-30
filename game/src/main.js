// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, fight,
// paused and match end.
//
// ?seed=N fixes the random pattern. ?shot=title|fight|ko|winner (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { FIGHTERS, STEP } from './config.js';
import { createRandom } from './random.js';
import { assignFighters, createWorld, pickArena, resetMatch, stepWorld, PHASE_FIGHT, PHASE_MATCH_END } from './world.js';
import { createAI } from './ai.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_FIGHT, SCREEN_MATCH_END, SCREEN_PAUSED, SCREEN_SELECT, SCREEN_TITLE, matchEndButtons, selectButtons, titleButtons } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** How many frames a press survives while the world is frozen (hitstop). */
const PENDING_AGE = 12;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

function emptyEdges() {
  return { jump: false, jab: false, kick: false, heavy: false, special: false };
}

function runShot(name) {
  const world = createWorld(createRandom(seed), '2p');
  const scene = stageShot(name, world);
  // Paint many frames, not two: the HUD's damage easing and the particles
  // need a few dozen frames to settle into the state the shot should show.
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, '2p', false);
    painted += 1;
    if (painted < 40) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.toLogical);
  const audio = createAudio();
  let mode = '2p';
  let screen = SCREEN_TITLE;
  let muted = false;
  let world = createWorld(createRandom(seed), mode);
  let ai = createAI(createRandom(seed + 101));
  // A read-only handle for automated play-tests (and nothing else).
  window.__ember = {
    get world() { return world; },
    get screen() { return screen; },
    get mode() { return mode; },
    get select() { return world.select; },
    get arena() { return world.arena; },
  };
  let accumulator = 0;
  let last = performance.now();
  // Presses that arrive while the world is frozen (hitstop) wait here until
  // the next step that actually simulates, so they are never eaten.
  const pending = { p1: emptyEdges(), p2: emptyEdges() };
  let pendingAge = 0;
  // Frames since both players locked in on the select screen; the match
  // starts on its own a beat later.
  let selectBeat = 0;
  // Held keys last frame, for edge-detecting the select-screen cycling.
  let prevKeys = { p1Left: false, p1Right: false, p2Left: false, p2Right: false };

  function announce(message) {
    status.textContent = message;
  }

  /** Open the character-select screen for the chosen mode. */
  function toSelect() {
    world.select = { p1: 0, p2: 1, p1Locked: false, p2Locked: false };
    if (mode === 'cpu') {
      world.select.p2 = Math.floor(world.random() * FIGHTERS.length);
      world.select.p2Locked = true;
    }
    selectBeat = 0;
    screen = SCREEN_SELECT;
    announce('Choose your fighter.');
  }

  function startMatch() {
    assignFighters(world, FIGHTERS[world.select.p1], FIGHTERS[world.select.p2]);
    pickArena(world);
    world.mode = mode;
    resetMatch(world);
    pending.p1 = emptyEdges();
    pending.p2 = emptyEdges();
    pendingAge = 0;
    selectBeat = 0;
    screen = SCREEN_FIGHT;
    announce(mode === 'cpu' ? 'Fighting the CPU. First to 2 rounds.' : 'Two players. First to 2 rounds.');
  }

  function toMatchEnd() {
    screen = SCREEN_MATCH_END;
    const winner = world.matchWinner;
    announce(`${winner.def.name} wins the match ${winner.roundWins} to ${(winner === world.p1 ? world.p2 : world.p1).roundWins}.`);
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      audio.unlock();
      if (screen === SCREEN_TITLE) {
        for (const b of titleButtons()) {
          if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
            if (b.id === 'mode2p') { mode = '2p'; world.mode = mode; }
            else if (b.id === 'modeCpu') { mode = 'cpu'; world.mode = mode; }
            else if (b.id === 'start') toSelect();
          }
        }
      } else if (screen === SCREEN_SELECT) {
        const sel = world.select;
        for (const b of selectButtons()) {
          if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
            if (b.id.startsWith('fighter-')) {
              sel.p1 = b.index;
              sel.p1Locked = true;
              audio.play('select');
            } else if (b.id === 'fight' && sel.p1Locked && sel.p2Locked) {
              startMatch();
            }
          }
        }
      } else if (screen === SCREEN_MATCH_END) {
        for (const b of matchEndButtons()) {
          if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
            if (b.id === 'rematch') startMatch();
            else if (b.id === 'menu') { screen = SCREEN_TITLE; announce('Ember Clash. Choose a mode and press Start.'); }
          }
        }
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE) toSelect();
      else if (screen === SCREEN_SELECT) {
        if (world.select.p1Locked && world.select.p2Locked) startMatch();
      }
      else if (screen === SCREEN_MATCH_END) startMatch();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_FIGHT;
        announce('Playing.');
      }
    } else if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_FIGHT) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_FIGHT;
        announce('Playing.');
      }
    }
  }

  function playSounds() {
    for (const event of world.events) {
      if (event.type === 'hit') audio.play('hit');
      else if (event.type === 'heavyHit') audio.play('heavyHit');
      else if (event.type === 'block') audio.play('block');
      else if (event.type === 'jump') audio.play('jump');
      else if (event.type === 'special') audio.play('special');
      else if (event.type === 'super') audio.play('super');
      else if (event.type === 'ko') { audio.play('ko'); announce(`${world.roundWinner.def.name} wins the round by knockout.`); }
      else if (event.type === 'fight') audio.play('fight');
      else if (event.type === 'timeup') audio.play('timeup');
      else if (event.type === 'matchEnd') audio.play('matchEnd');
    }
  }

  /** One frame of the character-select screen: cycle and lock in. */
  function handleSelect(players) {
    const sel = world.select;
    const p1 = players.p1;
    const p2 = players.p2;
    if (!sel.p1Locked) {
      if (p1.left && !prevKeys.p1Left) { sel.p1 = (sel.p1 + FIGHTERS.length - 1) % FIGHTERS.length; audio.play('select'); }
      if (p1.right && !prevKeys.p1Right) { sel.p1 = (sel.p1 + 1) % FIGHTERS.length; audio.play('select'); }
      if (p1.jab) { sel.p1Locked = true; audio.play('select'); }
    }
    if (mode === '2p' && !sel.p2Locked) {
      if (p2.left && !prevKeys.p2Left) { sel.p2 = (sel.p2 + FIGHTERS.length - 1) % FIGHTERS.length; audio.play('select'); }
      if (p2.right && !prevKeys.p2Right) { sel.p2 = (sel.p2 + 1) % FIGHTERS.length; audio.play('select'); }
      if (p2.jab) { sel.p2Locked = true; audio.play('select'); }
    }
    prevKeys = { p1Left: p1.left, p1Right: p1.right, p2Left: p2.left, p2Right: p2.right };
    if (sel.p1Locked && sel.p2Locked) {
      selectBeat += 1;
      if (selectBeat > 45) startMatch();
    } else {
      selectBeat = 0;
    }
  }

  function mergeEdges(into, from) {
    for (const key of ['jump', 'jab', 'kick', 'heavy', 'special']) {
      if (from[key]) into[key] = true;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleClicks();
    handleActions();
    pendingAge += 1;
    if (pendingAge > PENDING_AGE) {
      pending.p1 = emptyEdges();
      pending.p2 = emptyEdges();
    }
    const players = input.takePlayers();
    mergeEdges(pending.p1, players.p1);
    mergeEdges(pending.p2, players.p2);
    pendingAge = 0;

    if (screen === SCREEN_SELECT) {
      accumulator = 0;
      world.time += 1;
      handleSelect(players);
    } else if (screen === SCREEN_FIGHT || screen === SCREEN_TITLE) {
      while (accumulator >= STEP) {
        accumulator -= STEP;
        if (screen === SCREEN_TITLE) {
          // The title screen idles the world behind the menu.
          world.time += 1;
          continue;
        }
        const before = world.p1.stateTime + world.p2.stateTime;
        const p2Input = mode === 'cpu' ? ai.nextInput(world, world.p2, world.p1) : players.p2;
        const stepInput = {
          p1: { ...players.p1, ...pending.p1 },
          p2: mode === 'cpu' ? p2Input : { ...p2Input, ...pending.p2 },
        };
        stepWorld(world, stepInput);
        playSounds();
        // The step simulated the fighters: the waiting presses were consumed.
        if (world.p1.stateTime + world.p2.stateTime !== before) {
          pending.p1 = emptyEdges();
          pending.p2 = emptyEdges();
          pendingAge = 0;
        }
        if (world.phase === PHASE_MATCH_END && screen === SCREEN_FIGHT) toMatchEnd();
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, mode, muted);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_FIGHT) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Clash. Two players, first to 2 rounds. Press Enter or click Start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
