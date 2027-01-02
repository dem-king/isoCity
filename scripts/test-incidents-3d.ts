import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createInitialGameState } from '@/lib/simulation';
import { IncidentMarkers3D, projectIncidents } from '@/components/game/roam/IncidentMarkers3D';
import type { CameraFootprint } from '@/components/game/roam/scene';

const state = createInitialGameState(24, '应急标记', 'plain', 25);
const { grid } = state;
grid[5][4].building.type = 'hospital';
grid[5][4].building.onFire = true;
const viewport = { width: 360, height: 480 };
const view: CameraFootprint = { corners: [], center: { gridX: 4, gridY: 5 }, angle: 0 };
const fire = { x: 4, y: 5, type: 'fire' as const };
const project = ({ x, y }: { x: number; y: number }) => ({ x: x * 20, y: y * 20 });
const [alert] = projectIncidents([fire], grid, project, viewport, false);
assert.equal(alert.left, 90, '医院标识应居于整栋建筑中心');
assert.equal(alert.top, 95);
const sameLot = projectIncidents([fire, { ...fire, type: 'crime' }, { ...fire, type: 'accident' }],
  grid, project, viewport, true);
assert.equal(sameLot.length, 3);
for (const a of sameLot) for (const b of sameLot) {
  if (a !== b) assert.ok(Math.abs(a.top - b.top) >= 44, '触屏上的重合标识应留出可点按空间');
}
assert.equal(projectIncidents([fire], grid, () => ({ x: -1000, y: -1000 }), viewport, true).length, 0,
  '不能标记相机背后的位置');
assert.equal(projectIncidents([fire], grid, () => ({ x: 380, y: 100 }), viewport, true).length, 0);
assert.equal(projectIncidents([{ ...fire, x: -1 }], grid, project, viewport, false).length, 0);

const props = {
  incidentsRef: { current: new Map() }, accidentsRef: { current: new Map() }, vehiclesRef: { current: [] },
  scene: { project }, view, viewport, state, mobile: false,
};
assert.equal(renderToStaticMarkup(createElement(IncidentMarkers3D, { ...props, view: null })), '');
const html = renderToStaticMarkup(createElement(IncidentMarkers3D, props));
assert.match(html, /火灾 \(4, 5\)/);
assert.match(html, /left:90px/);
assert.match(html, /pointer-events-none/);
grid[5][4].building.onFire = false;
assert.equal(renderToStaticMarkup(createElement(IncidentMarkers3D, props)), '');
console.log('✓ 3D 火警、治安和事故标识投影、视口裁剪与触屏避让');
