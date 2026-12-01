// Scrapyard Salvage — Kestrel-9: every tuning number, sector, rival and shop price in one
// place. The canvas is a fixed 1280x720 logical field; the left 944 px are the playfield and
// the right 336 px are the side HUD panel. Nothing here depends on the browser window size.

export const FIELD = { width: 1280, height: 720 };
export const TOPBAR = 54;
export const PLAY = { x: 0, y: TOPBAR, width: 944, height: FIELD.height - TOPBAR };
export const PANEL = { x: 944, width: FIELD.width - 944 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 15,
  speed: 360,
  accel: 2600,
  fireInterval: 0.16,
  bulletSpeed: 760,
  bulletDamage: 1,
  invulnerable: 1.6,
  magnetRadius: 70,
};

export const HULL_START = 3;
export const HULL_MAX = 5;

/** Seconds a kill or pickup keeps the combo chain alive; the meter drains over this window. */
export const COMBO_WINDOW = 3;
/** Chain steps per multiplier level: mult = 1 + min(7, floor(chain / 3)), so x1 .. x8. */
export const COMBO_PER_LEVEL = 3;
export const COMBO_MAX_MULT = 8;

export const CORE_VALUE = 10;
export const KILL_SCORE = 50;
export const ASTEROID_SCORE = 20;
export const BOSS_SCORE = 1000;

/** Six named sectors: each is one wave. Clear it to open the shop and fly to the next. */
export const SECTORS = [
  {
    name: 'DRIFT GATE',
    sub: 'Tutorial mix — learn to fly',
    objective: 'Clear all drones & mines',
    drones: 6, heavies: 0, asteroids: 4, mines: 0,
    droneHp: 2, droneSpeed: 95, spawnInterval: 1.1, flare: false, boss: false,
    rival: {
      name: 'SCRAPJACK',
      color: '#ffb454',
      barks: [
        'First come, first served, Vega.',
        'Those cores are mine, Kestrel.',
        'Scrapjack always collects.',
      ],
    },
  },
  {
    name: 'RUST FLATS',
    sub: 'Asteroid belt lanes',
    objective: 'Clear all drones & mines',
    drones: 9, heavies: 1, asteroids: 8, mines: 2,
    droneHp: 2, droneSpeed: 110, spawnInterval: 0.95, flare: false, boss: false,
    rival: {
      name: 'RUSTJAW',
      color: '#ff7a5c',
      barks: [
        'Your hull looks pre-dented.',
        'Rustjaw chews skiffs like yours.',
        'The Flats eat the slow, Vega.',
      ],
    },
  },
  {
    name: 'THE SHATTERED YARDS',
    sub: 'Minefields among the wrecks',
    objective: 'Clear all drones & mines',
    drones: 10, heavies: 2, asteroids: 6, mines: 8,
    droneHp: 3, droneSpeed: 120, spawnInterval: 0.85, flare: false, boss: false,
    rival: {
      name: 'MINEMOTHER',
      color: '#e06fd8',
      barks: [
        'Mind the pretty lights.',
        'My little ones love visitors.',
        'One blink, Vega. One blink.',
      ],
    },
  },
  {
    name: 'MINEFIELD OF SAINT ANSELM',
    sub: 'Dense mines, fast drones',
    objective: 'Clear all drones & mines',
    drones: 12, heavies: 2, asteroids: 8, mines: 14,
    droneHp: 3, droneSpeed: 135, spawnInterval: 0.75, flare: false, boss: false,
    rival: {
      name: 'SAINT ANSELM',
      color: '#8fd0ff',
      barks: [
        'The Ring provides.',
        'Salvage is prayer, Vega.',
        'Anselm keeps what Anselm finds.',
      ],
    },
  },
  {
    name: 'WRECK OF THE HALCYON',
    sub: 'Heavy drones under a solar flare',
    objective: 'Clear all drones & mines',
    drones: 12, heavies: 4, asteroids: 10, mines: 6,
    droneHp: 3, droneSpeed: 145, spawnInterval: 0.7, flare: true, boss: false,
    rival: {
      name: 'HALCYON GHOST',
      color: '#9df2c8',
      barks: [
        'You fly my grave.',
        'The Halcyon remembers, Vega.',
        'No salvage leaves this wreck.',
      ],
    },
  },
  {
    name: 'THE CORE VAULT',
    sub: 'Boss: SCRAPQUEEN-9',
    objective: 'Destroy SCRAPQUEEN-9',
    drones: 6, heavies: 2, asteroids: 4, mines: 4,
    droneHp: 3, droneSpeed: 140, spawnInterval: 0.9, flare: false, boss: true,
    rival: {
      name: 'SCRAPQUEEN-9',
      color: '#ffd94a',
      barks: [
        'Bow to the Queen of the Yard, little Kestrel.',
        'Every core in the Ring is mine.',
        'Kneel, Vega. Kneel.',
      ],
    },
  },
];

/** The between-waves shop: prices in credits. Plating stacks twice; the rest are one-offs. */
export const SHOP = [
  { id: 'plating', name: 'HULL PLATING', desc: '+1 max hull, repair 1 hull', price: 120, max: 2 },
  { id: 'magnet', name: 'MAGNET COIL', desc: 'Pickup radius x2.2', price: 150, max: 1 },
  { id: 'spread', name: 'SPREAD SHOT', desc: '3-way fire', price: 200, max: 1 },
];

export const BOSS = {
  radius: 64,
  hp: 130,
  speed: 70,
  spawnInterval: 5,
  fireInterval: 1.4,
  bulletSpeed: 300,
};

export const DRONE = {
  radius: 15,
  heavyRadius: 21,
  heavyHpBonus: 3,
  chaseRange: 280,
  fleeRange: 120,
  fireInterval: 2.2,
  bulletSpeed: 260,
};

export const ASTEROID = { minRadius: 16, maxRadius: 34, speed: 55, hp: 2 };
export const MINE = { radius: 13, armTime: 1.0, fuseTime: 0.5, triggerRange: 78, blastRadius: 96 };

/** How many of each thing can exist at once; pools are allocated once, at boot. */
export const POOLS = { bullets: 96, drones: 24, asteroids: 20, mines: 24, cores: 80, particles: 240, floaters: 24 };

export const PALETTE = {
  backdrop: '#070a12',
  space: '#0b1020',
  nebulaA: '#1a1440',
  nebulaB: '#0e2a33',
  star: '#dfe8ff',
  panel: '#121827',
  panelLine: '#2a3550',
  text: '#eef2fa',
  muted: '#93a0bd',
  dim: '#5d6b8c',
  gold: '#ffd94a',
  core: '#7dfcd0',
  player: '#6fd3ff',
  bullet: '#bfe9ff',
  enemyBullet: '#ff8a7a',
  asteroid: '#8a7a68',
  asteroidDark: '#5c5145',
  mine: '#ff5c7a',
  danger: '#ff5c5c',
  shop: '#ffd94a',
  flare: '#ff9a3d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'scrapyard-salvage-kestrel9.best';
