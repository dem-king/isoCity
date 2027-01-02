import { buildSync } from 'esbuild';
import { createRequire } from 'node:module';
import ts from 'typescript';

const entry='scripts/isocity-packs/streets/verify.ts';
const code=buildSync({entryPoints:[entry],write:false,bundle:true,platform:'node',format:'cjs',alias:{'@':'./src'}}).outputFiles[0].text;
new Function('require',code)(createRequire(import.meta.url));
const config=ts.readConfigFile('tsconfig.json',ts.sys.readFile).config;
const include=['src/components/game/roam/assetPacks/streets/*.ts','scripts/isocity-packs/streets/*.ts'];
const {options,fileNames}=ts.parseJsonConfigFileContent({...config,include},ts.sys,'.',{incremental:false,noEmit:true});
const program=ts.createProgram(fileNames,options);
const errors=ts.getPreEmitDiagnostics(program);
if(errors.length) {
  console.error(ts.formatDiagnosticsWithColorAndContext(errors,{getCanonicalFileName:f=>f,getCurrentDirectory:()=>process.cwd(),getNewLine:()=>'\n'}));
  process.exitCode=1;
} else console.log('TypeScript OK');
