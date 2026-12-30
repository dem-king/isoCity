import { PLANE_SCALES } from './constants';
import type { Airplane, ContrailParticle, Seaplane } from './types';

export function planeScale(plane: Airplane | Seaplane): number {
  const type = 'planeType' in plane ? plane.planeType : 'seaplane';
  const altitudeScale = type === 'seaplane' && plane.altitude <= 0.1 ? 0.85 : 0.7 + plane.altitude * 0.5;
  return PLANE_SCALES[type] * altitudeScale;
}

export function createContrailParticle(plane: Airplane | Seaplane): ContrailParticle {
  // 图集中机身中心到尾部约 170px，水上飞机约 120px。沿航向反推，避免固定屏幕偏移。
  const distance = ('planeType' in plane ? 170 : 120) * planeScale(plane);
  return {
    x: plane.x - Math.cos(plane.angle) * distance,
    y: plane.y - Math.sin(plane.angle) * distance,
    age: 0,
    opacity: 1,
  };
}
