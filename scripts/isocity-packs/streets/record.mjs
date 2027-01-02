// Offline render of a complete sale, using the live simulation and its camera presets.
import { buildSync } from 'esbuild';
import { mkdtempSync, writeFileSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
const temp=mkdtempSync(join(tmpdir(),'streets-coffee-'));
const chrome=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
try {
  const script=buildSync({stdin:{resolveDir:process.cwd(),contents:`
    import * as THREE from 'three';
    import { marketScene } from './scripts/isocity-packs/streets/market';
    const r=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    r.shadowMap.enabled=true;
    r.shadowMap.type=THREE.PCFSoftShadowMap;
    const square=marketScene(r,'food_coffee');
    square.resize(864,486,1);
    const f=document.createElement('canvas');
    f.width=864;f.height=486;
    const ctx=f.getContext('2d');
    const stages={approach:'顾客上前',order:'确认订单',payment:'感应付款',recipe:'准备咖啡',preparing:'萃取浓缩咖啡',ready:'准备交杯',handover:'递到取杯区',depart:'取杯离开'};
    square.camera(4);
    const frames=[];
    for(let i=0;i<320;i++){
      const s=square.state;
      if(i===110)square.camera(1);
      if(i===216)square.camera(5);
      if(i===256)square.camera(0);
      if(i===286)square.camera(6);
      square.paint();
      ctx.drawImage(r.domElement,0,0);
      ctx.fillStyle='#153e33ec';ctx.beginPath();ctx.roundRect(16,16,233,38,7);ctx.fill();
      ctx.fillStyle='#f9cc79';ctx.font='bold 16px sans-serif';ctx.fillText('街角咖啡车',30,41);
      ctx.fillStyle='#fff5dc';ctx.fillText(i>=286?'品尝咖啡':stages[s.phase],128,41);
      ctx.fillStyle='#ffd38b';ctx.fillRect(0,482,864*(i+1)/320,4);
      frames.push(f.toDataURL('image/jpeg',.91).split(',')[1]);
      square.advance(.05);
    }
    if(square.state.served!==1||square.state.sales!==12)throw Error('Sale did not complete');
    document.body.textContent='STARTFILM'+frames.join('~')+'ENDFILM';
  `},bundle:true,minify:true,write:false}).outputFiles[0].text;
  const html=join(temp,'video.html');
  writeFileSync(html,'<!DOCTYPE html><meta charset="utf-8"><body><script>'+script.replaceAll('</script','<\\/script')+'</script>');
  const res=spawnSync(chrome,['--headless','--disable-background-networking','--no-first-run','--disable-extensions','--user-data-dir='+join(temp,'profile'),'--use-angle=swiftshader','--enable-unsafe-swiftshader','--dump-dom',pathToFileURL(html).href],{encoding:'utf8',timeout:480000,maxBuffer:120000000});
  const data=res.stdout?.match(/STARTFILM([0-9A-Za-z~+/=]+)ENDFILM/);
  if(!data)throw Error(String(res.error||res.stderr.slice(-1400)));
  const input=Buffer.concat(data[1].split('~').map(s=>Buffer.from(s,'base64')));
  const encode=spawnSync('ffmpeg',['-hide_banner','-y','-loglevel','error','-f','image2pipe','-framerate','20','-vcodec','mjpeg','-i','-','-an','-vcodec','libx264','-threads','2','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart','public/assets/isocity-packs/streets/coffee.mp4'],{input});
  if(encode.status!==0) throw Error(String(encode.error||encode.stderr));
  console.log('coffee.mp4 / 320 frames / 16 seconds');
}finally{rmSync(temp,{recursive:true,force:true});}
