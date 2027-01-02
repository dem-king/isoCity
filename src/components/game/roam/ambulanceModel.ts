import type { EmergencyVehicle } from '../types';

export type RescuePart = (paint: number, length: number, height: number, width: number, up: number,
  ahead?: number, side?: number, tilt?: number, layer?: 'round' | 'light' | 'wheel') => void;
const sides = [-1, 1] as const;
const white = 0xf6f5ee, ink = 0x213342, chrome = 0xc5cfd4, red = 0xd62639;
const glass = 0x284659, teal = 0x087d82, yellow = 0xffc340;

// High roof box ambulance, lifting rear shutter and a low loading sill.
export function ambulanceBody(p: RescuePart, v: EmergencyVehicle, near: boolean, open: number) {
  const active = v.state !== 'treating' && v.state !== 'admitting';
  p(ink, .266,.013,.095,.023);
  p(white,.102,.037,.099,.042,.083);
  p(glass,.073,.042,.094,.079,.068);
  p(white,.081,.008,.102,.102,.069);
  p(white,.007,.047,.096,.078,.104,0,.26);
  p(glass,.003,.035,.085,.081,.109,0,.26);
  p(white,.181,.009,.109,.126,-.045);
  p(white,.009,.097,.106,.075,.039);
  p(chrome,.18,.006,.107,.03,-.045);
  const flash = Math.sin(v.flashTimer * 1.65) > 0;
  for (const sign of sides) {
    p(white,.176,.094,.006,.076,-.046,sign*.051);
    p(red,.245,.013,.002,.052,-.011,sign*.054);
    p(red,.047,.014,.002,.094,-.047,sign*.054);
    p(red,.014,.047,.002,.094,-.047,sign*.054);
    const on = active && flash === (sign === 1);
    const color = sign < 0 ? (on ? 0xff4550 : 0x902436) : (on ? 0x55caff : 0x255e95);
    p(color,.018,.011,.036,.137,.029,sign*.024,0,on ? 'light' : undefined);
    p(color,.016,.008,.01,.131,-.122,sign*.049,0,on ? 'light' : undefined);
    if (!near) continue;
    for (const x of [.088,-.086]) {
      p(0x20232b,.037,.037,.015,.0185,x,sign*.046,0,'wheel');
      p(chrome,.021,.021,.016,.0185,x,sign*.046,0,'wheel');
      p(ink,.009,.009,.017,.0185,x,sign*.046,0,'wheel');
    }
    p(white,.005,.041,.005,.079,.049,sign*.047);
    p(ink,.009,.013,.005,.079,.10,sign*.057);
    p(chrome,.003,.004,.014,.075,.098,sign*.051);
    p(ink,.012,.002,.002,.063,.059,sign*.05);
    p(glass,.035,.033,.002,.091,-.099,sign*.054);
    p(0xffedb5,.004,.012,.021,.048,.134,sign*.034,0,'light');
    p(red,.006,.024,.009,.048,-.134,sign*.049,0,'light');
    for (let i=0; i<10; i++) p(i%2 ? red : yellow,.016,.005,.002,.039,.025-i*.016,sign*.054);
  }
  p(ink,.004,.021,.049,.043,.134);
  p(chrome,.008,.008,.106,.026,.133);
  p(chrome,.014,.007,.102,.023,-.134);
  const height = .09 - .087*open;
  p(white,.005,height,.094,.122-height/2,-.134);
  if (open < .18) {
    for (const s of sides) p(glass,.002,.028,.036,.092,-.137,s*.022);
    p(red,.002,.014,.093,.055,-.137);
    p(ink,.002,.006,.023,.066,-.137);
  }
  if (near) {
    p(0xe4eff7,.095,.006,.072,.134,-.026);
    p(red,.051,.002,.016,.138,-.026);
    p(red,.016,.002,.051,.138,-.026);
    for (let i=0;i<3;i++) p(chrome,.002,.002,.045,.036+i*.006,.137);
    if (open > .1) {
      p(0xffefcf,.055,.003,.013,.12,-.082,0,0,'light');
      p(0x5c858d,.004,.079,.091,.076,.031);
      p(glass,.004,.027,.049,.097,.028);
      for (const s of sides) {
        p(0x507485,.14,.073,.003,.079,-.048,s*.047);
        p(white,.123,.022,.013,.10,-.042,s*.039);
        p(teal,.115,.013,.014,.101,-.042,s*.038);
        p(0x587282,.104,.018,.02,.042,-.041,s*.035);
        p(0x93bdc6,.106,.007,.021,.054,-.041,s*.035);
      }
    }
  }
}

