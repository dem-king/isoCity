import { createScene } from '@/components/game/roam/scene';
import type { GameState, Tile } from '@/types/game';
import type { Airplane, Car, Train } from '@/components/game/types';
import type { FollowActor } from '@/components/game/follow/targets';
import { createPedestrian } from '@/components/game/pedestrianSystem';
import { gridToScreen } from '@/components/game/utils';
import { TILE_WIDTH, TILE_HEIGHT } from '@/components/game/types';

// Run the real game renderer, keyboard input and touch steering with a
// deterministic frame clock. No server, React shell, user save or .next.
function run() {
  let draw: FrameRequestCallback = () => { }, t = performance.now();
  const width = 690, height = 396;
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'width:' + width + 'px;height:' + height + 'px';
  document.body.append(canvas);
  window.requestAnimationFrame = cb => { draw = cb; return 1; };
  class Size {
    constructor(private callback: ResizeObserverCallback) { }
    observe() { this.callback([], this); }
    unobserve() { }
    disconnect() { }
  }
  window.ResizeObserver = Size;
  const frame = (n = 1) => { for (let i = 0; i < n; i++)draw(t += 60); };
  const sheet = document.createElement('canvas');
  sheet.width = width * 2 + 36; sheet.height = 4 * (height + 50) + 12;
  const ctx = sheet.getContext('2d')!;
  ctx.fillStyle = '#192e36'; ctx.fillRect(0, 0, sheet.width, sheet.height);
  const n = 24;
  const grid = Array.from({ length: n }, (_, j) => Array.from({ length: n }, (_, i) => ({
    x: i, y: j, zone: 'none', landValue: 50, pollution: 0, traffic: 0,
    building: { type: j >= 17 ? 'water' : 'grass', population: 0, powered: true, watered: true, level: 1, constructionProgress: 100, age: 10 }
  }))) as Tile[][];
  const state = { grid, gridSize: n, speed: 1, selectedTool: 'select' } as GameState;
  function place(x: number, y: number, type: Tile['building']['type'], size = 1) {
    for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) grid[y + j][x + i].building.type = 'empty';
    grid[y][x].building.type = type;
    return { x, y };
  }
  const carPark = place(5, 6, 'parking_underground', 2);
  const subway = place(10, 7, 'subway_station');
  const airport = place(13, 4, 'airport', 4);
  const tower = place(10, 16, 'lighthouse');
  for (let i = 1; i < n - 1; i++) { place(i, 8, 'road'); place(i, 15, 'road'); }
  for (let j = 1; j < 16; j++) { place(3, j, 'road'); place(19, j, 'road'); }
  for (let i = 4; i < 19; i += 3) place(i, 11, 'parking_garage', 2);
  for (let i = 4; i < 19; i += 4) if (i !== 10) place(i, 16, 'tree');
  const actors: FollowActor[] = [];
  for (const [id, slot] of [1, 2, 3].entries()) {
    const entity = {
      id, tileX: 5, tileY: 8, direction: 'south', progress: 0, color: ['#e8c362', '#ab483a', '#2368a9'][id],
      parking: { lotKey: '5,6', slot, phase: 'parking', progress: 1 }
    } as Car;
    actors.push({ kind: 'car', id, entity });
  }
  actors.push({ kind: 'train', id: 101, entity: { id: 101, type: 'metro', atStation: true, stationWaitTimer: 1.9, stopX: 10, stopY: 7 } as Train });
  for (const id of [1, 4, 10, 14, 18]) {
    const p = createPedestrian(id, 3, 8, 10, 7, 'park', [{ x: 10, y: 8 }], 0, 'south');
    p.journey = { journeyId: id, mode: 'metro', walkTo: 'station', purpose: 'leisure', leg: 'outbound', boardX: 10, boardY: 7 };
    p.state = 'waiting_transit'; p.accessTime = 5; p.hasHat = p.hasDog = false; p.activityAnimTimer = 2;
    actors.push({ kind: 'ped', id, entity: p });
  }
  const origin = gridToScreen(13, 4, 0, 0);
  const plane = {
    id: 37, airportX: 13, airportY: 4, state: 'taxiing', planeType: '737', color: '#397697', altitude: 0,
    x: origin.screenX + 2 * TILE_WIDTH, y: origin.screenY + 2 * TILE_HEIGHT, angle: Math.atan2(TILE_HEIGHT, TILE_WIDTH),
    passengers: Array.from({ length: 10 }, (_, i) => createPedestrian(30 + i, 4, 2, 13, 4, 'park', [{ x: 13, y: 8 }], 0, 'south'))
  } as Airplane;
  const fleet = { airplanesRef: { current: [plane] }, helicoptersRef: { current: [] }, bargesRef: { current: [] }, boatsRef: { current: [] }, seaplanesRef: { current: [] } };
  let hour = 12, indoors = false;
  const scene = createScene(canvas, { x: 10, y: 9, zoom: 2, rotation: 0 }, () => ({ state, overlay: 'none', hour }), true,
    () => { throw Error('WebGL') }, () => ({ actors, mode: 'eyes', subject: null }), fleet, () => { }, value => { indoors = value; });
  let index = 0;
  function capture(caption: string, tag: string) {
    const sx = 12 + (index % 2) * (width + 12), sy = 12 + Math.floor(index / 2) * (height + 50);
    ctx.drawImage(canvas, sx, sy, width, height);
    ctx.fillStyle = '#edf4f5'; ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillText('0' + (++index) + '   ' + caption, sx + 8, sy + height + 29);
    ctx.fillStyle = '#9fd3cd'; ctx.font = '15px monospace'; ctx.fillText(tag, sx + width - 165, sy + height + 28);
  }
  function key(key: string, down = true) {
    window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key, code: key === 'Shift' ? 'ShiftLeft' : 'Key' + key.toUpperCase() }));
  }
  function enter(tile: { x: number; y: number }, back: string, touch = false) {
    scene.setCameraMode('build', { immediate: true });
    if (!scene.setCameraMode('walk', { tile })) throw Error('cannot walk');
    frame(7);
    key('Shift');
    if (touch) scene.steer(0, 1); else key('w');
    for (let i = 0; i < 35 && !scene.destination()?.action; i++) frame();
    key('Shift', false); key('w', false); scene.steer(0, 0);
    if (!scene.destination()?.action) throw Error('missing entrance ' + back);
    if (touch) scene.useDestination(); else key('e');
    frame();
    if (scene.destination()?.action !== back || indoors === (tile === tower)) throw Error('failed entry ' + JSON.stringify(scene.destination()));
  }
  function exit() {
    const label = scene.destination()?.action;
    scene.useDestination(); frame();
    if (indoors || !label || scene.destination()?.action === label) throw Error('failed exit ' + label);
  }
  enter(carPark, '乘电梯回地面', true);
  scene.rotate(-.27); frame();
  capture('地下车库 · 电梯前厅望向停车位', 'B1 / PARKING');
  scene.rotate(.27); scene.steer(1, 1); key('Shift'); frame(17); key('Shift', false); scene.steer(0, 0);
  scene.rotate(2.42); frame(); capture('地下车库 · 步行区与电梯', 'B1 / LIFT');
  exit();
  enter(subway, '返回地铁口');
  capture('地铁站厅 · 下行楼梯与闸机', 'METRO / HALL');
  key('Shift'); key('w'); frame(43); key('Shift', false); key('w', false);
  scene.rotate(.33); frame(); capture('地铁站台 · 停站开门', 'METRO / TRACK');
  exit();
  enter(airport, '返回航站楼', true);
  capture('飞机客舱 · 登机后的座位和过道', '737 / BOARDING');
  plane.state = 'taking_off'; plane.altitude = .31;
  scene.steer(1, 0); frame(13); scene.steer(0, 0);
  scene.rotate(1); frame(); capture('飞机客舱 · 起飞时的舷窗', '737 / CLIMB');
  exit();
  enter(tower, '沿爬梯下塔');
  scene.rotate(.34); frame(); capture('灯塔上层 · 向外眺望', 'GALLERY / DAY');
  hour = 21; scene.rotate(1.32); frame(); capture('灯塔上层 · 灯室与护栏', 'GALLERY / NIGHT');
  exit(); scene.dispose();
  const result = document.createElement('output');
  result.textContent = sheet.toDataURL('image/png').split(',')[1];
  document.body.replaceChildren(result);
}
const errors: string[] = [];
console.error = (...args) => { errors.push(args.map(a => String(a)).join(' ')); };
try { run(); if (errors.length) throw Error(errors.join(' ')); }
catch (e) { document.body.textContent = String(e) + ' ' + (e as Error).stack + ' ' + errors.join(' '); }
