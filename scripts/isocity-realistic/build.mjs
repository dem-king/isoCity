import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';

const tmp=mkdtempSync(join(tmpdir(),'isocity-realistic-'));
const out='public/assets/isocity-realistic';
try {
  const outfile=join(tmp,'audit.cjs');
  await build({entryPoints:['scripts/isocity-realistic/audit.ts'],alias:{'@':'./src'},outfile,
    platform:'node',bundle:true,format:'cjs',external:['sharp'],logOverride:{'empty-import-meta':'silent'}});
  execFileSync(process.execPath,[outfile],{env:{...process.env,NODE_PATH:resolve('node_modules')},stdio:'inherit'});
  if (!process.argv.includes('--audit')) {
    await build({entryPoints:['scripts/isocity-realistic/viewer.ts'],outfile:out+'/viewer.js',
      platform:'browser',format:'iife',bundle:true,minify:true,legalComments:'inline'});
    copyFileSync('node_modules/three/LICENSE',out+'/THREE-LICENSE.txt');
  }
} finally {
  rmSync(tmp,{recursive:true,force:true});
}
