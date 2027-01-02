// Floor, mesh and visitors use these same tread boundaries and seat centres.
export const promenade=Array.from({length:27},(_,i)=>{
  const up=i<13;
  const depth=up?3.32/13:.76;
  return {z:up?9.92-(i+.5)*depth:4.64-(i-12.5)*depth,depth,
    top:.13+2.25*(up?(i+1)/13:(27-i)/14)};
});
export function terraceChair(slot:number) {
  const x=slot<0?-3.6:3.6, z=Math.abs(slot)===2?-3.32:1.75;
  const angle=slot===0?0:Math.sign(x)*Math.PI*.4;
  const dx=Math.sin(angle), dz=Math.cos(angle);
  return {x:x-.96*dx,z:z-.96*dz,dx,dz};
}
