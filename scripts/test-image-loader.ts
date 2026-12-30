// npm run test:city-loading — simulate concurrent canvas and toolbar consumers.
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { checkAircraftSprites } from './test-aircraft';
import { calculateSpriteCoords, selectSpriteSource } from '@/components/game/buildingSprite';
import { clearImageCache, getCachedImage, getOrLoadSprite, loadImage, loadSpriteImage, onImageLoaded, preloadMapSheets } from '@/components/game/imageLoader';
import { BUILDING_STYLE_IDS, getBuildingStylePack, SPRITE_PACKS } from '@/lib/renderConfig';
import { removeRedBackdrop } from '@/components/game/spriteFilter';
import type { BuildingType } from '@/types/game';
import './test-visible-tiles';

const requests: string[] = [];
let filters = 0;
let fail = false;
let pixels = new Uint8ClampedArray();

class TestImage {
  width = 3;
  height = 1;
  onload?: () => void;
  onerror?: () => void;
  set src(url: string) {
    requests.push(url);
    queueMicrotask(() => {
      if (fail || url.endsWith('fallback.webp')) this.onerror?.();
      else this.onload?.();
    });
  }
}

Object.assign(globalThis, {
  Image: TestImage,
  document: {
    createElement() {
      return {
        getContext: () => ({
          canvas: { width: 3, height: 1 },
          drawImage() {},
          getImageData() {
            filters++;
            // Red, exactly at the threshold, and just outside the threshold.
            pixels = new Uint8ClampedArray([255, 0, 0, 255, 100, 0, 0, 128, 99, 0, 0, 128]);
            return { data: pixels };
          },
          putImageData() {},
        }),
        toDataURL: () => 'data:image/png;base64,test',
      };
    },
  },
});

async function checkBuildingStyles() {
  assert.deepEqual(BUILDING_STYLE_IDS.slice(0, 9), [
    'sprites4', 'sprites4-harry', 'sprites4-china', 'sprites4-classics', 'sprites4-enlightenment',
    'sprites4-industrial', 'sprites4-medeival', 'hd-buildings', 'future-city',
  ], 'Existing share codes depend on the order of the style IDs');
  for (const pack of SPRITE_PACKS) {
    const ids = pack.extraSheets?.map(sheet => sheet.id) ?? [];
    assert.equal(new Set(ids).size, ids.length, `duplicate sheet in ${pack.id}`);
  }
  const hd = getBuildingStylePack('hd-buildings');
  const future = getBuildingStylePack('future-city');
  const base = SPRITE_PACKS[0];
  for (const pack of [hd, future]) {
    const { width, height, hasAlpha } = await sharp(`public${pack.src}`).metadata();
    const webp = await sharp(`public${pack.src.replace(/\.png$/, '.webp')}`).metadata();
    assert.deepEqual([webp.width, webp.height, webp.hasAlpha], [width, height, hasAlpha]);
    if (pack === hd) assert.ok(hasAlpha, 'HD buildings must retain their transparent background');
    for (const type of Object.keys(pack.buildingToSprite) as BuildingType[]) {
      if (type === 'water') continue;
      const building = { type, level: 1, constructionProgress: 100, abandoned: false };
      const source = selectSpriteSource(type, building, 3, 5, pack);
      if (pack === future && (type === 'tree' || type === 'water_tower')) {
        const expected = selectSpriteSource(type, building, 3, 5, base);
        assert.deepEqual(source, expected);
        assert.deepEqual(calculateSpriteCoords(type, source, width, height, pack),
          calculateSpriteCoords(type, expected, width, height, base));
        continue;
      }
      assert.equal(source.source, pack.src, type);
      const coords = calculateSpriteCoords(type, source, width, height, pack);
      assert.ok(coords && coords.sx >= 0 && coords.sy >= 0 && coords.sw > 0 && coords.sh > 0 &&
        coords.sx + coords.sw <= width && coords.sy + coords.sh <= height, type);
    }
  }
  const before = filters;
  const sheet = await loadSpriteImage(hd.src);
  assert.equal(filters, before, 'preserve red details in the transparent HD sheet');
  assert.equal(getOrLoadSprite(hd.src), sheet);
  await loadSpriteImage(base.farmsSrc!);
  assert.deepEqual([pixels[3], pixels[7], pixels[11]], [0, 128, 128], 'preserve red crops on the farm sheet');
  const crop = new Uint8ClampedArray([255, 0, 0, 255, 219, 104, 32, 255, 219, 104, 32, 255]);
  removeRedBackdrop({
    canvas: { width: 3, height: 1 }, drawImage() {},
    getImageData: () => ({ data: crop }), putImageData() {},
  } as unknown as CanvasRenderingContext2D, sheet as HTMLImageElement, { threshold: 95, edgeRadius: 1 });
  assert.equal(crop[3], 0);
  assert.ok(crop[4] < 130 && crop[7] === 255, 'reduce red spill at the edge');
  assert.equal(crop[8], 219, 'keep the original color inside the crop');
  console.log('✓ 新风格、历史索引、建筑裁剪、默认素材回退和透明图集加载通过');
}

async function main() {
  const src = '/city.png';
  const sheets = await Promise.all(Array.from({ length: 8 }, () => loadSpriteImage(src)));
  assert.equal(filters, 1, 'one filter pass per sheet even when the sidebar and map mount together');
  assert.equal(new Set(sheets).size, 1);
  assert.equal(getCachedImage(src, true), sheets[0]);
  assert.equal(requests.filter(url => url.startsWith('data:image/webp')).length, 1);
  assert.deepEqual(requests.filter(url => !url.startsWith('data:image/webp')), ['/city.webp']);
  assert.deepEqual([pixels[3], pixels[7], pixels[11]], [0, 0, 128]);
  assert.notEqual(await loadImage(src), sheets[0]);
  assert.equal(requests.length, 2);

  await loadSpriteImage('/fallback.png');
  assert.deepEqual(requests.slice(-2), ['/fallback.webp', '/fallback.png']);
  fail = true;
  await assert.rejects(loadSpriteImage('/retry.png'));
  fail = false;
  assert.equal(getCachedImage('/retry.png', true), undefined);
  const retried = await loadSpriteImage('/retry.png');
  assert.equal(getCachedImage('/retry.png', true), retried);
  await checkBuildingStyles();
  await checkAircraftSprites();
  clearImageCache();
  assert.equal(getCachedImage(src, true), undefined);
  assert.equal(getCachedImage(src), undefined);
  let redraws = 0;
  const unsubscribe = onImageLoaded((_, filtered) => { if (filtered) redraws++; });
  await loadSpriteImage('/thumbnail.png');
  assert.equal(redraws, 0, 'unrelated style icons do not invalidate the map');
  const pending = loadSpriteImage('/pan.png');
  assert.equal(getOrLoadSprite('/pan.png'), undefined);
  const drawn = await pending;
  assert.equal(getOrLoadSprite('/pan.png'), drawn);
  assert.equal(redraws, 1, 'a visible sheet redraws the map once, even when a thumbnail started the load');
  unsubscribe();
  fail = true;
  const before = requests.length;
  await preloadMapSheets(['/missing.png']);
  await preloadMapSheets(['/missing.png']);
  for (let i = 0; i < 10; i++) getOrLoadSprite('/missing.png');
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(requests.slice(before), ['/missing.webp', '/missing.png'], 'menu, map and redraws share retry delay');
  console.log('Sprite loading, filtering, fallback and retry checks passed');
}

void main();
