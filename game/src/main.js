// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between five screens: title, play, shop (between waves), paused and game over.
//
// ?seed=N fixes the salvage pattern. ?shot=cover|shop|boss|over (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import {
  createWorld, EVENT_BUY, EVENT_DENIED, EVENT_FLARE, EVENT_HIT, EVENT_KILL, EVENT_OVER,
  EVENT_PICKUP, EVENT_WAVECLEAR,
} from './world.js';
import {
  ACTION_BUY_1, ACTION_BUY_2, ACTION_BUY_3, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE,
  createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SHOP, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Three hull. Clear the sector.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(world.state.victory
      ? `Yard cleared. Final score ${world.state.score}.`
      : `Game over. Score ${world.state.score}. Best ${best}.`);
  }

  /** Map a canvas CSS-pixel mouse position into logical field space. */
  function toField(mouse) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const ox = (rect.width - FIELD.width * scale) / 2;
    const oy = (rect.height - FIELD.height * scale) / 2;
    return { x: (mouse.x - ox) / scale, y: (mouse.y - oy) / scale };
  }

  function control() {
    const move = input.move();
    const aim = toField(input.mouse());
    return { mx: move.x, my: move.y, aimX: aim.x, aimY: aim.y, fire: input.firing() };
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen === SCREEN_SHOP) {
      if (actions & ACTION_BUY_1) buy(0);
      if (actions & ACTION_BUY_2) buy(1);
      if (actions & ACTION_BUY_3) buy(2);
      const click = input.takeClick();
      if (click) {
        const field = toField(click);
        const bought = buyAt(field.x, field.y);
        if (!bought && actions & ACTION_CONFIRM) launchNextSector();
      } else if (actions & ACTION_CONFIRM) {
        launchNextSector();
      }
      return;
    }
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  }

  function buy(index) {
    const result = world.buyItem(index);
    if (result === EVENT_BUY) {
      audio.buy();
      announce('Upgrade bought.');
    } else if (result === EVENT_DENIED) {
      audio.denied();
      announce('Cannot buy that.');
    }
  }

  // The shop rows in the side panel (same layout as the renderer draws them): a click on a
  // row buys that upgrade; a click anywhere else in the shop launches the next sector.
  function buyAt(x, y) {
    if (x < 944 || x > 1280) return false;
    const rowTop = 466;
    const index = Math.floor((y - rowTop) / 40);
    if (index < 0 || index > 2) return false;
    buy(index);
    return true;
  }

  function launchNextSector() {
    world.nextSector();
    screen = SCREEN_PLAY;
    announce(`Sector ${world.state.sector + 1}. ${world.state.rival.name} is waiting.`);
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { mx: 0, my: 0, fire: false }, true);
      return;
    }
    const events = world.step(STEP, control(), false);
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_KILL) audio.explosion();
    if (events & EVENT_FLARE) audio.flare();
    if (events & EVENT_WAVECLEAR) {
      audio.fanfare();
      if (world.state.shopOpen) {
        screen = SCREEN_SHOP;
        announce(`Sector cleared. Shop open. ${world.state.credits} credits.`);
      }
    }
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HIT) announce(world.state.player.hull === 1 ? 'Hit. 1 hull left.' : `Hit. ${world.state.player.hull} hull left.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_SHOP) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
      if (screen === SCREEN_SHOP) accumulator = 0;
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting drones fly unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Scrapyard Salvage. Press Enter to launch the Kestrel-9.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
