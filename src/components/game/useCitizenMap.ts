'use client';

import { useCallback, useState } from 'react';
import { useGame } from '@/context/GameContext';
import { useCitizenEnglish, useCitizenFeedEnabled, useCitizenFeedStatus } from '@/components/game/panels/citizenFeedStore';
import { citizenLayer, citizenSites, hasCitizenLocation, type CitizenTarget, type LocatedPost } from '@/components/game/citizenMap';
import type { OverlayMode } from '@/components/game/types';
import type { CitizenPost } from '@/games/isocity/feedback/types';

type Visit = {
  city: string;
  size: number;
  post?: LocatedPost;
  fromBanner?: boolean;
  temporary?: OverlayMode;
};

export function useCitizenMap(
  setTarget: (target: CitizenTarget) => void,
  clearSelection: (tile: null) => void,
) {
  const { state, setActivePanel, setTool, blueprintStamp, setBlueprintStamp } = useGame();
  const enabled = useCitizenFeedEnabled();
  const english = useCitizenEnglish();
  const [visit, setVisit] = useState<Visit | null>(null);
  const [focusId, setFocusId] = useState<string>();
  const { id: city, gridSize: size, activePanel, selectedTool, citizenFeed } = state;
  const { ignored } = useCitizenFeedStatus(citizenFeed, city, state.tick);
  const close = useCallback(() => setVisit(null), []);
  if (visit && (!enabled || visit.city !== city || visit.size !== size || activePanel !== 'none'
      || selectedTool !== 'select' || blueprintStamp)) setVisit(null);
  if (focusId && activePanel !== 'citizen') setFocusId(undefined);

  function read(id?: string) {
    setVisit(null);
    setFocusId(id);
    setActivePanel('citizen');
  }

  function begin(next: Visit) {
    clearSelection(null);
    if (blueprintStamp) setBlueprintStamp(null);
    if (selectedTool !== 'select') setTool('select');
    setActivePanel('none');
    setVisit(next);
  }

  function center(post: LocatedPost) {
    setTarget({ ...post.locate, roadLevel: post.roadLevel, highlight: true });
  }

  function locate(post: CitizenPost, overlay: boolean, fromBanner = false) {
    if (!hasCitizenLocation(post, size, state.grid)) return;
    begin({ city, size, post, fromBanner, temporary: overlay ? citizenLayer(post) : undefined });
    center(post);
  }

  function showMap() {
    begin({ city, size, temporary: 'none' });
    const first = citizenSites(state, ignored)[0];
    if (first) center(first);
  }

  // The actual overlay selection stays in Game. Releasing this preview never replays a stale preference.
  function releaseLayer() {
    setVisit(prev => prev && { ...prev, temporary: undefined });
  }

  return {
    enabled, english, locate, showMap, read, focusId, releaseLayer,
    map: visit && {
      ...visit, english, read, center, close,
      sites: visit.post ? [] : citizenSites(state, ignored),
      back: () => read(visit.fromBanner ? visit.post?.id : undefined),
      toggleLayer: () => {
        if (visit.post) setVisit({ ...visit, temporary: visit.temporary ? undefined : citizenLayer(visit.post) });
      },
    },
  };
}

export type CitizenMapActions = NonNullable<ReturnType<typeof useCitizenMap>['map']>;
