import type { Building } from '@/types/game';
import { getDefaultBuildingStylePack } from '@/lib/renderConfig';
import { selectSpriteSource } from '@/components/game/buildingSprite';
import { designs, matchIndustrial } from './index';
import { bayFor } from './bay';

const fallback = new Map(designs.map(d => [d.type, d]));

// The default atlas assigns both working sheds and outdoor crops to
// factory_small. Resolve the same cell as modelRegistry before granting access.
export function industrialBay(b: Building, x: number, y: number) {
  const d = (!b.style || b.style === 'sprites4'
    ? matchIndustrial(b, selectSpriteSource(b.type, b, x, y, getDefaultBuildingStylePack()))
    : undefined) ?? fallback.get(b.type);
  return d && bayFor(d);
}
