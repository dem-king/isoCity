import assert from 'node:assert/strict';
import { captureBlueprint, applyBlueprintToState } from '@/games/isocity/blueprints';
import { parcels, type ParcelType,depthOf } from '@/games/isocity/types/sports';
import { bulldozeTile, createInitialGameState, getBuildingSize, placeBuilding, shrinkGrid } from '@/lib/simulation';
import { createBuildingOriginFinder } from '@/components/game/buildingHelpers';
import { buildPreview } from '@/components/game/roam/buildPreview';
import { compressGameState, decompressGameState } from '@/lib/shareState';
import { modelFor } from '@/components/game/roam/modelRegistry';

function flat(size:number) {
  const city=createInitialGameState(size);
  city.stats.money=1000000000;
  for(const row of city.grid) for(const t of row) {
    t.building.type='grass'; t.heightLevel=0;t.terrainWater=false;
  }
  return city;
}
const local=flat(40),region=flat(184);
const x=8,y=8;
let corners=0,stamps=0,demolitions=0,shares=0,crops=0;
for(const type of Object.keys(parcels) as ParcelType[]) {
  const w=parcels[type],h=depthOf(type,w);
  const city=w>12?region:local,gridSize=city.gridSize;
  const water=type==='container_port'||type==='cargo_wharf';
  if(water) for(const row of city.grid) for(const t of row) if(t.y<y) {
    t.building.type='water';t.terrainWater=true;
  }
  assert.deepEqual(getBuildingSize(type),{width:w,height:h});
  const state=placeBuilding(city,x,y,type,null);
  const {grid}=state;
  assert.equal(grid[y][x].building.type,type);
  assert.equal(placeBuilding(city,gridSize-w+1,0,type,null),city);
  assert.equal(placeBuilding(state,x+w-1,y+h-1,'road',null),state);
  for(let i=0;i<w;i++) for(let j=0;j<h;j++) if(i+j) assert.equal(grid[y+j][x+i].building.type,'empty');
  grid[y][x].building.constructionProgress=100;
  grid[y][x+w]=structuredClone(grid[y][x+w]);
  grid[y][x+w].building.type='house_small';
  const model=modelFor(grid[y][x].building,x,y)!;
  assert.equal(model.size,w);
  assert.equal(model.depth??model.size,h);
  const copy=decompressGameState(compressGameState(state))!.grid!;
  assert.equal(copy[y][x].building.type,type);
  assert.equal(copy[y+h-1][x+w-1].building.type,'empty');
  assert.equal(copy[y][x+w].building.type,'house_small');
  shares++;
  for(const margin of [4,9]) {
    const cropped=shrinkGrid(grid,gridSize,margin)!.grid;
    const remain=cropped.flat().filter(t=>t.building.type===type||t.building.type==='empty');
    assert.equal(remain.length,margin===4?w*h:0,type+' clipped lot');
    assert.equal(grid[y][x].building.type,type);
    crops++;
  }
  const find=createBuildingOriginFinder(grid,gridSize);
  for(const i of [x,x+w-1]) for(const j of [y,y+h-1]) {
    assert.deepEqual(find(i,j),{originX:x,originY:y,buildingType:type});
    corners++;
  }
  const input={grid,gridSize,originX:x,originY:y,width:w,height:h,name:type};
  assert.equal(captureBlueprint({...input,width:w-1}).ok,false);
  const bp=captureBlueprint(input);
  assert.ok(bp.ok,type);
  const paste=applyBlueprintToState(city,bp.slot,x,y);
  assert.ok(paste.ok,type);
  assert.equal(paste.state.grid[y][x].building.type,type);
  stamps++;
  if(water) for(const row of city.grid) for(const t of row) if(t.y<y) {
    t.building.type='grass';t.terrainWater=false;
  }
  for(const i of [0,.5,1]) {
      const hover={x:x+Math.floor(i*(w-1)),y:y+Math.floor(i*(h-1))};
      const preview=buildPreview({state:{...state,selectedTool:'bulldoze'},hover,selectedTile:null,
        pickingTool:false,blueprintStamp:null,drag:null,linear:false,zoning:false,brush:[],
        road:{active:false,preview:null,sketch:null,invalid:false,elevated:null},
        terrain:{active:false,preview:null,invalid:false}});
      assert.equal(preview?.tiles.length,w*h);
      const cleared=bulldozeTile(state,hover.x,hover.y);
      for(let j=0;j<h;j++) for(let k=0;k<w;k++) assert.equal(cleared.grid[y+j][x+k].building.type,'grass');
      assert.deepEqual(cleared.grid[y][x+w].building,grid[y][x+w].building);
      assert.equal(grid[y][x].building.type,type);
      demolitions++;
    }
}
console.log({corners,stamps,demolitions,shares,crops});
