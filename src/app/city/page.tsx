'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { GameProvider } from '@/context/GameContext';
import { MultiplayerContextProvider } from '@/context/MultiplayerContext';
import Game from '@/components/Game';
import { CoopModal } from '@/components/multiplayer/CoopModal';
import { SavedCityMeta, GameState } from '@/types/game';
import { decompressFromUTF16, compressToUTF16 } from 'lz-string';
import { T } from 'gt-next';
import { Play, Plus, Users, Compass, ArrowUpRight, Trash2, MapPin, Layers, Cpu, Radio, ArrowLeft } from 'lucide-react';
import { INFINITE_MONEY, formatMoney } from '@/lib/money';
import { START_YEAR } from '@/lib/simulation';
import { saveGet, saveRemove, saveSet, refreshSavesFromServer } from '@/lib/saveStorage';
import { AccountMenu } from '@/components/auth/AccountMenu';
import { canPrepareSpritesInBackground, preloadMapSheets } from '@/components/game/imageLoader';
import { centerOn, cityFocus } from '@/components/game/roam/camera';
import { visibleSpritePaths } from '@/components/game/visibleTiles';

const STORAGE_KEY = 'isocity-game-state';
const SAVED_CITIES_INDEX_KEY = 'isocity-saved-cities-index';
const SAVED_CITY_PREFIX = 'isocity-city-';

// Decode a compressed save string into a plain game state object.
function decodeSave(saved: string): GameState | null {
  try {
    let jsonString = decompressFromUTF16(saved);
    if (!jsonString || !jsonString.startsWith('{')) {
      if (saved.startsWith('{')) jsonString = saved;
      else return null;
    }
    const parsed = JSON.parse(jsonString);
    if (!parsed.grid || !parsed.gridSize || !parsed.stats) return null;
    return parsed as GameState;
  } catch {
    return null;
  }
}

// The city behind the "Continue" button, with real numbers from the autosave.
function loadCurrentCity(onDecoded: (state: GameState) => void): SavedCityMeta | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = saveGet(STORAGE_KEY);
    if (!saved) return null;
    const state = decodeSave(saved);
    if (!state) return null;
    onDecoded(state);
    return {
      id: state.id || 'current',
      cityName: state.cityName || '未命名城市',
      population: state.stats.population || 0,
      money: INFINITE_MONEY, // 无限金币
      year: Math.max(state.year || START_YEAR, START_YEAR),
      month: state.month || 1,
      gridSize: state.gridSize,
      savedAt: Date.now(),
      roomCode: undefined,
    };
  } catch {
    return null;
  }
}

function loadSavedCities(): SavedCityMeta[] {
  if (typeof window === 'undefined') return [];
  try {
    const saved = saveGet(SAVED_CITIES_INDEX_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return (parsed as SavedCityMeta[]).map(city => ({ ...city, money: INFINITE_MONEY }));
      }
    }
  } catch {
    return [];
  }
  return [];
}

function saveCityToIndex(state: GameState, roomCode?: string): void {
  if (typeof window === 'undefined') return;
  try {
    const cities = loadSavedCities();
    const cityMeta: SavedCityMeta = {
      id: state.id || `city-${Date.now()}`,
      cityName: state.cityName || 'Co-op City',
      population: state.stats.population,
      money: state.stats.money,
      year: state.year,
      month: state.month,
      gridSize: state.gridSize,
      savedAt: Date.now(),
      roomCode: roomCode,
    };
    const existingIndex = cities.findIndex(c =>
      c.id === cityMeta.id || (roomCode && c.roomCode === roomCode)
    );
    if (existingIndex >= 0) cities[existingIndex] = cityMeta;
    else cities.unshift(cityMeta);
    saveSet(SAVED_CITIES_INDEX_KEY, JSON.stringify(cities.slice(0, 20)));
  } catch (e) {
    console.error('Failed to save city to index:', e);
  }
}

const FEATURES = [
  { icon: Layers, title: '等距视角', desc: '一寸一瓦，尽收眼底' },
  { icon: Cpu, title: '实时模拟', desc: '交通、产业与民生联动' },
  { icon: Radio, title: '多人共建', desc: '邀请好友共治一城' },
];

