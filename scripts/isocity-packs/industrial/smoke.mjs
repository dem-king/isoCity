// Exercise the real compiled file in a 390px viewport. A srcdoc frame bypasses
// the desktop Chrome window minimum without a remote debugging port or server.
import { readFileSync,writeFileSync,mkdtempSync,rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve,join } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

const root='scripts/isocity-packs/industrial/';
const page=readFileSync('public/assets/isocity-packs/industrial/index.html','utf8');
const dir=mkdtempSync(resolve(root,'.viewport-'));
const chrome=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
try{
  const path=join(dir,'test.html'),png=join(dir,'narrow.png');
  writeFileSync(path,`<!doctype html><meta charset="utf-8"><style>body{margin:0}iframe{border:0}</style>
    <iframe width="390" height="844"></iframe>
    <script>
    const frame=document.querySelector('iframe');
    frame.onload=()=>{
      const doc=frame.contentDocument, q=s=>doc.querySelector(s), button=s=>q('#'+s);
      function check(b,reason){if(!b)throw Error(reason)}
      try{
        const content=q('main'), select=q('select');
        check(doc.body.scrollWidth===390 && content.clientWidth===390,'horizontal overflow');
        check(q('canvas').getBoundingClientRect().width===390,'canvas size');
        check(select.options.length===74,'option count');
        check(q('img').naturalWidth>0,'missing embedded sprite');
        const prior=q('h1').textContent;
        button('next').click();check(q('h1').textContent!==prior,'next');
        button('prev').click();check(q('h1').textContent===prior,'previous');
        const count=()=>parseInt(button('count').textContent.replaceAll(',',''));
        const high=count();
        for(const toggle of ['door','far','night','mirror','street','back']){
          button(toggle).click();check(button(toggle).getAttribute('aria-pressed')==='true',toggle);
        }
        check(high>count(),'near/far');
        check(doc.body.classList.contains('night'),'night');
        button('reset').click();check(count()===high,'reset');
        select.selectedIndex=select.options.length-1;select.dispatchEvent(new Event('change'));
        check(q('h1').textContent==='农机棚','variant');
        select.selectedIndex=4;select.dispatchEvent(new Event('change'));
        for(const el of doc.querySelectorAll('button,select,figure')){
          const r=el.getBoundingClientRect();
          check(r.left>=0 && r.right<=390.1 && r.top>=0 && r.bottom<=844.1,'clipping '+el.id);
        }
        button('demo').click();
        check(!button('motion').hidden && button('phase').textContent,'activity');
        button('pause').click();check(button('pause').textContent==='继续','pause');
        button('pov').click();check(button('pov').getAttribute('aria-pressed')==='true','first person');
        button('mirror').click();
        const scrub=button('progress');
        scrub.value='450';scrub.dispatchEvent(new Event('input'));
        check(button('phase').textContent.includes('核货'),'worker');
        button('pov').click();
        check(doc.body.scrollWidth===390 && button('motion').getBoundingClientRect().right<=390,'activity clipping');
        scrub.value='284';scrub.dispatchEvent(new Event('input'));
        document.title='ISOCITY_OK';
      }catch(e){document.title='ISOCITY_FAIL '+e.message;}
    };
    frame.srcdoc=${JSON.stringify(page).replaceAll('<','\\u003c')};
    </script>`);
  const result=spawnSync(chrome,['--headless','--disable-background-networking','--disable-extensions','--no-first-run',
    '--user-data-dir='+join(dir,'profile'),'--use-angle=swiftshader','--enable-unsafe-swiftshader',
    '--window-size=660,894','--virtual-time-budget=2200','--dump-dom','--screenshot='+png,pathToFileURL(path).href],
    {encoding:'utf8',timeout:85000,maxBuffer:16000000});
  const title=result.stdout.match(/<title>([^<>]+)<\/title>/)?.[1];
  if(result.status||title!=='ISOCITY_OK') throw Error((title||'Render failure')+' '+result.stderr.slice(-1000));
  console.log('Passed: 390 × 844, 74 options, next/previous, variant, door, far, night, mirror, street, back, reset, activity, pause, scrub, worker POV.');
  if(process.argv.includes('--save'))await sharp(png).extract({left:0,top:0,width:390,height:844}).png().toFile(root+'.narrow.png');
}finally{rmSync(dir,{recursive:true,maxRetries:4});}
