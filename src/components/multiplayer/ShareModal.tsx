'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Loader2, X } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useMultiplayer } from '@/context/MultiplayerContext';
import { useGame } from '@/context/GameContext';

interface ShareModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ShareModal({ open, onOpenChange }: ShareModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && <Invitation />}
    </Dialog>
  );
}

function Invitation() {
  const { roomCode, createRoom, connectionState } = useMultiplayer();
  const { state, isStateReady } = useGame();
  const requested = useRef(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

  // Starting from the lobby already provides a room. From a solo city, create
  // one invitation per opening once the actual city has finished loading.
  useEffect(() => {
    if (roomCode || !isStateReady || requested.current || connectionState === 'connecting') return;
    requested.current = true;
    void createRoom(state.cityName, state)
      .then(code => window.history.replaceState(null, '', `/coop/${code}`))
      .catch(() => { /* The provider exposes the failure through connectionState. */ });
  }, [roomCode, isStateReady, createRoom, state, connectionState]);

  useEffect(() => {
    if (copyStatus !== 'copied') return;
    const timer = setTimeout(() => setCopyStatus('idle'), 2000);
    return () => clearTimeout(timer);
  }, [copyStatus]);

  const inviteUrl = roomCode ? `${window.location.origin}/coop/${roomCode}` : '';

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
  }

  return (
    <DialogContent className="!mx-auto !my-0 max-h-[92dvh] max-w-md grid-cols-1 gap-4 overflow-y-auto rounded-[26px] border-white bg-white p-6 text-[#103466] shadow-2xl">
      <div className="flex items-center justify-between">
        <DialogTitle className="text-xl font-bold">邀请好友共建</DialogTitle>
        <DialogClose aria-label="关闭" className="grid size-10 place-items-center rounded-full bg-blue-50 text-blue-700 hover:bg-blue-100">
          <X size={20} />
        </DialogClose>
      </div>
      <DialogDescription className="text-[#53708e]">好友可以通过邀请链接或五位房间码加入这座城市。</DialogDescription>
      {roomCode ? (
        <>
          <div className="rounded-2xl bg-sky-50 py-5 text-center">
            <div className="text-sm text-[#53708e]">房间码</div>
            <strong className="select-all font-mono text-4xl tracking-widest">{roomCode}</strong>
          </div>
          <p className="select-all break-all text-sm">{inviteUrl}</p>
          <button type="button" onClick={copyLink} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#1769ef] font-bold text-white hover:bg-[#105bd5]">
            {copyStatus === 'copied' ? <><Check size={18} />已复制</> : <><Copy size={18} />复制邀请链接</>}
          </button>
          {copyStatus === 'failed' && <p role="alert" className="text-sm text-red-700">无法访问剪贴板，请手动复制上面的链接。</p>}
        </>
      ) : connectionState === 'error' ? (
        <p role="alert" className="text-sm text-red-700">暂时无法创建房间，请检查联机服务后重试。</p>
      ) : (
        <p role="status" className="flex items-center justify-center gap-2 py-6">
          <Loader2 className="size-5 motion-safe:animate-spin" />正在创建房间…
        </p>
      )}
    </DialogContent>
  );
}
