import type { Builder } from '../../realisticAssets/geometry';
import {
  type Sculpt, blue, brass, cream, disc, ebony, iron, line, mint, oak, orb, plate, plaque, porcelain,
  red, sides, steel, teal, turn, type, wood,
} from './craft';
import { doorway } from './shops';

const ivory=0xe6d6b7, walnut=0x603e30, apricot=0xc0895c, sky=0x63d7ee, glass=0x38596b;
const pink=0xf86cbf, stone=0xb9b4a9;
const colors=[red,blue,teal,0xe89f39,0x794d89];

function cap(k:Sculpt,w:number,d:number,h:number,c:number,edge:number){
  k.box(0,h-.108,0,w,.216,d,c,'metal');
  k.box(0,h,0,w-.203,.033,d-.21,0x726f69,'concrete');
  for(const s of sides) {
    k.box(s*(w/2-.052),h+.064,0,.104,.143,d,edge,'metal');
    k.box(0,h+.064,s*(d/2-.051),w-.2,.143,.102,edge,'metal');
  }
  if(k.near) k.box(0,h-.224,d*.245,w*.57,.034,.107,porcelain,'lit');
}

function stool(k:Sculpt,x:number,z:number,c=red,h=.697) {
  turn(k,x,0,z,[[0,.211],[.046,.207],[.116,.046],[h-.078,.041]],steel);
  k.drum(x,h-.046,z,.388,.092,c,'plain',.386);
  if(k.near) k.drum(x,h-.102,z,.392,.035,iron,'metal');
}

function terminal(k:Sculpt,x:number,y:number,z:number,atm=false){
  k.box(x,y+.068,z,.369,.136,.324,iron,'metal');
  k.box(x,y+.247,z-.07,.297,.248,.111,steel,'metal',0,-.179);
  k.box(x,y+.254,z-.015,.239,.174,.022,glass,'glass',0,-.179);
  if(k.near) {
    k.box(x,y+.218,z,.173,.018,.018,sky,'lit');
    k.box(x,y+.068,z+.17,.219,.027,.02,ebony);
    if(atm) for(let j=0;j<4;j++) for(let i=0;i<3;i++) k.box(x-.078+.039*j,y+.141,z+.022+.044*i,.028,.014,.028,j===3?colors[i]:steel,'metal');
  }
}

function ticket(k:Sculpt) {
  const burgundy=0x903d34;
  k.drum(0,.067,0,4.418,.134,stone,'pave',4.418,8);
  k.drum(0,2.994,0,4.539,.255,burgundy,'wood',4.539,8);
  k.drum(0,3.151,0,4.671,.095,ivory,'concrete',4.671,8);
  k.drum(0,3.204,0,4.21,.04,0x6e6359,'metal',4.21,8);
  for(let i=0;i<8;i++) k.at(0,0,0,(i+.5)*Math.PI/4,()=>{
    const front=i===0||i===7;
    k.box(.737,1.496,1.774,.131,2.884,.176,oak,'wood');
    if(!front) {
      // Staff enter opposite the serving window. Keep the sliding panel open.
      if(i===4) {
        for(const side of sides) k.box(side*.599,1.491,1.731,.29,2.771,.126,burgundy,'wood');
        k.box(0,2.594,1.731,.938,.569,.126,burgundy,'wood');
        k.box(-.596,1.225,1.646,.28,2.185,.063,walnut,'wood');
        k.box(-.49,1.123,1.59,.046,.175,.064,brass,'metal');
      } else {
        k.box(0,1.491,1.731,1.49,2.771,.126,burgundy,'wood');
        if(k.near) k.win(0,1.837,1.8,.908,1.154,oak,glass);
      }
      return;
    }
    k.box(0,.591,1.784,1.503,.915,.194,burgundy,'wood');
    k.box(0,1.073,1.821,1.511,.086,.371,ivory,'stone');
    k.box(0,2.627,1.784,1.49,.616,.219,burgundy,'wood');
    k.drum(.66,1.541,1.901,.179,2.872,ivory,'stone');
    k.box(0,2.287,1.772,1.354,.053,.204,cream,'lit');
    plaque(k,'TICKETS',0,2.859,2.112,1.793,.517,burgundy,brass);
    if(k.near) {
      for(const y of [.242,.986,1.239,2.219,2.524]) k.drum(.66,y,1.901,.233,.084,brass,'metal');
      for(const v of sides) k.box(v*.456,.618,1.892,.024,.529,.022,brass,'metal');
      for(const y of [.36,.879]) k.box(0,y,1.892,.916,.023,.023,brass,'metal');
      k.box(0,1.787,1.923,1.143,.053,.039,brass,'metal');
      for(const v of sides) k.box(v*.289,2.016,1.923,.034,.446,.033,brass,'metal');
      terminal(k,-.165,1.116,1.812);
      k.box(.303,1.144,1.905,.203,.061,.137,cream);
      disc(k,0,3.144,2.051,.28,.09,brass,'metal');
      disc(k,0,3.144,2.108,.228,.045,burgundy);
    }
  });
  k.drum(0,1.49,1.941,.191,2.808,ivory,'stone');
}

