import { cabinPlan } from '../../../airframes';
import type { PlaneType } from '../../../types';
import { stock } from '../../../rollingStock';
import type { Builder } from '../../realisticAssets/geometry';
import { type K, asphalt, blue, cream, curb, each, glass, gold, ink, iron, lamp, oak, pi, red, sea, seat, sides, strip, white, zinc } from './parts';
import { parkingRows } from './parking';

// Local metres. Only the occupied space is baked. All panels, luminaires and
// trim in a static room share one material and one indexed geometry.
function ceiling(k: K, x: number, z: number, w: number, d: number, y: number) {
  k.box(x, y + .13, z, w, .26, d, 0x89969b, 'concrete');
  const n = Math.ceil(w / 6);
  each(n, i => {
    const a = x + (i + .5 - n / 2) * w / n;
    k.box(a, y - .15, z, .26, .27, d, curb, 'concrete');
    for (const s of sides) k.box(a + s * .3, y - .21, z, .065, .09, d, s < 0 ? red : iron, 'metal');
    each(Math.ceil(d / 5), (j) => {
      const b = z - d / 2 + (j + .5) * d / Math.ceil(d / 5);
      k.box(a, y - .33, b, .39, .09, 2.77, iron, 'metal');
      k.box(a, y - .39, b, .29, .05, 2.61, 0xe3f6ff, 'lit');
    });
  });
}

function levelSign(k: K, x: number, y: number, z: number) {
  k.at(x, y, z, 0, () => {
    const m = k.mirrored ? -1 : 1;
    k.box(0, 0, 0, 2.68, 1.55, .09, 0x124c68);
    for (const t of [-.47, 0, .47]) k.box(-.34 * m, t, .06, .65, .116, .044, white, 'lit');
    for (const t of [-.66, -.02, .58]) k.box(t * m, 0, .06, .116, 1.01, .044, white, 'lit');
    k.box(.45 * m, .41, .06, .31, .12, .044, white, 'lit', 0, 0, .54 * m);
  });
}

export const basement: Builder = k => {
  k.box(0, -.12, 0, 40, .24, 40, 0x798486, 'concrete');
  ceiling(k, -8.92, 0, 22.16, 40, 3.98);
  ceiling(k, 15.59, 0, 8.82, 40, 3.98);
  ceiling(k, 6.67, 12, 9.02, 16, 3.98);
  ceiling(k, 6.67, -15.08, 9.02, 9.84, 3.98);
  for (const s of sides) {
    for (const y of [0, pi / 2]) k.at(0, 0, 0, y, () => {
      k.box(0, 2, s * 19.86, 40, 4, .28, curb, 'concrete');
      k.box(0, 1.18, s * 19.69, 39.6, 1.43, .09, sea);
      k.box(0, 2, s * 19.69, 39.6, .105, .1, gold);
      k.box(0, .15, s * 19.61, 39.6, .3, .22, iron);
    });
    k.box(6.7 + s * 4.52, 2, -3.12, .35, 4, 14.24, curb, 'concrete');
    k.box(6.7 + s * 4.52, 4.14, .2, .35, 4, 7.56, iron, 'metal');
    k.box(6.7 + s * 4.52, 1.45, -3.12, .39, .66, 14.26, gold);
    k.box(6.7 + s * 4.55, 1.24, 4.03, .4, 2.48, .19, ink);
    each(5, j => k.box(6.7 + s * 4.55, .3 + j * .46, 4.15, .39, .23, .09, gold));
  }
  // 4.72 m drop over the same 15 m run as the vehicle spline.
  const a = Math.atan2(4.72, 15);
  k.box(6.7, 2.29, -3.7, 8.69, .13, 15.74, asphalt, 'concrete', 0, -a);
  k.box(6.7, 5.97, -3.7, 8.7, .16, 15.74, iron, 'metal', 0, -a);
  k.box(6.7, 7.94, 3.91, 8.72, .68, .22, iron);
  for (const t of [.1, .35, .6, .85]) k.box(6.7, 3.49 + t * 4.72, -11.2 + t * 15, 5.2, .09, .18, white, 'lit', 0, -a);
  const row = parkingRows.parking_underground;
  each(row.n, i => {
    const x = row.x + (i - 1.5) * row.pitch, z = row.z[0];
    for (const s of sides) {
      strip(k, x + 1.52 * s, .018, z, .104, 5.61);
      k.box(x + s * 2.52, 1.96, 15.55, .49, 3.92, .59, curb, 'concrete');
      k.box(x + s * 2.52, 1.24, 15.55, .51, 1.05, .61, sea);
      k.box(x + s * 2.52, 1.84, 15.55, .52, .11, .62, gold);
    }
    strip(k, x, .018, z + 2.76, 3.1, .11);
    k.box(x, .085, z + 2.57, 1.82, .17, .27, ink);
    for (const s of sides) k.box(x + .54 * s, .094, z + 2.57, .28, .18, .29, gold);
    k.box(x, 3.41, z - 2.6, .61, .21, .33, iron);
    k.box(x, 3.31, z - 2.6, .42, .08, .23, lamp, 'lit');
  });
  for (const z of [3.8, 11.3]) strip(k, -.4, .015, z, 24, .11, gold);
  each(9, i => strip(k, -14.5, .018, 3 + i * 1.14, 3.81, .51));
  for (const x of [-10, -3, 4, 11]) {
    strip(k, x, .015, 7.72, 3.1, .22);
    for (const s of sides) strip(k, x - 1.06, .02, 7.72 + s * .42, 1.33, .24, white, s * -.72);
  }
  k.box(-8.5, 2, -6.29, 8.43, 4, 7.54, 0xced3ce, 'stone');
  k.box(-8.5, 1.38, -2.36, 3.71, 2.77, .35, iron, 'metal');
  for (const s of sides) k.box(-8.5 + s * .79, 1.23, -2.14, 1.55, 2.46, .11, zinc, 'metal');
  k.box(-6.19, 1.3, -2.39, .26, .61, .29, iron, 'metal');
  k.box(-6.19, 1.37, -2.22, .13, .14, .07, 0x7dffba, 'lit');
  k.box(-8.5, 3.01, -2.39, 1.25, .25, .35, 0x6eedbb, 'lit');
  levelSign(k, -11.11, 1.72, -2.4);
  levelSign(k, -1.12, 1.88, -19.58);
  for (const x of [-4.94, -4.41]) {
    k.drum(x, .72, -2.03, .37, 1.44, red, 'metal');
    k.drum(x, 1.49, -2.03, .13, .14, ink, 'metal');
    k.drum(x, .91, -2.03, .379, .23, cream);
  }
};

