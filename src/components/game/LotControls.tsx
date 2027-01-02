'use client';

import { Magnet, RotateCcw, RotateCw } from 'lucide-react';

export type LotControlsProps = {
  degrees?: number;
  toggleSnap: () => void;
  rotate: (step: number) => void;
  setAngle: (degrees: number) => void;
};

/** 手建工具共用一组操作，触屏也可逐度调整。 */
export function LotControls({ degrees, toggleSnap, rotate, setAngle }: LotControlsProps) {
  const snap = degrees === undefined;
  const button = 'flex h-7 shrink-0 items-center justify-center gap-1 rounded-full px-1.5 hover:bg-current/10 focus-visible:outline-2 max-sm:h-10 max-sm:px-3';
  return (
    <div role="group" aria-label="建筑位置与朝向" className="flex shrink-0 items-center gap-0.5 text-xs">
      <button type="button" className={button + (snap ? ' bg-emerald-500/20' : ' bg-current/10')}
        aria-pressed={snap} aria-label="沿街吸附" title="F 切换沿街吸附和自由摆放" onClick={toggleSnap}>
        <Magnet size={14} />{snap ? '沿街吸附' : '自由摆放'}
      </button>
      <button type="button" aria-label="向左旋转" title="左旋 15°（[），按住 Shift 微调 1°" className={button}
        onClick={e => rotate(e.shiftKey ? -1 : -15)}><RotateCcw size={14} /></button>
      {!snap && <>
        <input type="range" min={0} max={359} step={1} value={degrees} aria-label="建筑朝向角度"
          className="w-20 cursor-pointer accent-emerald-500 sm:w-24" onChange={e => setAngle(Number(e.target.value))} />
        <span className="w-8 text-right tabular-nums">{degrees}°</span>
      </>}
      <button type="button" aria-label="向右旋转" title="右旋 15°（]），按住 Shift 微调 1°" className={button}
        onClick={e => rotate(e.shiftKey ? 1 : 15)}><RotateCw size={14} /></button>
    </div>
  );
}
