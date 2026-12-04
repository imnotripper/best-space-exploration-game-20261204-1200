// STELLAR DRIFT — input: keyboard (WASD/arrows to fly, SPACE to scan, E to
// interact, R to rescue, M to mute, ENTER to start) plus mouse click-to-navigate.
// One object per frame: { thrust, turn, brake, scan, interact, target }.
import { VIEW } from './config.js';

const KEYMAP = {
  KeyW: 'thrust', ArrowUp: 'thrust',
  KeyS: 'brake', ArrowDown: 'brake',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  Space: 'scan',
  KeyE: 'interact',
};

export function createInput(canvas, toWorld) {
  const keys = new Set();
  let target = null; // { x, y } in world coords, set by a click, consumed once
  let started = false; // ENTER / click on the title screen
  let rescued = false; // R pressed on the stranded screen
  let muted = false;

  function onKeyDown(event) {
    if (event.code === 'Enter') started = true;
    if (event.code === 'KeyR') rescued = true;
    if (event.code === 'KeyM') muted = !muted;
    if (KEYMAP[event.code]) {
      keys.add(KEYMAP[event.code]);
      event.preventDefault();
    }
  }
  function onKeyUp(event) {
    if (KEYMAP[event.code]) keys.delete(KEYMAP[event.code]);
  }
  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * VIEW.width;
    const py = ((event.clientY - rect.top) / rect.height) * VIEW.height;
    const world = toWorld(px, py);
    if (world) target = world;
    started = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);

  return {
    /** The frame's input object; `target` is delivered exactly once. */
    read() {
      const frame = {
        thrust: keys.has('thrust'),
        brake: keys.has('brake'),
        turn: (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0),
        scan: keys.has('scan'),
        interact: keys.has('interact'),
        target: null,
      };
      if (target) {
        frame.target = target;
        target = null;
      }
      return frame;
    },
    takeStart() {
      const value = started;
      started = false;
      return value;
    },
    takeRescue() {
      const value = rescued;
      rescued = false;
      return value;
    },
    isMuted() {
      return muted;
    },
  };
}
