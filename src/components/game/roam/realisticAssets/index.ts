import * as THREE from 'three';
import { bake, type DetailOptions } from './geometry';
import { type Design } from './catalogue';
import { createRealisticMaterial } from './material';

export { designs, matchSprite, modelMap, type Candidate, type Collection, type Design, type Portal } from './catalogue';
export { createRealisticMaterial } from './material';
export type { DetailOptions } from './geometry';

export function createRealisticGeometry(design: Design, options: DetailOptions = {}) {
  const g=bake(design.draw,options);
  g.name=design.id;
  return g;
}

/** All positions in tile units. Pass entrance.cx/cz as x/z, with no extra half-tile offset. */
export interface Placement {
  x: number; z: number; base: number; yaw: number; powered: boolean;
}
export function portalPosition(d: Design, site: Placement, mirrored = false) {
  const {u,v,lift}=d.portal, a=mirrored ? -u : u;
  const c=Math.cos(site.yaw), s=Math.sin(site.yaw);
  return {x:site.x+a*c+v*s,z:site.z-a*s+v*c,lift:site.base+lift};
}

/** One reusable prototype per (design, LOD, mirror, door state) per library.
 * Mutable batches are pooled by the caller, so they can be culled per region.
 * dispose a library after removing all its batches from the scene. */
export function createAssetLibrary(night: THREE.IUniform<number> = {value:0}) {
  const materials={near:createRealisticMaterial(night),far:createRealisticMaterial(night,true)};
  const batches=new Map<string,ReturnType<typeof allocate>>();
  function allocate(d: Design, options: DetailOptions, capacity: number) {
    const geometry=createRealisticGeometry(d,options);
    const electric=new THREE.InstancedBufferAttribute(new Float32Array(capacity),1);
    electric.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('electric',electric);
    const mesh=new THREE.InstancedMesh(geometry,materials[options.lod??'near'],capacity);
    mesh.name='IsoCity '+d.id;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow=options.lod!=='far';
    mesh.receiveShadow=true;
    mesh.count=0;
    const transform=new THREE.Matrix4();
    function place(sites: readonly Placement[]) {
      if(sites.length>capacity) throw new RangeError('Exceeded asset batch capacity '+capacity);
      mesh.count=sites.length;
      mesh.visible=sites.length>0;
      for(let i=0;i<sites.length;i++) {
        const site=sites[i];
        mesh.setMatrixAt(i,transform.makeRotationY(site.yaw).setPosition(site.x,site.base,site.z));
        electric.setX(i,Number(site.powered));
      }
      mesh.instanceMatrix.needsUpdate=electric.needsUpdate=true;
      mesh.boundingBox=mesh.boundingSphere=null;
      if(mesh.visible) mesh.computeBoundingSphere();
      return mesh;
    }
    return {mesh,place,capacity};
  }
  function batch(d: Design, options: DetailOptions = {}, capacity=14) {
    const key=[d.id,options.lod??'near',!!options.open,!!options.mirrored].join('/');
    const cached=batches.get(key);
    if(cached) {
      if(capacity>cached.capacity) throw new RangeError('Allocate the maximum capacity on first use');
      return cached;
    }
    if(!Number.isSafeInteger(capacity)||capacity<=0) throw new RangeError('Invalid capacity');
    const result=allocate(d,options,capacity);
    batches.set(key,result);
    return result;
  }
  function dispose() {
    for(const {mesh} of batches.values()) {
      mesh.removeFromParent();
      mesh.dispose();
      mesh.geometry.dispose();
    }
    batches.clear();
    materials.near.dispose();
    materials.far.dispose();
  }
  return {night,batch,dispose};
}
