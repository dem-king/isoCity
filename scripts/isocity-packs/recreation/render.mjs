import { build } from 'esbuild';
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

const base='scripts/isocity-packs/recreation';
const out='public/assets/isocity-packs/recreation';
const html=resolve(out+'/index.html');
const {coverage}=JSON.parse(readFileSync(out+'/coverage.json'));
const text=file=>readFileSync(file,'utf8');
sharp.concurrency(1);
async function references() {
  const refs={};
  for(const d of coverage) {
    const source=sharp('public'+d.file);
    const {width:w,height:h}=await source.metadata();
    const single=d.sheet==='park-gate',parks=d.file.endsWith('_parks.webp');
    const edges=parks?[0,365,725,1060,1392,1710,2048].map(x=>Math.round(x*h/2048)):
      Array.from({length:7},(_,i)=>Math.round(h*i/6));
    const top=edges[d.row],left=Math.floor(w*d.col/5),width=single?w:Math.floor(w/5),height=single?h:edges[d.row+1]-top;
    const pixels=await source.extract({top,left,width,height}).ensureAlpha().raw().toBuffer();
    for(let i=0;i<pixels.length;i+=4) if((255-pixels[i])**2+pixels[i+1]**2+pixels[i+2]**2<=155**2) pixels[i+3]=0;
    const buffer=await sharp(pixels,{raw:{width,height,channels:4}}).resize(188,152,{fit:'contain',background:'#d9e3de'}).webp({quality:79}).toBuffer();
    refs[d.type]='data:image/webp;base64,'+buffer.toString('base64');
  }
  return JSON.stringify(refs);
}
async function author() {
  const {outputFiles}=await build({entryPoints:[base+'/viewer.ts'],bundle:true,format:'iife',platform:'browser',write:false,minify:true,legalComments:'inline'});
  const src=outputFiles[0].text.replaceAll('</script','<\\/script');
  const template=text(base+'/preview.html');
  writeFileSync(html,template.replace('__IMAGES__',await references()).replace('__VIEWER__',()=>src)+'\n<!--\n'+text('node_modules/three/LICENSE')+'\n-->\n');
}

