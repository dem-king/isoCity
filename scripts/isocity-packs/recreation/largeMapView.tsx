import { createRoot } from 'react-dom/client';
import { createInitialGameState, placeBuilding } from '@/lib/simulation';
import { createScene, type CameraFootprint, type Scene } from '@/components/game/roam/scene';
import { NewTerrainDialog } from '@/components/game/TerrainControls';
import { MiniMap } from '@/components/game/MiniMap';

const root = createRoot(document.querySelector('main')!);
let state = createInitialGameState(undefined, '实测', 'valley', 93);
state.selectedTool = 'airport';
Object.assign(window, { fixture: state });
let size = 0, location: number[] = [];
root.render(<>
  <NewTerrainDialog onStart={s => { size = s.gridSize; }} onCancel={() => {}} />
  <MiniMap onNavigate={(x, y) => { location = [x, y]; }} />
</>);

let scene: Scene | undefined;
let viewport: CameraFootprint | undefined;
let hour = 11, failure = false;

async function frames(n: number) {
  while (n--) await new Promise(resolve => requestAnimationFrame(resolve));
  if (failure) throw Error('城市三维场景渲染失败');
}
const empty = { current: [] };
const fleet = { boatsRef: empty, bargesRef: empty, helicoptersRef: empty, seaplanesRef: empty, airplanesRef: empty };

Object.assign(window, {
  async checkMapUI() {
    await frames(3);
    const click = (label: string) => [...document.querySelectorAll('button')]
      .find(node => node.textContent?.includes(label))!.click();
    click('山谷');
    await frames(3);
    const valley = document.querySelector('canvas')!.toDataURL().split(',')[1];
    click('定位建议落点');
    click('开始建造');
    await frames(2);
    return { size, location, valley };
  },
  async startMap(mobile: boolean) {
    if (scene) {
      scene.dispose();
      document.querySelector('canvas')!.remove();
    } else {
      root.unmount();
      for (const [x, y, type] of [[16, 6, 'airport'], [144, 168, 'container_port'], [122, 76, 'university']] as const) {
        state = placeBuilding(state, x, y, type, null);
        if (state.grid[y][x].building.type !== type) throw Error(type);
        Object.assign(state.grid[y][x].building, { powered: true, constructionProgress: 100 });
      }
      state.speed = 0;
    }
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'width:100vw;height:100vh;display:block';
    document.body.appendChild(canvas);
    scene = createScene(canvas, { x: 99, y: 19, zoom: 1, rotation: 0 }, () => ({ state, overlay: 'none', hour }),
      mobile, () => { failure = true; }, () => ({ actors: [], subject: null, mode: 'auto' }),
      fleet, v => { viewport = v; });
    await frames(22);
  },
  async showPort() {
    hour = 21;
    scene!.navigate({ x: 149, y: 174 });
    await frames(14);
    return viewport?.center;
  },
  async showCity() {
    hour = 11;
    await frames(3);
    scene!.preset('aerial');
    await frames(55);
    return [[0, 0], [199, 0], [199, 199], [0, 199]].map(([x, y]) => scene!.project({ x, y }));
  },
  endMap() { scene?.dispose(); },
});
