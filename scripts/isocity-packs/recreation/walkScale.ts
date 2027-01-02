import { equipment } from './walkUse';
import { activity } from './walkVisits';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { depthOf } from '@/games/isocity/types/sports';
import { drawRoom, drawDoors, type Part } from '@/components/game/roam/interiorGeometry';
import { cutRooms } from '@/components/game/roam/cutRooms';
import { elevatorPlan, floorEntrance } from '@/components/game/roam/elevator';
import { concessions, type Station } from '@/components/game/roam/assetPacks/streets/service';
import type { Sculpt } from '@/components/game/roam/realisticAssets/kit';
import { all, geometry, samples, styles, types, reached, type Item } from './cityInventory';
import { fixture } from './walkFixture';

const root='scripts/isocity-packs/recreation/', out='public/assets/isocity-packs/recreation/';
const round=(x:number)=>Math.round(x*1000)/1000;
const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
const key=(data:string)=>createHash('sha256').update(data).digest('hex').slice(0,20);
function measure(g:THREE.BufferGeometry,d:Item){
  const hash=createHash('sha256');
  for(const a of [...Object.values(g.attributes),g.index!]) hash.update(new Uint8Array(a.array.buffer,a.array.byteOffset,a.array.byteLength));
  const {min,max}=g.boundingBox!;
  const extent=[(max.x-min.x)*20,(max.z-min.z)*20,max.y*20].map(round);
  const overflow=Math.max(Math.abs(min.x),max.x)-d.size/2;
  assert.ok(overflow<.00025&&Math.max(-min.z,max.z)<depthOf(d.type,d.size)/2+.00025,d.id);
  const ys=new Set<number>(), p=g.attributes.position;
  for(let i=0;i<p.count;i++) ys.add(Math.round(p.getY(i)*2000));
  return {hash:hash.digest('hex').slice(0,20),extent,triangles:g.index!.count/3,levels:ys.size};
}

