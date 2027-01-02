'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { MultiplayerContextProvider } from '@/context/MultiplayerContext';
import { useAuth } from '@/context/AuthContext';
import { CityLobby, type LobbyPanel } from '@/components/landing/CityLobby';
import { START_YEAR } from '@/games/isocity/config/realism';
import type { GameState, SavedCityMeta } from '@/types/game';
import { INFINITE_MONEY } from '@/lib/money';
import { decompressAndParseAsync } from '@/lib/saveWorkerManager';
import {
  copyCitySave, importCitySave, refreshSavesFromServer, roomCityWithLocalFeed,
  saveGet, saveInitialCity, saveRemove, saveSet,
} from '@/lib/saveStorage';

function LoadingScreen() {
  return (
    <div role="status" className="grid min-h-dvh place-content-center bg-sky-50 font-medium text-blue-800">
      正在加载城市…
    </div>
  );
}

function LoadingDialog() {
  return (
    <div role="status" className="fixed inset-0 z-50 grid place-items-center bg-slate-950/30">
      <span className="rounded-full bg-white px-5 py-3 text-sm font-semibold text-blue-800 shadow-lg">加载中…</span>
    </div>
  );
}

// Keep the simulation, renderer and editors out of the initial menu bundle.
const CitySession = dynamic(() => import('@/components/landing/CitySession'), { loading: LoadingScreen });
const NewTerrainDialog = dynamic(() => import('@/components/game/TerrainControls').then(m => m.NewTerrainDialog), { loading: LoadingDialog });
const CityImportDialog = dynamic(() => import('@/components/game/CitySaveFiles').then(m => m.CityImportDialog), { loading: LoadingDialog });
const CoopModal = dynamic(() => import('@/components/multiplayer/CoopModal').then(m => m.CoopModal), { loading: LoadingDialog });

const STORAGE_KEY = 'isocity-game-state';
const SAVED_CITIES_INDEX_KEY = 'isocity-saved-cities-index';
const SAVED_CITY_PREFIX = 'isocity-city-';

function cityMeta(state: GameState, roomCode?: string): SavedCityMeta {
  return {
    id: state.id || 'current',
    cityName: state.cityName || '未命名城市',
    population: state.stats.population || 0,
    money: INFINITE_MONEY,
    year: Math.max(state.year || START_YEAR, START_YEAR),
    month: state.month || 1,
    gridSize: state.gridSize,
    savedAt: Date.now(),
    roomCode,
  };
}

