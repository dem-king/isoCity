import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const base = 'scripts/isocity-packs/recreation';
const temp = mkdtempSync(base + '/.build-');
try {
  const outfile = temp + '/audit.cjs';
  const task = process.argv[2] ?? 'audit';
  if(task==='large-map-view'){
    const { renderMap } = await import('./renderMap.mjs');
    await renderMap(resolve(temp));
  } else if(task==='walk-use'||task==='walk-scene'||task==='street-scale'||task==='large-sites'||task==='yards'||task==='fleet'){
    const { streetScale }=await import('./render.mjs');
    await streetScale(resolve(temp),task);
  } else if(task==='walk-check'){
    // Keep regression bundles in this invocation's private directory, including
    // tests whose npm scripts normally share a fixed output file.
    const files=[
      ...['city-life','transit','realism','lane-flow','vehicle-regressions','vehicle-visits',
        'pedestrians','curb-parking','street-details','follow-actors','follow-camera','follow-vehicle',
        'aircraft','traffic-regressions','traffic-loop','follow-indoor','walk-surface','walk-lift',
        'elevators','entrances','city-life-interiors','civic-visits','detail-buildings','interiors',
        'model-registry','elevator-shells'].map(name=>'scripts/test-'+name+'.ts'),
      ...['transport/mobility','transport/indoors','industrial/activity','streets/test-service',
        'streets/test-residents'].map(name=>'scripts/isocity-packs/'+name+'.ts'),
      ...['visits','paths','largeScale','transitScale','regulation','footprints'].map(name=>base+'/'+name+'.test.ts')
    ];
    for(const entry of files) {
      await build({entryPoints:[entry],bundle:true,outfile,alias:{'@':'./src'},platform:'node',format:'cjs',
        logOverride:{'empty-import-meta':'silent'}});
      execFileSync(process.execPath,[outfile],{stdio:'inherit'});
      console.log('PASS',entry);
    }
    console.log(files.length,'regressions passed');
  } else if(task==='walk-review'){
    const {checkReview}=await import('./render.mjs');
    await checkReview(resolve(temp));
  } else if(task==='walk-batch'){
    const {walkBatch}=await import('./render.mjs');
    await walkBatch(resolve(temp));
  } else if(task==='film'){
    const {film}=await import('./render.mjs');
    await film(resolve(temp));
  } else {
    const file={'large-map':'largeMap.test',walk:'walkScale','large-scale':'largeScale.test','transit-scale':'transitScale.test',regulation:'regulation.test',footprints:'footprints.test',scale:'cityScale',catalogue:'catalogue',audit:'audit',render:'audit',visits:'visits.test',paths:'paths.test'}[task];
    if(!file) throw new Error('Expected large-map, large-map-view, walk, walk-check, walk-review, walk-batch, walk-scene, walk-use, street-scale, large-scale, large-sites, yards, fleet, transit-scale, regulation, footprints, scale, catalogue, audit, visits, paths, render or film');
    await build({entryPoints:[base+'/'+file+'.ts'], bundle:true, outfile,
      platform:'node', format:'cjs', external:['sharp','three'], logOverride:{'empty-import-meta':'silent'}});
    execFileSync(process.execPath,[outfile,task==='catalogue'?'--print':''],{stdio:'inherit'});
    if(task==='render') {
      const { render } = await import('./render.mjs');
      await render(resolve(temp));
    }
  }
} finally {
  rmSync(temp,{recursive:true,force:true});
}