function concourseSign(k: K, x: number, y: number, z: number) {
  k.box(x, y, z, 4.86, .8, .18, ink);
  for (const s of sides) {
    k.box(x + s * 1.88, y + .76, z, .043, .94, .055, iron);
    k.box(x - 1.84, y + s * .085, z + .11, .29, .05, .058, gold, 'lit', 0, 0, -s * .7);
  }
  k.box(x - 2, y, z + .118, .51, .054, .047, gold, 'lit');
  for (let i = 0; i < 5; i++) {
    k.box(x - 1.1 + i * .52, y + .083, z + .11, .41, .094, .035, white, 'lit');
    k.box(x - 1.1 + i * .52, y - .095, z + .11, .33, .06, .035, zinc);
  }
  k.box(x + 1.91, y, z + .115, .61, .56, .05, sea);
  k.box(x + 1.91, y, z + .16, .094, .39, .04, white, 'lit');
}

export const platform: Builder = k => {
  k.box(0, -.47, .66, 120, .94, 13.58, 0xb7c4c6, 'pave');
  k.box(0, -1.46, -8.27, 142, .36, 4.52, iron, 'concrete');
  ceiling(k, 0, -1.5, 120, 18, 4.87);
  ceiling(k, 0, 10.94, 6.3, 7.72, 5.78);
  k.box(0, 5.34, 7.54, 6.27, 1.08, .24, curb, 'stone');
  k.box(0, 4.52, 7.48, 5.93, .77, .24, sea);
  // Return soffit above the tracks, recessed behind the platform lights.
  k.box(0, 4.94, -8.25, 142, .26, 4.5, iron, 'concrete');
  for (const z of [-8.7, -9.6]) k.box(0, 4.61, z, 120, .16, .12, zinc, 'metal');
  for (const s of sides) {
    k.box(s * 59.87, 2.4, .62, .34, 4.84, 13.72, cream, 'stone');
    k.box(s * 59.65, 1.54, .62, .12, .62, 13.72, sea);
    k.box(s * 31.52, 2.4, 7.02, 57.14, 4.84, .22, white, 'pave');
    k.box(s * 11.88, 2.4, 3.29, 9.81, 4.84, .24, cream, 'pave');
    k.box(s * 11.88, 1.56, 3.1, 9.82, .55, .18, sea);
    k.box(s * 8, 2.4, 0, .94, 4.84, .89, cream, 'stone');
    k.box(s * 8, 1.5, 0, .97, .48, .92, sea);
    k.box(s * 8, .14, 0, .99, .28, .94, iron);
    for(let j=0;j<5;j++){
      const a=s*(20+j*8);
      k.box(a,2.4,0,.84,4.84,.85,cream,'stone');
      k.box(a,1.5,0,.87,.48,.92,sea);
      seat(k,a,0,2.46,4.57,pi,oak);
    }
    seat(k, s * 13, 0, 2.46, 4.57, pi, oak);
    k.box(s * 3, 2.84, 10.64, .27, 5.72, 7.48, cream, 'pave');
    k.beam(s * 2.78, 1, 6.77, s * 2.78, 3.4, 11.95, .099, iron, 'metal');
    k.box(s * 5.48, 1.29, 6.52, 2.1, 2.58, .81, sea, 'metal');
    k.box(s * 5.48, 1.56, 6.09, 1.48, .92, .14, ink);
    k.box(s * 5.48, 1.56, 6.01, 1.27, .73, .02, 0x6cc4ff, 'lit');
    k.box(s * 5.48, .78, 6.06, 1.07, .15, .13, iron);
    k.box(0, -1.115, -8.19 + s * .7525, 142, .14, .07, zinc, 'metal');
    for (const x of [1.01, 3.03, 5.05, 6.99]) {
      k.box(s * x, .49, 4.12, .38, .98, 1.53, zinc, 'metal');
      k.box(s * x, 1.016, 4.12, .4, .088, 1.61, iron);
      k.box(s * x, 1.08, 4.58, .27, .11, .38, ink);
      k.box(s * x, 1.15, 4.58, .17, .04, .22, 0x56f2ad, 'lit');
      k.box(s * x, .76, 4.91, .16, .19, .04, 0x62ffb5, 'lit');
    }
    concourseSign(k, s * 5.32, 3.13, -3.06);
  }
  k.box(0, 2.91, 14.21, 6.3, 5.84, .18, iron, 'metal');
  k.box(0, 4.72, 14.05, 1.48, .45, .17, 0x5bcf9a, 'lit');
  each(12, i => {
    k.box(0, (i + 1) * .1, 7.015 + i * .43, 5.83, (i + 1) * .2, .43, curb, 'stone');
    strip(k, 0, (i + 1) * .2 + .008, 6.88 + i * .43, 5.78, .045, iron);
  });
  k.box(0, 1.2, 13.05, 5.8, 2.4, 2.19, curb, 'pave');
  strip(k, 0, .009, -5.66, 119.6, .49, gold);
  each(314, i => strip(k, -59.53 + i * .38, .015, -5.66, .15, .31, 0xc79331));
  strip(k, 0, .012, -6.02, 119.6, .081);
  k.box(0, 1.92, -10.51, 142, 5.84, .28, 0x465964, 'stone');
  k.box(0, 1.57, -10.31, 120, .76, .14, sea);
  each(171, i => k.box(-59.5 + .7 * i, -1.23, -8.2, .23, .14, 2.87, asphalt, 'wood'));
  each(9, i => {
    k.box(-16 + i * 4, 2.23, -10.19, .25, 5.09, .21, iron);
    if (i % 2) {
      k.box(-16 + i * 4, 1.59, -10.13, 3.02, 1.88, .17, cream);
      k.box(-16 + i * 4, 1.59, -10, 2.79, 1.68, .14, i === 3 ? 0xe49e49 : 0x328ea7);
      k.box(-16 + i * 4, 1.41, -9.91, 2.81, .28, .06, white);
    }
  });
};

