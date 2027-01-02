import type { Builder } from '../../realisticAssets/geometry';
import {
  type Sculpt, bear, blue, brass, cream, curl, disc, ebony, iron, line, oak, orb, plate, porcelain,
  red, sides, steel, tau, turn, type, wood,
} from './craft';

const forge=0x343333, pewter=0x626562, warm=0xffdb88, stone=0xcdbca1, ivory=0xe6dabe;
const bark=0x77452c, sage=0x5d923f, moss=0x37603a;

function slats(style:'wood'|'steel'|'lace'):Builder {
  const ornate=style==='lace', painted=style!=='wood', c=style==='steel'?pewter:forge;
  return k=>{
    const tint=painted?c:0xb4723e,skin=painted?'metal':'wood';
    const n=k.near?(ornate?10:5):1;
    for(let i=0;i<n;i++) k.box(0,.448,(i+.5)*.49/n-.245,1.926,.039,.49/n*(ornate?.57:.892),tint,skin);
    if(!ornate) {
      const rows=k.near?4:1;
      for(let i=0;i<rows;i++){
        const dy=(i+.5)*.384/rows;
        k.box(0,.517+dy,-.234-.182*dy,1.903,.342/rows,.037,tint,skin,0,-.179);
      }
    } else {
      k.box(0,.54,-.22,1.876,.032,.033,c,'metal');
      k.box(0,.889,-.283,1.885,.036,.035,c,'metal');
      if(k.near) {
        for(let i=-5;i<=5;i++){
          const x=.148*i;
          k.beam(x,.542,-.224,x,.896,-.284,.014,c,'metal');
          curl(k,x,.725,-.252,.137,i%2?1:-1,.016,c);
        }
        for(const s of sides) {
          line(k,[[0,1.047,-.298],[s*.21,1.023,-.291],[s*.5,.92,-.29],[s*.76,.887,-.284]],.033,c);
          curl(k,s*.123,.942,-.291,.066,s,.021,c);
          for(let i=0;i<18;i++) k.box(s*(.021+i*.046),.431,0,.013,.024,.493,c,'metal');
        }
      } else for(let j=-3;j<=3;j++) k.box(j*.243,.712,-.252,.028,.368,.032,c,'metal',0,-.181);
    }
    for(const s of sides) {
      const x=.866*s;
      for(const v of sides){
        const z=v*.212;
        k.beam(x,k.near?.021:.004,z,x,.407,v*.151,.049,c,'metal');
        if(k.near) {
          k.box(x,.018,z,.097,.036,.089,c,'metal');
          if(style!=='steel') curl(k,x-s*.074,.277,v*.173,.086,-s,.022,c);
        }
      }
      k.box(x,.405,0,.073,.06,.529,c,'metal');
      k.beam(x,.408,-.231,x,.948,-.332,.046,c,'metal');
      line(k,[[x,.697,-.28],[x,.68,.085],[x,.65,.182],[x,.585,.215],[x,.446,.173]],.04,c);
      if(!k.near) continue;
      orb(k,x,.94,-.331,.072,.089,c,'metal');
      if(style!=='steel') k.at(x,.591,.084,-s*Math.PI/2,()=>curl(k,0,0,0,.082,s,.022,c));
      for(let j=0;j<4&&!ornate;j++) {
        disc(k,x,.565+j*.096,-.202-j*.017,.011,.036,pewter,'metal',6);
      }
    }
  };
}

function concreteBench(k:Sculpt){
  const c=0xbebdb8;
  plate(k,[[-1.02,.37],[1.02,.37],[1.02,.428],[.973,.47],[-.973,.47],[-1.02,.428]],0,.481,c,'concrete');
  for(const s of sides){
    k.box(s*.946,.185,0,.148,.37,.481,c,'concrete');
    if(k.near) {
      k.box(s*.944,.018,0,.158,.036,.49,0x939393,'concrete');
      k.at(0,0,0,s===1?0:Math.PI,()=>plate(k,[[.786,.37],[.878,.275],[.878,.37]],0,.471,c,'concrete'));
    }
  }
}

