// The screenshot scenes behind ?shot=cover|shop|boss|over. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot (fly
// toward the nearest core, keep clear of mines and drones, aim at the nearest drone and fire),
// so the frame is what a short game really looks like and the same seed always gives the same
// frame. A little deterministic dressing (credits, combo, hull) puts each scene at the exact
// moment the brief wants: mid-action, busy, readable.
import { PLAY, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_SHOP, SCREEN_TITLE } from './render.js';

const SAMPLE = 1 / 30;

/** Nearest active thing of a kind, by distance from the player. */
function nearest(state, pool) {
  let best = null;
  let bestD = Infinity;
  for (const item of pool) {
    if (!item.active) continue;
    const dx = item.x - state.player.x;
    const dy = item.y - state.player.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = item; }
  }
  return best;
}

/** Steer toward the nearest core (or the field centre), away from the nearest mine. */
function autopilot(state) {
  const player = state.player;
  const core = nearest(state, state.cores);
  const mine = nearest(state, state.mines);
  let tx = core ? core.x : PLAY.x + PLAY.width / 2;
  let ty = core ? core.y : PLAY.y + PLAY.height / 2;
  if (mine) {
    const dx = player.x - mine.x;
    const dy = player.y - mine.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 150) { tx = player.x + (dx / d) * 200; ty = player.y + (dy / d) * 200; }
  }
  const mx = tx > player.x + 14 ? 1 : tx < player.x - 14 ? -1 : 0;
  const my = ty > player.y + 14 ? 1 : ty < player.y - 14 ? -1 : 0;
  const drone = nearest(state, state.drones);
  const boss = state.bossState.active ? state.bossState : null;
  const target = boss || drone;
  return {
    mx, my,
    aimX: target ? target.x : player.x,
    aimY: target ? target.y : player.y - 100,
    fire: target !== null,
  };
}

/** Run the autopilot for `seconds`, stopping early on game over. Returns true if it ended. */
function playFor(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.step(STEP, autopilot(world.state), false) & EVENT_OVER) return true;
  }
  return world.state.over;
}

/** Make sure the field looks busy: top up cores, drones and asteroids to at least `n` each. */
function ensureBusy(world, n) {
  const state = world.state;
  let guard = 0;
  while (state.cores.filter((c) => c.active).length < n && guard < 40) {
    guard += 1;
    const c = state.cores.find((item) => !item.active);
    if (!c) break;
    c.active = true;
    c.x = PLAY.x + 80 + (guard * 137) % (PLAY.width - 160);
    c.y = PLAY.y + 70 + (guard * 89) % (PLAY.height - 140);
    c.vx = 0; c.vy = 0; c.value = 10; c.pulse = guard;
  }
  guard = 0;
  while (state.drones.filter((d) => d.active).length < 3 && guard < 12) {
    guard += 1;
    const d = state.drones.find((item) => !item.active);
    if (!d) break;
    d.active = true;
    d.heavy = false;
    d.hp = 3; d.maxHp = 3;
    d.radius = 15;
    d.x = PLAY.x + 140 + guard * 170;
    d.y = PLAY.y + 110 + (guard % 3) * 130;
    d.vx = 0; d.vy = 0;
    d.angle = 0.6 * guard;
    d.intent = 'chase';
    d.fireCooldown = 2;
    d.patrolAngle = guard;
  }
  guard = 0;
  while (state.mines.filter((m) => m.active).length < 3 && guard < 12) {
    guard += 1;
    const m = state.mines.find((item) => !item.active);
    if (!m) break;
    m.active = true;
    m.x = PLAY.x + 150 + guard * 240;
    m.y = PLAY.y + 130 + (guard % 2) * 260;
    m.radius = 13;
    m.arm = 0;
    m.fuse = 0;
    m.blink = guard * 1.3;
  }
  guard = 0;
  while (state.asteroids.filter((a) => a.active).length < 3 && guard < 20) {
    guard += 1;
    const a = state.asteroids.find((item) => !item.active);
    if (!a) break;
    a.active = true;
    a.x = PLAY.x + 120 + guard * 190;
    a.y = PLAY.y + 120 + guard * 110;
    a.vx = 20; a.vy = 12; a.radius = 24 + guard * 3; a.rot = guard; a.vr = 0.3; a.hp = 2; a.seed = guard * 7;
  }
}

