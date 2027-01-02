import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';
import ts from 'typescript';

const src='scripts/isocity-packs/transport', out='public/assets/isocity-packs/transport';
const scratch=mkdtempSync(join(tmpdir(),'isocity-transport-'));
const read=p=>readFileSync(p,'utf8');
const alias={'@':'./src'};
try {
  const bundle=join(scratch,'audit.cjs');
  await build({entryPoints:[src+'/audit.ts'],platform:'node',bundle:true,alias,
    external:['sharp','three'],logOverride:{'empty-import-meta':'silent'},outfile:bundle});
  execFileSync(process.execPath,[bundle,scratch],{stdio:'inherit',env:{...process.env,NODE_PATH:resolve('node_modules')}});
  for(const name of ['mobility','indoors']) {
    const test=join(scratch,name+'.cjs');
    await build({entryPoints:[src+'/'+name+'.ts'],platform:'node',bundle:true,alias,
      external:['react','react-dom','three'],logOverride:{'empty-import-meta':'silent'},outfile:test});
    execFileSync(process.execPath,[test],{stdio:'inherit',env:{...process.env,NODE_PATH:resolve('node_modules')}});
  }
  const base=ts.readConfigFile('tsconfig.json',ts.sys.readFile).config;
  const config=ts.parseJsonConfigFileContent({...base,include:[src+'/*.ts']},ts.sys,process.cwd(),{noEmit:true,incremental:false});
  const program=ts.createProgram(config.fileNames,config.options);
  const diagnostics=ts.getPreEmitDiagnostics(program).filter(d=>!d.file||d.file.fileName.includes('/transport/'));
  if(diagnostics.length) throw Error(ts.formatDiagnostics(diagnostics,ts.createCompilerHost(config.options)));
  console.log('Transport TypeScript OK');
  if(!process.argv.includes('--audit')) await preview();
} finally {
  rmSync(scratch,{recursive:true,force:true});
}

async function preview(){
  const {outputFiles}=await build({entryPoints:[src+'/viewer.ts'],platform:'browser',format:'iife',bundle:true,alias,
    write:false,minify:true,legalComments:'inline'});
  const code=outputFiles[0].text;
  const base=read(src+'/viewer.html').replace('/*DATA*/',()=>read(scratch+'/refs.json'))
    .replace('/*LICENSE*/',()=>read('node_modules/three/LICENSE'));
  const packed=gzipSync(code,{level:9}).toString('base64');
  const app=base.replace('/*APP*/',()=>`
    const data=Uint8Array.from(atob('${packed}'),c=>c.charCodeAt(0));
    const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
    new Response(stream).text().then(code=>{const s=document.createElement('script');s.text=code;document.body.appendChild(s)});`);
  writeFileSync(out+'/index.html',app);
  if(!process.argv.includes('--render')) return;
  const scenes=join(scratch,'scenes.html');
  await build({entryPoints:[src+'/scenes.ts'],platform:'browser',format:'iife',bundle:true,alias,
    define:{'process.env.NODE_ENV':'"production"'},minify:true,outfile:join(scratch,'scenes.js')});
  writeFileSync(scenes,'<!doctype html><meta charset="utf-8"><body><script src="scenes.js"></script>');
  const views=join(scratch,'rooms.html');
  await build({entryPoints:[src+'/roomViews.ts'],platform:'browser',format:'iife',bundle:true,alias,
    define:{'process.env.NODE_ENV':'"production"'},minify:true,outfile:join(scratch,'rooms.js')});
  writeFileSync(views,'<!doctype html><meta charset="utf-8"><body><script src="rooms.js"></script>');
  const file=join(scratch,'render.html');
  writeFileSync(file,base.replace('/*APP*/',()=>code));
  const chrome=process.env.CHROME_BIN || [
    join(homedir(),'Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/chromium'
  ].find(existsSync);
  if(!chrome) throw Error('Set CHROME_BIN to a local Chromium executable.');
  for(const mode of (process.argv.includes('--rooms') ? ['rooms'] : process.argv.includes('--scenes') ? ['rooms','scenes','check'] : ['rooms','scenes','day','night','detail','shore','far','check'])) {
    const url=pathToFileURL(mode==='check'?resolve(out,'index.html'):mode==='scenes'?scenes:mode==='rooms'?views:file).href+'#'+mode;
    const result=execFileSync(chrome,['--headless','--disable-background-networking','--no-first-run',
      '--disable-extensions','--user-data-dir='+scratch+'/profile','--enable-unsafe-swiftshader',
      '--use-gl=angle','--use-angle=swiftshader','--virtual-time-budget=5000','--dump-dom',url],
      {maxBuffer:40e6,timeout:135000,encoding:'utf8',stdio:['ignore','pipe','pipe']});
    const capture=result.match(/<output>([a-zA-Z0-9+/=]+)<\/output>/);
    if(!capture) throw Error('Failed to render '+mode+' '+result.slice(-1500));
    const img=sharp(Buffer.from(capture[1],'base64'));
    const stats=await img.stats();
    if(stats.channels[0].stdev<6) throw Error('Blank '+mode);
    console.log('WebGL',mode,Math.round(stats.channels[0].stdev));
    if(mode!=='check') await img.webp({quality:90}).toFile(out+'/'+mode+'.webp');
  }
}