// Run only this local file in an isolated browser. Protocol transport is a pipe,
// so there is no HTTP listener and no connection to an existing browser.
export async function withCanvas(profile,work,page=html,ready='typeof capture === "function"') {
  const chrome=process.env.CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const proc=spawn(chrome,['--headless=new','--remote-debugging-pipe','--no-first-run','--disable-background-networking',
    '--disable-sync','--disable-extensions','--no-default-browser-check','--enable-unsafe-swiftshader',
    '--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe','pipe','pipe']});
  let id=0,buf='',sessionId;
  const pending=new Map(),errors=[];
  proc.stderr.on('data',data=>{if(/ERROR:.*(WebGL|shader)/i.test(String(data))) console.warn(String(data));});
  proc.stdio[4].setEncoding('utf8');
  proc.stdio[4].on('data',chunk=>{
    const messages=(buf+chunk).split('\0'); buf=messages.pop();
    for(const s of messages) {
      const m=JSON.parse(s);
      if(m.id) {
        const listener=pending.get(m.id);pending.delete(m.id);
        if(m.error) listener?.reject(Error(m.error.message)); else listener?.resolve(m.result);
      } else if(m.method==='Runtime.exceptionThrown'||m.params?.type==='error') errors.push(JSON.stringify(m.params));
    }
  });
  const call=(method,params={})=>new Promise((resolve,reject)=>{
    pending.set(++id,{resolve,reject});
    proc.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0');
  });
  const evaluate=async expression=>{
    const res=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(res.exceptionDetails) throw Error(res.exceptionDetails.exception?.description??res.exceptionDetails.text);
    return res.result.value;
  };
  const timer=setTimeout(()=>proc.kill(),180000);
  const closed=new Promise(resolve=>proc.once('exit',()=>{ for(const p of pending.values()) p.reject(Error('Chrome exited'));resolve(); }));
  try {
    const {targetId}=await call('Target.createTarget',{url:'about:blank'});
    sessionId=(await call('Target.attachToTarget',{targetId,flatten:true})).sessionId;
    await call('Runtime.enable');
    await call('Page.navigate',{url:pathToFileURL(page).href+'?capture'});
    for(let i=0;i<100;i++) {
      if(errors.length) throw Error(errors.join('\n'));
      if(await evaluate(ready)) break;
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    if(page!==html) {
      await work(evaluate,call);
      if(errors.length) throw Error(errors.join('\n'));
      return;
    }
    for(const [width,height] of [[390,844],[1280,780]]) {
      await call('Emulation.setDeviceMetricsOverride',{width,height,mobile:width<600,deviceScaleFactor:1});
      const ok=await evaluate(`(async()=>{
        const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
        const click=id=>document.getElementById(id).click();
        const active=id=>document.getElementById(id).getAttribute('aria-pressed')==='true';
        await frame();
        click('next');click('prev');click('eye');click('dark');click('door');click('mirror');click('far');
        const toggled=['eye','dark','door','mirror','far'].every(active);
        click('air');click('dark');click('door');click('mirror');click('far');
        await frame();
        click('follow');click('pause');
        const timeline=document.getElementById('timeline');
        timeline.value='500';timeline.dispatchEvent(new Event('input'));
        const demo=active('visit')&&active('follow')&&document.getElementById('status').textContent.includes('助威');
        click('visit');click('air');
        const canvas=document.querySelector('canvas'),image=document.querySelector('img');
        return demo && toggled && document.querySelectorAll('option').length===67 && active('air') &&
          document.documentElement.scrollWidth<=innerWidth+1 && canvas.clientHeight>240 && image.naturalWidth>0;
      })()`);
      if(!ok) throw Error('Preview controls or layout failed at '+width);
      console.log('Verified controls',width,height);
    }
    await work(async (...params)=>{
      const url=await evaluate('capture(...'+JSON.stringify(params)+')');
      return Buffer.from(url.split(',')[1],'base64');
    });
    if(errors.length) throw Error(errors.join('\n'));
  } finally {
    clearTimeout(timer);
    sessionId=undefined;
    if(proc.exitCode===null && !proc.killed) await call('Browser.close').catch(()=>proc.kill());
    await closed;
  }
}
async function contact(capture,name,ids,cols,width,height,view='air',night=false,far=false) {
  const rows=Math.ceil(ids.length/cols),images=[];
  const bg=night?'#152337':'#e6eeed',label=night?'#c5deee':'#335e5e';
  for(const [j,id] of ids.entries()) {
    const index=id-1,d=coverage[index];
    const input=await capture(index,view,night,far,width,height);
    const left=j%cols*width,top=Math.floor(j/cols)*(height+32);
    images.push({input,top,left});
    const svg='<svg width="'+width+'" height="32"><text x="'+width/2+'" y="17" font-size="13" font-family="Helvetica, sans-serif" text-anchor="middle" fill="'+label+'">'+String(id).padStart(2,'0')+'   '+d.type+'</text></svg>';
    images.push({input:Buffer.from(svg),top:top+height,left});
  }
  await sharp({create:{width:width*cols,height:(height+32)*rows,channels:3,background:bg}}).composite(images).webp({quality:91}).toFile(out+'/'+name+'.webp');
  console.log(name,ids.length);
}
export async function render(temp) {
  await author();
  const range=(from,to)=>Array.from({length:to-from+1},(_,i)=>i+from);
  await withCanvas(temp+'/chrome',async capture=>{
    await contact(capture,'visitors',[1,2,43,6,44,41,60,53,51,62,59,64],3,452,310,'follow');
    await contact(capture,'after-dark',[45,67,7,63,50,5],3,414,290,'follow',true);
    await contact(capture,'sports',[64,66,5,4,1,2,3,8,6,7,9,10,43,52,67],3,532,354);
    await contact(capture,'water',range(11,40),5,352,270);
    await contact(capture,'parks',[41,42,47,58,44,45,46,49,48,50,54,55,56,57,51,53,59,60,61,62,63,65],4,414,311);
    await contact(capture,'night',[64,26,60,28,40,65,56,25,61],3,468,333,'air',true);
    await contact(capture,'street',[64,5,49,55,56,48,1,29,60],3,480,316,'eye');
    await contact(capture,'far',[66,5,1,42,25,17,60,62,65],3,356,244,'rear',false,true);
  });
}

export async function film(temp) {
  const page=temp+'/journey.html';
  await build({entryPoints:[base+'/film.ts'],bundle:true,format:'iife',platform:'browser',minify:true,outfile:temp+'/film.js'});
  writeFileSync(page,'<!doctype html><meta charset="UTF-8"><script src="film.js"></script>');
  await withCanvas(temp+'/chrome',async evaluate=>{
    let n=0;
    for(;n<450;n++) {
      const url=await evaluate('capture()');
      if(!url) break;
      writeFileSync(temp+'/frame'+n+'.jpg',Buffer.from(url.split(',')[1],'base64'));
    }
    if(n===450||n<100) throw Error('Unexpected trip duration '+n);
    execFileSync('ffmpeg',['-y','-hide_banner','-loglevel','error','-threads','1','-framerate','15','-i',temp+'/frame%d.jpg',
      '-an','-vcodec','libx264','-threads','2','-pix_fmt','yuv420p','-preset','fast','-crf','18','-movflags','+faststart',out+'/journey.mp4']);
    console.log('Rendered',n,'frames');
  },page);
}

