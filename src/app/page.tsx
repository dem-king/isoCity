'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  FerrisWheel,
  type LucideIcon,
} from 'lucide-react';

type WorldId = 'city' | 'coaster';

type World = {
  id: WorldId;
  href: string;
  index: string;
  kicker: string;
  overline: string;
  title: string;
  description: string;
  tags: string[];
  image: string;
  icon: LucideIcon;
  cta: string;
  ctaSaved: string;
  /** Accent text color */
  accentText: string;
  /** Accent hairline */
  accentLine: string;
  /** Saved-progress badge */
  marker: string;
  /** Card hover border + glow */
  cardHover: string;
  /** Arrow button hover state */
  arrowHover: string;
  /** Color tint layered over the cover image */
  tint: string;
};

const WORLDS: World[] = [
  {
    id: 'city',
    href: '/city',
    index: '01',
    kicker: 'CITY BUILDER',
    overline: '等距城市建造',
    title: '大帅哥城市',
    description:
      '从一片空地，到一座都会。规划街道、划分区位，看城市在指尖生长。',
    tags: ['等距视角', '实时模拟', '多人共建'],
    image: '/hub-city.webp',
    icon: Building2,
    cta: '进入城市',
    ctaSaved: '继续建造',
    accentText: 'text-amber-200/85',
    accentLine: 'bg-amber-300/60',
    marker: 'border-amber-200/30 bg-amber-200/10 text-amber-100/90',
    cardHover:
      'hover:border-amber-200/45 hover:shadow-[0_28px_90px_-36px_rgba(240,190,110,0.5)]',
    arrowHover:
      'group-hover:border-amber-200/60 group-hover:bg-amber-200/15 group-hover:text-amber-100',
    tint: 'bg-[linear-gradient(135deg,rgba(10,20,38,0.32)_0%,rgba(10,16,28,0.03)_45%,rgba(58,40,12,0.4)_100%)]',
  },
  {
    id: 'coaster',
    href: '/coaster',
    index: '02',
    kicker: 'THEME PARK',
    overline: '过山车主题乐园',
    title: 'IsoCoaster',
    description:
      '铺设蜿蜒轨道，设计惊险过山车，经营一座宾客盈门的主题乐园。',
    tags: ['轨道设计', '乐园经营', '合作模式'],
    image: '/hub-coaster.webp',
    icon: FerrisWheel,
    cta: '进入乐园',
    ctaSaved: '继续经营',
    accentText: 'text-emerald-200/85',
    accentLine: 'bg-emerald-300/60',
    marker: 'border-emerald-200/30 bg-emerald-200/10 text-emerald-100/90',
    cardHover:
      'hover:border-emerald-300/45 hover:shadow-[0_28px_90px_-36px_rgba(52,211,153,0.45)]',
    arrowHover:
      'group-hover:border-emerald-300/60 group-hover:bg-emerald-300/15 group-hover:text-emerald-100',
    tint: 'bg-[linear-gradient(135deg,rgba(4,30,24,0.42)_0%,rgba(5,20,16,0.03)_45%,rgba(3,46,34,0.45)_100%)]',
  },
];

// Autosave keys used by each game (see src/app/city/page.tsx and src/games/coaster/saveUtils.ts)
const SAVE_KEYS: Record<WorldId, string> = {
  city: 'isocity-game-state',
  coaster: 'coaster-tycoon-state',
};

function detectSaves(): Record<WorldId, boolean> {
  if (typeof window === 'undefined') return { city: false, coaster: false };
  const has = (key: string) => {
    try {
      return Boolean(window.localStorage.getItem(key));
    } catch {
      return false;
    }
  };
  return { city: has(SAVE_KEYS.city), coaster: has(SAVE_KEYS.coaster) };
}

function BrandMark() {
  return (
    <svg viewBox="0 0 40 40" className="h-9 w-9" aria-hidden="true">
      <path
        d="M20 3 36 12 20 21 4 12Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
        opacity="0.9"
      />
      <path
        d="M4 12v9l16 9V21Z"
        fill="currentColor"
        opacity="0.13"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M36 12v9l-16 9V21Z"
        fill="currentColor"
        opacity="0.28"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M20 21v9" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
    </svg>
  );
}

