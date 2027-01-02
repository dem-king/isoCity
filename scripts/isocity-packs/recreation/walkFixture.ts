import { isVilla } from '@/games/isocity/types/parking';
import type { Tile } from '@/types/game';
import { buildingEntrance, entranceKind } from '@/components/game/entrances';
import { depthOf } from '@/games/isocity/types/sports';
import { samples, type Item } from './cityInventory';

// Keep the exact hash inputs that selected this atlas cell, even for alternative façades.
export function fixture(d:Item, flip=false, side=0) {
  const sample=samples.get(d.id);
  if(!sample || !entranceKind(sample.b.type)) return;
  const {b,x,z}=sample;
  const w=d.size, h=depthOf(d.type,w);
  const size=Math.max(x+w,z+h)+3;
  const empty={heightLevel:0,terrainWater:false,zone:'none',building:{type:'grass'}} as Tile;
  const grid=Array.from({length:size},()=>Array<Tile>(size).fill(empty));
  grid[z][x]={...empty,x,y:z,building:{...b,powered:true,flipped:flip}};
  const road={...empty,building:{type:'road'}} as Tile;
  for(let i=0;i<w;i++){
    if(isVilla(b.type) && (i===0)!==(flip!==(side>=2))) continue;
    const u=side===1?x+w:side===3?x-1:x+i;
    const v=side===0?z+h:side===2?z-1:z+i;
    if(u>=0&&v>=0) grid[v][u]=road;
  }
  const e=buildingEntrance(grid,x,z);
  if(e) return {grid,e};
}
