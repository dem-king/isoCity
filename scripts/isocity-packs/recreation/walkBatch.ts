import * as THREE from 'three';
import type { Tile, Building } from '@/types/game';
import { modelFor, deckModel } from '@/components/game/roam/modelRegistry';
import { shellKind } from '@/components/game/roam/detailBuildings';
import { createDetailGeometry,createDetailMaterial } from '@/components/game/roam/detailGeometry';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { createRealisticMaterial } from '@/components/game/roam/realisticAssets/material';

type Item={id:string;type:Building['type'];selection?:[number,number,number,Building['style']]};
const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
const side=80,span=side*2;
renderer.setSize(span,span);
const night={value:0},scene=new THREE.Scene();
const materials=[createRealisticMaterial(night),createRealisticMaterial(night,true),createDetailMaterial(night)];
const eye=new THREE.OrthographicCamera(-2,2,2,-2,.01,12);
eye.position.z=5;
const sun=new THREE.DirectionalLight(0xfff4db,2);
sun.position.set(3,5,4);
const sky=new THREE.HemisphereLight(0xdce9ff,0xd1c7bb,1.8);
scene.add(sun,sky);
const pixels=new Uint8Array(span*span*4);
const gl=renderer.getContext();
function capture(items:Item[]){
  const rows=[];
  for(const {id,type,selection} of items) {
    const [x,y,level,style]=selection??[0,0,1,undefined];
    const b={type,level,style:style==='default'?undefined:style,constructionProgress:100} as Building;
    const kind=selection&&shellKind(b,x,y);
    const model=selection?modelFor(b,x,y):deckModel({elevated:{type:'station',railGrade:type.startsWith('hsr')?'high_speed':'normal'},
      building:{type:id.endsWith(':span')?'road':'grass'}} as Tile)?.design;
    if((kind?'shell:'+kind+':'+type:model?.id)!==id) throw Error('Registration '+id);
    const record={id,frames:[] as {far:boolean;mirror:boolean;night:boolean;pixels:number[];rgb:number[]}[]};
    for(const far of [false,true]) for(const mirror of [false,true]) {
      const g=kind?createDetailGeometry(kind,false,mirror):bake(model!.draw,{mirrored:mirror,open:false,lod:far?'far':'near'});
      g.computeBoundingSphere();
      const {center,radius}=g.boundingSphere!;
      const scale=.94/radius;
      g.setAttribute('electric',new THREE.InstancedBufferAttribute(new Float32Array([1,0,1,0]),1));
      const batch=new THREE.InstancedMesh(g,materials[kind?2:Number(far)],4);
      for(let i=0;i<4;i++) {
        const transform=new THREE.Matrix4().makeTranslation(i%2?1:-1,i>=2?1:-1,0);
        transform.multiply(new THREE.Matrix4().makeRotationX(.49));
        transform.multiply(new THREE.Matrix4().makeRotationY(.5+i*Math.PI/2));
        transform.scale(new THREE.Vector3(scale,scale,scale));
        transform.multiply(new THREE.Matrix4().makeTranslation(-center.x,-center.y,-center.z));
        batch.setMatrixAt(i,transform);
      }
      scene.add(batch);
      for(const dark of [false,true]) {
        night.value=Number(dark);
        sun.intensity=dark?.36:2.1;sky.intensity=dark?.7:1.75;
        renderer.render(scene,eye);
        if(renderer.info.render.calls!==1 || renderer.info.render.triangles!==g.index!.count/3*4) throw Error('Batch '+id);
        gl.readPixels(0,0,span,span,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        const counts=[0,0,0,0],rgb=[0,0,0,0];
        for(let j=0;j<span*span;j++) if(pixels[j*4+3]){
          const q=Number(j%span>=side)+2*Number(j>=side*span);
          counts[q]++;rgb[q]+=pixels[j*4]+pixels[j*4+1]+pixels[j*4+2];
        }
        if(Math.min(...counts)<4||Math.min(...rgb)===0||gl.getError()!==gl.NO_ERROR) throw Error('Blank '+id+' '+counts);
        record.frames.push({far,mirror,night:dark,pixels:counts,rgb});
      }
      const [day,dusk]=record.frames.slice(-2);
      if(day.rgb.every((v,i)=>v===dusk.rgb[i])) throw Error('No day/night response '+id);
      scene.remove(batch); batch.dispose();g.dispose();
    }
    rows.push(record);
  }
  return rows;
}
Object.assign(window,{capture});
