import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  metadataBase: new URL('https://iso-coaster.com'),
  title: '过山车主题乐园 — 设计中，暂未开放',
  description: '过山车主题乐园正在设计中，暂未开放，敬请期待。',
};

export default function CoasterLayout() {
  return (
    <main className="relative flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#05080d] px-6 text-[#eef2f7]">
      <div className="pointer-events-none fixed inset-0" aria-hidden="true">
        <div className="absolute inset-0 bg-[radial-gradient(90%_70%_at_50%_20%,rgba(52,211,153,0.10),transparent_60%)]" />
        <div className="iso-grid absolute inset-0 opacity-[0.12]" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(5,8,13,0.2),rgba(5,8,13,0.75))]" />
      </div>

      <div className="relative z-10 w-full max-w-md rounded-sm border border-white/10 bg-white/[0.03] p-9 text-center backdrop-blur-xl sm:p-12">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-emerald-300/25 bg-emerald-300/10 text-emerald-200/85">
          <svg
            viewBox="0 0 24 24"
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 2v4" />
            <path d="m16.2 6.2 2.9-2.9" />
            <path d="M4 13a8 8 0 0 1 16 0" />
            <path d="M4 13h16" />
            <path d="M7 13v6a2 2 0 0 1-2 2" />
            <path d="M17 13v6a2 2 0 0 0 2 2" />
            <path d="M9 21h6" />
          </svg>
        </div>

        <div className="mt-7 text-[10px] tracking-[0.34em] text-emerald-200/70">
          ISOCOASTER · THEME PARK
        </div>
        <h1 className="mt-3 font-display text-3xl font-light tracking-[0.06em] text-white/95 sm:text-4xl">
          设计中，暂未开放
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-white/50">
          过山车主题乐园正在紧锣密鼓地设计中，目前还不能进入游戏。
          <br />
          先去城市里大展身手，开放时再回来坐第一班车吧～
        </p>

        <Link
          href="/"
          className="mt-8 inline-flex items-center justify-center gap-2 rounded-sm border border-white/15 bg-white/[0.06] px-6 py-3 text-[12px] font-medium tracking-[0.2em] text-white/85 transition-colors duration-300 hover:border-amber-200/45 hover:bg-amber-200/10 hover:text-amber-100"
        >
          返回游戏大厅
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </main>
  );
}