function soda(k:Sculpt){
  const w=4.926,d=3.09;
  cap(k,w,d,3.144,ivory,red);
  k.box(0,1.475,-1.371,w-.223,2.95,.162,porcelain,'plaster');
  for(const s of sides){
    k.box(s*2.253,1.475,-.356,.171,2.95,2.139,ivory,'plaster');
    k.at(s*2.346,0,-.331,s*Math.PI/2,()=>{
      k.win(0,1.732,0,1.297,1.161,red,glass);
      k.box(0,.692,.028,2.221,.133,.066,red,'metal');
    });
    k.box(s*2.251,1.469,.884,.164,2.938,.469,teal,'metal');
  }
  k.box(0,.47,1.114,4.621,.94,.717,mint,'metal');
  k.box(0,1.006,1.109,4.833,.132,.934,cream,'concrete');
  k.box(0,.889,1.467,4.626,.067,.09,red,'metal');
  k.box(0,.134,1.467,4.625,.119,.084,steel,'metal');
  for(const i of [-1.5,-.5,.5,1.5]) stool(k,i*.931,2.051);
  k.box(0,3.062,1.54,2.964,.196,.146,iron,'metal');
  plaque(k,'SODA FOUNTAIN',0,3.203,1.644,3.53,.799,red,ivory);
  k.box(0,2.796,1.383,w-.129,.281,.191,teal,'metal');
  k.box(-.678,1.407,1.035,1.264,.673,.452,steel,'metal');
  k.box(-.678,1.717,1.093,1.32,.219,.588,red,'metal');
  if(!k.near) return;
  for(let i=0;i<4;i++){
    const x=-1.118+i*.289;
    k.box(x,1.467,1.344,.153,.245,.21,iron,'metal');
    k.box(x,1.512,1.465,.127,.144,.041,colors[i]);
    k.drum(x,1.326,1.371,.053,.107,steel,'metal',.053,7);
  }
  for(const s of sides){
    k.box(s*1.668,1.184,1.264,.136,.228,.136,s>0?red:oak);
    k.drum(s*1.668,1.342,1.264,.055,.091,cream);
  }
  k.box(0,.61,-.819,4.23,1.22,.731,teal,'metal');
  for(let i=0;i<10;i++) k.drum((i-4.5)*.367,1.393,-.794,.139,.349,colors[i%5],'plain',.096,8);
  terminal(k,.772,1.073,1.201);
  for(let i=-9;i<=9;i++) k.box(i*.234,.501,1.481,.014,.594,.021,teal,'metal');
}

