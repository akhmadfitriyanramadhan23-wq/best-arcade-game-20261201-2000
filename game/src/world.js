// Scrapyard Salvage — Kestrel-9: the rules and state, with no drawing and no browser in it.
// Captain Vega's salvage skiff flies a sector of the Meridian Ring scrapyard: drones patrol,
// chase and flee; asteroids drift; mines arm and explode; destroyed wrecks drop glowing cores
// worth credits; kills and pickups chained inside 3 s raise the combo multiplier x1..x8. Clear
// a sector to open the shop, spend credits on upgrades, then fly the next sector. The boss,
// SCRAPQUEEN-9, waits in sector 6. step() advances one fixed step and returns what happened as
// bit flags, so the caller can react (sounds, announcements) without the world knowing about
// screens or sound. Nothing here allocates after createWorld returns: every pool is fixed.

import {
  ASTEROID, BOSS, COMBO_MAX_MULT, COMBO_PER_LEVEL, COMBO_WINDOW, CORE_VALUE, DRONE,
  FIELD, HULL_MAX, HULL_START, MINE, PANEL, PLAY, PLAYER, POOLS, SECTORS, SHOP,
  ASTEROID_SCORE, BOSS_SCORE, KILL_SCORE,
} from './config.js';

export const KIND_DRONE = 0;
export const KIND_ASTEROID = 1;
export const KIND_MINE = 2;
export const KIND_CORE = 3;
export const KIND_BULLET = 4;
export const KIND_BOSS = 5;

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_KILL = 4;
export const EVENT_WAVECLEAR = 8;
export const EVENT_OVER = 16;
export const EVENT_BUY = 32;
export const EVENT_FLARE = 64;
export const EVENT_BOSS = 128;
export const EVENT_DENIED = 256;