function logBench(k:Sculpt) {
  k.at(0,0,0,Math.PI/2,()=>{
    const section:[number,number][]=[[-.237,.477],[-.26,.381],[-.192,.264],[-.075,.193],[.118,.2],[.225,.285],[.251,.471]];
    plate(k,section,0,2.053,bark,'wood');
    for(const s of sides){
      plate(k,section,s*1.029,.01,oak,'wood');
      if(k.near){
        disc(k,0,.334,s*1.038,.114,.012,wood,'wood');
        disc(k,0,.334,s*1.046,.094,.007,oak,'wood');
      }
    }
  });
  k.box(0,.472,0,2.056,.026,.477,oak,'wood');
  for(const s of sides) {
    plate(k,[[s*.697-.119,0],[s*.697+.119,0],[s*.697+.136,.126],[s*.697+.082,.216],[s*.697-.084,.216],[s*.697-.14,.129]],0,.532,bark,'wood');
    if(k.near) {
      disc(k,s*.697,.11,.267,.099,.01,oak,'wood');
      k.beam(s*1.02,.489,s*.048,s*.756,.489,s*.086,.008,bark,'wood');
      for(const v of sides) k.box(s*.536,.361,v*.237,.921,.028,.055,wood,'wood',0,0,.028);
    }
  }
}

function stem(k:Sculpt,h:number,c=forge){
  turn(k,0,0,0,k.near?
    [[0,.191],[.054,.191],[.078,.164],[.167,.151],[.607,.121],[.653,.095],[.734,.095],[.83,.061],[h,.044]]:
    [[0,.166],[.666,.126],[.721,.063],[h,.045]],c);
  if(!k.near) return;
  for(const y of [.164,.564,.691,.813,h-.135]) k.drum(0,y,0,y<.68?.308:.185,.048,c,'metal');
  for(let i=0;i<8;i++) k.at(0,0,0,i*tau/8,()=>{
    k.beam(0,.204,.149,0,.539,.124,.021,pewter,'metal');
  });
}

function lantern(k:Sculpt,x:number,y:number,n=6){
  k.at(x,y,0,0,()=>{
    k.drum(0,.067,0,.149,.134,forge,'metal',.417,n);
    k.drum(0,.366,0,.34,.482,warm,'lit',.533,n);
    k.drum(0,.621,0,.639,.069,forge,'metal',.618,n);
    k.drum(0,.748,0,.638,.19,forge,'metal',.094,n);
    if(!k.near) return;
    k.drum(0,.592,0,.564,.024,brass,'metal',.58,n);
    for(let i=0;i<n;i++) k.at(0,0,0,tau*i/n,()=>{
      k.beam(0,.119,.172,0,.598,.272,.032,forge,'metal');
      k.beam(0,.642,.312,0,.851,.046,.017,pewter,'metal');
    });
    turn(k,0,.834,0,[[0,.054],[.053,.066],[.136,.014]],forge,'metal',8);
  });
}

function vintage(k:Sculpt) {
  stem(k,2.812);
  lantern(k,0,2.77,4);
  if(k.near) {
    k.box(0,2.433,0,.678,.047,.045,forge,'metal');
    for(const s of sides) orb(k,s*.338,2.433,0,.077,.081,forge,'metal');
  }
}

function doubleLamp(k:Sculpt) {
  stem(k,3.156);
  k.box(0,2.927,0,1.486,.093,.092,forge,'metal');
  for(const s of sides){
    lantern(k,s*.605,2.961);
    k.beam(0,2.509,0,s*.543,2.922,0,.049,forge,'metal');
    if(k.near) curl(k,s*.274,2.811,0,.096,s,.029,forge);
  }
  orb(k,0,3.195,0,.137,.214,forge,'metal');
}

