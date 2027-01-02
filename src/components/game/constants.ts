import { DirectionMeta } from '@/core/types';
import { CarDirection, TILE_WIDTH, TILE_HEIGHT } from './types';

// Vehicle colors (realistic car paint palette)
export const CAR_COLORS = [
  '#e6e8eb', // 珍珠白
  '#b9bfc7', // 银灰
  '#6e7681', // 石墨灰
  '#2e333a', // 曜石黑
  '#b3382c', // 珍珠红
  '#8f2a24', // 酒红
  '#c47a2b', // 琥珀橙
  '#d9b62a', // 出租黄
  '#2f7d5b', // 森林绿
  '#2a7f93', // 青蓝
  '#2f5c9e', // 海军蓝
  '#1f3f73', // 深蓝
];

// Bus system constants
export const BUS_SPEED_MIN = 0.3;
export const BUS_SPEED_MAX = 0.45;
export const MAX_BUSES = 35;
export const MAX_BUSES_MOBILE = 8;
export const BUS_SPAWN_INTERVAL_MIN = 2.5;
export const BUS_SPAWN_INTERVAL_MAX = 6.0;
export const BUS_STOP_DURATION_MIN = 1.6;
export const BUS_STOP_DURATION_MAX = 3.5;

// Pedestrian appearance colors - includes lighter skin tones
export const PEDESTRIAN_SKIN_COLORS = ['#ffe4c4', '#ffd5b8', '#ffc8a8', '#fdbf7e', '#e0ac69', '#c68642', '#8d5524', '#613318'];
export const PEDESTRIAN_SHIRT_COLORS = ['#c94f45', '#d4783a', '#d9b44a', '#5a9c6b', '#4a7fb5', '#7a6bb5', '#c26a8e', '#e8e6e1', '#33383f'];
export const PEDESTRIAN_PANTS_COLORS = ['#2b323c', '#3d4654', '#5b6470', '#31456b', '#6b4a33', '#4d5a3a'];
export const PEDESTRIAN_HAT_COLORS = ['#b3382c', '#2f5c9e', '#2f7d5b', '#d4783a', '#7a6bb5', '#33383f', '#e8e6e1'];

// Pedestrian behavior constants
export const PEDESTRIAN_BUILDING_ENTER_TIME = 2.0;  // Time to enter/exit building (seconds) - slow enough to see
export const PEDESTRIAN_APPROACH_TIME = 3.0;        // Time spent walking from road to shop entrance
export const PEDESTRIAN_MIN_ACTIVITY_TIME = 20.0;   // Minimum time at an activity
export const PEDESTRIAN_MAX_ACTIVITY_TIME = 120.0;  // Maximum time at an activity
export const PEDESTRIAN_BUILDING_MIN_TIME = 15.0;   // Minimum time inside buildings (reduced for more flow)
export const PEDESTRIAN_BUILDING_MAX_TIME = 60.0;   // Maximum time inside buildings (reduced for more flow)
export const PEDESTRIAN_SOCIAL_CHANCE = 0.02;       // Chance to stop and socialize (reduced for perf)
export const PEDESTRIAN_SOCIAL_DURATION = 4.0;      // How long socializing lasts
export const PEDESTRIAN_DOG_CHANCE = 0.05;          // Chance of walking a dog (reduced for perf)
export const PEDESTRIAN_BAG_CHANCE = 0.15;          // Chance of carrying a bag
export const PEDESTRIAN_HAT_CHANCE = 0.15;          // Chance of wearing a hat
export const PEDESTRIAN_IDLE_CHANCE = 0.01;         // Chance to stop and idle briefly (reduced for perf)

// Beach/swimming pedestrian constants
export const PEDESTRIAN_BEACH_MIN_TIME = 30.0;      // Minimum time at beach
export const PEDESTRIAN_BEACH_MAX_TIME = 180.0;     // Maximum time at beach
export const PEDESTRIAN_BEACH_SWIM_CHANCE = 0.6;    // Chance of swimming vs lying on mat
export const PEDESTRIAN_MAT_COLORS = ['#e74c3c', '#3498db', '#2ecc71', '#f1c40f', '#9b59b6', '#e67e22', '#1abc9c', '#ff69b4'];

// Pedestrian performance limits
export const PEDESTRIAN_MAX_COUNT = 560;            // Maximum pedestrians (hard cap) - reduced ~30%
export const PEDESTRIAN_MAX_COUNT_MOBILE = 80;      // Mobile: much lower for performance
export const PEDESTRIAN_SPAWN_BATCH_SIZE = 25;      // How many to try spawning at once

// Airplane system constants
export const AIRPLANE_MIN_POPULATION = 2000; // Minimum population required for airplane activity
export const AIRPLANE_COLORS = ['#ffffff', '#1e40af', '#dc2626', '#059669', '#7c3aed']; // Airline liveries (fallback)

