'use client';

import { useState } from 'react';
import {
  Building2, ChevronRight, Compass, FolderOpen, Map, MousePointer2, Plus, Route,
  Trash2, Upload, UsersRound, X,
} from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { formatMoney, INFINITE_MONEY } from '@/lib/money';
import type { LobbyProps } from './CityLobby';

const primary = 'flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#1769ef] px-4 font-bold text-white shadow-[0_3px_0_#0f4cbc] hover:bg-[#105bd5] disabled:opacity-60';
const secondary = 'flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#eff6ff] px-4 font-semibold text-[#1261d6] hover:bg-blue-100';

const tips = [
  { icon: Map, title: '选择地形', text: '平原适合铺开路网，滨海适合修建港口。选好地形后，可以换一张地图再开工。' },
  { icon: Route, title: '从道路开始', text: '先画一段道路，再沿路规划住宅区和商业区。接通水电，等第一批市民搬进来。' },
  { icon: MousePointer2, title: '探索街区', text: '使用选择工具拖动画面，滚轮或双指缩放。点击行人或车辆，跟随他们穿过街区。' },
  { icon: UsersRound, title: '和朋友共建', text: '在「多人共建」中创建城市，把房间码分享给朋友。也可以输入五位房间码加入已有城市。' },
];

export function LobbyDialogs({
  panel, onPanel, current, cities, onLoad, onDelete, onExample, loadingExample, error, onContinue,
}: LobbyProps) {
  const [deleting, setDeleting] = useState<string>();
  if (panel !== 'saves' && panel !== 'example' && panel !== 'help') return null;
  const close = () => {
    if (!loadingExample) {
      setDeleting(undefined);
      onPanel(null);
    }
  };

  return (
    <Dialog open onOpenChange={open => { if (!open) close(); }}>
      <DialogContent className="!mx-auto !my-0 max-h-[92dvh] gap-5 overflow-y-auto overscroll-contain rounded-[26px] border-white bg-white p-5 text-[#103466] shadow-2xl sm:p-7">
        <DialogClose aria-label="关闭" disabled={loadingExample}
          className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-[#eff6ff] text-[#446487] hover:bg-blue-100">
          <X size={20} />
        </DialogClose>
        {panel === 'help' ? (
          <>
            <DialogTitle className="pr-10 text-2xl font-bold">游戏指南</DialogTitle>
            <DialogDescription className="sr-only">了解城市建造和视角操作。</DialogDescription>
            {tips.map(({ icon: Icon, title, text }) => (
              <section key={title} className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600"><Icon size={21} /></span>
                <div>
                  <h3 className="font-bold">{title}</h3>
                  <p className="mt-1 text-sm leading-6 text-[#53708e]">{text}</p>
                </div>
              </section>
            ))}
          </>
        ) : panel === 'example' ? (
          <>
            <DialogTitle className="pr-10 text-2xl font-bold">探索示例城市</DialogTitle>
            <DialogDescription className="text-sm leading-6 text-[#53708e]">
              进入一座建好的城市，看看道路、分区和公共设施是如何布局的。你也可以在这里继续建设。
              {current && <strong className="mt-3 block break-all text-amber-800">载入示例将替换「{current.cityName}」的当前自动存档。已单独保存的城市会保留。</strong>}
            </DialogDescription>
            <button type="button" onClick={onExample} disabled={loadingExample} className={primary}>
              <Compass size={20} />{loadingExample ? '载入中…' : '载入示例城市'}
            </button>
          </>
        ) : (
          <>
            <div className="pr-10">
              <DialogTitle className="text-2xl font-bold">我的城市</DialogTitle>
              <DialogDescription className="mt-1 text-sm text-[#53708e]">已保存的城市 · {cities.length} 座</DialogDescription>
            </div>
            {current && (
              <button type="button" onClick={onContinue} className="flex items-center gap-3 rounded-xl bg-blue-50 p-4 text-left text-blue-700 hover:bg-blue-100">
                <Building2 className="shrink-0" />
                <span className="min-w-0 flex-1">
                  <strong className="block truncate">{current.cityName}</strong>
                  <span className="text-xs">当前自动存档 · 资金 {formatMoney(current.money, '¥')}</span>
                </span>
                <span className="text-sm">继续建造</span>
              </button>
            )}
            {!current && !cities.length && (
              <div className="flex flex-col items-center gap-2 py-6 text-center">
                <FolderOpen className="mb-1 size-10 text-blue-400" />
                <strong>还没有保存的城市</strong>
                <p className="text-sm text-[#53708e]">新建一座城市，或从本机导入存档。</p>
              </div>
            )}
            {cities.length > 0 && (
              <ul className="max-h-[42dvh] divide-y divide-slate-100 overflow-y-auto">
                {cities.map(city => (
                  <li key={city.id} className="flex min-w-0 items-center gap-1 py-1">
                    {deleting === city.id ? (
                      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 rounded-xl bg-red-50 p-2 text-sm text-red-700">
                        <span className="min-w-24 flex-1 break-all">确定{city.roomCode ? '移除房间' : '删除存档'}「{city.cityName}」？</span>
                        <button className="rounded-lg px-2 py-3 hover:bg-white" onClick={() => setDeleting(undefined)}>取消</button>
                        <button className="rounded-lg bg-red-600 px-3 py-3 text-white" onClick={() => { onDelete(city); setDeleting(undefined); }}>
                          {city.roomCode ? '移除' : '删除'}
                        </button>
                      </div>
                    ) : (
                      <>
                        <button type="button" className="flex min-w-0 flex-1 items-center gap-3 rounded-xl py-3 pl-2 text-left hover:bg-blue-50" onClick={() => onLoad(city)}>
                          {city.roomCode ? <UsersRound size={20} /> : <Building2 size={20} />}
                          <span className="min-w-0 flex-1">
                            <strong className="block truncate">{city.cityName}</strong>
                            <span className="block text-xs leading-5 text-[#53708e]">
                              人口 {city.population.toLocaleString('zh-CN')} · {city.year} 年 · {city.roomCode ? '房间 ' + city.roomCode : '资金 ' + formatMoney(INFINITE_MONEY, '¥')}
                            </span>
                          </span>
                          <ChevronRight className="text-blue-500" size={18} />
                        </button>
                        <button type="button" className="grid size-11 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-red-50 hover:text-red-600"
                          aria-label={`删除存档 ${city.cityName}`} onClick={() => setDeleting(city.id)}><Trash2 size={17} /></button>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <div className="grid grid-cols-2 gap-3 text-sm sm:text-base">
              <button type="button" className={secondary} onClick={() => onPanel('import')}><Upload size={18} />导入存档</button>
              <button type="button" className={primary} onClick={() => onPanel('terrain')}><Plus size={18} />新建城市</button>
            </div>
          </>
        )}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}
