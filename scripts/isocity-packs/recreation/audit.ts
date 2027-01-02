import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { createAssetLibrary, portalPosition } from '@/components/game/roam/realisticAssets';
import { designs, packId } from '@/components/game/roam/assetPacks/recreation';
import { records } from './catalogue';
import { modelFor } from '@/components/game/roam/modelRegistry';
import { recreationVenue } from '@/components/game/roam/assetPacks/recreation/schedule';
import type { Building } from '@/types/game';

const uses:Record<string,string>={
  basketball_courts:'运球投篮',soccer_field_small:'射门',baseball_field_small:'挥棒击球',
  football_field:'踢定位球',baseball_stadium:'入场上看台',swimming_pool:'分泳道游泳',skate_park:'滑板上坡',
  bleachers_field:'看台助威',clay_tennis_court:'挥拍练球',twin_tennis_courts:'分场练球',tennis:'挥拍练球',
  pond_bridge:'过木桥',pond_stepping_stones:'走汀步',waterfall_steps:'沿台阶游览',
  waterfall_cliff:'岸边散步',stream_shallow:'岸边散步',stream_rapids:'岸边散步',
  splash_playground:'戏水滑梯',fountain_grid:'穿行喷泉间',fountain_color_jets:'穿行喷泉间',
  park:'落座或绕泉散步',park_large:'过桥',playground_small:'滑梯、秋千',playground_large:'双滑梯、秋千',
  community_garden:'照料花坛',pond_park:'过桥',park_gate:'通行，无停留任务',greenhouse_garden:'入温室照料花木',
  mini_golf_course:'推杆',go_kart_track:'驾驶卡丁车',amphitheater:'看台助威',roller_coaster_small:'乘过山车',
  campground:'篝火旁小坐',cabin_house:'进屋落座',mountain_lodge:'进屋落座',mountain_trailhead:'步道往返',
  woodland_pond:'沿湖散步或落座',carnival_park:'骑木马',ferris_wheel:'乘摩天轮',observation_tower:'升至观景层',
  log_flume:'乘船冲坡',river_rapids:'圆筏漂流',stadium:'入场上看台',amusement_park:'乘园内过山车',
  modern_football_stadium:'入场上看台',central_sports_park:'射门',
};

