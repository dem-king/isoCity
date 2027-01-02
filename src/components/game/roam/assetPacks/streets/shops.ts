import type { Builder } from '../../realisticAssets/geometry';
import {
  type Point, type Skin, type Sculpt, bear, blue, brass, cream, disc, ebony, iron, mint, oak, orb, plate,
  plaque, porcelain, red, sides, steel, stripes, teal, turn, type, wood,
} from './craft';


const brown=0x663c28, stone=0xdec99e, slate=0x4c5c6e, glass=0x3e5962, pink=0xdb7596;
const purple=0x926181, gold=0xe0aa46;
const palette=[red,0x4b9485,0xe19a42,0x487fb3,pink,0x9cad52];

export function doorway(k:Sculpt,x:number,z:number,w:number,h:number,lift:number,trim:number) {
  k.at(x,lift,z,0,()=>{
    k.box(0,-lift/2,.056,w+.16,lift,.294,0x888780,'stone');
    for(const s of sides) {
      k.box(s*(w+.121)/2,h/2,0,.121,h,.23,trim,'metal');
      if(!k.open) {
        k.box(s*w/4,h/2,0,w/2-.012,h,.071,trim,'metal');
        k.box(s*w/4,h*.603,.044,w/2-.134,h*.62,.036,glass,'glass');
        if(k.near) {
          k.box(s*w/4,h*.147,.045,w/2-.114,.379,.052,brown,'wood');
          k.box(s*.085,1.052,.106,.034,.283,.064,brass,'metal');
        }
      }
    }
    k.box(0,h+.075,0,w+.242,.15,.25,trim,'metal');
    k.box(0,h+.011,.137,w,.045,.086,cream,'lit');
  });
}

// Counterclockwise looking down from +Y, including a flat central entrance between two angled bays.
const perimeter:[number,number][]=[[-1.04,3.2],[1.04,3.2],[3.84,.4],[3.84,-3.2],[-3.84,-3.2],[-3.84,.4]];
function slab(k:Sculpt,y:number,h:number,c:number,scale=1,skin:Skin='concrete'){
  const ring=(height:number)=>perimeter.map(([x,z]):Point=>[x*scale,height,z*scale]);
  const top=ring(y+h),bottom=ring(y);
  k.face(top,c,skin);
  for(let i=0;i<6;i++) {
    const j=(i+1)%6;
    k.face([bottom[i],bottom[j],top[j],top[i]],c,skin);
  }
  k.face(bottom.reverse(),c,skin);
}

function camera(k:Sculpt,x:number,y:number,z:number,s:number){
  k.box(x,y,z,.912*s,.53*s,.339*s,iron,'metal');
  k.box(x,y+.222*s,z,.946*s,.092*s,.367*s,steel,'metal');
  k.box(x,y+.29*s,z,.286*s,.107*s,.299*s,iron,'metal');
  disc(k,x,y,z+.23*s,.219*s,.268*s,ebony,'metal');
  if(!k.near) return;
  disc(k,x,y,z+.35*s,.18*s,.042*s,steel,'metal',16);
  disc(k,x,y,z+.38*s,.151*s,.026*s,0x153444,'glass',16);
  disc(k,x-.043*s,y+.038*s,z+.394*s,.043*s,.008*s,0xa2e1de,'lit',8);
  k.box(x+.304*s,y+.143*s,z+.172*s,.184*s,.093*s,.023*s,cream,'lit');
}

function biplane(k:Sculpt,x:number,y:number,z:number,s:number,c:number) {
  k.box(x,y,z,s*.172,s*.178,s,c,'metal');
  k.box(x,y+.098*s,z+.105*s,1.233*s,.062*s,.239*s,porcelain);
  k.box(x,y+.079*s,z-.417*s,.48*s,.04*s,.135*s,c);
  if(k.near){
    k.box(x,y+.158*s,z-.38*s,.052*s,.238*s,.144*s,c);
    k.box(x,y+.139*s,z-.056*s,.14*s,.117*s,.153*s,glass,'glass');
    k.box(x,y,z+.516*s,.434*s,.041*s,.037*s,iron,'metal',0,0,.482);
    disc(k,x,y,z+.546*s,.061*s,.063*s,red,'metal',8);
  }
}

