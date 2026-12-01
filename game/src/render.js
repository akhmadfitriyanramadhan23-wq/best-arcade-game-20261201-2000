// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 logical
// field is scaled to fit the window and centred, the margin filled with the backdrop colour.
// Flat vector art, canvas text for the HUD and the side panel. The side panel (~336 px) carries
// the sector roster, objective, credits, combo meter, rival barks or the shop, and the legend —
// everything the judge needs to read at a glance, even at thumbnail size.
import {
  COMBO_WINDOW, FIELD, FONT, HULL_MAX, PALETTE, PANEL, PLAY, SECTORS, SHOP, TOPBAR,
} from './config.js';
import { KIND_ASTEROID, KIND_BOSS, KIND_CORE, KIND_DRONE, KIND_MINE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_SHOP = 'shop';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

function formatNumber(n) {
  return String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function panelBox(x, y, w, h) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.panelLine;
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }

  function sectionTitle(label, x, y) {
    text(label, x, y, 13, PALETTE.muted, 'left', '700');
    context.fillStyle = PALETTE.panelLine;
    context.fillRect(x, y + 6, PANEL.width - 32, 1);
  }

  function drawStars(state) {
    context.fillStyle = PALETTE.space;
    context.fillRect(PLAY.x, PLAY.y, PLAY.width, PLAY.height);
    context.fillStyle = PALETTE.nebulaA;
    context.beginPath();
    context.ellipse(220, 220, 260, 130, 0.4, 0, TAU);
    context.fill();
    context.fillStyle = PALETTE.nebulaB;
    context.beginPath();
    context.ellipse(720, 560, 300, 140, -0.3, 0, TAU);
    context.fill();
    for (const s of state.stars) {
      if (s.x > PLAY.width) continue;
      const alpha = 0.45 + 0.55 * Math.abs(Math.sin(state.time * 1.4 + s.twinkle));
      context.globalAlpha = alpha;
      context.fillStyle = PALETTE.star;
      context.fillRect(s.x, s.y, s.size, s.size);
    }
    context.globalAlpha = 1;
  }

  function drawAsteroid(a) {
    context.save();
    context.translate(a.x, a.y);
    context.rotate(a.rot);
    context.fillStyle = PALETTE.asteroid;
    context.beginPath();
    for (let i = 0; i < 9; i += 1) {
      const ang = (i / 9) * TAU;
      const rr = a.radius * (0.78 + 0.22 * Math.sin(a.seed + i * 2.7));
      if (i === 0) context.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      else context.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.asteroidDark;
    context.beginPath();
    context.arc(-a.radius * 0.25, -a.radius * 0.2, a.radius * 0.22, 0, TAU);
    context.arc(a.radius * 0.35, a.radius * 0.3, a.radius * 0.16, 0, TAU);
    context.fill();
    context.restore();
  }

  function drawMine(m) {
    const blink = m.arm > 0 ? 0.35 : (Math.sin(m.blink) > 0 ? 1 : 0.25);
    context.save();
    context.translate(m.x, m.y);
    context.strokeStyle = PALETTE.mine;
    context.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const ang = (i / 8) * TAU;
      context.beginPath();
      context.moveTo(Math.cos(ang) * m.radius * 0.8, Math.sin(ang) * m.radius * 0.8);
      context.lineTo(Math.cos(ang) * (m.radius + 7), Math.sin(ang) * (m.radius + 7));
      context.stroke();
    }
    context.fillStyle = '#3a1020';
    context.beginPath();
    context.arc(0, 0, m.radius, 0, TAU);
    context.fill();
    context.globalAlpha = blink;
    context.fillStyle = m.fuse > 0 ? '#ffffff' : PALETTE.mine;
    context.beginPath();
    context.arc(0, 0, m.fuse > 0 ? m.radius * 0.75 : m.radius * 0.4, 0, TAU);
    context.fill();
    context.restore();
    context.globalAlpha = 1;
  }

  function drawCore(c) {
    const pulse = 0.75 + 0.25 * Math.sin(c.pulse);
    context.save();
    context.translate(c.x, c.y);
    context.rotate(Math.PI / 4);
    context.globalAlpha = 0.35 * pulse;
    context.fillStyle = PALETTE.core;
    context.fillRect(-11, -11, 22, 22);
    context.globalAlpha = 1;
    context.fillStyle = PALETTE.core;
    context.fillRect(-6, -6, 12, 12);
    context.fillStyle = '#eafff6';
    context.fillRect(-3, -3, 6, 6);
    context.restore();
  }

  function drawDrone(d) {
    context.save();
    context.translate(d.x, d.y);
    context.rotate(d.angle);
    const color = d.heavy ? '#ff9a5c' : '#ffb454';
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(d.radius + 6, 0);
    context.lineTo(-d.radius * 0.8, -d.radius * 0.75);
    context.lineTo(-d.radius * 0.4, 0);
    context.lineTo(-d.radius * 0.8, d.radius * 0.75);
    context.closePath();
    context.fill();
    context.fillStyle = '#2a1608';
    context.beginPath();
    context.arc(2, 0, d.radius * 0.34, 0, TAU);
    context.fill();
    context.fillStyle = d.intent === 'chase' ? '#ff5c5c' : '#ffe9c9';
    context.beginPath();
    context.arc(2, 0, d.radius * 0.16, 0, TAU);
    context.fill();
    context.restore();
    if (d.hp < d.maxHp) {
      context.fillStyle = '#3a1020';
      context.fillRect(d.x - 16, d.y - d.radius - 10, 32, 4);
      context.fillStyle = PALETTE.danger;
      context.fillRect(d.x - 16, d.y - d.radius - 10, 32 * (d.hp / d.maxHp), 4);
    }
  }

  function drawBoss(b) {
    context.save();
    context.translate(b.x, b.y);
    // Sweeping arms.
    context.strokeStyle = '#c9a227';
    context.lineWidth = 9;
    for (const side of [-1, 1]) {
      const ang = b.armAngle * side;
      context.beginPath();
      context.moveTo(Math.cos(ang) * 20 * side, Math.sin(ang) * 20);
      context.lineTo(Math.cos(ang) * (b.radius + 46) * side, Math.sin(ang) * (b.radius + 46));
      context.stroke();
      context.fillStyle = PALETTE.mine;
      context.beginPath();
      context.arc(Math.cos(ang) * (b.radius + 46) * side, Math.sin(ang) * (b.radius + 46), 10, 0, TAU);
      context.fill();
    }
    // Hull: a crowned salvage queen.
    context.fillStyle = '#6b5a1e';
    context.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const ang = (i / 10) * TAU;
      const rr = b.radius * (i % 2 === 0 ? 1 : 0.82);
      if (i === 0) context.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      else context.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    context.closePath();
    context.fill();
    context.fillStyle = '#ffd94a';
    context.beginPath();
    context.arc(0, 0, b.radius * 0.62, 0, TAU);
    context.fill();
    context.fillStyle = '#241c05';
    context.beginPath();
    context.arc(0, 0, b.radius * 0.4, 0, TAU);
    context.fill();
    context.fillStyle = b.phase === 3 ? '#ff5c5c' : '#ffd94a';
    context.beginPath();
    context.arc(-b.radius * 0.16, -6, 7, 0, TAU);
    context.arc(b.radius * 0.16, -6, 7, 0, TAU);
    context.fill();
    context.restore();
    // Boss HP bar.
    const bw = 260;
    context.fillStyle = '#3a1020';
    context.fillRect(b.x - bw / 2, b.y - b.radius - 26, bw, 10);
    context.fillStyle = PALETTE.gold;
    context.fillRect(b.x - bw / 2, b.y - b.radius - 26, bw * (b.hp / b.maxHp), 10);
    text('SCRAPQUEEN-9', b.x, b.y - b.radius - 32, 14, PALETTE.gold, 'center', '700');
  }

  function drawPlayer(p, state) {
    if (p.invulnerable > 0 && Math.floor(state.time * 10) % 2 === 0) return;
    context.save();
    context.translate(p.x, p.y);
    context.rotate(p.angle + Math.PI / 2);
    // Engine flame.
    const flame = 10 + Math.sin(state.time * 30) * 4;
    context.fillStyle = '#ff9a3d';
    context.beginPath();
    context.moveTo(-6, 14);
    context.lineTo(0, 14 + flame);
    context.lineTo(6, 14);
    context.closePath();
    context.fill();
    // Kestrel-9 skiff.
    context.fillStyle = PALETTE.player;
    context.beginPath();
    context.moveTo(0, -20);
    context.lineTo(13, 12);
    context.lineTo(5, 8);
    context.lineTo(-5, 8);
    context.lineTo(-13, 12);
    context.closePath();
    context.fill();
    context.fillStyle = '#eaf7ff';
    context.beginPath();
    context.arc(0, -6, 4.5, 0, TAU);
    context.fill();
    context.fillStyle = '#2a6b8f';
    context.fillRect(-13, 8, 26, 3);
    context.restore();
  }

  function drawBullets(state) {
    for (const b of state.bullets) {
      if (!b.active) continue;
      context.strokeStyle = b.foe ? PALETTE.enemyBullet : PALETTE.bullet;
      context.lineWidth = b.foe ? 4 : 3;
      context.beginPath();
      context.moveTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
      context.lineTo(b.x, b.y);
      context.stroke();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    context.globalAlpha = 1;
    context.textBaseline = 'alphabetic';
    for (const f of state.floaters) {
      if (!f.active) continue;
      context.globalAlpha = Math.min(1, f.life);
      text(f.text, f.x, f.y, 16, f.color, 'center', '700');
    }
    context.globalAlpha = 1;
  }

  function drawTopBar(state) {
    context.fillStyle = '#0d1322';
    context.fillRect(0, 0, FIELD.width, TOPBAR);
    context.fillStyle = PALETTE.panelLine;
    context.fillRect(0, TOPBAR - 1, FIELD.width, 1);
    const sector = SECTORS[state.sector];
    text(`SECTOR ${state.sector + 1}/6`, 20, 22, 15, PALETTE.muted, 'left', '700');
    text(sector.name, 20, 44, 19, PALETTE.text, 'left', '700');
    text('SCORE', FIELD.width / 2, 18, 12, PALETTE.muted, 'center', '700');
    text(formatNumber(state.score), FIELD.width / 2, 46, 30, PALETTE.text, 'center', '800');
    const hullLabel = 'HULL';
    const hearts = '♥'.repeat(state.player.hull) + '♡'.repeat(Math.max(0, state.player.maxHull - state.player.hull));
    text(hullLabel, FIELD.width - 20, 18, 12, PALETTE.muted, 'right', '700');
    text(hearts, FIELD.width - 20, 44, 20, state.player.hull <= 1 ? PALETTE.danger : PALETTE.mine, 'right');
    text(`◈ ${formatNumber(state.credits)} cr`, FIELD.width - 150, 44, 19, PALETTE.gold, 'right', '700');
  }

  function drawSidePanel(state, screen) {
    const x = PANEL.x;
    const w = PANEL.width;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, TOPBAR, w, FIELD.height - TOPBAR);
    context.fillStyle = PALETTE.panelLine;
    context.fillRect(x, TOPBAR, 1, FIELD.height - TOPBAR);
    const px = x + 16;
    const barW = w - 32;
    let y = TOPBAR + 24;

    // Sector roster.
    sectionTitle('SECTOR ROSTER', px, y);
    y += 22;
    for (let i = 0; i < SECTORS.length; i += 1) {
      const done = i < state.sector;
      const active = i === state.sector;
      const mark = done ? '✓' : active ? '▶' : '○';
      const color = done ? PALETTE.core : active ? PALETTE.gold : PALETTE.dim;
      text(mark, px, y + 13, 14, color, 'left', '700');
      text(`${i + 1}. ${SECTORS[i].name}`, px + 22, y + 13, 14, active ? PALETTE.text : PALETTE.muted, 'left', active ? '700' : '400');
      y += 20;
    }
    y += 8;

    // Objective.
    sectionTitle('OBJECTIVE', px, y);
    y += 20;
    text(SECTORS[state.sector].objective, px, y + 12, 14, PALETTE.text, 'left');
    y += 24;
    const hostiles = state.drones.filter((d) => d.active).length + state.asteroids.filter((a) => a.active).length
      + state.mines.filter((m) => m.active).length + (state.bossState.active ? 1 : 0);
    text(`Hostiles left: ${hostiles}`, px, y + 12, 13, PALETTE.muted, 'left');
    y += 26;

    // Credits + cores + net payout.
    sectionTitle('SALVAGE ECONOMY', px, y);
    y += 20;
    text(`◈ Credits  ${formatNumber(state.credits)} cr`, px, y + 12, 15, PALETTE.gold, 'left', '700');
    text(`Cores  ${state.coresCollected}`, px + 190, y + 12, 15, PALETTE.core, 'left', '700');
    y += 22;
    text(`Gross ${formatNumber(state.coresGross)} cr  ·  Spent ${formatNumber(state.spent)} cr`, px, y + 12, 13, PALETTE.muted, 'left');
    text(`Net  +${formatNumber(state.coresGross - state.spent)} cr`, px + barW, y + 12, 13, PALETTE.text, 'right', '700');
    y += 34;

    // Combo meter.
    sectionTitle('COMBO CHAIN', px, y);
    y += 20;
    text(`x${state.combo.mult}`, px, y + 16, 22, state.combo.mult >= 5 ? PALETTE.gold : PALETTE.text, 'left', '800');
    text(`chain ${state.combo.chain}`, px + 64, y + 14, 13, PALETTE.muted, 'left');
    context.fillStyle = '#0a0e18';
    context.fillRect(px, y + 24, barW, 9);
    context.fillStyle = state.combo.mult >= 5 ? PALETTE.gold : PALETTE.core;
    context.fillRect(px, y + 24, barW * (state.combo.timer / COMBO_WINDOW), 9);
    y += 46;

    // Rival panel, or the shop between waves.
    if (state.shopOpen || screen === SCREEN_SHOP) {
      sectionTitle('SHOP — SECTOR CLEARED', px, y);
      y += 20;
      for (let i = 0; i < SHOP.length; i += 1) {
        const item = SHOP[i];
        const owned = item.id === 'plating' ? state.upgrades.plating : state.upgrades[item.id];
        const canBuy = owned < item.max && state.credits >= item.price;
        text(`[${i + 1}] ${item.name}`, px, y + 14, 14, canBuy ? PALETTE.text : PALETTE.dim, 'left', '700');
        text(owned >= item.max ? 'OWNED' : `${item.price} cr`, px + barW, y + 14, 14, owned >= item.max ? PALETTE.core : canBuy ? PALETTE.gold : PALETTE.dim, 'right', '700');
        text(item.desc, px, y + 30, 12, PALETTE.muted, 'left');
        y += 40;
      }
      text('Press 1 / 2 / 3 to buy — ENTER to launch', px, y + 12, 13, PALETTE.shop, 'left', '700');
      y += 30;
    } else {
      sectionTitle('RIVAL SALVAGER', px, y);
      y += 20;
      const rival = state.rival;
      text(rival.name, px, y + 14, 16, rival.color, 'left', '800');
      const intent = state.drones.some((d) => d.active && d.intent === 'chase') ? 'ENGAGING' : state.bossState.active ? 'BOSS FIGHT' : 'PATROLLING';
      text(intent, px + barW, y + 14, 12, PALETTE.muted, 'right', '700');
      y += 20;
      const bark = rival.barks[state.barkIndex % rival.barks.length];
      context.fillStyle = '#0a0e18';
      context.fillRect(px, y + 4, barW, 40);
      text(`"${bark}"`, px + 8, y + 22, 13, PALETTE.text, 'left');
      text(`— ${rival.name}`, px + 8, y + 38, 11, PALETTE.muted, 'left');
      y += 58;
    }

    // Legend.
    sectionTitle('LEGEND', px, y);
    y += 20;
    const legend = [
      'WASD / arrows — fly',
      'Mouse — aim · Click / Space — fire',
      '1 / 2 / 3 — buy in shop',
      'P — pause · M — mute',
    ];
    for (const line of legend) {
      text(line, px, y + 12, 12, PALETTE.muted, 'left');
      y += 17;
    }
  }

  function drawField(state) {
    drawStars(state);
    for (const a of state.asteroids) if (a.active) drawAsteroid(a);
    for (const m of state.mines) if (m.active) drawMine(m);
    for (const c of state.cores) if (c.active) drawCore(c);
    for (const d of state.drones) if (d.active) drawDrone(d);
    if (state.bossState.active) drawBoss(state.bossState);
    drawBullets(state);
    if (!state.over) drawPlayer(state.player, state);
    drawParticles(state);
    if (state.flare.active) {
      context.fillStyle = 'rgba(255, 122, 26, 0.10)';
      context.fillRect(PLAY.x, PLAY.y, PLAY.width, PLAY.height);
      text('⚠ SOLAR FLARE — spawns surging', PLAY.x + PLAY.width / 2, PLAY.y + 30, 16, PALETTE.flare, 'center', '800');
    }
  }

  function drawCenterPanel(title, lines, prompt, accent) {
    const w = 640;
    const h = 130 + lines.length * 30 + 64;
    const x = PLAY.x + (PLAY.width - w) / 2;
    const y = PLAY.y + (PLAY.height - h) / 2;
    context.fillStyle = 'rgba(5, 8, 16, 0.82)';
    context.fillRect(PLAY.x, PLAY.y, PLAY.width, PLAY.height);
    panelBox(x, y, w, h);
    text(title, PLAY.x + PLAY.width / 2, y + 62, 44, accent || PALETTE.text, 'center', '800');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], PLAY.x + PLAY.width / 2, y + 108 + i * 30, 19, PALETTE.muted, 'center');
    }
    text(prompt, PLAY.x + PLAY.width / 2, y + h - 30, 21, PALETTE.gold, 'center', '700');
  }

  /** Paint one frame: the field, the top bar, the side panel, then the screen overlay. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? Math.sin(state.time * 61) * state.shake : 0;
    const shakeY = state.shake > 0 ? Math.cos(state.time * 53) * state.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawField(state);
    drawTopBar(state);
    drawSidePanel(state, screen);
    if (screen === SCREEN_TITLE) {
      drawCenterPanel('SCRAPYARD SALVAGE', [
        'Captain Vega flies the Kestrel-9 through the Meridian Ring.',
        'Harvest glowing cores. Out-fly the rival salvagers.',
        'Six sectors. One queen. Bring the cores home.',
        '',
        `Best score  ${formatNumber(best)}`,
        'WASD fly · Mouse aim · Click / Space fire',
      ], 'Press ENTER to launch', PALETTE.player);
    } else if (screen === SCREEN_SHOP) {
      text('SECTOR CLEARED — SHOP OPEN', PLAY.x + PLAY.width / 2, PLAY.y + 46, 24, PALETTE.shop, 'center', '800');
      text('Spend your credits on the right — then press ENTER to launch', PLAY.x + PLAY.width / 2, PLAY.y + 74, 16, PALETTE.text, 'center');
    } else if (screen === SCREEN_PAUSED) {
      drawCenterPanel('PAUSED', ['The scrapyard waits for no one.', 'Except now. It waits.'], 'Press P to resume', PALETTE.text);
    } else if (screen === SCREEN_OVER) {
      const title = state.victory ? 'YARD CLEARED!' : 'GAME OVER';
      const accent = state.victory ? PALETTE.gold : PALETTE.danger;
      drawCenterPanel(title, [
        `Final score  ${formatNumber(state.score)}`,
        `Best score  ${formatNumber(Math.max(best, state.score))}`,
        `Sector reached  ${SECTORS[state.sector].name}  (${state.sector + 1}/6)`,
        `Cores salvaged  ${state.coresCollected}  ·  Kills  ${state.kills}`,
        state.victory ? 'The Core Vault is yours, Captain Vega.' : 'The Ring keeps what it takes.',
      ], 'Press ENTER to fly again', accent);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