/**
 * Set `world` to the named scene (cover, shop, boss or over; any other name is the title) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'cover') {
    // Sector 3, The Shattered Yards, mid-action: rival MINEMOTHER's minefield, combo x5,
    // credits ~340, hull 2/3, cores on the field.
    world.startSector(2);
    playFor(world, 16);
    if (state.over) {
      // The autopilot died in the minefield: restart the sector and play a shorter run.
      world.reset();
      world.startSector(2);
      playFor(world, 7);
      state.over = false;
    }
    state.score = 12480;
    state.credits = 340;
    state.coresGross = 340;
    state.coresCollected = 34;
    state.combo.chain = 12;
    state.combo.timer = 2.4;
    state.combo.mult = 5;
    state.player.hull = 2;
    ensureBusy(world, 7);
    return { screen: SCREEN_PLAY, best: 12480 };
  }
  if (name === 'shop') {
    // Sector 1 cleared by the autopilot: the shop opens with 3 priced upgrades and credits
    // to spend.
    playFor(world, 90);
    if (!state.shopOpen) {
      // The autopilot may still be fighting, or may have died: restart fresh and force the
      // clear so the shop is the scene.
      if (state.over) world.reset();
      for (const d of state.drones) d.active = false;
      for (const a of state.asteroids) a.active = false;
      for (const m of state.mines) m.active = false;
      state.spawnQueue.drones = 0;
      state.spawnQueue.heavies = 0;
      state.spawnQueue.asteroids = 0;
      state.spawnQueue.mines = 0;
      world.step(STEP, { mx: 0, my: 0, fire: false }, false);
    }
    state.score = 4860;
    state.credits = 420;
    state.coresGross = 420;
    state.coresCollected = 42;
    state.player.hull = 3;
    return { screen: SCREEN_SHOP, best: 4860 };
  }
  if (name === 'boss') {
    // Sector 6, The Core Vault: SCRAPQUEEN-9 sweeping her arms, escort drones in, hull 2/3.
    world.startSector(5);
    playFor(world, 10);
    if (state.over) {
      world.reset();
      world.startSector(5);
      state.over = false;
    }
    state.score = 31240;
    state.credits = 610;
    state.coresGross = 610;
    state.coresCollected = 61;
    state.combo.chain = 15;
    state.combo.timer = 2.1;
    state.combo.mult = 6;
    state.player.hull = 2;
    ensureBusy(world, 5);
    return { screen: SCREEN_PLAY, best: 31240 };
  }
  if (name === 'over') {
    // A hurried run through sector 3 that ends in the scrapyard: the game-over screen with
    // a big final score.
    world.startSector(2);
    playFor(world, 240);
    if (!state.over) {
      // Still flying (or shopping): end the run the hard way, with a mine on the hull.
      state.shopOpen = false;
      state.sectorState = 'fight';
      state.player.hull = 1;
      state.player.invulnerable = 0;
      const m = state.mines.find((item) => !item.active) || state.mines[0];
      m.active = true;
      m.x = state.player.x; m.y = state.player.y;
      m.arm = 0; m.fuse = 0.05; m.blink = 0;
      for (let i = 0; i < 300 && !state.over; i += 1) {
        world.step(STEP, { mx: 0, my: 0, fire: false }, false);
      }
      if (!state.over) { state.player.hull = 0; state.over = true; }
    }
    state.score = 9870;
    return { screen: SCREEN_OVER, best: 9870 };
  }
  for (let i = 0; i < 5 / STEP; i += 1) world.step(STEP, { mx: 0, my: 0, fire: false }, true);
  return { screen: SCREEN_TITLE, best: 0 };
}