function modernLamp(k:Sculpt) {
  turn(k,0,0,0,[[0,.198],[.092,.198],[.127,.106],[1.174,.105],[1.238,.066],[4.67,.048]],0x81888b);
  k.beam(0,4.633,0,.37,4.723,0,.087,pewter,'metal');
  k.box(.746,4.767,0,.869,.119,.316,0x82919b,'metal',0,0,.086);
  k.box(.796,4.71,0,.7,.044,.262,0xfff6d5,'lit',0,0,.086);
  if(k.near) {
    k.box(.728,4.837,0,.566,.046,.193,steel,'metal',0,0,.086);
    k.box(0,.537,.106,.114,.275,.016,pewter,'metal');
    for(let i=0;i<7;i++) k.box(.512+.051*i,4.843+.0045*i,0,.017,.041,.242,pewter,'metal');
  }
}

function pathLamp(k:Sculpt){
  turn(k,0,0,0,[[0,.151],[.041,.151],[.08,.111],[.598,.111],[.631,.127]],pewter);
  k.drum(0,.721,0,.177,.196,warm,'lit');
  turn(k,0,.818,0,[[0,.16],[.029,.16],[.045,.108],[.118,.058],[.129,.018]],pewter);
  if(k.near) for(let j=0;j<4;j++) {
    k.at(0,0,0,j*tau/4,()=>k.box(0,.723,.089,.017,.204,.022,iron,'metal'));
    k.drum(0,.651+j*.048,0,.194,.013,pewter,'metal');
  }
}

function castleLamp(k:Sculpt) {
  const lilac=0x8966b6;
  stem(k,1.934,lilac);
  k.drum(0,.346,0,.412,.559,blue,'metal',.251);
  k.drum(0,.649,0,.327,.134,brass,'metal',.301);
  k.drum(0,1.936,0,.146,.204,lilac,'metal',.674,4);
  k.drum(0,2.263,0,.611,.457,warm,'lit',.691,4);
  k.drum(0,2.526,0,.8,.123,lilac,'metal',.761,4);
  for(const j of [0,1,-1]){
    const x=j*.391,h=j?.397:.748,y=2.439+h;
    k.drum(x,2.439+h/2,0,j?.225:.382,h,ivory,'plaster');
    k.drum(x,y+.244,0,j?.32:.549,.521,j?lilac:0xc553a0,'metal',.037);
    if(k.near) {
      k.box(x,y+.566,0,.023,.255,.023,brass,'metal');
      k.box(x+.069,y+.641,0,.142,.077,.012,0xf6be43);
      for(const s of sides) k.box(x,y-.162,s*(j?.11:.187),j?.048:.083,.151,.013,iron);
    }
  }
  if(k.near) for(let i=0;i<4;i++) k.at(0,0,0,i*tau/4,()=>k.beam(0,2.04,.297,0,2.493,.35,.042,lilac));
}

function bollard(k:Sculpt) {
  turn(k,0,0,0,[[0,.159],[.036,.159],[.055,.111],[.191,.11],[.211,.084],[.762,.084],[.812,.103],[.894,.103],[.948,.071],[.967,.036]],pewter);
  k.drum(0,.78,0,.199,.063,brass,'metal');
  if(k.near) for(const y of [.187,.736,.854]) k.drum(0,y,0,.223,.026,steel,'metal');
}

function refuseCan(k:Sculpt){
  turn(k,0,0,0,[[0,.221],[.041,.235],[.651,.27],[.693,.287]],0x98a3aa);
  turn(k,0,.681,0,[[0,.294],[.042,.297],[.094,.254],[.112,.119]],steel);
  if(!k.near) return;
  for(let i=0;i<18;i++) k.at(0,0,0,i*tau/18,()=>{
    k.beam(0,.072,.237,0,.634,.271,.027,steel,'metal');
  });
  line(k,[[-.079,.784,0],[-.079,.84,0],[.079,.84,0],[.079,.784,0]],.026,pewter);
  for(const s of sides) line(k,[[s*.264,.63,-.079],[s*.31,.566,-.079],[s*.31,.566,.079],[s*.264,.63,.079]],.019,iron);
}

