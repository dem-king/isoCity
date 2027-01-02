'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { TOPICS } from '@/components/game/panels/citizenLabels';
import { isStableTileKey } from '@/games/isocity/feedback/names';
import type { CitizenPost, CitizenTopic } from '@/games/isocity/feedback/types';

const READ_KEY = 'isocity_citizen_feed_read_tick';
const FOLLOW_UP_KEY = 'isocity_citizen_follow_up_read_tick';
const MUTED_KEY = 'isocity_citizen_feed_muted';
const FOLLOWED_KEY = 'isocity_citizen_feed_followed';
const ENABLED_KEY = 'isocity_citizen_feed_enabled';
const MODE_KEY = 'isocity_citizen_reminder_mode';
const DANMAKU_KEY = 'isocity_citizen_danmaku';
const LANGUAGE_KEY = 'isocity_citizen_language';
const IGNORED_KEY = 'isocity_citizen_ignored_topics';
export type CitizenReminderMode = 'badge' | 'major' | 'featured';
const MAX_FOLLOWED = 60;

interface CitizenFeedPrefs {
  readByCity: Record<string, number>;
  followUpByCity: Record<string, number>;
  muted: boolean;
  enabled: boolean;
  followedByCity: Record<string, string[]>;
  legacyFollows: string[];
  reminder: CitizenReminderMode;
  danmaku: boolean;
  english: boolean;
  ignoredByCity: Record<string, CitizenTopic[]>;
}

const EMPTY: CitizenFeedPrefs = {
  readByCity: {}, followUpByCity: {}, muted: false, enabled: true, followedByCity: {}, legacyFollows: [],
  reminder: 'badge', danmaku: true, english: false, ignoredByCity: {},
};
let cached: CitizenFeedPrefs | null = null;
const listeners = new Set<() => void>();

