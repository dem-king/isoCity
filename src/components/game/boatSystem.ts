import { cruisePlan, disembark, sail } from './roam/assetPacks/transport/cruise';
import { speedMultiplierFor } from './speedMultiplier';
import { useCallback } from 'react';
import { Boat, Pedestrian, TourWaypoint, WorldRenderState, TILE_WIDTH, TILE_HEIGHT } from './types';
import {
  BOAT_COLORS,
  BOATS_PER_DOCK,
  BOATS_PER_DOCK_MOBILE,
  MAX_BOATS,
  MAX_BOATS_MOBILE,
} from './constants';
import { gridToScreen } from './utils';
import { getWaterFeatures, findAdjacentWaterTile, findAdjacentWaterTileForMarina, isOverWater, generateTourWaypoints } from './gridFinders';

export interface BoatSystemRefs {
  pedestriansRef?: React.MutableRefObject<Pedestrian[]>;
  boatsRef: React.MutableRefObject<Boat[]>;
  boatIdRef: React.MutableRefObject<number>;
  boatSpawnTimerRef: React.MutableRefObject<number>;
}

export interface BoatSystemState {
  worldStateRef: React.MutableRefObject<WorldRenderState>;
  isMobile: boolean;
}

export function useBoatSystem(
  refs: BoatSystemRefs,
  systemState: BoatSystemState
) {
  const { boatsRef, boatIdRef, boatSpawnTimerRef, pedestriansRef } = refs;
  const { worldStateRef, isMobile } = systemState;

  // Find marinas and piers callback
  const findMarinasAndPiersCallback = useCallback(() => {
    return getWaterFeatures(worldStateRef.current).docks;
  }, [worldStateRef]);

  // Find adjacent water tile callback
  const findAdjacentWaterTileCallback = useCallback((dockX: number, dockY: number) => {
    const { grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    const adjacent = currentGrid[dockY]?.[dockX]?.building.type === 'marina_docks_small'
      ? findAdjacentWaterTileForMarina : findAdjacentWaterTile;
    return adjacent(currentGrid, currentGridSize, dockX, dockY);
  }, [worldStateRef]);

  // Check if screen position is over water callback
  const isOverWaterCallback = useCallback((screenX: number, screenY: number): boolean => {
    const { grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    return isOverWater(currentGrid, currentGridSize, screenX, screenY);
  }, [worldStateRef]);

  // Generate tour waypoints callback
  const generateTourWaypointsCallback = useCallback((startTileX: number, startTileY: number): TourWaypoint[] => {
    const { grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    return generateTourWaypoints(currentGrid, currentGridSize, startTileX, startTileY);
  }, [worldStateRef]);

  // Update boats - spawn, move, and manage lifecycle
  const updateBoats = useCallback((delta: number) => {
    const { grid: currentGrid, gridSize: currentGridSize, speed: currentSpeed } = worldStateRef.current;
    
    if (!currentGrid || currentGridSize <= 0 || currentSpeed === 0) {
      return;
    }

    const pedestrians = pedestriansRef?.current ?? [];
    for (const p of pedestrians) {
      if (p.cruise && !boatsRef.current.some(b => b.id === p.cruise?.boatId && b.cruise?.rider === p.id)) disembark(p);
    }

    // Find marinas and piers
    const docks = findMarinasAndPiersCallback();
    
    // No boats if no docks
    if (docks.length === 0) {
      for (const p of pedestrians) if (p.cruise) disembark(p);
      boatsRef.current = [];
      return;
    }

    // Calculate max boats based on number of docks - lower on mobile for performance
    const boatsPerDock = isMobile ? BOATS_PER_DOCK_MOBILE : BOATS_PER_DOCK;
    const maxBoatsLimit = isMobile ? MAX_BOATS_MOBILE : MAX_BOATS;
    const maxBoats = Math.min(maxBoatsLimit, Math.floor(docks.length * boatsPerDock));
    
    // Speed multiplier based on game speed
    const speedMultiplier = speedMultiplierFor(currentSpeed);

    const occupied = new Set<string>();
    for (const boat of boatsRef.current) if (boat.cruise) occupied.add(boat.cruise.key);
    const queue = pedestrians.filter(p => p.state === 'at_recreation' && !p.cruise && !p.sailed &&
      p.activityProgress >= .32 && p.activityProgress < .67 &&
      ['marina_docks_small', 'pier_large'].includes(currentGrid[p.destY]?.[p.destX]?.building.type));
    // Spawn timer
    boatSpawnTimerRef.current -= delta * speedMultiplier;
    if (boatsRef.current.length < maxBoats && boatSpawnTimerRef.current <= 0) {
      // Pick a random dock as home base
      const waiting = queue.find(p => !occupied.has(p.destX + ',' + p.destY));
      const homeDock = (waiting && docks.find(d => d.x === waiting.destX && d.y === waiting.destY)) ??
        docks[Math.floor(Math.random() * docks.length)];
      
      // Find adjacent water tile for positioning
      const waterTile = findAdjacentWaterTileCallback(homeDock.x, homeDock.y);
      if (waterTile) {
        // Generate tour waypoints within the connected body of water
        const tourWaypoints = generateTourWaypointsCallback(waterTile.x, waterTile.y);
        
        // Convert to screen coordinates
        const { screenX: originScreenX, screenY: originScreenY } = gridToScreen(waterTile.x, waterTile.y, 0, 0);
        const homeScreenX = originScreenX + TILE_WIDTH / 2;
        const homeScreenY = originScreenY + TILE_HEIGHT / 2;
        
        // Set first tour waypoint as initial destination (or home if no waypoints)
        let firstDestScreenX = homeScreenX;
        let firstDestScreenY = homeScreenY;
        if (tourWaypoints.length > 0) {
          firstDestScreenX = tourWaypoints[0].screenX;
          firstDestScreenY = tourWaypoints[0].screenY;
        }
        
        // Calculate angle to first destination
        const angle = Math.atan2(firstDestScreenY - originScreenY, firstDestScreenX - originScreenX);
        
        boatsRef.current.push({
          id: boatIdRef.current++,
          x: homeScreenX,
          y: homeScreenY,
          angle: angle,
          targetAngle: angle,
          state: 'departing',
          speed: 15 + Math.random() * 10, // Boats are slower than cars
          originX: homeDock.x,
          originY: homeDock.y,
          destX: homeDock.x, // Will be updated based on tour/return
          destY: homeDock.y,
          destScreenX: firstDestScreenX,
          destScreenY: firstDestScreenY,
          age: 0,
          color: BOAT_COLORS[Math.floor(Math.random() * BOAT_COLORS.length)],
          sizeVariant: Math.random() < 0.7 ? 0 : 1, // 70% small boats, 30% medium
          tourWaypoints: tourWaypoints,
          tourWaypointIndex: 0,
          homeScreenX: homeScreenX,
          homeScreenY: homeScreenY,
        });
      }
      
      boatSpawnTimerRef.current = 1 + Math.random() * 2; // 1-3 seconds between spawns
    }

    // Update existing boats
    boatsRef.current = boatsRef.current.filter((boat) => {
      if (!boat.cruise && (boat.age === 0 || boat.state === 'docked') && queue.length) {
        const key = boat.originX + ',' + boat.originY;
        const passenger = !occupied.has(key) && queue.find(p => p.destX === boat.originX && p.destY === boat.originY);
        if (passenger) {
          boat.cruise = cruisePlan(currentGrid, boat.originX, boat.originY, passenger.id);
          if (boat.cruise) occupied.add(key);
        }
      }
      if (boat.cruise) {
        const rider = pedestrians.find(p => p.id === boat.cruise?.rider);
        return !!rider && sail(boat, currentGrid, rider, delta * speedMultiplier);
      }
      boat.age += delta;
      
      // Distance to destination
      const distToDest = Math.hypot(boat.x - boat.destScreenX, boat.y - boat.destScreenY);
      
      // Calculate next position
      let nextX = boat.x;
      let nextY = boat.y;
      
      switch (boat.state) {
        case 'departing': {
          // Move away from dock, then switch to touring (or sailing if no waypoints)
          nextX = boat.x + Math.cos(boat.angle) * boat.speed * delta * speedMultiplier;
          nextY = boat.y + Math.sin(boat.angle) * boat.speed * delta * speedMultiplier;
          
          if (boat.age > 2) {
            // Start touring if we have waypoints, otherwise head home
            if (boat.tourWaypoints.length > 0) {
              boat.state = 'touring';
              boat.tourWaypointIndex = 0;
              // Set first waypoint as destination
              boat.destScreenX = boat.tourWaypoints[0].screenX;
              boat.destScreenY = boat.tourWaypoints[0].screenY;
            } else {
              // No tour, just sail around briefly then return
              boat.state = 'sailing';
              boat.destScreenX = boat.homeScreenX;
              boat.destScreenY = boat.homeScreenY;
            }
          }
          break;
        }
        
        case 'touring': {
          // Navigate through tour waypoints
          const angleToWaypoint = Math.atan2(boat.destScreenY - boat.y, boat.destScreenX - boat.x);
          boat.targetAngle = angleToWaypoint;
          
          // Smooth turning (slightly slower for leisurely tour)
          let angleDiff = boat.targetAngle - boat.angle;
          while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
          while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
          boat.angle += angleDiff * Math.min(1, delta * 1.8);
          
          // Calculate next position
          nextX = boat.x + Math.cos(boat.angle) * boat.speed * delta * speedMultiplier;
          nextY = boat.y + Math.sin(boat.angle) * boat.speed * delta * speedMultiplier;
          
          // Check if reached current waypoint
          if (distToDest < 40) {
            boat.tourWaypointIndex++;
            
            // Check if there are more waypoints
            if (boat.tourWaypointIndex < boat.tourWaypoints.length) {
              // Move to next waypoint
              const nextWaypoint = boat.tourWaypoints[boat.tourWaypointIndex];
              boat.destScreenX = nextWaypoint.screenX;
              boat.destScreenY = nextWaypoint.screenY;
            } else {
              // Tour complete - head back home
              boat.state = 'sailing';
              boat.destScreenX = boat.homeScreenX;
              boat.destScreenY = boat.homeScreenY;
              boat.age = 0; // Reset age for the return trip
            }
          }
          
          // Safety: remove boats that have been touring too long (stuck)
          if (boat.age > 120) {
            return false;
          }
          break;
        }
        
        case 'sailing': {
          // Navigate toward home dock with gentle course corrections
          const angleToDestination = Math.atan2(boat.destScreenY - boat.y, boat.destScreenX - boat.x);
          boat.targetAngle = angleToDestination;
          
          // Smooth turning
          let angleDiff = boat.targetAngle - boat.angle;
          while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
          while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
          boat.angle += angleDiff * Math.min(1, delta * 2);
          
          // Calculate next position
          nextX = boat.x + Math.cos(boat.angle) * boat.speed * delta * speedMultiplier;
          nextY = boat.y + Math.sin(boat.angle) * boat.speed * delta * speedMultiplier;
          
          // Check if approaching home dock
          if (distToDest < 60) {
            boat.state = 'arriving';
          }
          
          // Safety: remove boats that have been sailing too long (stuck)
          if (boat.age > 60) {
            return false;
          }
          break;
        }
        
        case 'arriving': {
          // Slow down and dock at home
          boat.speed = Math.max(5, boat.speed - delta * 8);
          
          const angleToDestination = Math.atan2(boat.destScreenY - boat.y, boat.destScreenX - boat.x);
          boat.targetAngle = angleToDestination;
          
          // Smooth turning
          let angleDiff = boat.targetAngle - boat.angle;
          while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
          while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
          boat.angle += angleDiff * Math.min(1, delta * 3);
          
          nextX = boat.x + Math.cos(boat.angle) * boat.speed * delta * speedMultiplier;
          nextY = boat.y + Math.sin(boat.angle) * boat.speed * delta * speedMultiplier;
          
          // Check if docked at home
          if (distToDest < 15) {
            boat.state = 'docked';
            boat.age = 0; // Reset age for dock timer
          }
          break;
        }
        
        case 'docked': {
          // Wait at dock, then generate a new tour and depart
          if (boat.age > 3 + Math.random() * 3) {
            // Generate fresh tour waypoints for the next trip
            const waterTile = findAdjacentWaterTileCallback(boat.originX, boat.originY);
            if (waterTile) {
              boat.tourWaypoints = generateTourWaypointsCallback(waterTile.x, waterTile.y);
              boat.tourWaypointIndex = 0;
            }
            
            boat.state = 'departing';
            boat.speed = 15 + Math.random() * 10;
            boat.age = 0;
            
            // Set initial destination for departure
            if (boat.tourWaypoints.length > 0) {
              boat.destScreenX = boat.tourWaypoints[0].screenX;
              boat.destScreenY = boat.tourWaypoints[0].screenY;
            } else {
              // No waypoints - pick a random direction temporarily
              boat.destScreenX = boat.homeScreenX + (Math.random() - 0.5) * 200;
              boat.destScreenY = boat.homeScreenY + (Math.random() - 0.5) * 200;
            }
            
            // Calculate angle to new destination
            const angle = Math.atan2(boat.destScreenY - boat.y, boat.destScreenX - boat.x);
            boat.angle = angle;
            boat.targetAngle = angle;
          }
          break;
        }
      }
      
      // Check if next position is over water (skip for docked boats)
      if (boat.state !== 'docked') {
        if (!isOverWaterCallback(nextX, nextY)) {
          // Next position would be on land - remove the boat
          return false;
        }
        
        // Update position
        boat.x = nextX;
        boat.y = nextY;
      }
      
      return true;
    });
  }, [worldStateRef, pedestriansRef, boatsRef, boatIdRef, boatSpawnTimerRef, findMarinasAndPiersCallback, findAdjacentWaterTileCallback, isOverWaterCallback, generateTourWaypointsCallback, isMobile]);

  return { updateBoats };
}
