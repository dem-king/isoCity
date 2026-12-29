'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { RotateCcw, RotateCw } from 'lucide-react';
import type { ViewRotation } from './viewRotation';

// ============================================================================
// Types
// ============================================================================

export interface ViewRotateControlProps {
  viewRotation: ViewRotation;
  onRotate: (direction: 1 | -1) => void;
}

// Compass marker angle: at rotation 0 world north points to the upper-left of
// the isometric screen, each clockwise view step turns it by 90°.
const COMPASS_BASE_ANGLE = -45;

// ============================================================================
// Component
// ============================================================================

/**
 * Camera view rotation control.
 * IsoCity uses pre-rendered isometric sprites, so the view rotates in 90°
 * steps (four view directions). This card shows the current orientation and
 * lets the player rotate left/right; Q/E and Shift + right-button drag also work.
 */
export const ViewRotateControl = React.memo(function ViewRotateControl({
  viewRotation,
  onRotate,
}: ViewRotateControlProps) {
  const degrees = viewRotation * 90;
  const compassAngle = COMPASS_BASE_ANGLE + degrees;

  return (
    <Card
      className="p-2.5 shadow-lg bg-card/90 border-border/70 backdrop-blur-sm"
      title="Q / E 或 Shift + 右键拖动旋转，按 V 进入 3D 漫游"
    >
      <div className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground font-semibold mb-2">
        视角
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onRotate(-1)}
          className="h-8 w-8 p-0"
          title="向左旋转视角 (Q)"
          aria-label="向左旋转视角"
        >
          <RotateCcw className="w-4 h-4" />
        </Button>

        {/* Compass rose: the "N" marker rotates with the camera */}
        <div className="relative w-9 h-9 rounded-full border border-border/70 bg-background/60 flex items-center justify-center">
          <div
            className="absolute inset-0 flex items-start justify-center transition-transform duration-200"
            style={{ transform: `rotate(${compassAngle}deg)` }}
          >
            <span className="mt-[2px] text-[8px] font-bold leading-none text-red-400">N</span>
          </div>
          <div className="w-1.5 h-1.5 rounded-full bg-foreground/70" />
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => onRotate(1)}
          className="h-8 w-8 p-0"
          title="向右旋转视角 (E)"
          aria-label="向右旋转视角"
        >
          <RotateCw className="w-4 h-4" />
        </Button>
      </div>

      <div className="mt-1 text-center text-[10px] text-muted-foreground font-mono tabular-nums">
        {degrees}°
      </div>
    </Card>
  );
});
