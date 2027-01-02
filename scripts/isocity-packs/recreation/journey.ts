import { designs as streets } from '@/components/game/roam/assetPacks/streets';
import { designs as transport } from '@/components/game/roam/assetPacks/transport';
import { createCityLifeRuntime, stepCityLife, type CityLifeDeps } from '@/components/game/cityLife/engine';
import { updatePedestrianState } from '@/components/game/pedestrianSystem';
import { designs } from '@/components/game/roam/assetPacks/recreation';
import type { FollowActor } from '@/components/game/follow/targets';
import { scenario } from './visitors';

// One family and a single leisure destination. Only the director may create
// the traveller. Other dispatches are disabled to keep the camera unambiguous.
export function household(type='ferris_wheel') {
  const design=[...designs,...streets,...transport].find(d=>d.type===type)!;
  const {grid,lot}=scenario({type:design.type as typeof designs[number]['type'],size:design.size},false,0,0);
  const row=lot+design.size-1;
  Object.assign(grid[row][3].building,{type:'house_small',population:3,jobs:0});
  const ref=<T>(current:T)=>({current});
  const deps:CityLifeDeps={
    worldStateRef:ref({grid,gridSize:grid.length,speed:1,roadStates:null,parking:null}),
    gridVersionRef:ref(1),pedestriansRef:ref([]),pedestrianIdRef:ref(1),carsRef:ref([]),carIdRef:ref(1),
    nonMotorizedVehiclesRef:ref([]),nonMotorizedIdRef:ref(1),busesRef:ref([]),trainsRef:ref([]),isMobile:false,
  };
  const runtime=createCityLifeRuntime();
  function tick():FollowActor|null {
    const random=Math.random;
    try {
      Math.random=()=>.4;
      stepCityLife(deps,runtime,.08);
      runtime.tripAccumulator=0;
      const people=deps.pedestriansRef.current;
      const ped=people[0];
      if(ped?.journey?.journeyId!==1 || people.length!==1) throw Error('Expected one walker at '+type+' (pedestrians '+people.length+', bikes '+deps.nonMotorizedVehiclesRef.current.length+', cars '+deps.carsRef.current.length+')');
      if(!updatePedestrianState(ped,.08,1,grid,grid.length,people)) return null;
      return {kind:'ped',id:ped.id,entity:ped};
    } finally { Math.random=random; }
  }
  return {grid,tick};
}
