import { KEY_TO_TOOL } from '../keyboardShortcuts';
import { isRoadModeKey } from '../roadSketch';
import type { createFreeCamera, Motion } from './freeCamera';

type Camera = ReturnType<typeof createFreeCamera>;
export type LookState = 'drag' | 'locked' | 'unavailable';
const fields = 'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]';
const dialogs = '[role="dialog"][data-state="open"],[aria-modal="true"],[role="alertdialog"],dialog[open],[role="menu"][data-state="open"]';
const movement = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight',
  'Space', 'ControlLeft', 'ControlRight', 'ShiftLeft', 'ShiftRight', 'KeyX']);
const shortcuts = new Set([...Object.keys(KEY_TO_TOOL), 'e', 'q', 'f', 't', 'g', 'h', 'o', '`', '+', '-', '=', 'home']);
function movementCode({ key, code }: KeyboardEvent) {
  if (code && code !== 'Unidentified') return code;
  if (key === ' ') return 'Space';
  if (key === 'Shift' || key === 'Control') return key + 'Left';
  return key.length === 1 ? 'Key' + key.toUpperCase() : key;
}

export function cameraInputBlocked(target: EventTarget | null = document.activeElement) {
  return document.hidden || !!(target as Element)?.closest?.(fields) || !!document.querySelector(dialogs);
}

export function freeKey(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.metaKey) return null;
  const { key } = event;
  const code = movementCode(event);
  // Ctrl by itself descends. Never hijack Ctrl+W, Ctrl+R, Cmd+Space etc.
  if (event.ctrlKey && key !== 'Control' && key !== 'Shift') return null;
  if (key === 'Escape') return 'Escape';
  if (movement.has(code)) return code;
  // Leave V, help, time controls (P), search and the minimap available.
  if (shortcuts.has(key.toLowerCase()) || isRoadModeKey(key)) return 'block';
  return null;
}

export function bindFreeInput(canvas: HTMLCanvasElement, camera: Camera, exit: () => void,
                              onLook: (state: LookState) => void) {
  const held = new Set<string>();
  const pad = { forward: 0, right: 0, up: 0 };
  let drag: { id: number; x: number; y: number } | null = null;
  let locked = false;
  function clear() {
    held.clear();
    pad.forward = pad.right = pad.up = 0;
    if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
    drag = null;
  }
  function pause() {
    clear();
    locked = false;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  }
  function motion(): Motion {
    if ((held.size || locked || drag || pad.forward || pad.right || pad.up) && cameraInputBlocked()) pause();
    const key = (...codes: string[]) => Number(codes.some(code => held.has(code)));
    return {
      forward: pad.forward + key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown'),
      right: pad.right + key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft'),
      up: pad.up + key('Space') - key('ControlLeft', 'ControlRight', 'KeyX'),
      fast: held.has('ShiftLeft') || held.has('ShiftRight'),
    };
  }
  function keyDown(e: KeyboardEvent) {
    if (!camera.active) return;
    if (cameraInputBlocked(e.target)) { pause(); return; }
    const action = freeKey(e);
    if (!action) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) clear();
      return;
    }
    if (action === 'Space' && (e.target as Element)?.closest?.('button,[role="button"],a')) {
      e.stopPropagation();
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation(); // Includes the global road and demolition shortcuts.
    if (e.repeat) return;
    if (e.key.toLowerCase() === 'e') camera.useDestination();
    else if (action === 'Escape') exit();
    else if (action !== 'block') held.add(action);
  }
  function keyUp(e: KeyboardEvent) { held.delete(movementCode(e)); }
  function down(e: PointerEvent) {
    if (!camera.active || locked || drag || (e.button !== 0 && e.button !== 2) || document.querySelector(dialogs)) return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }
  function move(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId || locked) return;
    const scale = 3.2 / Math.max(canvas.clientHeight, 320);
    camera.look((e.clientX - drag.x) * scale, (e.clientY - drag.y) * scale);
    drag.x = e.clientX;
    drag.y = e.clientY;
  }
  function up(e: PointerEvent) { if (drag?.id === e.pointerId) drag = null; }
  function mouse(e: MouseEvent) {
    if (locked) camera.look(e.movementX * .0025, e.movementY * .0025);
  }
  function lockChanged() {
    const wasLocked = locked;
    locked = document.pointerLockElement === canvas;
    if (!camera.active && locked) { pause(); return; }
    if (!camera.active) return;
    clear();
    onLook(locked ? 'locked' : 'drag');
    // Some browsers consume Esc themselves and only send pointerlockchange.
    if (wasLocked && !locked && !cameraInputBlocked() && document.hasFocus()) exit();
  }
  function failed() {
    if (camera.active && !locked) onLook('unavailable');
  }
  async function lock() {
    if (!camera.active) return;
    canvas.focus({ preventScroll: true });
    try { await canvas.requestPointerLock(); } catch { failed(); }
  }
  function focus(e: FocusEvent) {
    if (camera.active && e.target !== canvas) pause();
  }
  window.addEventListener('keydown', keyDown, true);
  window.addEventListener('keyup', keyUp, true);
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', pause);
  document.addEventListener('focusin', focus);
  document.addEventListener('pointerlockchange', lockChanged);
  document.addEventListener('pointerlockerror', failed);
  document.addEventListener('mousemove', mouse);
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('lostpointercapture', up);
  return {
    lock, motion, pause,
    steer(right: number, forward: number) { pad.right = right; pad.forward = forward; },
    lift(up: number, pressed: boolean) {
      if (pressed || pad.up === up) pad.up = pressed ? up : 0;
    },
    dispose() {
      pause();
      window.removeEventListener('keydown', keyDown, true);
      window.removeEventListener('keyup', keyUp, true);
      window.removeEventListener('blur', pause);
      document.removeEventListener('visibilitychange', pause);
      document.removeEventListener('focusin', focus);
      document.removeEventListener('pointerlockchange', lockChanged);
      document.removeEventListener('pointerlockerror', failed);
      document.removeEventListener('mousemove', mouse);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('lostpointercapture', up);
    },
  };
}
