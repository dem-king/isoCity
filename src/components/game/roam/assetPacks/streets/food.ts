import type { Builder } from '../../realisticAssets/geometry';
import {
  type Sculpt, brass, cream, ebony, iron, oak, porcelain, red, sides, steel, wood,
  disc, line, orb, plate, turn, type,
} from './craft';

const honey=0xe6a24b, lemon=0xfcd041, crust=0xbf7438, berry=0xce3453, lettuce=0x75a44d;
const caramel=0x894627, coffee=0x43281f, rice=0xf5ebca, pink=0xf08eae, vanilla=0xffe6b2;
const flavors=[0x57cce0,0xffb742,0xed509b];

function wheel(k:Sculpt,x:number,z:number,r:number) {
  const rim=0x899398;
  disc(k,x,r,z,r,.067,ebony,'plain',16);
  disc(k,x,r,z+.032,r*.78,.018,rim,'metal',16);
  if(!k.near) return;
  disc(k,x,r,z+.043,r*.68,.008,iron);
  if(r>.18) for(let j=0;j<6;j++){
    const a=j*Math.PI/6, u=.7*r*Math.cos(a),v=.7*r*Math.sin(a);
    k.beam(x-u,r-v,z+.05,x+u,r+v,z+.05,.012,steel,'metal');
  }
  disc(k,x,r,z+.054,.033,.026,steel,'metal',8);
  disc(k,x,r,z+.069,.016,.009,ebony,'metal',6);
}

// Customer side is +Z. Appliances are placed in counter space (surface = 0).
function cart(c:number,title:string,stock:Builder,timber=false,trim=steel):Builder{
  return k=>{
    const skin=timber?'wood':'metal';
    k.box(0,.614,0,1.94,.628,.84,c,skin);
    if(k.near) {
      // Rolled edge, heat vent, latch and the fixed axle bracket.
      k.box(0,.329,.423,1.809,.018,.016,trim,skin);
      for(const s of sides) {
        k.box(.641,.369,s*.434,.081,.217,.051,iron,'metal');
        for(const y of [.387,.805]) disc(k,s*.919,y,.443,.011,.014,steel,'metal',6);
      }
      k.box(.981,.597,0,.022,.327,.614,trim,skin);
      k.box(.996,.592,0,.019,.283,.569,timber?c:iron,timber?'wood':'blind');
      k.box(1.017,.722,0,.059,.074,.093,iron,'metal');
      k.box(1.041,.722,0,.027,.039,.159,steel,'metal');
    }
    k.box(0,.958,0,2.035,.084,.945,trim,skin);
    k.box(0,.296,0,1.95,.055,.86,iron,'metal');
    for(const s of sides) {
      k.at(0,0,0,s===1?0:Math.PI,()=>{
        wheel(k,s*.641,.46,.274);
        if(k.near) {
          wheel(k,-s*.76,.325,.108);
          k.box(-s*.76,.197,.327,.055,.184,.078,iron,'metal');
          k.box(-s*.76,.121,.368,.048,.118,.023,steel,'metal',0,0,-s*.2);
        } else k.box(-s*.76,.141,.32,.115,.282,.088,iron);
      });
      if(!k.near) continue;
      k.box(s*.922,.62,.426,.04,.624,.026,trim,skin);
      k.box(s*.47,.636,-.426,.875,.484,.033,iron);
      k.box(s*.47,.636,-.447,.849,.458,.018,c,skin);
      k.box(s*.47,.79,-.47,.188,.025,.048,trim,'metal');
      k.box(1.047,.888,s*.315,.195,.04,.039,trim,'metal');
    }
    if(k.near) k.box(1.151,.888,0,.053,.05,.69,trim,skin);
    if(k.near) {
      k.box(.641,.274,0,.049,.049,.93,iron,'metal');
      k.box(0,.876,0,1.974,.028,.861,trim,skin);
      k.box(-.98,.61,0,.026,.325,.56,iron,'blind');
      for(const z of [-.26,.26]) k.box(-.999,.62,z,.018,.295,.015,steel,'metal');
      k.box(0,.927,.439,1.8,.019,.012,vanilla,'lit');
    }
    const ink=c===0xf6f2ec?0x365381:c===lemon?coffee:porcelain;
    if(title) {
      const rows=title.split('/');
      rows.forEach((v,i)=>type(k,v,-.113,.62+(.5*(rows.length-1)-i)*.22,.424,1.4,rows.length>1?.156:.214,ink));
    }
    k.at(0,1,0,0,()=>stock(k));
  };
}

