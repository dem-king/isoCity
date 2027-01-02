import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { type BuildingType } from '@/games/isocity/types/buildings';
import { getParkingSpec } from '@/games/isocity/types/parking';
import { parkingRows } from '@/components/game/roam/assetPacks/transport/parking';
import { basement } from '@/components/game/roam/assetPacks/transport/rooms';
import { isParcel, parcels, depthOf } from '@/games/isocity/types/sports';
import { silhouette } from '@/components/game/roam/modelSilhouette';
import { type Model } from '@/components/game/roam/modelRegistry';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { types, styles, reached, tools, all, geometry, precision, type Item } from './cityInventory';

function measure(g:THREE.BufferGeometry,size:number,depth:number) {
  const {min,max}=g.boundingBox!;
  return {
    triangles:(g.index?.count??g.attributes.position.count)/3,
    width:precision((max.x-min.x)*20),depth:precision((max.z-min.z)*20),top:precision(max.y*20),
    outside:precision(Math.max(0,Math.max(-min.x,max.x)*20-size*10,Math.max(-min.z,max.z)*20-depth*10)),
  };
}
const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
let rays=0;
function checkPortal(d:Item){
  const p=d.portal;
  if(!p||p.height<=0) return;
  let hits=0;
  for(const mirror of [false,true]) {
    const geo=geometry(d,false,true,mirror);
    const mesh=new THREE.Mesh(geo,material);
    const dir=new THREE.Vector3(0,0,-1);
    for(const x of [-.26,0,.26]) for(const y of [.35,1.05,1.78,1.96]) {
      const o=new THREE.Vector3((mirror?-p.u:p.u)+x/20,p.lift+y/20,p.v+.035);
      const ray=new THREE.Raycaster(o,dir,0,.07);
      if(ray.intersectObject(mesh).length) hits++;
      rays++;
    }
    geo.dispose();
  }
  return {width:precision(p.width*20),height:precision(p.height*20),lift:precision(p.lift*20),hits};
}
// Use the simulator's parking centres and the rendered sedan envelope,
// including mirrors. Exclude ground stripes and low wheel stops.
let bays=0;
function checkParking(d:Item,g:THREE.BufferGeometry,mirrored:boolean){
  if(!Object.hasOwn(parkingRows,d.type)) return;
  const row=parkingRows[d.type as keyof typeof parkingRows];
  const underground=d.type==='parking_underground';
  const geom=underground?bake(basement,{mirrored}):g;
  const y=underground?0:row.y;
  const p=geom.attributes.position, ix=geom.index!, tri=new THREE.Triangle();
  const slots=getParkingSpec(d.type as BuildingType)!.slots;
  assert.equal(slots.length,row.n*row.z.length,d.type);
  const boxes=slots.map(({u,v})=>new THREE.Box3().setFromCenterAndSize(
    new THREE.Vector3((u-d.size/2)*(mirrored?-1:1),(y+.855)/20,v-d.size/2),
    new THREE.Vector3(2.05/20,1.29/20,4.50/20)));
  for(let i=0;i<ix.count;i+=3){
    tri.a.fromBufferAttribute(p,ix.getX(i));
    tri.b.fromBufferAttribute(p,ix.getX(i+1));
    tri.c.fromBufferAttribute(p,ix.getX(i+2));
    for(const box of boxes) if(box.intersectsTriangle(tri)) assert.fail(d.id+' obstructed car bay '+boxes.indexOf(box));
  }
  if(!mirrored) bays+=boxes.length;
  if(underground) geom.dispose();
}
const base='scripts/isocity-packs/recreation';
const output='public/assets/isocity-packs/recreation';
const before=JSON.parse(readFileSync(base+'/originalMetres.json','utf8')) as Record<string,number[]>;
const notes=new Map<string,string>();
function annotate(list:string,note:string) {
  for(const type of list.split(' ')) notes.set(type,note);
}
annotate('basketball_courts','双场各 28 × 15，篮圈高 3.05');
annotate('tennis clay_tennis_court twin_tennis_courts','双打线 23.77 × 10.97，网心高 0.914');
annotate('swimming_pool','25 × 20，八条 2.5 米泳道');
annotate('soccer_field_small central_sports_park','五人制 36 × 18，球门 3 × 2');
annotate('baseball_field_small','少年场垒距 18.288');
annotate('baseball_stadium','成人垒距 27.432，投手板距本垒约 18.44');
annotate('football_field','含端区 109.728 × 48.768');
annotate('stadium modern_football_stadium','球场 105 × 68，球门 7.32 × 2.44');
annotate('parcel_lockers','屏幕中心距踏面 1.30');
annotate('mailbox_cluster notice_board community_signpost waste_sorting','面板、投口或导视牌高度');
annotate('ev_charger','2.8 米车位、显示屏、线缆和挡车器');
annotate('ebike_shed bike_parking','车轮及整车长度');
annotate('pedestrian_gate parking_barrier','读卡和操作高度');
annotate('kids_slide kindergarten special_education_school','游具或座椅离地高度');
annotate('fitness_equipment','健身手柄、踏板和单杠');
annotate('community_pavilion','石桌高约 0.76，坐凳高约 0.46');
annotate('pet_corner','犬舍、饮水、训练圈和球');
annotate('half_basketball','半场线、篮架、球径 0.24');
annotate('primary_school middle_school high_school vocational_school public_library international_school youth_center mill_arts_center','校园或庭院的座椅、篮架和球网等局部构件');
annotate('fence_iron fence_picket fence_rail fence_bamboo fence_chainlink fence_glass hoarding_construction balustrade_stone','分跨、截面和高度，保留 20 米接缝');
annotate('bus_stop','候车亭、站牌和座椅');
annotate('bus_terminal viewing_deck lifeguard_tower gazebo_waterfront','座面离地 0.45');
annotate('rail_station grand_rail_terminal rail_station_elevated hsr_station_elevated','钢轨内距 1.435，站台座椅');
annotate('airport','座椅和值机柜台');
annotate('parking_lot parking_lot_eco parking_garage parking_underground ev_charging_lot park_and_ride','车位标线宽 2.6，充电位宽 2.9，保留停车中心');
annotate('beach_umbrella','遮阳伞和两米躺椅');
annotate('swan_pedal_boat','船壳约 3.28，保留码头');
annotate('kayak_rack','艇长约 4.42');
annotate('seafood_shack','柜台、摊体和货架');
annotate('waterfront_cafe','桌面高约 0.75，座面高 0.45');
annotate('rail_station','200 米站场，轨距 1.435');
annotate('grand_rail_terminal','240 米站场，轨距 1.435');
annotate('airport','3000 × 60 跑道，独立滑行道和航站楼');
annotate('military_airport','2400 × 45 跑道，独立滑行道和机库');
annotate('container_port cargo_wharf','岸桥、货车通道及标准集装箱');
annotate('military_base space_program','车间、配套设施和场内道路');
annotate('army_barracks','双层宿舍、车库、集结场和长约 7.5 米的卡车');
annotate('tank_factory','装配车间、环形试车道和货运场');
annotate('prison','三层监舍、活动院、围墙和四角岗楼');
annotate('school primary_school middle_school vocational_school international_school','100 米训练环道与篮球场');
annotate('high_school university','200 米训练环道与五人制足球场');
annotate('mini_golf_course','九条球道与球洞');
annotate('city_zoo','六个室外围场、兽舍与中央入口');
annotate('tech_campus','实验楼、研发楼与人行主轴');
annotate('nuclear_plant','双机组，安全壳直径 45 米，冷却塔高 124 米');
annotate('go_kart_track roller_coaster_small amusement_park log_flume river_rapids','按轨迹排布设备和站台');
const rows=all.map(d=>{
  const {group,id,type,label,size}=d;
  const near=geometry(d,false,false),far=geometry(d,true,false,true);
  const depth=depthOf(type,size),a=measure(near,size,depth),b=measure(far,size,depth),door=checkPortal(d);
  checkParking(d,near,false); checkParking(d,far,true);
  near.dispose();far.dispose();
  const prior=before[id];
  const changed=prior && [a.width,a.depth,a.top,b.top].some((n,i)=>n!==prior[i]);
  const resized=isParcel(type),detail=notes.get(type);
  const overview=group==='街景' && /^(food_|bin_|bench_|lamp_|planter_|signpost|street_bollard)/.test(type);
  if(overview && !/^(bin_|bench_|lamp_|street_bollard)/.test(type)) {
    assert.ok(silhouette(d as Model).length,id+' map fallback');
  }
  assert.ok(!a.outside&&!b.outside,id+' exceeds lot '+a.outside+' '+b.outside);
  assert.ok(!door?.hits,id+' blocked');
  assert.ok(reached.has(id),id+' no mapping');
  return {group,id,type,label,lot:size*20,depth:depth*20,direct:tools.has(type),selected:reached.has(id),near:a,far:b,door,
    previous:prior,changed,action:resized?'扩地重建':detail?'构件调整':overview?'仅远景':'保留',
    note:detail??(overview?'按街面尺度绘制地图替身':changed?'实测外形有变化，未计入本轮调整':''),
    };
});
material.dispose();
const count=(action:string)=>rows.filter(r=>r.action===action).length;
const adjusted=rows.filter(r=>r.action==='扩地重建'||r.action==='构件调整');
const totals={buildingTypes:types.length,direct:types.filter(t=>tools.has(t)).length,styles:styles.length,models:all.length,
  selected:reached.size,bays,doors:rows.filter(r=>r.door).length,rays,
  resized:count('扩地重建'),equipment:count('构件调整'),mapOnly:count('仅远景'),retained:count('保留'),
  adjustedTypes:new Set(adjusted.map(r=>r.type)).size,changedBounds:rows.filter(r=>r.changed).length,
  nearTriangles:rows.reduce((t,r)=>t+r.near.triangles,0),farTriangles:rows.reduce((t,r)=>t+r.far.triangles,0)};
