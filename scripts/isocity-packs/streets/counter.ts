import * as THREE from 'three';
import { bake, type Builder } from '@/components/game/roam/realisticAssets/geometry';
import { designs } from '@/components/game/roam/assetPacks/streets';
import { type Position, type Service } from '@/components/game/roam/assetPacks/streets/service';
import { brass, cream, ebony, iron, mint, oak, orb, porcelain, red, sides, steel, teal, turn, type } from '@/components/game/roam/assetPacks/streets/craft';
import { easel, signage } from './board';
import { servicePose, shift } from './action';

type Frame=ReturnType<typeof servicePose>;
export const selection=(id:string)=>designs.find(d=>d.type===id)!;

function product(s:Service,flavor:number):Builder {
  const {kind}=s.menu;
  const color=flavor?0xe67087:0xe9aa31;
  return k=>{
    if(kind==='ticket'){
      k.box(0,.015,0,.148,.026,.097,porcelain);
      k.box(.042,.03,0,.031,.009,.096,flavor?brass:red);
      for(let j=0;j<5;j++) k.box(-.051+.012*j,.031,0,.006,.008,.072,iron);
    } else if(kind==='coffee'){
      turn(k,0,0,0,[[0,.029],[.073,.04],[.079,.042],[.079,.037],[.005,.026]],porcelain,'plain',18);
      k.drum(0,.003,0,.053,.006,porcelain,'plain',.053,16);
      k.drum(0,.038,0,.067,.032,flavor?0x924939:teal,'plain',.077,16);
      k.drum(0,.061,0,.079,.005,brass,'metal',.079,16);
    } else if(kind==='cold'){
      const paint=s.station==='food_lemonade'?(flavor?0xb7d969:0xf8d34d)
        :s.station==='food_slush'?(flavor?0xf78e7c:0x65c5ef)
        :s.station==='food_tropical'?(flavor?0xadd990:0xe9c82e):color;
      k.drum(0,.081,0,.086,.162,paint,'plain',.117,12);
      k.drum(0,.169,0,.126,.019,porcelain,'plain',.12,12);
      k.drum(0,.08,0,.106,.05,teal,'plain',.112,12);
      k.beam(0,.167,0,.035,.272,.016,.011,flavor?red:mint);
    } else if(kind==='cone'){
      k.drum(0,.085,0,.022,.17,oak,'plain',.114,10);
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4;
        for(const i of sides)k.beam(.017*Math.sin(a),.019,.017*Math.cos(a),
          .058*Math.sin(a+i*.51),.17,.058*Math.cos(a+i*.51),.004,brass,'plain');
      }
      k.drum(0,.111,0,.093,.067,cream,'plain',.113,10);
      orb(k,0,.185,0,.146,.14,flavor?0xf78eac:porcelain);
      orb(k,-.008,.245,0,.101,.081,flavor?0xe57191:cream);
    } else if(kind==='floss'){
      k.drum(0,.132,0,.016,.264,oak,'wood',.016,6);
      orb(k,0,.264,0,.186,.281,flavor?0x90d6f9:0xec97c5);
    } else if(kind==='box'){
      // Open kraft trays show what was ordered from across the counter.
      k.box(0,.01,0,.216,.02,.168,oak,'wood');
      for(const side of sides){
        k.box(0,.026,side*.084,.218,.048,.009,cream,'plain',0,side*.098);
        k.box(side*.109,.026,0,.009,.048,.176,cream,'plain',0,0,-side*.098);
      }
      if(s.station==='food_burger'){
        k.drum(0,.034,0,.146,.028,0xcd7827);
        k.drum(0,.059,0,.151,.025,0x522714);
        if(flavor)k.box(0,.074,0,.133,.008,.127,0xffbb27,'plain',.352);
        k.drum(0,.086,0,.135,.017,red);
        k.drum(0,.097,0,.156,.013,0x7d9835);
        turn(k,0,.101,0,[[0,.074],[.022,.071],[.039,.048],[.044,.023]],0xe69d47,'plain');
        for(let j=0;j<8;j++)k.ball(.039*Math.sin(j*2.4),.142,.035*Math.cos(j*2.4),.012,.006,.007,cream,'plain');
      }else if(s.station==='food_sushi'){
        for(let i=-1;i<=1;i++)for(const side of sides){
          const x=i*.061,z=side*.035;
          if(flavor){
            k.drum(x,.046,z,.055,.049,0x1d3430);
            k.drum(x,.072,z,.043,.005,porcelain);
            k.box(x,.076,z,.019,.004,.015,0xff8041);
          }else{
            k.box(x,.04,z,.044,.036,.059,porcelain);
            k.box(x,.067,z,.051,.019,.064,0xf98051);
            k.box(x,.079,z,.048,.005,.006,cream,'plain',.245);
          }
        }
      }else{
        const waffle=s.station==='food_waffle';
        k.box(0,.039,0,.183,.031,.134,0xc17b35);
        for(let i=-3;i<=3;i++){
          k.box(.025*i,.064,0,.007,.018,.134,waffle?0xe4a542:porcelain);
          k.box(0,.066,.019*i,.183,.017,.007,waffle?0xe4a542:cream);
        }
        for(const side of sides)orb(k,side*.045,.082,.012,.043,.036,flavor?(waffle?porcelain:red):brass);
      }
    } else {
      k.box(0,.064,0,.131,.128,.097,kind==='bag'?oak:red,'plain');
      k.box(0,.079,0,.138,.041,.104,cream);
      k.box(0,.125,0,.139,.014,.101,flavor?teal:red);
      if(kind==='fries')for(let j=0;j<7;j++){
        const stick=s.station==='food_churros';
        k.beam(.017*(j-3),.117,0,.023*(j-3),.241+.033*Math.sin(j),j%2?.023:-.023,stick?.023:.015,stick?0xbb702c:0xf1b545,'plain');
      }else if(s.station==='food_corn_dog'){
        for(const side of sides)orb(k,side*.028,.155,0,.055,.182,0xd78e33);
        for(let i=0;i<5;i++)k.box(0,.153+i*.014,.029,.094,.007,.008,flavor?brass:red,'plain',0,0,i%2?.135:-.135);
      }else if(s.station==='food_gyro'||s.station==='food_taco'||s.station==='food_crepe'){
        k.drum(0,.144,0,.081,.099,0xffd998,'plain',.103);
        for(let j=0;j<7;j++)k.ball(.034*Math.sin(j*2.4),.193,.031*Math.cos(j*2.4),.032,.04,.034,j%2?red:flavor?cream:0x75a34a,'plain');
      }else{
        k.box(0,.158,0,.13,.06,.081,oak);
        k.box(0,.193,0,.127,.013,.043,cream);
        k.box(0,.167,.044,.026,.057,.013,flavor?teal:red);
      }
    }
  };
}

