import type { Service } from '@/components/game/roam/assetPacks/streets/service';

// Opt-in, local Web Audio. A single noise buffer feeds the traffic, pump and short impacts.
export function foley(){
  const audio=new AudioContext();
  const output=audio.createGain();
  output.gain.value=.45;
  output.connect(audio.destination);
  const buffer=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate);
  const samples=buffer.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  function noise(center:number,width:number){
    const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
    src.buffer=buffer;
    src.loop=true;
    filter.type='bandpass';
    filter.frequency.value=center;
    filter.Q.value=width;
    src.connect(filter).connect(gain).connect(output);
    gain.gain.value=0;
    src.start();
    return gain.gain;
  }
  const street=noise(223,.63), hiss=noise(3100,.74), shoe=noise(543,.98);
  function impact(hz:number,seconds:number,gain:number){
    const tone=audio.createOscillator(),level=audio.createGain(),t=audio.currentTime;
    tone.frequency.value=hz;
    level.gain.setValueAtTime(0,t);
    level.gain.linearRampToValueAtTime(gain,t+.004);
    level.gain.exponentialRampToValueAtTime(.0001,t+seconds);
    tone.connect(level).connect(output);
    tone.start(t);
    tone.stop(t+seconds);
  }
  let paid=false,handed=false,step=-1;
  return {
    active(on:boolean){
      if(on)void audio.resume();
      else void audio.suspend();
    },
    update(s:Service){
      const t=audio.currentTime,f=s.progress;
      const tap=s.phase==='payment'&&f>=.36;
      const down=s.phase==='handover'&&f>=.538;
      const brew=s.phase==='preparing'&&!s.pumpPaused&&f>=.205&&f<.858;
      if(tap&&!paid)impact(1276,.159,.119);
      if(down&&!handed){
        impact(297,.096,.095);
        impact(s.menu.kind==='coffee'?1744:568,.071,.037);
      }
      paid=tap;handed=down;
      const foot=(s.phase==='approach'||s.phase==='depart')?Math.floor(s.elapsed/.474):-1;
      if(foot>=0&&foot!==step){
        shoe.cancelScheduledValues(t);
        shoe.setValueAtTime(.135,t);
        shoe.exponentialRampToValueAtTime(.0001,t+.124);
      }
      step=foot;
      const bus=Math.max(0,1-Math.abs((s.clock*4.54+26)%84-42)/12);
      street.setTargetAtTime(.045+.135*bus,t,.13);
      const volume=s.menu.kind==='coffee'?.109:s.menu.kind==='ticket'?.027:.048;
      hiss.setTargetAtTime(brew?volume*(1+.092*Math.cos(s.clock*28)):0,t,.042);
    },
  };
}
