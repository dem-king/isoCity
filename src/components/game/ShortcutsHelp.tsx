'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Keyboard } from 'lucide-react';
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
      { keys: ['W', 'A', 'S', 'D'], description: '平移视角（方向键同样有效）' },
      { keys: ['空格', '+', '左键拖动'], description: '按住空格拖动平移视角' },
      { keys: ['中键拖动'], description: '平移视角' },
      { keys: ['滚轮'], description: '以鼠标位置为中心缩放' },
      { keys: ['+', '-'], description: '放大 / 缩小视角' },
      { keys: ['Q', 'E'], description: '向左 / 向右旋转视角' },
      { keys: ['右键拖动'], description: '左右拖动旋转视角' },
    ],
  },
  {
    title: '建造工具',
    rows: [
      { keys: ['1'], description: '道路' },
      { keys: ['2'], description: '林荫大道' },
      { keys: ['3'], description: '高速公路' },
      { keys: ['R'], description: '住宅区规划' },
      { keys: ['C'], description: '商业区规划' },
      { keys: ['I'], description: '工业区规划' },
      { keys: ['B'], description: '推土机 / 拆除' },
      { keys: ['右键', 'Esc'], description: '取消当前工具，回到选择模式' },
    ],
  },
  {
    title: '游戏与界面',
    rows: [
      { keys: ['空格'], description: '轻按：暂停 / 继续游戏' },
      { keys: ['P'], description: '暂停 / 继续游戏' },
      { keys: ['Ctrl', 'K'], description: '搜索工具与建筑' },
      { keys: ['Esc'], description: '关闭弹窗 / 取消选中 / 退出工具' },
      { keys: ['?'], description: '打开 / 关闭本快捷键面板' },
    ],
  },
  {
    title: '鼠标',
    rows: [
      { keys: ['左键'], description: '选择地块、放置建筑或工具' },
      { keys: ['左键拖动'], description: '框选分区、连续铺设道路 / 拆除' },
      { keys: ['右键单击'], description: '取消当前工具 / 关闭信息面板' },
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
