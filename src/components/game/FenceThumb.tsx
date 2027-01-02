'use client';

// Columns and rows in the thumbnail atlas, in reading order.
const fences = [
  'fence_iron', 'fence_picket', 'fence_rail', 'fence_bamboo',
  'hedge_wall', 'wall_brick', 'wall_stone', 'wall_plaster',
  'fence_chainlink', 'fence_glass', 'hoarding_construction', 'balustrade_stone',
];

export function FenceThumb({ type, size = 36 }: { type: string; size?: number }) {
  const index = fences.indexOf(type);
  if (index < 0) return null;
  return <span aria-hidden="true" className="block shrink-0" style={{
    width: size, height: size, backgroundImage: 'url(/assets/fence-thumbs.webp)',
    backgroundSize: '400% 300%', backgroundPosition: `${index % 4 * 100 / 3}% ${Math.floor(index / 4) * 50}%`,
  }} />;
}
