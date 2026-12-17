'use client';

import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useGame } from '@/context/GameContext';

interface VinnieDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function VinnieDialog({ open, onOpenChange }: VinnieDialogProps) {
  const { addMoney, addNotification } = useGame();

  const handleAccept = () => {
    addMoney(500000);
    addNotification(
      '可疑的财务',
      '你从表兄维尼那里收到了 50 万美元。你的会计师……有点担心。',
      'disaster'
    );
    onOpenChange(false);
  };

  const handleDecline = () => {
    addMoney(10000);
    addNotification(
      '诚信奖励',
      '你拒绝了维尼的提议。一位神秘恩人因你的诚实奖励了你 1 万美元。',
      'trophy'
    );
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-slate-900 border-slate-700 text-slate-100">
        <DialogHeader>
          <DialogTitle className="text-sky-400">一个可疑的提议</DialogTitle>
          <DialogDescription asChild>
            <div className="text-slate-300 pt-2">
              <p className="mb-2">
                市长你好……我的合伙人维尼听说你的城市预算有点紧张。
              </p>
              <p className="mb-2">
                他愿意提供 <span className="text-green-400 font-semibold">50 万美元</span>……没有任何附加条件。
              </p>
              <p className="text-slate-400 italic">
                嗯，也许有几个小条件。
              </p>
            </div>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={handleDecline}
            className="border-slate-600 text-slate-200 hover:bg-slate-800"
          >
            拒绝
          </Button>
          <Button
            onClick={handleAccept}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            接受提议
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}




