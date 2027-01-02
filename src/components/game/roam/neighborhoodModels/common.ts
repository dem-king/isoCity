import { isParcel,lotDepth,parcels } from '@/games/isocity/types/sports';
import { campus as expandCampus } from '../campus';
import { localDoors } from '../../cityLife/civicPlans';
import type { BuildingType } from '@/types/game';
import type { Builder } from '../realisticAssets/geometry';
import type { Sculpt, Skin } from '../realisticAssets/kit';
import type { NeighborhoodDesign } from './index';

export const pi = Math.PI, sides = [-1, 1];
export const cream = 0xeee7d6, steel = 0x374957, pane = 0x54778a, gold = 0xd4a354,
  wood = 0x92603e, leaf = 0x61843e, lamp = 0xffdfa1, stone = 0xbfb8a7, brick = 0xa35741;

export function design(type: BuildingType, label: string, size: number, draw: Builder,
  door?: [x: number, z: number, width: number, height: number, lift?: number]): NeighborhoodDesign {
  if(isParcel(type)) {
    size=parcels[type];
    if(type!=='army_barracks' && type!=='tank_factory' && type!=='prison') draw=expandCampus(type,draw);
  }
  door ??= localDoors[type];
  return { id: `local:${type}`, type, label, size, draw,
    ...(type==='military_airport'&&{width:size,depth:lotDepth.military_airport}),
    ...(door && { portal: { u: door[0]/20, v: door[1]/20, width: door[2]/20,
      height: door[3]/20, lift: (door[4] ?? .28)/20 } }) };
}

export function pad(k: Sculpt, span: number, color = stone, skin: Skin = 'pave') {
  k.box(0,.08,0,span-.36,.16,span-.36,color,skin);
}

export function hedge(k: Sculpt, x: number, z: number, w: number, d = 1.6) {
  k.box(x,.33,z,w,.36,d,0xd3cabb,'stone');
  k.box(x,.72,z,w-.19,.52,d-.19,leaf,'leaf');
  if (k.near) for (let i=0; i<Math.floor(w); i++)
    k.ball(x-w/2+.6+i,.92,z,1.22,.81,d*.89,i%2 ? 0x799843 : 0x547536);
}

export function pole(k: Sculpt, x: number, z: number, h: number, color = 0xaf4432) {
  k.drum(x,h/2,z,.17,h,0xcacdd0,'metal',.1,7);
  k.box(x+1.02,h-.78,z,2.1,1.29,.07,color);
  if (k.near) {
    k.drum(x,.43,z,.68,.67,stone,'stone');
    k.ball(x,h,z,.23,.23,.23,gold,'metal');
    k.box(x+1.08,h-.9,z+.05,1.9,.16,.04,cream);
  }
}

export function cap(k: Sculpt, x: number, y: number, z: number, w: number, d: number, c = cream) {
  k.box(x,y,z,w,.29,d,c,'concrete');
  k.box(x,y+.159,z,w-.62,.055,d-.62,0x848887,'slate');
  if (k.near) for (const s of sides) {
    k.box(x+s*(w-.24)/2,y+.24,z,.24,.31,d,c,'stone');
    k.box(x,y+.24,z+s*(d-.24)/2,w-.48,.31,.24,c,'stone');
  }
}

// A wall with a real void for the entrance. The two visitable lobbies instead
// defer to drawRoom when open so its moving leaves and shaft stay unobstructed.
export function foyer(k: Sculpt, x: number, front: number, w: number, h: number, d: number,
                      c: number, width = 3, height = 3.1, skin: Skin = 'stone') {
  const { box, near } = k;
  for (const s of sides) {
    box(x+s*(w+width)/4,h/2,front-d/2,(w-width)/2,h,d,c,skin);
    box(x+s*(width+.17)/2,height/2+.28,front+.12,.17,height,.29,steel,'metal');
  }
  box(x,(h+height+.28)/2,front-d/2,width,h-height-.28,d,c,skin);
  box(x,.215,front-d/2,width,.13,d+.1,stone,'pave');
  box(x,1.85,front-d+.09,width,3.7,.16,0x283743,'wood');
  box(x,height+.35,front+.14,width+.41,.16,.36,lamp,'lit');
  if (!k.open) {
    k.win(x,.28+height/2,front,width,height,steel,pane);
    if (near) for (const s of sides) box(x+s*.17,1.56,front+.23,.065,.69,.1,gold,'metal');
  } else if (near) {
    box(x,height+.18,front-d*.57,.4,.06,d*.56,lamp,'lit');
    box(x,1.08,front-d+.56,width-.44,1.6,.8,wood,'wood');
  }
}

export function bench(k: Sculpt, x: number, z: number, yaw = 0) {
  k.at(x,0,z,yaw,()=>{
    k.box(0,.56,0,2.4,.12,.49,wood,'wood');
    k.box(0,.95,-.24,2.4,.4,.09,wood,'wood',0,-.12);
    for(const s of sides) {
      k.box(s*.9,.33,0,.11,.37,.45,steel,'metal');
      if(k.near) k.box(s*.9,.76,-.22,.085,.72,.09,steel,'metal');
    }
  });
}
