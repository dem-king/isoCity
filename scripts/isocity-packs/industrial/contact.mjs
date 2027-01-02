import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve,join } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { build } from 'esbuild';
const out='public/assets/isocity-packs/industrial/';
const page=readFileSync(out+'index.html','utf8');
const dir=mkdtempSync(resolve('scripts/isocity-packs/industrial','.activity-'));
const chrome=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
try{
  const path=join(dir,'frames.html');
  writeFileSync(path,page+`<script>
  window.addEventListener('load',()=>{
    try {
      const byId=id=>document.getElementById(id);
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      const select=document.querySelector('select');
      const w=580,h=322;
      canvas.width=2*w+36;
      canvas.height=(h+55)*3+12;
      ctx.fillStyle='#f7f5ee';ctx.fillRect(0,0,canvas.width,canvas.height);
      function shot(i,title,model,progress,first=false,mirror=false,dark=false){
        byId('reset').click();
        select.selectedIndex=[...select.options].findIndex(o=>o.textContent.endsWith('　'+model));
        if(select.selectedIndex<0) throw Error(model);
        select.dispatchEvent(new Event('change'));
        byId('demo').click();
        if(first)byId('pov').click();
        if(mirror)byId('mirror').click();
        if(dark)byId('night').click();
        byId('progress').value=progress;
        byId('progress').dispatchEvent(new Event('input'));
        const x=12+i%2*(w+12),y=12+Math.floor(i/2)*(h+55);
        const src=document.querySelector('canvas'),height=src.width*h/w;
        ctx.drawImage(src,0,(src.height-height)/2,src.width,height,x,y,w,h);
        ctx.fillStyle='#18443e';
        ctx.font='600 18px system-ui';ctx.fillText(model+'　/　'+title,x+5,y+h+29);
      }
      shot(0,'装车出库','仓库',167);
      shot(1,'沿标线进厂','锯齿顶厂房',221);
      shot(2,'倒车卸货','化工厂',351,false,true);
      shot(3,'农机出库','农机库',178);
      shot(4,'工人视角','蔬菜温室',339,true);
      shot(5,'夜班返仓','货运仓库',802,false,false,true);
      document.body.textContent=canvas.toDataURL('image/webp',.94);
    } catch(e) { document.body.textContent=String(e); }
  })
  </script>`);
  const live=process.argv.includes('--live');
  if(live){
    const bundle=await build({entryPoints:['scripts/isocity-packs/industrial/live.ts'],platform:'browser',format:'iife',
      bundle:true,alias:{'@':'./src'},write:false,minify:true,define:{'process.env.NODE_ENV':'"production"'}});
    writeFileSync(path,'<!doctype html><meta charset="utf-8"><body><script>window.onerror=msg=>document.body.textContent=msg;</script><script>'+
      bundle.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>');
  }
  const result=spawnSync(chrome,['--headless','--disable-background-networking','--disable-extensions','--no-first-run',
    '--user-data-dir='+join(dir,'profile'),'--use-angle=swiftshader','--enable-unsafe-swiftshader',
    '--window-size=960,780','--dump-dom',pathToFileURL(path).href],
    {encoding:'utf8',timeout:85000,maxBuffer:16000000});
  const data=result.stdout.match(/<body[^>]*>data:image\/webp;base64,([A-Za-z0-9+/=]+)/)?.[1];
  if(result.status||!data||/Shader Error/.test(result.stderr))throw Error(result.stdout.slice(-600)+result.stderr.slice(-1000));
  const img=Buffer.from(data,'base64');
  if((await sharp(img).stats()).channels[0].stdev<6)throw Error('Blank captures');
  writeFileSync(out+(live?'live.webp':'activity.webp'),img);
  console.log(live?'Rendered 4 game layer checks':'Rendered 6 activity previews');
}finally{rmSync(dir,{recursive:true,maxRetries:4});}
