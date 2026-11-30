// Everything on screen: the dusk rooftop stage, the two fighters in their poses,
// the HUD (health, timer, round pips, meter), banners, particles and the menus.
// The canvas is a fixed 1280x720 logical area, scaled to the window.

import { ARENAS, FIELD, FIGHTERS, FONT, PALETTE } from './config.js';
import { createRandom } from './random.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END, timerSeconds } from './world.js';
import { ST_ATTACK, ST_BLOCK, ST_HIT, ST_JUMP, ST_KO, ST_WALK, ST_WIN } from './fighter.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_SELECT = 'select';
export const SCREEN_FIGHT = 'fight';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_MATCH_END = 'matchEnd';

/** Title-screen buttons (logical coordinates), drawn and hit-tested by main. */
export function titleButtons() {
  return [
    { id: 'mode2p', x: 390, y: 470, w: 220, h: 56, label: '2 PLAYERS' },
    { id: 'modeCpu', x: 670, y: 470, w: 220, h: 56, label: 'VS CPU' },
    { id: 'start', x: 440, y: 550, w: 400, h: 64, label: 'START FIGHT' },
  ];
}

export function matchEndButtons() {
  return [
    { id: 'rematch', x: 390, y: 520, w: 220, h: 56, label: 'REMATCH' },
    { id: 'menu', x: 670, y: 520, w: 220, h: 56, label: 'MENU' },
  ];
}