function clinic(aid:boolean):Builder {
  const w=aid?5.126:5.791,d=3.752,edge=aid?0xae5141:blue;
  return k=>{
    const z=d/2;
    k.box(0,.059,0,w,.118,d,stone,'pave');
    cap(k,w+.198,d+.248,3.201,edge,ivory);
    k.box(0,1.539,-z+.083,w,2.916,.166,ivory,'plaster');
    k.box(0,.446,-z+.069,w,.703,.192,edge,'brick');
    for(const s of sides) {
      k.box(s*(w/2-.079),1.537,0,.159,2.919,d,ivory,'plaster');
      k.box(s*(w/2-.063),.461,0,.21,.681,d+.03,edge,'brick');
      k.at(s*w/2,0,0,s*Math.PI/2,()=>{
        if(aid) {
          k.box(0,1.916,.039,1.62,1.565,.079,porcelain);
          k.box(0,1.916,.09,1.054,.348,.043,red,'lit');
          k.box(0,1.916,.092,.369,1.105,.046,red,'lit');
        } else for(const v of sides) k.win(v*.852,2.153,.005,1.051,.46,blue,glass);
      });
    }
    const panel=(a:number,b:number)=>{
      k.box((a+b)/2,1.561,z-.069,b-a,2.852,.154,ivory,'plaster');
      k.box((a+b)/2,.453,z-.046,b-a,.687,.207,edge,'brick');
    };
    k.box(0,2.714,z-.071,w,.556,.183,ivory,'plaster');
    const x=aid?-1.368:-1.514;
    panel(-w/2,x-.771);
    doorway(k,x,z,1.302,2.31,.118,edge);
    if(aid) {
      panel(x+.771,w/2);
      k.win(.973,1.65,z+.009,2.139,1.145,edge,glass);
      k.box(.964,2.541,z+.069,.199,.41,.136,red,'lit');
      k.box(.964,2.538,z+.063,.415,.173,.137,red,'lit');
    } else {
      panel(x+.771,-x-.771);
      panel(-x+.771,w/2);
      doorway(k,-x,z,1.302,2.31,.118,edge);
      for(const s of sides) {
        k.box(s*.438,1.636,z+.036,.389,.576,.055,edge);
        orb(k,s*.438,1.792,z+.069,.089,.092,porcelain);
        k.box(s*.438,1.623,z+.071,s===1?.146:.111,.18,.022,porcelain);
        for(const v of sides) k.box(s*.438+v*.046,1.492,z+.071,.032,.136,.022,porcelain);
      }
    }
    plaque(k,aid?'FIRST AID':'RESTROOMS',0,3.122,z+.193,3.038,.69,edge,ivory);
    if(k.near) {
      k.hvac(.583,3.212,-.395,.516);
      k.box(0,2.327,-z-.036,2.779,.486,.091,iron,'blind');
      k.box(0,.534,-1.021,1.92,.833,.621,porcelain,'concrete');
      k.box(0,1.017,-1.021,2.015,.133,.687,steel,'metal');
      for(const s of sides) k.box(s*.543,1.092,-1.023,.565,.043,.388,glass,'glass');
      if(!aid) k.box(0,1.287,-.359,.085,2.341,2.614,stone,'plaster');
    }
  };
}

function atm(k:Sculpt){
  cap(k,1.516,1.165,2.297,wood,oak);
  k.box(0,1.057,-.22,1.292,2.114,.557,wood,'wood');
  for(const s of sides){
    k.box(s*.609,1.057,.042,.118,2.114,.978,oak,'wood');
    k.at(s*.673,0,0,s*Math.PI/2,()=>k.win(0,1.302,0,.674,.91,iron,glass,1));
  }
  k.box(0,.939,.302,.961,1.878,.659,iron,'metal');
  k.box(0,1.393,.646,.798,.736,.195,steel,'metal',0,-.117);
  k.box(0,1.497,.748,.599,.379,.043,glass,'glass',0,-.117);
  k.box(0,1.477,.778,.422,.192,.019,0x3998bd,'lit',0,-.117);
  k.box(0,1.041,.72,.811,.136,.432,steel,'metal');
  k.box(0,.809,.651,.471,.075,.097,ebony);
  plaque(k,'ATM',0,2.125,.621,1.507,.451,0x297558,oak);
  if(!k.near) return;
  type(k,'ATM',0,1.482,.801,.233,.083,cream,'lit');
  for(const s of sides) for(let j=0;j<4;j++) k.box(s*.349,1.599-j*.084,.742+.01*j,.052,.033,.031,iron,'metal');
  for(let i=0;i<4;i++) for(let j=0;j<3;j++) k.box(-.16+i*.061,1.123,.737+j*.058,.049,.024,.039,i===3?colors[j]:iron);
  k.box(.216,1.254,.788,.193,.041,.086,ebony);
  k.box(.213,1.289,.794,.137,.011,.078,mint,'lit');
  k.box(0,.798,.701,.353,.021,.017,steel,'metal');
}

