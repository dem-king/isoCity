'use client';

import { useRef, useState } from 'react';
import { CheckCircle2, Download, FileUp, Loader2, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { CityMapPreview } from '@/components/game/MiniMap';
import { CityFileError, createCitySaveFile, readCitySaveFile } from '@/lib/citySaveFile';
import type { GameState } from '@/types/game';

function sizeLabel(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function fileError(error: unknown) {
  if (error instanceof CityFileError) {
    switch (error.code) {
      case 'size': return '存档过大，文件及解压后的数据均不能超过 128 MB。';
      case 'version': return '这个存档的版本暂不支持，请更新游戏后再试。';
      case 'browser': return '当前浏览器无法解压存档，请更新浏览器后再试。';
      case 'invalid': return '无法读取城市，请选择完整的 .isocity 文件或旧版城市 JSON。';
    }
  }
  return '无法生成存档，请稍后重试。';
}

export function CitySaveFiles({ city, onImportClick }: { city: GameState; onImportClick: () => void }) {
  const [busy, setBusy] = useState(false);
  const [download, setDownload] = useState('');
  const [error, setError] = useState('');

  async function exportFile() {
    setBusy(true);
    setError('');
    setDownload('');
    try {
      const file = await createCitySaveFile(city);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      document.body.append(link);
      try {
        link.click();
        setDownload(`${file.name} · ${sizeLabel(file.size)}`);
      } finally {
        link.remove();
        // Keep the URL alive until the browser has started the download.
        setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
      }
    } catch (e) {
      setError(fileError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="城市存档" className="space-y-2.5 rounded-lg border border-border bg-card p-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="shrink-0 text-sm font-medium">城市存档</h3>
        <span className="truncate text-xs text-slate-400">{city.cityName}</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" className="gap-2 rounded-md px-2" onClick={exportFile} disabled={busy}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
          {busy ? '正在打包' : '导出存档'}
        </Button>
        <Button type="button" variant="outline" className="gap-2 rounded-md px-2" onClick={onImportClick} disabled={busy}>
          <Upload className="size-4" />导入存档
        </Button>
      </div>
      {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
      {download && <p role="status" className="break-all text-xs leading-relaxed text-emerald-300">已发起下载 · {download}</p>}
      <p className="text-xs leading-relaxed text-slate-400">导出为 .isocity 文件。市民广场动态仅保存在本机。</p>
    </section>
  );
}

interface ImportProps {
  onImport: (city: GameState) => Promise<void>;
  onClose: (imported: boolean) => void;
}

const importField = 'mt-2 h-12 rounded-xl border-[#cbdff3] bg-[#f6faff] text-base font-normal placeholder:text-[#617f9d] focus:border-[#1769ef] focus-visible:ring-blue-100 focus-visible:ring-offset-0';
const importAction = 'h-12 flex-1 gap-2 rounded-xl bg-[#1769ef] px-4 font-bold text-white shadow-[0_3px_0_#0f4cbc] hover:bg-[#105bd5] sm:text-base';

export function CityImportDialog({ onImport, onClose }: ImportProps) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<GameState>();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [stage, setStage] = useState<'idle' | 'reading' | 'saving' | 'done'>('idle');
  const saving = stage === 'saving';
  const done = stage === 'done';

  async function inspect(source: File | string) {
    setError('');
    setStage('reading');
    try {
      const city = await readCitySaveFile(source);
      setName(city.cityName);
      setPreview(city);
    } catch (e) {
      setError(fileError(e));
    } finally {
      setStage('idle');
    }
  }

  async function save() {
    if (!preview || !name.trim() || stage !== 'idle') return;
    setError('');
    setStage('saving');
    try {
      const cityName = name.trim();
      const cities = preview.cities.map(c => c.name === preview.cityName ? { ...c, name: cityName } : c);
      await onImport({ ...preview, cityName, cities });
      setStage('done');
    } catch (e) {
      setStage('idle');
      if (e instanceof DOMException && e.name === 'QuotaExceededError') {
        setError('本机存储空间不足。请先备份并清理不用的存档，再试一次。');
      } else {
        setError(e instanceof Error && e.name === 'Error' ? e.message : '保存失败，请检查浏览器是否允许本地存储。');
      }
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !saving) onClose(done); }}>
      <DialogContent className="!mx-auto !my-0 max-h-[92dvh] max-w-[460px] grid-cols-1 gap-4 overflow-y-auto overscroll-contain rounded-[26px] border-white bg-white p-5 text-[#103466] shadow-[0_24px_92px_rgba(7,42,90,0.25)] sm:p-6">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <DialogTitle aria-live="polite" className="flex items-center gap-2 text-xl font-bold tracking-normal sm:text-2xl">
              {done && <CheckCircle2 aria-hidden className="size-6 text-emerald-600" />}
              {done ? '存档已导入' : '导入存档'}
            </DialogTitle>
            <DialogDescription className="mt-1.5 text-[13px] leading-relaxed text-[#53708e]">
              {done ? '可在「已保存的城市」中加载这座城市。' : '导入后会新增一座城市，保留当前进度和已有存档。'}
            </DialogDescription>
          </div>
          <Button type="button" variant="ghost" size="icon" className="shrink-0 rounded-full bg-[#eff6ff] text-[#446487] hover:bg-blue-100 hover:text-[#1769ef]" aria-label="关闭" disabled={saving} onClick={() => onClose(done)}>
            <X className="size-5" aria-hidden />
          </Button>
        </div>

        {stage === 'reading' ? (
          <p role="status" className="flex min-h-44 items-center justify-center gap-2 rounded-2xl bg-[#eff6ff] text-sm font-medium text-[#105bd5]">
            <Loader2 aria-hidden className="size-5 motion-safe:animate-spin" />正在读取存档…
          </p>
        ) : !preview ? (
          <>
            <input ref={input} type="file" hidden accept=".isocity,.json,.txt,application/octet-stream,application/json,text/plain"
              onChange={event => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                if (file) void inspect(file);
              }} />
            <button type="button" aria-label="选择存档文件" onClick={() => input.current?.click()}
              onDragOver={e => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={e => {
                e.preventDefault();
                setDragging(false);
                if (e.dataTransfer.files.length === 1) void inspect(e.dataTransfer.files[0]);
                else setError('请一次选择一个存档文件。');
              }}
              className={`group flex min-h-44 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-3 text-[#105bd5] transition-colors hover:border-[#1769ef] hover:bg-[#e1f1ff] focus-visible:outline-[#1769ef] [&>*]:pointer-events-none ${dragging ? 'border-[#1769ef] bg-[#e1f1ff]' : 'border-[#a0c9f8] bg-[#f0f8ff]'}`}>
              <span className="mb-1 grid size-14 place-items-center rounded-2xl bg-white text-[#1769ef] shadow-[0_4px_12px_rgba(30,99,166,0.12)] motion-safe:transition-transform motion-safe:group-hover:-translate-y-1">
                <FileUp aria-hidden className="size-7" />
              </span>
              <span className="font-bold">{dragging ? '松开以预览存档' : '选择存档文件'}</span>
              <span className="text-xs text-[#456180]">也可拖入 .isocity 或旧版 .json 文件</span>
            </button>
            <details>
              <summary className="cursor-pointer py-3 text-sm font-medium text-[#456180] hover:text-[#105bd5]">粘贴旧版存档</summary>
              <Input className={importField} aria-label="旧版存档文本" placeholder="在这里粘贴旧版 JSON，自动读取"
                autoComplete="off" spellCheck={false}
                onChange={event => {
                  // Some mobile keyboards insert clipboard content as plain input.
                  const text = event.currentTarget.value;
                  event.currentTarget.value = '';
                  if (text) void inspect(text);
                }}
                onPaste={event => {
                  event.preventDefault();
                  void inspect(event.clipboardData.getData('text/plain'));
                }} />
            </details>
          </>
        ) : (
          <>
            <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-br from-[#ddf1ff] to-[#eff9ff] p-3 sm:gap-4 sm:p-4 [&>canvas]:rounded-xl [&>canvas]:border-white [&>canvas]:shadow-sm">
              <CityMapPreview state={preview} />
              <div className="min-w-0 space-y-1.5 text-xs tabular-nums text-[#456180]">
                <h3 className="truncate text-base font-bold text-[#103466]">{done ? name.trim() : preview.cityName}</h3>
                <p>{preview.year} 年 {preview.month} 月 {preview.day} 日</p>
                <p>人口 {preview.stats.population.toLocaleString('zh-CN')}</p>
                <p>地图 {preview.gridSize} × {preview.gridSize}</p>
              </div>
            </div>
            {done ? (
              <Button type="button" className={importAction} onClick={() => onClose(true)}>查看已保存的城市</Button>
            ) : (
              <form className="space-y-4" onSubmit={e => { e.preventDefault(); void save(); }}>
                <label className="block text-sm font-semibold">
                  城市名称
                  <Input className={importField} value={name} onChange={e => setName(e.target.value)} maxLength={40} disabled={saving} />
                </label>
                <div className="flex gap-2 sm:gap-3">
                  <Button type="button" variant="secondary" className="h-12 rounded-xl bg-[#eff6ff] px-4 font-semibold text-[#365e86] hover:bg-blue-100" disabled={saving}
                    onClick={() => { setPreview(undefined); setError(''); }}>重新选择</Button>
                  <Button type="submit" className={importAction} disabled={!name.trim() || saving}>
                    {saving && <Loader2 aria-hidden className="size-4 motion-safe:animate-spin" />}
                    {saving ? '正在保存…' : '确认导入'}
                  </Button>
                </div>
              </form>
            )}
          </>
        )}
        {error && <p role="alert" className="break-words rounded-xl bg-red-50 px-3 py-2.5 text-sm leading-relaxed text-red-800">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}
