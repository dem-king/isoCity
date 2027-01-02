import { build } from 'esbuild';
import { execFileSync,spawnSync } from 'node:child_process';
import { readFileSync,writeFileSync,mkdtempSync,rmSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import sharp from 'sharp';

const root='scripts/isocity-packs/industrial/',out='public/assets/isocity-packs/industrial/';
const options={bundle:true,alias:{'@':'./src'},write:false,logOverride:{'empty-import-meta':'silent'}};
if(!process.argv.includes('--preview')){
  const audit=await build({...options,entryPoints:[root+'audit.ts'],platform:'node',format:'cjs'});
  execFileSync(process.execPath,['-',...process.argv.slice(2)],{input:audit.outputFiles[0].contents,stdio:['pipe','inherit','inherit']});
}
if(process.argv.includes('--partial'))process.exit(0);
const {stats}=JSON.parse(readFileSync(out+'metrics.json','utf8'));
const table=stats.map((d,i)=>[
  i+1,d.type,d.label,d.size+'×'+d.size,d.atlas.sheet+' '+d.atlas.row+'/'+d.atlas.col,d.grade,
  d.feature,d.near,d.far,d.portal?[d.portal.u,d.portal.v,d.portal.width,d.portal.height,d.portal.lift].map(v=>+v.toFixed(5)).join(' / '):'—',
  d.access,d.depth??'—'
].join(' | '));
writeFileSync(root+'COVERAGE.md',[
  '# 工业、农业与水电设施对照表','',
  '前 52 行是去重主类型。其后是工厂位置变体和水塔等级，按同一套材质验证。图集行列从 0 开始。门洞一栏以格为单位，依次为 u、v、净宽、净高、门槛高度。面数为开关门两种状态中的较大值。','',
  '步行要求实际临街路径。发车和到厂装卸还需门外直接连接可通行的机动车道及有效往返路线。步行深度以门槛为起点，单位为格。','',
  '| 序号 | 类型 | 名称 | 占地 | 图集 行/列 | 状态 | 结构或来源 | 近景 | 远景 | 门洞 | 通行能力 | 步行深度 |',
  '|---:|---|---|---|---|---|---|---:|---:|---|---|---:|',
  ...table.map(r=>'| '+r+' |'),''].join('\n'));
if(process.argv.includes('--audit'))process.exit(0);

const refs={},cache=new Map();
for(const d of stats){
  const key=d.path+'/'+d.atlas.row+'/'+d.atlas.col;
  if(!cache.has(key)){
    const {sx,sy,sw,sh}=d.crop;
    const im=sharp('public'+d.path);
    const size=await im.metadata();
    const left=Math.max(0,Math.round(sx)),top=Math.max(0,Math.round(sy));
    const {data,info}=await im.extract({left,top,width:Math.min(size.width-left,Math.floor(sw)),height:Math.min(size.height-top,Math.floor(sh))})
      .ensureAlpha().raw().toBuffer({resolveWithObject:true});
    for(let i=0;i<data.length;i+=4) if((255-data[i])**2+data[i+1]**2+data[i+2]**2<144**2)data[i+3]=0;
    const bytes=await sharp(data,{raw:info}).trim({threshold:8}).resize(184,184,{fit:'inside',withoutEnlargement:true}).webp({quality:79}).toBuffer();
    cache.set(key,'data:image/webp;base64,'+bytes.toString('base64'));
  }
  refs[d.id]=cache.get(key);
}
const js=(await build({...options,entryPoints:[root+'viewer.ts'],platform:'browser',format:'iife',minify:true})).outputFiles[0].text;
const license=readFileSync('node_modules/three/LICENSE','utf8');
const page=readFileSync(root+'index.html','utf8').replace('/*INLINE*/',()=>
  '/* '+license+' */\nconst references='+JSON.stringify(refs)+';\n'+js.replaceAll('</script','<\\/script'));
writeFileSync(out+'index.html',page);
if(process.argv.includes('--html'))process.exit(0);

const browser=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const tmp=mkdtempSync(resolve(root,'.render-'));
try{
  const result=spawnSync(browser,['--headless','--disable-background-networking','--disable-extensions','--no-first-run',
    '--user-data-dir='+tmp,'--use-angle=swiftshader','--enable-unsafe-swiftshader','--dump-dom',pathToFileURL(out+'index.html').href+'?proof'],
    {timeout:140000,maxBuffer:28000000,encoding:'utf8'});
  const frames=[...result.stdout.matchAll(/([a-z]+)=data:image\/webp;base64,([A-Za-z0-9+/=]+)/g)];
  if(result.status||frames.length!==8||/Shader Error/.test(result.stderr))throw Error(result.stderr.slice(-2500)+' '+(result.error??'Missing captures'));
  for(const [,name,data] of frames){
    const buffer=Buffer.from(data,'base64');
    const test=await sharp(buffer).stats();
    if(test.channels[0].stdev<6)throw Error('Empty frame '+name);
    writeFileSync(out+name+'.webp',buffer);console.log('Rendered',name,buffer.length);
  }
}finally{rmSync(tmp,{recursive:true,force:true,maxRetries:4});}
