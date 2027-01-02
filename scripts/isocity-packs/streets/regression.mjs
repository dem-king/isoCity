import { buildSync } from 'esbuild';
import { spawnSync } from 'node:child_process';
const entries=process.argv.slice(2);
if(!entries.length) entries.push('isocity-packs/streets/test-residents');
for(const name of entries){
  const entry='scripts/'+name+'.ts';
  const code=buildSync({entryPoints:[entry],write:false,bundle:true,platform:'node',format:'cjs',alias:{'@':'./src'}}).outputFiles[0].text;
  const result=spawnSync(process.execPath,['-'],{input:code,stdio:['pipe','inherit','inherit']});
  if(result.status!==0) throw result.error||Error(entry+' failed');
}
