import { buildSync } from 'esbuild';
import { writeFileSync,mkdtempSync,rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const temp=mkdtempSync(join(tmpdir(),'residents-'));
try{
  const {outputFiles}=buildSync({entryPoints:['scripts/isocity-packs/streets/render-residents.ts'],bundle:true,
    write:false,minify:true,define:{'process.env.NODE_ENV':'"production"'},alias:{'@':'./src'}});
  const file=join(temp,'test.html');
  writeFileSync(file,'<!DOCTYPE html><meta charset="utf-8"><body><script src="render.js"></script>');
  writeFileSync(join(temp,'render.js'),outputFiles[0].text);
  const browser=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const result=spawnSync(browser,['--headless','--disable-background-networking','--no-first-run','--disable-extensions',
    '--user-data-dir='+join(temp,'user'),'--use-angle=swiftshader','--enable-unsafe-swiftshader',
    '--dump-dom',pathToFileURL(file).href],{encoding:'utf8',timeout:85000,maxBuffer:16000000});
  const image=result.stdout.match(/CAPTUREdata:image\/webp;base64,([A-Za-z0-9+/=]+)END/);
  if(!image || result.status) throw Error(result.stdout.slice(-1000)+' '+(result.error||'')+result.stderr.slice(-1300));
  writeFileSync('public/assets/isocity-packs/streets/residents.webp',Buffer.from(image[1],'base64'));
  console.log('CityLife rendered');
} finally {rmSync(temp,{recursive:true,force:true});}
