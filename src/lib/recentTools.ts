'use client';

import { useSyncExternalStore } from 'react';
import type { Tool } from '@/types/game';
import { isBuildTool } from '@/components/game/buildCatalog';

const STORAGE_KEY = 'isocity_recent_tools';
const MAX_RECENT = 8;

const EMPTY: Tool[] = [];
let cached: Tool[] | null = null;
const listeners = new Set<() => void>();

function readFromStorage(): Tool[] {
  if (cached) return cached;
  if (typeof window === 'undefined') return EMPTY;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    cached = Array.isArray(parsed)
      ? [...new Set(parsed.filter(isBuildTool))].slice(0, MAX_RECENT)
      : EMPTY;
  } catch {
    cached = EMPTY;
  }
  return cached;
}

function write(tools: Tool[]): void {
  cached = tools;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tools));
    }
  } catch {
    // 存储不可用（隐私模式/配额）时只保留内存态
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 读取最近使用过的工具（最新的在前） */
export function getRecentTools(): Tool[] {
  return readFromStorage();
}

function moveToFront(tools: Tool[], tool: Tool): Tool[] {
  if (tools[0] === tool) return tools;
  return [tool, ...tools.filter(item => item !== tool)].slice(0, MAX_RECENT);
}

/** 记录一次工具选择；同一工具会移动到最前，最多保留 8 个 */
export function addRecentTool(tool: Tool): void {
  if (!isBuildTool(tool)) return;
  const prev = readFromStorage();
  const next = moveToFront(prev, tool);
  if (next !== prev) write(next);
}

/**
 * 按首次切换时的顺序轮换。setTool 仍会把每次选中的素材移到最近列表首位，
 * 仅当选中项和更新后的列表都符合预期时才沿用原顺序。每个游戏实例独立持有。
 */
export function createRecentToolCycler(): (selected: Tool) => Tool | undefined {
  let order: Tool[] = [];
  let expected: Tool[] = [];
  return selected => {
    const recent = getRecentTools();
    if (!recent.length) {
      expected = [];
      return undefined;
    }
    if (selected !== expected[0] || recent.length !== expected.length ||
        recent.some((tool, i) => tool !== expected[i])) {
      order = recent;
    }
    const next = order[(order.indexOf(selected) + 1) % order.length];
    expected = moveToFront(recent, next);
    return next;
  };
}

export function clearRecentTools(): void {
  write([]);
}

/** React hook：订阅最近使用列表变化（服务端渲染返回空列表） */
export function useRecentTools(): Tool[] {
  return useSyncExternalStore(subscribe, getRecentTools, () => EMPTY);
}
