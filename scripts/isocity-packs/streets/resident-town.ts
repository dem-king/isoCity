import { BUILDING_STATS, type GameState, type Tile } from '@/types/game';
import { createCityLifeRuntime, stepCityLife, type CityLifeDeps } from '@/components/game/cityLife/engine';
import { createPedestrian, handleArrivalAtDestination, updatePedestrianState } from '@/components/game/pedestrianSystem';
import { getShopInventory, purchase, type Checkout } from '@/games/isocity/inventory';
import type { Pedestrian } from '@/components/game/types';
import type { Station } from '@/components/game/roam/assetPacks/streets/service';

export const x=10,y=9,size=20;
export const actor=(entity:Pedestrian)=>({kind:'ped' as const,id:entity.id,entity});
const ref=<T>(current:T)=>({current});

export function town(type:Station) {
  const grid=Array.from({length:size},(_,j)=>Array.from({length:size},(_,i):Tile=>({
    x:i,y:j,zone:'none',landValue:50,pollution:0,crime:0,traffic:0,hasSubway:false,
    building:{type:'grass',level:1,population:0,jobs:0,powered:true,watered:true,onFire:false,
      fireProgress:0,age:0,constructionProgress:100,abandoned:false},
  })));
  for(let i=3;i<=x;i++) grid[y+1][i].building.type='road';
  Object.assign(grid[y][5].building,{type:'house_small',population:25});
  const building=grid[y][x].building;
  Object.assign(building,{type,jobs:BUILDING_STATS[type].maxJobs});
  const city:Pick<GameState,'grid'|'inventory'|'speed'|'tick'>={grid,speed:1,tick:20};
  const calls:string[]=[];
  const checkout:Checkout=req=>{
    calls.push(req.customerId);
    const sale=purchase(city,req);
    city.inventory=sale.inventory;
    return sale.receipt;
  };
  const people:Pedestrian[]=[];
  const deps:CityLifeDeps={
    worldStateRef:ref({grid,gridSize:size,speed:1,checkout}),
    pedestriansRef:ref(people),gridVersionRef:ref(1),pedestrianIdRef:ref(1),carsRef:ref([]),carIdRef:ref(0),
    nonMotorizedVehiclesRef:ref([]),nonMotorizedIdRef:ref(0),busesRef:ref([]),trainsRef:ref([]),isMobile:false,
  };
  const runtime=createCityLifeRuntime();
  function arrive(id:number,work=false,pocketed=false){
    const p=createPedestrian(id,5,y,x,y,'commercial',[{x,y:y+1}],0,'east');
    p.progress=0;
    p.maxAge=900;
    p.journey={journeyId:id,mode:pocketed?'car':'walk',purpose:work?'work':'shop',leg:'outbound',walkTo:'dest',pocketed};
    handleArrivalAtDestination(p,grid,size);
    people.push(p);
    return p;
  }
  function frame(dt:number,speed=1,dispatch=false){
    if(dispatch) stepCityLife(deps,runtime,dt);
    const peds=deps.pedestriansRef.current;
    const alive=peds.filter(p=>updatePedestrianState(p,dt,speed,grid,size,peds,'clear',undefined,checkout));
    peds.splice(0,peds.length,...alive);
  }
  return {grid,city,building,people,deps,arrive,frame,calls,stock:()=>getShopInventory(city,x,y)!};
}

export function fixedRandom<T>(action:()=>T) {
  let seed=381;
  const random=Math.random;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  try {return action();} finally {Math.random=random;}
}
