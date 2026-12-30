// Run through npm run test:city-loading with its in-memory image loader.
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { createContrailParticle } from '@/components/game/aircraftGeometry';
import { AIRPLANE_SPRITE_ALT_SRC, AIRPLANE_SPRITE_SRC } from '@/components/game/constants';
import { drawAirplanes, drawSeaplanes } from '@/components/game/drawAircraft';
import { loadImage } from '@/components/game/imageLoader';
import type { Airplane, Seaplane } from '@/components/game/types';

const models = ['737', '777', '747', 'a380', 'seaplane', 'g650'] as const;
const bounds = { viewLeft: -100, viewTop: -100, viewRight: 100, viewBottom: 100 };
const radians = Math.PI / 180;

export async function checkAircraftSprites() {
  for (const src of [AIRPLANE_SPRITE_SRC, AIRPLANE_SPRITE_ALT_SRC]) {
    const alternate = src === AIRPLANE_SPRITE_ALT_SRC;
    const sheet = await loadImage(src);
    for (const path of [src, src.replace(/\.png$/, '.webp')]) {
      const image = sharp(`public${path}`);
      const { width, height } = await image.metadata();
      sheet.width = width;
      sheet.height = height;
      const alpha = (await image.stats()).channels[3];
      assert.ok(alpha && alpha.min === 0 && alpha.max === 255 && alpha.mean < 128, `${path} needs transparent sky and visible aircraft`);
    }

    for (const [row, planeType] of models.entries()) {
      if (alternate && planeType === 'seaplane') continue;
      // Nose directions measured in the original artwork, before canvas transforms.
      const noses = alternate
        ? [planeType === 'g650' ? 150 : 28, 152, 180, -90]
        : [150, row < 3 ? -29 : planeType === 'g650' ? 30 : 150, 180, -90];
      const plane: Partial<Airplane & Seaplane> = { id: alternate ? 1 : 2, x: 0, y: 0, altitude: 1, contrail: [] };
      if (planeType === 'seaplane') plane.wake = [];
      else plane.planeType = planeType;
      for (let degrees = -180; degrees <= 360; degrees += 5) {
        const angle = degrees * radians;
        plane.angle = angle;
        const label = `${src} ${planeType} ${degrees}°`;
        const tail = createContrailParticle(plane as Airplane | Seaplane);
        assert.ok(tail.x * Math.cos(angle) + tail.y * Math.sin(angle) < 0, `${label} trail ahead of nose`);
        assert.ok(Math.abs(tail.x * Math.sin(angle) - tail.y * Math.cos(angle)) < 1e-6, `${label} trail off axis`);
        let rotation = 0, scaleX = 1, scaleY = 1, draws = 0;
        const ctx = {
          save() {}, restore() {}, translate() {},
          rotate(value: number) { rotation += value; },
          scale(x: number, y: number) { scaleX *= x; scaleY *= y; },
          drawImage(image: HTMLImageElement, x: number, y: number, w: number, h: number) {
            draws++;
            assert.equal(image, sheet, label);
            const nose = noses[Math.floor((x + w / 2) * 5 / sheet.width)] * radians;
            const heading = rotation + Math.atan2(scaleY * Math.sin(nose), scaleX * Math.cos(nose));
            assert.ok(Math.cos(heading - angle) > Math.cos(4 * radians), `${label} nose off course`);
            if (alternate) {
              assert.ok(y >= row * sheet.height / 6 - 1 && y + h <= (row + 1) * sheet.height / 6 + 1, `${label} spills into adjacent row`);
            }
          },
        } as unknown as CanvasRenderingContext2D;
        if (planeType === 'seaplane') drawSeaplanes(ctx, [plane as Seaplane], bounds, 12, 0);
        else drawAirplanes(ctx, [plane as Airplane], bounds, 12, 0);
        assert.equal(draws, 1, label);
      }
    }
  }
  console.log('✓ 飞机贴图透明度、飞行朝向与备用涂装裁剪通过');
}