// Inspect named builder primitives before merging. Track Y through nested local frames.
function details(d:Item){
  if(!d.draw) return;
  let base=0;
  const windows:number[][]=[],rails:number[]=[],decks=new Set<number>();
  const noop=()=>{};
  const k:Sculpt={near:true,open:false,mirrored:false,face:noop,tree:noop,drum:noop,beam:noop,ball:noop,roof:noop,hvac:noop,
    at:(_x,y,_z,_a,fn)=>{const prev=base;base+=y;fn();base=prev;},
    box:(_x,y,_z,w,h,t,_c,skin,_yaw,pitch,roll)=>{
      if(!pitch&&!roll&&w>=1&&t>=.28&&h<=.5&&skin!=='leaf') decks.add(round(base+y+h/2));
    },
    win:(_x,y,_z,w,h)=>windows.push([round(base+y-h/2),round(w),round(h)]),
    rail:(_x,_y,_z,_w,h=1.2)=>rails.push(round(h+.0425)),
  };
  d.draw(k);
  const range=(values:number[])=>values.length?[Math.min(...values),Math.max(...values)]:undefined;
  const bands=[...decks].sort((a,b)=>a-b);
  return {windowCount:windows.length,windowHeights:range(windows.map(w=>w[2])),
    windowWidths:range(windows.map(w=>w[1])),sills:range(windows.map(w=>w[0])),rails:range(rails),
    horizontalTops:bands.filter(y=>y>=.3&&y<=1.6).slice(0,14),slabs:bands.filter(y=>y>1.6).slice(0,24)};
}
function surfaces(g:THREE.BufferGeometry,d:Item) {
  const mesh=new THREE.Mesh(g,material);
  const ray=new THREE.Raycaster();
  const down=new THREE.Vector3(0,-1,0);
  function top(x:number,z:number,from:number) {
    ray.set(new THREE.Vector3(x/20,from/20,z/20),down);
    ray.far=(from+1)/20;
    const hit=ray.intersectObject(mesh)[0];
    return hit?round(hit.point.y*20):null;
  }
  const c=concessions[d.type as Station];
  const pickup=c&&top(c.pickup[0],c.pickup[2],c.pickup[1]+.08);
  const step=Math.min(d.size*2,1.5);
  const section=[-1,-.5,0,.5,1].map(x=>top(x*step,0,2.1));
  return {section,pickup};
}
function passage(d:Item,flip:boolean){
  const e=fixture(d,flip)?.e;
  if(!d.portal&&!e) return;
  const mirror=e?e.mirror<0:flip;
  let geo=geometry(d,false,true,mirror);
  if(e&&!e.bay&&(!d.kind||d.kind==='tower')) geo=cutRooms(geo,e,d.kind==='tower');
  const u=(mirror?-1:1)*(e?.u??d.portal!.u);
  const v=e?.v??d.portal!.v, lift=e?e.threshold.lift-e.base:d.portal!.lift;
  const x=u+(mirror?-1:1)*(e?.bay?.walk??0);
  const group=new THREE.Group();
  group.add(new THREE.Mesh(geo,material));
  const room:Parameters<Part>[]=[],upper:Parameters<Part>[]=[],doors:Parameters<Part>[]=[];
  const plan=e&&elevatorPlan(e);
  if(e){
    const site={entrance:e,paint:0,powered:true,proxy:[]};
    drawRoom((...a)=>room.push(a),site);
    if(plan) drawRoom((...a)=>upper.push(a),{...site,entrance:floorEntrance(e,plan.floors-1)});
    drawDoors((...a)=>doors.push(a),e,1,0);
    for(const [a,b,c,w,h,t,,,yaw=0] of [...room,...doors]){
      const part=new THREE.Mesh(cube,material);
      part.position.set(u+e.mirror*a,lift+b,v+c);
      part.rotation.y=e.mirror*yaw; part.scale.set(w,h,t); group.add(part);
    }
  }
  group.updateMatrixWorld();
  const ray=new THREE.Raycaster();
  const cast=(dx:number,y:number,z:number,dir:THREE.Vector3,dist:number)=>{
    ray.set(new THREE.Vector3(x+dx/20,lift+y/20,v+z/20),dir);
    ray.far=dist/20;
    return ray.intersectObject(group)[0];
  };
  const up=new THREE.Vector3(0,1,0), down=new THREE.Vector3(0,-1,0), inwards=new THREE.Vector3(0,0,-1);
  let hits=0;
  for(const dx of [-.32,0,.32]) for(const y of [.12,.65,1.64,1.784,2]) {
    if(cast(dx,y,.85,inwards,1.7)) hits++;
  }
  // Test both jambs at hip and shoulder height. Bound each direction
  // separately so asymmetric handles cannot hide behind an average.
  const sides=[-1,1].map(sign=>{
    const dir=new THREE.Vector3(sign,0,0);
    return round(Math.min(...[-.12,0,.12].flatMap(z=>[1,1.42].map(y=>
      (cast(0,y,z,dir,10)?.distance??.5)*20))));
  });
  const clear=round(sides[0]+sides[1]);
  const soffits=[-.12,0,.12].map(z=>cast(0,.15,z,up,8)?.point.y).filter(a=>a!==undefined);
  const support=[-.4,0,.4,.85,1.5].map(z=>{
    const hit=cast(0,.38,z,down,1);
    return hit?round((hit.point.y-lift)*20):null;
  });
  const metric=(parts:Parameters<Part>[],skin:number)=>parts.filter(a=>a[7]===skin).map(a=>[a[3],a[4],a[5]].map(n=>round(n*20)));
  const kit=upper.length?upper:room;
  const visit=flip?undefined:activity(d);
  const result={mirror,hits,support,clear,sides,head:soffits.length?round((Math.min(...soffits)-lift)*20):null,
    shell:key(JSON.stringify([measure(geo,d).hash,room,upper,doors])),use:e?.civic?.hall??e?.kind,
    storey:plan?round(plan.floorHeight*20):undefined,visit,
    monitor:metric(kit,12)[0],keyboard:metric(kit,7)[0]};
  geo.dispose();
  return result;
}
const cube=new THREE.BoxGeometry();
const history=JSON.parse(readFileSync(out+'city-scale.json','utf8')).rows as {id:string;action:string}[];
const priority=new Set(history.filter(r=>['保留','仅远景'].includes(r.action)).map(r=>r.id));
const rows=[...all].sort((a,b)=>Number(priority.has(b.id))-Number(priority.has(a.id))).map(d=>{
  const near=geometry(d,false,false),far=geometry(d,true,false,true);
  const a=measure(near,d), b=measure(far,d);
  const surface=surfaces(near,d);
  const entry=passage(d,false), mirrored=passage(d,true);
  near.dispose();far.dispose();
  const sample=samples.get(d.id);
  return {id:d.id,type:d.type,label:d.label,group:d.group,
    selection:sample&&[sample.x,sample.z,sample.b.level,sample.b.style??'default'],lot:[d.size*20,depthOf(d.type,d.size)*20],
    near:a,far:b,detail:details(d),...surface,entry,reverse:mirrored&&{mirror:mirrored.mirror,clear:mirrored.clear,sides:mirrored.sides,hits:mirrored.hits,head:mirrored.head,support:mirrored.support}};
});
cube.dispose();material.dispose();
type Row=typeof rows[number];
type Visit=NonNullable<NonNullable<Row['entry']>['visit']>;
const baseline=JSON.parse(readFileSync(root+'walkStart.json','utf8')) as Row[];
const priorVisits=JSON.parse(readFileSync(root+'walkStartVisits.json','utf8')) as Record<string,Visit>;
const before=new Map(baseline.map(r=>[r.id,r]));
assert.equal(rows.length,before.size);
assert.equal(rows.length,reached.size);
const extra=equipment();
const checks=JSON.parse(readFileSync(out+'coverage.json','utf8')).coverage as {type:string;use:string}[];
const play=new Map(checks.map(r=>[r.type,r.use]));
const changes=(a:number|undefined,b:number|undefined)=>b==null?'—':a==null||a===b?String(b):a+'→'+b;
const tuple=(a:number[])=>a.join('×');
function evidence(r:Row,old:Row) {
  const door=r.entry,visit=door?.visit;
  const facts:string[]=[];
  if(door){
    if(door.storey) facts.push('停层 '+changes(old.entry?.storey,door.storey));
    if(door.head) facts.push('门中净高 '+changes(old.entry?.head??undefined,door.head));
    else facts.push('净高探测范围内无顶面');
    if(visit) facts.push('净宽 '+door.clear);
    if(old.entry?.hits) facts.push('迎面命中 '+old.entry.hits+'→'+door.hits);
    if(visit) {
      const prior=priorVisits[r.id];
      if(visit.seat) facts.push('座 '+changes(prior.seat,visit.seat));
      if(visit.desktop) facts.push('桌 '+changes(prior.desktop,visit.desktop));
      if(prior.routeHits) facts.push('通道命中 '+prior.routeHits+'→'+visit.routeHits);
      facts.push('往返 '+visit.routeMetres);
    }
  }
  if(r.type.startsWith('bin_')) facts.push('箱顶 '+r.near.extent[2]+'，低于站姿眼高');
  if(r.type.startsWith('lamp_')) facts.push((r.type==='lamp_path'?'步道矮灯':'灯杆及灯头')+' '+r.near.extent[2]);
  if(r.type.startsWith('planter_')) facts.push('独立花器含装饰，高 '+r.near.extent[2]);
  if(r.type.startsWith('signpost')) facts.push('导视总高 '+r.near.extent[2]);
  if(r.type.startsWith('fence_')||r.type==='balustrade_stone') facts.push('连续 20 米围挡，高 '+r.near.extent[2]);
  if(r.type.endsWith('_station_elevated')) facts.push('站台高 7.94，'+(r.id.endsWith(':span')?'跨路升降口':'实体楼梯'));
  if(r.type==='kiosk_atm') facts.push('屏中心 1.497，键盘 1.123');
  if(r.type==='kiosk_stroller'||r.type==='kiosk_portrait'||r.type==='kiosk_face_paint') facts.push('开放摊位，檐顶 '+r.near.extent[2]);
  if(r.type==='street_bollard') facts.push('隔离柱顶 '+r.near.extent[2]);
  if(r.type==='vertical_garden_tower') facts.push('住宅层高 3.2，屋面桌及座位同步下移');
  if(r.pickup) facts.push('交付面 '+r.pickup);
  const event=extra.street.find(d=>d.type===r.type);
  if(event) facts.push(event.places+' 人位，'+(event.seat.length?'座 '+event.seat.join('/'):'摇杆与按钮')+'，已返家');
  const parking=extra.parking.find(d=>d.type===r.type);
  if(parking) facts.push('入位弧半径 '+parking.minRadius+'，邻车分离余量 ≥ '+parking.minGap);
  if(play.has(r.type)) facts.push(play.get(r.type)!);
  if(r.detail?.windowHeights) facts.push('窗组高 '+r.detail.windowHeights.join('–'));
  if(r.detail?.rails) facts.push('栏高 '+r.detail.rails.join('–'));
  if(r.type==='waterfall_steps') facts.push('30 级，级高 0.160');
  if(r.type==='water_steps') facts.push('13＋14 级');
  if(r.type.includes('playground')) facts.push('梯级 ≤ 0.174');
  if(r.type==='airport') facts.push('另验五种客舱');
  if(r.type==='flower_stepping_stones') facts.push('31 块，间距 0.608');
  if(r.type.startsWith('wall_')) facts.push('墙厚 '+(r.type==='wall_stone'?.4:.24));
  if(!facts.length) {
    const tops=r.detail?.horizontalTops;
    const sampled=r.section.filter(y=>y!==null);
    if(tops?.length) facts.push('低位水平面 '+tops.slice(0,4).join('/'));
    else if(sampled.length) facts.push('中剖面高 '+[...new Set(sampled)].join('/'));
    else facts.push('无中心支撑采样，按独立部件包络复核');
    if(r.group==='园林') facts.push('园林构件');
    if(r.group==='街景') facts.push('街道设施');
  }
  return facts.join('，');
}
const records=rows.map(r=>{
  const old=before.get(r.id)!;
  assert.ok(old&&reached.has(r.id),r.id);
  const near=old.near.hash!==r.near.hash, far=old.far.hash!==r.far.hash;
  const interior=old.entry?.shell!==r.entry?.shell;
  const v=r.entry?.visit;
  if(r.entry){
    assert.ok(r.entry.mirror!==r.reverse?.mirror&&r.entry.hits===0&&r.reverse?.hits===0,r.id+' clearance');
    assert.ok(r.entry.clear===r.reverse.clear&&Math.min(...r.entry.sides,...r.reverse.sides)>=.32,r.id+' jambs');
    if(v){
      assert.ok(v.orientations===8 && v.routeHits===0 && v.joinError<.001,r.id+' visit');
      assert.ok([r.entry,r.reverse].every(a=>a.head!==null&&a.head>=2.1&&a.support.every(h=>h!==null&&Math.abs(h)<=.012)),r.id+' floor');
      if(priorVisits[r.id].seat) assert.equal(v.seat,.45,r.id);
      if(v.desktop) assert.equal(v.desktop,.75,r.id);
    }
  }
  const action=near?'近景改动':far?'仅远景改动':interior?'仅开门或室内改动':'几何复用';
  return {...r,action,changed:{near,far,interior},evidence:evidence(r,old)};
});
const count=(f:(r:typeof records[number])=>unknown)=>records.filter(f).length;
const sum=(list:Row[],key:'near'|'far')=>list.reduce((n,r)=>n+r[key].triangles,0);
const visits=records.flatMap(r=>r.entry?.visit?[r.entry.visit]:[]);
const oldVisits=Object.values(priorVisits);
const rooms=records.flatMap(r=>r.entry?.visit?[r.entry]:[]);
const totals={
  minDoorWidth:Math.min(...rooms.map(r=>r.clear)),minDoorHead:Math.min(...rooms.map(r=>r.head!)),
  maxFloorDelta:Math.max(...rooms.flatMap(r=>r.support.map(y=>Math.abs(y!)))),
  types:types.length,styles:styles.length,models:records.length,
  near:count(r=>r.changed.near),far:count(r=>r.changed.far),opened:count(r=>r.changed.interior),
  onlyFar:count(r=>r.action==='仅远景改动'),onlyRoom:count(r=>r.action==='仅开门或室内改动'),reuse:count(r=>r.action==='几何复用'),
  doors:count(r=>r.entry),indoor:visits.length,seat:visits.filter(v=>v.seat).length,desk:visits.filter(v=>v.desktop).length,
  steps:visits.reduce((n,v)=>n+v.steps,0),routesBefore:oldVisits.filter(v=>v.routeHits).length,
  nearTriangles:[sum(baseline,'near'),sum(rows,'near')],farTriangles:[sum(baseline,'far'),sum(rows,'far')],
};
const t=totals;
const md=[
  '# IsoCity 步行视角与真实比例复核','',
  '[离线逐项对照](../../../'+out+'walk-review.html) · [本轮十二视角](../../../'+out+'walk-scene.webp) · [相同场景开工快照](../../../'+out+'walk-before.webp) · [市民使用设施](../../../'+out+'walk-use.webp) · [逐项数据](../../../'+out+'walking.json) · [交通与设备](../../../'+out+'walk-equipment.json)','',
  '每格 20 米，地块中心为原点，+Z 朝街。长度单位为米。成年模型身高 1.784，站姿眼高 1.64，坐姿眼高 1.32。轿车 4.50 × 1.80 × 1.50，公交 12 × 2.50 × 3.20。','',
  '## 本轮变化','',
  '从 '+t.types+' 种地面建筑、'+t.styles+' 种风格得到 '+t.models+' 条可选模型。先复核上轮保留或仅调远景的 '+priority.size+' 条，再复核其余 '+(t.models-priority.size)+' 条。分类由开工快照和当前模型对比得出。','',
  '- 静态近景变化 '+t.near+' 条，只有远景变化 '+t.onlyFar+' 条，只有开门外壳或室内变化 '+t.onlyRoom+' 条，几何复用 '+t.reuse+' 条。近景和远景同时改变只计一次。合计 '+t.far+' 条远景变化，'+t.opened+' 条开门状态变化。复用项可有新活动或相机修正。',
  '- 每个模型分别放置一份时，近景共 '+t.nearTriangles.join(' → ')+' 个三角形，远景共 '+t.farTriangles.join(' → ')+' 个。含六个同精度专用外壳，不含市民和动态设备。实际帧成本取决于视距、实例数和硬件。',
  '- '+t.doors+' 个入口，两种镜像，各 15 条正面射线、3 条向上和 5 条向下。全开状态迎面命中为零。'+t.indoor+' 个标准室内或工位的最小采样净宽 '+t.minDoorWidth+'，最低门中净高 '+t.minDoorHead+'，五个支撑点与门槛的最大高差 '+t.maxFloorDelta+'。',
  '- 对每个标准室内按四面临街、两种镜像采样进入、活动、离开，共 '+t.steps+' 个姿态。'+t.seat+' 处实际落座点由 0.51 降到 0.45，'+t.desk+' 处桌面测得 0.75。通道命中记录从 '+t.routesBefore+' 条降到 0。市民和步行相机进入室内后以地板为基准，去除重复的 0.12 路面抬升。',
  '- 五款长椅、拍照亭、街机厅、VR 体验馆、滨水咖啡露台逐一用城市调度生成市民并验证返家。超员访客不占用已有座位。20 个售卖点按交付坐标探测台面，售票亭另有 0.134 高的平台。',
  '- 公寓、办公楼、电梯停层与专用外壳调整使用同一楼面标高。校准住宅双扇门、商铺与公共入口上亮、工厂地面标线、显示器、餐具和桌椅。坡屋顶、厂房、挑空门厅、看台和设备层按用途保留独立高度。','',
  '先查组中，静态近景变化 '+count(r=>priority.has(r.id)&&r.changed.near)+' 条，仅开门或室内变化 '+count(r=>priority.has(r.id)&&r.action==='仅开门或室内改动')+' 条。复查组中，静态近景变化 '+count(r=>!priority.has(r.id)&&r.changed.near)+' 条，仅开门或室内变化 '+count(r=>!priority.has(r.id)&&r.action==='仅开门或室内改动')+' 条。','',
  '## 交通与设备','',
  '四种地面车场的模拟车位共 '+extra.parking.reduce((n,r)=>n+r.slots,0)+' 个。四朝向与双镜像下从直线接入点各采样进出 201 帧，按含后视镜宽度 2.05 米包络，以车身和邻车的四个分离轴检查 '+extra.parking.reduce((n,r)=>n+r.poses,0)+' 个姿态。最小分离余量 '+Math.min(...extra.parking.map(r=>r.minGap))+'。半径只在弯道内由位移和转角估计，直线和倒车换向点不计算。尽端车位没有足够调头空间时原路倒出。多层车库与公共道路沿用独立回归。','',
  '道路模型宽度按双侧半宽换算。普通道路 '+extra.roadWidths.road+'，高速 '+extra.roadWidths.highway+'，小区道路 '+extra.roadWidths.community_road+'。这些数值为道路总宽，未逐个测量路网中所有车道或交叉口。','',
  '|客舱|排距|第一排座面|过道中心对称净宽|过道头顶净高|','|---|---:|---:|---:|---:|',
  ...extra.cabins.map(c=>'|'+[c.type,c.pitch,c.heights[0],c.clearWidth,c.head].join('|')+'|'),'',
  '瀑布步道、四个滑梯梯段、滨水台阶的几何和通行高度共用级数与踏面数据。滑梯每级高不超过 0.174，最小踏面 0.255。摩天轮、秋千、漂流和卡丁车同步调整乘坐支撑。','',
  '## 复验方式和边界','',
  '在仓库根执行 `node scripts/isocity-packs/recreation/run.mjs walk` 更新当前数据和本文。用 `walk-scene`、`walk-use` 生成离线画面。保留 [开工几何](walkStart.json)、[开工姿态](walkStartVisits.json) 和上一轮 [原始尺寸](originalMetres.json)。开工姿态由同一套访问采样器在开工源码快照上补测。快照只读，原始图集与用户存档不参与写入。','',
  '用 `node scripts/isocity-packs/recreation/run.mjs walk-review` 测试对照页的场景切换、检索、筛选和两种视口。用 `node scripts/isocity-packs/recreation/run.mjs walk-check` 在独立构建目录执行 37 个回归入口，覆盖城市场景、出行调度、交通工具、室内、工农、摊位、文体路径及地块。','',
  '用 `node scripts/isocity-packs/recreation/run.mjs walk-batch` 检查 [WebGL 批量渲染](../../../'+out+'walk-batch.json)。每次绘制同一模型的四个朝向，交替通电与断电。分别测试两档细节、双镜像、昼夜，合计 '+t.models*32+' 个视图。核对提交三角形数、不透明像素覆盖、颜色和 WebGL 错误。测试画面按各自包围球归一化，仅检查能否渲染。尺寸由未缩放的实际几何计算。','',
  '净宽取门槛前、中、后各处 1 米与 1.42 米高的左右射线最短距离之和，最大测距每侧 10 米。工业装卸口包含车辆通道。门中净高取三个向上探测点的最小值。','',
  '逐项摘要包含顶点属性、索引、近景与镜像远景，开门摘要另含房间、门扇和最高可达楼层。窗组与栏高取自构件调用，横向剖面取自三角网格。窗组可能包括整面幕墙。低位水平面可能包括台阶、平台或装饰。没有上方交点时只表示 8 米射程内没有顶面。门外缺失的地面支撑在数据中记作 null，独立模型不包含公共道路地面。','',
  '通道检测取第一个使用位置，在移动时以 0.18 半径检查距地 0.90～1.784 的室内构件，电梯运行段单独回归。其余入口含场馆、独立亭和通行门，不等于每处都具备可使用室内。几何复用表示当前采样没有显示需要更改，未逐件手工认证隐藏结构、所有队列组合或全时段动态碰撞。未做工程安全认证和手机实机帧率测试。','',
];
for(const flag of [true,false]){
  md.push(flag?'## 先查组':'## 复查组','','|模型|用途|本轮|地块|近景宽×深×高|近景顶高变化|远景顶高变化|实测与依据|','|---|---|---|---|---|---|---|---|');
  for(const r of records.filter(r=>priority.has(r.id)===flag)){
    const old=before.get(r.id)!;
    md.push('|'+[r.id,r.label,r.action,tuple(r.lot),tuple(r.near.extent),changes(old.near.extent[2],r.near.extent[2]),
      changes(old.far.extent[2],r.far.extent[2]),r.evidence].join('|')+'|');
  }
  md.push('');
}
writeFileSync(root+'WALK_SCALE.md',md.join('\n')+'\n');
writeFileSync(out+'walking.json',JSON.stringify(records,null,1)+'\n');
writeFileSync(out+'walk-equipment.json',JSON.stringify({totals,...extra},null,2)+'\n');
console.log(totals);
const items=records.map(({id,type,label,group,action,near,evidence})=>({
  id,type,label,group,action,old:before.get(id)!.near.extent,now:near.extent,evidence,
}));
const json=JSON.stringify({totals,items}).replaceAll('<','\\u003c');
writeFileSync(out+'walk-review.html',readFileSync(root+'walkReview.html','utf8').replace('__DATA__',()=>json));
