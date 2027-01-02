import { type TreeBuilder, type Point, radial, TAU } from './builder';
import { frangipani, flower, pendants, sprig } from './flowers';

function roots(b: TreeBuilder, radius: number, wood: number) {
  if (!b.close) return;
  for (let i=0; i<5; i++) {
    b.limb([0, radius*(1.3+.64*Math.cos(i*4)), 0], radial(i*1.29, radius*(1.9+.3*Math.sin(i)), -.014),
      radius*.78, radius*.21, 4, wood);
  }
}

// Fan sprays around the tip, not the camera. Outer tufts share the dominant
// branch angle, so the crown keeps its habit as the detail level changes.
function fan(b: TreeBuilder, p: Point, a: number, w: number, h: number, light: number, tint?: number) {
  b.spray(p, a, .19 + Math.sin(2*a)*.28, w, w, light, tint);
  b.spray(p, a+.18, 1.24, w, h, light*1.08, tint);
  b.spray(p, a+1.62, 1.72, w*.93, h, light*.94, tint);
}

type Crown = {
  wood: number; trunk: number; fork: number; leader: number; spread: number;
  // Eight limb ends, ordered in a spiral around the trunk, from skirt to top.
  levels: number[]; radii: number[]; tuft: number; depth: number;
};

const crowns: Record<string, Crown> = {
  // Low, thick trunk, heavy lateral limbs, lobed upper crown.
  tree_oak: {
    wood: 0x604231, trunk: .039, fork: .225, leader: .78, spread: .334,
    levels: [.46,.49,.43,.58,.68,.67,.76,.81], radii: [.93,1,.96,.91,.85,.82,.59,.56], tuft: .21, depth: .19,
  },
  // Vase-shaped, almost vertical scaffold limbs open into an umbrella.
  tree_elm: {
    wood: 0x78523e, trunk: .028, fork: .35, leader: .92, spread: .37,
    levels: [.67,.69,.64,.76,.74,.87,.85,.89], radii: [.93,.89,1,.87,.92,.6,.62,.48], tuft: .191, depth: .117,
  },
  tree_linden: {
    wood: 0x715242, trunk: .027, fork: .19, leader: .91, spread: .21,
    levels: [.334,.414,.4,.518,.59,.652,.738,.818], radii: [1,.95,1,.93,.84,.83,.62,.54], tuft: .218, depth: .209,
  },
  tree_camphor: {
    wood: 0x695343, trunk: .025, fork: .32, leader: .865, spread: .228,
    levels: [.51,.475,.553,.63,.684,.728,.795,.846], radii: [.72,.88,.81,.94,1,.91,.62,.49], tuft: .184, depth: .164,
  },
  tree_cherry: {
    wood: 0x5c3833, trunk: .026, fork: .233, leader: .86, spread: .348,
    levels: [.47,.49,.55,.615,.69,.74,.77,.836], radii: [.78,.81,.86,1,.83,.75,.54,.35], tuft: .18, depth: .169,
  },
  tree_jacaranda: {
    wood: 0x685044, trunk: .022, fork: .27, leader: .842, spread: .316,
    levels: [.56,.515,.545,.59,.707,.762,.74,.81], radii: [.97,.87,.78,1,.74,.75,.68,.51], tuft: .19, depth: .175,
  },
  tree_magnolia: {
    wood: 0x744736, trunk: .023, fork: .22, leader: .846, spread: .247,
    levels: [.459,.446,.483,.616,.61,.725,.75,.793], radii: [.94,1,.88,.91,.98,.79,.64,.54], tuft: .18, depth: .176,
  },
  tree_dogwood: {
    wood: 0x7d5741, trunk: .02, fork: .238, leader: .915, spread: .332,
    levels: [.421,.45,.53,.683,.69,.713,.847,.855], radii: [.94,.85,.99,.88,.86,.81,.52,.33], tuft: .22, depth: .138,
  },
  tree_fruit: {
    wood: 0x805034, trunk: .031, fork: .179, leader: .79, spread: .292,
    levels: [.433,.494,.48,.538,.66,.697,.7,.76], radii: [.84,.87,.89,.98,.89,.77,.7,.57], tuft: .208, depth: .224,
  },
};