function station(s:Service):Builder {
  const id=s.station;
  const draw=selection(id).draw;
  return k=>{
    easel(k,s);
    if(id==='kiosk_ticket'){
      k.at(0,0,0,-Math.PI/8,()=>draw(k));
      return;
    }
    draw(k);
    if(id==='food_coffee'){
      // Slotted drip tray, steam valve, gooseneck wand and a spare steel jug.
      for(let j=0;j<20;j++){
        const u=-.78+j*.041;
        k.box(u,1.091,-.298,.009,.002,.215,iron,'metal');
      }
      for(const sign of sides){
        const u=-.39+sign*.202;
        for(let j=-2;j<=2;j++){
          const a=j*.677;
          k.beam(u-.034*Math.sin(a),1.463+.034*Math.cos(a),-.388,
            u-.027*Math.sin(a),1.463+.027*Math.cos(a),-.388,.003,iron);
        }
        k.box(u,1.375,-.361,.116,.018,.012,iron);
        k.box(u,1.375,-.369,.066,.007,.006,0xbfd982,'lit');
      }
      k.beam(-.767,1.364,-.269,-.802,1.325,-.386,.025,steel,'metal');
      k.beam(-.802,1.325,-.386,-.894,1.093,-.353,.016,steel,'metal');
      k.drum(-.8,1.331,-.383,.049,.04,iron,'metal');
      turn(k,-.909,1,-.324,[[0,.054],[.113,.047],[.12,.05],[.118,.044],[.011,.047]],steel,'metal',16);
      k.box(-.966,1.071,-.326,.048,.011,.021,steel,'metal');
      k.box(-.987,1.041,-.326,.012,.06,.021,steel,'metal');
      for(const side of sides){
        k.box(-.39,1.583,side*.244,.81,.012,.013,steel,'metal');
        for(const v of [-.181,.181])k.box(-.39+side*.411,1.597,v,.011,.043,.012,steel,'metal');
        k.box(-.39+side*.411,1.617,0,.012,.014,.366,steel,'metal');
      }
      k.box(-.39,1.18,.282,.671,.115,.011,iron,'blind');
      k.box(.724,1.013,.406,.328,.026,.087,0x834422,'wood');
      for(let j=0;j<12;j++) k.box(.635+j*.016,1.061,.406,.008,.087+.016*Math.sin(j),.017,oak,'wood',0,0,.05);
      k.box(1.026,.509,0,.052,.273,.482,0x203f38);
      k.at(1.053,.509,0,Math.PI/2,()=>{
        type(k,'COFFEE',0,.038,.001,.429,.083,cream);
        type(k,'BAR',0,-.061,.001,.232,.057,brass);
      });
    }

  };
}

