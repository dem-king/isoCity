'use client';

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useMultiplayer } from '@/context/MultiplayerContext';
import { GameState, type TerrainPreset } from '@/types/game';
import { TerrainPresetPicker } from '@/components/game/TerrainControls';
import { createInitialGameState, DEFAULT_GRID_SIZE } from '@/lib/simulation';
import {
  AlertCircle, ArrowLeft, Check, Copy, House, Loader2, LogIn, Plus, RefreshCw, Users, X,
} from 'lucide-react';
import { T, useGT, Plural, Var } from 'gt-next';

interface CoopModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStartGame: (isHost: boolean, initialState?: GameState, roomCode?: string) => void;
  currentGameState?: GameState;
  pendingRoomCode?: string | null;
}

type Mode = 'select' | 'create' | 'join';

const primaryButton = 'h-12 gap-2 rounded-xl bg-[#1769ef] px-4 font-bold text-white shadow-[0_3px_0_#0f4cbc] hover:bg-[#105bd5]';
const secondaryButton = 'h-12 gap-2 rounded-xl border-[#cbdff3] bg-[#f6faff] px-4 font-semibold text-[#105bd5] hover:border-[#9ac3ff] hover:bg-blue-50';
const iconButton = 'grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#eff6ff] text-[#446487] transition-colors hover:bg-blue-100 hover:text-[#1769ef]';
const textField = 'h-12 rounded-xl border-[#cbdff3] bg-[#f6faff] text-base placeholder:text-[#617f9d] focus-visible:border-[#1769ef] focus-visible:ring-blue-100 focus-visible:ring-offset-0';

