import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import sharp from 'sharp';
import { BUILD_GROUPS } from '@/components/game/buildCatalog';
import { selectSpriteSource,calculateSpriteCoords } from '@/components/game/buildingSprite';
import { getDefaultBuildingStylePack } from '@/lib/renderConfig';
import { getBuildingSize } from '@/lib/simulation';
import { getParkingSpec } from '@/games/isocity/types/parking';
import { designs,packId,stationType,stationYaw,spanningStations,type TransportDesign } from '@/components/game/roam/assetPacks/transport';
import { basement } from '@/components/game/roam/assetPacks/transport/rooms';
import { parkingRows } from '@/components/game/roam/assetPacks/transport/parking';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { createRealisticMaterial } from '@/components/game/roam/realisticAssets/material';

const expected='bus_stop bus_terminal subway_station rail_station grand_rail_terminal parking_lot parking_garage container_port parking_lot_eco parking_underground ev_charging_lot park_and_ride bike_parking parking_tower pier_wood dock_floating sailboat_mooring speedboat_jetty lighthouse boardwalk_wood viewing_deck water_steps gazebo_waterfront lifeguard_tower beach_umbrella swan_pedal_boat kayak_rack seafood_shack waterfront_cafe marina_docks_small pier_large dune_beach weathered_pier cargo_wharf sailing_museum airport rail_station_elevated hsr_station_elevated'.split(' ');
const published = process.argv[3]??'public/assets/isocity-packs/transport';
const pack=getDefaultBuildingStylePack(), menu=new Set(BUILD_GROUPS.flatMap(g=>g.tools));
assert.equal(packId,'transport');
assert.deepEqual(designs.map(d=>d.type).sort(),expected.sort());
assert.equal(new Set(designs.map(d=>d.id)).size,expected.length);
assert.equal(stationType({type:'station'}),'rail_station_elevated');
assert.equal(stationType({type:'station',railGrade:'high_speed'}),'hsr_station_elevated');
assert.equal(stationType({type:'rail'}),undefined);
assert.equal(stationYaw('ns'),0);
assert.equal(stationYaw('ew'),Math.PI/2);
const night={value:0}, shared={near:createRealisticMaterial(night), far:createRealisticMaterial(night,true)};
const thumb:Record<string,string>={};
const problems:string[]=[];
const ensure=(ok:boolean,msg:string)=>{if(!ok&&!problems.includes(msg)) problems.push(msg);};
const checks={states:0,placements:0,doorStates:0,volumes:0,bays:0,atlas:0,sideSpans:0};
const info:Record<string,Record<string,string|number>>={};
async function source(d:TransportDesign) {
  const {type,size,atlas}=d;
  assert.ok(menu.has(type),type);
  assert.equal(d.id,'transport:'+type);
  if(type==='rail_station_elevated'||type==='hsr_station_elevated') {
    assert.equal(size,1);
    return 'transport/rail.ts#elevated';
  }
  assert.deepEqual(getBuildingSize(type),{width:size,height:d.depth??size},type);
  const src=selectSpriteSource(type,{type,level:1,abandoned:false,constructionProgress:100},0,0,pack);
  const cell=pack.spriteOrder.indexOf(pack.buildingToSprite[type]);
  const mapped={sheet:src.extraSheetId?.replace(/^(decor|landmark)-/,'')??src.variantType,
    row:src.variant?.row??Math.floor(cell/5),col:src.variant?.col??cell%5};
  assert.deepEqual(atlas,mapped,type);
  const file=src.source.replace(/\.png$/,'.webp');
  const img=sharp('public'+file);
  const {width:w,height:h}=await img.metadata();
  const r=calculateSpriteCoords(type,src,w!,h!,pack)!;
  const left=Math.max(0,Math.round(r.sx)),top=Math.max(0,Math.round(r.sy));
  const width=Math.min(w!-left,Math.round(r.sw)),height=Math.min(h!-top,Math.round(r.sh));
  const pixels=await img.extract({left,top,width,height}).ensureAlpha().raw().toBuffer();
  for(let i=0;i<pixels.length;i+=4) if((255-pixels[i])**2+pixels[i+1]**2+pixels[i+2]**2<148**2) pixels[i+3]=0;
  const data=await sharp(pixels,{raw:{width,height,channels:4}}).trim({threshold:8})
    .resize(236,210,{fit:'inside',withoutEnlargement:true}).webp({quality:87}).toBuffer();
  thumb[type]='data:image/webp;base64,'+data.toString('base64');
  checks.atlas++;
  return file+' ['+mapped.row+','+mapped.col+']';
}

