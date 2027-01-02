// Finished tread centres in metres. A landing replaces one ordinary tread.
function steps(count:number, start:number, end:number, from:number, to:number, every:number, landing:number) {
  const extra=Math.floor((count-1)/every)*landing;
  const depth=(Math.abs(end-start)-extra)/count, direction=Math.sign(end-start);
  let edge=start;
  return Array.from({length:count},(_,i)=>{
    const run=depth+((i+1)%every===0 && i<count-1?landing:0);
    const z=edge+direction*run/2;
    edge+=direction*run;
    return {z,run,y:from+(to-from)*(i+1)/count};
  });
}
export const cascadeSteps=steps(30,9.9,-9.9,.19,4.98,10,1.2);
export function slideSteps(height:number,water:boolean) {
  const base=water?.22:.15;
  const count=Math.ceil((height-base)/.174);
  const run=.255*count+(count>19?.91:0);
  return steps(count,-1.81-run,-1.81,base,height,count===19?19:18,.91);
}