function casework(k:Sculpt,x:number,w:number,h=.44,c=steel) {
  k.box(x,.018,0,w,.036,.75,iron,'metal');
  k.box(x,h,0,w-.066,.041,.56,c,'metal');
  for(const s of sides) {
    const u=x+s*(w/2-.022);
    k.beam(u,.02,.35,u,h,.233,.029,steel,'metal');
    k.box(u,h/2,-.25,.034,h,.035,steel,'metal');
    if(k.near) {
      k.box(u,h*.48,-.223,.012,h*.91,.032,0x93ced7,'glass');
      k.beam(u-s*.055,.045,.346,u-s*.055,h-.025,.242,.009,0xc0e5e9);
    }
  }
  k.box(x,.061,.347,w,.047,.021,0x87b4be,'metal');
  if(k.near) for(const s of sides) {
    const u=x+s*(w/2-.022);
    k.box(u,.031,.039,.034,.057,.615,steel,'metal');
    k.box(u,h-.011,0,.031,.029,.504,steel,'metal');
  }
  if(k.near) k.box(x,h-.046,.249,w-.03,.031,.017,0x8dbfcd,'glass');
}

function bottle(k:Sculpt,x:number,z:number,c:number,y=0){
  turn(k,x,y,z,[[0,.054],[.185,.054],[.213,.029],[.251,.011]],c,'plain',8);
  if(k.near) k.drum(x,y+.211,z,.067,.031,cream,'plain',.067,8);
}

function drink(k:Sculpt,x:number,z:number,c:number,h=.205){
  k.drum(x,h*.5,z,.11,h,c,'plain',.15,10);
  if(k.near) {
    k.drum(x,h,z,.16,.022,porcelain,'plain',.16,10);
    k.beam(x,h,z,x+.028,h+.114,z,.014,red);
  }
}

function coffeeBar(k:Sculpt,working=false){
  // Brewing heads face the barista on the -Z side. Leave the centre lane free.
  k.at(-.39,0,0,Math.PI,()=>{
    k.box(0,.245,-.04,.84,.49,.43,iron,'metal');
    k.box(0,.445,.024,.91,.244,.627,steel,'metal');
    k.box(0,.561,.024,.92,.032,.64,ebony,'metal');
    k.box(0,.045,.207,.89,.09,.439,steel,'metal');
    if(!k.near) return;
    k.box(0,.45,.344,.823,.157,.019,0x657277,'metal');
    for(const s of sides) {
      const x=s*.202;
      disc(k,x,.463,.363,.052,.022,iron,'metal');
      disc(k,x,.463,.38,.04,.013,cream);
      k.beam(x,.463,.391,x+s*.02,.49,.391,.008,red);
      disc(k,x+.082,.46,.364,.014,.025,s===1?lettuce:red,'lit',6);
      k.drum(x,.31,.25,.13,.06,ebony,'metal');
      k.drum(x,.257,.272,.04,.056,steel,'metal');
      k.beam(x,.305,.25,x+.13,.296,.392,.024,ebony);
      if(!working||s===1) {
        k.drum(x,.15,.286,.091,.115,porcelain,'plain',.14);
        k.drum(x,.209,.286,.115,.004,coffee);
        k.box(x+.074,.166,.286,.037,.045,.022,porcelain);
      }
      for(let i=0;i<3;i++) k.drum(x,.622+i*.031,-.04,.085,.092,porcelain,'plain',.122,8);
    }
  });
  // Keep the transfer lane between the group head and the card reader clear.
  k.at(working?.794:.55,0,working?-.165:0,Math.PI,()=>{
    turn(k,0,0,0,[[0,.18],[.055,.18],[.09,.12],[.285,.12],[.316,.088]],iron,'metal');
    k.drum(0,.426,0,.158,.22,coffee,'plain',.317);
    k.drum(0,.55,0,.343,.039,ebony,'metal');
    if(k.near){
      k.box(0,.236,.127,.097,.069,.112,steel,'metal');
      disc(k,0,.124,.135,.041,.04,ebony);
      k.drum(0,.43,0,.248,.021,brass,'metal',.26);
    }
  });
  if(!k.near) return;
  k.box(-.39,.433,.296,.764,.139,.032,0x385454,'metal');
  type(k,'ESPRESSO',-.39,.435,.317,.646,.069,cream);
  k.box(-.39,.169,.256,.699,.135,.016,steel,'blind');
  if(!working) drink(k,.249,.191,oak,.138);
  // Porcelain demitasse and steam relief on the front panel.
  k.at(-.12,-.404,.432,0,()=>{
    plate(k,[[-.093,-.061],[.093,-.061],[.173,.073],[-.173,.073]],0,.035,cream);
    k.box(0,-.077,0,.403,.024,.046,cream);
    line(k,[[.139,.053,0],[.22,.05,0],[.194,-.011,0],[.12,-.028,0]],.02,cream,'plain');
    for(const x of [-.049,.03]) line(k,[[x,.107,0],[x-.027,.151,0],[x,.196,0]],.014,cream,'plain');
  });
}