function ornateBin(k:Sculpt) {
  k.box(0,.38,0,.521,.675,.522,forge,'metal');
  k.box(0,.703,0,.494,.041,.495,ebony);
  k.box(0,.927,0,.621,.048,.621,pewter,'metal');
  for(let i=0;i<4;i++) k.at(0,0,0,i*tau/4,()=>{
    k.face([[-.306,.95,.306],[.306,.95,.306],[0,1.084,0]],forge,'metal');
  });
  for(let i=0;i<4;i++) k.at(0,0,0,i*tau/4,()=>{
    k.box(.255,.471,.255,.044,.942,.044,pewter,'metal');
    if(!k.near) return;
    k.box(.255,.024,.255,.093,.048,.093,pewter,'metal');
    for(const y of [.094,.665]) k.box(0,y,.263,.534,.043,.033,pewter,'metal');
    for(const s of sides) curl(k,s*.108,.386,.267,.121,s,.021,pewter);
    k.box(0,.39,.272,.17,.17,.018,brass,'metal',0,0,.785);
    k.box(0,.39,.286,.137,.137,.014,forge,'metal',0,0,.785);
  });
}

function bearBin(k:Sculpt) {
  bear(k,0,0,0,1.055,0x985e3d);
  k.drum(0,.038,0,.439,.076,bark,'plain',.476);
  k.drum(0,.539,0,.619,.065,wood,'plain',.576);
  disc(k,0,.345,.283,.176,.066,oak);
  k.box(0,.409,.324,.234,.059,.041,ebony);
  if(k.near) {
    plate(k,[[-.041,.225],[.041,.225],[.059,.341],[-.059,.341]],.319,.008,bark);
    for(let i=-1;i<=1;i++) k.box(i*.023,.286,.326,.008,.078,.008,oak);
  }
}

function recycling(k:Sculpt) {
  k.box(0,.52,-.04,1.529,.952,.495,pewter,'metal');
  k.box(0,1.016,0,1.591,.064,.651,steel,'metal');
  for(let i=-1;i<=2;i++) k.box((i-.5)*.51,.504,0,.038,1.008,.604,steel,'metal');
  for(let j=0;j<3;j++){
    const c=[blue,0x548948,0xd19332][j],x=(j-1)*.51;
    k.box(x,.413,.264,.461,.679,.094,c,'metal');
    k.box(x,.857,.225,.47,.242,.019,ebony);
    if(j===2){
      k.box(x,.861,.279,.467,.238,.047,c);
      disc(k,x,.853,.302,.084,.013,ebony);
    }
    if(!k.near) continue;
    type(k,['PAPER','GLASS','CANS'][j],x,.629,.316,.361,.081,porcelain);
    for(let i=0;i<3;i++){
      const a=i*tau/3;
      const u=x+.081*Math.sin(a),v=.396+.081*Math.cos(a);
      k.box(u,v,.314,.118,.023,.009,cream,'plain',0,0,-a);
      k.box(u+.048*Math.cos(a),v-.048*Math.sin(a),.319,.059,.048,.008,cream,'plain',0,0,-a+.785);
    }
  }
}

function dualBin(k:Sculpt) {
  k.box(0,.403,0,1.38,.67,.637,0x8c9395,'metal');
  k.at(0,0,0,Math.PI/2,()=>plate(k,[[-.319,.731],[.319,.731],[.319,.958],[.018,1.099],[-.319,1.099]],0,1.382,steel,'metal'));
  for(const s of sides){
    k.box(s*.344,.423,.321,.641,.562,.031,pewter,'metal');
    k.box(s*.344,.423,.339,.602,.524,.028,0xa7acaf,'metal');
    k.box(s*.344,1.043,.174,.614,.33,.041,s<0?ebony:pewter,'metal',0,-1.132);
    if(k.near) {
      for(const v of sides) k.box(s*.657,.063,v*.279,.072,.126,.069,iron,'metal');
      k.box(s*.704,.712,0,.046,.053,.732,steel,'metal');
    } else k.box(s*.648,.061,0,.061,.122,.609,pewter);
  }
  if(k.near){
    k.box(.344,1.052,.184,.568,.298,.047,steel,'metal',0,-1.132);
    k.box(.344,1.031,.276,.163,.029,.035,iron,'metal');
  }
}

