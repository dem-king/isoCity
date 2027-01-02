import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import sharp from 'sharp';
import { withCanvas } from './render.mjs';

// Render the game scene directly, with no server, profile, saves or multiplayer.
export async function renderMap(temp) {
  const page = temp + '/map.html';
  const output = 'public/assets/isocity-packs/recreation/map-';
  const mocks = {
    '@/context/GameContext': 'export const useGame = () => ({state: window.fixture})',
    'gt-next': 'export const msg = s => s, useMessages = () => s => s',
    '@/components/ui/dialog': 'export const Dialog = p => p.children, DialogContent = Dialog, DialogTitle = Dialog, DialogDescription = Dialog',
  };
  await build({
    entryPoints: ['scripts/isocity-packs/recreation/largeMapView.tsx'],
    bundle: true, format: 'iife', platform: 'browser', outfile: temp + '/run.js', minify: true,
    plugins: [{ name: 'map-fixture', setup(b) {
      b.onResolve({ filter: /.*/ }, n => Object.hasOwn(mocks, n.path) ? { path: n.path, namespace: 'fixture' } : null);
      b.onLoad({ filter: /.*/, namespace: 'fixture' }, n => ({ contents: mocks[n.path] }));
    } }],
  });
  writeFileSync(page, '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0"><main></main><script src="run.js"></script>');
  await withCanvas(temp + '/profile', async (evaluate, call) => {
    async function shot(name) {
      const result = await call('Page.captureScreenshot', { format: 'png' });
      const image = sharp(Buffer.from(result.data, 'base64'));
      const stats = await image.stats();
      assert.ok(stats.channels.some(c => c.stdev > 5), '天空遮住了城市');
      await image.webp({ quality: 90 }).toFile(output + name + '.webp');
    }
    const { size, location, valley } = await evaluate('checkMapUI()');
    assert.equal(size, 200);
    assert.deepEqual(location, [16, 6]);
    await sharp(Buffer.from(valley, 'base64')).flatten({ background: '#152839' })
      .webp({ quality: 91 }).toFile(output + 'valley.webp');
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    for (const [width, height, mobile] of [[960, 570, false], [390, 760, true]]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: 1 });
      await evaluate('startMap(' + mobile + ')');
      if (!mobile) {
        await shot('airport');
        const center = await evaluate('showPort()');
        assert.ok(Math.abs(center.gridX - 149.5) < .1 && Math.abs(center.gridY - 174.5) < .1);
        await shot('port');
      }
      const corners = await evaluate('showCity()');
      for (const { x, y } of corners) assert.ok(x > 0 && x < width && y > 0 && y < height, '俯瞰应容纳全部四角');
      await shot(mobile ? 'portrait' : 'overview');
      console.log('✓', width, height, 'WebGL 俯瞰和地图四角');
    }
    await evaluate('endMap()');
  }, page, 'typeof window.checkMapUI === "function"');
}
