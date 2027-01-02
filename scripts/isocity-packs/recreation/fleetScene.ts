import * as THREE from 'three';
import { bounds,measures,plane,train,vessel } from './fleet';

const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d')!;
const ppm=8, origin=246;
sheet.width=1976;sheet.height=1520;
const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
const scene=new THREE.Scene();
const sun=new THREE.DirectionalLight(0xffeed9,2.4);
sun.position.set(1,3,5);
scene.add(sun,new THREE.HemisphereLight(0xeeffff,0xcacdd4,1.51));
function text(str:string,x:number,y:number,px:number,bold=false,colour='#204549'){
  ctx.font=(bold?'600 ':'400 ')+px+'px "Helvetica Neue", "PingFang SC", sans-serif';
  ctx.fillStyle=colour;ctx.fillText(str,x,y);
}
function row(name:string,obj:THREE.Object3D,x:number,y:number,sea=false) {
  const box=bounds(obj), [l,h,b]=measures(obj);
  const w=Math.ceil(l*ppm)+4,d=Math.ceil(h*ppm)+4;
  const camera=new THREE.OrthographicCamera(0,w/ppm/20,d/ppm/20,0,.001,20);
  camera.position.set(box.min.x-.0125,box.min.y-.0125,box.max.z+1);
  scene.add(obj);
  renderer.setSize(w,d);
  renderer.render(scene,camera);
  ctx.drawImage(renderer.domElement,x-2,y-d+2);
  if(sea) {
    ctx.fillStyle='#82bbcf91';
    ctx.fillRect(x-2,y-5.2*ppm,w,5.2*ppm+1);
  }
  ctx.fillStyle='#709e9a';ctx.fillRect(x,y,ppm*l,2);
  ctx.fillRect(x+l*ppm-1,y,2,8);
  text(name,x-208,y-31,23,true);
  text(l+' × '+b+' m',x-208,y-4,19,false,'#426d6d');
  obj.removeFromParent();
  obj.traverse(n=>{
    if(n instanceof THREE.Mesh) n.geometry.dispose();
    if(n instanceof THREE.InstancedMesh)n.dispose();
  });
}
function capture(){
  ctx.fillStyle='#f1f7f6';ctx.fillRect(0,0,sheet.width,sheet.height);
  text('IsoCity   /   交通工具同尺度侧视',36,58,35,true);
  text('实际网格正投影    ·    每格 20 米    ·    标注为总长 × 翼展或车船宽度',1240,56,20);
  for(let i=0;i<=10;i++) {
    const x=origin+i*ppm*20;
    ctx.fillStyle='#c9deda';
    ctx.fillRect(x,128,1,1354);
    text(i*20+' m',x-8,112,17,false,'#5b7f7a');
  }
  row('八节动车组',train('high_speed',8),origin,211);
  row('八节普速客车',train('passenger',8),origin,304);
  row('十节货运车厢',train('freight',10),origin,397);
  row('六节地铁',train('metro'),origin,490);
  row('支线集装箱船',vessel(),origin,749,true);
  row('内河驳船',vessel(false),origin+160*ppm,749);
  row('A380',plane('a380'),origin,990);
  row('747-8',plane('747'),origin+120*ppm,990);
  row('777-300ER',plane('777'),origin,1205);
  row('737-800',plane('737'),origin+120*ppm,1205);
  row('G650',plane('g650'),origin,1369);
  row('浮筒水上飞机',plane('seaplane'),origin+120*ppm,1369);
  text('列车总长计入车钩间距。船舶显示完整船体，浅蓝色区域为支线船吃水部分。飞机以起落架放下时的高度绘制。',36,1488,21,false,'#426766');
  renderer.dispose();
  return {url:sheet.toDataURL(),dimensions:'1976 × 1520'};
}
Object.assign(window,{capture});
