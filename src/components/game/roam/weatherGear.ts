import * as THREE from 'three';
import type { Weather } from '@/games/isocity/types/realism';
import type { Pedestrian } from '../types';
import type { VisitPose } from '../entrances';
import { weatherGearFor } from '../pedestrianWeather';
import type { WeatherFrame } from './weatherFrame';

const fabrics = [0x33689e, 0x317f79, 0xc65347, 0xd79c3a, 0x384459, 0x86659d];

export function fabric(id: number) {
  return fabrics[Math.abs(id) % fabrics.length];
}

export function streetWeather(frame?: WeatherFrame): Weather {
  if (!frame) return 'clear';
  if (frame.storm > .45) return 'storm';
  if (frame.rain > .15) return 'rain';
  if (frame.snow > .15) return 'snow';
  return frame.heat > .25 ? 'heatwave' : 'clear';
}

export function outdoorGear(p: Pedestrian, weather: Weather, visit?: VisitPose) {
  if (weather === 'clear' || visit?.inside || visit?.open || p.state === 'inside_building' ||
      p.state === 'boarding_transit' || p.state === 'alighting_transit' ||
      p.state === 'entering_building' || p.state === 'exiting_building' ||
      p.state === 'at_beach' || p.state === 'at_recreation') return 'none';
  return weatherGearFor(p.id, weather);
}

// A shallow, ten-panel canopy. The lower edge is at local y=0, the
// ferrule at y=.5. All the umbrellas in the street share one batch.
export function canopyGeometry() {
  const shape = new THREE.LatheGeometry([
    new THREE.Vector2(.5, 0), new THREE.Vector2(.39, .24),
    new THREE.Vector2(.215, .42), new THREE.Vector2(0, .5),
  ], 10);
  shape.name = 'Umbrella canopy';
  return shape;
}
