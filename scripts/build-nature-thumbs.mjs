// Run from the repository root with Chrome installed. Set CHROME to override the executable.
// node scripts/build-nature-thumbs.mjs [optional-preview.png]
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildSync } from 'esbuild';
import sharp from 'sharp';

const preview = process.argv[2];
const output = 'public/assets/isocity-packs/nature-thumbs.webp';
const chrome = process.env.CHROME || (process.platform === 'darwin'
  ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const js = buildSync({
  entryPoints: ['scripts/render-nature-thumbs.ts'], bundle: true, minify: true,
  write: false, legalComments: 'none', define: { 'process.env.NODE_ENV': '"production"' },
}).outputFiles[0].text;

const temp = mkdtempSync(join(tmpdir(), 'nature-thumbs-'));
try {
  const page = join(temp, 'render.html');
  writeFileSync(page, `<!DOCTYPE html><meta charset="utf-8"><body>
    <script>window.onerror=message=>document.body.textContent=message;</script>
    <script>${js.replaceAll('</script', '<\\/script')}</script>`);
  const result = spawnSync(chrome, [
    '--headless', '--disable-background-networking', '--no-first-run', '--disable-extensions',
    '--user-data-dir=' + temp, '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--dump-dom', pathToFileURL(page).href + (preview ? '?preview' : ''),
  ], { encoding: 'utf8', timeout: 90000, maxBuffer: 32 * 1024 * 1024 });
  if (result.error) throw result.error;
  const images = [...result.stdout.matchAll(/data:image\/png;base64,([A-Za-z0-9+/=]+)/g)];
  if (result.status || images.length !== (preview ? 2 : 1)) {
    throw Error(result.stdout.slice(-600) + result.stderr.slice(-800));
  }
  const sheet = sharp(Buffer.from(images[0][1], 'base64'));
  const { width } = await sheet.metadata();
  const info = await sheet.resize(width / 2).webp({ quality: 94, alphaQuality: 100, smartSubsample: true }).toFile(output);
  console.log(output, info.width, info.height, info.size + ' bytes');
  if (preview) {
    writeFileSync(preview, Buffer.from(images[1][1], 'base64'));
    console.log(preview);
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
