'use client';

import { useMemo } from 'react';
import { MapPin } from 'lucide-react';
import type { GameState } from '@/types/game';
import { CitizenMapLayer } from '../CitizenMapLayer';
import type { CitizenTarget } from '../citizenMap';
import { districtCenter, districtColor, type DistrictMap } from '../districtMap';
import type { CitizenMapActions } from '../useCitizenMap';
import { positionRoadNames, roadNameAnchors } from '../roadLabels';
import { formatCoordinates } from '../formatCoordinates';
import { buildingLot, lotPoint } from '../roadsideLots';
import type { CameraFootprint, Scene as RoamScene } from './scene';

type Props = {
  scene: Pick<RoamScene, 'project'>;
  view: CameraFootprint | null;
  state: GameState;
  viewport: { width: number; height: number };
  mobile: boolean;
  citizenMap?: CitizenMapActions | null;
  marker?: (CitizenTarget & { cityId?: string; gridSize?: number }) | null;
  districts?: DistrictMap | null;
  showDistrictNames?: boolean;
  showRoadNames?: boolean;
};

function DistrictNames({ scene, state, view, districts, viewport, mobile }: Props) {
  // 地名锚点只依赖区界。即使相机正在旋转或市民数量改变，也不必逐帧扫描所有成员格。
  const areas = useMemo(() => (state.districts ?? []).filter(area => area.cells.length).map(area => ({
    area, center: districtCenter(area.cells, state.gridSize),
  })), [state.districts, state.gridSize]);
  if (!view || view.corners.length < 4) return null;
  const [a, b, c, d] = view.corners;
  const width = (p: typeof a, q: typeof a) => Math.hypot(p.gridX - q.gridX, p.gridY - q.gridY);
  const closeUp = viewport.width > 24 * Math.sqrt(width(a, b) * width(c, d));
  const priority = ({ area }: typeof areas[number]) => area.id === districts?.selected ? 2 :
    Number(area.kind === (closeUp ? 'community' : 'district'));
  const occupied: { x: number; y: number; half: number }[] = [];
  return [...areas].sort((a, b) => priority(b) - priority(a)).map(({ area, center }) => {
    const community = area.kind === 'community';
    if (!districts && community && !closeUp) return null;
    const point = scene.project(center);
    const x = point.x;
    let y = point.y - (community ? 11 : 20);
    const half = Math.min(110, Array.from(area.name).length * 8 + 14);
    if (x + half < 0 || x - half > viewport.width || y < 0 || y > viewport.height) return null;
    const interactive = districts?.mode === 'inspect';
    const overlaps = () => occupied.some(p => Math.abs(x - p.x) < half + p.half &&
      Math.abs(y - p.y) < (interactive && mobile ? 44 : 27));
    if (overlaps()) y += community ? 30 : -30;
    if (y < 0 || y > viewport.height || overlaps()) return null;
    occupied.push({ x, y, half });
    const selected = districts?.selected === area.id;
    const style = {
      left: x, top: y, color: districts ? districtColor(area) : community ? '#d4fff0' : '#fffdf2',
      textShadow: '0 1px 3px #081628, 0 0 3px #081628, 0 0 7px #081628',
    };
    const classes = 'absolute max-w-[220px] -translate-x-1/2 -translate-y-1/2 truncate rounded-lg px-2 font-bold ' +
      (community ? 'text-[13px]' : 'text-[15px]') + (selected ? ' bg-slate-950/65 ring-1 ring-white/40' : '');
    if (interactive) return (
      <button key={area.id} type="button" aria-pressed={selected} title={area.name} style={style}
        className={classes + ' pointer-events-auto h-8 hover:bg-slate-950/60 focus-visible:outline-white max-sm:h-11'}
        onClick={() => districts.inspect(center, area.id)}>{area.name}</button>
    );
    return <span key={area.id} style={style} className={classes}>{area.name}</span>;
  });
}

