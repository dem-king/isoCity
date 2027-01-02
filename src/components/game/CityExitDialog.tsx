'use client';

import { useState } from 'react';
import { useGame } from '@/context/GameContext';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';

export function CityExitDialog({ onCancel, onExit }: { onCancel: () => void; onExit: () => void }) {
  const { saveCity } = useGame();
  const [status, setStatus] = useState<'idle' | 'saving' | 'failed'>('idle');
  const busy = status === 'saving';

  async function saveAndExit() {
    setStatus('saving');
    if (await saveCity({ forExit: true })) onExit();
    else setStatus('failed');
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) onCancel(); }}>
      <DialogContent data-fullscreen className="z-[100] max-h-[90dvh] overflow-y-auto overscroll-contain bg-card p-5 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>退出到主菜单</DialogTitle>
          <DialogDescription>退出前要保存你的城市吗？</DialogDescription>
        </DialogHeader>
        {status === 'failed' && (
          <p role="alert" className="text-sm text-red-300">未能完成保存，请检查本机存储空间后重试。</p>
        )}
        <DialogFooter className="flex-col gap-2 sm:flex-row">
          <DialogClose asChild>
            <Button disabled={busy} variant="ghost">取消</Button>
          </DialogClose>
          <Button disabled={busy} variant="outline" onClick={onExit}>不保存直接退出</Button>
          <Button disabled={busy} onClick={saveAndExit}>{busy ? '保存中…' : '保存并退出'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
