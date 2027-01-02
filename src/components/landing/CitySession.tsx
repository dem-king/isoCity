'use client';

import Game from '@/components/Game';
import { GameProvider } from '@/context/GameContext';
import type { GameState } from '@/types/game';

interface CitySessionProps {
  startFresh: boolean;
  initialCity?: GameState;
  onExit: () => void;
}

export default function CitySession({ startFresh, initialCity, onExit }: CitySessionProps) {
  return (
    <GameProvider startFresh={startFresh} initialCity={initialCity}>
      <main className="h-dvh w-full overflow-hidden">
        <Game onExit={onExit} />
      </main>
    </GameProvider>
  );
}