function mannequin(k:Sculpt,x:number,c:number,jewels:boolean){
  k.drum(x,.601,0,.337,.061,brass,'metal',.337,8);
  k.drum(x,.94,0,.042,.624,iron,'metal',.042,7);
  k.drum(x,1.406,0,.391,.654,c,'plain',.54,8);
  k.drum(x,1.762,0,.531,.082,c,'plain',.163,8);
  k.drum(x,1.872,0,.16,.173,stone,'wood',.16,9);
  if(jewels){
    for(const s of sides) k.beam(x+s*.129,1.762,.145,x,1.482,.253,.023,gold,'metal');
    k.box(x,1.456,.254,.103,.119,.052,0x53c6ce,'glass',0,0,.785);
  } else {
    for(const s of sides) k.box(x+s*.287,1.551,0,.196,.35,.269,c,'plain',0,0,s*.392);
    k.drum(x,1.815,0,.211,.041,cream,'plain',.211,10);
    k.drum(x,1.175,0,.445,.062,brown,'plain',.433,9);
    k.box(x,1.175,.213,.086,.057,.024,brass,'metal');
  }
}

function jar(k:Sculpt,x:number,y:number,z:number,c:number,s:number) {
  k.drum(x,y+.205*s,z,.246*s,.411*s,c,'plain',.266*s,8);
  if(!k.near) return;
  k.drum(x,y+.427*s,z,.291*s,.051*s,steel,'metal',.291*s,8);
  k.box(x,y+.208*s,z+.129*s,.111*s,.104*s,.014,cream);
}

function carriage(k:Sculpt,x:number,y:number,z:number,c:number,s:number) {
  k.box(x,y+.153*s,z,.811*s,.162*s,.402*s,c,'metal');
  k.box(x-.043*s,y+.275*s,z,.426*s,.144*s,.356*s,glass,'glass');
  k.box(x-.043*s,y+.349*s,z,.366*s,.038*s,.373*s,c);
  if(k.near) for(const j of sides) for(const v of sides) disc(k,x+j*.255*s,y+.106*s,z+v*.182*s,.108*s,.084*s,ebony,'plain',8);
  else k.box(x,y+.046*s,z,.617*s,.092*s,.298*s,iron,'metal');
}

const styles={
  souvenir:['SOUVENIRS',0x945b36,brown,cream,'wood'],
  emporium:['EMPORIUM',0xa14635,0x913e31,stone,'brick'],
  camera:['PHOTO SHOP',0x9b958c,iron,steel,'concrete'],
  collectibles:['COLLECTIBLES',0xbba073,0x395b4d,stone,'stone'],
  plush:['PLUSH SHOP',0xe8a3a1,0xa44f63,0xffd6c3,'plaster'],
  apparel:['APPAREL',0x9c7a57,0x2e5b55,stone,'wood'],
  model:['RC HOBBY',0xe4ddca,0x355d7a,steel,'plaster'],
  candy:['CANDY',mint,teal,porcelain,'plaster'],
  fudge:['FUDGE FACTORY',wood,brown,oak,'wood'],
  jewelry:['JEWELRY',0xeddbb2,0xaa906c,porcelain,'stone'],
} as const;
type Style=keyof typeof styles;

