'use client';

import { useSyncExternalStore } from 'react';
import type { Tool } from '@/types/game';
import { isBuildTool } from '@/components/game/buildCatalog';

const STORAGE_KEY = 'isocity_favorite_tools';
export const MAX_FAVORITES = 24;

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
      ? [...new Set(parsed.filter(isBuildTool))].slice(0, MAX_FAVORITES)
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

/** 收藏的工具（按收藏顺序） */
export function getFavoriteTools(): Tool[] {
  return readFromStorage();
}

export function isFavoriteTool(tool: Tool): boolean {
  return readFromStorage().includes(tool);
}

/** 切换收藏状态；返回切换后是否已收藏 */
export function toggleFavoriteTool(tool: Tool): boolean {
  if (!isBuildTool(tool)) return false;
  const prev = readFromStorage();
  const exists = prev.includes(tool);
  if (!exists && prev.length >= MAX_FAVORITES) return false;
  const next = exists
    ? prev.filter((item) => item !== tool)
    : [...prev, tool];
  write(next);
  return !exists;
}

/** 只有玩家主动调整时才移动已有的常用项。 */
export function moveFavoriteTool(tool: Tool, target: Tool): void {
  const prev = readFromStorage();
  const from = prev.indexOf(tool);
  const to = prev.indexOf(target);
  if (from < 0 || to < 0 || from === to) return;
  const next = prev.slice();
  next.splice(from, 1);
  next.splice(to, 0, tool);
  write(next);
}

export function clearFavoriteTools(): void {
  write([]);
}

/** React hook：订阅收藏列表变化（服务端渲染返回空列表） */
export function useFavoriteTools(): Tool[] {
  return useSyncExternalStore(subscribe, getFavoriteTools, () => EMPTY);
}
