// Optional QA. Uses a separately installed playwright-core, never starts a server.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { join,resolve } from 'node:path';
import { mkdtempSync,readFileSync,rmSync,writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const root=resolve('public/assets/isocity-realistic');
const url=pathToFileURL(join(root,'index.html')).href;
const folder=mkdtempSync(join(tmpdir(),'isocity-plates-'));
const costs=JSON.parse(readFileSync(join(root,'costs.json')));
const refs=JSON.parse(readFileSync(join(root,'references.js'),'utf8').slice('window.ISOCITY_REFERENCES='.length,-2));
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader'],downloadsPath:folder});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:1360,height:840}});
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{ if(m.type()==='error') errors.push(m.text()); });
  await page.goto(url);
  await page.waitForSelector('.row');
  assert.equal(await page.locator('.row').count(),costs.length);
  for(const name of ['住宅','商铺','公共','庄园']) {
    await page.getByRole('button',{name,exact:true}).click();
    assert.equal(await page.locator('.row').count(),costs.filter(c=>c.group===name).length);
  }
  for(const [id,far] of [['mansion:0:3',false],['modern:0:1',true],['shop:0:3',false]]) {
    await page.goto(url+'#'+id);
    await page.waitForFunction(value=>document.querySelector('#key').textContent.startsWith(value),id);
    if(far) for(const key of ['mirror','far','open']) await page.click('#'+key);
    const pending=page.waitForEvent('download',{timeout:8000});
    await page.click('#export');
    const dl=await pending, buf=readFileSync(await dl.path());
    const glb=await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength),'');
    let triangles=0;
    glb.scene.traverse(o=>{if(o.isMesh){triangles+=o.geometry.index.count/3;assert.ok(o.geometry.getAttribute('color'));}});
    const displayed=Number((await page.locator('#triangles').textContent()).replaceAll(',',''));
    assert.equal(triangles,displayed);
    console.log(dl.suggestedFilename(),triangles);
    if(far) for(const key of ['mirror','far','open']) await page.click('#'+key);
  }
  for(const id of ['street','back','iso','night','power','plus','minus','spin','spin']) await page.click('#'+id);
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  await page.setViewportSize({width:820,height:690});
  await page.goto(url+'?proof');
  const metrics=[];
  for(const id of ['mansion:0:3','shop:0:3','modern:0:0','normal:city_hall']) {
    for(const n of [1,5,14,64]) {
      const row=await page.evaluate(a=>window.measure(...a),[id,n,n===64]);
      assert.equal(row.calls,1);
      assert.equal(row.triangles,n*costs.find(c=>c.id===id)[row.lod]);
      metrics.push(row);
    }
  }
  console.table(metrics);
  writeFileSync(join(root,'batches.json'),JSON.stringify(metrics,null,2)+'\n');
  async function capture(id,v='iso',night=false,far=false,mirror=false,open=false,z=1,power=true) {
    const data=await page.evaluate(args=>window.capture(...args),[id,v,night,far,mirror,open,z,power]);
    return Buffer.from(data.image.split(',')[1],'base64');
  }
  const on=await capture('normal:apartment_high','iso',true);
  const off=await capture('normal:apartment_high','iso',true,false,false,false,1,false);
  assert.ok(!on.equals(off));
  const day='#e9ebe6',dark='#122031',ink='#213c33';
  const font='PingFang SC,Helvetica,Arial,sans-serif';
  const svg=(w,h,body)=>Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`);
  const text=(x,y,label,size,color=ink)=>`<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" fill="${color}">${label}</text>`;
  const original=id=>Buffer.from(refs[id].split(',')[1],'base64');
  const fit=(img,width,height,bg=day)=>sharp(img).flatten({background:bg}).resize({width,height,fit:'contain',background:bg}).png().toBuffer();
  const cover=['mansion:0:3','mansion:0:2','shop:0:3','shop:1:3','modern:0:1','dense:0:1','services:3:0','normal:city_hall'];
  const w=1680, H=323, top=156;
  const layers=[{input:svg(w,top,text(42,65,'IsoCity   /   建筑实景对照',41)+text(45,124,'原图集',23)+text(382,124,'三维等距',23)+text(798,124,'临街近景',23)+text(1260,124,'背面夜景',23)+text(1357,60,'ISOCITY     /     3D     01',18,'#9b4d35')),top:0,left:0}];
  for(const [i,id] of cover.entries()){
    const y=top+i*H, name=costs.find(c=>c.id===id).name;
    const iso=await capture(id), front=await capture(id,'street',false,false,false,false,1.1), back=await capture(id,'back',true);
    for(const [img,x,width,bg] of [[original(id),30,306,day],[iso,346,422,day],[front,778,435,day],[back,1223,427,dark]]) {
      layers.push({input:await fit(img,width,264,bg),left:x,top:y});
    }
    layers.push({input:svg(1600,51,text(2,34,name,20)+text(226,34,id,17,'#687970')),left:42,top:y+264});
    await capture(id,'iso',false,true,true,false,.72);
    await capture(id,'street',false,false,false,true,1.38);
  }
  await sharp({create:{width:w,height:top+cover.length*H+16,channels:3,background:'#fafaf7'}}).composite(layers).jpeg({quality:93,chromaSubsampling:'4:4:4'}).toFile(join(root,'comparison.jpg'));
  for(const [group,suffix] of [['庄园','villas'],['商铺','shops'],['住宅','homes'],['公共','civic']]) {
    const selected=costs.filter(c=>c.group===group), columns=3, width=2160, h=364;
    const layers=[{input:svg(width,120,text(45,75,'IsoCity   /   '+group+'     '+selected.length+' 款',39)+text(1632,71,'原图集    /    Three.js 等距实渲',26)),left:0,top:0}];
    for(const [i,r] of selected.entries()) {
      const left=i%columns*710+20,y=Math.floor(i/columns)*h+120;
      const image=await capture(r.id);
      layers.push({input:await fit(original(r.id),299,294),left,top:y});
      layers.push({input:await fit(image,389,294),left:left+299,top:y});
      layers.push({input:svg(680,56,text(12,37,r.name,23)+text(271,37,r.id,19,'#66746f')+text(506,37,r.near+' / '+r.far,18,'#66746f')),left,top:y+294});
    }
    await sharp({create:{width,height:Math.ceil(selected.length/columns)*h+145,channels:3,background:'#fafaf7'}})
      .composite(layers).jpeg({quality:91,chromaSubsampling:'4:4:4'}).toFile(join(root,suffix+'.jpg'));
    console.log(group,selected.length);
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  rmSync(folder,{recursive:true,force:true});
}
