import * as THREE from 'three';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import {
  type Sculpt, type Point, brass, cream, ebony, iron, oak, porcelain, red, sides, tau,
  teal, disc, type, wood,
} from '@/components/game/roam/assetPacks/streets/craft';

// Pavement seating leaves a 1.65 m walk along the back of the service line.
export const tables=[[-4.18,3.8],[-6.38,4.85],[6.68,2.52]];
function bistro(k:Sculpt,x:number,z:number,index:number){
  const fabric=[0xa33e25,0x346458,0xbb751d][index];
  k.at(x,0,z,0,()=>{
    k.drum(0,.026,0,.49,.052,iron,'metal',.384);
    k.drum(0,.38,0,.077,.71,iron,'metal');
    k.drum(0,.736,0,.842,.043,wood,'wood',.842,16);
    k.drum(0,.761,0,.811,.012,oak,'wood',.811,16);
    k.drum(0,1.614,0,.044,1.752,wood,'wood');
    k.drum(0,2.48,0,.081,.106,brass,'metal');
    const rim=(i:number,y:number):Point=>[1.16*Math.sin(i*tau/12),y,1.16*Math.cos(i*tau/12)];
    for(let i=0;i<12;i++){
      const a=rim(i,2.086),b=rim(i+1,2.086),tip:Point=[0,2.483,0],c=i%2?fabric:porcelain;
      k.face([a,b,tip],c);
      k.face([b,a,tip],c);
      k.face([rim(i,1.96),rim(i+1,1.96),b,a],c);
      k.face([a,b,rim(i+1,1.96),rim(i,1.96)],c);
      k.beam(0,2.449,0,...a,.018,oak,'wood');
    }
    for(const sign of sides){
      const offset=sign*.673;
      k.box(offset,.446,0,.389,.036,.41,wood,'wood');
      for(const d of sides){
        k.beam(offset-.17,.003,.17*d,offset+.164,.459,.17*d,.032,iron,'metal');
        k.beam(offset+.17,.003,.17*d,offset-.164,.459,.17*d,.032,iron,'metal');
        k.beam(offset+sign*.147,.43,.17*d,offset+sign*.217,.902,.17*d,.031,iron,'metal');
      }
      for(let j=0;j<2;j++) k.box(offset+sign*(.197+j*.012),.729+j*.104,0,.032,.087,.403,wood,'wood');
      k.drum(.263*sign,.778,.078*sign,.19,.018,porcelain);
      if(index!==0||sign===1){
        k.drum(.263*sign,.834,.078*sign,.064,.094,porcelain,'plain',.097);
        k.drum(.263*sign,.883,.078*sign,.081,.006,0x4d3023);
      }
    }
    k.box(.068,.795,-.166,.152,.056,.076,teal);
    k.box(.068,.845,-.166,.133,.067,.028,cream);
    k.drum(-.136,.821,.04,.109,.106,red,'plain',.144);
    for(let i=0;i<5;i++)k.ball(-.136+Math.sin(i*2.39)*.045,.892,.04+Math.cos(i*2.39)*.045,.084,.144,.082,0x54814e);
  });
}

function planeTree(k:Sculpt,x:number,z:number,size:number){
  k.at(x,0,z,0,()=>{
    k.box(0,.009,0,1.24,.018,1.24,iron,'metal');
    for(let j=-7;j<=7;j++)k.box(.08*j,.019,0,.029,.012,1.195,0x625e55,'metal');
    k.drum(0,1.54,0,.34,3.08,0x634833,'wood',.186,9);
    for(let i=0;i<8;i++){
      const a=i*2.39,u=Math.cos(a)*size,v=Math.sin(a)*size,h=3.38+(i%3)*.51;
      k.beam(0,1.68+i*.137,0,u*.68,h-.54,v*.68,.105,0x594634,'wood');
      k.beam(u*.68,h-.54,v*.68,u,h,v,.071,0x694e37,'wood');
      const tint=[0x658449,0x547542,0x768d3a,0x627b3b][i%4];
      k.ball(u*.73,h,v*.73,1.623,1.581,1.416,tint);
      for(let j=0;j<8;j++){
        const angle=j*2.399+i*.6;
        k.ball(u+.54*Math.cos(angle),h-.476+j*.157,v+.56*Math.sin(angle),.64,.639,.758,tint);
      }
    }
    k.ball(0,4.588,0,1.985,1.822,2.249,0x78914d);
  });
}

export function terrace(k:Sculpt){
  tables.forEach(([x,z],i)=>bistro(k,x,z,i));
  for(const s of sides){
    planeTree(k,s*7.586,-1.469,1.298);
    planeTree(k,s*7.585,5.976,1.452);
    k.drum(s*7.47,2.421,-3.76,.087,4.842,iron,'metal');
    k.drum(s*7.47,.109,-3.76,.217,.218,iron,'metal',.144);
    k.drum(s*7.47,4.849,-3.76,.124,.066,brass,'metal');
    for(let i=0;i<5;i++){
      const x=s*(2.482+i*1.155);
      k.box(x,.004,-1.788,1.153,.008,.194,0x676355,'stone');
      for(let n=0;n<11;n++) k.box(x+.103*(n-5),.01,-1.788,.018,.005,.158,iron);
    }
    for(let i=0;i<32;i++){
      const x=s*(2.27+(i*3.8121)%5.14),z=Math.cos(i*5.313)*2.507+1.57;
      const a=i*2.39;
      k.at(x,.012,z,a,()=>{
        const c=[0xb77721,0xc39237,0x8e7838,0x985938][i%4];
        k.face([[-.05,0,0],[.008,0,.03],[.058,.012,0],[.011,0,-.038]],c);
      });
    }
  }
}

