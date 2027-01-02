import * as THREE from 'three';
import type { Service } from '@/components/game/roam/assetPacks/streets/service';
import { type Sculpt, brass, iron, sides, wood, oak } from '@/components/game/roam/assetPacks/streets/craft';

const pitch=-.24;
export function boardAnchor(s:Service){
  if(s.station==='kiosk_ticket')return [-2.143,2.104,-.158];
  return [s.menu.pickup[0]>1?2.061:s.station==='food_tropical'?2.31:1.42,-1.171,1.083];
}

export function easel(k:Sculpt,s:Service){
  const [x,z,yaw]=boardAnchor(s);
  k.at(x,0,z,yaw,()=>{
    k.box(0,.655,.131,.679,.801,.036,0x233d35,'plain',0,pitch);
    k.box(0,.655,-.131,.679,.801,.036,0x3e382a,'wood',0,-pitch);
    for(const dir of sides){
      for(const side of sides){
        k.beam(side*.342,.005,dir*.289,side*.342,1.101,dir*.021,.053,wood,'wood');
        k.box(0,.656+.42*side,dir*(.131-.103*side),.739,.064,.06,oak,'wood',0,pitch*dir);
        k.box(side*.343,1.064,dir*.059,.044,.058,.021,brass,'metal');
      }
      k.beam(dir*.34,.373,.201,dir*.34,.373,-.201,.018,iron,'metal');
    }
    k.box(0,1.121,0,.79,.055,.116,wood,'wood');
  });
}

function panel(w:number,h:number){
  const element=document.createElement('canvas');
  element.width=w;
  element.height=h;
  const ctx=element.getContext('2d')!;
  const map=new THREE.CanvasTexture(element);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return {ctx,map};
}

// Lettering lives on an inset of a two-sided wooden sandwich board. Draw only on change.
export function signage(group:THREE.Group,s:Service,label:string){
  const [x,z,yaw]=boardAnchor(s);
  const chalk=panel(384,468);
  const ctx=chalk.ctx;
  ctx.fillStyle='#153830';
  ctx.fillRect(0,0,384,468);
  ctx.strokeStyle='#c2b482';
  ctx.lineWidth=2;
  ctx.strokeRect(9,9,366,450);
  ctx.textAlign='center';
  ctx.fillStyle='#f9c87a';
  ctx.font='bold 23px sans-serif';
  ctx.fillText('—  OPEN  —',192,55);
  ctx.fillStyle='#fff5dd';
  ctx.font='bold 49px "Songti SC",serif';
  ctx.fillText(label,192,122,333);
  ctx.lineWidth=6;
  ctx.strokeStyle='#ffdb83';
  ctx.lineCap='round';
  ctx.beginPath();
  const kind=s.menu.kind;
  if(kind==='coffee'||kind==='cold'||kind==='fries'){
    ctx.moveTo(132,177);ctx.lineTo(252,177);ctx.lineTo(228,248);ctx.lineTo(156,248);ctx.closePath();
    if(kind==='coffee'){
      ctx.moveTo(251,184);ctx.bezierCurveTo(299,169,282,231,236,227);
      for(const a of [171,209]){ctx.moveTo(a,165);ctx.bezierCurveTo(a+12,149,a-12,156,a,137);}
    }else{
      ctx.moveTo(194,176);ctx.lineTo(201,147);ctx.lineTo(224,137);
    }
    ctx.moveTo(122,257);ctx.lineTo(263,257);
  }else if(kind==='cone'||kind==='floss'){
    ctx.arc(192,181,43,Math.PI,0);
    ctx.lineTo(192,261);ctx.lineTo(149,181);ctx.closePath();
  }else if(kind==='ticket'){
    ctx.rect(117,160,150,81);
    for(let i=0;i<4;i++){ctx.moveTo(226,168+i*18);ctx.lineTo(226,175+i*18);}
    ctx.moveTo(138,190);ctx.lineTo(205,190);ctx.moveTo(138,209);ctx.lineTo(172,209);
  }else{
    ctx.moveTo(112,232);ctx.lineTo(272,232);
    ctx.moveTo(123,218);ctx.arc(192,218,69,Math.PI,0);ctx.closePath();
    ctx.moveTo(182,143);ctx.lineTo(202,143);
    ctx.moveTo(145,246);ctx.lineTo(239,246);
  }
  ctx.stroke();
  ctx.fillStyle='#f1d59d';ctx.fillRect(38,289,308,2);
  for(let i=0;i<2;i++){
    ctx.fillStyle='#faf1db';
    ctx.textAlign='left';ctx.font='bold 32px sans-serif';
    ctx.fillText(s.menu.choices[i],31,349+62*i,229);
    ctx.fillStyle='#f5cb79';ctx.textAlign='right';
    ctx.fillText('¥'+s.priceFor(i),351,349+62*i);
  }
  const board=new THREE.Mesh(new THREE.PlaneGeometry(.635,.774),
    new THREE.MeshStandardMaterial({map:chalk.map,roughness:.89,emissiveMap:chalk.map,emissive:0x646464}));
  board.rotation.set(pitch,yaw,0,'YXZ');
  board.position.set(x+.151*Math.sin(yaw),.66,z+.151*Math.cos(yaw));
  group.add(board);
  const pos=panel(256,210);
  const screen=new THREE.Mesh(new THREE.PlaneGeometry(.129,.122),new THREE.MeshBasicMaterial({map:pos.map}));
  const [u,y,v]=s.menu.pickup;
  screen.rotation.x=-Math.PI/2+.319;
  screen.position.set(u+.441,y+.132,v+.229);
  screen.visible=kind!=='ticket';
  group.add(screen);
  let frame='';
  return {
    update(){
      const paid=['recipe','preparing','ready','handover','depart'].includes(s.phase)
        ||s.phase==='payment'&&s.progress>.36;
      const key=s.served+' '+paid;
      if(key===frame)return;
      frame=key;
      const c=pos.ctx;
      c.fillStyle=paid?'#136649':'#193846';c.fillRect(0,0,256,210);
      c.fillStyle='#fffbec';c.textAlign='center';c.font='bold 75px sans-serif';
      c.fillText('¥'+s.price,128,100);
      c.font='bold 35px sans-serif';c.fillText(paid?'已收款':'请感应',128,165);
      pos.map.needsUpdate=true;
    },
    dispose(){
      board.material.dispose();chalk.map.dispose();screen.material.dispose();pos.map.dispose();
    },
  };
}