function bloom(k:Sculpt,x:number,y:number,z:number,r:number,c:number) {
  if(!k.near) return k.ball(x,y,z,2.4*r,1.88*r,2.4*r,c,'plain');
  // Fold each blossom down to meet the leaf mass even at eye level.
  k.ball(x,y-.22*r,z,r*1.35,r*1.32,r*1.35,c,'plain');
  for(let j=0;j<5;j++){
    const a=j*tau/5,x1=x+r*Math.sin(a),z1=z+r*Math.cos(a);
    k.face([[x,y,z],[x1-r*.51*Math.cos(a),y+.45*r,z1+r*.51*Math.sin(a)],
      [x1+r*.51*Math.cos(a),y+.45*r,z1-r*.51*Math.sin(a)]],c);
  }
  k.face([[x-.35*r,y+.4*r,z-.35*r],[x-.35*r,y+.4*r,z+.35*r],[x+.35*r,y+.4*r,z+.35*r],[x+.35*r,y+.4*r,z-.35*r]],0xfcd156);
}

function garden(k:Sculpt,y:number,r:number,palette:number[]) {
  if(k.near) k.drum(0,y-.027,0,1.81*r,.054,0x4c3928,'plain',1.81*r,14);
  k.ball(0,y+.045,0,r*1.95,r*.84,r*1.95,moss);
  const n=k.near?13:4;
  for(let i=0;i<n;i++){
    const a=i*2.399,dist=r*Math.sqrt((i+.5)/n);
    const x=Math.sin(a)*dist,z=Math.cos(a)*dist,h=y+r*.45-.272*dist;
    if(k.near) k.ball(x,h-.084*r,z,r*.513,.514*r,.497*r,i%3?sage:moss);
    if(!k.near) {
      bloom(k,x*.814,h+r*.034,z*.814,r*.197,palette[i%palette.length]);
      continue;
    }
    bloom(k,x,h+r*.198,z,r*.16,palette[i%palette.length]);
    k.ball(x+.099*r,h,z+.096*r,r*.43,r*.313,r*.348,0x709741);
    bloom(k,x+.113*r,h+r*.203,z+.169*r,r*.119,palette[i%palette.length]);
  }
}

function urn(k:Sculpt) {
  k.box(0,.053,0,.88,.106,.88,stone,'stone');
  turn(k,0,.106,0,[[0,.411],[.069,.411],[.098,.361],[.225,.279],[.296,.476],[.519,.576],[.593,.541],[.628,.615],[.706,.604]],ivory,'concrete',18);
  if(k.near) for(let j=0;j<18;j++){
    const a=j*tau/18;
    k.ball(.533*Math.sin(a),.554,.533*Math.cos(a),.173,.213,.173,stone,'concrete');
  }
  garden(k,.808,.545,[red,0xefe256,porcelain,0xd85793]);
}

function tower(k:Sculpt) {
  k.drum(0,.75,0,.211,1.5,stone,'stone');
  for(let i=0;i<3;i++){
    const r=.782-i*.217,y=.581*i;
    turn(k,0,y,0,[[0,r*.686],[.092,r*.876],[.254,r*.962],[.281,r],[.343,r]],ivory,'concrete',16);
    garden(k,y+.341,r*.888,[[0xce3449,0x926bcb,0xea972e],[0xde8bae,porcelain,0xfdbe46],[0xf17eb7,red]][i]);
  }
}

function shrub(k:Sculpt) {
  turn(k,0,0,0,[[0,.205],[.401,.291],[.42,.321],[.512,.321]],0xc36a43,'plain');
  k.drum(0,.506,0,.571,.024,0x473326);
  k.drum(0,.657,0,.067,.293,bark,'wood');
  k.ball(0,.952,0,.583,.841,.631,moss);
  if(k.near) for(let j=0;j<16;j++){
    const r=.243-.008*j;
    k.ball(r*Math.sin(j*2.389),.681+.037*j,r*Math.cos(j*2.389),.285,.358,.268,j%2?sage:0x729436);
  }
}

