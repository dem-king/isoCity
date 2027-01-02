// Run from the repository root. No web server, extra package or dependency copy.
import { buildSync } from 'esbuild';
import { readFileSync,writeFileSync,mkdtempSync,rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const out='public/assets/isocity-packs/streets';
const file=out+'/index.html';
const js=buildSync({entryPoints:['scripts/isocity-packs/streets/view.ts'],write:false,bundle:true,minify:true,legalComments:'none'}).outputFiles[0].text;
const html=`<!DOCTYPE html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>IsoCity · 街角小摊</title>
<style>
*{box-sizing:border-box}body{margin:0;display:grid;grid-template-rows:auto 1fr auto;height:100dvh;background:#162528;color:#fdfaf2;font:15px system-ui}
header,footer{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;padding:12px;gap:8px}header{justify-content:space-between}
button,select{font:inherit;border:1px solid #587376;color:#fafaf9;padding:7px 12px;border-radius:8px;background:#25373a;cursor:pointer}
button:hover,.on{background:#ace0cd;color:#183037}main{overflow:hidden;position:relative;min-height:0}span{font-size:13px;color:#bed3cb}
small{position:absolute;bottom:15px;left:15px;border-radius:6px;padding:6px 12px;background:#182425c0;pointer-events:none}
canvas{display:block}
</style><body>${readFileSync('scripts/isocity-packs/streets/market.html','utf8')}<header><a style="color:#ffdc95" href="?stall=food_coffee">← 营业模拟</a><b>IsoCity　街道家具与摊位</b><select aria-label="模型"></select><span id="stats"></span></header>
<main><small>拖动旋转 · 滚轮或双指缩放 · 右键平移</small></main><footer></footer>
<!--${readFileSync('node_modules/three/LICENSE','utf8')}--><script>${js.replaceAll('</script','<\\/script')}</script></body></html>`;
writeFileSync(file,html);
const sheets=process.argv.slice(2);
if(sheets.length) {
  const temp=mkdtempSync(join(tmpdir(),'streets-render-'));
  const browser=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  try {
    for(const sheet of sheets){
      if(!['food','shops','furniture','views','detail','street','market','stalls','plates'].includes(sheet)) throw Error('Unknown sheet');
      const result=spawnSync(browser,['--headless','--disable-background-networking','--no-first-run','--disable-extensions','--user-data-dir='+temp,'--use-angle=swiftshader','--enable-unsafe-swiftshader',
        '--dump-dom',pathToFileURL(file).href+'?sheet='+sheet],{encoding:'utf8',timeout:85000,maxBuffer:16000000});
      const data=result.stdout.match(/CAPTUREdata:image\/webp;base64,([A-Za-z0-9+/=]+)END/);
      if(!data || result.status) throw Error((result.error||'No rendered image')+' '+result.stderr.slice(-1700));
      writeFileSync(out+'/'+sheet+'.webp',Buffer.from(data[1],'base64'));
      console.log('Rendered '+sheet);
    }
  } finally { rmSync(temp,{recursive:true,force:true}); }
}
