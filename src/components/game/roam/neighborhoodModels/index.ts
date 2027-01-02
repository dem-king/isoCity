import type { BuildingType } from '@/types/game';
import type { Builder } from '../realisticAssets/geometry';
import { housing } from './housing';
import { defense } from './defense';
import { education } from './education';
import { centers } from './centers';
import { gates } from './gates';
import { amenities } from './amenities';
import { outdoors } from './outdoors';

export interface NeighborhoodDesign {
  id: `local:${BuildingType}`;
  type: BuildingType;
  label: string;
  size: number; width?:number; depth?:number;
  draw: Builder;
  portal?: { u: number; v: number; width: number; height: number; lift: number };
}

export const designs: readonly NeighborhoodDesign[] = [
  ...housing, ...defense, ...education, ...centers,
  ...gates, ...amenities, ...outdoors,
];