function gelato(k:Sculpt){
  casework(k,0,1.865,.45,porcelain);
  for(let i=0;i<4;i++) {
    const x=(i-1.5)*.436;
    k.box(x,.082,0,.423,.111,.52,steel,'metal');
    k.box(x,.139,0,.385,.034,.478,[0x97d7c6,vanilla,berry,caramel][i]);
    if(k.near) for(let j=-1;j<2;j++) {
      k.ball(x+j*.114,.154,0,.192,.119,.492,[0xaedac8,porcelain,pink,0xad6d49][i],'plain');
    }
  }
  if(!k.near) return;
  for(let i=0;i<3;i++){
    const x=-.674+i*.189;
    k.drum(x,.546,0,.132,.155,[coffee,berry,lemon][i],'plain',.132,9);
    k.drum(x,.631,0,.147,.027,steel,'metal',.147,9);
    k.drum(x,.55,0,.136,.053,cream,'plain',.136,9);
  }
  bottle(k,.541,0,lemon,.47);
  bottle(k,.746,0,red,.47);
  k.drum(-.648,-.396,.458,.018,.153,honey,'plain',.124,8);
  orb(k,-.648,-.291,.474,.14,.136,pink);
  type(k,'ICE CREAM',.018,-.36,.424,1.01,.176,0x415879);
  k.box(0,-.155,.427,1.79,.047,.021,blueIce);
}
const blueIce=0x5092c4;

function fryer(k:Sculpt,dog:boolean) {
  casework(k,-.458,.868,.42);
  k.box(.478,.117,0,.791,.234,.69,steel,'metal');
  k.box(.478,.236,0,.717,.021,.608,caramel);
  if(k.near) {
    for(let i=0;i<2;i++){
      k.beam(.333+.292*i,.241,-.213,.333+.292*i,.375,-.522,.027,iron,'metal');
      for(let j=0;j<4;j++) k.box(.22+i*.291+j*.067,.252,0,.015,.018,.543,steel,'metal');
    }
  }
  for(const x of [-.456,.478]){
    const y=x<0?.036:.247;
    if(dog) for(let j=-1;j<2;j++){
      k.box(x+j*.179,y+.068,.031,.131,.126,.36,crust,'plain',0,.08);
      if(k.near) {
        disc(k,x+j*.179,y+.067,.215,.064,.041,honey,'plain',9);
        k.box(x+j*.179,y+.075,-.226,.016,.016,.241,oak);
        for(let i=0;i<4;i++) k.box(x+j*.179,y+.143-i*.006,.141-i*.077,.122,.014,.019,lemon,'plain',i%2?.43:-.43);
      }
    } else for(let j=0;j<(k.near?19:5);j++){
      k.box(x+(j%5-2)*.105,y+.024+Math.floor(j/5)*.026,(j%3-1)*.105,.056,.055,.274,j%3?0xffbe41:lemon,'plain',j*2,.022*j% .22);
    }
  }
  if(!k.near) return;
  if(dog) {
    k.beam(-.336,-.23,.439,.09,-.516,.439,.033,oak,'wood');
    k.box(-.15,-.356,.469,.403,.135,.092,crust,'plain',0,0,-.59);
    for(let i=0;i<5;i++) k.box(-.274+i*.058,-.272-i*.039,.523,.024,.1,.015,lemon,'plain',0,0,.54);
  } else {
    for(let j=-2;j<=2;j++) k.box(-.11+j*.047,-.297,.448,.04,.204,.038,lemon,'plain',0,0,-j*.127);
    plate(k,[[-.199,-.55],[-.021,-.55],[.028,-.341],[-.248,-.341]],.479,.064,red);
  }
}

