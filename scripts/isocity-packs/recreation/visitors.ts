import type { Tile } from '@/types/game';
import { createPedestrian, updatePedestrianState } from '@/components/game/pedestrianSystem';
import type { Pedestrian, PedestrianActivity } from '@/components/game/types';
import type { RecreationDesign } from '@/components/game/roam/assetPacks/recreation';
import type { FollowActor } from '@/components/game/follow/targets';

export function scenario(d:Pick<RecreationDesign,'type'|'size'>,flipped=false,side=0,count=1,demonstrate=false) {
  const size=Math.max(14,d.size+9), lot=5;
  const grid=Array.from({length:size},(_,y)=>Array.from({length:size},(_,x)=>({
    x,y,zone:'none',heightLevel:0,terrainWater:false,
    building:{type:'empty',level:1,constructionProgress:100,abandoned:false,powered:true,watered:true},
  } as Tile)));
  grid[lot][lot].building={...grid[lot][lot].building,type:d.type,flipped};
  const street=[lot+d.size,lot+d.size,lot-1,lot-1][side];
  for(let i=0;i<size;i++) {
    grid[side%2?i:street][side%2?street:i].building.type='road';
  }
  const route=Array.from({length:lot},(_,i)=>side%2?{x:street,y:i+1}:{x:i+1,y:street});
  const visitors:Pedestrian[]=[],actors:FollowActor[]=[];
  if(d.type!=='park_gate') for(let i=0;i<count;i++) {
    const p=createPedestrian(i+12,route[0].x,route[0].y,lot,lot,'park',route,route.length-1,side%2?'west':'south');
    p.progress=0;
    p.sidewalkSide=side===0||side===3?'left':'right';
    p.shirtColor=['#e04432','#276db4','#f39e25'][i%3];
    p.hasHat=p.hasBag=p.hasDog=false;
    p.hatColor='#3b7349';
    p.pantsColor='#233854';
    p.maxAge=540;
    visitors.push(p);
    actors.push({kind:'ped',entity:p,id:p.id});
    updatePedestrianState(p,.01,1,grid,size,visitors);
    if(p.state!=='at_recreation') throw Error(d.type+' did not start a visit ('+p.state+')');
    if(demonstrate) {
      const focus:Record<string,PedestrianActivity>={ basketball_courts:'playing_basketball',
        tennis:'playing_tennis',baseball_field_small:'playing_baseball',soccer_field_small:'playing_soccer',
        skate_park:'skateboarding',football_field:'playing_soccer',playground_large:'playground',
        park:'sitting_bench',woodland_pond:'walking_dog' };
      p.activity=focus[d.type]??p.activity;
      p.skinColor='#bf8155';
    }
    p.activityDuration=Math.max(p.activityDuration,d.size>=3?90:64);
    updatePedestrianState(p,0,1,grid,size,visitors);
  }
  return {grid,actors,visitors,lot,center:lot+(d.size-1)/2};
}