function showcase(k:Sculpt,style:Style,side:number) {
  const [,wall,trim,edge,skin]=styles[style];
  k.box(0,1.544,-.652,3.693,2.822,.122,style==='jewelry'?0xdabda0:0x4a4641,skin);
  k.box(0,.348,-.216,3.895,.464,.757,wall,skin);
  k.box(0,.533,-.215,3.895,.091,.87,edge,'wood');
  k.box(0,2.652,-.116,3.983,.25,.648,trim,'wood');
  if(k.near) k.box(0,2.531,-.201,3.441,.045,.491,cream,'lit');
  for(const s of sides) k.box(s*1.842,1.452,-.219,.256,2.664,.791,wall,skin);
  const twoLevels=!['apparel','jewelry','plush'].includes(style);
  if(twoLevels) k.box(0,1.388,-.228,3.504,.078,.711,edge,'wood');
  if(!k.near) {
    for(let i=-1;i<=1;i++) {
      k.box(i,1.007,-.131,.554,.845,.398,palette[i+2]);
      if(twoLevels) k.box(i,1.761,-.131,.592,.667,.323,palette[i+3]);
    }
    return;
  }
  k.box(0,.197,.173,3.955,.11,.099,trim,'metal');
  for(const s of sides) {
    k.box(s*1.668,1.559,.131,.08,1.96,.14,trim,'metal');
    k.box(s*1.81,1.552,.189,.04,2.266,.071,edge,'metal');
    k.box(s*1.578,1.528,.116,.07,1.835,.023,0x77bbce,'glass');
  }
  if(style==='apparel'||style==='jewelry'){
    for(let j=0;j<3;j++){
      const c=style==='apparel'?palette[j+(side>0?0:3)]:j===1?ivory:j===0?0x37283d:0x73536a;
      k.at((j-1)*1.023,0,-.196,(1-j)*.21,()=>mannequin(k,0,c,style==='jewelry'));
    }
    if(style==='jewelry') {
      k.box(0,.656,.134,2.876,.145,.223,purple);
      for(let j=0;j<6;j++) k.box((j-2.5)*.436,.755,.124,.15,.056,.139,brass,'metal');
    }
    return;
  }
  if(style==='plush') {
    for(let i=-1;i<=1;i++) {
      const x=i*.984;
      bear(k,x,.579,-.231,i===0?1.373:1.074,[0xf4d9af,pink,0xa9d2d3][1+side*i],true);
      k.box(x,1.02,-.221,.482,.092,.507,i===1?0x9c5575:blue);
    }
    return;
  }
  for(const j of [0,1]){
    const y=.58+j*.849;
    if(style==='model'){
      if((j===0)===(side<0)) {
        for(const v of sides) k.at(.774*v,y,-.224,-.15,()=>carriage(k,0,0,0,v>0?red:blue,1.154));
      } else for(const v of sides) biplane(k,v*.777,y+.082,-.176,.732,v<0?red:blue);
    } else if(style==='camera') {
      for(let i=-1;i<=1;i++) camera(k,i*.994,y+.204,-.244,.766);
    } else if(style==='fudge'){
      for(let i=-2;i<=2;i++){
        const x=i*.578;
        k.box(x,y+.076,-.073,.571,.135,.482,stone,'wood',0,.141);
        for(let l=-1;l<=1;l++) k.box(x+l*.149,y+.213,-.073,.133,.154,.318,[brown,oak,0x512d25][(i+j+3)%3]);
      }
    } else if(style==='candy') {
      for(let i=0;i<7;i++) jar(k,(i-3)*.417,y,-.171,palette[(i+j)%6],1.258);
    } else if(style==='collectibles'){
      for(let i=0;i<4;i++){
        const x=(i-1.5)*.749,c=palette[(i+j)%6];
        k.box(x,y+.041,-.183,.523,.082,.376,oak,'wood');
        k.box(x,y+.26,-.182,.23,.323,.188,c);
        k.box(x,y+.476,-.182,.349,.26,.282,steel,'metal');
        k.box(x,y+.485,-.038,.232,.087,.039,iron,'metal');
        for(const s of sides) k.box(x+s*.169,y+.298,-.182,.075,.216,.104,c,'metal',0,0,s*.363);
      }
    } else if(style==='souvenir'){
      for(let i=0;i<4;i++){
        const x=(i-1.5)*.719;
        if((i+j)%2===0) {
          k.box(x,y+.168,-.171,.44,.324,.291,palette[i+j]);
          k.box(x,y+.171,-.171,.068,.343,.309,cream);
          k.box(x,y+.312,-.171,.468,.064,.304,oak);
          for(const s of sides) k.box(x+s*.065,y+.398,-.175,.149,.061,.084,cream,'plain',0,0,s*.52);
        } else {
          k.box(x,y+.048,-.222,.501,.089,.345,brown,'wood');
          for(let l=-1;l<=1;l++) k.box(x+l*.122,y+.214,-.208,.103,l===0?.493:.277,.097,gold,'metal');
          k.drum(x,y+.527,-.208,.016,.155,brass,'metal',.016,6);
        }
      }
    } else {
      for(const v of sides){
        const x=v*.768;
        k.box(x,y+.263,-.114,.866,.518,.435,v===1?wood:0xa96a49,'wood');
        k.box(x,y+.261,-.114,.118,.549,.458,brown,'wood');
        k.box(x,y+.277,.129,.124,.102,.049,brass,'metal');
        k.box(x,y+.561,-.119,.309,.077,.091,brown);
      }
    }
  }
}