function confection(k:Sculpt,candy:boolean) {
  if(candy) {
    casework(k,0,1.78,.51,pink);
    for(let j=0;j<6;j++){
      const x=(j-2.5)*.27, shade=[lemon,0x96cadb,berry,lettuce,pink,0x9884ca][j];
      k.box(x,.134,0,.252,.198,.543,shade);
      if(k.near) for(let i=-1;i<=1;i++) {
        k.ball(x+.046*(i%2),.265,i*.135,.157,.156,.156,shade,'plain');
        k.box(x,.178,.277,.138,.047,.012,vanilla);
      }
    }
  } else {
    k.drum(.46,.104,0,.485,.208,berry,'metal');
    turn(k,.46,.208,0,[[0,.227],[.098,.305],[.15,.314]],steel,'metal');
    k.drum(.46,.359,0,.561,.009,iron,'metal');
    k.drum(.46,.372,0,.135,.044,steel,'metal');
    for(let i=0;i<2;i++){
      const x=-.644+i*.355,c=i?0x8bc4e9:0xf9b2cf;
      k.drum(x,.17,0,.022,.34,oak,'wood',.022,6);
      orb(k,x,.45,0,.316,.422,c);
      if(k.near) {
        for(let j=0;j<6;j++) k.ball(x+.084*Math.sin(j),.345+j*.046,.081*Math.cos(j),.175,.2,.17,c,'plain');
        k.drum(x,.024,0,.092,.048,steel,'metal',.092,8);
      }
    }
    if(k.near) disc(k,.46,.114,.247,.043,.039,ebony);
  }
}

function blender(k:Sculpt,slush:boolean) {
  if(slush) {
    for(let i=0;i<3;i++){
      const x=(i-1)*.555;
      k.box(x,.17,-.017,.443,.34,.567,steel,'metal');
      k.drum(x,.548,-.029,.337,.42,flavors[i],'plain',.398);
      k.drum(x,.784,-.029,.415,.053,iron,'metal');
      if(!k.near) continue;
      k.drum(x,.812,-.029,.361,.024,steel,'metal');
      k.box(x,.15,.27,.39,.244,.012,iron,'blind');
      k.box(x,.04,.335,.268,.044,.166,steel,'metal');
      k.box(x,.442,.238,.084,.112,.241,iron,'metal');
      k.box(x,.522,.334,.093,.132,.033,flavors[i]);
      k.drum(x,.366,.331,.056,.073,steel,'metal',.056,7);
    }
  } else {
    casework(k,-.548,.749,.481,lettuce);
    for(let i=0;i<3;i++) drink(k,-.757+.206*i,.022,flavors[i],.267);
    k.box(.108,.013,0,.444,.026,.516,steel,'metal');
    k.box(.108,.028,0,.396,.013,.454,iron,'metal');
    line(k,[[.108,.025,-.224],[.108,.233,-.224],[.108,.233,-.109],[.108,.191,-.109]],.033,steel);
    drink(k,.542,.179,berry,.27);
    drink(k,.767,-.092,honey,.31);
    if(k.near) for(let i=0;i<2;i++) bottle(k,-.694+.173*i,0,i?crust:honey,.501);
  }
}

function taco(k:Sculpt,x:number,y:number,z:number){
  k.at(x,y,z,Math.PI*.22,()=>{
    for(const s of sides) {
      const a=s*.069;
      k.box(a,.084,0,.033,.183,.284,honey,'plain',0,0,-s*.174);
      if(k.near) k.ball(a,.151,0,.047,.165,.306,lemon,'plain');
    }
    k.box(0,.098,0,.119,.182,.266,caramel);
    if(k.near) for(let j=0;j<4;j++){
      k.ball(.008,.193,j*.064-.1,.139,.093,.092,lettuce);
      k.ball(.036*(j%2?1:-1),.213,j*.064-.1,.057,.044,.058,j%2?red:cream,'plain');
    }
  });
}