function branching(b: TreeBuilder, type: string, c: Crown) {
  const { close, limb } = b;
  const { wood, trunk, fork, leader } = c;
  const crotch: Point = [type === 'tree_oak' ? -.025 : .009, fork, -.008];
  const apex: Point = [-.012, leader, .015];
  roots(b, trunk, wood);
  limb([0,-.013,0], crotch, trunk, trunk*.74, close ? 8 : 4, wood);
  limb(crotch, apex, trunk*.76, trunk*.14, close ? 6 : 3, wood);
  const fruiting = type === 'tree_fruit' || type === 'tree_magnolia' || type === 'tree_dogwood';
  for (let i=0; i<8; i++) {
    const a = i*2.4 + .1*Math.sin(i*12);
    const r = c.spread * c.radii[i], y = c.levels[i];
    const p = radial(a, r, y);
    const base = type === 'tree_linden' || type === 'tree_camphor' ? y-.12 : fork+(y-fork)*.63*(i/7);
    const t = (base-fork)/(leader-fork);
    const start: Point = [crotch[0]*(1-t)+apex[0]*t,base,crotch[2]*(1-t)+apex[2]*t];
    const light = .81 + .033*i;
    const w = c.tuft * (close ? 1 : 1.26), h = c.depth * (close ? 1 : 1.27);
    const twig = radial(a+.42,r*1.16,y-.06);
    const upper = radial(a-.44,r+.038,y+.068);
    if (close) {
      const knee = radial(a+.15, r*(type === 'tree_elm' ? .33 : .62), base+(y-base)*(type === 'tree_oak' ? .64 : .43));
      const branch = trunk*(.46-.31*t);
      limb(start,knee,branch,branch*.63,fruiting ? 3 : 5,wood);
      limb(knee,p,branch*.66,branch*.23,fruiting ? 3 : 4,wood);
      limb(knee,twig,branch*.43,branch*.14,3,wood);
      if (!fruiting) limb(knee,upper,branch*.43,branch*.14,3,wood);
      fan(b,twig,a+.7,w*.69,h*.67,light*.89);
      fan(b,upper,a-.75,w*.64,h*.72,light*1.12);
      if (!fruiting) {
        fan(b,radial(a,r*.51,y+.015),a*.79,w*.72,h*.91,light*.78);
        // Smaller outlying sprays mark the finest branchlets at street level.
        for (const sign of [-1,1]) {
          const end = radial(a + sign*.38,r+w*.48,y-sign*h*.31);
          sprig(b,sign > 0 ? twig : upper,end,branch*.16,wood);
          b.spray(end,a+sign*.44,.65*sign,w*.38,h*.46,light*1.14);
        }
      }
    } else {
      // Two crossed, tapered triangles connect every distant tuft to the
      // stem even in side views. Reserve the saved faces for canopy volume.
      sprig(b,start,p,trunk*.52,wood);
      if (!fruiting && i%2===0) b.spray(radial(a,r*.51,y+.015),a*.79,.94,w,h,light*.91);
    }
    fan(b,p,a,w,h,light);
    // Connect each flower and fruit to the same branch end as its leaf fan.
    // Place the stems in the fan instead of distributing fruit on a sphere.
    const tip = (offset: number, reach: number, dy: number, from = p) => {
      const q = radial(a+offset,r+w*reach,y+h*dy);
      if (close) sprig(b,from,q,.0026,wood);
      return q;
    };
    if (type === 'tree_fruit') {
      if (close) {
        // A 4.2 m orchard crown spans .96 model units. A .021-unit apple
        // therefore measures roughly 9 cm, hanging just below its spur.
        const apple = (stem: Point, color: number) =>
          b.fruit(stem,[stem[0],stem[1]-.0096,stem[2]],.0105,.0096,color,4);
        const spur = tip(.08,.5,-.29);
        apple(spur,i%3 ? 0xf23a12 : 0xffae25);
        apple(tip(-.014,.58,-.22,spur),0xff5124);
        apple(tip(.46,.45,-.5,twig),0xef3019);
      } else b.spray(tip(0,.63,-.23),a,1.32,.025,.023,2.1,0xfc4a21);
    } else if (type === 'tree_magnolia' || type === 'tree_dogwood') {
      const large = type === 'tree_magnolia';
      const size = large ? .018 : .009;
      const outer = tip(.08,.7,.27);
      flower(b,outer,a,size,type);
      if (close) {
        flower(b,tip(.45,.56,-.07,twig),a+.58,size*.94,type);
        flower(b,tip(-.38,.44,.79),a-.27,size*.89,type);
        // A small group of blooms behind the sculpted outer flower keeps
        // the clusters visible as the camera recedes.
        b.spray(outer,a,-1.06+.35*Math.sin(a),large ? .032 : .025,.022,1.72,large ? 0xffe3dc : 0xffffea);
        if (!large) {
          flower(b,tip(.15,.59,.36,outer),a+.45,size,type);
          flower(b,tip(.02,.61,.15,outer),a-.58,size*.91,type);
        }
      }
    } else if (close && type === 'tree_cherry') {
      // Buds and fine dark shoots break through the shell of pink blossom.
      const bud = radial(a,r+.106,y+.093);
      limb(p,bud,.003,.001,3,wood);
      for (let j=0; j<3; j++) b.spray(radial(a+.072*j,r+.106,y+.093-j*.039),a+j,1,.046,.054,1.2);
    } else if (close && type === 'tree_jacaranda') {
      b.spray(tip(0,.42,-.57),a,-.74,.105,.115,1.37,0x71a348);
      for (let j=0; j<2; j++) {
        const q = tip(.18*(j-.5),.79,.27*j-.21);
        b.spray(q,a+j*.69,-1.13,.034,.052,1.55,j===1 ? 0xb491fa : 0x9875dc);
      }
    }
  }
  fan(b,apex,1.14,c.tuft*(close ? 1 : 1.22),c.depth*1.03,1.16);
  if (close && type === 'tree_magnolia') {
    for (let j=0; j<5; j++) {
      const q = radial(j*2.4,.106,leader+.095);
      sprig(b,apex,q,.0026,wood);
      flower(b,q,j*2.4,.018,type);
    }
  }
}

