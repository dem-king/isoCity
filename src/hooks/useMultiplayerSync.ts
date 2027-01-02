'use client';

import { useEffect, useCallback, useRef } from 'react';
import { useMultiplayerOptional } from '@/context/MultiplayerContext';
import { useGame } from '@/context/GameContext';
import { GameAction, GameActionInput, type Placement } from '@/lib/multiplayer/types';
import { Tool, Budget, GameState, SavedCityMeta } from '@/types/game';
import { roomCityWithLocalFeed, saveGet, saveSet } from '@/lib/saveStorage';

// Batch placement buffer for reducing message count during drags
const BATCH_FLUSH_INTERVAL = 100; // ms - flush every 100ms during drag
const BATCH_MAX_SIZE = 100; // Max placements before force flush

// Storage key for saved cities index (matches page.tsx)
const SAVED_CITIES_INDEX_KEY = 'isocity-saved-cities-index';

// Update the saved cities index with the current multiplayer city state
function updateSavedCitiesIndex(state: GameState, roomCode: string): void {
  if (typeof window === 'undefined') return;
  try {
    // Load existing cities
    const saved = saveGet(SAVED_CITIES_INDEX_KEY);
    const cities: SavedCityMeta[] = saved ? JSON.parse(saved) : [];
    
    // Create updated city meta
    const cityMeta: SavedCityMeta = {
      id: state.id || `city-${Date.now()}`,
      cityName: state.cityName || 'Co-op City',
      population: state.stats.population,
      money: state.stats.money,
      year: state.year,
      month: state.month,
      gridSize: state.gridSize,
      savedAt: Date.now(),
      roomCode: roomCode,
    };
    
    // Find and update or add
    const existingIndex = cities.findIndex(c => c.roomCode === roomCode);
    if (existingIndex >= 0) {
      cities[existingIndex] = cityMeta;
    } else {
      cities.unshift(cityMeta);
    }
    
    // Keep only the last 20 cities and save
    saveSet(SAVED_CITIES_INDEX_KEY, JSON.stringify(cities.slice(0, 20)));
  } catch (e) {
    console.error('Failed to update saved cities index:', e);
  }
}

/**
 * Hook to sync game actions with multiplayer.
 * 
 * When in multiplayer mode:
 * - Local actions are broadcast to peers
 * - Remote actions are applied to local state
 * - Room snapshots load before the current city is published
 */
