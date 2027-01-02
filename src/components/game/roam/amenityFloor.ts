import type { Tile } from '@/types/game';
import { space } from './assetPacks/transport/space';
import { cascadeSteps } from './assetPacks/recreation/stairs';
import { streetSeats } from './assetPacks/recreation/schedule';

const seats=new Set<string>(streetSeats);
// Local metre clearances include a shoulder margin on each side. The
// standing visitor may approach a seat but never stand inside the backrest.
export function amenityFloor(grid:Tile[][],x:number,z:number){
  const col=Math.round(x),row=Math.round(z),b=grid[row][col].building;
  const type=b.type;
  if((!seats.has(type)&&type!=='waterfall_steps'&&type!=='flower_stepping_stones') ||
      b.abandoned || (b.constructionProgress??100)<100) return;
  const site=space(grid,col,row,1);
  const [u,v]=site.local(x,z);
  const a=Math.abs(u),c=Math.abs(v);
  const floor=(y:number)=>site.base+y/20;
  if(type==='waterfall_steps'){
    if(a<5.04||a>9.3) return null;
    return floor(cascadeSteps.find(t=>v>=t.z-t.run/2)?.y??4.98);
  }
  if(type==='flower_stepping_stones'){
    const i=Math.round(v/.608);
    return floor(Math.abs(i)<=15&&Math.hypot(u-1.15*Math.sin(.22*i),v-.608*i)<.28?.252:.22);
  }
  if(type.startsWith('bench_')) return a<1.37&&c<.67?null:floor(0);
  if(type==='kiosk_photo'){
    if(v>.18&&v<1.16&&Math.abs(u-.31)<.245) return floor(v<.75?.094:0);
    return a<1.6&&c<1.16?null:floor(0);
  }
  if(a>=3.07||c>=2.52) return floor(0);
  if(a>(type==='kiosk_vr'?.37:.43)||v<-.46) return null;
  return floor(v>2.16?0:.12);
}