function facade(k:Sculpt,n:number){
  const count=3+n%3, h=3+count*2.87;
  const wall=[0xca9b77,0xc1b4a1,0x967263,0xd3be9c,0xa7ab98][n%5];
  k.box(0,h/2,-3.8,7.982,h,7.6,wall,n%2?'plaster':'brick');
  k.box(0,.173,.045,8,.346,.113,0x695e56,'stone');
  for(const y of [3.15,h-.15,h+.144])k.box(0,y,.048,8.03,.168,.323,0xddcdb0,'stone');
  for(let i=-1;i<=1;i++){
    const x=i*2.496;
    k.win(x,1.509,0,2.31,2.588,iron,0x375261,3);
    k.box(x,2.877,.402,2.468,.104,.914,[teal,0xa44133,0x356256][n%3],'plain',0,.23);
    for(let j=0;j<count;j++){
      const y=4.641+j*2.87;
      k.win(x,y,0,1.373,1.873,iron,0x567487,2);
      k.box(x,y-.955,.072,1.739,.103,.313,cream,'stone');
      k.box(x,y+.984,.061,1.686,.118,.181,0xe3d3b3,'stone');
      if((j+n+i)%3===0) {
        k.box(x,y-1.026,.336,1.932,.126,.78,0xb7ab98,'concrete');
        k.box(x,y-.32,.686,1.87,.06,.053,iron,'metal');
        for(let l=-3;l<=3;l++)k.box(x+l*.299,y-.647,.67,.031,.674,.031,iron,'metal');
      }
    }
  }
  k.box(n%3-1,h+.648,-1.945,2.211,1.31,1.369,0x665d54,'brick');
}

// The traffic lane runs parallel to Z, through the gap between the two kerbs.
export function district(k:Sculpt){
  k.box(-2,-.291,0,65,.27,86,0x595961,'concrete');
  k.box(8.5,-.116,0,35,.204,85,0xbdb6a9,'pave');
  k.box(-23.2,-.102,0,16,.204,85,0xbdb6a9,'pave');
  for(const x of [-9,-15.2]){
    k.box(x,-.067,0,.192,.153,84,0xaaa18e,'stone');
    k.box(x+(x===-9?-.226:.226),-.151,0,.085,.008,84,porcelain);
  }
  for(let i=-10;i<=10;i++) if(i!==0)k.box(-12.1,-.15,i*3.6,.104,.012,1.76,cream);
  for(let i=-3;i<=3;i++)k.box(-12.1+i*.82,-.15,.14,.479,.012,2.428,0xe0daca);
  for(const side of sides){
    for(let i=-2;i<=2;i++){
      if(i>-2)k.at(i*8+5,0,side<0?-13.9:15.898,side<0?0:Math.PI,()=>facade(k,i+4+side));
      const z=8*i;
      if(i)k.at(-18.646,0,z,Math.PI/2,()=>facade(k,i+8));
    }
    k.at(16.6,0,side*7.9,-Math.PI/2,()=>facade(k,side+2));
    k.at(-12.1,0,side*40,-side*Math.PI/2+Math.PI/2,()=>facade(k,side+1));
  }
  k.at(16.6,0,0,-Math.PI/2,()=>facade(k,6));
  for(const side of sides)for(let i=-3;i<=3;i++){
    if(i===0)continue;
    k.tree(side===1?-16.59:14.19,0,i*5.4,5.5+.2*i,0x637f41);
  }
}

function minibus(k:Sculpt){
  k.box(0,.77,0,1.976,.982,5.311,0xe7dcbf,'metal');
  k.box(0,.702,0,1.992,.541,5.336,0x337562,'metal');
  k.box(0,1.536,-.061,1.931,1.081,5.134,iron,'metal');
  k.box(0,2.104,-.061,1.976,.103,5.23,porcelain,'metal');
  k.box(0,1.543,2.524,1.781,.826,.051,0x284354,'glass');
  k.box(0,1.546,-2.636,1.72,.778,.055,0x284354,'glass');
  k.box(0,.303,2.644,1.945,.099,.156,iron,'metal');
  k.box(0,.463,2.688,.54,.182,.027,cream);
  for(const side of sides){
    k.box(side*.762,.713,2.691,.36,.19,.041,cream,'lit');
    k.box(side*.813,.655,-2.694,.205,.28,.051,red,'lit');
    k.box(side*1.049,1.39,2.108,.156,.272,.211,iron);
    for(let i=-2;i<=2;i++)k.box(side*.967,1.557,i*1.016-.064,.032,.797,.918,0x385565,'glass');
    k.at(side*1.001,0,0,side*Math.PI/2,()=>{
      type(k,'CITY LINE',0,.688,.012,1.931,.176,cream);
      for(const i of sides){
        disc(k,i*1.742,.34,.008,.341,.231,ebony,'plain',16);
        disc(k,i*1.742,.34,.13,.194,.028,0xa7b0b0,'metal',12);
        disc(k,i*1.742,.34,.149,.081,.017,iron,'metal',10);
      }
    });
  }
}

export function traffic(scene:THREE.Scene,mat:THREE.Material){
  const model=bake(minibus);
  const buses=sides.map(side=>{
    const mesh=new THREE.Mesh(model,mat);
    mesh.scale.setScalar(20);
    mesh.rotation.y=side>0?Math.PI:0;
    scene.add(mesh);
    return mesh;
  });
  return (time:number)=>{
    for(let i=0;i<2;i++) {
      const z=((time*(i?5.32:4.54)+(i?78:26))%84)-42;
      buses[i].position.set(i?-10.61:-13.59,-.156,i?-z:z);
    }
  };
}
