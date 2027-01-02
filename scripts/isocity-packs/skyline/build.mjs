import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join,resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

const src='scripts/isocity-packs/skyline',out='public/assets/isocity-packs/skyline';
const tmp=mkdtempSync(join(tmpdir(),'skyline-iso-'));
const options={bundle:true,alias:{'@':'./src'},logOverride:{'empty-import-meta':'silent'}};
try {
  const quick=process.argv.includes('--preview');
  if(!quick) {
    const outfile=join(tmp,'verify.cjs');
    await build({...options,entryPoints:[src+'/verify.ts'],platform:'node',external:['sharp'],outfile});
    execFileSync(process.execPath,[outfile],{env:{...process.env,NODE_PATH:resolve('node_modules')},stdio:'inherit'});
    if(process.argv.includes('--audit')) console.log('Geometry verified.');
  }
  if(!process.argv.includes('--audit')) {
    const js=await build({...options,entryPoints:[src+'/viewer.ts'],platform:'browser',format:'iife',minify:true,write:false});
    const template=readFileSync(src+'/gallery.html','utf8');
    const refs=readFileSync(out+'/originals.webp').toString('base64');
    const license=readFileSync('node_modules/three/LICENSE','utf8');
    const page=(proof)=>template.replace('/*BUNDLE*/',()=>`/* ${license} */\nconst proof=${proof};\n${js.outputFiles[0].text.replaceAll('</script','<\\/script')}`);
    const file=join(tmp,'proof.html');
    writeFileSync(file,page(true));
    const chrome=process.env.CHROME || (process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'chromium');
    const dump=execFileSync(chrome,['--headless','--no-first-run','--disable-background-networking','--disable-extensions',
      '--enable-unsafe-swiftshader','--user-data-dir='+join(tmp,'profile'),'--dump-dom',pathToFileURL(file).href],
      {encoding:'utf8',maxBuffer:24e6,timeout:120000});
    const frames=[...dump.matchAll(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/g)];
    if(frames.length!==4) throw Error('Expected four rendered contact sheets');
    for(const [i,name] of ['day','night','street','far'].entries()) {
      const buf=Buffer.from(frames[i][1],'base64');
      const stats=await sharp(buf).stats();
      if(stats.channels[0].stdev<6) throw Error('Blank '+name);
      writeFileSync(out+'/'+name+'.webp',buf);
    }
    writeFileSync(out+'/index.html',page(false).replace('url(originals.webp)','url(data:image/webp;base64,'+refs+')'));
  }
} finally {
  rmSync(tmp,{recursive:true,force:true,maxRetries:3});
}