function check(d:TransportDesign,lod:'near'|'far',open:boolean,mirrored:boolean) {
  const g=bake(d.draw,{lod,open,mirrored}), p=g.attributes.position, idx=g.index!, m=mirrored?-1:1;
  const id=d.type, n=idx.count/3, a=g.boundingBox!;
  const budget=id==='container_port'?[40000,4400]:id==='airport'?[11000,4000]:
    id==='cargo_wharf'?[11000,2000]:id==='rail_station'||id==='grand_rail_terminal'?[17000,1900]:[8000,1500];
  assert.ok(n>0&&Number.isInteger(n)&&n<=budget[lod==='near'?0:1],id+' / '+n);
  assert.ok(a.min.y<.08 && a.max.y>0,id);
  ensure(Math.max(-a.min.x,a.max.x)<=d.size/2+.00001&&Math.max(-a.min.z,a.max.z)<=(d.depth??d.size)/2+.00001,id+' 占地 '+lod);
  assert.ok(g.boundingSphere!.radius>0);
  for(const name of ['position','normal','color','surface']) {
    const attr=g.attributes[name];
    assert.equal(attr.count,p.count);
    assert.ok(attr.array.every(Number.isFinite));
  }
  const volumes:{label:string;box:THREE.Box3;empty:boolean;hit:boolean}[]=[];
  const box=(label:string,x:number,z:number,y:number,w:number,depth:number,h:number,empty=true)=>{
    volumes.push({label,empty,hit:false,box:new THREE.Box3(
      new THREE.Vector3((x*m-w/2)/20,y/20,(z-depth/2)/20),
      new THREE.Vector3((x*m+w/2)/20,(y+h)/20,(z+depth/2)/20))});
  };
  if(d.portal) {
    const {u,v,width,height,lift}=d.portal;
    box('门洞',u*20,v*20,lift*20+.055,width*20-.08,.37,height*20-.105,open);
    checks.doorStates++;
  }
  if(id.endsWith('_elevated')) {
    box('高架净空',0,0,7.39,20,6.95,4.11);
    box('桥下通道',0,0,.18,20,12.9,4.76);
    box('轨面',0,0,7.17,20,5.65,.05,false);
  }
  if(id==='grand_rail_terminal'||id==='rail_station') for(const z of [-10,10]) box('地面净空',0,z,.21,d.size*20,6.95,4.11);
  if(id==='bus_stop') box('路缘',0,8.4,.28,19.5,2.4,2.56);
  if(id==='bus_terminal') for(const x of [-13.225,-6.175,.875]) box('公交车位',x,3.2,.22,3.6,31.22,3.51);
  if(id==='airport') {
    box('跑道',0,-90,.28,3000,60,24.1);
    box('滑行道',0,45,.28,2910,25.9,24.1);
    box('直升机坪',18*m,184,14.4,12.5,11.9,5);
  }
  if(id==='marina_docks_small') for(const s of [-1,1]) box('空泊位',10*s,-s*7,-1,6,11.7,6);
  if(id in parkingRows) {
    const spec=getParkingSpec(id)!;
    const row=parkingRows[id as keyof typeof parkingRows];
    assert.equal(row.n*row.z.length,spec.slots.length);
    spec.slots.forEach(({u,v},i)=>{
      const x=(u-d.size/2)*20,z=(v-d.size/2)*20;
      assert.ok(Math.abs(x-row.x-(i%row.n-(row.n-1)/2)*row.pitch)<.002,id);
      assert.ok(Math.abs(z-row.z[Math.floor(i/row.n)])<.002,id);
      box('停车净空 '+i,x,z,row.y+.21,1.66,3.36,1.79);
      box('停车地面 '+i,x,z,row.y-.02,1.66,3.36,.06,false);
      if(!mirrored&&!open&&lod==='near') checks.bays++;
    });
  }
  // The four underground stalls use the simulation's x/z positions, but
  // clearance and tyre contact must be measured against the B1 mesh.
  const level=id==='parking_underground'?bake(basement,{mirrored}):undefined;
  const tri=new THREE.Triangle();
  for(const index of idx.array) assert.ok(index>=0 && index<p.count);
  const normals=g.getAttribute('normal');
  for(let i=0;i<normals.count;i++){
    const length=Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i));
    ensure(Math.abs(length-1)<.021,id+' 法线 '+lod);
  }
  for(let i=0;i<idx.count;i+=3) {
    tri.a.fromBufferAttribute(p,idx.getX(i));
    tri.b.fromBufferAttribute(p,idx.getX(i+1));
    tri.c.fromBufferAttribute(p,idx.getX(i+2));
    ensure(tri.getArea()>1e-12,id+' 无效面 '+lod);
    if(!level) for(const v of volumes) if(!v.hit&&v.box.intersectsTriangle(tri)) v.hit=true;
  }
  if(level) {
    const ix=level.index!, pt=level.attributes.position;
    for(const v of volumes) v.box.translate(new THREE.Vector3(0,-parkingRows.parking_underground.y/20,0));
    for(let i=0;i<ix.count;i+=3) {
      tri.a.fromBufferAttribute(pt,ix.getX(i)); tri.b.fromBufferAttribute(pt,ix.getX(i+1)); tri.c.fromBufferAttribute(pt,ix.getX(i+2));
      for(const v of volumes) if(!v.hit&&v.box.intersectsTriangle(tri)) v.hit=true;
    }
    level.dispose();
  }
  checks.volumes+=volumes.length;
  for(const v of volumes) ensure(v.hit!==v.empty,id+' '+v.label+' '+lod+' '+(open?'open':'closed')+' '+(mirrored?'mirror':''));
  const material=shared[lod];
  const mesh=new THREE.InstancedMesh(g,material,4);
  g.setAttribute('electric',new THREE.InstancedBufferAttribute(new Float32Array([0,1,1,0]),1));
  for(let j=0;j<4;j++) {
    const matrix=new THREE.Matrix4().makeRotationY(Math.PI*j/2).setPosition(j*5,1.3,-1);
    mesh.setMatrixAt(j,matrix);
    const corner=a.clone().applyMatrix4(matrix);
    const dims=corner.getSize(new THREE.Vector3());
    ensure(Math.max(dims.x,dims.z)<=d.size+1e-5,id+' 旋转');
    const applied = new THREE.Matrix4();
    mesh.getMatrixAt(j,applied);
    assert.ok(applied.elements.every((v,i)=>Math.abs(matrix.elements[i]-v)<1e-5));
    assert.equal(mesh.geometry,g);
    assert.equal(mesh.material,shared[lod]);
    assert.ok(matrix.determinant()>0);
    checks.placements++;
  }
  if(!open&&!mirrored) {
    info[id][lod]=n;
    info[id][lod+'Bytes']=idx.array.byteLength+Object.values(g.attributes).reduce((a,b)=>a+b.array.byteLength,0);
    if(lod==='near') info[id].height=+a.max.y.toFixed(3);
  }
  mesh.dispose();
  g.dispose();
  checks.states++;
}