function barrel(k:Sculpt) {
  turn(k,0,0,0,[[0,.271],[.242,.326],[.455,.326],[.671,.29]],oak,'wood',16);
  for(const y of [.071,.569]) k.drum(0,y,0,y<.1?.601:.641,.063,pewter,'metal');
  if(k.near) {
    for(let j=0;j<16;j++) k.at(0,0,0,j*tau/16,()=>{
      line(k,[[0,.034,.284],[0,.242,.326],[0,.456,.326],[0,.663,.293]],.009,bark,'wood');
    });
    disc(k,0,.337,.332,.113,.029,bark,'wood');
    type(k,'OAK',0,.337,.351,.159,.053,oak);
  }
  garden(k,.665,.287,[0xf9cd3b,0xf5db68]);
}

function basket(k:Sculpt) {
  k.drum(-.293,.902,0,.054,1.804,forge,'metal');
  line(k,[[-.293,1.797,0],[-.243,1.993,0],[-.085,2.109,0],[.102,2.129,0],
    [.294,2.05,0],[.392,1.911,0],[.374,1.832,0],[.292,1.807,0],[.243,1.857,0]],.046,forge);
  for(const s of sides){
    k.beam(-.293,.649,0,-.293+s*.211,.026,0,.036,forge,'metal');
    k.box(-.293+s*.211,.021,0,.081,.042,.431,forge,'metal');
    if(k.near) {
      curl(k,-.293+s*.089,.259,0,.106,s,.022,forge);
      k.beam(-.293,.572,0,-.293,.024,.197*s,.03,forge,'metal');
    }
  }
  k.at(.293,1.009,0,0,()=>{
    turn(k,0,0,0,[[0,.118],[.082,.235],[.24,.311]],oak,'wood');
    k.drum(0,.214,0,.641,.041,forge,'metal');
    for(let i=0;i<3;i++){
      k.beam(0,.823,0,Math.sin(i*tau/3)*.303,.215,Math.cos(i*tau/3)*.303,.015,forge,'metal');
    }
    garden(k,.239,.277,[cream,0xe5789a]);
    if(k.near) for(let i=0;i<8;i++) k.ball(.298+.043*Math.cos(i),.291-.054*i,.129,.11,.143,.098,i%2?moss:sage);
  });
}

function signpost(k:Sculpt){
  stem(k,2.52,pewter);
  k.drum(0,2.564,0,.149,.158,forge,'metal',.019);
  ['PARK','PIER','PLAZA','METRO'].forEach((word,i)=>{
    const y=2.384-i*.178;
    k.at(0,y,0,[.06,-1.47,3.24,1.61][i],()=>{
      plate(k,[[.02,-.087],[.793,-.087],[.913,0],[.793,.087],[.02,.087]],0,.056,i%2?wood:bark,'wood');
      type(k,word,.442,0,.032,.619,.099,cream);
      k.at(.442,0,0,Math.PI,()=>type(k,word,0,0,.032,.619,.099,cream));
      if(k.near) for(const s of sides) disc(k,.114,.046*s,.031,.013,.012,brass,'metal',6);
    });
  });
}

