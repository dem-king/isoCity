import type { StreetDesign } from './index';

type Vendor = Extract<StreetDesign['type'], `food_${string}` | 'kiosk_ticket'>;
type Parcel = 'coffee' | 'cold' | 'cone' | 'bag' | 'box' | 'ticket' | 'floss' | 'fries';
export type Position = [number, number, number];
type Menu = {
  kind: Parcel;
  choices: [string, string];
  price: number;
  verb: string;
  // Model coordinates in metres, relative to the cart. +Z points toward the queue.
  pickup: Position;
  work: Position;
  seconds: number;
};

function counter(kind: Parcel, choices: [string,string], price: number, verb: string,
                 work: Position, seconds: number, pickup: Position = [1.32,1.02,0]):Menu {
  return { kind, choices, price, verb, work, seconds, pickup };
}

// Concrete interaction points are independent of sprite padding and of mesh bounds.
// Most display carts have a folding worktop to the right for contactless payment.
export const concessions = {
  food_coffee: counter('coffee',['单份浓缩','双份浓缩'],12,'萃取',[-.188,1.09,-.286],3.7,[.204,1,0]),
  food_icecream: counter('cone',['香草甜筒','草莓甜筒'],9,'挖球',[.24,1.15,-.205],2.65),
  food_lemonade: counter('cold',['原味柠檬水','薄荷柠檬水'],8,'调饮',[-.437,1.39,-.118],2.5,[.16,1.041,0]),
  food_burger: counter('box',['牛肉汉堡','芝士汉堡'],22,'烤制',[.47,1.214,-.18],4.6),
  food_sushi: counter('box',['三文鱼寿司','海苔卷'],18,'装盒',[.52,1.15,-.192],2.83),
  food_taco: counter('bag',['牛肉塔可','蔬菜塔可'],15,'加馅',[.425,1.24,-.184],2.82),
  food_tropical: counter('cold',['菠萝冰饮','椰青冰饮'],16,'调饮',[-.59,1.185,.452],2.9,[.21,1.041,.625]),
  food_fries: counter('fries',['海盐薯条','辣味薯条'],10,'起锅',[.505,1.38,-.351],3.45),
  food_corn_dog: counter('bag',['原味热狗','芝士热狗'],12,'起锅',[.51,1.38,-.351],3.6),
  food_cotton_candy: counter('floss',['草莓棉花糖','蓝莓棉花糖'],8,'卷糖',[.464,1.41,-.09],3.25),
  food_churros: counter('fries',['肉桂油条','可可油条'],11,'装杯',[.432,1.35,-.18],2.9),
  food_funnel_cake: counter('box',['糖霜花饼','莓果花饼'],14,'装盒',[.461,1.26,-.175],2.9),
  food_smoothie: counter('cold',['芒果果昔','莓果果昔'],16,'搅拌',[.556,1.365,-.16],3.1),
  food_slush: counter('cold',['蓝莓冰沙','蜜桃冰沙'],12,'接冰沙',[.554,1.443,-.32],3.3),
  food_fried_dough: counter('bag',['原味炸面点','糖霜炸面点'],10,'打包',[.445,1.258,-.163],2.8),
  food_candy: counter('bag',['水果软糖','什锦硬糖'],9,'称糖',[.6,1.263,-.315],2.7),
  food_gyro: counter('bag',['烤肉卷','香辣烤肉卷'],19,'包卷',[.12,1.193,-.16],3.52),
  food_crepe: counter('bag',['草莓可丽饼','香蕉可丽饼'],13,'折饼',[.431,1.33,-.176],2.62),
  food_waffle: counter('box',['蜂蜜华夫饼','奶油华夫饼'],15,'装盒',[.455,1.324,-.19],2.7),
  // The ticket kiosk is rotated by -π/8 to face one open bay along +Z.
  kiosk_ticket: counter('ticket',['普通门票','全天通票'],35,'出票',[-.165,1.323,1.75],1.96,[.108,1.116,1.821]),
} satisfies Record<Vendor,Menu>;

export type Station = keyof typeof concessions;
export type Phase = 'approach'|'order'|'payment'|'recipe'|'preparing'|'ready'|'handover'|'depart';
export const waiting = (p: Phase) => p==='order'||p==='recipe'||p==='ready';

/** Small deterministic state machine. Seconds advance only while the scene is active.
 * The queue advances on collection. The ledger records each delivered order once. */
export class Service {
  station: Station;
  phase: Phase='approach';
  elapsed=0;
  clock=0;
  orderAge=0;
  private auto=true;
  private stopped=false;
  paused=false;
  served=0;
  sales=0;
  mistake=false;
  constructor(station:Station='food_coffee'){ this.station=station; }
  get automatic(){return this.auto;}
  set automatic(on:boolean){
    this.auto=on;
    if(on) this.stopped=false;
  }
  get menu(){return concessions[this.station];}
  get flavor(){return [0,1,1,0,1,0,0,1][this.served%8];}
  priceFor(index:number){return this.menu.price+index*(this.station==='kiosk_ticket'?25:3);}
  get price(){return this.priceFor(this.flavor);}
  get item(){return this.menu.choices[this.flavor];}
  get duration(){
    switch(this.phase){
      case 'approach':return 1.55;
      case 'payment':return 1.52;
      case 'preparing':return this.menu.seconds+this.flavor*.58;
      case 'handover':return 2.64;
      case 'depart':return 1.27;
      default:return this.automatic?1.24:Infinity;
    }
  }
  get progress(){return Math.min(1,this.elapsed/this.duration);}
  // A metered espresso machine. Both the UI and the 3D stream use this gauge.
  get dose(){return this.menu.kind==='coffee'?(this.flavor?60:30):0;}
  get millilitres(){
    if(this.phase==='preparing')return this.dose*Math.max(0,Math.min(1,(this.progress-.205)/.653));
    return this.phase==='ready'||this.phase==='handover'||this.phase==='depart'?this.dose:0;
  }
  get pumpControl(){return !this.automatic&&this.phase==='preparing'&&this.dose>0&&this.progress<.858;}
  get pumpPaused(){return this.stopped;}
  togglePump(){
    if(this.paused||!this.pumpControl)return false;
    this.stopped=!this.stopped;
    return true;
  }
  private set(p:Phase){
    this.phase=p;
    this.elapsed=0;
    this.mistake=false;
  }
  // Wrong recipe and repeated input while busy cannot charge or complete an order.
  act(choice?:number){
    if(this.paused) return false;
    switch(this.phase){
      case 'order':this.set('payment');break;
      case 'recipe':
        if(choice!==this.flavor) {this.mistake=true;return false;}
        this.set('preparing');
        this.stopped=this.pumpControl;
        break;
      case 'ready':this.set('handover');break;
      default:return false;
    }
    return true;
  }
  tick(seconds:number){
    if(this.paused||!Number.isFinite(seconds)||seconds<=0) return;
    this.clock+=seconds;
    this.orderAge+=seconds;
    if(this.stopped)return;
    while(seconds>0){
      const remain=Math.max(0,this.duration-this.elapsed);
      if(seconds<remain){this.elapsed+=seconds;break;}
      seconds-=remain;
      switch(this.phase){
        case 'approach':this.set('order');break;
        case 'payment':this.set('recipe');break;
        case 'preparing':this.set('ready');break;
        case 'handover':this.set('depart');break;
        case 'depart':
          this.sales+=this.price;
          this.served++;
          this.orderAge=seconds;
          this.set('approach');
          break;
        default:this.act(this.flavor);
      }
    }
  }
}