function birch(b: TreeBuilder) {
  const white = 0xece2d2;
  b.limb([0,-.01,0],[0,.961,0],.016,.002,b.close ? 7 : 4,white);
  if (b.close) {
    // Broken transverse marks on the silvery bark, narrower up the trunk.
    for (let i=0; i<22; i++) {
      const y = .023+i*.025, r = .0162-.0144*y, a = i*2.4;
      const p = b.vertex(radial(a-.56,r,y),1,.5,.5,0x514139);
      b.vertex(radial(a,r+.001,y+.006),1,.5,.5,0x645546);
      b.vertex(radial(a+.56,r,y+.003),1,.5,.5,0x52423b);
      b.vertex(radial(a,r+.001,y-.003),1,.5,.5,0x392d29);
      b.tri(p,p+1,p+2);
      b.tri(p,p+2,p+3);
    }
  }
  for (let i=0; i<10; i++) {
    const a = i*2.4, y = .42+.052*i, r = .171-.009*i;
    const knee = radial(a,r,y+.025);
    if (b.close) b.limb([0,y-.16,0],knee,.006-.00031*i,.0018,3,white);
    else sprig(b,[0,y-.16,0],knee,.006,white);
    if (!b.close && i<8) b.spray(radial(a,r*.45,y),a,.53,.144,.158,1.08);
    const leaf = radial(a,r*1.08,y-.014);
    b.spray(leaf,a,-1.26,.092,.139,.99);
    b.spray(knee,a+1.52,1.44,.095,.102,1.06);
    if (b.close) {
      for (const sign of [-1,1]) {
        const twig = radial(a+.62*sign,r*.76,y-.04);
        b.limb(knee,twig,.002,.001,3,0x78675b);
        fan(b,twig,a+sign,.078,.115,.9);
        fan(b,radial(a+.18*sign,r*.67,y+.029),a+sign,.101,.097,1.02);
      }
    }
  }
  fan(b,[.008,.922,0],1,.102,.107,1.18);
}

