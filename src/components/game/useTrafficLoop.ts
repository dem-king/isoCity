'use client';

import { useEffect, useEffectEvent } from 'react';
import { followSeconds } from './follow/motion';

type Update = (delta: number) => void;

interface TrafficLoop {
  mobile: boolean;
  following: boolean;
  paused: boolean;
  updateIncidents: (delta: number) => void;
  updateCars: Update;
  updateBuses: Update;
  updateCityLife: Update;
  updatePedestrians: Update;
  updateNonMotorizedVehicles: Update;
  updateAirplanes: Update;
  updateHelicopters: Update;
  updateSeaplanes: Update;
  updateBoats: Update;
  updateBarges: Update;
  updateTrains: (delta: number) => void;
  updateSignals: (delta: number) => void;
}

// WebGL reads the actors advanced by this simulation clock.
// Returning false retains elapsed time until the next eligible mobile frame.
export function stepTraffic(elapsedMs: number, loop: TrafficLoop): boolean {
  const { mobile, following, paused } = loop;
  if (elapsedMs <= 0 || (mobile && !following && elapsedMs < 33)) return false;
  const delta = following ? followSeconds(elapsedMs) : Math.min(elapsedMs / 1000, 0.3);
  if (!paused) {
    loop.updateIncidents(delta);
    loop.updateCars(delta);
    loop.updateBuses(delta);
    loop.updateCityLife(delta);
    loop.updatePedestrians(delta);
    loop.updateNonMotorizedVehicles(delta);
    loop.updateAirplanes(delta);
    loop.updateHelicopters(delta);
    loop.updateSeaplanes(delta);
    loop.updateBoats(delta);
    loop.updateBarges(delta);
    loop.updateTrains(delta);
    loop.updateSignals(delta);
  }
  return true;
}

type FrameClock = Pick<Window, 'requestAnimationFrame' | 'cancelAnimationFrame'> & {
  performance: Pick<Performance, 'now'>;
};

export function startTrafficLoop(step: (elapsedMs: number) => boolean, clock: FrameClock = window) {
  let last = clock.performance.now();
  function frame(time: number) {
    id = clock.requestAnimationFrame(frame);
    if (step(time - last)) last = time;
  }
  let id = clock.requestAnimationFrame(frame);
  return () => clock.cancelAnimationFrame(id);
}

export function useTrafficLoop(loop: TrafficLoop) {
  const tick = useEffectEvent((elapsedMs: number) => stepTraffic(elapsedMs, loop));
  // Target changes and speed changes never restart the clock.
  useEffect(() => startTrafficLoop(elapsed => tick(elapsed)), []);
}
