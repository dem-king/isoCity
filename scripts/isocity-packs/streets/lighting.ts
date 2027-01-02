import * as THREE from 'three';
import { tables } from './square';

// One radial texture for contact shadows, warm pools on the paving and lantern halos.
export function lightLayers(scene:THREE.Scene){
  const n=64;
  const rgba=new Uint8Array(4*n*n);
  for(let i=0;i<n*n;i++){
    const x=(i%n+.5)*2/n-1,y=(Math.floor(i/n)+.5)*2/n-1;
    rgba.set([255,255,255,Math.round(255*Math.max(0,1-x*x-y*y)**3)],i*4);
  }
  const map=new THREE.DataTexture(rgba,n,n);
  map.magFilter=map.minFilter=THREE.LinearFilter;
  map.needsUpdate=true;
  const quad=new THREE.PlaneGeometry(1,1);
  function layer(color:number,alpha:number,count:number,glow=false){
    const material=new THREE.MeshBasicMaterial({map,color,transparent:true,opacity:alpha,depthWrite:false,
      blending:glow?THREE.AdditiveBlending:THREE.NormalBlending});
    const mesh=new THREE.InstancedMesh(quad,material,count);
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count=0;
    scene.add(mesh);
    return mesh;
  }
  const shade=layer(0x291e1a,.44,120);
  const gold=layer(0xffc267,.185,16,true);
  const halo=layer(0xffbb60,.39,32,true);
  const m=new THREE.Matrix4(),v=new THREE.Vector3(),size=new THREE.Vector3();
  const floor=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-Math.PI/2);
  function stamp(mesh:typeof shade,x:number,y:number,z:number,w:number,d:number,q=floor){
    m.compose(v.set(x,y,z),q,size.set(w,d,1));
    mesh.setMatrixAt(mesh.count++,m);
  }
  function shadow(x:number,z:number,w:number,d:number,y=.015){stamp(shade,x,y,z,w,d);}
  const bulbs:number[][]=[];
  for(const s of [-1,1]){
    shadow(s*4.156,-.831,3.54,1.66);
    shadow(s*2.844,-.493,2.14,1.89);
    shadow(s*5.247,-.926,1.68,1.573);
    shadow(s*7.58,-1.47,6.8,5.584);
    shadow(s*7.58,5.98,5.63,6.848);
    shadow(s*3.13,-1.27,1.03,1.016);
    shadow(s*5.012,5.81,1.03,1.016);
    shadow(s*4.3,-4.536,11.44,4.52);
    shadow(s*4.3,7.601,11.44,4.52);
    stamp(gold,s*3.13,.027,-1.27,6.1,5.26);
    stamp(gold,s*5.012,.027,5.81,5.614,5.426);
    stamp(gold,s*4.3,.026,-4.24,6.216,3.62);
    stamp(gold,s*4.3,.026,7,6.216,3.62);
    bulbs.push([s*5.012,3.136,5.81,.94]);
    for(const dir of [-1,1])bulbs.push([s*3.13+dir*.591,3.327,-1.27-dir*s*.174,.926]);
  }
  for(const [x,z] of tables) shadow(x,z,3.84,2.859);
  for(let i=0;i<18;i++)bulbs.push([i*.83-7.47,3.304+.017*(i-9)**2,-3.76,.736]);
  const staticCount=shade.count;
  return {
    begin(ticket:boolean,booth:boolean){
      shade.count=staticCount;
      shadow(0,0,ticket?6.6:booth?4.7:3.74,ticket?6.6:booth?2.492:1.923);
      if(!ticket){
        shadow(0,0,3.188,1.436);
        shadow(.641,.436,.637,.532);
        shadow(-.76,.326,.536,.381);
      }
    },
    shadow,
    finish(cam:THREE.Camera,night:number){
      shade.instanceMatrix.needsUpdate=true;
      gold.visible=halo.visible=night>0;
      if(!halo.visible)return;
      halo.count=0;
      for(const [x,y,z,w] of bulbs)stamp(halo,x,y,z,w,w,cam.quaternion);
      halo.instanceMatrix.needsUpdate=true;
    },
  };
}
