import * as THREE from 'three';
import type { Point, Sculpt, Skin } from './kit';

const surfaces: Record<Skin, number> = {
  plain: 0, glass: 1, lit: 2, brick: 3, stone: 4, plaster: 5, tile: 6, metal: 7, wood: 8,
  grass: 9, leaf: 10, pool: 11, pave: 12, slate: 13, concrete: 14, solar: 15, blind: 16, curtain: 17,
};

export type DetailOptions = { lod?: 'near' | 'far'; open?: boolean; mirrored?: boolean };
export type Builder = (k: Sculpt) => void;

const cube = new THREE.BoxGeometry();
const crown = new THREE.IcosahedronGeometry(.5, 0);
const drums = new Map<string, THREE.CylinderGeometry>();
function cylinder(ratio: number, n: number) {
  const key = ratio + '/' + n;
  let geometry = drums.get(key);
  if (!geometry) {
    geometry = new THREE.CylinderGeometry(.5 * ratio, .5, 1, n);
    drums.set(key, geometry);
  }
  return geometry;
}

// Build directly into indexed streams. No Object3D or material per sash, paving stone or leaf.
export function bake(draw: Builder, opts: DetailOptions = {}) {
  const near = opts.lod !== 'far', open = !!opts.open, mirrored = !!opts.mirrored;
  const xyz: number[] = [], rgb: number[] = [], surface: number[] = [], indices: number[] = [];
  const tint = new THREE.Color(), p = new THREE.Vector3(), q = new THREE.Quaternion();
  const euler = new THREE.Euler(), matrix = new THREE.Matrix4(), parent = new THREE.Matrix4();
  const offset = new THREE.Vector3(), scale = new THREE.Vector3(), up = new THREE.Vector3(0,1,0);
  const delta = new THREE.Vector3();
  const at: Sculpt['at'] = (x,y,z,yaw,fn) => {
    const saved = parent.clone();
    parent.multiply(matrix.makeRotationY(yaw).setPosition(x,y,z));
    fn();
    parent.copy(saved);
  };
  function vertex(u: number, v: number, skin: Skin, seed: number, ao=1) {
    xyz.push((mirrored ? -p.x : p.x) / 20, p.y / 20, p.z / 20);
    rgb.push(Math.round(tint.r * ao * 65535), Math.round(tint.g * ao * 65535), Math.round(tint.b * ao * 65535));
    surface.push(u, v, surfaces[skin], seed);
  }
  function part(geo: THREE.BufferGeometry, x: number,y: number,z: number,w: number,h: number,d: number,
                c: number,skin: Skin = 'plain') {
    matrix.compose(offset.set(x,y,z), q, scale.set(w,h,d)).premultiply(parent);
    const start = xyz.length / 3;
    const {position, uv} = geo.attributes;
    const seed = matrix.elements[12] * .53 + matrix.elements[13] * .71 + matrix.elements[14] * .31;
    tint.setHex(c);
    for (let i=0; i<position.count; i++) {
      p.fromBufferAttribute(position,i).applyMatrix4(matrix);
      const side = geo === cube && i < 8, cap = geo === cube && i >= 8 && i < 16;
      const occlusion=skin==='leaf' ? .69+.62*position.getY(i)
        : !cap && h>1.3 && geo===cube ? .84+.3*position.getY(i) : 1;
      vertex(uv.getX(i) * (side ? d : w), uv.getY(i) * (cap ? d : h), skin, seed, occlusion);
    }
    const idx = geo.index;
    for (let i = 0; i < (idx?.count ?? position.count); i++) indices.push(start + (idx ? idx.getX(i) : i));
  }
  const box: Sculpt['box'] = (x,y,z,w,h,d,c,skin,yaw=0,pitch=0,roll=0) => {
    q.setFromEuler(euler.set(pitch,yaw,roll,'YXZ'));
    part(cube,x,y,z,w,h,d,c,skin);
  };
  const beam: Sculpt['beam'] = (x,y,z,a,b,c,t,color,skin) => {
    delta.set(a-x,b-y,c-z);
    const length = delta.length();
    if (length < 1e-6) return;
    q.setFromUnitVectors(up,delta.normalize());
    part(cube,(a+x)/2,(b+y)/2,(c+z)/2,t,length,t,color,skin);
  };
  const drum: Sculpt['drum'] = (x,y,z,w,h,c,skin,top=w,n=12) => {
    q.identity();
    part(cylinder(top/w,near ? n : Math.min(n,8)),x,y,z,w,h,w,c,skin);
  };
  const ball: Sculpt['ball'] = (x,y,z,w,h,d,c,skin='leaf') => {
    q.setFromAxisAngle(up,x*13 + z);
    part(crown,x,y,z,w,h,d,c,skin);
  };
  const face: Sculpt['face'] = (points,c,skin='plain') => {
    const start = xyz.length / 3;
    const anchor = new THREE.Vector3(...points[0]);
    const axis = new THREE.Vector3(...points[1]).sub(anchor).normalize();
    const vertical = new THREE.Vector3(...points[points.length-1]).sub(anchor);
    vertical.addScaledVector(axis,-vertical.dot(axis)).normalize();
    tint.setHex(c);
    for (const point of points) {
      delta.set(...point).sub(anchor);
      p.set(...point).applyMatrix4(parent);
      vertex(delta.dot(axis),delta.dot(vertical),skin,anchor.x + anchor.y*.71 + anchor.z*.31);
    }
    for (let i=2;i<points.length;i++) indices.push(start,start+i-1,start+i);
  };
  const roof: Sculpt['roof'] = (x,base,z,w,rise,d,c,skin='tile',inset=Math.min(w,d)/2,yaw=0) => {
    at(x,base,z,yaw,()=>{
      const a = w/2, b = d/2, r = Math.max(0,a-inset);
      const A: Point = [-a,0,b], B: Point = [a,0,b], C: Point = [a,0,-b], D: Point = [-a,0,-b];
      const E: Point = [-r,rise,0], F: Point = [r,rise,0];
      face(r ? [A,B,F,E] : [A,B,F],c,skin);
      face([B,C,F],c,skin);
      face(r ? [C,D,E,F] : [C,D,E],c,skin);
      face([D,A,E],c,skin);
      face([D,C,B,A],c);
      if (near && r) beam(-r,rise,0,r,rise,0,.135,c,skin);
      if (near && inset > 0) for (const [a,b] of [[A,E],[B,F],[C,F],[D,E]]) beam(...a,...b,.115,c,skin);
    });
  };
  const win: Sculpt['win'] = (x,y,z,w,h,frame=0x39464d,glass=0x60809a,panes=2) => {
    box(x,y,z+.046,w,h,.10,glass,'glass');
    if (!near) return;
    const t = Math.min(.09,w*.08,h*.08);
    for (const s of [-1,1]) {
      box(x,y+s*(h-t)/2,z+.108,w,t,.18,frame,'metal');
      box(x+s*(w-t)/2,y,z+.103,t,h-t,.175,frame,'metal');
    }
    for (let i=1;i<panes;i++) box(x+w*(i/panes-.5),y,z+.111,t*.74,h,.115,frame,'metal');
    box(x,y-h/2-.039,z+.137,w+.115,.085,.29,frame,'metal');
  };
  const rail: Sculpt['rail'] = (x,y,z,w,h=1.2,c=0x414951) => {
    box(x,y+h,z,w,.085,.103,c,'metal');
    if (!near) return;
    const n = Math.max(2,Math.ceil(w/.48));
    box(x,y+.135,z,w,.05,.06,c,'metal');
    for(let i=0;i<=n;i++) {
      const t = i%4===0 || i===n ? .075 : .041;
      box(x+w*(i/n-.5),y+h/2,z,t,h,t,c,'metal');
    }
  };
  const tree: Sculpt['tree'] = (x,y,z,h,c=0x588047) => {
    box(x,y+h*.32,z,h*.058,h*.64,h*.06,0x684d39,'wood');
    ball(x,y+h*.68,z,h*.54,h*.66,h*.56,c);
    if (!near) return;
    for (let i=0;i<6;i++) {
      const angle = i*2.4+x+z, a = x+Math.sin(angle)*h*.19, b = z+Math.cos(angle)*h*.19;
      const top = y+(.52+.06*i)*h;
      if (i<3) beam(x,y+h*.27,z,a,top,b,h*.034,0x594431,'wood');
      const leaf = tint.setHex(c).multiplyScalar(.69+.115*i).getHex();
      ball(a,top,b,.36*h,.35*h,.33*h,leaf);
      if (i%2===0) ball(a+Math.sin(angle)*h*.114,top+h*.035,b+Math.cos(angle)*h*.105,.25*h,.31*h,.25*h,c);
    }
  };
  const hvac: Sculpt['hvac'] = (x,y,z,s=1) => {
    box(x,y+.58*s,z,2.4*s,1.05*s,1.85*s,0xadb4b5,'metal');
    if (!near) return;
    box(x,y+.105*s,z,2.51*s,.21*s,1.96*s,0x49515a);
    box(x,y+.63*s,z+.94*s,1.95*s,.55*s,.06*s,0x43505c,'blind');
    for (const a of [-.56,.56]) {
      drum(x+a*s,y+1.14*s,z,.96*s,.09*s,0x263742,'metal');
      for (let j=0;j<4;j++) box(x+a*s,y+1.2*s,z,.91*s,.04*s,.042*s,0x85939b,'metal',Math.PI*j/4);
    }
  };
  draw({near,open,mirrored,box,beam,at,ball,drum,face,roof,win,rail,tree,hvac});
  // Reverse triangle winding before computing normals. Instances never use a negative scale.
  if (mirrored) for (let i=0;i<indices.length;i+=3) [indices[i],indices[i+1]]=[indices[i+1],indices[i]];
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new THREE.Uint16BufferAttribute(rgb,3,true));
  geometry.setAttribute('surface',new THREE.Float32BufferAttribute(surface,4));
  geometry.computeVertexNormals();
  const n = geometry.getAttribute('normal');
  geometry.setAttribute('normal',new THREE.Int8BufferAttribute(Int8Array.from(n.array, v=>Math.round(127*v)),3,true));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
