import { withoutCitizenFeed } from '@/lib/citySaveSnapshot';
import { validFreeBuildings } from '@/lib/freeBuildingSave';
import { bindFreeBuildings } from '@/games/isocity/freeBuildings';
import type { MultiplayerGameState } from '@/lib/multiplayer/types';

/** 共享的旧房间表中可能有非城市快照。只接收城市，并让加入者从自己的空广场开始。 */
export function receivedRoomSnapshot(raw: unknown): MultiplayerGameState | null {
  const state = raw as MultiplayerGameState | null;
  if (typeof state?.cityName !== 'string' || !state.stats || !Array.isArray(state.grid)) return null;
  if (!validFreeBuildings(state.freeBuildings, state.grid.length)) return null;
  bindFreeBuildings(state.grid, state.freeBuildings);
  return { ...withoutCitizenFeed(state), citizenFeed: [] };
}