function photo(k:Sculpt) {
  const wine=0x923940;
  cap(k,2.52,1.534,2.493,iron,steel);
  k.box(0,.047,0,2.467,.094,1.501,iron,'metal');
  k.box(0,1.181,-.687,2.387,2.214,.116,wood,'wood');
  for(const s of sides) {
    k.box(s*1.148,1.173,0,.112,2.226,1.487,apricot,'wood');
    k.box(s*1.178,.204,0,.106,.144,1.499,iron,'metal');
  }
  k.box(-.658,1.176,.352,.928,2.204,.779,apricot,'wood');
  k.box(-.644,1.445,.75,.622,.709,.057,cream);
  k.box(-.637,.789,.761,.328,.408,.096,iron,'metal');
  k.box(-.637,.774,.812,.204,.044,.036,ebony);
  plaque(k,'PHOTO BOOTH',0,2.376,.823,2.563,.436,iron,steel);
  k.box(.441,2.199,.654,1.437,.159,.124,iron,'metal');
  for(let j=0;j<(k.near?13:4);j++){
    const n=k.near?13:4, w=(k.open?.256:1.291)/n;
    k.box(1.09-w*(j+.5),1.133,.661+j%2*.039,w+.012,2.035,w*.405+.021,j%2?wine:0xae4a51);
  }
  k.box(.57,.293,-.413,.42,.398,.405,iron,'metal');
  k.box(.57,.515,-.413,.45,.058,.42,red);
  if(k.near) {
    k.at(-.197,.084,-.335,Math.PI/2,()=>{
      k.box(0,1.32,0,.559,.673,.074,iron,'metal');
      disc(k,0,1.33,.068,.141,.063,ebony);
      disc(k,0,1.33,.107,.113,.026,glass,'glass');
      k.box(0,1.844,.039,.384,.132,.084,porcelain,'lit');
    });
    for(const s of sides) for(const v of sides) {
      const x=-.644+s*.139,y=1.45+v*.165;
      k.box(x,y,.784,.246,.284,.008,v>0?teal:blue);
      disc(k,x,y,.794,.064,.017,ivory);
      k.box(x,y-.092,.798,.139,.069,.011,s>0?red:oak);
    }
  }
}

function cabinet(k:Sculpt,c:number) {
  k.box(0,.429,0,.801,.858,.733,c,'metal');
  k.box(0,.942,.03,.881,.178,.951,iron,'metal',0,.113);
  k.box(0,1.396,-.112,.834,.948,.554,c,'metal',0,-.106);
  k.box(0,1.842,-.012,.906,.237,.832,iron,'metal');
  k.box(0,1.385,.186,.629,.528,.092,0x293d62,'lit',0,-.106);
  k.box(0,1.851,.411,.775,.143,.029,c,'lit');
  if(!k.near) return;
  k.box(0,.579,.374,.337,.377,.069,iron,'metal');
  k.box(0,.578,.414,.157,.028,.031,red,'lit');
  k.drum(-.242,1.071,.341,.032,.209,steel,'metal',.032,7);
  orb(k,-.242,1.184,.341,.092,.092,red);
  for(let j=0;j<3;j++) k.drum(.042+j*.102,1.021,.346,.065,.044,colors[j],'lit',.065,8);
  for(let j=0;j<4;j++) k.box((j-1.5)*.136,1.431+j%2*.078,.241,.084,.085,.043,c,'lit');
  k.box(-.05,1.231,.261,.181,.036,.023,cream,'lit');
}