export function CoopModal({
  open,
  onOpenChange,
  onStartGame,
  currentGameState,
  pendingRoomCode,
}: CoopModalProps) {
  const gt = useGT();
  const [mode, setMode] = useState<Mode>('select');
  const [cityName, setCityName] = useState(gt('My Co-op City'));
  const [preset, setPreset] = useState<TerrainPreset>('hills');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [autoJoinAttempted, setAutoJoinAttempted] = useState(false);
  const [waitingForState, setWaitingForState] = useState(false);
  const [autoJoinError, setAutoJoinError] = useState<string | null>(null);

  const {
    connectionState,
    roomCode,
    players,
    error,
    createRoom,
    joinRoom,
    leaveRoom,
    initialState,
  } = useMultiplayer();

  // Auto-join when there's a pending room code - go directly into game
  useEffect(() => {
    if (open && pendingRoomCode && !autoJoinAttempted) {
      setAutoJoinAttempted(true);
      setIsLoading(true);
      
      // Join immediately - state will be loaded from Supabase database
      joinRoom(pendingRoomCode)
        .then(() => {
          window.history.replaceState({}, '', `/coop/${pendingRoomCode.toUpperCase()}`);
          setIsLoading(false);
          setWaitingForState(true);
        })
        .catch((err) => {
          console.error('Failed to auto-join room:', err);
          setIsLoading(false);
          // Show error state instead of redirecting
          const errorMessage = err instanceof Error ? err.message : gt('Failed to join room');
          setAutoJoinError(errorMessage);
        });
    }
  }, [open, pendingRoomCode, autoJoinAttempted, joinRoom, gt]);

  // Reset state when modal closes - cleanup any pending connection
  useEffect(() => {
    if (!open) {
      // Only clean up connection if we were mid-join
      if (waitingForState || (autoJoinAttempted && !initialState)) {
        leaveRoom();
      }
      setMode('select');
      setIsLoading(false);
      setCopied(false);
      setAutoJoinAttempted(false);
      setWaitingForState(false);
      setAutoJoinError(null);
    }
  }, [open, waitingForState, autoJoinAttempted, initialState, leaveRoom]);

  const handleCreateRoom = async () => {
    if (!cityName.trim()) return;
    
    setIsLoading(true);
    try {
      // Use the current game state if provided, otherwise create a fresh city
      const stateToShare = currentGameState 
        ? { ...currentGameState, cityName } 
        : createInitialGameState(DEFAULT_GRID_SIZE, cityName, preset);
      
      const code = await createRoom(cityName, stateToShare);
      // Update URL to show room code
      window.history.replaceState({}, '', `/coop/${code}`);
      
      // Start the game immediately with the state and close the modal
      onStartGame(true, stateToShare, code);
      onOpenChange(false);
    } catch (err) {
      console.error('Failed to create room:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoinRoom = async () => {
    if (!joinCode.trim()) return;
    if (joinCode.length !== 5) return;
    
    setIsLoading(true);
    try {
      // State will be loaded from Supabase database
      await joinRoom(joinCode);
      // Update URL to show room code
      window.history.replaceState({}, '', `/coop/${joinCode.toUpperCase()}`);
      // Now wait for state to be received from provider
      setIsLoading(false);
      setWaitingForState(true);
    } catch (err) {
      console.error('Failed to join room:', err);
      setIsLoading(false);
      // Error is already set by the context
    }
  };
  
  // When we receive the initial state, start the game
  useEffect(() => {
    if (waitingForState && initialState) {
      setWaitingForState(false);
      // Use the room code from context, joinCode, or pendingRoomCode
      const code = roomCode || joinCode.toUpperCase() || pendingRoomCode?.toUpperCase();
      onStartGame(false, initialState, code || undefined);
      onOpenChange(false);
    }
  }, [waitingForState, initialState, onStartGame, onOpenChange, roomCode, joinCode, pendingRoomCode]);
  
  // Timeout after 15 seconds - if no state received, show error
  useEffect(() => {
    if (!waitingForState) return;
    
    const timeout = setTimeout(() => {
      if (waitingForState && !initialState) {
        console.error('[CoopModal] Timeout waiting for state');
        setWaitingForState(false);
        leaveRoom();
      }
    }, 15000);
    
    return () => clearTimeout(timeout);
  }, [waitingForState, initialState, leaveRoom]);

  const handleCopyLink = () => {
    if (!roomCode) return;
    
    const url = `${window.location.origin}/coop/${roomCode}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleBack = () => {
    if (roomCode) {
      leaveRoom();
    }
    setMode('select');
  };

  // Handle back from auto-join to go to select mode
  const handleBackFromAutoJoin = () => {
    // Keep autoJoinAttempted true to prevent re-triggering auto-join
    // (pendingRoomCode prop is still set from parent)
    setWaitingForState(false);
    setIsLoading(false);
    leaveRoom();
    // Clear the room code from the URL
    window.history.replaceState({}, '', '/city');
    setMode('select');
  };

  let title: React.ReactNode;
  let description: React.ReactNode;
  let content: React.ReactNode;

  const backButton = (
    <Button onClick={handleBack} variant="outline" className={secondaryButton}>
      <ArrowLeft size={17} aria-hidden />
      <T>Back</T>
    </Button>
  );
  const roomError = error && (
    <div role="alert" className="flex items-center gap-2 break-words rounded-xl bg-red-50 p-3 text-sm text-red-700">
      <AlertCircle className="size-4 shrink-0" aria-hidden />
      <T><Var>{error}</Var></T>
    </div>
  );

  if (autoJoinError) {
    title = (
      <span className="flex items-center gap-2">
        <AlertCircle className="size-6 shrink-0 text-red-600" aria-hidden />
        <T>Could Not Join Room</T>
      </span>
    );
    description = autoJoinError === 'Room not found' ? (
      <T>This room doesn&apos;t exist or may have expired.</T>
    ) : (
      <T>There was a problem connecting to the room. This may be due to network issues or server limits.</T>
    );
    content = (
      <div className="grid gap-3">
        {pendingRoomCode && (
          <Button
            onClick={() => {
              setAutoJoinError(null);
              setAutoJoinAttempted(false);
              setIsLoading(true);
              joinRoom(pendingRoomCode)
                .then(() => {
                  window.history.replaceState({}, '', `/coop/${pendingRoomCode.toUpperCase()}`);
                  setIsLoading(false);
                  setWaitingForState(true);
                })
                .catch((err) => {
                  setIsLoading(false);
                  const errorMessage = err instanceof Error ? err.message : gt('Failed to join room');
                  setAutoJoinError(errorMessage);
                });
            }}
            className={primaryButton}
          >
            <RefreshCw size={17} aria-hidden />
            <T>Try Again</T>
          </Button>
        )}
        <Button
          onClick={() => {
            setAutoJoinError(null);
            setMode('create');
          }}
          variant="outline"
          className={secondaryButton}
        >
          <Plus size={18} aria-hidden />
          <T>Create New City</T>
        </Button>
        <Button
          onClick={() => {
            setAutoJoinError(null);
            setMode('join');
          }}
          variant="outline"
          className={secondaryButton}
        >
          <LogIn size={18} aria-hidden />
          <T>Join Different Room</T>
        </Button>
        <Button
          onClick={() => { window.location.href = '/city'; }}
          variant="ghost"
          className="gap-2 rounded-xl text-[#456180] hover:bg-blue-50 hover:text-[#105bd5]"
        >
          <House size={17} aria-hidden />
          <T>Go to Homepage</T>
        </Button>
        <p className="text-center text-xs text-[#53708e]">
          <T>Room code: <Var>{pendingRoomCode}</Var></T>
        </p>
      </div>
    );
  } else if (autoJoinAttempted && (isLoading || waitingForState)) {
    title = <T>Joining Co-op City</T>;
    description = <T>Room code: <Var>{pendingRoomCode}</Var></T>;
    content = (
      <>
        <div role="status" className="rounded-2xl bg-[#eff6ff] px-4 py-6 text-center">
          <Loader2 className="mx-auto mb-3 size-8 animate-spin text-[#1769ef]" aria-hidden />
          <T><p className="font-semibold">Joining city...</p></T>
          <T><p className="mt-1 text-sm text-[#53708e]">Waiting for game state</p></T>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={(e) => {
            e.stopPropagation();
            handleBackFromAutoJoin();
          }}
          className={secondaryButton}
        >
          <ArrowLeft size={17} aria-hidden />
          <T>Back</T>
        </Button>
      </>
    );
  } else if (mode === 'select') {
    title = (
      <span className="flex items-center gap-2">
        <Users className="size-6 shrink-0 text-[#1769ef]" aria-hidden />
        <T>Co-op Multiplayer</T>
      </span>
    );
    description = <T>Build a city together with friends in real-time</T>;
    content = (
      <div className="grid gap-3 pt-1">
        <Button onClick={() => setMode('create')} className={`${primaryButton} text-base`}>
          <Plus size={20} aria-hidden />
          <T>Create City</T>
        </Button>
        <Button onClick={() => setMode('join')} variant="outline" className={`${secondaryButton} text-base`}>
          <LogIn size={19} aria-hidden />
          <T>Join City</T>
        </Button>
      </div>
    );
  } else if (mode === 'create') {
    title = <T>Create Co-op City</T>;
    description = roomCode
      ? <T>Share the invite code with friends</T>
      : <T>Set up your co-op city</T>;
    content = !roomCode ? (
      <>
        <div className="space-y-2">
          <Label htmlFor="cityName" className="font-semibold"><T>City Name</T></Label>
          <Input
            id="cityName"
            value={cityName}
            onChange={(e) => setCityName(e.target.value)}
            placeholder={gt('My Co-op City')}
            className={textField}
          />
        </div>
        {!currentGameState && <TerrainPresetPicker light value={preset} onChange={setPreset} />}
        {roomError}
        <div className="grid grid-cols-[auto_1fr] gap-3 border-t border-[#e1ebf6] pt-4">
          {backButton}
          <Button onClick={handleCreateRoom} disabled={isLoading || !cityName.trim()} className={primaryButton}>
            {isLoading ? (
              <T>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Creating...
              </T>
            ) : (
              <>
                <Plus size={18} aria-hidden />
                <T>Create City</T>
              </>
            )}
          </Button>
        </div>
      </>
    ) : (
      <>
        <div className="rounded-2xl bg-gradient-to-b from-[#d6eeff] to-[#eff9ff] px-4 py-5 text-center">
          <T><p className="mb-2 text-sm text-[#456180]">Invite Code</p></T>
          <p className="select-all font-mono text-4xl font-bold tracking-widest">
            <T><Var>{roomCode}</Var></T>
          </p>
        </div>
        <Button onClick={handleCopyLink} variant="outline" className={secondaryButton}>
          {copied ? (
            <T>
              <Check className="size-4" aria-hidden />
              Copied!
            </T>
          ) : (
            <T>
              <Copy className="size-4" aria-hidden />
              Copy Invite Link
            </T>
          )}
        </Button>
        {players.length > 0 && (
          <div className="rounded-xl bg-[#f6faff] p-4">
            <T>
              <p className="mb-2 text-sm text-[#53708e]">
                <Plural
                  n={players.length}
                  one={<>1 player</>}
                  other={<><Var>{players.length}</Var> players</>}
                />
              </p>
            </T>
            <ul className="space-y-1">
              {players.map((player) => (
                <li key={player.id} className="break-words text-sm font-medium">
                  <T><Var>{player.name}</Var></T>
                </li>
              ))}
            </ul>
          </div>
        )}
        <Button onClick={() => onOpenChange(false)} className={primaryButton}>
          <T>Continue Playing</T>
        </Button>
      </>
    );
  } else {
    title = <T>Join Co-op City</T>;
    description = <T>Enter the 5-character invite code to join</T>;
    content = (
      <>
        <div className="space-y-2">
          <Label htmlFor="joinCode" className="font-semibold"><T>Invite Code</T></Label>
          <Input
            id="joinCode"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 5))}
            placeholder={gt('ABCDE')}
            maxLength={5}
            className={`${textField} h-14 text-center font-mono text-2xl font-bold tracking-[0.3em]`}
          />
        </div>
        {roomError}
        {connectionState === 'connecting' && !waitingForState && (
          <div role="status" className="flex items-center justify-center gap-2 text-sm text-[#53708e]">
            <Loader2 className="size-4 animate-spin text-[#1769ef]" aria-hidden />
            <T>Connecting...</T>
          </div>
        )}
        {waitingForState && (
          <div role="status" className="rounded-xl bg-[#eff6ff] p-4 text-center">
            <Loader2 className="mx-auto mb-2 size-6 animate-spin text-[#1769ef]" aria-hidden />
            <T><p className="text-sm font-semibold">Connecting...</p></T>
            <T><p className="mt-1 text-xs text-[#53708e]">Waiting for game state</p></T>
          </div>
        )}
        <div className="grid grid-cols-[auto_1fr] gap-3 border-t border-[#e1ebf6] pt-4">
          {backButton}
          <Button onClick={handleJoinRoom} disabled={isLoading || joinCode.length !== 5} className={primaryButton}>
            {isLoading ? (
              <T>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Joining...
              </T>
            ) : (
              <>
                <LogIn size={18} aria-hidden />
                <T>Join City</T>
              </>
            )}
          </Button>
        </div>
      </>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="!mx-auto !my-0 max-h-[92dvh] max-w-md grid-cols-1 gap-4 overflow-y-auto overscroll-contain rounded-[26px] border-white bg-white p-4 text-[#103466] shadow-[0_24px_92px_rgba(7,42,90,0.25)] sm:p-6">
        <div className="flex items-start justify-between gap-2">
          <DialogHeader className="min-w-0 text-left">
            <DialogTitle className="text-xl font-bold tracking-normal sm:text-2xl">{title}</DialogTitle>
            <DialogDescription className="text-sm leading-relaxed text-[#53708e]">{description}</DialogDescription>
          </DialogHeader>
          <DialogClose aria-label="关闭" className={iconButton}>
            <X size={20} aria-hidden />
          </DialogClose>
        </div>
        {content}
      </DialogContent>
    </Dialog>
  );
}
