import type { Sculpt } from './realisticAssets/kit';

/**
 * Change the size of one piece of equipment in the builder's current frame.
 * Translate to its floor / water line first. All rotations, UVs and the
 * instance transform stay in the original frame. No per-frame geometry.
 */
export function scaledPart(k: Sculpt, scale: number): Sculpt {
  const s = scale;
  return {
    ...k,
    at: (x,y,z,angle,draw) => k.at(x*s,y*s,z*s,angle,draw),
    box: (x,y,z,w,h,d,...args) => k.box(x*s,y*s,z*s,w*s,h*s,d*s,...args),
    ball: (x,y,z,w,h,d,...args) => k.ball(x*s,y*s,z*s,w*s,h*s,d*s,...args),
    drum: (x,y,z,w,h,c,skin,top=w,n) => k.drum(x*s,y*s,z*s,w*s,h*s,c,skin,top*s,n),
    beam: (x,y,z,u,v,t,w,...args) => k.beam(x*s,y*s,z*s,u*s,v*s,t*s,w*s,...args),
    face: (p,...args) => k.face(p.map(([x,y,z])=>[x*s,y*s,z*s]),...args),
    roof: (x,y,z,w,h,d,c,skin,inset,yaw) =>
      k.roof(x*s,y*s,z*s,w*s,h*s,d*s,c,skin,inset===undefined?undefined:inset*s,yaw),
    win: (x,y,z,w,h,...args) => k.win(x*s,y*s,z*s,w*s,h*s,...args),
    rail: (x,y,z,w,h=1.2,c) => k.rail(x*s,y*s,z*s,w*s,h*s,c),
    hvac: (x,y,z,size=1) => k.hvac(x*s,y*s,z*s,size*s),
    tree: (x,y,z,h,c) => k.tree(x*s,y*s,z*s,h*s,c),
  };
}
