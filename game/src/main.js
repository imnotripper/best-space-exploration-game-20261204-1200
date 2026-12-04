// STELLAR DRIFT — the game loop: fixed-step simulation, canvas rendering, tiny
// WebAudio blips (all synthesized, no files), and the ?shot= staging hook the
// screenshots are taken from. No network, no build step: open index.html and fly.
import { STEP, VIEW } from './config.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { createWorld, rescue, resetState, stepWorld, SCREEN_COMPLETE, SCREEN_PLAY, SCREEN_STRANDED, SCREEN_TITLE, EVENT_COMPLETE, EVENT_SCANNED } from './world.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const world = createWorld(seed);
resetState(world);
const renderer = createRenderer(canvas);
const input = createInput(canvas, (px, py) => renderer.screenToWorld(world.state, px, py));

// --- sound: three synthesized blips, created lazily on first user gesture ------
let audioCtx = null;
function blip(freq, dur, type = 'sine', gain = 0.05) {
  if (input.isMuted()) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const amp = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, audioCtx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    osc.connect(amp);
    amp.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch {
    // Audio is garnish: a browser without it still plays fine.
  }
}

let staged = null;
if (shot) {
  staged = stageShot(shot, world);
  renderer.draw(world, 0);
  // A static frame: the screenshot tools capture this exact render.
  document.title = `STELLAR DRIFT — ${shot}`;
} else {
  let acc = 0;
  let last = performance.now();

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const state = world.state;
    if (input.takeStart() && state.screen === SCREEN_TITLE) {
      state.screen = SCREEN_PLAY;
      blip(440, 0.12, 'triangle', 0.06);
    }
    if (input.takeRescue() && state.screen === SCREEN_STRANDED) {
      rescue(state);
      blip(330, 0.15, 'triangle', 0.06);
    }
    acc += dt;
    while (acc >= STEP) {
      const events = stepWorld(world, input.read(), STEP);
      acc -= STEP;
      if (events & EVENT_SCANNED) {
        blip(880, 0.18, 'sine', 0.06);
        setTimeout(() => blip(1320, 0.22, 'sine', 0.05), 90);
      }
      if (events & EVENT_COMPLETE) blip(660, 0.4, 'triangle', 0.06);
    }
    renderer.draw(world, now / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Keep the canvas fitted to its container without changing its internal size.
function fit() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fit);
fit();
