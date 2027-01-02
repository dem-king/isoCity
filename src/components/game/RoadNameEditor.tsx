'use client';

import React, { useState } from 'react';
import { ArrowUpRight, Check, PencilLine, X } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { normalizeRoadName, ROAD_NAME_LIMIT, type RoadNameChoice } from '@/games/isocity/roadNames';
import { formatLevel } from '@/games/isocity/roadHeight';
import { buildingName } from '@/lib/zh';
import { gridToScreen } from './utils';
import { roadKey, selectRoad, type roadOptions } from './roadSelection';
import type { SamplePoint } from './toolSampling';

function NameField({ choice, multiple, active, onSelect }: {
  choice: RoadNameChoice; multiple: boolean; active: boolean; onSelect: () => void;
}) {
  const { setRoadName } = useGame();
  const { target, kind, name, direction } = choice;
  const [value, setValue] = useState(name);
  const [editing, setEditing] = useState(!name);
  const start = gridToScreen(0, 0, 0, 0);
  const end = gridToScreen(direction.x, direction.y, 0, 0);
  const angle = Math.atan2(end.screenY - start.screenY, end.screenX - start.screenX) * 180 / Math.PI;
  const label = target.layer === 'elevated' ? `高架 ${formatLevel(target.height ?? 1)} · ${buildingName(kind)}` : buildingName(kind);
  const changed = normalizeRoadName(value) !== name;
  return (
    <form
      className={multiple ? `space-y-1.5 rounded-md border p-1.5 max-sm:p-1 ${active
        ? 'border-sky-300/50 bg-sky-400/10' : 'border-transparent hover:bg-white/5'}` : 'space-y-1.5'}
      aria-current={multiple && active ? 'true' : undefined}
      onFocus={active ? undefined : onSelect}
      onClick={active ? undefined : onSelect}
      onSubmit={event => {
        event.preventDefault();
        if (changed) setRoadName(target, value);
        setEditing(!normalizeRoadName(value));
      }}
    >
      <div className="flex items-center justify-between gap-1 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1">
          {multiple && <ArrowUpRight size={14} className="text-primary" style={{ transform: `rotate(${angle + 45}deg)` }} />}
          {multiple || target.layer === 'elevated' ? label : '道路名称'}
        </span>
        {editing && <span>{target.layer === 'vector' ? '整条绘制路径' : '连续路段'}</span>}
      </div>
      {editing ? (
        <div className="flex items-center gap-1.5">
          <input
            aria-label={multiple ? `${label}名称` : '道路名称'}
            placeholder="输入路名"
            value={value}
            maxLength={ROAD_NAME_LIMIT}
            onChange={event => setValue(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
                setValue(name);
                setEditing(!name);
                event.currentTarget.blur();
              }
            }}
            className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background/70 px-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
          />
          <button type="submit" disabled={!changed}
            className="inline-flex h-9 items-center gap-1 rounded-md bg-primary px-2 text-xs font-medium text-primary-foreground disabled:opacity-40">
            <Check size={14} />{name && !normalizeRoadName(value) ? '清除' : '保存'}
          </button>
          {name && <button type="button" aria-label="取消改名" onClick={() => { setEditing(false); setValue(name); }}
            className="p-1 text-muted-foreground hover:text-foreground"><X size={15} /></button>}
        </div>
      ) : (
        <button type="button" className="flex w-full items-center justify-between gap-2 text-left" onClick={() => setEditing(true)}>
          <span className="break-all font-medium">{name}</span>
          <span className="flex shrink-0 items-center gap-1 text-xs text-primary"><PencilLine size={13} />改名</span>
        </button>
      )}
    </form>
  );
}

export function RoadNameEditor({ point, options, onSelect }: {
  point: SamplePoint; options: ReturnType<typeof roadOptions>; onSelect: (next: SamplePoint) => void;
}) {
  const { x, y } = point;
  const { choices, selected } = options;
  if (!choices.length) return null;
  return (
    <div className="col-span-full space-y-2 rounded-lg border border-border/70 bg-muted/40 p-2 text-sm max-sm:space-y-1 max-sm:p-1">
      {choices.map(choice => {
        const t = choice.target;
        return <NameField key={`${x},${y}:${roadKey(t)}:${choice.name}`} choice={choice} multiple={choices.length > 1}
          active={choice === selected} onSelect={() => onSelect(selectRoad(point, t))} />;
      })}
    </div>
  );
}
