'use client';

import React, { useEffect, useState } from 'react';
import { useGame } from '@/context/GameContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  MAX_BLUEPRINT_DIM,
  MAX_BLUEPRINTS,
  addBlueprint,
  captureBlueprint,
  loadBlueprints,
  removeBlueprint,
  saveBlueprints,
  type BlueprintSlot,
} from '@/games/isocity/blueprints';

interface BlueprintPanelProps {
  selectedTile?: { x: number; y: number } | null;
}

export function BlueprintPanel({ selectedTile }: BlueprintPanelProps) {
  const { state, setActivePanel, blueprintStamp, setBlueprintStamp } = useGame();
  const [slots, setSlots] = useState<BlueprintSlot[]>([]);
  const [capture, setCapture] = useState(() => {
    const center = Math.max(0, Math.floor(state.gridSize / 2) - 3);
    return {
      x: String(center),
      y: String(center),
      width: '7',
      height: '7',
      name: '',
      note: '',
    };
  });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    // 延迟一拍读取 localStorage，避免 SSR 水合不一致与同步 setState 级联渲染
    const timer = setTimeout(() => setSlots(loadBlueprints()), 0);
    return () => clearTimeout(timer);
  }, []);

  const useSelectedTile = () => {
    if (!selectedTile) return;
    setCapture((c) => ({ ...c, x: String(selectedTile.x), y: String(selectedTile.y) }));
  };

  const handleCapture = () => {
    setError('');
    setMessage('');
    const ox = parseInt(capture.x, 10);
    const oy = parseInt(capture.y, 10);
    const w = parseInt(capture.width, 10);
    const h = parseInt(capture.height, 10);
    if (![ox, oy, w, h].every((n) => Number.isFinite(n))) {
      setError('请输入有效的数字坐标与宽高');
      return;
    }
    const result = captureBlueprint({
      grid: state.grid,
      gridSize: state.gridSize,
      originX: ox,
      originY: oy,
      width: w,
      height: h,
      name: capture.name,
      note: capture.note,
      cityName: state.cityName,
    });
    if (!result.ok) {
      setError(result.reason);
      return;
    }
    const next = addBlueprint(result.slot);
    setSlots(next);
    setMessage(`已保存蓝图「${result.slot.name}」（${result.slot.width}×${result.slot.height}）`);
    setCapture((c) => ({ ...c, name: '', note: '' }));
  };

  const updateMeta = (id: string, patch: Partial<Pick<BlueprintSlot, 'name' | 'note'>>) => {
    const next = slots.map((bp) =>
      bp.id === id ? { ...bp, ...patch, updatedAt: Date.now() } : bp
    );
    setSlots(next);
    saveBlueprints(next);
  };

  const handleDelete = (bp: BlueprintSlot) => {
    if (typeof window !== 'undefined' && !window.confirm(`删除蓝图「${bp.name}」？`)) return;
    const next = removeBlueprint(bp.id);
    setSlots(next);
    if (blueprintStamp?.id === bp.id) setBlueprintStamp(null);
  };

  const startStamp = (bp: BlueprintSlot) => {
    setBlueprintStamp(bp);
    setActivePanel('none');
  };

  return (
    <Dialog open={true} onOpenChange={() => setActivePanel('none')}>
      <DialogContent className="max-w-[760px] max-h-[86vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>蓝图库</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          <p className="text-xs text-muted-foreground leading-relaxed">
            把满意的街区存成可复用的等距印章（含道路/分区/建筑/等级/朝向/轨道叠层，附缩略图与备注）。
            放置时只能盖在草地或树木上；水域蓝图可覆盖草地/树木/水面。每次放置都可用 Ctrl+Z 撤销。
          </p>

          {blueprintStamp && (
            <div className="rounded-md border border-primary/40 bg-primary/10 px-3 py-2 flex items-center justify-between gap-3 text-xs">
              <span>
                正在放置蓝图：<span className="font-medium text-foreground">{blueprintStamp.name}</span>
                <span className="text-muted-foreground">（{blueprintStamp.width}×{blueprintStamp.height}，点击地图左上角放置，右键 / Esc 取消）</span>
              </span>
              <Button size="sm" variant="outline" onClick={() => setBlueprintStamp(null)}>
                取消放置
              </Button>
            </div>
          )}

          <div className="rounded-lg border border-border/60 bg-muted/20 p-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-sm">捕获选区</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={useSelectedTile}
                disabled={!selectedTile}
                title={selectedTile ? `选中地块 (${selectedTile.x}, ${selectedTile.y})` : '先关闭面板并在地图上点选一个地块'}
              >
                用选中地块{selectedTile ? `（${selectedTile.x}, ${selectedTile.y}）` : ''}
              </Button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <label className="space-y-1">
                <span className="text-[10px] text-muted-foreground uppercase tracking-wider">左上角 X</span>
                <Input
                  type="number"
                  value={capture.x}
                  onChange={(e) => setCapture((c) => ({ ...c, x: e.target.value }))}
                  className="h-8 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-muted-foreground uppercase tracking-wider">左上角 Y</span>
                <Input
                  type="number"
                  value={capture.y}
                  onChange={(e) => setCapture((c) => ({ ...c, y: e.target.value }))}
                  className="h-8 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-muted-foreground uppercase tracking-wider">宽（格）</span>
                <Input
                  type="number"
                  min={1}
                  max={MAX_BLUEPRINT_DIM}
                  value={capture.width}
                  onChange={(e) => setCapture((c) => ({ ...c, width: e.target.value }))}
                  className="h-8 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-muted-foreground uppercase tracking-wider">高（格）</span>
                <Input
                  type="number"
                  min={1}
                  max={MAX_BLUEPRINT_DIM}
                  value={capture.height}
                  onChange={(e) => setCapture((c) => ({ ...c, height: e.target.value }))}
                  className="h-8 text-xs"
                />
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[10px] text-muted-foreground uppercase tracking-wider">名称</span>
                <Input
                  value={capture.name}
                  placeholder="例如：樱花住宅街 / 中央商务区"
                  onChange={(e) => setCapture((c) => ({ ...c, name: e.target.value }))}
                  className="h-8 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-muted-foreground uppercase tracking-wider">备注</span>
                <Input
                  value={capture.note}
                  placeholder="记录这枚印章的用途或满意度"
                  onChange={(e) => setCapture((c) => ({ ...c, note: e.target.value }))}
                  className="h-8 text-xs"
                />
              </label>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={handleCapture}>捕获选区为蓝图</Button>
              <span className="text-[10px] text-muted-foreground">
                地图 {state.gridSize}×{state.gridSize} · 选区最大 {MAX_BLUEPRINT_DIM}×{MAX_BLUEPRINT_DIM}
              </span>
            </div>
            <p className="text-[10px] text-muted-foreground">
              提示：先用「选择」工具在地图上点一个满意街区的左上角地块，再打开蓝图库点「用选中地块」。
            </p>
            {error && <p className="text-xs text-red-400">{error}</p>}
            {message && <p className="text-xs text-emerald-400">{message}</p>}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider">已保存蓝图（{slots.length}）</span>
              <span className="text-[10px] text-muted-foreground">保存在本地浏览器 · 最多 {MAX_BLUEPRINTS} 槽</span>
            </div>

            {slots.length === 0 ? (
              <div className="rounded-md border border-dashed border-border/70 py-8 text-center text-xs text-muted-foreground">
                还没有蓝图。选一块满意的街区，填好坐标与宽高后点击「捕获选区为蓝图」。
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {slots.map((bp) => {
                  const isActive = blueprintStamp?.id === bp.id;
                  return (
                    <div
                      key={bp.id}
                      className={`rounded-lg border p-3 space-y-2 transition-colors ${
                        isActive ? 'border-primary bg-primary/5' : 'border-border/60 bg-card/60'
                      }`}
                    >
                      <div className="flex gap-3">
                        <div className="w-32 h-24 shrink-0 rounded-md overflow-hidden bg-slate-950/70 border border-border/40 flex items-center justify-center">
                          {bp.thumbnail ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={bp.thumbnail} alt={bp.name} className="w-full h-full object-contain" />
                          ) : (
                            <span className="text-[10px] text-muted-foreground">无缩略图</span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-center gap-1.5">
                            <Input
                              value={bp.name}
                              onChange={(e) => updateMeta(bp.id, { name: e.target.value })}
                              className="h-7 text-xs flex-1"
                              aria-label="蓝图名称"
                            />
                            <Badge variant="secondary" className="text-[10px] shrink-0">
                              {bp.width}×{bp.height}
                            </Badge>
                          </div>
                          <Input
                            value={bp.note}
                            placeholder="备注…"
                            onChange={(e) => updateMeta(bp.id, { note: e.target.value })}
                            className="h-7 text-[11px]"
                            aria-label="蓝图备注"
                          />
                          <div className="text-[10px] text-muted-foreground truncate">
                            {bp.sourceCity ? `来自 ${bp.sourceCity} · ` : ''}
                            {new Date(bp.createdAt).toLocaleDateString('zh-CN')}
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" className="flex-1 h-7 text-xs" onClick={() => startStamp(bp)}>
                          印章放置
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs text-red-400 hover:text-red-300"
                          onClick={() => handleDelete(bp)}
                        >
                          删除
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