function sushi(k:Sculpt,x:number,y:number,z:number,maki:boolean) {
  if(maki){
    k.drum(x,y+.051,z,.158,.102,0x263531,'plain',.158,9);
    if(k.near) {
      k.drum(x,y+.104,z,.118,.008,rice,'plain',.118,9);
      k.box(x,y+.11,z,.062,.009,.052,0xf67a4b);
    }
  } else {
    k.box(x,y+.038,z,.13,.076,.212,rice);
    k.box(x,y+.092,z,.146,.039,.249,0xff8653);
    if(k.near) for(let i=0;i<3;i++) k.box(x,y+.113,z-.076+.073*i,.14,.006,.014,cream,'plain',-.288);
  }
}

function lunch(k:Sculpt,rolls:boolean) {
  casework(k,-.451,.859,.401);
  k.box(.466,.026,0,.778,.052,.658,oak,'wood');
  for(const x of [-.451,.466]){
    if(rolls) for(let i=-1;i<2;i++) for(const s of sides) sushi(k,x+i*.222,x<0?.036:.052,s*.143,s===1);
    else for(const s of sides) taco(k,x+s*.167,x<0?.036:.052,s*.053);
  }
  if(!k.near) return;
  if(rolls) {
    for(const s of sides) k.box(.458,.06,.298+s*.014,.615,.016,.018,cream,'wood');
    k.box(0,-.191,.427,1.79,.039,.022,red);
  } else {
    const points:[number,number][]=[];
    for(let i=0;i<11;i++) points.push([-.1+.268*Math.cos(i*Math.PI/10),-.481+.243*Math.sin(i*Math.PI/10)]);
    plate(k,points,.46,.046,honey);
    for(let i=-2;i<=2;i++) disc(k,-.099+i*.094,-.264-i*i*.032,.45,.048,.045,i%2?lettuce:red,'plain',7);
  }
}

function gyro(k:Sculpt){
  k.box(-.55,.392,-.222,.531,.784,.074,iron,'metal');
  k.box(-.55,.766,0,.559,.067,.531,steel,'metal');
  k.box(-.55,.026,0,.521,.048,.569,iron,'metal');
  k.drum(-.55,.386,.033,.036,.724,steel,'metal',.036,7);
  k.drum(-.55,.401,.033,.194,.523,caramel,'plain',.345);
  if(k.near){
    for(let i=0;i<7;i++) k.drum(-.55,.186+i*.07,.033,.219+i*.021,.036,crust,'plain',.231+i*.021,9);
    for(const s of sides) k.box(-.55+s*.207,.39,-.175,.033,.61,.038,0xff6d21,'lit');
    k.box(.117,.017,0,.48,.034,.518,oak,'wood');
    k.box(.145,.097,0,.177,.149,.397,cream,'plain',.378);
    bottle(k,.602,0,red);
    bottle(k,.773,0,lemon);
  }
}

type Dessert='churro'|'funnel'|'waffle'|'crepe'|'dough';
function dessert(kind:Dessert):Builder{
  return k=>{
    const churro=kind==='churro',crepe=kind==='crepe';
    casework(k,-.476,.863,crepe?.562:.389,crepe?honey:steel);
    for(const x of [-.476,.453]){
      if(churro){
        if(x>0) {
          k.drum(x,.117,0,.21,.234,porcelain,'plain',.296,6);
          k.drum(x,.21,0,.297,.029,red,'plain',.302,6);
        }
        for(let i=-2;i<=2;i++) {
          const u=x+i*.075;
          if(x<0) k.box(u,.079,0,.058,.061,.455,crust);
          else k.beam(x+i*.036,.139,0,u,.506+(i%2)*.054,.05*Math.cos(i),.059,i%2?crust:honey,'plain');
        }
        continue;
      }
      k.drum(x,x<0?.059:.041,0,.531,x<0?.046:.082,porcelain);
      if(kind==='waffle') {
        for(let i=0;i<3;i++) {
          k.box(x,.111+i*.063,0,.369,.06,.36,[honey,crust,honey][i],'plain',(.08-i*.04));
        }
        if(k.near) for(let i=-2;i<=2;i++){
          k.box(x+i*.077,.277,0,.019,.027,.354,lemon);
          k.box(x,.277,i*.073,.36,.027,.019,lemon);
        }
      } else if(crepe){
        plate(k,[[x-.055,.082],[x+.204,.355],[x+.115,.394],[x-.15,.37],[x-.226,.303]],.021,.151,vanilla);
        if(k.near) for(let i=0;i<3;i++) k.ball(x-.117+i*.084,.379,.052,.098,.066,.094,i===1?cream:berry,'plain');
      } else if(kind==='funnel') {
        k.drum(x,.11,0,.408,.065,honey);
        if(k.near) for(let i=0;i<17;i++) {
          const a=i*.834, r=.213-i*.011;
          k.beam(x+r*Math.sin(a),.154+i*.003,r*Math.cos(a),
            x+(r-.011)*Math.sin(a+.834),.157+i*.003,(r-.011)*Math.cos(a+.834),.039,i%2?cream:vanilla,'plain');
        }
      } else {
        for(let j=-1;j<2;j++) {
          k.ball(x+j*.106,.16,j*.035,.237,.174,.259,honey,'plain');
          if(k.near) k.ball(x+j*.105,.213,j*.047,.138,.067,.156,vanilla,'plain');
        }
      }
    }
    if(kind==='funnel') drink(k,.097,.192,porcelain,.162);
  };
}