export async function streetScale(temp,task='street-scale') {
  const page=temp+'/scale.html';
  await build({entryPoints:[base+(task==='walk-use'||task==='walk-scene'?'/walkScene.ts':task==='fleet'?'/fleetScene.ts':task==='large-sites'||task==='yards'?'/largeScene.ts':'/scaleScene.ts')],bundle:true,format:'iife',platform:'browser',minify:true,outfile:temp+'/scale.js'});
  writeFileSync(page,'<!doctype html><meta charset="UTF-8"><script src="scale.js"></script>');
  await withCanvas(temp+'/chrome',async evaluate=>{
    const {url,dimensions}=await evaluate(task==='walk-use'?'capture(false,true)':task==='yards'||task==='walk-scene'&&process.env.WALK_START==='1'?'capture(true)':'capture()');
    console.log('Meshes, metres [X,Y,Z]',dimensions);
    await sharp(Buffer.from(url.split(',')[1],'base64')).webp({quality:95}).toFile(out+'/'+task+'.webp');
  },page);
}

export async function walkBatch(temp){
  const page=temp+'/batch.html';
  await build({entryPoints:[base+'/walkBatch.ts'],bundle:true,format:'iife',platform:'browser',minify:true,outfile:temp+'/batch.js'});
  writeFileSync(page,'<!doctype html><meta charset="UTF-8"><script src="batch.js"></script>');
  const items=JSON.parse(text(out+'/walking.json')).map(({id,type,selection})=>({id,type,selection}));
  await withCanvas(temp+'/chrome',async evaluate=>{
    const rows=[];
    for(let i=0;i<items.length;i+=20){
      const samples=await evaluate('capture('+JSON.stringify(items.slice(i,i+20))+')');
      rows.push(...samples);
      if(i%100===0) console.log('Checked',rows.length);
    }
    if(rows.length!==items.length) throw Error('Registration count');
    const frames=rows.reduce((n,r)=>n+r.frames.length,0);
    const totals={models:rows.length,frames,views:frames*4};
    console.log(totals);
    writeFileSync(out+'/walk-batch.json',JSON.stringify({totals,rows})+'\n');
  },page);
}

export async function checkReview(temp){
  const page=resolve(out+'/walk-review.html');
  await withCanvas(temp+'/chrome',async(evaluate,call)=>{
    for(const [width,height] of [[390,844],[1280,920]]) {
      await call('Emulation.setDeviceMetricsOverride',{width,height,mobile:width<600,deviceScaleFactor:1});
      const ok=await evaluate(`(async()=>{
        const get=k=>document.getElementById(k);
        const set=(k,v)=>{get(k).value=v;get(k).dispatchEvent(new Event('input'))};
        const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
        await Promise.all(photos.map(img=>img.decode()));
        await get('gallery').decode();
        const layout=()=>document.documentElement.scrollWidth<=innerWidth+1;
        const a=get('scene').value;
        for(let i=0;i<12;i++)get('next').click();
        get('prev').click();get('next').click();
        if(get('scene').value!==a||get('results').rows.length!==447||!layout())return false;
        set('query','kiosk_photo');
        if(get('results').rows.length!==1)return false;
        set('query','');set('group','文体');
        if(get('results').rows.length!==67)return false;
        set('group','');set('action','几何复用');
        if(get('results').rows.length!==data.totals.reuse)return false;
        set('action','');document.querySelector('summary').click();await frame();
        const ok=layout()&&get('gallery').clientWidth>0&&get('old').clientWidth>250&&get('now').clientWidth>250;
        document.querySelector('summary').click();await frame();return ok;
      })()`);
      if(!ok) throw Error('Review controls or layout '+width);
      console.log('Checked comparison and search',width,height);
      if(process.env.WALK_SCREENSHOT_DIR){
        const {data}=await call('Page.captureScreenshot',{format:'png'});
        writeFileSync(resolve(process.env.WALK_SCREENSHOT_DIR,'review-'+width+'.png'),Buffer.from(data,'base64'));
      }
    }
  },page,"typeof show==='function' && document.readyState==='complete'");
}
