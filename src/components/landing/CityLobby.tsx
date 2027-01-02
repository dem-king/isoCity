'use client';

import { useEffect, useState } from 'react';
import {
  Box, Building2, CircleHelp, Cloud, Compass, FolderOpen, HardDrive, LoaderCircle,
  Maximize, Minimize, Moon, Play, Plus, Sun, Upload, UsersRound,
} from 'lucide-react';
import { AccountMenu } from '@/components/auth/AccountMenu';
import { useAuth } from '@/context/AuthContext';
import type { SavedCityMeta } from '@/types/game';
import { LobbyDialogs } from './LobbyDialogs';
import styles from './CityLobby.module.css';

export type LobbyPanel = 'terrain' | 'saves' | 'coop' | 'import' | 'help' | 'example' | null;

export interface LobbyProps {
  panel: LobbyPanel;
  onPanel: (panel: LobbyPanel) => void;
  current: SavedCityMeta | null | undefined;
  cities: SavedCityMeta[];
  onContinue: () => void;
  onLoad: (city: SavedCityMeta) => void;
  onDelete: (city: SavedCityMeta) => void;
  onExample: () => void;
  loadingExample: boolean;
  error: string;
}

function Skyline() {
  return (
    <div className={styles.skyline} aria-hidden="true">
      <div className={styles.stars} />
      <div className={styles.clouds} />
      <div className={styles.harbor}>
        <div className={styles.lights} />
      </div>
      <div className={styles.haze} />
      <div className={styles.plane}>
        <svg viewBox="0 0 400 80" fill="none" preserveAspectRatio="none">
          <path d="M1 78 Q212 71 399 2" stroke="white" strokeWidth="3" strokeLinecap="round" strokeDasharray="9 12" />
        </svg>
      </div>
      <div className={styles.balloon} />
    </div>
  );
}

function FullScreenButton() {
  const [fullscreen, setFullscreen] = useState(() => typeof document !== 'undefined' && Boolean(document.fullscreenElement));
  const [supported, setSupported] = useState(() => typeof document !== 'undefined' && document.fullscreenEnabled);
  useEffect(() => {
    const update = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);
  if (!supported) return null;
  const Icon = fullscreen ? Minimize : Maximize;
  const title = fullscreen ? '退出全屏' : '进入全屏';
  return (
    <button className={styles.circle} type="button" aria-label={title} title={title}
      onClick={() => {
        const request = fullscreen ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        void request.catch(() => setSupported(false));
      }}>
      <Icon size={20} />
    </button>
  );
}

export function CityLobby(props: LobbyProps) {
  const { current, cities, onPanel, onContinue, loadingExample } = props;
  const { user } = useAuth();
  const [night, setNight] = useState(false);
  const checking = current === undefined;

  return (
    <main className={styles.lobby} data-night={night}>
      <div className={styles.stage}>
        <Skyline />
        <header className={styles.header}>
          <div className={styles.brand}>
            <svg viewBox="0 0 48 48" aria-hidden="true">
              <path d="M4 20 14 15 24 20 14 25Z" fill="#6ed9ff" />
              <path d="M4 20 14 25V41L4 36Z" fill="#288cff" />
              <path d="M14 25 24 20V36L14 41Z" fill="#1055ca" />
              <path d="M16 9 26 4 36 9 26 14Z" fill="#70dfff" />
              <path d="M16 9 26 14V40L16 35V26L26 21 16 16Z" fill="#2087ff" />
              <path d="M26 14 36 9V35L26 40Z" fill="#104ac5" />
              <path d="M24 28 35 22.5 46 28 35 33.5Z" fill="#72dcff" />
              <path d="M24 28 35 33.5V45L24 39.5Z" fill="#268cff" />
              <path d="M35 33.5 46 28V39.5L35 45Z" fill="#1056d2" />
            </svg>
            IsoCity
          </div>
          <div className={styles.tools}>
            <button type="button" className={styles.circle} aria-label="游戏指南" title="游戏指南"
              onClick={() => onPanel('help')}>
              <CircleHelp size={22} />
            </button>
            <FullScreenButton />
            <AccountMenu />
          </div>
        </header>

        <section className={styles.menu} aria-label="游戏大厅">
          <div className={styles.kicker}><Box size={18} strokeWidth={2.25} />3D 城市建造</div>
          <h1>大帅哥<span>城市</span></h1>
          {current ? (
            <p className={styles.progress}>
              <Building2 size={18} />
              <strong title={current.cityName}>{current.cityName}</strong>
              <span>人口 {current.population.toLocaleString('zh-CN')}</span>
              <span>{current.year} 年 {current.month} 月</span>
            </p>
          ) : (
            <p className={styles.intro}>从第一条街道开始，建造你的理想之城。</p>
          )}
          <div className={styles.actions}>
            <button className={styles.play} type="button" disabled={checking || loadingExample}
              onClick={current ? onContinue : () => onPanel('terrain')}>
              {checking ? <LoaderCircle className="animate-spin" /> : <Play fill="currentColor" size={23} />}
              {checking ? '读取存档…' : current ? '继续建造' : '开始游戏'}
            </button>
            <button className={styles.coop} type="button" onClick={() => onPanel('coop')}>
              <UsersRound size={23} />多人共建
            </button>
          </div>
          <div className={styles.options}>
            {current && (
              <button type="button" onClick={() => onPanel('terrain')}><Plus />新建城市</button>
            )}
            <button type="button" onClick={() => onPanel('saves')}>
              <FolderOpen /><span>我的城市</span>
              {cities.length > 0 && <span className={styles.count}>{cities.length}</span>}
            </button>
            {!current && (
              <button type="button" onClick={() => onPanel('import')}><Upload />导入存档</button>
            )}
            <button type="button" onClick={() => onPanel('example')} disabled={checking}>
              <Compass />示例城市
            </button>
          </div>
        </section>

        <footer className={styles.footer}>
          <div className={styles.saveMode}>
            {user ? <Cloud size={17} /> : <HardDrive size={17} />}
            {user ? '账号存档' : '游客模式'}<span>{user ? '跨设备同步进度' : '进度保存在本机'}</span>
          </div>
          <div className={styles.daylight} role="group" aria-label="大厅光照">
            <button type="button" aria-pressed={!night} onClick={() => setNight(false)}>
              <Sun size={18} />白天
            </button>
            <button type="button" aria-pressed={night} onClick={() => setNight(true)}>
              <Moon size={17} />夜晚
            </button>
          </div>
        </footer>
      </div>
      <LobbyDialogs key={props.panel} {...props} />
    </main>
  );
}