const skin = [0xe8a679, 0xab6949, 0xf2c09b];
export function patient(p: RescuePart, id: number, base: number) {
  const tone = skin[id % skin.length];
  const shirt = [0x6255a2,0xd58432,0xc35361,0x3784a3][id % 4];
  p(white,.022,.006,.028,base+.003,.035,0,0,'round');
  p(tone,.014,.013,.014,base+.011,.034,0,0,'round');
  p(0x432d24,.01,.012,.015,base+.01,.039,0,0,'round');
  p(shirt,.032,.016,.023,base+.008,.008,0,0,'round');
  for (const s of sides) {
    p(ink,.036,.011,.009,base+.006,-.022,s*.006,0,'round');
    p(tone,.023,.007,.007,base+.01,.005,s*.012,0,'round');
    p(ink,.0016,.001,.0015,base+.017,.034,s*.003);
  }
  if (base > .02) {
    p(0x70c6cb,.059,.018,.032,base+.009,-.017,0,.068,'round');
    p(white,.006,.003,.031,base+.019,.006);
  }
}

export function medicalTeam(p: RescuePart, v: EmergencyVehicle, walking: boolean, hide: boolean) {
  const time = v.rescue?.elapsed ?? 0;
  const care = v.state === 'treating';
  const step = walking ? Math.sin(time*10.4) : 0;
  p(yellow,.113,.005,.035,.035);
  p(white,.103,.007,.033,.041);
  for (const side of sides) {
    p(chrome,.084,.003,.002,.051,0,side*.018);
    for (const sign of sides) {
      p(chrome,.081,.003,.003,.022,0,side*.014,sign*.34);
      p(chrome,.003,.015,.002,.044,sign*.041,side*.018);
      p(ink,.011,.011,.004,.0055,sign*.04,side*.014,0,'wheel');
    }
  }
  if (care) {
    // Bedside monitor, pulse trace and a fluid bag on a chrome pole.
    p(chrome,.002,.078,.002,.074,.028,-.021);
    p(chrome,.002,.002,.018,.112,.028,-.022);
    p(0x9fe0ed,.006,.018,.011,.102,.028,-.026);
    p(ink,.009,.024,.029,.074,.047,.018);
    p(0x1b4957,.002,.019,.023,.074,.042,.018);
    for (let i=0;i<9;i++) {
      const beat = (i+Math.floor(time*6))%9;
      p(0x48ffd2,.001,beat===3?.011:.0018,.002,.074+(beat===4?-.003:0),.0405,.009+i*.0022,0,'light');
    }
  }
  for (const sign of sides) {
    if (hide && sign === -1) continue;
    const uniform = sign < 0 ? teal : 0x166485;
    const x = sign*.074;
    const nod = !walking ? Math.sin(time*3+sign)*.002 : 0;
    for (const s of sides) {
      const stride = s*step, foot = x+stride*.012;
      p(ink,.011,.041,.009,.023,x+stride*.006,s*.006,stride*.30,'round');
      p(0x27323a,.016,.006,.01,.004+Math.max(0,stride)*.004,foot-sign*.003,s*.006,0,'round');
      p(0xcbe69c,.012,.003,.01,.013,x+stride*.009,s*.006);
      p(uniform,.010,.024,.009,.057+nod,x-sign*.005,s*.013,-sign*.45,'round');
      p(uniform,.017,.009,.009,.047+nod,x-sign*.015,s*.014,sign*.24,'round');
      p(0x9be2e4,.008,.008,.008,.044+nod,x-sign*.022,s*.014,0,'round');
    }
    p(uniform,.021,.034,.027,.054,x,0,-sign*.09,'round');
    p(0xd0ee98,.021,.004,.027,.051,x);
    p(white,.002,.014,.018,.061,x+sign*.01);
    p(red,.002,.003,.011,.061,x+sign*.011);
    p(red,.002,.01,.003,.061,x+sign*.011);
    p(skin[sign+1],.016,.019,.017,.078+nod,x-sign*.003,0,0,'round');
    p(uniform,.019,.009,.019,.085+nod,x-sign*.002,0,0,'round');
    p(0xb9e8e8,.005,.008,.015,.075+nod,x-sign*.01,0,0,'round');
    for(const s of sides) p(ink,.001,.0015,.0015,.08+nod,x-sign*.011,s*.003);
  }
}
