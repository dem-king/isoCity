import type { Builder } from '../../realisticAssets/geometry';
import { type, oak, iron, ebony, cream, steel, teal, sides } from './craft';
import { concessions } from './service';
import { food, staffedFood } from './food';

export function checkoutStand(id:keyof typeof food):Builder {
  const draw:Builder=id in staffedFood ? staffedFood[id as keyof typeof staffedFood] : food[id];
  const {kind,pickup:[x,y,z]}=concessions[id];
  return k=>{
    draw(k);
    if(x>1){
      k.box(1.47,.985,0,.993,.069,.939,oak,'wood');
      for(const sign of sides){
        k.box(1.836,.479,sign*.361,.047,.958,.046,steel,'metal');
        k.beam(1.839,.519,.358*sign,1.321,.959,.358*sign,.036,iron,'metal');
      }
      k.box(1.839,.168,0,.036,.044,.764,steel,'metal');
      k.box(1.46,.839,.431,.903,.184,.055,teal);
      type(k,'PICK UP',1.461,.84,.465,.713,.11,cream);
    }
    if(!k.near) return;
    const u=x+.441, v=z+.229;
    k.box(u,y+.027,v,.185,.054,.196,iron,'metal');
    k.box(u,y+.091,v-.007,.169,.054,.226,ebony,'metal',.0,.319);
    k.box(u,y+.121,v,.136,.011,.141,0x195754,'lit',.0,.319);
    k.box(u,y+.124,v-.09,.147,.009,.018,iron,'metal',0,.319);
    k.box(x,y+.005,z+.074,.271,.01,.284,0x42655b);
    if(kind==='cone'||kind==='floss'){
      k.drum(x,y+.019,z-.239,.103,.038,steel,'metal');
      k.drum(x,y+.038,z-.239,.058,.048,iron,'metal');
    }
  };
}