function cluster(b: TreeBuilder) {
  for (let i=0; i<5; i++) {
    const a = TAU*i/5, y = .68 + .11*Math.sin(i*7.9);
    const p = radial(a,.219,y), knee = radial(a,.135,y*.57);
    const root = radial(a,.041,-.015);
    if (b.close) {
      b.limb(root,knee,.014,.009,5,0x784c35);
      b.limb(knee,p,.009,.004,4,0x815b3b);
      for (let j=0; j<4; j++) {
        const twig = radial(a+.65*Math.cos(j*2.4),.15+.15*Math.sin(j*1.34),y-.111+j*.069);
        b.limb(knee,twig,.005,.002,3,0x785635);
        fan(b,twig,a+j,.145,.145,.84+j*.073);
        const end = radial(a+.67*Math.cos(j*2.4),.324,y-.121+j*.081);
        b.limb(twig,end,.002,.001,3,0x805536);
        fan(b,end,a+j,.094,.084,.89+j*.06);
      }
    } else b.limb(root,p,.014,.004,3,0x764d31);
    fan(b,p,a,.215,.199,.97);
    b.spray(radial(a,.263,y-.102),a,-.41,.165,.196,.85);
    b.spray(radial(a,.154,y+.071),a,1.24,.19,.155,1.09);
  }
  fan(b,[0,.802,0],1,.246,.217,1.18);
}

function willow(b: TreeBuilder) {
  const wood = 0x645136;
  const fork: Point = [-.022,.259,.004];
  b.limb([0,-.016,0],fork,.033,.024,b.close ? 7 : 4,wood);
  roots(b,.033,wood);
  // Long individual weeping curtains are anchored to arches on two levels.
  for (let i=0; i<10; i++) {
    const a = i*2.4, r = i < 6 ? .34 : .182;
    const y = .691+.05*Math.sin(i*4)+(i < 6 ? 0 : .196);
    const apex = radial(a,r*.65,y), end = radial(a,r,y-.077);
    if (b.close) {
      const bend = radial(a-.24,r*.46,y-.218);
      b.limb(fork,bend,.013,.008,4,wood);
      b.limb(bend,apex,.009,.004,4,wood);
      b.limb(apex,end,.004,.0015,3,wood);
    } else sprig(b,fork,apex,.014,wood);
    b.spray(apex,a,-.16,.206,.225,1.16);
    b.spray(radial(a,r+.016,y-.26),a,-1.39,b.close ? .129 : .202,.289+.046*Math.cos(a),.92);
    b.spray(radial(a+.22,r*.91,y-.24),a+.63,-1.23,.154,.247,1);
    if (b.close) {
      for (let j=0; j<4; j++) {
        const dir = a+.28*Math.sin(j*4);
        const length = Math.min(y-.105,.37+.23*(.5+.5*Math.sin(7*i+j*2.4)));
        const edge = radial(dir,r+.018+.05*Math.cos(j),y-.08);
        b.limb(apex,edge,.0027,.001,3,wood);
        const center = radial(dir+j*.7,length*.054,edge[1]-length*.49);
        center[0] += edge[0];
        center[2] += edge[2];
        b.spray(center,dir+j*.7,-1.46,.079,length*.5,.76+j*.104);
      }
      fan(b,apex,a,.165,.124,1.05);
    }
  }
  b.spray([0,.899,0],1,.47,.23,.206,1.23);
  b.spray([0,.912,0],3.7,.58,.21,.188,1.18);
}

export function broadleaf(b: TreeBuilder, type: string) {
  switch (type) {
    case 'tree_birch': return birch(b);
    case 'tree_willow': return willow(b);
    case 'tree_cluster': return cluster(b);
    case 'tree_frangipani': return frangipani(b);
    case 'tree_wisteria': return pendants(b);
    default: return branching(b,type,crowns[type]);
  }
}