function burger(k:Sculpt,x:number,y:number,z:number,r:number){
  k.drum(x,y+.18*r,z,1.84*r,.36*r,honey);
  k.drum(x,y+.49*r,z,2*r,.286*r,coffee);
  k.box(x,y+.67*r,z,1.65*r,.079*r,1.64*r,lemon,'plain',.55);
  k.drum(x,y+.808*r,z,1.87*r,.216*r,red);
  k.drum(x,y+.95*r,z,2.1*r,.139*r,lettuce);
  turn(k,x,y+r,z,[[0,r],[.246*r,.943*r],[.52*r,.66*r],[.591*r,.319*r]],honey,'plain');
  if(k.near) for(let i=0;i<7;i++) k.ball(x+Math.sin(i*2.39)*r*.493,y+r*1.548, z+Math.cos(i*2.39)*r*.478,.174*r,.067*r,.081*r,cream,'plain');
}

function booth(flavor:'burger'|'lemon'|'tropical',working=false):Builder {
  const juice=flavor==='lemon', island=flavor==='tropical';
  const w=island?3.15:2.31, d=island?1.99:.825, trim=juice?0xebbd5f:wood;
  return k=>{
    k.box(0,.48,d/2-.374,w,.96,.742,juice?0xf6d567:island?0xb89446:0xa16a43,'wood');
    k.box(0,.995,d/2-.374,w+.206,.091,.922,juice?0xf6da94:oak,'wood');
    k.box(0,.08,d/2-.374,w+.039,.114,.769,trim,'wood');
    for(const s of sides) {
      k.box(s*(w/2-.079),.505,island?d/2-.744:d-.868,.091,.877,.052,trim,'wood');
      if(!island) {
        k.box(s*(w/2-.082),1.586,.004,.119,1.156,.125,trim,'wood');
      } else {
        k.box(s*(w/2-.169),.486,-.399,.324,.972,1.23,wood,'wood');
        k.box(s*(w/2-.17),.994,-.399,.438,.098,1.231,oak,'wood');
        for(const v of sides) {
          k.drum(s*(w/2-.157),1.134,v*.832,.228,2.268,wood,'wood');
          if(k.near) for(const h of [.178,.838,1.189,2.041]) k.drum(s*(w/2-.157),h,v*.832,.248,.082,brass,'wood');
        }
      }
    }
    if(island) {
      k.box(0,2.238,0,w+.341,.104,d+.414,wood,'wood');
      k.roof(0,2.26,0,w+.657,.89,d+.69,0xb47c39,'wood');
      k.roof(0,2.607,0,w+.009,.593,d-.021,0xd4a04a,'wood');
      if(k.near){
        for(const s of sides) for(let i=-16;i<=16;i++) {
          const x=i*.112, v=Math.min(1,(1.89-Math.abs(x))/.36);
          k.beam(x,2.221+.029*Math.cos(i*4),s*1.363,x-Math.sign(x)*.04,2.243+.298*v,s*(1.343-.44*v),
            .074,i%2?0xd89d4c:0xe6b762,'wood');
        }
        for(let j=-9;j<=9;j++) k.drum(j*.158,.522,.983,.125,.827,j%2?oak:0xa17d37,'wood',.125,7);
        disc(k,0,.518,1.062,.319,.082,wood,'wood');
        type(k,'TIKI',0,.509,1.105,.513,.145,cream);
        for(let i=-1;i<2;i++) k.at(i*.435-(working?.593:0),1.041,.701,0,()=>drink(k,0,0,flavors[i+1]));
        k.at(working?1.054:-.983,1.041,.616,0,()=>{
          orb(k,0,.177,0,.293,.375,honey);
          for(let j=0;j<6;j++) k.beam(0,.324,0,Math.sin(j)*.098,.524,.105*Math.cos(j),.046,lettuce,'leaf');
        });
      }
    } else if(juice){
      k.box(0,2.148,.097,w+.11,.496,.121,lemon,'wood');
      type(k,'LEMONADE',0,2.155,.162,w-.137,.296,0x536e25);
      type(k,'LEMONADE',0,.61,d/2+.002,1.949,.239,0x627633);
      type(k,'STAND',0,.309,d/2+.002,1.6,.217,0x617334);
      turn(k,-.437,1.041,.08,[[0,.133],[.094,.203],[.291,.181],[.422,.139],[.481,.166]],lemon,'plain');
      k.drum(-.437,1.526,.08,.352,.026,porcelain);
      if(k.near) {
        line(k,[[-.298,1.419,.08],[-.166,1.391,.08],[-.166,1.243,.08],[-.281,1.197,.08]],.036,cream);
        if(!working) k.at(.456,1.041,0,0,()=>drink(k,0,.098,lemon));
        for(let i=0;i<3;i++) orb(k,(working?-.94:.015)+i*.105,1.092,.194,.11,.102,lemon);
      }
    } else {
      k.box(0,2.185,0,w+.211,.144,1.036,oak,'wood');
      for(const s of sides){
        k.box(0,2.233,s*.516,w+.245,.41,.098,wood,'wood');
        k.box(s*(w/2+.047),2.233,0,.102,.41,.948,wood,'wood');
      }
      burger(k,0,1.989,.658,.286);
      burger(k,0,.284,.499,.239);
      if(k.near){
        k.at(0,1.041,0,0,()=>{
          bottle(k,-.79,.243,lemon);
          bottle(k,-.633,.239,red);
          k.box(.399,.037,0,.868,.074,.604,iron,'metal');
          for(const s of sides) burger(k,.411+s*.176,.074,0,.137);
        });
      }
    }
  };
}