const output='public/assets/isocity-packs/recreation';
const problems=new Set<string>();
const library=createAssetLibrary();
let farMaterial:THREE.Material|undefined;
const basic=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
const totals={bakes:0,rays:0,placements:0,triangles:{near:0,far:0},bytes:{near:0,far:0}};
assert.equal(packId,'recreation');
assert.deepEqual(designs.map(d=>d.type).sort(),records.map(r=>r.type).sort());
const coverage=records.map(record=>{
  const d=designs.find(d=>d.type===record.type)!;
  const {type,size,label,sheet,row,col}=record;
  assert.equal(d.id,packId+':'+type);
  assert.equal(modelFor({type,constructionProgress:100} as Building,5,5)?.id,d.id);
  assert.equal(recreationVenue(d.type),type!=='park_gate');
  const use=uses[type]??'岸边或池边观赏';
  assert.deepEqual(d.atlas,{sheet,row,col});
  assert.equal(d.label,label);
  assert.equal(d.size,size);
  const triangles={near:0,far:0},bytes={near:0,far:0};
  let height=0;
  for(const lod of ['near','far'] as const) for(const open of d.portal?[false,true]:[false]) {
    const original=bake(d.draw,{lod,open});
    for(const mirrored of [false,true]) {
      const g=mirrored?bake(d.draw,{lod,open,mirrored}):original;
      totals.bakes++;
      const {position,normal}=g.attributes,idx=g.index!,box=g.boundingBox!;
      const err=(reason:string)=>problems.add([d.type,lod,reason].join(' '));
      for(const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite),d.id);
      assert.ok(idx.count>0 && idx.count%3===0 && idx.array.every(i=>i<position.count),d.id);
      if(box.min.y<-.01 || box.min.x<-size/2 || box.min.z<-size/2 || box.max.x>size/2 || box.max.z>size/2) {
        err('bounds '+JSON.stringify(box));
      }
      const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
      for(let j=0;j<position.count;j++) {
        if(a.fromBufferAttribute(normal,j).lengthSq()<.95) err('invalid normal');
        if(mirrored) {
          b.fromBufferAttribute(original.attributes.position,j);
          b.x*=-1;
          assert.ok(a.fromBufferAttribute(position,j).distanceTo(b)<1e-6,d.id);
          b.fromBufferAttribute(original.attributes.normal,j);
          b.x*=-1;
          assert.ok(a.fromBufferAttribute(normal,j).distanceTo(b)<.02,d.id);
        }
      }
      for(let j=0;j<idx.count;j+=3) {
        a.fromBufferAttribute(position,idx.getX(j));
        b.fromBufferAttribute(position,idx.getX(j+1));
        c.fromBufferAttribute(position,idx.getX(j+2));
        if(b.sub(a).cross(c.sub(a)).lengthSq()<1e-21) err('degenerate triangle at '+JSON.stringify(a));
      }
      if(!open&&!mirrored) {
        triangles[lod]=idx.count/3;
        totals.triangles[lod]+=triangles[lod];
        bytes[lod]=Object.values(g.attributes).reduce((sum,attr)=>sum+attr.array.byteLength,idx.array.byteLength);
        totals.bytes[lod]+=bytes[lod];
        if(lod==='near') height=Number(box.max.y.toFixed(4));
      }
      if(d.portal) {
        const mesh=new THREE.Mesh(g,basic);
        const {u,v,lift,width,height}=d.portal;
        for(const lateral of [-.42,0,.42]) for(const y of [.11,.43,.72,.92]) {
          const start=new THREE.Vector3((mirrored?-u:u)+lateral*width,lift+y*height,size/2+.01);
          const hit=new THREE.Raycaster(start,new THREE.Vector3(0,0,-1),0,start.z-v+.16).intersectObject(mesh)[0];
          if(!!hit===open || (hit && Math.abs(hit.point.z-v)>.012)) err((open?'blocked':'door mismatch')+' '+hit?.point.z);
          totals.rays++;
        }
      }
      if(mirrored) g.dispose();
    }
    original.dispose();
  }
  if(triangles.far>=triangles.near) problems.add(d.type+' no reduction');
  // Local adapter only. The shared library currently requires a group and portal
  // even where its batch renderer does not use either of them.
  const adapter={...d,group:'公共' as const,interior:'outdoor' as const,portal:d.portal??{u:0,v:0,lift:0,width:0,height:0}};
  const batch=library.batch(adapter,{lod:'far'},4);
  assert.equal(library.batch(adapter,{lod:'far'},4),batch);
  const sites=Array.from({length:4},(_,i)=>({x:i*6,z:10,base:.27,yaw:i*Math.PI/2,powered:i%2===0}));
  const mesh=batch.place(sites);
  assert.equal(mesh.count,4);
  farMaterial??=mesh.material; assert.equal(mesh.material,farMaterial);
  for(const [i,site] of sites.entries()) {
    const m=new THREE.Matrix4();
    mesh.getMatrixAt(i,m);
    const box=mesh.geometry.boundingBox!.clone().applyMatrix4(m);
    assert.ok(Math.abs(m.determinant()-1)<1e-5);
    assert.ok(box.min.x>=site.x-size/2-1e-5 && box.max.x<=site.x+size/2+1e-5 &&
      box.min.z>=site.z-size/2-1e-5 && box.max.z<=site.z+size/2+1e-5,d.id+' '+JSON.stringify(box));
    if(d.portal) for(const mirror of [true,false]) {
      const expected=portalPosition(adapter,site,mirror);
      const local=new THREE.Vector3(d.portal.u*(mirror?-1:1),d.portal.lift,d.portal.v).applyMatrix4(m);
      assert.ok(local.distanceTo(new THREE.Vector3(expected.x,expected.lift,expected.z))<1e-5,d.id);
    }
    assert.equal(mesh.geometry.attributes.electric.getX(i),Number(site.powered));
    totals.placements++;
  }
  batch.place([]); assert.equal(mesh.visible,false);
  return {...record,id:d.id,status:d.status,use,portal:d.portal,triangles,bytes,height};
});
library.dispose();
basic.dispose();
console.log(totals);
if(problems.size) throw new Error([...problems].join('\n'));
writeFileSync(output+'/coverage.json',JSON.stringify({packId,integrated:true,totals,coverage},null,2)+'\n');
const table=['# 公园、体育场馆与水景','', '按建造目录核验。格数为边长，图集行列从 0 开始。三角面数按非镜像、关门状态统计。','',
  '| 序号 | 类型 | 名称 | 状态 | 格数 | 图集 · 行 · 列 | 近景 | 远景 | 入口 v（格） | 三维市民活动 |',
  '|---:|:---|:---|:---|---:|:---|---:|---:|---:|:---|',
  ...coverage.map((d,i)=>`| ${i+1} | ${d.type} | ${d.label} | ${d.status} | ${d.size} | ${d.sheet} · ${d.row} · ${d.col} | ${d.triangles.near} | ${d.triangles.far} | ${d.portal?.v.toFixed(5)??'—'} | ${d.use} |`)];
writeFileSync('scripts/isocity-packs/recreation/COVERAGE.md',table.join('\n')+'\n');