function loadSavedCities(): SavedCityMeta[] {
  try {
    const saved = JSON.parse(saveGet(SAVED_CITIES_INDEX_KEY) || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

interface Session {
  startFresh: boolean;
  initialCity?: GameState;
}

export default function CityPage() {
  const { user } = useAuth();
  const [session, setSession] = useState<Session | null>(null);
  const [panel, setPanel] = useState<LobbyPanel>(null);
  const [pendingRoom, setPendingRoom] = useState<string>();
  const [savedCities, setSavedCities] = useState<SavedCityMeta[]>([]);
  // undefined while checking storage, null when no autosave exists
  const [current, setCurrent] = useState<SavedCityMeta | null>();
  const [loadingExample, setLoadingExample] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (session) return;
    const room = new URLSearchParams(location.search).get('room');
    if (room && /^[a-z0-9]{5}$/i.test(room)) {
      location.replace(`/coop/${room.toUpperCase()}`);
      return;
    }

    let active = true;
    let lastSave: string | null | undefined;
    async function readSaves() {
      if (!active) return;
      setSavedCities(loadSavedCities());
      const saved = saveGet(STORAGE_KEY);
      if (saved === lastSave) return;
      lastSave = saved;
      const state = saved ? await decompressAndParseAsync<GameState>(saved).catch(() => null) : null;
      if (active && saved === lastSave) {
        setCurrent(state?.grid && state.gridSize && state.stats ? cityMeta(state) : null);
      }
    }

    const frame = requestAnimationFrame(readSaves);
    let refreshing = false;
    async function refresh() {
      if (refreshing || document.hidden) return;
      refreshing = true;
      try {
        await refreshSavesFromServer();
        await readSaves();
      } finally {
        refreshing = false;
      }
    }
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [session, user?.id]);

  function openPanel(next: LobbyPanel) {
    setError('');
    setPanel(next);
    if (next !== 'coop') setPendingRoom(undefined);
  }

  function start(next: Session, multiplayer = false) {
    if (!multiplayer) window.history.replaceState(null, '', '/city');
    openPanel(null);
    setSession(next);
  }

  function exit() {
    window.history.replaceState(null, '', '/city');
    setCurrent(undefined);
    setSession(null);
  }

  function loadCity(city: SavedCityMeta) {
    if (city.roomCode) {
      setPendingRoom(city.roomCode);
      openPanel('coop');
      return;
    }
    try {
      if (copyCitySave(SAVED_CITY_PREFIX + city.id, STORAGE_KEY)) {
        start({ startFresh: false });
      } else {
        setError('找不到这座城市的存档。');
      }
    } catch {
      setError('无法读取存档，请检查本机存储空间。');
    }
  }

  function deleteCity(city: SavedCityMeta) {
    try {
      const updated = savedCities.filter(c => c.id !== city.id);
      saveSet(SAVED_CITIES_INDEX_KEY, JSON.stringify(updated));
      setSavedCities(updated);
      if (!city.roomCode) saveRemove(SAVED_CITY_PREFIX + city.id);
      setError('');
    } catch {
      setError('删除失败，请稍后重试。');
    }
  }

  async function loadExample() {
    setLoadingExample(true);
    setError('');
    try {
      const response = await fetch('/example-states/example_state_9.json');
      if (!response.ok) throw new Error('Example unavailable');
      const example: GameState = await response.json();
      saveInitialCity(STORAGE_KEY, { ...example, selectedTool: 'select' });
      start({ startFresh: false });
    } catch {
      setError('无法载入示例城市，请检查网络和存储空间后重试。');
    } finally {
      setLoadingExample(false);
    }
  }

  function startCoop(isHost: boolean, city?: GameState, roomCode?: string) {
    if (city) {
      try {
        saveInitialCity(STORAGE_KEY, isHost ? city : roomCityWithLocalFeed(city));
        if (roomCode) {
          const meta = cityMeta(city, roomCode);
          const others = loadSavedCities().filter(c => c.id !== meta.id && c.roomCode !== roomCode);
          saveSet(SAVED_CITIES_INDEX_KEY, JSON.stringify([meta, ...others].slice(0, 20)));
        }
      } catch (e) {
        console.error('Failed to save co-op state:', e);
      }
    }
    start({ startFresh: !city }, true);
  }

  return (
    <MultiplayerContextProvider>
      {session ? (
        <CitySession {...session} onExit={exit} />
      ) : (
        <>
          <CityLobby
            panel={panel}
            onPanel={openPanel}
            current={current}
            cities={savedCities}
            onContinue={() => start({ startFresh: false })}
            onLoad={loadCity}
            onDelete={deleteCity}
            onExample={loadExample}
            loadingExample={loadingExample}
            error={error}
          />
          {panel === 'terrain' && (
            <NewTerrainDialog
              onCancel={() => openPanel(null)}
              onStart={initialCity => start({ startFresh: true, initialCity })}
            />
          )}
          {panel === 'import' && (
            <CityImportDialog
              onImport={async city => setSavedCities(await importCitySave(city))}
              onClose={imported => openPanel(imported ? 'saves' : null)}
            />
          )}
          {panel === 'coop' && (
            <CoopModal
              open
              onOpenChange={open => { if (!open) openPanel(null); }}
              onStartGame={startCoop}
              pendingRoomCode={pendingRoom}
            />
          )}
        </>
      )}
    </MultiplayerContextProvider>
  );
}
