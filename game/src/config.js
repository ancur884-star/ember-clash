// EMBER CLASH — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 606 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

export const FIGHTER = {
  width: 64,
  height: 168,
  walkSpeed: 270,
  jumpVelocity: -980,
  gravity: 2700,
  maxHealth: 100,
  maxMeter: 100,
  specialCost: 50,
  blockChip: 1,
};

/** Seconds a round lasts; the higher-health fighter wins on time. */
export const ROUND_TIME = 60;
/** Rounds a fighter must win to take the match. */
export const ROUNDS_TO_WIN = 2;

/** Move data: frames are in 1/60 s steps. Reach is px from the fighter's front. */
export const MOVES = {
  jab: { startup: 4, active: 3, recovery: 7, reach: 78, damage: 4, hitstun: 11, knockback: 70, meter: 8, hitstop: 3 },
  kick: { startup: 8, active: 4, recovery: 12, reach: 118, damage: 7, hitstun: 15, knockback: 150, meter: 10, hitstop: 4 },
  heavy: { startup: 14, active: 5, recovery: 20, reach: 138, damage: 12, hitstun: 21, knockback: 280, meter: 14, hitstop: 6 },
  special: { startup: 10, active: 6, recovery: 18, reach: 320, damage: 10, hitstun: 18, knockback: 210, meter: 0, hitstop: 5 },
  airKick: { startup: 0, active: 99, recovery: 0, reach: 96, damage: 8, hitstun: 16, knockback: 180, meter: 10, hitstop: 4 },
  // The super: a full-meter cinematic blast. Fired by the special key when
  // the meter is full; the wave is unblockable, hits for 25, and the screen
  // flashes while the world slows down around it.
  super: { startup: 16, active: 8, recovery: 26, reach: 0, damage: 25, hitstun: 30, knockback: 420, meter: 0, hitstop: 14 },
};

export const PROJECTILE = { speed: 520, width: 46, height: 30, life: 1.4 };

export const PALETTE = {
  skyTop: '#171233',
  skyMid: '#4a2358',
  skyLow: '#b4503f',
  sun: '#ffb347',
  moon: '#f4ead8',
  skylineFar: '#2a1e4d',
  skylineNear: '#1c1436',
  floorTop: '#3a2c4e',
  floor: '#241a33',
  floorLine: '#4a3560',
  torch: '#ff9a3d',
  text: '#f5efe4',
  muted: '#b9aec9',
  panel: '#1d1530',
  panelEdge: '#6b4f8f',
  kira: '#e5484d',
  kiraDark: '#8f1f2e',
  kiraGlow: '#ff8a3d',
  bram: '#2dd4bf',
  bramDark: '#0f766e',
  bramGlow: '#38bdf8',
  sable: '#a78bfa',
  sableDark: '#5b21b6',
  sableGlow: '#f0abfc',
  spark: '#ffd166',
  healthBack: '#2b1d2e',
  healthKira: '#ff5a4e',
  healthBram: '#2dd4bf',
  chip: '#ffffff',
  meter: '#ffd166',
  ko: '#ff3b30',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Fighter identities: name, colours, crest shape, a one-line hook, and the
 * stat trade-off — speed (walk), power (damage) and reach multipliers. */
export const FIGHTERS = [
  {
    id: 'kira',
    name: 'KIRA',
    title: 'Ember Knight',
    main: '#e5484d',
    dark: '#8f1f2e',
    glow: '#ff8a3d',
    crest: 'flame',
    hook: 'A knight who fights with the last ember of a fallen forge.',
    speed: 1.0,
    power: 1.0,
    reach: 1.0,
    blurb: 'Balanced. Steady in every range.',
  },
  {
    id: 'bram',
    name: 'BRAM',
    title: 'Storm Brawler',
    main: '#2dd4bf',
    dark: '#0f766e',
    glow: '#38bdf8',
    crest: 'horn',
    hook: 'A dock brawler who learned to punch like a thunderstorm.',
    speed: 0.92,
    power: 1.15,
    reach: 0.95,
    blurb: 'Slow, but every hit lands like a storm.',
  },
  {
    id: 'sable',
    name: 'SABLE',
    title: 'Night Duelist',
    main: '#a78bfa',
    dark: '#5b21b6',
    glow: '#f0abfc',
    crest: 'moon',
    hook: 'A duelist who fights by moonlight, quick as a shadow.',
    speed: 1.15,
    power: 0.85,
    reach: 1.12,
    blurb: 'Fast feet, long reach. Hits light.',
  },
];

/** The two rooftops. Dusk is the original sunset arena; rain is a night
 * arena under a storm — same floor, darker sky, rain streaks. */
export const ARENAS = [
  {
    id: 'dusk',
    name: 'DUSK ROOFTOP',
    skyTop: '#171233',
    skyMid: '#4a2358',
    skyLow: '#b4503f',
    sun: '#ffb347',
    moon: '#f4ead8',
    skylineFar: '#2a1e4d',
    skylineNear: '#1c1436',
    floorTop: '#3a2c4e',
    floor: '#241a33',
    floorLine: '#4a3560',
    rain: false,
  },
  {
    id: 'rain',
    name: 'RAIN ROOFTOP',
    skyTop: '#060a1e',
    skyMid: '#14204a',
    skyLow: '#2c3f6e',
    sun: '#8ea2d8',
    moon: '#e8eefc',
    skylineFar: '#131a33',
    skylineNear: '#0b1026',
    floorTop: '#232c4a',
    floor: '#141a30',
    floorLine: '#33406e',
    rain: true,
  },
];

export const BEST_KEY = 'ember-clash.best';