const ivory=0xf4e1bc;
function sign(k:Sculpt,style:Style) {
  const [label,,trim,edge]=styles[style];
  if(style==='camera') {
    camera(k,0,3.219,3.495,1.942);
    return;
  }
  if(style==='plush'||style==='jewelry'||style==='emporium'||style==='souvenir'||style==='fudge') {
    const w=style==='plush'?1.113:1.282;
    plate(k,[[-w,2.781],[w,2.781],[w,3.452],[w*.445,3.731],[0,3.804],[-w*.445,3.731],[-w,3.452]],3.433,.198,edge,'metal');
    plate(k,[[-w+.066,2.837],[w-.066,2.837],[w-.066,3.401],[w*.445,3.662],[0,3.728],[-w*.445,3.662],[-w+.066,3.401]],3.541,.038,trim);
    type(k,label,0,3.172,3.569,2*w-.236,.337,cream,'lit');
    if(k.near) {
      disc(k,0,3.539,3.579,.102,.044,brass,'metal');
      for(const s of sides) k.box(s*.392,3.539,3.57,.519,.03,.021,brass,'metal');
    }
  } else if(style==='candy') {
    for(let i=0;i<5;i++){
      const h=3.206+.134*Math.sin(i*Math.PI/4);
      const z=3.429+.024*(2-Math.abs(2-i));
      disc(k,(i-2)*.444,h,z,.293,.195,palette[i]);
      type(k,label[k.mirrored?4-i:i],(i-2)*.444,h,z+.104,.393,.321,porcelain,'lit');
    }
  } else plaque(k,label,0,3.207,3.437,2.877,.774,trim,edge);
}

// Street-level cues from each storefront. Keep the two metres at the centre clear.
function frontage(k:Sculpt,style:Style,roof:number) {
  if(style==='emporium'){
    slab(k,3.41,.138,stone,1.02,'stone');
    plate(k,[[-1.137,5.846],[1.137,5.846],[.984,6.273],[.584,6.608],[0,6.766],[-.584,6.608],[-.984,6.273]],3.139,.469,stone,'stone');
    if(k.near){
      plate(k,[[-.946,6.049],[.946,6.049],[.747,6.309],[0,6.621],[-.747,6.309]],3.388,.063,brown,'wood');
      disc(k,0,6.284,3.423,.187,.055,brass,'metal');
      for(const s of sides) {
        k.box(s*.953,4.783,3.271,.165,2.411,.186,stone,'stone');
        k.box(s*.953,5.984,3.302,.253,.194,.269,ivory,'stone');
        k.drum(s*1.333,.343,3.431,.346,.686,0xac6c4a,'plain',.584);
        k.ball(s*1.333,.936,3.431,.643,1.026,.659,0x446338);
      }
    }
  } else if(style==='jewelry'){
    // Scalloped half-dome, in radial gores, above the showroom entrance.
    for(let i=0;i<10;i++) k.at(0,2.458,3.236,(i-4.5)*Math.PI/10,()=>{
      const c=i%2?purple:0xc39ab0;
      k.face([[-.144,0,.904],[.144,0,.904],[.097,.224,.599],[-.097,.224,.599]],c);
      k.face([[-.097,.224,.599],[.097,.224,.599],[0,.308,0]],c);
      k.box(0,-.013,.897,.293,.074,.038,c);
    });
  } else if(style==='plush') {
    for(const s of sides){
      k.at(s*2.44,roof,1.8,s*Math.PI/4,()=>{
        for(let i=-3;i<=3;i++) k.ball(i*.551,.045,.086,.813,.561,.61,0xf0bdb4,'plain');
      });
    }
  } else if(style==='fudge'&&k.near){
    for(const s of sides){
      const x=s*1.321;
      turn(k,x,0,3.431,[[0,.208],[.37,.266],[.724,.217]],oak,'wood');
      for(const y of [.123,.591]) k.drum(x,y,3.431,.514,.064,iron,'metal');
    }
  } else if(style==='candy'&&k.near){
    for(const s of sides) {
      k.drum(s*1.186,.376,3.542,.375,.752,pink,'plain',.375,9);
      k.drum(s*1.186,.804,3.542,.427,.11,steel,'metal',.226,9);
      k.drum(s*1.186,.364,3.542,.383,.172,cream,'plain',.383,9);
    }
  }
}

