'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Keyboard } from 'lucide-react';
import { ROAD_MODE_KEYS } from './roadSketch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

// 全局回调：允许侧边栏按钮 / 快捷键打开帮助弹窗（与 CommandMenu 同一模式）
let openShortcutsHelpCallback: (() => void) | null = null;

export function openShortcutsHelp() {
  openShortcutsHelpCallback?.();
}

type ShortcutRow = {
  keys: string[];
  description: string;
};

type ShortcutGroup = {
  title: string;
  rows: ShortcutRow[];
};

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: '镜头',
    rows: [
      { keys: ['自由飞行', '自由步行'], description: '在 3D 镜头栏切换，Esc 返回建造' },
      { keys: ['WASD', 'Shift'], description: '自由移动，按住 Shift 加速，拖动画面环视' },
      { keys: ['空格', 'Ctrl 或 X'], description: '飞行时上升、下降' },
      { keys: ['选地', '自由步行'], description: '从所选地块附近起步，对准开放的门走入或走出' },
      { keys: ['点击行人或车辆'], description: '跟随出行，Shift 点击可直接查看下方地块' },
      { keys: ['C'], description: '跟随时切换第一、第三人称视角' },
      { keys: ['H'], description: '跟随时隐藏或显示跟随面板' },
      { keys: ['Esc'], description: '停止跟随、撤回道路节点或取消当前工具' },
      { keys: ['左键拖动'], description: '选择工具下平移视角，点击查看地块' },
      { keys: ['W', 'A', 'S', 'D'], description: '平移视角（方向键同样有效）' },
      { keys: ['右键拖动'], description: '旋转视角和调整俯仰' },
      { keys: ['中键拖动'], description: '平移视角' },
      { keys: ['滚轮'], description: '以鼠标位置为中心平滑缩放' },
      { keys: ['+', '-'], description: '放大 / 缩小视角' },
      { keys: ['Q', 'E'], description: '向左 / 向右旋转视角' },
      { keys: ['M'], description: '折叠 / 展开小地图' },
      { keys: ['Home'], description: '复位视角' },
    ],
  },
  {
    title: '建造工具',
    rows: [
      { keys: ['1'], description: '道路' },
      { keys: ['2'], description: '林荫大道' },
      { keys: ['3'], description: '高速公路' },
      { keys: [ROAD_MODE_KEYS.free], description: '自由绘制道路或围栏直线' },
      { keys: ['PageUp', 'PageDown'], description: '调整高架高度（1～36 米），按住 Shift 微调 0.1 米' },
      { keys: [ROAD_MODE_KEYS.curve], description: '为道路或围栏绘制曲线' },
      { keys: [ROAD_MODE_KEYS.grid], description: '沿网格建造围栏和围墙' },
      { keys: ['R'], description: '住宅区规划' },
      { keys: ['C'], description: '商业区规划' },
      { keys: ['I'], description: '工业区规划' },
      { keys: ['B'], description: '推土机 / 拆除' },
      { keys: ['T'], description: '指向地图上的建筑或道路取同款，也可先按 T 再点选' },
      { keys: ['F'], description: '切换可旋转装饰的朝向' },
      { keys: ['滚轮'], description: '在素材栏内翻页，在地图上缩放' },
      { keys: ['Shift', '← / →'], description: '调整已聚焦的收藏顺序，也可直接拖动' },
      { keys: ['Shift', '左键'], description: '单次放置后自动回到选择模式' },
      { keys: ['右键单击', 'Esc'], description: '取消当前工具，回到选择模式' },
    ],
  },
  {
    title: '搜索与面板',
    rows: [
      { keys: ['Ctrl', 'K'], description: '全局搜索工具与建筑' },
      { keys: ['/'], description: '打开全局搜索' },
      { keys: ['G'], description: '打开素材图鉴，按名称或分类搜索' },
      { keys: ['O'], description: '打开 / 关闭数据视图（覆盖层）面板' },
      { keys: ['`'], description: '切换到最近使用的下一个工具' },
      { keys: ['Ctrl', 'Z'], description: '撤销上一步' },
      { keys: ['Ctrl', 'Shift', 'Z'], description: '重做（Ctrl+Y 同样有效）' },
      { keys: ['方向键', 'Enter'], description: '在图鉴中选择素材并返回地图' },
      { keys: ['?'], description: '打开 / 关闭本快捷键面板' },
    ],
  },
  {
    title: '时间与鼠标',
    rows: [
      { keys: ['空格'], description: '建造时暂停 / 继续游戏' },
      { keys: ['P'], description: '暂停 / 继续游戏' },
      { keys: ['左键'], description: '选择地块、放置建筑或工具' },
      { keys: ['左键拖动'], description: '框选分区、铺设道路、连续建造或拆除' },
      { keys: ['右键单击'], description: '取消当前工具 / 关闭覆盖层 / 取消选中' },
      { keys: ['小地图点击拖动'], description: '快速移动到对应位置' },
    ],
  },
];

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-[20px] select-none items-center justify-center rounded border border-sidebar-border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
      {children}
    </kbd>
  );
}

export function ShortcutsHelp() {
  const [open, setOpen] = useState(false);

  const handleOpenChange = useCallback((next: boolean) => {
    setOpen(next);
  }, []);

  useEffect(() => {
    openShortcutsHelpCallback = () => setOpen(prev => !prev);
    return () => {
      openShortcutsHelpCallback = null;
    };
  }, []);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="max-w-2xl bg-sidebar border-sidebar-border"
        onKeyDown={(e) => {
          if (e.key === '?' || e.key === 'F1') {
            e.preventDefault();
            setOpen(false);
          }
        }}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Keyboard className="h-4 w-4 text-muted-foreground" />
            键盘与鼠标快捷键
          </DialogTitle>
          <DialogDescription>
            按 <Kbd>?</Kbd> 或 <Kbd>F1</Kbd> 可随时打开此面板
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
          {SHORTCUT_GROUPS.map(group => (
            <div key={group.title}>
              <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                {group.title}
              </div>
              <div className="flex flex-col gap-1.5">
                {group.rows.map(row => (
                  <div key={row.description} className="flex items-center justify-between gap-3 text-xs">
                    <span className="text-muted-foreground">{row.description}</span>
                    <span className="flex shrink-0 items-center gap-1">
                      {row.keys.map(key => (
                        <Kbd key={key}>{key}</Kbd>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
