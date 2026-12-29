// npm run test:city-loading — simulate concurrent canvas and toolbar consumers.
import assert from 'node:assert/strict';
import { clearImageCache, getCachedImage, getOrLoadSprite, loadImage, loadSpriteImage, onImageLoaded, preloadMapSheets } from '@/components/game/imageLoader';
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
