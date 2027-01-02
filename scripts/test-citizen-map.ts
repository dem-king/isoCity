import assert from 'node:assert/strict';
import {
  chooseCitizenReminder, citizenClusters, citizenRoadHeight, citizenLayer, citizenSites,
  hasCitizenLocation, isCitizenSite, type CitizenTarget, type LocatedPost,
} from '@/components/game/citizenMap';
import { PerspectiveCamera, Vector3 } from 'three';
import { focusLevel } from '@/components/game/roam/camera';
import { DECK_HEIGHT } from '@/components/game/roam/interchange';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { createInitialGameState } from '@/lib/simulation';

const gridSize = 20;
const state = createInitialGameState(gridSize, 'Citizen map');
const { grid: worldGrid, tick } = state;
const post: LocatedPost = {
  id: 'a', tick, locate: { x: 7, y: 3 }, scope: 'site', priority: 3, topic: 'traffic',
  author: { name: '刘林', job: '医生', home: null }, mood: 'angry', text: '路上好堵', hashtag: '#交通', likes: 25,
};
const urgent: LocatedPost = { ...post, id: 'b', topic: 'power', emergency: true };
const good: LocatedPost = { ...post, id: 'c', priority: 1, mood: 'happy', topic: 'leisure', likes: 2 };
const reference: LocatedPost = { ...post, id: 'd', scope: 'reference' };
const city: LocatedPost = { ...post, id: 'e', scope: 'city' };
const previous = tick - 1;
assert.equal(chooseCitizenReminder([urgent], 'badge', [], tick, previous), undefined);
assert.equal(chooseCitizenReminder([post], 'major', [], tick, previous), undefined);
assert.equal(chooseCitizenReminder([post, urgent], 'major', [], tick, previous), urgent);
assert.equal(chooseCitizenReminder([post, urgent], 'featured', [], tick, previous), urgent);
assert.equal(chooseCitizenReminder([post, urgent], 'featured', ['power'], tick, previous), post);
assert.equal(chooseCitizenReminder([good], 'featured', [], tick, previous), good);
assert.equal(chooseCitizenReminder([urgent], 'major', ['power'], tick, previous), undefined);
assert.equal(chooseCitizenReminder([urgent], 'major', [], tick, tick), undefined);
assert.equal(chooseCitizenReminder([urgent], 'major', [], tick + 1, previous), undefined);
assert.equal(chooseCitizenReminder([urgent], 'major', [], tick, tick + 1), undefined);
assert.equal(hasCitizenLocation(city, gridSize), false);
assert.equal(hasCitizenLocation(reference, gridSize), true);
assert.equal(isCitizenSite(reference, gridSize), false);
assert.equal(isCitizenSite({ ...post, scope: undefined, variant: 'trips_car' }, gridSize), false);
assert.equal(isCitizenSite({ ...post, scope: undefined, variant: 'parking_local' }, gridSize), true);
for (const x of [-1, 0.1, gridSize, NaN, Infinity]) {
  assert.equal(hasCitizenLocation({ ...post, locate: { x, y: 0 } }, gridSize), false);
}
assert.equal(citizenLayer(city), undefined);
for (const topic of ['power', 'water', 'fire', 'health', 'education', 'noise', 'parking', 'traffic'] as const) {
  assert.equal(citizenLayer({ ...post, topic }), topic);
}
assert.equal(citizenLayer({ ...post, topic: 'safety' }), 'police');
assert.equal(citizenLayer({ ...post, topic: 'commute' }), 'accessibility');
assert.equal(citizenLayer({ ...post, variant: 'trips_transit' }), 'transit');
state.citizenFeed = [city, reference, urgent, good, post];
assert.deepEqual(citizenSites(state, ['power']), [good, post]);

// Explicit heights make these assertions independent of the random initial terrain.
for (const row of worldGrid) for (const tile of row) {
  tile.heightLevel = 0;
  tile.building.type = 'grass';
}
const road = worldGrid[3][7];
road.building.type = 'road';
road.heightLevel = 3;
road.elevated = { type: 'road' };
const raised: CitizenTarget = { ...post.locate, roadLevel: 1 };
assert.equal(citizenRoadHeight(raised, worldGrid), 1);
assert.equal(citizenRoadHeight(post.locate, worldGrid), 0);
const bridge = worldGrid[7][3];
bridge.terrainSpan = 'bridge';
bridge.routeHeight = 6;
assert.equal(focusLevel(worldGrid, 3, 7), 6);
assert.equal(focusLevel(worldGrid, 7, 3), 3);

// 在三维相机中旋转、缩放，标记按投影后的 CSS 像素距离聚合。
const raisedPost: LocatedPost = { ...post, id: 'raised', roadLevel: 1 };
const near = { ...good, locate: { x: 8, y: 3 } };
worldGrid[3][8].heightLevel = 3;
for (const angle of [0, Math.PI / 3, Math.PI / 2, Math.PI]) {
  const camera = new PerspectiveCamera(43, 4 / 3, 0.1, 650);
  const center = new Vector3(7, 3 * TERRAIN_STEP_3D, 3);
  const project = (target: CitizenTarget) => {
    const { x, y } = target;
    const h = focusLevel(worldGrid, x, y) * TERRAIN_STEP_3D + citizenRoadHeight(target, worldGrid) * DECK_HEIGHT;
    const p = new Vector3(x, h, y).project(camera);
    return { x: (1 + p.x) * 400, y: (1 - p.y) * 300 };
  };
  for (const distance of [25, 2]) {
    camera.position.copy(center).addScaledVector(new Vector3(Math.cos(angle), .65, Math.sin(angle)), distance);
    camera.lookAt(center);
    camera.updateMatrixWorld();
    const [pin] = citizenClusters([raisedPost], project);
    assert.ok(pin.y < 300 && pin.y === project(raised).y);
    const count = distance === 25 ? 1 : 2;
    assert.equal(citizenClusters([post, urgent, near], project).length, count);
    assert.equal(citizenClusters([post, raisedPost], project).length, count);
  }
}
console.log('✓ 市民反馈地图过滤、聚合、图层联动、坡地与高架投影、提醒模式与回档');
