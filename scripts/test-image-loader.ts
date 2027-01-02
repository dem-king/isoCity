// npm run test:city-loading — verify artwork used by the build catalogue and style picker.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import sharp from 'sharp';
import { calculateSpriteCoords, selectSpriteSource } from '@/components/game/buildingSprite';
import { loadSpriteImage } from '@/components/game/imageLoader';
import { thumbnailBounds } from '@/components/game/thumbnailBounds';
import { BUILDING_STYLE_IDS, getBuildingStylePack, SPRITE_PACKS } from '@/lib/renderConfig';
import { removeRedBackdrop } from '@/components/game/spriteFilter';
import type { BuildingType } from '@/types/game';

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
    const sources = [
      pack.src, pack.denseSrc, pack.modernSrc, pack.parksSrc, pack.farmsSrc, pack.shopsSrc,
      pack.stationsSrc, pack.servicesSrc, pack.infrastructureSrc, pack.mansionsSrc,
      ...(pack.extraSheets ?? []).map(sheet => sheet.src),
    ];
    for (const src of sources) {
      if (!src) continue;
      const path = 'public' + src;
      assert.ok(existsSync(path) || existsSync(path.replace(/\.png$/, '.webp')), `${pack.id} missing ${src}`);
    }
  }
  const hd = getBuildingStylePack('hd-buildings');
  const future = getBuildingStylePack('future-city');
  const base = SPRITE_PACKS[0];
  for (const pack of [hd, future]) {
    // 发布包只保留 WebP 时，仍用实际图集检查透明度和每种建筑的裁剪范围。
    const original = `public${pack.src}`;
    const webp = sharp(original.replace(/\.png$/, '.webp'));
    const { width, height, hasAlpha, format } = await webp.metadata();
    assert.equal(format, 'webp', pack.id);
    if (existsSync(original)) {
      const png = await sharp(original).metadata();
      assert.equal(png.format, 'png', pack.id);
      assert.deepEqual([width, height, hasAlpha], [png.width, png.height, png.hasAlpha], pack.id);
    }
    const { channels } = await webp.stats();
    assert.ok(channels.slice(0, 3).some(c => c.max > c.min), `${pack.id} is blank`);
    if (pack === hd) {
      const alpha = channels[3];
      assert.ok(hasAlpha && alpha?.min === 0 && alpha.max === 255, 'HD buildings need transparent sky and opaque artwork');
    }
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
  assert.equal(await loadSpriteImage(hd.src), sheet);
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
  assert.equal(filters, 1, 'one filter pass for concurrent icons');
  assert.equal(new Set(sheets).size, 1);
  assert.equal(await loadSpriteImage(src), sheets[0]);
  assert.equal(requests.filter(url => url.startsWith('data:image/webp')).length, 1);
  assert.deepEqual(requests.filter(url => !url.startsWith('data:image/webp')), ['/city.webp']);
  assert.deepEqual([pixels[3], pixels[7], pixels[11]], [0, 0, 128]);
  const nature = '/assets/isocity-packs/nature-thumbs.webp';
  assert.ok(existsSync('public' + nature));
  await loadSpriteImage(nature, false);
  assert.equal(filters, 1, 'pre-rendered nature icons keep their alpha channel');

  await loadSpriteImage('/fallback.png');
  assert.deepEqual(requests.slice(-2), ['/fallback.webp', '/fallback.png']);
  fail = true;
  await assert.rejects(loadSpriteImage('/retry.png'));
  fail = false;
  const retried = await loadSpriteImage('/retry.png');
  assert.equal(await loadSpriteImage('/retry.png'), retried);
  await checkBuildingStyles();

  const width = 32, height = 28;
  const cell = new Uint8ClampedArray(width * height * 4);
  const fill = (left: number, top: number, w: number, h: number) => {
    for (let y = top; y < top + h; y++) {
      for (let x = left; x < left + w; x++) cell[(y * width + x) * 4 + 3] = 255;
    }
  };
  assert.equal(thumbnailBounds(cell, width, height), null);
  fill(8, 10, 12, 12);
  fill(10, 3, 8, 5);
  fill(25, 0, 7, 7);
  fill(7, 26, 2, 1);
  assert.deepEqual(thumbnailBounds(cell, width, height),
    { minX: 8, maxX: 19, minY: 3, maxY: 21 }, 'include a detached roof and exclude adjacent artwork');
  fill(0, 0, width, height);
  assert.equal(thumbnailBounds(cell, width, height), null, 'opaque sheets use the full cell');
  console.log('✓ 缩略图轮廓、并发加载、透明背景、格式回退与重试通过');
}

void main();
