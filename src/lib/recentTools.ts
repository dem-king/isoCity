'use client';

import { useSyncExternalStore } from 'react';
import type { Tool } from '@/types/game';

const STORAGE_KEY = 'isocity_recent_tools';
const MAX_RECENT = 8;

// 不写入"最近使用"的工具：选择/推土机属于模式控制，不算建造选择
const IGNORED_TOOLS: ReadonlySet<Tool> = new Set<Tool>(['select', 'bulldoze']);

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
      ? parsed.filter((item): item is Tool => typeof item === 'string').slice(0, MAX_RECENT)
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

/** 记录一次工具选择；同一工具会移动到最前，最多保留 8 个 */
export function addRecentTool(tool: Tool): void {
  if (IGNORED_TOOLS.has(tool)) return;
  const prev = readFromStorage();
  if (prev[0] === tool) return;
  const next = [tool, ...prev.filter((item) => item !== tool)].slice(0, MAX_RECENT);
  write(next);
}

export function clearRecentTools(): void {
  write([]);
}

/** React hook：订阅最近使用列表变化（服务端渲染返回空列表） */
export function useRecentTools(): Tool[] {
  return useSyncExternalStore(subscribe, getRecentTools, () => EMPTY);
}