function read(key: string): unknown {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function homeKeys(value: unknown): string[] {
  return Array.isArray(value)
    ? [...new Set(value.filter((key): key is string => typeof key === 'string' && isStableTileKey(key)))].slice(0, MAX_FOLLOWED)
    : [];
}

function readTicks(key: string): Record<string, number> {
  const raw = read(key);
  return raw && typeof raw === 'object' && !Array.isArray(raw)
    ? Object.fromEntries(Object.entries(raw).filter(([, tick]) => Number.isSafeInteger(tick) && tick >= 0))
    : {};
}

function readPrefs(): CitizenFeedPrefs {
  if (cached) return cached;
  if (typeof window === 'undefined') return EMPTY;
  const follows = read(FOLLOWED_KEY);
  const followedByCity = follows && typeof follows === 'object' && !Array.isArray(follows)
    ? Object.fromEntries(Object.entries(follows).map(([id, list]) => [id, homeKeys(list)]))
    : {};
  const reminder = read(MODE_KEY);
  const raw = read(IGNORED_KEY);
  const ignoredByCity = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? Object.fromEntries(Object.entries(raw).map(([id, topics]) => [id, Array.isArray(topics)
      ? [...new Set(topics.filter((t): t is CitizenTopic => typeof t === 'string' && Object.hasOwn(TOPICS, t)))] : []])) : {};
  cached = {
    readByCity: readTicks(READ_KEY), followUpByCity: readTicks(FOLLOW_UP_KEY),
    followedByCity, legacyFollows: homeKeys(follows), muted: read(MUTED_KEY) === 1, enabled: read(ENABLED_KEY) !== 0,
    ignoredByCity, english: read(LANGUAGE_KEY) === 'en',
    danmaku: read(DANMAKU_KEY) !== 0,
    reminder: reminder === 'major' || reminder === 'featured' ? reminder : 'badge',
  };
  return cached;
}

function write(key: string, value: unknown, patch: Partial<CitizenFeedPrefs>) {
  cached = { ...readPrefs(), ...patch };
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 隐私模式或配额不足时，偏好在本次游戏内仍可用。
  }
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function usePrefs() {
  return useSyncExternalStore(subscribe, readPrefs, () => EMPTY);
}

export function useCitizenFeedEnabled() {
  return usePrefs().enabled;
}

export function useCitizenReminderMode() {
  return usePrefs().reminder;
}

export function setCitizenReminderMode(reminder: CitizenReminderMode) {
  write(MODE_KEY, reminder, { reminder });
}

export function useCitizenDanmakuEnabled() {
  return usePrefs().danmaku;
}

export function setCitizenDanmakuEnabled(danmaku: boolean) {
  write(DANMAKU_KEY, Number(danmaku), { danmaku });
}

export function useCitizenEnglish() {
  return usePrefs().english;
}

export function setCitizenEnglish(english: boolean) {
  write(LANGUAGE_KEY, english ? 'en' : 'zh', { english });
}

export function toggleIgnoredTopic(cityId: string, topic: CitizenTopic) {
  if (!cityId) return;
  const previous = readPrefs().ignoredByCity;
  const topics = Array.isArray(previous[cityId]) ? previous[cityId] : [];
  const next = topics.includes(topic) ? topics.filter(t => t !== topic) : [...topics, topic];
  const ignoredByCity = { ...previous, [cityId]: next };
  write(IGNORED_KEY, ignoredByCity, { ignoredByCity });
}

export function setCitizenFeedEnabled(enabled: boolean) {
  if (readPrefs().enabled !== enabled) write(ENABLED_KEY, Number(enabled), { enabled });
}

export function setCitizenFeedMuted(muted: boolean) {
  if (readPrefs().muted !== muted) write(MUTED_KEY, Number(muted), { muted });
}

export function markCitizenFeedRead(cityId: string, tick: number) {
  if (!cityId || !Number.isSafeInteger(tick) || tick < 0) return;
  const prev = readPrefs().readByCity;
  if (prev[cityId] === tick) return;
  const readByCity = { ...prev, [cityId]: tick };
  write(READ_KEY, readByCity, { readByCity });
}

// 回访可能晚于最新的帖子，阅读回访不能把还未加载的新动态一起标成已读。
export function markFollowUpsRead(cityId: string, tick: number) {
  if (!cityId || !Number.isSafeInteger(tick) || tick < 0) return;
  const prev = readPrefs().followUpByCity;
  if (prev[cityId] === tick) return;
  const followUpByCity = { ...prev, [cityId]: tick };
  write(FOLLOW_UP_KEY, followUpByCity, { followUpByCity });
}

function setFollows(cityId: string, keys: string[]) {
  const followedByCity = { ...readPrefs().followedByCity, [cityId]: keys };
  write(FOLLOWED_KEY, followedByCity, { followedByCity, legacyFollows: [] });
}

export function toggleCitizenFollow(cityId: string, homeKey: string): boolean {
  if (!cityId || !isStableTileKey(homeKey)) return false;
  const previous = getCitizenFollows(cityId);
  const exists = previous.includes(homeKey);
  if (!exists && previous.length >= MAX_FOLLOWED) return false;
  setFollows(cityId, exists ? previous.filter(k => k !== homeKey) : [homeKey, ...previous]);
  return !exists;
}

export function getCitizenFollows(cityId: string): string[] {
  const list = readPrefs().followedByCity[cityId];
  return Array.isArray(list) ? list : [];
}

export function countCitizenAlerts(posts: CitizenPost[], readTick: number, ignored: CitizenTopic[] = []) {
  return posts.filter(p => p.priority === 3 && p.tick > readTick && !ignored.includes(p.topic)).length;
}

export function useCitizenFeedStatus(posts: CitizenPost[], cityId: string, tick: number) {
  const { readByCity, followUpByCity, legacyFollows, enabled, muted, followedByCity, ignoredByCity } = usePrefs();
  const ignored = Array.isArray(ignoredByCity[cityId]) ? ignoredByCity[cityId] : [];
  const readTick = readByCity[cityId] ?? -1;
  const followUpTick = followUpByCity[cityId] ?? -1;
  const followed = Array.isArray(followedByCity[cityId]) ? followedByCity[cityId] : [];

  useEffect(() => {
    // 同城读取较早的存档时把游标退回载入时刻，以后的新帖才会正常亮灯。
    if (readTick > tick) markCitizenFeedRead(cityId, tick);
    if (followUpTick > tick) markFollowUpsRead(cityId, tick);
    // 旧版本没有城市维度。仅迁给首次恢复出历史帖子的城市，避免跨城复制。
    if (cityId && posts.length && legacyFollows.length && readPrefs().legacyFollows.length) {
      setFollows(cityId, legacyFollows);
    }
  }, [cityId, tick, readTick, followUpTick, posts.length, legacyFollows]);

  return {
    enabled, muted, followed, ignored, readTick: Math.min(readTick, tick), followUpTick: Math.min(followUpTick, tick),
    unread: countCitizenAlerts(posts, Math.min(readTick, tick), ignored),
    atLimit: followed.length >= MAX_FOLLOWED,
  };
}