assert.deepEqual(new Set(rows.filter(r=>r.action==='扩地重建').map(r=>r.type)),new Set(Object.keys(parcels)));
assert.equal(totals.selected,rows.length);
assert.equal(bays,60);
console.log(totals);
const print=(n:number[])=>n.map(v=>v.toFixed(2)).join(' × ');
const report=[
  '# IsoCity 全城三维模型尺寸核对','',
  '每格按 20 米计。尺寸以实际生成的几何顶点为准，含铺地、顶棚、屋顶设备、灯杆与附属物。高度从地块零标高算到最高点。它不能直接代表楼层净高或室内面积。','',
  '检查了 '+totals.buildingTypes+' 种地面建筑与设施的 '+totals.styles+' 种风格映射。含坐标变体、独立外壳及高架站组合，共 '+totals.models+' 条模型记录。排除道路、水域、轨道线和独立树木。风格可能共用同一模型。','',
  '扩地重建 '+totals.resized+' 条，调整构件 '+totals.equipment+' 条，合计涉及 '+totals.adjustedTypes+' 种类型。另有 '+totals.mapOnly+' 条只调整超远景显示，'+totals.retained+' 条保留。本轮前后外包尺寸变化 '+totals.changedBounds+' 条。内部改动不一定改变外包尺寸。','',
  '已检查近、远景数据、地块边界及 '+totals.doors+' 个声明了入口的模型。按左右镜像、3 个横向点、4 个高度发出 '+rays+' 条门槛射线，未发现阻挡。射线范围只覆盖门槛前后各 0.7 米。未声明入口的模型不做这项推断。','',
  '按游戏中的停车中心检查 '+bays+' 个车位。用 4.50 × 2.05 米的含后视镜外框，离地 0.21 至 1.50 米，在近景和镜像远景未遇阻挡。地下车位使用地下一层模型。此项检查不含车辆进出时的转弯半径。','',
  '保留表示本轮没有改动其近景几何。结果只表示已完成所列检查，未经逐层、逐室或真实建筑测绘认证。表中尺寸单位为米。','',
  '[街面尺度](../../../public/assets/isocity-packs/recreation/street-scale.webp) · [交通工具尺度](../../../public/assets/isocity-packs/recreation/fleet.webp) · [大型场地](../../../public/assets/isocity-packs/recreation/large-sites.webp) · [院落与厂区](../../../public/assets/isocity-packs/recreation/yards.webp) · [逐项数据](../../../public/assets/isocity-packs/recreation/city-scale.json) · [文体设施](./COVERAGE.md)','',
  '| 分组 | 名称及唯一编号 | 本轮处理 | 地块宽 × 深 | 原宽 × 深 × 高 | 现宽 × 深 × 高 | 远景高 | 门宽 × 高 | 说明 |',
  '|---|---|---|---:|---|---|---:|---|---|',
  ...rows.map(r=>['',r.group,r.label+' `'+r.id+'`',r.action,r.lot+' × '+r.depth,r.previous?print(r.previous.slice(0,3)):'—',
    print([r.near.width,r.near.depth,r.near.top]),r.far.top,r.door?print([r.door.width,r.door.height]):'—',
    r.note||'—',''].join(' | ').trim()),
];
writeFileSync(base+'/CITY_SCALE.md',report.join('\n')+'\n');
writeFileSync(output+'/city-scale.json',JSON.stringify({units:'m',previousKeys:['width','depth','top','farTop'],totals,rows},null,1)+'\n');