function pod(k:Sculpt,x:number){
  k.at(x,0,0,x<0?.117:-.117,()=>{
    k.box(0,.18,.06,1.338,.12,2.117,slate,'metal');
    k.box(0,.283,-.178,1.224,.086,.937,sky,'lit');
    k.box(0,.434,-.182,1.147,.216,.919,steel,'metal');
    k.box(0,.614,-.04,.792,.149,.562,iron);
    k.box(0,1.038,-.569,.746,1.181,.312,0x2d4055,'plain',0,-.353);
    k.box(0,1.612,-.742,.547,.354,.363,iron,'metal',0,-.223);
    for(const s of sides) {
      k.box(s*.469,.778,-.055,.201,.417,1.42,steel,'metal',0,.199);
      k.box(s*.469,.932,.097,.181,.089,.784,iron,'metal');
      if(k.near) {
        k.box(s*.472,1.149,-.514,.183,.988,.346,steel,'metal',0,-.386);
        k.box(s*.468,.721,.638,.153,.456,.366,steel,'metal',0,.528);
        k.box(s*.468,1.013,.29,.098,.179,.104,iron,'metal');
      }
    }
    if(k.near) {
      for(const s of sides) {
        k.beam(s*.118,1.566,.11,s*.158,1.72,-.34,.028,iron,'metal');
        k.beam(s*.158,1.72,-.34,s*.158,1.71,-.67,.029,steel,'metal');
      }
      k.box(0,1.565,.109,.233,.112,.129,ebony);
      k.box(0,1.565,.179,.213,.082,.022,sky,'lit');
      k.box(0,.26,.869,.877,.066,.255,iron,'metal',0,.589);
    }
  });
}
const slate=0x344256;

function games(vr:boolean):Builder {
  const edge=vr?sky:pink,c=vr?slate:0x423753;
  return k=>{
    const w=5.361,d=4.315;
    k.box(0,.06,0,w,.12,d,iron,'metal');
    cap(k,w,d,3.239,iron,vr?steel:slate);
    k.box(0,1.583,-2.066,w,2.939,.165,c,'metal');
    for(const s of sides) {
      k.box(s*2.568,1.593,-.253,.203,2.944,3.762,c,'metal');
      k.box(s*2.521,1.536,1.731,.282,3.071,.337,iron,'metal');
      k.box(s*2.508,1.569,1.904,.065,2.777,.043,edge,'lit');
      k.box(s*2.681,2.762,0,.042,.087,d,edge,'lit');
      k.box(s*2.524,2.831,0,.292,.438,d,c);
      k.at(s*2.684,0,-.048,s*Math.PI/2,()=>{
        k.box(0,1.466,.02,3.29,.741,.062,iron,'metal');
        type(k,vr?'VR':'ARCADE',0,1.465,.059,2.414,.45,edge,'lit');
      });
      if(vr) pod(k,s*1.173);
      else {
        k.at(s*1.856,.121,.05,-s*1.181,()=>cabinet(k,s<0?purple:blue));
        k.at(s*.721,.121,-1.381,0,()=>cabinet(k,s<0?red:0x8c65c7));
        k.at(s*1.047,.12,.527,0,()=>stool(k,0,0,s===1?pink:0xed833e));
      }
    }
    k.box(0,2.821,1.921,w,.462,.442,c,'metal');
    k.box(0,2.713,2.171,w,.072,.062,edge,'lit');
    k.box(0,2.933,2.171,w,.049,.062,edge,'lit');
    k.box(0,2.831,2.193,2.611,.231,.237,iron,'metal');
    plaque(k,vr?'VR CENTER':'ARCADE',0,3.046,2.332,3.383,.821,0x1d2636,edge,edge);
    k.box(0,1.939,-1.962,3.453,.144,.082,edge,'lit');
    if(k.near) {
      k.hvac(1.379,3.251,-.987,.576);
      for(let j=-3;j<=3;j++) {
        k.box(j*.649,.125,0,.016,.009,3.997,vr?teal:purple,'lit');
        k.box(0,.125,j*.603,4.876,.009,.016,vr?teal:purple,'lit');
      }
      k.box(0,2.371,-2.176,2.126,.396,.083,steel,'blind');
    }
  };
}
const purple=0x643a93;