function WorldCard({ world, saved }: { world: World; saved: boolean }) {
  const Icon = world.icon;
  return (
    <Link
      href={world.href}
      prefetch={false}
      aria-label={`${world.title} — ${saved ? world.ctaSaved : world.cta}`}
      className={`group relative flex min-h-[380px] flex-col justify-between overflow-hidden rounded-sm border border-white/10 bg-[#0a1018] p-6 outline-none transition-all duration-500 focus-visible:ring-2 focus-visible:ring-white/30 sm:min-h-[430px] sm:p-8 lg:min-h-[520px] ${world.cardHover}`}
    >
      {/* Cover image + overlays */}
      <div className="absolute inset-0" aria-hidden="true">
        <div
          className="absolute inset-0 scale-[1.02] bg-cover bg-center transition-transform duration-[1400ms] ease-out group-hover:scale-[1.08]"
          style={{ backgroundImage: `url(${world.image})` }}
        />
        <div className={`absolute inset-0 ${world.tint}`} />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(5,8,13,0.55)_0%,rgba(5,8,13,0.08)_30%,rgba(5,8,13,0.58)_64%,rgba(5,8,13,0.96)_100%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(5,8,13,0.42)_0%,transparent_55%)]" />
      </div>

      {/* Top row: index + kicker + arrow */}
      <div className="relative z-10 flex items-start justify-between gap-4">
        <div className="flex items-center gap-3 text-[10px] tracking-[0.3em] text-white/55">
          <span className="tabular-nums text-white/40">{world.index}</span>
          <span className={`h-px w-8 ${world.accentLine}`} />
          <span>{world.kicker}</span>
        </div>
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-white/70 backdrop-blur-md transition-all duration-500 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 ${world.arrowHover}`}
        >
          <ArrowUpRight className="h-4 w-4" />
        </span>
      </div>

      {/* Bottom content */}
      <div className="relative z-10 mt-auto pt-24">
        <div
          className={`flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[11px] tracking-[0.22em] ${world.accentText}`}
        >
          <Icon className="h-3.5 w-3.5 shrink-0" />
          <span>{world.overline}</span>
          {saved && (
            <span
              className={`ml-1 inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[9px] tracking-[0.16em] ${world.marker}`}
            >
              <span className="h-1 w-1 animate-pulse rounded-full bg-current" />
              存档已就绪
            </span>
          )}
        </div>

        <h2 className="mt-3 font-display text-[clamp(2.3rem,3.6vw,3.7rem)] font-light leading-[1.02] tracking-[0.02em] text-white/95">
          {world.title}
        </h2>

        <p className="mt-3.5 max-w-[30rem] text-[13px] leading-relaxed tracking-wide text-white/55 sm:text-sm">
          {world.description}
        </p>

        <div className="mt-6 flex items-end justify-between gap-4 border-t border-white/10 pt-4 sm:mt-7 sm:pt-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tracking-wide text-white/40">
            {world.tags.map((tag, i) => (
              <React.Fragment key={tag}>
                {i > 0 && (
                  <span className="h-2.5 w-px bg-white/15" aria-hidden="true" />
                )}
                <span>{tag}</span>
              </React.Fragment>
            ))}
          </div>
          <span
            className={`flex shrink-0 items-center gap-2 text-[12px] font-medium tracking-[0.18em] transition-transform duration-300 group-hover:translate-x-0.5 ${world.accentText}`}
          >
            {saved ? world.ctaSaved : world.cta}
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export default function HubPage() {
  const [saves, setSaves] = useState<Record<WorldId, boolean>>({
    city: false,
    coaster: false,
  });

  const refreshSaves = useCallback(() => {
    setSaves(detectSaves());
  }, []);

  useEffect(() => {
    // Backwards compatibility: old invites like /?room=ABC12 still land in the city co-op room
    const params = new URLSearchParams(window.location.search);
    const roomCode = params.get('room');
    if (roomCode && roomCode.length === 5) {
      window.location.replace(`/coop/${roomCode.toUpperCase()}`);
      return;
    }

    const raf = window.requestAnimationFrame(() => {
      setSaves(detectSaves());
    });
    window.addEventListener('focus', refreshSaves);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('focus', refreshSaves);
    };
  }, [refreshSaves]);

  return (
    <main className="relative h-[100dvh] w-full overflow-x-hidden overflow-y-auto bg-[#05080d] text-[#eef2f7]">
      {/* Ambient backdrop */}
      <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
        <div className="absolute inset-0 bg-[radial-gradient(110%_70%_at_12%_0%,rgba(240,190,110,0.12),transparent_58%),radial-gradient(100%_75%_at_88%_100%,rgba(52,211,153,0.11),transparent_58%)]" />
        <div className="iso-grid absolute inset-0 opacity-[0.12]" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(5,8,13,0.15),rgba(5,8,13,0.65))]" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-[100dvh] w-full max-w-[1640px] flex-col px-5 pb-5 pt-5 sm:px-8 sm:pb-6 sm:pt-6 lg:px-12 lg:pb-7 lg:pt-7">
        {/* Top bar */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3 text-amber-200/85">
            <BrandMark />
            <div>
              <div className="text-[13px] font-semibold tracking-[0.2em] text-white/90">
                ISO WORLD
              </div>
              <div className="mt-0.5 text-[9px] tracking-[0.34em] text-white/35">
                游戏大厅
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 text-[10px] tracking-[0.28em] text-white/30">
            <span className="hidden sm:inline">SELECT A WORLD</span>
            <span className="hidden h-3 w-px bg-white/15 sm:inline" aria-hidden="true" />
            <span>v2.0</span>
          </div>
        </header>

        {/* World selection */}
        <section aria-label="选择游戏" className="mt-5 flex flex-1 flex-col sm:mt-7">
          <div className="mb-3 flex items-baseline justify-between gap-4 sm:mb-4">
            <h1 className="text-[10px] font-normal tracking-[0.32em] text-white/40">
              选择你的世界
            </h1>
            <span className="text-[10px] tracking-[0.2em] text-white/25">
              两款等距作品 · 一个入口
            </span>
          </div>

          <div className="grid flex-1 gap-4 lg:grid-cols-2 lg:gap-5">
            {WORLDS.map((world) => (
              <WorldCard key={world.id} world={world} saved={saves[world.id]} />
            ))}
          </div>
        </section>

        <footer className="mt-4 flex items-center justify-between text-[10px] tracking-[0.22em] text-white/25 sm:mt-5">
          <span>ISOMETRIC WORLDS</span>
          <span className="hidden sm:inline">PLAN · BUILD · RIDE</span>
        </footer>
      </div>
    </main>
  );
}