// Available plane types (weighted toward smaller planes for variety)
export const PLANE_TYPES: Array<'737' | '777' | '747' | 'a380' | 'g650'> = ['737', '737', '737', '777', '777', '747', 'a380', 'g650'];
// Seaplane system constants
export const SEAPLANE_MIN_POPULATION = 3000; // Minimum population for seaplanes
export const SEAPLANE_MIN_BAY_SIZE = 12; // Minimum water tiles for a bay to support seaplanes
export const SEAPLANE_COLORS = ['#ffffff', '#1e40af', '#dc2626', '#f97316', '#059669']; // Seaplane liveries
export const MAX_SEAPLANES = 25; // Maximum seaplanes in the city
export const MAX_SEAPLANES_MOBILE = 5; // Mobile: fewer seaplanes for performance
export const SEAPLANE_SPAWN_INTERVAL_MIN = 4; // Minimum seconds between spawns
export const SEAPLANE_SPAWN_INTERVAL_MAX = 10; // Maximum seconds between spawns
export const SEAPLANE_TAXI_TIME_MIN = 4; // Minimum seconds taxiing on water before takeoff
export const SEAPLANE_TAXI_TIME_MAX = 10; // Maximum seconds taxiing
export const SEAPLANE_DOCK_TIME_MIN = 8; // Minimum seconds docked at marina/pier
export const SEAPLANE_DOCK_TIME_MAX = 20; // Maximum seconds docked
export const SEAPLANE_FLIGHT_TIME_MIN = 25; // Minimum flight time in seconds
export const SEAPLANE_FLIGHT_TIME_MAX = 50; // Maximum flight time
export const SEAPLANE_WATER_SPEED = 18; // Speed when taxiing on water (px/sec)
export const SEAPLANE_DOCK_APPROACH_SPEED = 12; // Speed when approaching dock
export const SEAPLANE_TAKEOFF_SPEED = 60; // Speed during takeoff run
export const SEAPLANE_FLIGHT_SPEED_MIN = 70; // Minimum cruising speed
export const SEAPLANE_FLIGHT_SPEED_MAX = 100; // Maximum cruising speed
export const SEAPLANE_MAX_FLIGHTS = 3; // Maximum flights before despawning

// Helicopter system constants
export const HELICOPTER_MIN_POPULATION = 3000; // Minimum population required for helicopter activity
export const HELICOPTER_COLORS = ['#dc2626', '#ffffff', '#1e3a8a', '#f97316', '#059669']; // Red cross, white, navy, orange, green

// Boat system constants
export const BOAT_COLORS = ['#ffffff', '#1e3a5f', '#8b4513', '#2f4f4f', '#c41e3a', '#1e90ff']; // Various boat hull colors
export const BOATS_PER_DOCK = 15; // Number of boats per marina/pier (10x density)
export const BOATS_PER_DOCK_MOBILE = 5; // Mobile: fewer boats per dock (10x density)
export const MAX_BOATS = 120; // Maximum total boats in the city (10x density)
export const MAX_BOATS_MOBILE = 40; // Mobile: fewer boats for performance (10x density)

// Barge system constants (ocean cargo ships)
export const BARGE_COLORS = ['#2c3e50', '#34495e', '#7f8c8d', '#c0392b', '#27ae60', '#2980b9']; // Industrial ship colors
export const BARGE_SPEED_MIN = 8; // Minimum speed (pixels/second) - slower than boats
export const BARGE_SPEED_MAX = 12; // Maximum speed (pixels/second)
export const MAX_BARGES = 4; // Maximum barges in the city at once
export const MAX_BARGES_MOBILE = 2; // Mobile: fewer barges for performance
export const BARGE_SPAWN_INTERVAL_MIN = 8; // Minimum seconds between barge spawns
export const BARGE_SPAWN_INTERVAL_MAX = 20; // Maximum seconds between barge spawns
export const BARGE_DOCK_TIME_MIN = 8; // Minimum seconds docked at marina
export const BARGE_DOCK_TIME_MAX = 15; // Maximum seconds docked at marina
export const BARGE_CARGO_VALUE_MIN = 100; // Minimum cargo value (adds to city income per delivery)
export const BARGE_CARGO_VALUE_MAX = 350; // Maximum cargo value (makes ocean marinas worthwhile)

// Direction metadata helpers
function createDirectionMeta(step: { x: number; y: number }, vec: { dx: number; dy: number }): DirectionMeta {
  const length = Math.hypot(vec.dx, vec.dy) || 1;
  return {
    step,
    vec,
    angle: Math.atan2(vec.dy, vec.dx),
    normal: { nx: -vec.dy / length, ny: vec.dx / length },
  };
}

export const DIRECTION_META: Record<CarDirection, DirectionMeta> = {
  north: createDirectionMeta({ x: -1, y: 0 }, { dx: -TILE_WIDTH / 2, dy: -TILE_HEIGHT / 2 }),
  east: createDirectionMeta({ x: 0, y: -1 }, { dx: TILE_WIDTH / 2, dy: -TILE_HEIGHT / 2 }),
  south: createDirectionMeta({ x: 1, y: 0 }, { dx: TILE_WIDTH / 2, dy: TILE_HEIGHT / 2 }),
  west: createDirectionMeta({ x: 0, y: 1 }, { dx: -TILE_WIDTH / 2, dy: TILE_HEIGHT / 2 }),
};

export const OPPOSITE_DIRECTION: Record<CarDirection, CarDirection> = {
  north: 'south',
  east: 'west',
  south: 'north',
  west: 'east',
};

// Train system constants
export const TRAIN_SPAWN_INTERVAL = 3.0;          // Seconds between train spawn attempts
export const TRAIN_SPAWN_INTERVAL_MOBILE = 6.0;   // Mobile: slower train spawning
export const MIN_RAIL_TILES_FOR_TRAINS = 10;      // Minimum rail tiles needed
export const MAX_TRAINS = 35;                      // Maximum trains in city
export const MAX_TRAINS_MOBILE = 8;               // Mobile: fewer trains for performance