// The side nearest the platform faces +Z. Leaves are separate meshes translated
// along the train, driven by the real station dwell timer.
export function metroShell(count:number):Builder {return k=>{
  each(count, i => k.at((i - Math.floor((count-1)/2)) * (stock.metro.length+stock.metro.gap), 0, 0, 0, () => {
    k.box(0, -.18, 0, 18.96, .36, 2.91, zinc, 'metal');
    k.box(0, 2.62, 0, 19, .27, 2.97, white, 'metal');
    k.box(0, 1.28, -1.38, 18.96, 2.57, .16, white, 'metal');
    k.box(0, 1.22, -1.27, 18.4, 1.01, .12, glass);
    k.box(0, 2.28, 1.36, 18.95, .46, .21, iron);
    k.box(0, 2.41, 0, 18.48, .08, .25, white, 'lit');
    for (const s of sides) {
      k.box(s * 9.42, 1.28, 0, .16, 2.54, 2.81, iron);
      k.box(s * 5.06, 1.05, 1.29, 8.62, 2.1, .22, white);
      k.box(s * 5.06, 1.38, 1.44, 8.09, .97, .07, glass);
      k.box(s * 5.06, .5, 1.44, 8.62, .27, .09, sea);
      k.box(s * 5.02, 1.38, 1.444, .08, .97, .081, iron);
      k.box(s * 1.62, 1.21, .38, .07, 2.43, .07, gold, 'metal');
      k.box(s * 6.38, -.49, 0, 3.27, .43, 1.92, ink);
      for(const t of sides) {
        k.box(s*5.06+t*2.15,1.38,1.444,.09,.97,.081,iron);
        k.box(s*6.38+t*1.1,-.595,0,.9,.9,1.61,ink);
      }
    }
    seat(k, 0, 0, -.84, 14.25, 0, sea);
  }));
};}
export function metroDoors(count:number):Builder {return k=> each(count, i => {
  k.box((i - Math.floor((count-1)/2)) * (stock.metro.length+stock.metro.gap), 1.02, 1.429, .74, 2.05, .102, zinc, 'metal');
  k.box((i - Math.floor((count-1)/2)) * (stock.metro.length+stock.metro.gap), 1.43, 1.448, .53, .77, .07, ink);
  k.box((i - Math.floor((count-1)/2)) * (stock.metro.length+stock.metro.gap), .5, 1.449, .74, .24, .048, sea);
});


}
export const subwayCar=metroShell(6),doorLeaf=metroDoors(6);
// The camera, floor collision and passenger poses all share these cabin plans.
export function flightCabin(type?:PlaneType):Builder {
  const {width:w,length:l,rows,pitch,seats,aisles,headroom:h}=cabinPlan(type);
  return k=>{
    const a=w/2;
    k.box(0,-.055,0,w,.11,l,0x293d54,'slate');
    k.box(0,h+.062,0,w,.124,l,cream);
    for(const s of sides){
      k.box(s*a,.435,0,.095,.87,l,0xc0c7ca);
      k.box(s*a,(h+1.48)/2,0,.09,h-1.48,l,cream);
      k.box(s*(a-.23),h-.148,0,.55,.31,l,white,'plain',0,0,s*.14);
      k.box(s*(a-.51),h-.135,0,.067,.07,l,lamp,'lit');
      k.box(0,h/2,s*(l/2-.07),w,h,.14,cream);
      k.box(0,.91,s*(l/2-.16),.86,1.82,.06,0x647787,'metal');
      k.box(0,1.38,s*(l/2-.21),.34,.4,.06,glass);
      for(const t of sides){
        const z=t*(l/2-.74);
        k.box(s*a,1.17,z,.084,.63,1.48,cream);
        k.box(s*(a-.09),1.27,z,.025,.42,.24,glass);
        k.box(s*(a-.1),.85,z,.048,.077,.42,red);
      }
    }
    for(const aisle of aisles) for(const t of sides) strip(k,aisle+t*.286,.006,0,.027,l-.36,gold);
    const panel=(l-2.8)/rows;
    each(rows,i=>{
      const z=(i-(rows-1)/2)*panel;
      for(const s of sides) {
        for(const t of sides){
          k.box(s*a,1.17,z+t*(panel+.33)/4,.11,.62,(panel-.33)/2,cream);
          k.box(s*a,1.17+t*.255,z,.11,.1,.34,cream);
        }
        k.box(s*(a-.19),h-.37,z,.11,.13,.16,0x93a0a9);
      }
      const v=(i-(rows-1)/2)*pitch;
      for(const x of seats) {
        k.box(x,.165,v,.37,.33,.31,iron,'metal');
        k.box(x,.3865,v,.518,.127,.533,0x244962);
        k.box(x,.869,v+.215,.509,.9,.13,0x193e5b,'plain',0,.106);
        k.box(x,1.275,v+.26,.41,.19,.17,0x8eabbc);
        k.box(x,1.02,v+.313,.362,.217,.024,ink,'plain',0,.106);
        k.box(x+.26,.659,v,.052,.066,.519,zinc);
      }
    });
    for(const s of sides) {
      const span=type==='g650'?15.18:type==='737'?17.9:type==='777'?32.4:type==='747'?34.225:39.875;
      k.box(s*(a+span)/2,-.44,1,span-a,.17,1.19,0xcdd5d9,'metal',-s*.28,0,s*.042);
    }
  };
}
export const cabin=flightCabin();
