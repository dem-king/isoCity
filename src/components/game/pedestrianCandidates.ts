import {
  findEnterableBuildings, findPedestrianDestinations, findRecreationAreas, findResidentialBuildings,
} from './gridFinders';
import { findBeachTiles } from './pedestrianSystem';
import type { WorldRenderState } from './types';

type PedestrianWorld = Pick<WorldRenderState, 'grid' | 'gridSize'>;

function collectCandidates({ grid, gridSize }: PedestrianWorld) {
  const residentials = findResidentialBuildings(grid, gridSize);
  if (!residentials.length) return null;
  const destinations = findPedestrianDestinations(grid, gridSize);
  if (!destinations.length) return null;

  // Specialized spawn modes are random. Only search when a pedestrian
  // actually needs that mode and reuse the result for the rest of the batch.
  let beaches: ReturnType<typeof findBeachTiles> | undefined;
  let recreation: ReturnType<typeof findRecreationAreas> | undefined;
  let enterable: ReturnType<typeof findEnterableBuildings> | undefined;
  return {
    residentials, destinations,
    get beaches() { return beaches ??= findBeachTiles(grid, gridSize); },
    get recreation() { return recreation ??= findRecreationAreas(grid, gridSize); },
    get enterable() { return enterable ??= findEnterableBuildings(grid, gridSize); },
  };
}

// Store only the latest published grid per canvas. A new snapshot can
// change construction or abandonment even if the building types match.
const cache = new WeakMap<PedestrianWorld, PedestrianWorld & {
  candidates: ReturnType<typeof collectCandidates>;
}>();

export function getPedestrianCandidates(world: PedestrianWorld) {
  const { grid, gridSize } = world;
  const cached = cache.get(world);
  if (cached?.grid === grid && cached.gridSize === gridSize) return cached.candidates;
  const candidates = collectCandidates(world);
  cache.set(world, { grid, gridSize, candidates });
  return candidates;
}