export function CitizenLocation3D({ scene, viewport, marker, grid, english, showPin }: Pick<Props, 'scene' | 'viewport'> & {
  marker: CitizenTarget; grid?: GameState['grid']; english: boolean; showPin: boolean;
}) {
  const lot = grid && marker.roadLevel === undefined ? buildingLot(grid, marker.x, marker.y) : undefined;
  const { x, y } = scene.project(lot ? { x: lot.cx, y: lot.cz } : marker);
  if (x < -32 || x > viewport.width + 32 || y < -32 || y > viewport.height + 32) return null;
  // 透视投影下地块不再是固定菱形。依次投影四个角，保留坡度和高架层。
  const corners = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].map(([dx, dy]) => {
    if (lot) {
      const p = lotPoint(lot, dx * lot.size, dy * lot.size);
      return scene.project({ x: p.x, y: p.z });
    }
    return scene.project({ x: marker.x + dx, y: marker.y + dy, roadLevel: marker.roadLevel, roadCenter: marker });
  });
  return (
    <div role="status" className="absolute inset-0 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
      <span className="sr-only">{english ? 'Located tile' : '已定位到地块'} {formatCoordinates(marker)}</span>
      <svg aria-hidden="true" className="absolute inset-0 h-full w-full">
        {corners.every(p => p.x !== -1000 || p.y !== -1000) && (
          <polygon points={corners.map(p => p.x + ',' + p.y).join(' ')} fill="#38bdf866"
            stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
        )}
      </svg>
      {showPin && <MapPin aria-hidden="true" size={30} style={{ left: x, top: y }}
        className="absolute -translate-x-1/2 -translate-y-full fill-sky-600 text-white" />}
    </div>
  );
}

export function CityLabels3D(props: Props) {
  const { scene, state, viewport, mobile, citizenMap, marker, districts, showDistrictNames = true } = props;
  const showNames = (districts || showDistrictNames) && !!state.districts?.length;
  const [a, b, c, d] = props.view?.corners ?? [];
  const width = (p: typeof a, q: typeof a) => Math.hypot(p.gridX - q.gridX, p.gridY - q.gridY);
  const closeUp = !!d && viewport.width >= 18 * Math.sqrt(width(a, b) * width(c, d));
  const showRoads = closeUp && props.showRoadNames !== false && !districts && !citizenMap;
  const anchors = useMemo(() => showRoads ? roadNameAnchors(state.grid, state.roadNet) : [],
    [showRoads, state.grid, state.roadNet]);
  // project 函数的引用不随 Three.js 相机变化。每次收到新视角都要重算屏幕位置。
  const roads = useMemo(() => props.view && anchors.length
    ? positionRoadNames(anchors, 12, name => Math.min(210, Array.from(name).length * 12), scene.project, viewport)
    : [], [props.view, anchors, scene.project, viewport]);
  if (!showNames && !citizenMap && !anchors.length) return null;
  return (
    <div data-city-ui="city-labels-3d" className="pointer-events-none absolute inset-0 overflow-hidden select-none">
      {roads.map(({ id, name, x, y, angle }) => (
        <span key={id} className="absolute max-w-[210px] truncate text-xs font-semibold text-[#fff9e9]"
          style={{ left: x, top: y, transform: `translate(-50%, -50%) rotate(${angle}rad)`,
            textShadow: '0 1px 3px #081628, 0 0 3px #081628, 0 0 5px #081628' }}>{name}</span>
      ))}
      {showNames && <DistrictNames {...props} />}
      {citizenMap && marker && (!marker.cityId || marker.cityId === state.id) &&
        (marker.gridSize === undefined || marker.gridSize === state.gridSize) &&
        <CitizenLocation3D scene={scene} viewport={viewport} marker={marker} grid={state.grid} english={citizenMap.english} showPin={!!citizenMap.post} />}
      {citizenMap && <CitizenMapLayer controls={citizenMap} mobile={mobile} viewport={viewport} project={scene.project} />}
    </div>
  );
}