function sketch(k:Sculpt,x:number,y:number,z:number,c:number) {
  k.box(x,y,z,.651,.802,.041,ivory,'plain');
  k.box(x,y,z+.023,.594,.74,.015,porcelain);
  if(!k.near) return;
  disc(k,x,y+.094,z+.044,.188,.021,walnut);
  disc(k,x,y+.046,z+.065,.159,.035,0xf2bc87);
  for(const s of sides) disc(k,x+s*.067,y+.058,z+.086,.019,.009,ebony,'plain',7);
  k.box(x,y-.025,z+.087,.059,.011,.009,wood,'plain',0,0,.06);
  plate(k,[[x-.221,y-.328],[x+.22,y-.328],[x+.147,y-.174],[x,y-.109],[x-.149,y-.174]],z+.049,.033,c);
}

function artist(paint:boolean):Builder {
  return k=>{
    k.box(0,1.234,-1.067,3.916,2.468,.093,apricot,'wood');
    for(const s of sides) {
      k.box(s*1.928,1.244,-1.063,.089,2.489,.143,walnut,'wood');
      k.box(s*1.91,.039,-.949,.178,.078,.885,wood,'wood');
    }
    plaque(k,paint?'FACE PAINTING':'CARICATURES',0,2.221,-.968,3.846,.516,paint?slate:walnut,brass);
    if(paint) {
      k.box(1.916,1.184,.149,.106,2.368,2.36,ivory,'wood');
      k.box(0,.931,-.576,3.847,.092,.788,steel,'metal');
      k.box(1.522,.931,.572,.708,.092,1.521,steel,'metal');
      k.box(-1.436,.445,-.554,.758,.89,.649,pewter,'metal');
      for(const x of [1.223,1.795]) for(const z of [-.842,1.215]) k.box(x,.446,z,.051,.892,.053,iron,'metal');
      stool(k,.071,.326);
      for(let i=0;i<4;i++) sketch(k,(i-1.5)*.813,1.496,-.991,colors[i]);
      if(k.near) {
        for(let i=0;i<5;i++) {
          k.box(-1.443,.102+i*.157,-.213,.657,.135,.044,steel,'metal');
          k.box(-1.443,.123+i*.157,-.183,.219,.021,.027,iron,'metal');
          k.drum(-1.611+i*.293,1.013,-.492,.201,.082,colors[i],'plain',.201,10);
        }
        for(const z of [.124,.941]){
          k.at(1.859,1.677,z,-Math.PI/2,()=>sketch(k,0,0,0,red));
          k.drum(1.568,1.091,z,.218,.221,walnut);
          for(let j=0;j<5;j++) k.beam(1.551,1.103,z,1.538+.07*Math.sin(j),1.433,.145*Math.cos(j)+z,.027,colors[j],'wood');
        }
      }
    } else {
      for(let i=-1;i<=1;i++) k.at(i*1.214,0,i===0?-.423:.042,-i*.367,()=>{
        for(const s of sides) k.beam(s*.331,.011,.175,s*.134,1.528,-.086,.059,wood,'wood');
        k.beam(0,.014,-.431,0,1.742,-.054,.058,wood,'wood');
        k.box(0,.716,.137,.755,.062,.197,oak,'wood');
        sketch(k,0,1.134,.148,colors[1+i]);
        k.box(0,1.531,.048,.083,.086,.211,oak,'wood');
      });
      stool(k,0,1.085,red,.488);
      k.box(0,.754,1.298,.403,.266,.068,walnut,'wood');
      k.box(0,.541,1.283,.072,.342,.082,iron,'metal');
    }
  };
}
const pewter=0x6e7477;

