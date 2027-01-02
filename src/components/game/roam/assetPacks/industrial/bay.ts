import type { Entry } from './common';

// Clear aisle lengths measured from each façade. Stop before the nearest
// rack, workbench, tank or end wall, including the visitor's body radius.
const depths: Partial<Record<Entry['type'], number>> = {
  factory_small: .43, factory_medium: .49, warehouse: .95, brick_workshop: .51,
  sawtooth_factory: 1, freight_depot: .82, vehicle_workshop: .81, microbrewery: .56,
  factory_large: 1.18, industrial_complex: .75, chemical_plant: .7, pipe_factory: .68,
  heavy_factory: .66, aircraft_hangar: .45, windmill: .38, farm_greenhouse: .71,
  farmhouse: .46, dairy_barn: .46, hay_barn: .55, tractor_shed: .32, dairy_plant: .35,
  watermill: .56, smokehouse: .53, feed_mill: .56, farmers_market: .49, farm_winery: .6,
  nuclear_plant: .34, sewage_treatment: .29, water_treatment: .23, desalination_plant: .33,
  waste_transfer_station: .54, logistics_center: .38,
};
export const hasIndustrialDoor = (type: Entry['type']) => depths[type] !== undefined;
export const isDispatchSite = (type: Entry['type']) =>
  type === 'warehouse' || type === 'freight_depot' || type === 'tractor_shed' || type === 'logistics_center';

export function bayFor(d: Entry) {
  if (!d.portal) return;
  const type = (d.reuseOf?.split(':')[1] ?? d.type) as Entry['type'];
  const { width, height, v } = d.portal;
  // Reserve a separate walking strip even with the truck mirrors extended.
  const motor = width >= .2 && height >= .18 && type !== 'aircraft_hangar';
  const barn = ['dairy_barn','hay_barn','farm_winery','farmhouse','watermill','smokehouse',
    'feed_mill','microbrewery','windmill'].includes(type);
  return { ...d.portal, depth: depths[type] ?? .22, apron: d.size / 2 - v,
    motor, walk: motor ? Math.min(.115, width / 2 - .028) : 0,
    finish: barn ? 'wood' : type === 'farm_greenhouse' || type === 'farmers_market' ? 'glass' : 'steel' };
}

export type Bay = NonNullable<ReturnType<typeof bayFor>>;

export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
export function ease(t: number) {
  const a = clamp01(t);
  return a * a * (3 - 2 * a);
}
export const walkOpening = (front: number) => ease((.162 - Math.abs(front)) / .103);

// Shared by the instanced game renderer and offline viewer. Segments roll
// into the lintel instead of extending above the roof at full opening.
type Part = (x:number,y:number,z:number,w:number,h:number,d:number,color:number,skin?:number)=>void;
export function shutter(p: Part, bay: Bay, open: number) {
  const {width:w, height:h, finish} = bay;
  const bottom = (h - .006) * clamp01(open);
  const wood = finish === 'wood', glass = finish === 'glass';
  const color = wood ? 0x965538 : glass ? 0x7ca3ac : 0x88969d;
  const trim = wood ? 0xe7d2a9 : 0x3c505b;
  p(0,(h + bottom)/2,-.004,w,h-bottom,.006,color);
  p(0,bottom+.003,-.003,w,.006,.01,trim);
  if (glass || wood) {
    for(const s of [-1,0,1]) p(s*w*.47,(h+bottom)/2,-.0005,.004,h-bottom,.003,trim);
  }
  for(let i=1;i<9;i++){
    const y = bottom + i*h/9;
    if(y < h-.002) p(0,y,-.004,w,.0016,.008,trim);
  }
}

export function aisle(p: Part, bay: Bay) {
  const { depth, width, motor, walk, apron } = bay;
  const end = depth - .026;
  if (motor) {
    for (const x of [-.059, .059]) p(x,.00018,(apron - end)/2,.004,.00024,apron+end-.04,0xf1c157);
    p(0,.00018,-end,.122,.00024,.005,0xf1c157);
    for(let i=.03;i<apron-.035;i+=.085) p(walk,.00018,i,.008,.00024,.04,0xf5ebca);
  }
  // Standing-height bench and terminal beyond the far end of the aisle.
  if(width < .15 || bay.finish !== 'steel') return;
  const u = width * .26, z = -depth + .022;
  p(u,.024,z,.061,.048,.033,0x40545b);
  p(u,.05,z,.066,.005,.038,0xc79962);
  p(u,.063,z-.008,.005,.024,.005,0x26373e);
  p(u,.073,z-.007,.029,.018,.004,0x20333b);
  p(u,.073,z-.004,.027,.016,.002,0xb4dae1,12);
  p(u,.0535,z+.01,.022,.002,.008,0x253d43);
}