async function run(){
  sharp.concurrency(1);
  for(const d of designs) {
    info[d.type]={label:d.label,id:d.id,size:d.size,source:await source(d)};
    for(const lod of ['near','far'] as const) for(const open of [false,true]) for(const mirrored of [false,true]) check(d,lod,open,mirrored);
    assert.ok(info[d.type].near>info[d.type].far,d.type);
  }
  for(const draw of Object.values(spanningStations)) for(const lod of ['near','far'] as const) for(const mirrored of [false,true]) {
    const g=bake(draw,{lod,mirrored});
    // Only the two corner lift shafts may extend below the deck, outside both streets.
    const pos=g.getAttribute('position');
    for(let i=0;i<pos.count;i++) if(pos.getY(i)<.27)
      assert.ok(Math.min(Math.abs(pos.getX(i)),Math.abs(pos.getZ(i)))>.31,'Crossing clearance');
    g.dispose();
    checks.sideSpans++;
  }
  shared.near.dispose();
  shared.far.dispose();
  console.log(checks,problems);
  assert.equal(problems.length,0);
  writeFileSync(join(process.argv[2],'refs.json'),JSON.stringify(thumb));
  writeFileSync(published+'/audit.json',JSON.stringify({checks,info},null,2)+'\n');
}
void run();