// Variants with the moving drink removed. No second cart mesh or duplicate appliances.
export const staffedFood = {
  food_coffee:cart(0x865437,'',k=>coffeeBar(k,true),true,0x996340),
  food_lemonade:booth('lemon',true),
  food_tropical:booth('tropical',true),
  food_slush:cart(0x318abe,'SLUSHIE',k=>k.at(0,0,0,Math.PI,()=>blender(k,true))),
} satisfies Record<string,Builder>;

export const food = {
  food_coffee:cart(0x865437,'',coffeeBar,true,0x996340),
  food_icecream:cart(0xf6f2ec,'',gelato),
  food_taco:cart(lemon,'',k=>lunch(k,false)),
  food_sushi:cart(0x2d3033,'SUSHI',k=>lunch(k,true)),
  food_lemonade:booth('lemon'),
  food_tropical:booth('tropical'),
  food_burger:booth('burger'),
  food_fries:cart(0x414244,'',k=>fryer(k,false)),
  food_corn_dog:cart(0xb7b9b8,'',k=>fryer(k,true)),
  food_cotton_candy:cart(0xd97aa0,'COTTON/CANDY',k=>confection(k,false)),
  food_churros:cart(0x985732,'CHURRO',dessert('churro'),true),
  food_funnel_cake:cart(0xb57b37,'FUNNEL/CAKE',dessert('funnel')),
  food_smoothie:cart(0x807e54,'SMOOTHIE/CART',k=>blender(k,false)),
  food_slush:cart(0x318abe,'SLUSHIE',k=>blender(k,true)),
  food_fried_dough:cart(0xad7542,'FRIED/DOUGH',dessert('dough')),
  food_candy:cart(0xe887b5,'ASSORTED/CANDY',k=>confection(k,true)),
  food_gyro:cart(0x78492d,'GYRO',gyro,true),
  food_crepe:cart(0xe18c8b,'CREPE',dessert('crepe')),
  food_waffle:cart(0xc78b4b,'WAFFLE',dessert('waffle'),true),
} satisfies Record<string,Builder>;