/** Character-select cards (one per fighter) and the FIGHT button. */
export function selectButtons() {
  const cards = FIGHTERS.map((f, i) => ({
    id: `fighter-${f.id}`, x: 190 + i * 320, y: 150, w: 280, h: 360, label: f.name, index: i,
  }));
  return [...cards, { id: 'fight', x: 490, y: 540, w: 300, h: 64, label: 'FIGHT!' }];
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offX = 0;
  let offY = 0;
  // Health shown on the bars eases toward the real value; the white chip bar
  // lags behind, so damage reads at a glance.
  const shown = { p1: 100, p2: 100 };
  const chip = { p1: 100, p2: 100 };

  // The skyline is fixed per session: same seed, same rooftops.
  const skyRandom = createRandom(7);
  const farBuildings = [];
  const nearBuildings = [];
  for (let x = -40; x < FIELD.width + 40;) {
    const w = 60 + skyRandom() * 90;
    farBuildings.push({ x, w, h: 90 + skyRandom() * 130 });
    x += w + 8;
  }
  for (let x = -40; x < FIELD.width + 40;) {
    const w = 80 + skyRandom() * 110;
    nearBuildings.push({ x, w, h: 50 + skyRandom() * 90 });
    x += w + 14;
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    offX = (canvas.width - FIELD.width * scale) / 2;
    offY = (canvas.height - FIELD.height * scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  function toLogical(clientX, clientY) {
    return { x: (clientX * (window.devicePixelRatio || 1) - offX) / scale, y: (clientY * (window.devicePixelRatio || 1) - offY) / scale };
  }

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function limb(x1, y1, x2, y2, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function text(str, x, y, size, color, align = 'center', weight = 800) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function outlinedText(str, x, y, size, color, outline = '#1d1530', weight = 900) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(3, size / 8);
    ctx.strokeStyle = outline;
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function drawStage(time, showEmblem = true, arena = ARENAS[0]) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    grad.addColorStop(0, arena.skyTop);
    grad.addColorStop(0.55, arena.skyMid);
    grad.addColorStop(1, arena.skyLow);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY + 2);
    // Low sun and a pale moon.
    ctx.fillStyle = arena.sun;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(640, 470, 64, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.arc(640, 470, 96, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = arena.moon;
    ctx.beginPath();
    ctx.arc(1080, 120, 26, 0, Math.PI * 2);
    ctx.fill();
    // Rooftop skylines, far then near.
    ctx.fillStyle = arena.skylineFar;
    for (const b of farBuildings) ctx.fillRect(b.x, FIELD.groundY - b.h - 60, b.w, b.h + 60);
    ctx.fillStyle = arena.skylineNear;
    for (const b of nearBuildings) {
      ctx.fillRect(b.x, FIELD.groundY - b.h, b.w, b.h);
      ctx.fillStyle = '#ffd166';
      ctx.globalAlpha = 0.5;
      for (let wy = FIELD.groundY - b.h + 12; wy < FIELD.groundY - 16; wy += 26) {
        if (((b.x * 7 + wy * 13) % 5) < 2) ctx.fillRect(b.x + 10, wy, 8, 10);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = arena.skylineNear;
    }
    // The arena floor: stone slabs and a centre emblem.
    const floorGrad = ctx.createLinearGradient(0, FIELD.groundY, 0, FIELD.height);
    floorGrad.addColorStop(0, arena.floorTop);
    floorGrad.addColorStop(1, arena.floor);
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.strokeStyle = arena.floorLine;
    ctx.lineWidth = 2;
    for (let x = 0; x <= FIELD.width; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, FIELD.groundY);
      ctx.lineTo(x - 40, FIELD.height);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, 668);
    ctx.lineTo(FIELD.width, 668);
    ctx.stroke();
    // Centre emblem: skipped on the title screen, where the P1/P2
    // control-hint lines run straight through it and wash out.
    if (showEmblem) {
      ctx.strokeStyle = '#6b4f8f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(640, FIELD.groundY + 52, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#6b4f8f';
      ctx.beginPath();
      ctx.arc(640, FIELD.groundY + 52, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.floorTop;
      ctx.beginPath();
      ctx.arc(640, FIELD.groundY + 52, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    // Braziers at both ends, flames flickering.
    for (const bx of [86, 1194]) {
      ctx.fillStyle = '#3a2c4e';
      ctx.fillRect(bx - 16, FIELD.groundY - 26, 32, 26);
      const flick = Math.sin(time * 0.011 + bx) * 4 + Math.sin(time * 0.023 + bx * 2) * 3;
      ctx.fillStyle = PALETTE.torch;
      ctx.beginPath();
      ctx.moveTo(bx - 12, FIELD.groundY - 24);
      ctx.quadraticCurveTo(bx - 14, FIELD.groundY - 52 + flick, bx, FIELD.groundY - 62 + flick);
      ctx.quadraticCurveTo(bx + 14, FIELD.groundY - 52 + flick, bx + 12, FIELD.groundY - 24);
      ctx.fill();
      ctx.fillStyle = '#ffe08a';
      ctx.beginPath();
      ctx.moveTo(bx - 6, FIELD.groundY - 24);
      ctx.quadraticCurveTo(bx - 7, FIELD.groundY - 42 + flick, bx, FIELD.groundY - 48 + flick);
      ctx.quadraticCurveTo(bx + 7, FIELD.groundY - 42 + flick, bx + 6, FIELD.groundY - 24);
      ctx.fill();
    }
    // Night rain: diagonal streaks that fall forever, seeded by index so
    // the pattern is the same every frame of the same match.
    if (arena.rain) {
      ctx.strokeStyle = 'rgba(174, 194, 255, 0.35)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 70; i += 1) {
        const rx = ((i * 197 + time * 14) % 1360) - 40;
        const ry = ((i * 89 + time * 26) % 780) - 30;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 10, ry + 26);
        ctx.stroke();
      }
    }
  }

  /** Draw one fighter in its current pose. `time` is the frame counter. */
  function drawFighter(f, time) {
    const def = f.def;
    const fx = f.facing;
    const bob = f.state === 'idle' ? Math.sin(time * 0.09) * 2 : 0;
    const x = f.x;
    const y = f.y;

    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, FIELD.groundY + 8, 46, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    if (f.state === ST_KO) {
      // Fallen flat, on the back, crest toward the sky.
      ctx.save();
      ctx.translate(x, FIELD.groundY - 12);
      ctx.rotate(f.facing * 0.06);
      ctx.fillStyle = def.dark;
      rr(-84, -16, 168, 30, 14);
      ctx.fill();
      ctx.fillStyle = def.main;
      rr(-84, -16, 168, 12, 6);
      ctx.fill();
      ctx.fillStyle = def.glow;
      ctx.beginPath();
      ctx.arc(f.facing * 78, -8, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const crouch = f.state === ST_BLOCK ? 14 : 0;
    const hipY = y - 74 + crouch;
    const shoulderY = hipY - 58;
    const headY = shoulderY - 26;
    const lean = f.state === ST_HIT ? -fx * 16 : f.state === ST_WALK ? fx * 6 : fx * 4;
    const shoulderX = x + lean;
    const headX = shoulderX + lean * 0.6;

    // Legs.
    const swing = f.state === ST_WALK ? Math.sin(f.walkPhase) * 22 : 0;
    const airTuck = f.state === ST_JUMP || (f.state === ST_ATTACK && f.attack === 'airKick') ? 1 : 0;
    if (f.state === ST_ATTACK && f.attack === 'kick') {
      // The kicking leg shoots straight forward; the standing leg braces.
      limb(x, hipY, x - fx * 16, y, 13, def.dark);
      limb(x, hipY, x + fx * 78, y - 46, 14, def.main);
      limb(x + fx * 78, y - 46, x + fx * 96, y - 40, 10, def.glow);
    } else if (f.state === ST_ATTACK && f.attack === 'airKick') {
      limb(x, hipY, x - fx * 20, y - 30, 13, def.dark);
      limb(x, hipY, x + fx * 66, y - 6, 14, def.main);
      limb(x + fx * 66, y - 6, x + fx * 84, y + 2, 10, def.glow);
    } else {
      limb(x, hipY, x - fx * 14 + swing, y - airTuck * 26, 13, def.dark);
      limb(x, hipY, x + fx * 18 - swing, y - airTuck * 20, 13, def.main);
    }

    // Torso: a tapered guard, belt at the hip.
    ctx.fillStyle = def.main;
    ctx.beginPath();
    ctx.moveTo(shoulderX - 20, shoulderY);
    ctx.lineTo(shoulderX + 20, shoulderY);
    ctx.lineTo(x + 16, hipY);
    ctx.lineTo(x - 16, hipY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.dark;
    ctx.fillRect(x - 18, hipY - 8, 36, 10);
    ctx.fillStyle = def.glow;
    ctx.fillRect(x - 4, hipY - 8, 8, 10);

    // Arms, by pose.
    const armY = shoulderY + 8;
    if (f.state === ST_ATTACK && f.attack === 'jab') {
      limb(shoulderX, armY, shoulderX + fx * 62, armY - 6, 11, def.main);
      limb(shoulderX, armY, shoulderX + fx * 62, armY - 6, 6, def.glow);
      limb(shoulderX, armY, shoulderX - fx * 14, armY + 16, 11, def.dark);
    } else if (f.state === ST_ATTACK && f.attack === 'heavy') {
      // Overhead smash: both arms up and forward.
      limb(shoulderX, armY, shoulderX + fx * 26, armY - 52, 12, def.main);
      limb(shoulderX, armY, shoulderX + fx * 34, armY - 44, 12, def.dark);
      limb(shoulderX + fx * 26, armY - 52, shoulderX + fx * 48, armY - 30, 10, def.glow);
    } else if (f.state === ST_ATTACK && (f.attack === 'special' || f.attack === 'super')) {
      // Both palms forward, the energy gathering between them.
      limb(shoulderX, armY, shoulderX + fx * 52, armY - 2, 11, def.main);
      limb(shoulderX, armY, shoulderX + fx * 52, armY + 10, 11, def.dark);
      ctx.fillStyle = def.glow;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(shoulderX + fx * 62, armY + 4, 12 + Math.sin(time * 0.3) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (f.state === ST_BLOCK) {
      // Forearms crossed in front of the chest.
      limb(shoulderX, armY, shoulderX + fx * 26, armY + 6, 12, def.main);
      limb(shoulderX, armY, shoulderX + fx * 24, armY - 12, 12, def.dark);
    } else if (f.state === ST_HIT) {
      // Arms flung back, head snapped away.
      limb(shoulderX, armY, shoulderX - fx * 30, armY - 18, 11, def.main);
      limb(shoulderX, armY, shoulderX - fx * 26, armY + 20, 11, def.dark);
    } else if (f.state === ST_WIN) {
      // One fist in the air.
      limb(shoulderX, armY, shoulderX + fx * 10, armY - 52, 11, def.main);
      limb(shoulderX, armY, shoulderX + fx * 26, armY + 10, 11, def.dark);
    } else {
      // Guard: fists up in front of the chin.
      const guardBob = Math.sin(time * 0.09) * 2;
      limb(shoulderX, armY, shoulderX + fx * 26, armY - 14 + guardBob, 11, def.main);
      limb(shoulderX, armY, shoulderX + fx * 22, armY + 12 + guardBob, 11, def.dark);
    }

    // Head with its crest: Kira's flame, Bram's horns.
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath();
    ctx.arc(headX, headY + bob, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d1530';
    ctx.beginPath();
    ctx.arc(headX + fx * 6, headY + bob - 1, 2.5, 0, Math.PI * 2);
    ctx.fill();
    if (def.crest === 'flame') {
      ctx.fillStyle = def.glow;
      ctx.beginPath();
      ctx.moveTo(headX - 12, headY + bob - 10);
      ctx.quadraticCurveTo(headX - 16, headY + bob - 34, headX, headY + bob - 40);
      ctx.quadraticCurveTo(headX + 14, headY + bob - 30, headX + 10, headY + bob - 10);
      ctx.fill();
    } else if (def.crest === 'moon') {
      // A crescent moon, drawn as a glowing arc above the head.
      ctx.strokeStyle = def.glow;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(headX, headY + bob - 24, 11, Math.PI * 0.15, Math.PI * 1.25);
      ctx.stroke();
      ctx.fillStyle = def.glow;
      ctx.beginPath();
      ctx.arc(headX - 13, headY + bob - 12, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = def.glow;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(headX - 10, headY + bob - 12);
      ctx.quadraticCurveTo(headX - 26, headY + bob - 30, headX - 14, headY + bob - 36);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(headX + 10, headY + bob - 12);
      ctx.quadraticCurveTo(headX + 26, headY + bob - 30, headX + 14, headY + bob - 36);
      ctx.stroke();
    }
    // Headband in the fighter's colour.
    ctx.fillStyle = def.main;
    ctx.fillRect(headX - 17, headY + bob - 12, 34, 5);
  }

  function drawProjectile(p) {
    if (p.kind === 'super') {
      // The super wave: a huge burning orb with a shockwave ring.
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - Math.sign(p.vx) * 30, p.y, 58, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 40, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - 8, p.y - 8, 8, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - Math.sign(p.vx) * 18, p.y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x - 4, p.y - 4, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawParticles(world) {
    for (const p of world.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'spark') {
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = a;
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
        ctx.stroke();
      } else if (p.kind === 'dust') {
        ctx.globalAlpha = a * 0.55;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + (1 - a) * 0.8), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'flame') {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'ring') {
        ctx.globalAlpha = a;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    for (const n of world.numbers) {
      const a = Math.max(0, n.life / n.maxLife);
      ctx.globalAlpha = a;
      outlinedText(n.text, n.x, n.y, 26, n.color, '#1d1530');
    }
    ctx.globalAlpha = 1;
  }

  function healthBar(x, y, w, flip, health, chipHealth, color) {
    ctx.fillStyle = PALETTE.healthBack;
    rr(x, y, w, 26, 6);
    ctx.fill();
    const chipW = (chipHealth / 100) * w;
    const hpW = (health / 100) * w;
    ctx.fillStyle = PALETTE.chip;
    if (flip) ctx.fillRect(x + w - chipW, y + 3, chipW, 20);
    else ctx.fillRect(x, y + 3, chipW, 20);
    ctx.fillStyle = color;
    if (flip) ctx.fillRect(x + w - hpW, y + 3, hpW, 20);
    else ctx.fillRect(x, y + 3, hpW, 20);
    ctx.strokeStyle = '#0f0a1e';
    ctx.lineWidth = 2;
    rr(x, y, w, 26, 6);
    ctx.stroke();
  }

  function drawHUD(world, mode) {
    const w = world;
    // Health eases: the red drops fast, the white chip catches up slowly.
    for (const [key, f] of [['p1', w.p1], ['p2', w.p2]]) {
      shown[key] += (f.health - shown[key]) * 0.35;
      if (Math.abs(f.health - shown[key]) < 0.2) shown[key] = f.health;
      if (chip[key] > shown[key]) chip[key] = Math.max(shown[key], chip[key] - 0.25);
      else chip[key] = shown[key];
    }
    healthBar(40, 28, 470, false, shown.p1, chip.p1, w.p1.def.main);
    healthBar(770, 28, 470, true, shown.p2, chip.p2, w.p2.def.main);
    text(w.p1.def.name, 44, 74, 22, PALETTE.text, 'left');
    text(w.p2.def.name, 1236, 74, 22, PALETTE.text, 'right');
    // Round pips under each name.
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = i < w.p1.roundWins ? w.p1.def.main : '#3a2c4e';
      ctx.beginPath();
      ctx.arc(56 + i * 26, 96, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i < w.p2.roundWins ? w.p2.def.main : '#3a2c4e';
      ctx.beginPath();
      ctx.arc(1224 - i * 26, 96, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Combo counters: big, in the attacker's colour, once two hits land.
    for (const [key, f, cx] of [['p1', w.p1, 210], ['p2', w.p2, 1070]]) {
      const c = world.combo[key];
      if (c.count >= 2) {
        outlinedText(`${c.count} HITS`, cx, 150, c.count >= 5 ? 36 : 30, f.def.glow);
      }
    }
    // Timer in its ring.
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.arc(640, 46, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(640, 46, 34, 0, Math.PI * 2);
    ctx.stroke();
    text(String(timerSeconds(w)), 640, 48, 30, PALETTE.text);
    text(`ROUND ${w.round}`, 640, 100, 16, PALETTE.muted);
    // Meter bars at the bottom corners.
    for (const [key, f, bx] of [['p1', w.p1, 40], ['p2', w.p2, 980]]) {
      ctx.fillStyle = PALETTE.healthBack;
      rr(bx, 676, 260, 12, 6);
      ctx.fill();
      const superReady = f.meter >= 100;
      const ready = f.meter >= 50;
      ctx.fillStyle = superReady ? '#fff3b0' : PALETTE.meter;
      const mw = (f.meter / 100) * 260;
      if (key === 'p2') ctx.fillRect(bx + 260 - mw, 676, mw, 12);
      else ctx.fillRect(bx, 676, mw, 12);
      const label = superReady
        ? `SUPER READY (${key === 'p1' ? 'T' : 'U'})`
        : ready ? 'SPECIAL READY' : 'METER';
      text(label, key === 'p1' ? 44 : 1236, 660, 13, superReady ? '#ffe066' : ready ? PALETTE.meter : PALETTE.muted, key === 'p1' ? 'left' : 'right');
    }
    text(mode === 'cpu' ? 'VS CPU' : '2 PLAYERS', 640, 690, 13, PALETTE.muted);
  }

  function drawBanners(world) {
    if (world.phase === PHASE_INTRO) {
      if (world.phaseTime < 50) {
        outlinedText(`ROUND ${world.round}`, 640, 260, 64, PALETTE.text);
        text(`${world.p1.def.name}  vs  ${world.p2.def.name}`, 640, 330, 30, PALETTE.text);
        text(`${world.p1.def.title}  ·  ${world.p2.def.title}`, 640, 368, 18, PALETTE.muted);
      } else {
        outlinedText('FIGHT!', 640, 300, 84, PALETTE.spark);
      }
    } else if (world.phase === PHASE_ROUND_END) {
      const winner = world.roundWinner;
      const ko = winner && (world.p1.health <= 0 || world.p2.health <= 0);
      if (ko) outlinedText('K.O.!', 640, 280, 110, PALETTE.ko);
      else outlinedText('TIME UP', 640, 280, 84, PALETTE.text);
      if (winner) text(`${winner.def.name} TAKES THE ROUND`, 640, 380, 26, PALETTE.text);
    }
    // The super flash: a white-gold wash and a huge SUPER! callout.
    if (world.superFlash > 0) {
      ctx.fillStyle = `rgba(255, 240, 180, ${(world.superFlash / 30) * 0.28})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      outlinedText('SUPER!', 640, 300, 96, '#ffe066');
    }
  }

  function button(b, selected) {
    ctx.fillStyle = selected ? '#6b4f8f' : PALETTE.panel;
    rr(b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? PALETTE.spark : PALETTE.panelEdge;
    ctx.lineWidth = 3;
    rr(b.x, b.y, b.w, b.h, 10);
    ctx.stroke();
    text(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 22, PALETTE.text);
  }

  function drawSelect(world, mode) {
    // No centre emblem here either: it sits behind the P1/P2 hint lines.
    drawStage(world.time, false, world.arena);
    const sel = world.select;
    outlinedText('CHOOSE YOUR FIGHTER', 640, 88, 52, '#ffb347', '#1d1530');
    const cards = selectButtons().filter((b) => b.id.startsWith('fighter-'));
    for (const card of cards) {
      const def = FIGHTERS[card.index];
      const isP1 = sel.p1 === card.index;
      const isP2 = sel.p2 === card.index;
      // Card panel; the border lights up in the fighter's colour when picked.
      ctx.fillStyle = PALETTE.panel;
      rr(card.x, card.y, card.w, card.h, 12);
      ctx.fill();
      ctx.strokeStyle = isP1 || isP2 ? def.main : PALETTE.panelEdge;
      ctx.lineWidth = isP1 || isP2 ? 4 : 2;
      rr(card.x, card.y, card.w, card.h, 12);
      ctx.stroke();
      // The fighter poses inside the card.
      const fake = {
        def, x: card.x + 140, y: 350, facing: 1, state: 'idle',
        walkPhase: 0, attack: null,
      };
      drawFighter(fake, world.time);
      text(def.name, card.x + 140, 392, 26, def.main);
      text(def.title, card.x + 140, 420, 15, PALETTE.muted);
      // Stat bars: speed, power, reach out of 1.25.
      const stats = [['SPD', def.speed], ['PWR', def.power], ['RNG', def.reach]];
      stats.forEach(([label, value], i) => {
        const y = 440 + i * 18;
        text(label, card.x + 18, y + 4, 12, PALETTE.muted, 'left');
        ctx.fillStyle = '#3a2c4e';
        rr(card.x + 62, y, 200, 8, 4);
        ctx.fill();
        ctx.fillStyle = def.main;
        const bw = Math.min(1, value / 1.25) * 200;
        if (bw > 0) {
          rr(card.x + 62, y, bw, 8, 4);
          ctx.fill();
        }
      });
      text(def.blurb, card.x + 140, 500, 12, PALETTE.muted);
      // P1 / P2 tags above the card; LOCKED once the pick is confirmed.
      if (isP1) {
        ctx.fillStyle = '#e5484d';
        rr(card.x + 8, card.y - 34, sel.p1Locked ? 118 : 44, 24, 6);
        ctx.fill();
        text(sel.p1Locked ? 'P1 LOCKED' : 'P1', card.x + 8 + (sel.p1Locked ? 59 : 22), card.y - 21, 14, '#ffffff', 'center');
      }
      if (isP2) {
        const w2 = sel.p2Locked ? 118 : 44;
        ctx.fillStyle = '#2dd4bf';
        rr(card.x + card.w - 8 - w2, card.y - 34, w2, 24, 6);
        ctx.fill();
        text(sel.p2Locked ? 'P2 LOCKED' : 'P2', card.x + card.w - 8 - w2 / 2, card.y - 21, 14, '#ffffff', 'center');
      }
    }
    // The FIGHT button: live only once both players have locked in.
    const bothLocked = sel.p1Locked && sel.p2Locked;
    const fb = selectButtons().find((b) => b.id === 'fight');
    ctx.fillStyle = bothLocked ? '#6b4f8f' : '#2a2140';
    rr(fb.x, fb.y, fb.w, fb.h, 10);
    ctx.fill();
    ctx.strokeStyle = bothLocked ? PALETTE.spark : PALETTE.panelEdge;
    ctx.lineWidth = 3;
    rr(fb.x, fb.y, fb.w, fb.h, 10);
    ctx.stroke();
    text(bothLocked ? 'FIGHT!' : 'LOCK IN BOTH', fb.x + fb.w / 2, fb.y + fb.h / 2 + 1, 22, bothLocked ? PALETTE.text : PALETTE.muted);
    text('P1: A/D pick · F lock in', 640, 630, 15, PALETTE.muted);
    text(mode === 'cpu' ? 'P2: CPU picks at random' : 'P2: ←/→ pick · J lock in', 640, 654, 15, PALETTE.muted);
    text('Arena is picked at random: DUSK or RAIN rooftop.  Full meter + T: SUPER!', 640, 682, 14, PALETTE.muted);
  }

  function drawTitle(world, mode) {
    // No centre emblem here: it sits behind the P1/P2 control-hint lines
    // and washes out their middles.
    drawStage(world.time, false);
    // The two fighters pose on the stage, well clear of the centred buttons.
    const kira = { ...world.p1, state: 'idle', x: 240, y: FIELD.groundY, facing: 1, walkPhase: 0, attack: null };
    const bram = { ...world.p2, state: 'idle', x: 1040, y: FIELD.groundY, facing: -1, walkPhase: 0, attack: null };
    drawFighter(kira, world.time);
    drawFighter(bram, world.time);
    // Logo.
    outlinedText('EMBER CLASH', 640, 150, 92, '#ffb347', '#1d1530');
    text('A TWO-PLAYER FIGHTING GAME', 640, 215, 20, PALETTE.muted);
    text(`${world.p1.def.name} — ${world.p1.def.title}`, 240, 380, 20, world.p1.def.glow);
    text(`${world.p2.def.name} — ${world.p2.def.title}`, 1040, 380, 20, world.p2.def.glow);
    text('First to 2 rounds takes the match. Special: half a meter. Full meter + T: SUPER!', 640, 445, 17, PALETTE.text);
    for (const b of titleButtons()) {
      button(b, (b.id === 'mode2p' && mode === '2p') || (b.id === 'modeCpu' && mode === 'cpu'));
    }
    text('P1  A/D move · W jump · S block · F jab · G kick · H heavy · T special', 640, 640, 15, PALETTE.muted);
    text('P2  ←/→ move · ↑ jump · ↓ block · J jab · K kick · L heavy · U special', 640, 664, 15, PALETTE.muted);
    text('Click START, or press Enter — then pick your fighter.', 640, 692, 14, PALETTE.muted);
  }

  function drawMatchEnd(world) {
    const winner = world.matchWinner;
    outlinedText(`${winner.def.name} WINS!`, 640, 260, 88, winner.def.glow);
    text(`${winner.def.title} takes the match ${winner.roundWins}–${(winner === world.p1 ? world.p2 : world.p1).roundWins}.`, 640, 340, 22, PALETTE.text);
    text('A rematch, or back to the title screen?', 640, 380, 18, PALETTE.muted);
    for (const b of matchEndButtons()) button(b, false);
  }

  return {
    toLogical,
    /** Paint the current screen. `screen` is one of the SCREEN_* constants. */
    draw(world, screen, mode, muted) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#0f0a1e';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, offX, offY);
      // Screen shake on heavy hits and KOs.
      const shake = world.shake;
      if (shake > 0.3) {
        const dx = (Math.sin(world.time * 1.7) * shake) / 2;
        const dy = (Math.cos(world.time * 2.3) * shake) / 2;
        ctx.translate(dx, dy);
      }
      if (screen === SCREEN_TITLE) {
        drawTitle(world, mode);
        return;
      }
      if (screen === SCREEN_SELECT) {
        drawSelect(world, mode);
        return;
      }
      drawStage(world.time, true, world.arena);
      for (const p of world.projectiles) drawProjectile(p);
      // The loser is drawn first so the winner stands in front.
      const order = world.p2.state === ST_KO ? [world.p2, world.p1] : [world.p1, world.p2];
      for (const f of order) drawFighter(f, world.time);
      drawParticles(world);
      drawHUD(world, mode);
      drawBanners(world);
      if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(15,10,30,0.65)';
        ctx.fillRect(0, 0, FIELD.width, FIELD.height);
        outlinedText('PAUSED', 640, 320, 72, PALETTE.text);
        text('Press P or Esc to resume', 640, 400, 20, PALETTE.muted);
      }
      if (screen === SCREEN_MATCH_END) {
        ctx.fillStyle = 'rgba(15,10,30,0.55)';
        ctx.fillRect(0, 0, FIELD.width, FIELD.height);
        drawMatchEnd(world);
      }
      if (muted) text('MUTED (M)', 640, 24, 13, PALETTE.muted);
    },
  };
}