function boutique(style:Style):Builder {
  const [,wall,trim,edge,skin]=styles[style];
  const high=style==='emporium',roof=high?6.041:3.573;
  return k=>{
    slab(k,0,.12,0xb9ae96,1.045,'pave');
    slab(k,roof-.19,.192,0x6d6c69,1.033);
    k.box(0,roof/2,-3.057,7.672,roof,.286,wall,skin);
    doorway(k,0,3.2,1.566,2.289,.12,trim);
    k.box(0,2.921,3.12,2.122,1.029,.301,wall,skin);
    k.box(0,2.667,3.287,1.571,.222,.037,glass,'glass');
    if(high) {
      k.box(0,4.52,3.044,2.091,2.731,.34,wall,'brick');
      k.win(0,4.814,3.211,1.218,1.529,stone,glass,3);
      k.box(0,5.691,3.281,1.441,.185,.217,stone,'stone');
    }
    for(const s of sides){
      k.box(s*.978,1.433,3.079,.209,2.67,.391,wall,skin);
      k.at(s*2.44,0,1.8,s*Math.PI/4,()=>{
        showcase(k,style,s);
        k.box(0,3.124,-.061,4.041,.749,.423,trim,skin);
        if(style==='model'||style==='camera') type(k,styles[style][0],0,3.095,.161,3.016,.356,cream,'lit');
        else if(k.near) k.box(0,3.136,.16,3.764,.037,.045,edge,'metal');
        if(k.near && style==='apparel') {
          k.box(0,2.108,-.221,3.349,.05,.611,edge,'wood');
          for(let j=-1;j<2;j++){
            k.drum(j*.923,2.172,-.212,.532,.078,palette[4-j],'plain',.532,10);
            k.drum(j*.923,2.313,-.212,.371,.211,palette[4-j],'plain',.316,10);
          }
        }
        if(k.near && style==='collectibles'){
          for(let j=0;j<6;j++) k.box((j-2.5)*.564,3.13,.207,.219,.219,.071,gold,'metal',0,0,.785);
        }
        if(style==='jewelry'||style==='candy'||style==='fudge') {
          stripes(k,0,2.718,.495,3.851,.971,style==='jewelry'?purple:style==='candy'?pink:brown,style==='jewelry'?0xd0a6bc:cream,11);
        }
        if(high) {
          k.box(0,4.724,-.121,4.012,2.39,.311,wall,'brick');
          for(const x of [-.836,.836]) {
            k.win(x,4.808,.045,.98,1.464,stone,glass);
            k.box(x,5.617,.091,1.206,.119,.257,stone,'stone');
          }
        }
        k.box(0,roof+.047,.049,4.111,.233,.234,edge,skin);
        if(k.near) k.box(0,roof-.22,.07,4.168,.112,.287,edge,skin);
      });
      k.at(s*3.84,0,-1.4,s*Math.PI/2,()=>{
        k.box(0,roof/2,-.146,3.653,roof,.298,wall,skin);
        k.box(0,roof+.046,0,3.748,.233,.24,edge,skin);
        if(k.near) k.box(0,.294,.023,3.656,.336,.074,trim,skin);
        k.win(0,1.788,.006,2.286,1.448,trim,glass,3);
        if(high) k.win(0,4.816,.006,1.877,1.451,stone,glass,2);
        if(k.near) {
          k.box(0,2.653,.049,2.533,.139,.211,edge,skin);
          k.box(0,roof-.271,.044,3.745,.106,.197,trim,skin);
          for(const v of sides) k.box(v*1.624,roof/2,.038,.137,roof,.17,edge,skin);
        }
      });
      if(high) k.at(s*3.543,0,1.821,0,()=>{
        k.drum(0,1.421,0,.165,2.842,iron,'metal',.082,8);
        k.drum(0,3.083,0,.265,.527,0xffd691,'lit',.413,6);
        k.drum(0,3.461,0,.505,.261,iron,'metal',.044,6);
        if(k.near){
          k.drum(0,.229,0,.267,.458,iron,'metal',.204,8);
          k.drum(0,2.761,0,.093,.173,iron,'metal',.359,6);
          for(let j=0;j<6;j++) k.at(0,0,0,j*Math.PI/3,()=>k.beam(0,2.821,.132,0,3.346,.207,.027,iron,'metal'));
        }
      });
      if(k.near) {
        k.box(s*3.53,roof/2,-3.231,.085,roof,.078,trim,'metal');
        k.box(s*.981,1.489,3.304,.089,2.713,.11,edge,skin);
        k.box(s*.992,2.615,3.361,.194,.291,.181,0xffdc98,'lit');
      }
    }
    k.box(0,roof+.051,-3.163,7.961,.244,.269,edge,skin);
    k.box(0,roof+.051,3.222,2.291,.244,.269,edge,skin);
    k.box(0,3.164,3.325,1.68,.37,.242,trim,'metal');
    sign(k,style);
    frontage(k,style,roof);
    if(k.near) {
      k.at(0,0,-3.202,Math.PI,()=>{
        k.win(-1.791,1.954,0,2.246,.767,trim,glass,3);
        k.box(1.639,1.217,.037,1.267,2.238,.078,iron,'metal');
        k.box(1.639,1.232,.091,1.144,2.136,.049,trim,'metal');
        k.box(1.639,1.731,.129,.69,.542,.041,glass,'glass');
        k.box(1.223,1.122,.133,.186,.033,.052,brass,'metal');
        k.box(1.62,2.448,.064,.744,.077,.129,cream,'lit');
      });
      // Rear service counter, kept clear of the entrance.
      k.box(0,.628,-1.874,4.021,1.016,.747,wall,skin);
      k.box(0,1.166,-1.874,4.158,.098,.867,edge,skin);
      k.box(-1.024,1.421,-1.914,.463,.424,.315,iron,'metal');
      k.box(-1.024,1.48,-1.747,.392,.216,.033,glass,'glass');
    }
    if(style==='model'){
      biplane(k,1.734,roof+.207,-.694,2.191,red);
      carriage(k,-1.286,roof,-.994,0xd64639,2.418);
      carriage(k,-.851,roof,.987,0xe4b534,1.847);
    } else if(style==='fudge'){
      for(const s of sides){
        const x=s*1.485;
        if(!k.near) k.drum(x,roof+.511,0,1.121,1.022,0xb76a3d,'metal',1.486);
        else turn(k,x,roof,0,[[0,.472],[.264,.765],[.775,.814],[.974,.664],[1.024,.706]],0xb76a3d,'metal',16);
        if(k.near) k.drum(x,roof+1.032,0,1.269,.044,0x63301b);
        k.beam(x,roof+.996,0,x+s*.719,roof+1.811,.363,.107,oak,'wood');
      }
    } else if(k.near) {
      k.hvac(1.729,roof,-1.318,.619);
      if(style==='camera'||high) k.hvac(-1.722,roof,-1.318,.655);
    }
  };
}

export const shops={
  kiosk_souvenir:boutique('souvenir'),kiosk_emporium:boutique('emporium'),kiosk_camera:boutique('camera'),
  kiosk_collectibles:boutique('collectibles'),kiosk_plush:boutique('plush'),kiosk_apparel:boutique('apparel'),
  kiosk_model:boutique('model'),kiosk_candy:boutique('candy'),kiosk_fudge:boutique('fudge'),
  kiosk_jewelry:boutique('jewelry'),
} satisfies Record<string,Builder>;
