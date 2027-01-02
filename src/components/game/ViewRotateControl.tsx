'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { RotateCcw, RotateCw } from 'lucide-react';

// ============================================================================
// Types
// ============================================================================

export interface ViewRotateControlProps {
  cameraAngle?: number;
  onRotate: (direction: 1 | -1) => void;
}

// At the initial camera angle world north points to the upper left.
const COMPASS_BASE_ANGLE = -45;

// ============================================================================
// Component
// ============================================================================

export const ViewRotateControl = React.memo(function ViewRotateControl({
  cameraAngle,
  onRotate,
}: ViewRotateControlProps) {
  const angle = cameraAngle ?? 0;
  const degrees = ((Math.round(angle) % 360) + 360) % 360;
  const compassAngle = COMPASS_BASE_ANGLE + angle;

  return (
    <Card
      className="rounded-xl p-[3px] shadow-lg bg-card/95 border-border/70"
      title={`视角 ${degrees}° · Q / E 或右键拖动旋转`}
    >
      <div className="flex flex-col items-center lg:flex-row">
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
        <div className="relative w-7 h-7 rounded-full border border-border/70 bg-background/60 flex items-center justify-center">
          <div
            className="absolute inset-0 flex flex-col items-center"
            aria-label={`视角 ${degrees}°`} role="img"
            style={{ transform: `rotate(${compassAngle}deg)` }}
          >
            <span className="mt-px text-[8px] font-bold leading-none text-red-400">N</span>
            <span className="h-1 w-0.5 bg-red-400" />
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
    </Card>
  );
});