const TAU = Math.PI * 2;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function createWorld(random) {
  const player = {
    x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2,
    hull: HULL_START, maxHull: HULL_START, invulnerable: 0, fireCooldown: 0, radius: PLAYER.radius,
  };
  const bullets = [];
  for (let i = 0; i < POOLS.bullets; i += 1) bullets.push({ active: false, foe: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, damage: 1 });
  const drones = [];
  for (let i = 0; i < POOLS.drones; i += 1) drones.push({ active: false, heavy: false, x: 0, y: 0, vx: 0, vy: 0, hp: 1, maxHp: 1, radius: 15, angle: 0, intent: 'patrol', fireCooldown: 0, patrolAngle: 0 });
  const asteroids = [];
  for (let i = 0; i < POOLS.asteroids; i += 1) asteroids.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, radius: 20, rot: 0, vr: 0, hp: 2, seed: 0 });
  const mines = [];
  for (let i = 0; i < POOLS.mines; i += 1) mines.push({ active: false, x: 0, y: 0, radius: MINE.radius, arm: 0, fuse: 0, blink: 0 });
  const cores = [];
  for (let i = 0; i < POOLS.cores; i += 1) cores.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, value: CORE_VALUE, pulse: 0 });
  const particles = [];
  for (let i = 0; i < POOLS.particles; i += 1) particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#ffffff' });
  const floaters = [];
  for (let i = 0; i < POOLS.floaters; i += 1) floaters.push({ active: false, x: 0, y: 0, text: '', life: 0, color: '#ffffff' });
  const stars = [];
  for (let i = 0; i < 90; i += 1) stars.push({ x: random() * FIELD.width, y: random() * FIELD.height, size: 0.6 + random() * 1.6, twinkle: random() * TAU });

  const state = {
    player, bullets, drones, asteroids, mines, cores, particles, floaters, stars,
    sector: 0, sectorState: 'fight', shopOpen: false, over: false, victory: false,
    score: 0, credits: 0, coresCollected: 0, coresGross: 0, spent: 0,
    combo: { chain: 0, timer: 0, mult: 1 },
    upgrades: { plating: 0, magnet: 0, spread: 0 },
    boss: null,
    bossState: { active: false, x: 0, y: 0, vx: 0, vy: 0, hp: BOSS.hp, maxHp: BOSS.hp, phase: 1, radius: BOSS.radius, angle: 0, armAngle: 0, spawnCooldown: 0, fireCooldown: 0 },
    spawnQueue: { drones: 0, heavies: 0, asteroids: 0, mines: 0, timer: 0 },
    flare: { active: false, timer: 0, nextIn: 9 },
    kills: 0, shotsFired: 0, hitsLanded: 0,
    shake: 0, elapsed: 0, time: 0,
    rival: SECTORS[0].rival, barkIndex: 0, barkTimer: 0,
  };

  function free(pool) {
    for (let i = 0; i < pool.length; i += 1) if (!pool[i].active) return pool[i];
    return null;
  }

  function spawnParticle(x, y, color, count, speed, size, life) {
    for (let i = 0; i < count; i += 1) {
      const p = free(particles);
      if (p === null) return;
      const a = random() * TAU;
      const s = speed * (0.3 + random() * 0.7);
      p.active = true;
      p.x = x; p.y = y;
      p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s;
      p.life = life * (0.6 + random() * 0.6); p.maxLife = p.life;
      p.size = size * (0.6 + random() * 0.8);
      p.color = color;
    }
  }

  function spawnFloater(x, y, text, color) {
    const f = free(floaters);
    if (f === null) return;
    f.active = true;
    f.x = x; f.y = y; f.text = text; f.life = 1.1; f.color = color;
  }

  function spawnCore(x, y) {
    const c = free(cores);
    if (c === null) return;
    const a = random() * TAU;
    c.active = true;
    c.x = x; c.y = y;
    c.vx = Math.cos(a) * 60; c.vy = Math.sin(a) * 60;
    c.value = CORE_VALUE;
    c.pulse = random() * TAU;
  }

  function dropCores(x, y, count) {
    for (let i = 0; i < count; i += 1) spawnCore(x + (random() - 0.5) * 24, y + (random() - 0.5) * 24);
  }

  function comboMult() {
    return 1 + Math.min(COMBO_MAX_MULT - 1, Math.floor(state.combo.chain / COMBO_PER_LEVEL));
  }

  function raiseCombo() {
    state.combo.chain += 1;
    state.combo.timer = COMBO_WINDOW;
    state.combo.mult = comboMult();
  }

  function spawnDrone(heavy) {
    const d = free(drones);
    if (d === null) return;
    const sector = SECTORS[state.sector];
    const edge = Math.floor(random() * 4);
    if (edge === 0) { d.x = PLAY.x + 40 + random() * (PLAY.width - 80); d.y = PLAY.y + 30; }
    else if (edge === 1) { d.x = PLAY.x + 40 + random() * (PLAY.width - 80); d.y = PLAY.y + PLAY.height - 30; }
    else if (edge === 2) { d.x = PLAY.x + 30; d.y = PLAY.y + 40 + random() * (PLAY.height - 80); }
    else { d.x = PLAY.x + PLAY.width - 30; d.y = PLAY.y + 40 + random() * (PLAY.height - 80); }
    d.active = true;
    d.heavy = heavy;
    d.hp = sector.droneHp + (heavy ? DRONE.heavyHpBonus : 0);
    d.maxHp = d.hp;
    d.radius = heavy ? DRONE.heavyRadius : DRONE.radius;
    d.vx = 0; d.vy = 0;
    d.angle = random() * TAU;
    d.intent = 'patrol';
    d.fireCooldown = 1 + random() * 1.5;
    d.patrolAngle = random() * TAU;
  }

  function spawnAsteroid() {
    const a = free(asteroids);
    if (a === null) return;
    a.active = true;
    a.x = PLAY.x + 40 + random() * (PLAY.width - 80);
    a.y = PLAY.y + 40 + random() * (PLAY.height - 80);
    const angle = random() * TAU;
    const speed = ASTEROID.speed * (0.6 + random() * 0.8);
    a.vx = Math.cos(angle) * speed;
    a.vy = Math.sin(angle) * speed;
    a.radius = ASTEROID.minRadius + random() * (ASTEROID.maxRadius - ASTEROID.minRadius);
    a.rot = random() * TAU;
    a.vr = (random() - 0.5) * 1.6;
    a.hp = ASTEROID.hp;
    a.seed = random() * 100;
  }

  function spawnMine() {
    const m = free(mines);
    if (m === null) return;
    m.active = true;
    m.x = PLAY.x + 50 + random() * (PLAY.width - 100);
    m.y = PLAY.y + 50 + random() * (PLAY.height - 100);
    m.radius = MINE.radius;
    m.arm = MINE.armTime;
    m.fuse = 0;
    m.blink = random() * TAU;
  }

  function spawnBullet(x, y, angle, speed, foe, damage) {
    const b = free(bullets);
    if (b === null) return;
    b.active = true;
    b.foe = foe;
    b.x = x; b.y = y;
    b.vx = Math.cos(angle) * speed;
    b.vy = Math.sin(angle) * speed;
    b.life = 1.6;
    b.damage = damage;
  }

  function firePlayer(aimX, aimY) {
    if (player.fireCooldown > 0) return;
    player.fireCooldown = PLAYER.fireInterval;
    const base = Math.atan2(aimY - player.y, aimX - player.x);
    player.angle = base;
    const angles = state.upgrades.spread > 0 ? [-0.22, 0, 0.22] : [0];
    for (const offset of angles) {
      spawnBullet(
        player.x + Math.cos(base + offset) * (player.radius + 6),
        player.y + Math.sin(base + offset) * (player.radius + 6),
        base + offset, PLAYER.bulletSpeed, false, PLAYER.bulletDamage,
      );
    }
    state.shotsFired += 1;
  }

  function damagePlayer() {
    if (player.invulnerable > 0 || state.over) return 0;
    player.hull -= 1;
    player.invulnerable = PLAYER.invulnerable;
    state.shake = 10;
    state.combo.chain = 0;
    state.combo.timer = 0;
    state.combo.mult = 1;
    spawnParticle(player.x, player.y, '#ff8a7a', 22, 260, 3, 0.6);
    if (player.hull <= 0) {
      player.hull = 0;
      state.over = true;
      spawnParticle(player.x, player.y, '#6fd3ff', 60, 380, 4, 1.1);
      spawnParticle(player.x, player.y, '#ffd94a', 40, 300, 3, 0.9);
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function killDrone(d) {
    d.active = false;
    state.kills += 1;
    raiseCombo();
    const gained = KILL_SCORE * state.combo.mult;
    state.score += gained;
    spawnFloater(d.x, d.y - 14, `+${gained}`, '#ffd94a');
    spawnParticle(d.x, d.y, d.heavy ? '#ff9a5c' : '#ffb454', 26, 300, 3, 0.7);
    dropCores(d.x, d.y, d.heavy ? 3 : 1 + (random() < 0.5 ? 1 : 0));
  }

  function killAsteroid(a) {
    a.active = false;
    raiseCombo();
    const gained = ASTEROID_SCORE * state.combo.mult;
    state.score += gained;
    spawnFloater(a.x, a.y - 10, `+${gained}`, '#ffd94a');
    spawnParticle(a.x, a.y, '#b8a88f', 20, 240, 3, 0.6);
    dropCores(a.x, a.y, 1 + (random() < 0.4 ? 1 : 0));
  }

  function explodeMine(m) {
    m.active = false;
    spawnParticle(m.x, m.y, '#ff5c7a', 34, 380, 4, 0.8);
    spawnParticle(m.x, m.y, '#ffd94a', 18, 260, 3, 0.5);
    state.shake = Math.max(state.shake, 7);
    if (dist2(m.x, m.y, player.x, player.y) < MINE.blastRadius * MINE.blastRadius) {
      return damagePlayer();
    }
    return 0;
  }

  function spawnBoss() {
    const b = state.bossState;
    b.active = true;
    b.x = PLAY.x + PLAY.width / 2;
    b.y = PLAY.y + 110;
    b.vx = 0; b.vy = 0;
    b.hp = BOSS.hp; b.maxHp = BOSS.hp;
    b.phase = 1;
    b.angle = Math.PI / 2;
    b.armAngle = 0;
    b.spawnCooldown = 4;
    b.fireCooldown = 2;
    state.boss = b;
  }

  function startSector(index) {
    const sector = SECTORS[index];
    state.sector = index;
    state.sectorState = 'fight';
    state.shopOpen = false;
    state.rival = sector.rival;
    state.barkIndex = 0;
    state.barkTimer = 0;
    for (const d of drones) d.active = false;
    for (const a of asteroids) a.active = false;
    for (const m of mines) m.active = false;
    for (const c of cores) c.active = false;
    for (const b of bullets) b.active = false;
    state.bossState.active = false;
    state.boss = null;
    state.spawnQueue.drones = sector.drones;
    state.spawnQueue.heavies = sector.heavies;
    state.spawnQueue.asteroids = sector.asteroids;
    state.spawnQueue.mines = sector.mines;
    state.spawnQueue.timer = 0.6;
    state.flare.active = false;
    state.flare.timer = 0;
    state.flare.nextIn = 9 + random() * 4;
    player.x = PLAY.x + PLAY.width / 2;
    player.y = PLAY.y + PLAY.height - 90;
    player.vx = 0; player.vy = 0;
    player.angle = -Math.PI / 2;
    player.invulnerable = 1;
    if (sector.boss) spawnBoss();
  }

  function reset() {
    player.hull = HULL_START;
    player.maxHull = HULL_START;
    player.invulnerable = 0;
    player.fireCooldown = 0;
    state.score = 0;
    state.credits = 0;
    state.coresCollected = 0;
    state.coresGross = 0;
    state.spent = 0;
    state.combo.chain = 0;
    state.combo.timer = 0;
    state.combo.mult = 1;
    state.upgrades.plating = 0;
    state.upgrades.magnet = 0;
    state.upgrades.spread = 0;
    state.over = false;
    state.victory = false;
    state.kills = 0;
    state.shotsFired = 0;
    state.hitsLanded = 0;
    state.elapsed = 0;
    state.time = 0;
    state.shake = 0;
    for (const p of particles) p.active = false;
    for (const f of floaters) f.active = false;
    startSector(0);
  }

  /** Buy a shop item by index (0, 1, 2). Returns EVENT_BUY, EVENT_DENIED, or 0. */
  function buyItem(index) {
    if (!state.shopOpen || index < 0 || index >= SHOP.length) return 0;
    const item = SHOP[index];
    const owned = item.id === 'plating' ? state.upgrades.plating : state.upgrades[item.id];
    if (owned >= item.max || state.credits < item.price) return EVENT_DENIED;
    state.credits -= item.price;
    state.spent += item.price;
    if (item.id === 'plating') {
      state.upgrades.plating += 1;
      player.maxHull = Math.min(HULL_MAX, player.maxHull + 1);
      player.hull = Math.min(player.maxHull, player.hull + 1);
    } else {
      state.upgrades[item.id] += 1;
    }
    return EVENT_BUY;
  }

  /** Leave the shop and fly the next sector. */
  function nextSector() {
    if (!state.shopOpen) return;
    state.shopOpen = false;
    startSector(Math.min(SECTORS.length - 1, state.sector + 1));
  }

  function sectorCleared() {
    return state.spawnQueue.drones === 0 && state.spawnQueue.heavies === 0
      && state.spawnQueue.asteroids === 0 && state.spawnQueue.mines === 0
      && !drones.some((d) => d.active) && !asteroids.some((a) => a.active)
      && !mines.some((m) => m.active) && !state.bossState.active;
  }

  function updateFlare(dt) {
    const sector = SECTORS[state.sector];
    if (!sector.flare) return 0;
    if (state.flare.active) {
      state.flare.timer -= dt;
      if (state.flare.timer <= 0) {
        state.flare.active = false;
        state.flare.nextIn = 10 + random() * 5;
      }
      return 0;
    }
    state.flare.nextIn -= dt;
    if (state.flare.nextIn <= 0) {
      state.flare.active = true;
      state.flare.timer = 6;
      return EVENT_FLARE;
    }
    return 0;
  }

  function updateSpawning(dt) {
    const sector = SECTORS[state.sector];
    const q = state.spawnQueue;
    if (q.drones === 0 && q.heavies === 0 && q.asteroids === 0 && q.mines === 0) return;
    q.timer -= dt * (state.flare.active ? 1.6 : 1);
    if (q.timer > 0) return;
    q.timer = sector.spawnInterval * (0.8 + random() * 0.4);
    if (q.drones > 0) { spawnDrone(false); q.drones -= 1; }
    else if (q.heavies > 0) { spawnDrone(true); q.heavies -= 1; }
    else if (q.asteroids > 0) { spawnAsteroid(); q.asteroids -= 1; }
    else if (q.mines > 0) { spawnMine(); q.mines -= 1; }
  }

  function updatePlayer(dt, ctl) {
    const mx = clamp(ctl.mx || 0, -1, 1);
    const my = clamp(ctl.my || 0, -1, 1);
    const len = Math.hypot(mx, my) || 1;
    player.vx += (mx / len) * PLAYER.accel * dt * (mx !== 0 || my !== 0 ? 1 : 0);
    player.vy += (my / len) * PLAYER.accel * dt * (mx !== 0 || my !== 0 ? 1 : 0);
    const damp = Math.pow(0.0015, dt);
    player.vx *= damp;
    player.vy *= damp;
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > PLAYER.speed) {
      player.vx = (player.vx / speed) * PLAYER.speed;
      player.vy = (player.vy / speed) * PLAYER.speed;
    }
    player.x = clamp(player.x + player.vx * dt, PLAY.x + player.radius, PLAY.x + PLAY.width - player.radius);
    player.y = clamp(player.y + player.vy * dt, PLAY.y + player.radius, PLAY.y + PLAY.height - player.radius);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.fireCooldown > 0) player.fireCooldown -= dt;
    if (ctl.fire) firePlayer(ctl.aimX ?? player.x, ctl.aimY ?? player.y - 100);
  }

  function updateDrones(dt) {
    const sector = SECTORS[state.sector];
    for (const d of drones) {
      if (!d.active) continue;
      const dPlayer = Math.sqrt(dist2(d.x, d.y, player.x, player.y));
      if (d.hp <= 1 && dPlayer < DRONE.fleeRange) d.intent = 'flee';
      else if (dPlayer < DRONE.chaseRange) d.intent = 'chase';
      else d.intent = 'patrol';
      let ax = 0;
      let ay = 0;
      if (d.intent === 'chase') {
        ax = (player.x - d.x) / (dPlayer || 1);
        ay = (player.y - d.y) / (dPlayer || 1);
      } else if (d.intent === 'flee') {
        ax = (d.x - player.x) / (dPlayer || 1);
        ay = (d.y - player.y) / (dPlayer || 1);
      } else {
        d.patrolAngle += dt * 0.5;
        ax = Math.cos(d.patrolAngle);
        ay = Math.sin(d.patrolAngle);
      }
      const speed = sector.droneSpeed * (d.heavy ? 0.7 : 1);
      d.vx += ax * speed * 2.4 * dt;
      d.vy += ay * speed * 2.4 * dt;
      const damp = Math.pow(0.01, dt);
      d.vx *= damp;
      d.vy *= damp;
      const s = Math.hypot(d.vx, d.vy);
      if (s > speed) { d.vx = (d.vx / s) * speed; d.vy = (d.vy / s) * speed; }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.x = clamp(d.x, PLAY.x + d.radius, PLAY.x + PLAY.width - d.radius);
      d.y = clamp(d.y, PLAY.y + d.radius, PLAY.y + PLAY.height - d.radius);
      d.angle = Math.atan2(d.vy, d.vx);
      d.fireCooldown -= dt;
      if (d.intent === 'chase' && d.fireCooldown <= 0 && dPlayer < 420 && !state.over) {
        const angle = Math.atan2(player.y - d.y, player.x - d.x);
        spawnBullet(d.x, d.y, angle, DRONE.bulletSpeed, true, 1);
        d.fireCooldown = DRONE.fireInterval * (0.8 + random() * 0.5);
      }
      if (dist2(d.x, d.y, player.x, player.y) < (d.radius + player.radius) * (d.radius + player.radius)) {
        const events = damagePlayer();
        if (events !== 0) return events;
      }
    }
    return 0;
  }

  function updateBoss(dt) {
    const b = state.bossState;
    if (!b.active) return 0;
    b.phase = b.hp > (BOSS.hp * 2) / 3 ? 1 : b.hp > BOSS.hp / 3 ? 2 : 3;
    const speed = BOSS.speed * (1 + (b.phase - 1) * 0.45);
    const targetX = PLAY.x + PLAY.width / 2 + Math.sin(state.time * 0.5) * 260;
    const targetY = PLAY.y + 120 + Math.sin(state.time * 0.9) * 46;
    b.vx += clamp(targetX - b.x, -1, 1) * speed * 2 * dt;
    b.vy += clamp(targetY - b.y, -1, 1) * speed * 2 * dt;
    const damp = Math.pow(0.02, dt);
    b.vx *= damp;
    b.vy *= damp;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.armAngle += dt * (1.2 + b.phase * 0.5);
    b.angle = Math.atan2(player.y - b.y, player.x - b.x);
    b.spawnCooldown -= dt;
    if (b.spawnCooldown <= 0 && state.spawnQueue.drones + state.spawnQueue.heavies < 4) {
      spawnDrone(false);
      b.spawnCooldown = BOSS.spawnInterval / b.phase;
    }
    b.fireCooldown -= dt;
    if (b.fireCooldown <= 0 && !state.over) {
      const spread = b.phase === 3 ? 5 : 3;
      for (let i = 0; i < spread; i += 1) {
        const offset = (i - (spread - 1) / 2) * 0.28;
        spawnBullet(b.x, b.y + b.radius * 0.5, b.angle + offset, BOSS.bulletSpeed, true, 1);
      }
      b.fireCooldown = BOSS.fireInterval / (1 + (b.phase - 1) * 0.3);
    }
    if (dist2(b.x, b.y, player.x, player.y) < (b.radius * 0.8 + player.radius) * (b.radius * 0.8 + player.radius)) {
      return damagePlayer();
    }
    return 0;
  }

  function updateAsteroids(dt) {
    for (const a of asteroids) {
      if (!a.active) continue;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rot += a.vr * dt;
      if (a.x < PLAY.x + a.radius) { a.x = PLAY.x + a.radius; a.vx = Math.abs(a.vx); }
      if (a.x > PLAY.x + PLAY.width - a.radius) { a.x = PLAY.x + PLAY.width - a.radius; a.vx = -Math.abs(a.vx); }
      if (a.y < PLAY.y + a.radius) { a.y = PLAY.y + a.radius; a.vy = Math.abs(a.vy); }
      if (a.y > PLAY.y + PLAY.height - a.radius) { a.y = PLAY.y + PLAY.height - a.radius; a.vy = -Math.abs(a.vy); }
      if (dist2(a.x, a.y, player.x, player.y) < (a.radius + player.radius * 0.7) * (a.radius + player.radius * 0.7)) {
        const events = damagePlayer();
        if (events !== 0) return events;
      }
    }
    return 0;
  }

  function updateMines(dt) {
    let events = 0;
    for (const m of mines) {
      if (!m.active) continue;
      m.blink += dt * 6;
      if (m.arm > 0) { m.arm -= dt; continue; }
      const dPlayer = Math.sqrt(dist2(m.x, m.y, player.x, player.y));
      if (m.fuse > 0) {
        m.fuse -= dt;
        if (m.fuse <= 0) events |= explodeMine(m);
        continue;
      }
      if (dPlayer < MINE.triggerRange) m.fuse = MINE.fuseTime;
    }
    return events;
  }

  function updateBullets(dt) {
    let events = 0;
    for (const b of bullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < PLAY.x - 20 || b.x > PLAY.x + PLAY.width + 20 || b.y < PLAY.y - 20 || b.y > PLAY.y + PLAY.height + 20) {
        b.active = false;
        continue;
      }
      if (b.foe) {
        if (dist2(b.x, b.y, player.x, player.y) < (player.radius * 0.8) * (player.radius * 0.8)) {
          b.active = false;
          events |= damagePlayer();
          if (events & EVENT_OVER) return events;
        }
        continue;
      }
      for (const d of drones) {
        if (!d.active) continue;
        if (dist2(b.x, b.y, d.x, d.y) < (d.radius + 4) * (d.radius + 4)) {
          b.active = false;
          d.hp -= b.damage;
          state.hitsLanded += 1;
          spawnParticle(b.x, b.y, '#ffd94a', 4, 160, 2, 0.3);
          if (d.hp <= 0) { killDrone(d); events |= EVENT_KILL; }
          break;
        }
      }
      if (!b.active) continue;
      for (const a of asteroids) {
        if (!a.active) continue;
        if (dist2(b.x, b.y, a.x, a.y) < (a.radius + 4) * (a.radius + 4)) {
          b.active = false;
          a.hp -= b.damage;
          state.hitsLanded += 1;
          spawnParticle(b.x, b.y, '#b8a88f', 4, 160, 2, 0.3);
          if (a.hp <= 0) { killAsteroid(a); events |= EVENT_KILL; }
          break;
        }
      }
      if (!b.active) continue;
      for (const m of mines) {
        if (!m.active || m.arm > 0) continue;
        if (dist2(b.x, b.y, m.x, m.y) < (m.radius + 6) * (m.radius + 6)) {
          b.active = false;
          events |= explodeMine(m);
          break;
        }
      }
      if (!b.active) continue;
      const boss = state.bossState;
      if (boss.active && dist2(b.x, b.y, boss.x, boss.y) < (boss.radius + 4) * (boss.radius + 4)) {
        b.active = false;
        boss.hp -= b.damage;
        state.hitsLanded += 1;
        spawnParticle(b.x, b.y, '#ffd94a', 6, 200, 3, 0.35);
        if (boss.hp <= 0) {
          boss.active = false;
          state.boss = null;
          state.score += BOSS_SCORE * state.combo.mult;
          spawnFloater(boss.x, boss.y, `+${BOSS_SCORE * state.combo.mult}`, '#ffd94a');
          spawnParticle(boss.x, boss.y, '#ffd94a', 70, 420, 5, 1.2);
          spawnParticle(boss.x, boss.y, '#ff5c7a', 50, 340, 4, 1.0);
          dropCores(boss.x, boss.y, 8);
          events |= EVENT_KILL | EVENT_BOSS;
        }
      }
    }
    return events;
  }

  function updateCores(dt) {
    const magnetR = PLAYER.magnetRadius * (state.upgrades.magnet > 0 ? 2.2 : 1);
    for (const c of cores) {
      if (!c.active) continue;
      c.pulse += dt * 5;
      const dPlayer = Math.sqrt(dist2(c.x, c.y, player.x, player.y));
      if (dPlayer < magnetR) {
        const pull = 520 * (1 - dPlayer / magnetR) + 120;
        c.vx += ((player.x - c.x) / (dPlayer || 1)) * pull * dt * 4;
        c.vy += ((player.y - c.y) / (dPlayer || 1)) * pull * dt * 4;
      }
      const damp = Math.pow(0.1, dt);
      c.vx *= damp;
      c.vy *= damp;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (dPlayer < player.radius + 12) {
        c.active = false;
        state.credits += c.value;
        state.coresGross += c.value;
        state.coresCollected += 1;
        raiseCombo();
        const gained = c.value * state.combo.mult;
        state.score += gained;
        spawnFloater(c.x, c.y - 10, `+${gained}`, '#7dfcd0');
        return EVENT_PICKUP;
      }
    }
    return 0;
  }

  function updateParticles(dt) {
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.2, dt);
      p.vy *= Math.pow(0.2, dt);
    }
    for (const f of floaters) {
      if (!f.active) continue;
      f.life -= dt;
      f.y -= 34 * dt;
      if (f.life <= 0) f.active = false;
    }
  }

  /**
   * One fixed step. `ctl` is { mx, my, aimX, aimY, fire } in playfield space. With `harmless`
   * set (the title screen's backdrop) things drift but nothing touches the player and nothing
   * scores. Returns EVENT_* bit flags.
   */
  function step(dt, ctl, harmless) {
    let events = 0;
    state.time += dt;
    state.elapsed += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);
    if (state.combo.timer > 0) {
      state.combo.timer -= dt;
      if (state.combo.timer <= 0) {
        state.combo.chain = 0;
        state.combo.mult = 1;
      }
    }
    state.barkTimer += dt;
    if (state.barkTimer > 4.5) {
      state.barkTimer = 0;
      state.barkIndex = (state.barkIndex + 1) % state.rival.barks.length;
    }
    updateParticles(dt);
    if (state.over || state.shopOpen) return events;
    if (harmless) {
      updateSpawning(dt);
      for (const d of drones) {
        if (!d.active) continue;
        d.patrolAngle += dt * 0.5;
        d.x += Math.cos(d.patrolAngle) * 40 * dt;
        d.y += Math.sin(d.patrolAngle) * 40 * dt;
        d.x = clamp(d.x, PLAY.x + d.radius, PLAY.x + PLAY.width - d.radius);
        d.y = clamp(d.y, PLAY.y + d.radius, PLAY.y + PLAY.height - d.radius);
      }
      return events;
    }
    events |= updateFlare(dt);
    updateSpawning(dt);
    updatePlayer(dt, ctl || { mx: 0, my: 0, fire: false });
    events |= updateDrones(dt);
    if (events & EVENT_OVER) return events;
    events |= updateBoss(dt);
    if (events & EVENT_OVER) return events;
    events |= updateAsteroids(dt);
    if (events & EVENT_OVER) return events;
    events |= updateMines(dt);
    if (events & EVENT_OVER) return events;
    events |= updateBullets(dt);
    if (events & EVENT_OVER) return events;
    events |= updateCores(dt);
    if (state.sectorState === 'fight' && sectorCleared()) {
      state.sectorState = 'cleared';
      if (state.sector === SECTORS.length - 1) {
        state.victory = true;
        state.over = true;
        events |= EVENT_WAVECLEAR | EVENT_OVER;
      } else {
        state.shopOpen = true;
        state.sectorState = 'shop';
        events |= EVENT_WAVECLEAR;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, startSector, buyItem, nextSector };
}