export function useMultiplayerSync() {
  const multiplayer = useMultiplayerOptional();
  const game = useGame();
  const lastActionRef = useRef<string | null>(null);
  
  // Batching for placements - use refs to avoid stale closures
  const placementBufferRef = useRef<Placement[]>([]);
  const flushTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const multiplayerRef = useRef(multiplayer);
  
  // Keep multiplayer ref updated
  useEffect(() => {
    multiplayerRef.current = multiplayer;
  }, [multiplayer]);

  // Apply a remote action to the local game state
  const applyRemoteAction = useCallback((action: GameAction) => {
    // Guard against null/undefined actions (can happen with malformed broadcasts)
    if (!action || !action.type) {
      console.warn('[useMultiplayerSync] Received invalid action:', action);
      return;
    }
    
    switch (action.type) {
      // 远端玩家的施工工具和门柱朝向仅用于这次施工，保留本机工具与打开的面板。
      case 'place':
        game.placeAtTile(action.x, action.y, true, action.style, action.tool, action.orientation, action.streetAim, action.freeLot);
        break;

      case 'placeBatch':
        for (const placement of action.placements) {
          game.placeAtTile(placement.x, placement.y, true, placement.style, placement.tool, placement.orientation, placement.streetAim, placement.freeLot);
        }
        break;

      case 'bulldoze':
        game.placeAtTile(action.x, action.y, true, undefined, 'bulldoze');
        break;
        
      case 'setTaxRate':
        game.setTaxRate(action.rate);
        break;
        
      case 'setBudget':
        game.setBudgetFunding(action.key, action.funding);
        break;
        
      case 'setSpeed':
        game.setSpeed(action.speed);
        break;
        
      case 'setDisasters':
        game.setDisastersEnabled(action.enabled);
        break;
        
      case 'nameRoad':
        game.setRoadName(action.target, action.name, true);
        break;

      case 'editDistrict':
        if (action.gridSize === game.state.gridSize) game.editDistrict(action.edit, true);
        break;

      case 'orientBuilding':
        if (action.gridSize === game.state.gridSize) {
          game.setBuildingOrientation(action.x, action.y, action.orientation, true);
        }
        break;

      case 'terrain':
        game.applyTerrainPath(action.path, action);
        break;

      case 'terrainResize':
        game.resizeTerrain(action);
        break;

      case 'drawRoad':
        if (action.draft) game.placeFreeRoad(action.draft, true);
        break;

      case 'drawFence':
        if (action.draft && action.gridSize === game.state.gridSize) game.placeFreeFence(action.draft, true);
        break;

      case 'createBridges':
        // Create bridges along a drag path (for road/rail drags across water)
        game.finishTrackDrag(action.pathTiles, action.trackType, true); // isRemote = true
        break;
        
      case 'fullState':
        // Ignore - full state sync is handled separately via state-sync event
        // Blocking this prevents malicious players from overwriting game state
        break;
        
      case 'tick':
        // Apply tick data from host (for guests)
        // This would require more complex state merging
        // For now, we rely on periodic full state syncs
        break;
    }
  }, [game]);

  // Register callback to receive remote actions
  useEffect(() => {
    if (!multiplayer) return;

    multiplayer.setOnRemoteAction((action: GameAction) => {
      // Apply remote actions to local game state
      applyRemoteAction(action);
    });

    return () => {
      multiplayer.setOnRemoteAction(null);
    };
  }, [multiplayer, applyRemoteAction]);
  
  // Flush batched placements - uses ref to avoid stale closure issues
  const flushPlacements = useCallback(() => {
    const mp = multiplayerRef.current;
    if (!mp || placementBufferRef.current.length === 0) return;
    
    if (flushTimeoutRef.current) {
      clearTimeout(flushTimeoutRef.current);
      flushTimeoutRef.current = null;
    }
    
    const placements = [...placementBufferRef.current];
    placementBufferRef.current = [];
    
    if (placements.length === 1) {
      // Single placement - send as regular place action
      mp.dispatchAction({ type: 'place', ...placements[0] });
    } else {
      // Multiple placements - send as batch
      mp.dispatchAction({ type: 'placeBatch', placements });
    }
  }, []);
  
  // Register callback to broadcast local placements (with batching)
  useEffect(() => {
    if (!multiplayer || multiplayer.connectionState !== 'connected') {
      game.setPlaceCallback(null);
      // Flush any pending placements
      if (placementBufferRef.current.length > 0) {
        placementBufferRef.current = [];
      }
      if (flushTimeoutRef.current) {
        clearTimeout(flushTimeoutRef.current);
        flushTimeoutRef.current = null;
      }
      return;
    }
    
    game.setPlaceCallback(placement => {
      const { x, y, tool } = placement;
      if (tool === 'bulldoze') {
        // Bulldoze is sent immediately (not batched)
        flushPlacements(); // Flush any pending placements first
        multiplayer.dispatchAction({ type: 'bulldoze', x, y });
      } else if (tool !== 'select') {
        // Add to batch
        placementBufferRef.current.push(placement);
        
        // Force flush if batch is large
        if (placementBufferRef.current.length >= BATCH_MAX_SIZE) {
          flushPlacements();
        } else if (!flushTimeoutRef.current) {
          // Schedule flush after interval
          flushTimeoutRef.current = setTimeout(() => {
            flushTimeoutRef.current = null;
            flushPlacements();
          }, BATCH_FLUSH_INTERVAL);
        }
      }
    });
    
    return () => {
      // Flush remaining placements before disconnecting
      flushPlacements();
      game.setPlaceCallback(null);
    };
  }, [multiplayer, multiplayer?.connectionState, game, flushPlacements]);

  // Send each road or fence in one action, keeping the endpoints and curve intact.
  useEffect(() => {
    if (!multiplayer || multiplayer.connectionState !== 'connected') {
      game.setBridgeCallback(null);
      game.setRoadCallback(null);
      return;
    }
    
    game.setRoadCallback(action => {
      flushPlacements();
      multiplayer.dispatchAction(action);
    });
    game.setBridgeCallback(({ pathTiles, trackType }) => {
      // The receiving city needs both approaches before it checks the crossing.
      flushPlacements();
      multiplayer.dispatchAction({ type: 'createBridges', pathTiles, trackType });
    });
    
    return () => {
      game.setBridgeCallback(null);
      game.setRoadCallback(null);
    };
  }, [multiplayer, multiplayer?.connectionState, game, flushPlacements]);

  const { isStateReady, loadState, state } = game;
  const isMultiplayer = multiplayer?.connectionState === 'connected';
  const roomCode = multiplayer?.roomCode ?? null;
  const initialState = multiplayer?.initialState;
  const updateGameState = multiplayer?.updateGameState;
  const lastSnapshot = useRef<GameState | null>(null);
  const beforeLoad = useRef<GameState | null>(null);
  const lastIndexUpdateRef = useRef<number>(0);
  useEffect(() => {
    if (!isMultiplayer || !roomCode || !isStateReady || !updateGameState) return;

    // A peer can send a fresher map at the same tick as the database snapshot while paused.
    // Wait for loadState to commit, even if React re-runs this effect with the old city.
    if (initialState && initialState !== lastSnapshot.current) {
      if (loadState(JSON.stringify(roomCityWithLocalFeed(initialState)))) {
        lastSnapshot.current = initialState;
        beforeLoad.current = state;
      }
      return;
    }
    if (state === beforeLoad.current) return;
    beforeLoad.current = null;

    // The provider keeps the latest state for joiners and flushes pending saves on exit.
    // Throttling again here can drop the last edit when the simulation is paused.
    updateGameState(state);
    
    // Also update the local saved cities index (less frequently - every 10 seconds)
    const now = Date.now();
    if (now - lastIndexUpdateRef.current > 10000) {
      lastIndexUpdateRef.current = now;
      updateSavedCitiesIndex(state, roomCode);
    }
  }, [isMultiplayer, roomCode, isStateReady, initialState, loadState, state, updateGameState]);

  // Broadcast a local action to peers
  const broadcastAction = useCallback((action: GameActionInput) => {
    if (!multiplayer || multiplayer.connectionState !== 'connected') return;
    
    // Prevent broadcasting the same action twice
    const actionKey = JSON.stringify(action);
    if (lastActionRef.current === actionKey) return;
    lastActionRef.current = actionKey;
    
    // Clear the ref after a short delay to allow repeated actions
    setTimeout(() => {
      if (lastActionRef.current === actionKey) {
        lastActionRef.current = null;
      }
    }, 100);
    
    multiplayer.dispatchAction(action);
  }, [multiplayer]);

  // Helper to broadcast a placement action
  // Uses object parameter to prevent accidental coordinate swapping
  const broadcastPlace = useCallback(({ x, y, tool, style }: { x: number; y: number; tool: Tool; style?: string }) => {
    if (tool === 'bulldoze') {
      broadcastAction({ type: 'bulldoze', x, y });
    } else if (tool !== 'select') {
      broadcastAction({ type: 'place', x, y, tool, ...(style ? { style } : {}) });
    }
  }, [broadcastAction]);

  // Helper to broadcast tax rate change
  const broadcastTaxRate = useCallback((rate: number) => {
    broadcastAction({ type: 'setTaxRate', rate });
  }, [broadcastAction]);

  // Helper to broadcast budget change
  const broadcastBudget = useCallback((key: keyof Budget, funding: number) => {
    broadcastAction({ type: 'setBudget', key, funding });
  }, [broadcastAction]);

  // Helper to broadcast speed change
  const broadcastSpeed = useCallback((speed: 0 | 1 | 2 | 3) => {
    broadcastAction({ type: 'setSpeed', speed });
  }, [broadcastAction]);

  // Helper to broadcast disasters toggle
  const broadcastDisasters = useCallback((enabled: boolean) => {
    broadcastAction({ type: 'setDisasters', enabled });
  }, [broadcastAction]);

  const isHost = multiplayer?.isHost ?? false;
  const playerCount = multiplayer?.players.length ?? 0;
  const connectionState = multiplayer?.connectionState ?? 'disconnected';
  const disconnect = multiplayer?.leaveRoom;
  const leaveRoom = useCallback(() => {
    flushPlacements();
    disconnect?.();
  }, [flushPlacements, disconnect]);

  return {
    isMultiplayer,
    isHost,
    playerCount,
    roomCode,
    connectionState,
    players: multiplayer?.players ?? [],
    broadcastPlace,
    broadcastTaxRate,
    broadcastBudget,
    broadcastSpeed,
    broadcastDisasters,
    broadcastAction,
    leaveRoom,
  };
}
