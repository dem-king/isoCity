import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import type { Design } from '@/components/game/roam/realisticAssets';

// Interchange copy in tile units. glTF retains the custom _SURFACE stream, plus
// a small set of PBR substitutes for tools that don't run our Three.js shader.
export async function exportGlb(source: THREE.BufferGeometry, design: Design, mirrored: boolean, open: boolean, far: boolean) {
  const geo=source.clone();
  geo.deleteAttribute('electric');
  const normal=geo.getAttribute('normal'),color=geo.getAttribute('color');
  const normals=new THREE.Float32BufferAttribute(new Float32Array(normal.count*3),3);
  const colors=new THREE.Float32BufferAttribute(new Float32Array(color.count*3),3);
  const v=new THREE.Vector3();
  for(let i=0;i<normal.count;i++) {
    v.fromBufferAttribute(normal,i).normalize();
    if(v.lengthSq()===0) v.set(0,1,0);
    normals.setXYZ(i,v.x,v.y,v.z);
    colors.setXYZ(i,color.getX(i),color.getY(i),color.getZ(i));
  }
  geo.setAttribute('normal',normals);
  geo.setAttribute('color',colors);
  const palettes=[
    new THREE.MeshStandardMaterial({name:'Masonry',vertexColors:true,roughness:.87}),
    new THREE.MeshStandardMaterial({name:'Glazing',vertexColors:true,roughness:.22,metalness:.18}),
    new THREE.MeshStandardMaterial({name:'Metal',vertexColors:true,roughness:.37,metalness:.45}),
    new THREE.MeshStandardMaterial({name:'Lighting',vertexColors:true,emissive:0x50371b}),
  ];
  const surface=geo.getAttribute('surface');
  const ordered:number[][]=palettes.map(()=>[]);
  for(let i=0;i<geo.index!.count;i+=3) {
    const a=geo.index!.getX(i),skin=surface.getZ(a);
    const group=skin===2 ? 3 : skin===7 ? 2 : [1,11,15,17].includes(skin) ? 1 : 0;
    ordered[group].push(a,geo.index!.getX(i+1),geo.index!.getX(i+2));
  }
  geo.setIndex(ordered.flat());
  let offset=0;
  ordered.forEach((list,i)=>{
    if(list.length) geo.addGroup(offset,list.length,i);
    offset+=list.length;
  });
  const mesh=new THREE.Mesh(geo,palettes);
  mesh.name=design.label;
  mesh.userData={id:design.id,footprint:design.size,mirrored,open,lod:far?'far':'near',
    unit:'tile',front:'+Z',portal:{...design.portal,u:design.portal.u*(mirrored?-1:1)}};
  try {
    const data=await new GLTFExporter().parseAsync(mesh,{binary:true});
    const url=URL.createObjectURL(new Blob([data as ArrayBuffer],{type:'model/gltf-binary'}));
    const a=document.createElement('a');
    a.href=url;
    a.download=['isocity',design.id.replaceAll(':','-'),far?'far':'near',mirrored?'mirror':'',open?'open':''].filter(Boolean).join('-')+'.glb';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  } finally {
    geo.dispose();
    palettes.forEach(m=>m.dispose());
  }
}
