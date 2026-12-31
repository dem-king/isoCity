/**
 * 城市生活调度器 · React 接入层
 *
 * 具体出行生成、候车/上下车/进站/返程推进都在 engine.ts（纯逻辑，便于单测）；
 * 这里只负责持有运行时状态并向画布渲染循环暴露 updateCityLife / resetCityLife。
 */

import React, { useCallback, useRef } from 'react';
import type { Bus, Car, Pedestrian, WorldRenderState } from '../types';
import type { NonMotorizedVehicle } from '../nonMotorizedSystem';
import {
  createCityLifeRuntime,
  stepCityLife,
  type CityLifeRuntime,
} from './engine';

export {
  householdHasCar,
  staySecondsForPurpose,
  computeTripRate,
  createCityLifeRuntime,
  stepCityLife,
} from './engine';
export type { CityLifeRuntime, CityLifeDeps, PendingReturn } from './engine';

export interface CityLifeRefs {
  worldStateRef: React.MutableRefObject<WorldRenderState>;
  gridVersionRef: React.MutableRefObject<number>;
  pedestriansRef: React.MutableRefObject<Pedestrian[]>;
  pedestrianIdRef: React.MutableRefObject<number>;
  carsRef: React.MutableRefObject<Car[]>;
  carIdRef: React.MutableRefObject<number>;
  nonMotorizedVehiclesRef: React.MutableRefObject<NonMotorizedVehicle[]>;
  nonMotorizedIdRef: React.MutableRefObject<number>;
  busesRef: React.MutableRefObject<Bus[]>;
}

export function useCityLife(
  refs: CityLifeRefs,
  options: { isMobile: boolean }
): { updateCityLife: (delta: number) => void; resetCityLife: () => void } {
  const {
    worldStateRef,
    gridVersionRef,
    pedestriansRef,
    pedestrianIdRef,
    carsRef,
    carIdRef,
    nonMotorizedVehiclesRef,
    nonMotorizedIdRef,
    busesRef,
  } = refs;
  const { isMobile } = options;
  const runtimeRef = useRef<CityLifeRuntime>(createCityLifeRuntime());

  const updateCityLife = useCallback((delta: number) => {
    stepCityLife(
      {
        worldStateRef,
        gridVersionRef,
        pedestriansRef,
        pedestrianIdRef,
        carsRef,
        carIdRef,
        nonMotorizedVehiclesRef,
        nonMotorizedIdRef,
        busesRef,
        isMobile,
      },
      runtimeRef.current,
      delta
    );
  }, [
    worldStateRef,
    gridVersionRef,
    pedestriansRef,
    pedestrianIdRef,
    carsRef,
    carIdRef,
    nonMotorizedVehiclesRef,
    nonMotorizedIdRef,
    busesRef,
    isMobile,
  ]);

  const resetCityLife = useCallback(() => {
    runtimeRef.current = createCityLifeRuntime();
  }, []);

  return { updateCityLife, resetCityLife };
}