function BrandMark() {
  return (
    <svg viewBox="0 0 40 40" className="h-9 w-9" aria-hidden="true">
      <path d="M20 3 36 12 20 21 4 12Z" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" opacity="0.9" />
      <path d="M4 12v9l16 9V21Z" fill="currentColor" opacity="0.13" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M36 12v9l-16 9V21Z" fill="currentColor" opacity="0.28" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M20 21v9" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
    </svg>
  );
}

function SavedCityCard({ city, onLoad, onDelete }: { city: SavedCityMeta; onLoad: () => void; onDelete?: () => void }) {
  return (
    <div className="group relative">
      <button
        onClick={onLoad}
        className="w-full rounded-sm border border-white/10 bg-white/[0.035] px-4 py-3 text-left backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:border-amber-300/35 hover:bg-white/[0.07]"
      >
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border border-amber-300/20 bg-amber-300/[0.07] text-amber-200/80">
            <MapPin className="h-3.5 w-3.5" />
          </span>
          <h3 className="min-w-0 flex-1 truncate text-[13px] font-medium tracking-wide text-white/85">
            {city.cityName}
          </h3>
          {city.roomCode && (
            <span className="shrink-0 rounded-sm border border-sky-300/20 bg-sky-300/10 px-1.5 py-0.5 text-[10px] text-sky-200/80">合作</span>
          )}
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums text-white/40">
          <span>人口 {city.population.toLocaleString()}</span>
          <span className="text-white/15">|</span>
          <span>{formatMoney(city.money, '¥')}</span>
          {city.roomCode && <span className="text-sky-300/40">{city.roomCode}</span>}
        </div>
      </button>
      {onDelete && (
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          className="absolute right-1.5 top-1.5 rounded-sm p-1.5 text-white/25 opacity-100 transition-all hover:bg-red-400/15 hover:text-red-300 sm:opacity-0 sm:group-hover:opacity-100"
          title="删除城市"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export default function HomePage() {
  const [showGame, setShowGame] = useState(false);
  const [isChecking, setIsChecking] = useState(true);
  const [savedCities, setSavedCities] = useState<SavedCityMeta[]>([]);
  const [currentCity, setCurrentCity] = useState<SavedCityMeta | null>(null);
  const [showCoopModal, setShowCoopModal] = useState(false);
  const [isMultiplayer, setIsMultiplayer] = useState(false);
  const [startFreshGame, setStartFreshGame] = useState(false);
  const [pendingRoomCode, setPendingRoomCode] = useState<string | null>(null);
  const [loadingExample, setLoadingExample] = useState(false);

  const hasSaved = currentCity !== null;

  useEffect(() => {
    // 游戏挂载时由 GameProvider 恢复存档，首页无需再解压整张地图。
    if (showGame) return;
    let active = true;
    let warmupFrame: number | undefined;
    const warmUpCity = ({ grid }: GameState) => {
      // 复用已解压的地图，只预热市中心一小块。屏幕尺寸、旋转和其他存档由实际进城时校正。
      if (warmupFrame !== undefined) cancelAnimationFrame(warmupFrame);
      const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
      if (!canPrepareSpritesInBackground() || connection?.saveData) return;
      warmupFrame = requestAnimationFrame(() => {
        if (document.hidden || !Array.isArray(grid) || !grid.length) return;
        try {
          const size = { width: Math.min(1024, window.innerWidth), height: Math.min(720, window.innerHeight) };
          const offset = centerOn(cityFocus(grid), 1, size, grid.length, 0);
          const paths = visibleSpritePaths(grid, { ...size, zoom: 1, offset }, 0);
          const limit = window.innerWidth < 768 ? 3 : 8;
          void preloadMapSheets([...paths].slice(0, limit));
        } catch {
          // 旧存档可能需要由 GameProvider 迁移后才能预览，不影响进入游戏。
        }
      });
    };
    const checkSavedGame = () => {
      setIsChecking(false);
      setSavedCities(loadSavedCities());
      setCurrentCity(loadCurrentCity(warmUpCity));

      const params = new URLSearchParams(window.location.search);
      const roomCode = params.get('room');
      if (roomCode && roomCode.length === 5) {
        window.location.replace(`/coop/${roomCode.toUpperCase()}`);
      }
    };
    const frame = requestAnimationFrame(checkSavedGame);

    // 从其他浏览器/标签页切回首页时，拉取服务端最新存档刷新列表
    // 游戏进行中不刷新，避免覆盖内存里正在玩的进度（切回首页后会重新读取）
    let refreshing = false;
    const refreshFromServer = () => {
      if (refreshing) return;
      refreshing = true;
      void refreshSavesFromServer()
        .then((changed) => {
          if (active && changed) {
            setSavedCities(loadSavedCities());
            setCurrentCity(loadCurrentCity(warmUpCity));
          }
        })
        .finally(() => {
          refreshing = false;
        });
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') refreshFromServer();
    };
    window.addEventListener('focus', refreshFromServer);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      if (warmupFrame !== undefined) cancelAnimationFrame(warmupFrame);
      window.removeEventListener('focus', refreshFromServer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [showGame]);

  const handleExitGame = () => {
    setShowGame(false);
    setIsMultiplayer(false);
    setStartFreshGame(false);
    window.history.replaceState({}, '', '/city');
  };

  const handleContinueGame = () => { setStartFreshGame(false); setShowGame(true); };
  const handleNewGame = () => { setStartFreshGame(true); setShowGame(true); };

  const loadSavedCity = (city: SavedCityMeta) => {
    if (city.roomCode) {
      window.history.replaceState({}, '', `/coop/${city.roomCode}`);
      setPendingRoomCode(city.roomCode);
      setShowCoopModal(true);
      return;
    }
    try {
      const saved = saveGet(SAVED_CITY_PREFIX + city.id);
      if (saved) {
        saveSet(STORAGE_KEY, saved);
        setStartFreshGame(false);
        setShowGame(true);
      }
    } catch {
      console.error('Failed to load saved city');
    }
  };

  const deleteSavedCity = (city: SavedCityMeta) => {
    try {
      const updatedCities = savedCities.filter(c => c.id !== city.id);
      saveSet(SAVED_CITIES_INDEX_KEY, JSON.stringify(updatedCities));
      setSavedCities(updatedCities);
      if (!city.roomCode) saveRemove(SAVED_CITY_PREFIX + city.id);
    } catch {
      console.error('Failed to delete saved city');
    }
  };

  const handleLoadExample = async () => {
    setLoadingExample(true);
    try {
      const response = await fetch('/example-states/example_state_9.json');
      const exampleState = await response.json();
      const compressed = compressToUTF16(JSON.stringify(exampleState));
      saveSet(STORAGE_KEY, compressed);
      if (window.location.search.includes('room=')) {
        window.history.replaceState({}, '', '/city');
        setPendingRoomCode(null);
      }
      setStartFreshGame(false);
      setShowGame(true);
    } catch (e) {
      console.error('Failed to load example state:', e);
    } finally {
      setLoadingExample(false);
    }
  };

  const handleCoopStart = (isHost: boolean, initialState?: GameState, roomCode?: string) => {
    setIsMultiplayer(true);
    if (isHost && initialState) {
      try {
        saveSet(STORAGE_KEY, compressToUTF16(JSON.stringify(initialState)));
        if (roomCode) saveCityToIndex(initialState, roomCode);
      } catch (e) {
        console.error('Failed to save co-op state:', e);
      }
      setStartFreshGame(false);
    } else if (isHost) {
      setStartFreshGame(true);
    } else if (initialState) {
      try {
        saveSet(STORAGE_KEY, compressToUTF16(JSON.stringify(initialState)));
        if (roomCode) saveCityToIndex(initialState, roomCode);
      } catch (e) {
        console.error('Failed to save co-op state:', e);
      }
      setStartFreshGame(false);
    } else {
      setStartFreshGame(true);
    }
    setShowGame(true);
  };

  if (isChecking) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#060a11]">
        <div className="flex items-center gap-3 text-xs tracking-[0.3em] text-white/40">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-300/70" />
          <T>Loading...</T>
        </div>
      </main>
    );
  }

  if (showGame) {
    const gameContent = (
      <main className="h-screen w-screen overflow-hidden">
        <Game onExit={handleExitGame} />
      </main>
    );
    return (
      <MultiplayerContextProvider>
        <GameProvider startFresh={startFreshGame}>{gameContent}</GameProvider>
      </MultiplayerContextProvider>
    );
  }

  return (
    <MultiplayerContextProvider>
      <main className="relative min-h-[100dvh] w-full overflow-hidden bg-[#060a11] text-[#eef2f7]">
        {/* City panorama hero */}
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="hero-city absolute inset-[-8%] bg-cover bg-center opacity-60" style={{ backgroundImage: 'url(/readme-image.png)' }} />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(6,10,17,0.98)_0%,rgba(6,10,17,0.94)_28%,rgba(6,10,17,0.68)_52%,rgba(6,10,17,0.28)_78%,rgba(6,10,17,0.4)_100%)]" />
          <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(6,10,17,0.96)_0%,rgba(6,10,17,0.15)_30%,transparent_62%,rgba(6,10,17,0.55)_100%)]" />
          <div className="iso-grid absolute inset-0 opacity-[0.16]" />
        </div>

        <div className="relative z-10 mx-auto flex min-h-[100dvh] max-w-[1440px] flex-col px-6 pb-6 pt-6 sm:px-10 lg:px-16 lg:pb-8 lg:pt-8">
          {/* Top bar */}
          <header className="flex items-center justify-between">
            <div className="flex items-center gap-3 text-amber-200/85">
              <BrandMark />
              <div>
                <div className="text-[14px] font-semibold tracking-[0.14em] text-white/90">大帅哥城市</div>
                <div className="mt-0.5 text-[9px] tracking-[0.3em] text-white/30">城市建造</div>
              </div>
            </div>
            <div className="flex items-center gap-4 text-[11px] tracking-wide text-white/35 sm:gap-6">
              <Link
                href="/"
                className="group flex items-center gap-1.5 text-white/40 transition-colors duration-300 hover:text-amber-200/90"
              >
                <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-x-0.5" />
                <span className="tracking-[0.14em]">游戏大厅</span>
              </Link>
              <AccountMenu />
              <span className="hidden sm:inline">v1.0</span>
            </div>
          </header>

          {/* Main stage */}
          <div className="grid flex-1 items-center gap-10 py-10 lg:grid-cols-[minmax(0,560px)_1fr] lg:gap-16 lg:py-6">
            <section className="animate-landing-in">
              <div className="flex items-center gap-3">
                <span className="h-px w-10 bg-amber-300/60" />
                <span className="text-[10px] tracking-[0.32em] text-amber-200/70">ISOMETRIC CITY BUILDING</span>
              </div>

              <h1 className="mt-5 whitespace-nowrap font-display text-[clamp(2.75rem,6vw,5.25rem)] font-light leading-[1.05] tracking-[0.02em] text-white/95">
                大帅哥<span className="text-amber-200/90">城市</span>
              </h1>
              <p className="mt-5 max-w-md text-[15px] leading-relaxed tracking-wide text-white/55 sm:text-base">
                从一片空地，到一座都会。<br className="hidden sm:block" />
                规划街道、划分区位，看城市在指尖生长。
              </p>

              {currentCity && (
                <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 border-l-2 border-amber-300/70 pl-4">
                  <div>
                    <div className="text-[10px] tracking-[0.2em] text-white/35">当前城市</div>
                    <div className="mt-1 text-sm text-white/85">{currentCity.cityName}</div>
                  </div>
                  <div>
                    <div className="text-[10px] tracking-[0.2em] text-white/35">人口</div>
                    <div className="mt-1 text-sm tabular-nums text-white/85">{currentCity.population.toLocaleString()}</div>
                  </div>
                  <div>
                    <div className="text-[10px] tracking-[0.2em] text-white/35">资金</div>
                    <div className="mt-1 text-sm tabular-nums text-white/85">{formatMoney(currentCity.money, '¥')}</div>
                  </div>
                  <div>
                    <div className="text-[10px] tracking-[0.2em] text-white/35">年份</div>
                    <div className="mt-1 text-sm tabular-nums text-white/85">{currentCity.year}</div>
                  </div>
                </div>
              )}

              <div className="mt-9 w-full max-w-[430px]">
                <button
                  onClick={hasSaved ? handleContinueGame : handleNewGame}
                  className="group relative flex w-full items-center justify-between overflow-hidden rounded-sm border border-amber-200/40 bg-[linear-gradient(100deg,rgba(240,190,110,0.95),rgba(214,150,72,0.92))] px-6 py-4 text-left text-[#1a1206] shadow-[0_10px_40px_-16px_rgba(240,190,110,0.55)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_16px_50px_-14px_rgba(240,190,110,0.7)]"
                >
                  <span className="flex items-center gap-3">
                    <Play className="h-4 w-4 fill-current" />
                    <span className="text-base font-semibold tracking-[0.12em]">{hasSaved ? <T>Continue</T> : <T>New Game</T>}</span>
                  </span>
                  <ArrowUpRight className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  <span className="pointer-events-none absolute inset-y-0 -left-full w-1/2 skew-x-[-20deg] bg-white/25 transition-all duration-700 group-hover:left-full" />
                </button>

                <div className="mt-3 grid grid-cols-3 gap-2.5">
                  <button onClick={handleNewGame} className="flex flex-col items-center justify-center gap-1.5 rounded-sm border border-white/12 bg-white/[0.04] px-2 py-3 text-white/60 backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.09] hover:text-white/90">
                    <Plus className="h-4 w-4" />
                    <span className="text-[11px] tracking-wide"><T>New Game</T></span>
                  </button>
                  <button onClick={() => setShowCoopModal(true)} className="flex flex-col items-center justify-center gap-1.5 rounded-sm border border-white/12 bg-white/[0.04] px-2 py-3 text-white/60 backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.09] hover:text-white/90">
                    <Users className="h-4 w-4" />
                    <span className="text-[11px] tracking-wide"><T>Co-op</T></span>
                  </button>
                  <button onClick={handleLoadExample} disabled={loadingExample} className="flex flex-col items-center justify-center gap-1.5 rounded-sm border border-white/12 bg-white/[0.04] px-2 py-3 text-white/60 backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.09] hover:text-white/90 disabled:opacity-50">
                    <Compass className="h-4 w-4" />
                    <span className="text-[11px] tracking-wide">{loadingExample ? '···' : <T>Load Example</T>}</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Feature rail — editorial hairlines instead of cards */}
            <aside className="hidden justify-end lg:flex">
              <div className="mb-6 w-[268px] border-l border-amber-200/20 pl-6">
                <div className="mb-6 text-[10px] tracking-[0.3em] text-white/30">THE CITY AWAITS</div>
                <div className="space-y-6">
                  {FEATURES.map((feature, index) => (
                    <div key={feature.title} className="flex items-start gap-3.5">
                      <span className="mt-0.5 text-[10px] tabular-nums text-amber-200/50">0{index + 1}</span>
                      <feature.icon className="mt-0.5 h-4 w-4 shrink-0 text-amber-200/55" />
                      <div>
                        <div className="text-[13px] tracking-wide text-white/80">{feature.title}</div>
                        <div className="mt-1 text-[11px] text-white/35">{feature.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          </div>

          {/* Saved cities archive */}
          {savedCities.length > 0 && (
            <section className="animate-landing-in border-t border-white/[0.08] pt-5" style={{ animationDelay: '120ms' }}>
              <div className="mb-3 flex items-baseline justify-between">
                <h2 className="text-[10px] tracking-[0.3em] text-white/40"><T>Saved Cities</T></h2>
                <span className="text-[10px] tabular-nums text-white/25">{savedCities.length} 座城市</span>
              </div>
              <div className="scrollbar-hide flex gap-3 overflow-x-auto pb-1" style={{ touchAction: 'pan-x' }}>
                {savedCities.slice(0, 8).map((city) => (
                  <div key={city.id} className="min-w-[210px] flex-1 sm:max-w-[260px]">
                    <SavedCityCard city={city} onLoad={() => loadSavedCity(city)} onDelete={() => deleteSavedCity(city)} />
                  </div>
                ))}
              </div>
            </section>
          )}

          <footer className="mt-6 flex items-end justify-between text-[10px] tracking-[0.18em] text-white/25">
            <span>PLAN · BUILD · GROW</span>
          </footer>
        </div>

        <CoopModal
          open={showCoopModal}
          onOpenChange={setShowCoopModal}
          onStartGame={handleCoopStart}
          pendingRoomCode={pendingRoomCode}
        />
      </main>
    </MultiplayerContextProvider>
  );
}