function lockers(k:Sculpt){
  k.box(0,1.17,-2.006,5.494,2.34,.129,ivory,'plaster');
  k.box(2.684,1.17,.108,.13,2.34,4.228,ivory,'plaster');
  for(const i of [0,1]) {
    k.at(i?2.301:-.429,0,i?.348:-1.612,-i*Math.PI/2,()=>{
      const count=i?6:8;
      k.box(0,1.012,0,count*.538,2.024,.561,pewter,'metal');
      for(let j=0;j<count;j++){
        const x=(j-(count-1)/2)*.538;
        k.box(x,1.047,.291,.503,1.846,.058,i?0xc2bdb2:0x969da0,'metal');
        k.box(x-.151,1.094,.333,.068,.181,.043,iron,'metal');
        if(k.near) {
          for(const y of [.363,1.759]) k.box(x,y,.328,.307,.157,.029,pewter,'blind');
          type(k,String(j+1),x,1.366,.328,.109,.116,cream);
        }
      }
    });
  }
  for(const s of sides) {
    const z=s*.571+.525;
    k.box(-.438,.39,z,2.584,.068,.441,walnut,'wood');
    for(let i=-1;i<=1;i++) k.box(-.438,.452,z+.159*i,2.677,.063,.149,oak,'wood');
    for(const v of sides) k.box(-.438+v*1.044,.191,z,.059,.382,.37,iron,'metal');
  }
  plaque(k,'LOCKERS',0,2.278,-1.809,2.706,.514,teal,oak);
}

function buggy(k:Sculpt,c:number) {
  for(const s of sides){
    const x=s*.252;
    for(const t of sides){
      const z=t*.342;
      k.at(x,.109,z,Math.PI/2,()=>{
        disc(k,0,0,0,.109,.069,ebony);
        if(k.near) disc(k,0,0,0,.061,.079,steel,'metal',8);
      });
    }
    k.beam(x,.12,.341,x,1.107,-.444,.039,iron,'metal');
    k.beam(x,.117,-.342,x,.741,.169,.034,iron,'metal');
    if(k.near) {
      k.box(x,.649,-.02,.051,.059,.45,iron,'metal');
      k.box(x,.924,-.174,.042,.181,.349,c,'plain',0,.133);
    }
  }
  k.box(0,.466,.057,.469,.087,.423,c);
  k.box(0,.699,-.157,.458,.524,.071,c,'plain',0,-.263);
  k.box(0,1.033,-.131,.548,.069,.365,c,'plain',0,.172);
  k.box(0,.961,.084,.541,.067,.165,c,'plain',0,.684);
  k.box(0,1.102,-.442,.553,.063,.058,iron,'metal');
  if(k.near) k.box(0,.278,.34,.452,.051,.12,pewter,'metal');
}

function rental(k:Sculpt) {
  cap(k,3.896,3.181,2.752,blue,steel);
  for(const s of sides) for(const v of sides) k.box(1.796*s,1.306,v*1.387,.099,2.612,.096,pewter,'metal');
  plaque(k,'STROLLER RENTAL',0,2.619,1.645,3.917,.524,blue,cream);
  for(let j=0;j<4;j++){
    k.at((j-1.5)*.743,0,.604,0,()=>buggy(k,colors[j]));
    if(k.near) k.at((j-1.5)*.743,0,-.637,0,()=>buggy(k,colors[j+1]));
  }
}

export const services={
  kiosk_ticket:ticket, kiosk_restroom:clinic(false),kiosk_photo:photo,kiosk_atm:atm,kiosk_first_aid:clinic(true),
  kiosk_lockers:lockers,kiosk_stroller:rental,kiosk_soda_bar:soda,kiosk_arcade:games(false),kiosk_vr:games(true),
  kiosk_portrait:artist(false),kiosk_face_paint:artist(true),
} satisfies Record<string,Builder>;