export function workstation(scene:THREE.Scene,s:Service,material:THREE.Material){
  const group=new THREE.Group();
  scene.add(group);
  const baked=(draw:Builder)=>{
    const mesh=new THREE.Mesh(bake(draw),material);
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.scale.setScalar(20);
    group.add(mesh);
    return mesh;
  };
  const initial=servicePose(s);
  baked(station(s));
  const signs=typeof document==='undefined'?null:signage(group,s,selection(s.station).label);
  const parcels=[0,1].map(flavor=>baked(product(s,flavor)));
  const carry=parcels.map(parcel=>parcel.clone());
  group.add(...carry);
  const phone=baked(k=>{
    k.box(0,0,0,.086,.014,.158,ebony,'metal',0,-.27);
    k.box(0,.008,0,.075,.006,.148,0x449792,'lit',0,-.27);
    k.box(0,.016,.017,.041,.008,.049,porcelain,'lit',0,-.27);
  });
  const lamp=baked(k=>k.box(0,0,0,.054,.018,.02,0x72ff9d,'lit'));
  lamp.position.set(...shift(initial.cashier,0,-.045,.089));
  if(s.menu.kind==='ticket')lamp.position.set(...shift(initial.cashier,0,.002,.061));
  // Only the top surface of the espresso is visible inside the opaque cup.
  const liquid=new THREE.Mesh(new THREE.CylinderGeometry(1,1,.003,18),new THREE.MeshStandardMaterial({color:0xc78643}));
  const carryLiquid=liquid.clone();
  const stream=new THREE.Mesh(new THREE.CylinderGeometry(.004,.003,1,7),new THREE.MeshStandardMaterial({color:0x682f17}));
  const steamMat=new THREE.MeshBasicMaterial({color:0xfff7f0,transparent:true,opacity:.22,depthWrite:false});
  const wisps=new THREE.InstancedMesh(new THREE.SphereGeometry(1,6,4),steamMat,10);
  wisps.frustumCulled=false;
  group.add(liquid,carryLiquid,stream,wisps);
  function dose(mesh:typeof liquid,p:Position,ml:number){
    // Invert the volume of the tapered interior to obtain surface radius and height.
    const slope=.011/.074;
    const radius=Math.cbrt(.026**3+3*slope*ml*1e-6/Math.PI);
    const h=.005+(radius-.026)/slope;
    mesh.scale.set(radius+.0006,1,radius+.0006);
    mesh.position.set(p[0],p[1]+h,p[2]);
    return h;
  }
  const m=new THREE.Matrix4();
  const utensil=baked(k=>{
    if(s.station==='food_burger'||s.station==='food_funnel_cake'||s.station==='food_waffle'){
      k.beam(0,0,0,0,-.088,.106,.021,0x70381c,'wood');
      k.box(0,-.089,.154,.105,.009,.11,steel,'metal');
    }else if(s.station==='food_fries'||s.station==='food_corn_dog'||s.station==='food_churros'){
      for(const side of sides){
        k.beam(0,0,0,side*.022,-.097,.125,.014,steel,'metal');
        k.box(side*.022,-.101,.132,.011,.029,.044,iron,'metal');
      }
    }else{
      k.beam(0,0,0,0,-.087,.119,.018,steel,'metal');
      k.drum(0,-.086,.118,.074,.016,steel,'metal',.064,8);
    }
  });
  return {
    update(a:Frame,departed?:{position:Position;flavor:number;tilt:number}){
      signs?.update();
      phone.visible=a.pay>.017;
      phone.position.set(...a.tap);
      lamp.visible=s.phase==='payment'&&s.progress>.36||s.phase==='recipe';
      const coffee=s.menu.kind==='coffee';
      const made=a.prep>=.528||coffee;
      for(const [i,parcel] of parcels.entries()){
        const current=i===s.flavor;
        carry[i].visible=departed?.flavor===i;
        if(departed) {
          carry[i].position.set(...departed.position);
          carry[i].rotation.z=departed.tilt;
        }
        parcel.visible=current&&made;
        if(!parcel.visible) continue;
        parcel.position.set(...a.item);

      }
      const [x,y,z]=a.item;
      liquid.visible=a.volume>0;
      const h=liquid.visible?dose(liquid,a.item,a.volume):0;
      carryLiquid.visible=coffee&&!!departed;
      if(coffee&&departed){
        const level=dose(carryLiquid,departed.position,departed.flavor?60:30);
        carryLiquid.position.x-=level*Math.sin(departed.tilt);
        carryLiquid.rotation.z=departed.tilt;
      }
      stream.visible=coffee&&a.filling;
      stream.scale.y=.14-h;
      stream.position.set(x,y+h+(.14-h)/2,z+.014);
      wisps.visible=coffee&&a.volume>6&&a.pass<.7;
      if(wisps.visible){
        for(let i=0;i<10;i++){
          const t=(s.clock*1.14+i/10)%1;
          const size=.004+.009*Math.sin(t*Math.PI);
          m.makeScale(size,size*1.87,size).setPosition(x+.016*Math.sin(i+3*t),y+.077+t*.119,z+.013*Math.cos(t*9+i));
          wisps.setMatrixAt(i,m);
        }
        wisps.instanceMatrix.needsUpdate=true;
      }
      utensil.visible=['food_icecream','food_candy','food_fries','food_funnel_cake','food_corn_dog','food_burger','food_waffle','food_churros'].includes(s.station)
        &&s.phase==='preparing'&&s.progress>.23&&s.progress<.508;
      utensil.position.set(...a.staff.right!.at);
    },
    dispose(){
      signs?.dispose();
      group.removeFromParent();
      group.remove(...carry,carryLiquid);
      for(const mesh of group.children) if(mesh instanceof THREE.Mesh) mesh.geometry.dispose();
      wisps.dispose();
      steamMat.dispose();
      liquid.material.dispose();
      stream.material.dispose();
    },
  };
}