function guide(k:Sculpt) {
  for(const s of sides){
    k.box(s*.959,.967,0,.112,1.934,.127,oak,'wood');
    k.box(s*.959,.044,0,.26,.088,.255,pewter,'concrete');
  }
  k.box(0,1.302,0,1.847,1.109,.079,wood,'wood');
  k.box(0,.52,0,1.869,.092,.073,oak,'wood');
  k.box(0,1.313,.044,1.703,.973,.024,ivory);
  k.box(-.172,1.312,.064,1.262,.846,.012,0x93aa65);
  if(!k.near) return;
  for(let i=0;i<4;i++){
    const a=1.049+i*.158;
    k.box(-.16,a,.074,1.093,.027,.009,cream,'plain',0,0,(i%2?.131:-.105));
    k.box(-.579+i*.246,1.291,.08,.026,.655,.009,cream,'plain',0,0,.228);
    k.box(.654,a,.072,.227,.021,.01,wood);
    k.box(.614,a-.046,.072,.151,.018,.01,wood);
  }
  disc(k,-.624,1.047,.09,.113,.012,0x579ec5);
  disc(k,-.165,1.302,.091,.069,.013,red);
  disc(k,-.165,1.302,.099,.026,.006,porcelain);
  type(k,'MAP',.648,1.665,.061,.28,.083,bark);
  k.box(0,1.889,0,2.011,.092,.198,wood,'wood');
}

function banner(k:Sculpt) {
  for(const s of sides) k.box(-.29,.029,0,.68,.058,.068,pewter,'metal',s*.784);
  k.drum(-.29,1.087,0,.061,2.174,steel,'metal');
  for(const y of [.557,2.089]) k.box(.043,y,0,.737,.04,.043,iron,'metal');
  k.box(.052,1.324,.003,.609,1.518,.023,0x328dc5);
  if(k.near) {
    for(const s of sides) k.at(.052,1.316,0,s===1?0:Math.PI,()=>{
      disc(k,0,0,.016,.28,.011,blue);
      type(k,'MARKET',0,.015,.025,.511,.093,cream);
      for(const v of sides) k.box(0,v*.716,.019,.581,.013,.009,cream);
    });
    orb(k,-.29,2.196,0,.091,.101,pewter,'metal');
  }
}

function arch(k:Sculpt) {
  const count=k.near?15:7;
  for(const s of sides) {
    const x=s*1.521;
    k.box(x,.143,0,.747,.286,.813,stone,'stone');
    k.box(x,1.189,0,.527,1.832,.592,ivory,'stone');
    k.box(x,2.17,0,.724,.191,.743,stone,'stone');
    if(k.near){
      for(const y of [.325,2.039,2.279]) k.box(x,y,0,.691,.082,.711,ivory,'concrete');
      for(const v of sides) {
        k.box(x,1.167,v*.301,.318,1.428,.052,stone,'concrete');
        for(let i=0;i<4;i++) curl(k,x,.675+i*.32,v*.34,.132,i%2?1:-1,.033,ivory);
      }
    }
  }
  for(let i=0;i<count;i++){
    const key=i===(count-1)/2;
    const a=i*Math.PI/count,b=(i+1)*Math.PI/count;
    const p=(angle:number,r:number):[number,number]=>[Math.cos(angle)*r,2.26+Math.sin(angle)*r];
    const r=key?1.164:1.26,h=key?1.889:1.781;
    plate(k,[p(a,r),p(a,h),p(b,h),p(b,r)],0,key?.756:.592,key?ivory:i%2?0xd4c4a8:stone,'concrete');
    if(k.near) for(const s of sides){
      for(const rad of [1.32,1.703]) {
        const [u,v]=p(a+.004,rad),[x,y]=p(b-.004,rad);
        const z=s*(key?.38:.302);
        k.beam(u,v,z,x,y,z,.044,ivory,'concrete');
      }
    }
  }
}

export const furniture={
  bench_park:slats('wood'), bench_metal:slats('steel'), bench_ornate:slats('lace'),
  bench_concrete:concreteBench, bench_log:logBench,
  lamp_vintage:vintage, lamp_modern:modernLamp, lamp_castle:castleLamp, lamp_double:doubleLamp, lamp_path:pathLamp,
  bin_metal:refuseCan, bin_ornate:ornateBin, bin_bear:bearBin, bin_recycling:recycling, bin_dual:dualBin,
  planter_flowers:urn, planter_shrub:shrub, planter_hook:basket, planter_barrel:barrel, planter_tower:tower,
  signpost, signpost_map:guide, signpost_banner:banner, street_bollard:bollard, stone_arch:arch,
} satisfies Record<string,Builder>;
