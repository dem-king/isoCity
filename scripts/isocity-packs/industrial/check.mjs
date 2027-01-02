import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
const extra = ['entrances','interiors','city-life-interiors','vehicle-regressions','city-life','walk-lift','lane-flow'];
const files = ['scripts/isocity-packs/industrial/activity.ts'];
if(process.argv.includes('--regression')) files.push(...extra.map(test=>'scripts/test-'+test+'.ts'));
for(const file of files) {
  console.log(file);
  const out = await build({entryPoints:[file],platform:'node',bundle:true,format:'cjs',
    alias:{'@':'./src'},write:false,logOverride:{'empty-import-meta':'silent'}});
  execFileSync(process.execPath,['-'],{input:out.outputFiles[0].contents,stdio:['pipe','inherit','inherit']});
}
