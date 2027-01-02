'use client';

import React from 'react';
import { hashString } from '@/games/isocity/feedback/names';
import type { CitizenMood } from '@/games/isocity/feedback/types';

// 市民头像沿用地图的像素风格。发型和衣服由住址决定，表情随发帖心情变化。
const PALETTES = [
  ['#35505c', '#6dd3be'], ['#504060', '#ce9ad8'], ['#57483c', '#efac55'],
  ['#3b4b73', '#8ab8fc'], ['#563d4d', '#ed9299'], ['#384e44', '#a8cf72'],
];
const HAIR = ['#242330', '#6c4337', '#423342', '#392d26', '#443d43', '#87533c'];
const SKIN = ['#ffcc9f', '#e8a77f', '#f8bf94', '#ffd6b2'];
const FRINGES = [
  'M3 8V5H5V3H7V2H12V3H14V5H15V9H13V7H10V6H8V7H6V9H4V8Z',
  'M2 14V6H3V4H5V3H7V2H11V3H13V4H15V6H16V15H13V8H11V6H9V7H7V8H5V14Z',
  'M2 8V4H4V3H6V1H8V2H12V3H14V4H15V9H13V6H12V7H10V6H7V7H5V9H3V8Z',
  'M3 9V5H4V4H6V3H7V1H11V3H12V4H14V5H15V10H13V7H10V6H8V7H5V9Z',
];

export const CitizenPortrait = React.memo(function CitizenPortrait({ seed, mood }: { seed: string; mood: CitizenMood }) {
  const id = hashString(seed);
  const [back, shirt] = PALETTES[id % PALETTES.length];
  const skin = SKIN[(id >>> 8) % SKIN.length];
  const happy = mood === 'happy' || mood === 'proud';
  return (
    <svg aria-hidden className="h-10 w-10 shrink-0 rounded-full ring-1 ring-white/10" viewBox="0 0 18 18" shapeRendering="crispEdges">
      <path fill={back} d="M0 0H18V18H0Z" />
      <path fill={skin} d="M4 5H14V9H15V11H14V12H13V13H11V16H7V13H5V12H4V11H3V9H4Z" />
      <path fill={HAIR[(id >>> 12) % HAIR.length]} d={FRINGES[(id >>> 5) % FRINGES.length]} />
      <path fill={shirt} d="M2 18V16H4V15H7V14H8V15H10V14H11V15H14V16H16V18Z" />
      <path fill="#342633" d={happy ? 'M6 9V8H8V9ZM10 9V8H12V9Z' : 'M6 8H7V10H6ZM11 8H12V10H11Z'} />
      <path fill="#d87967" d="M5 10H7V11H5ZM11 10H13V11H11Z" />
      <path fill="#8f4e4b" d={happy ? 'M7 11H8V12H10V11H11V12H10V13H8V12H7Z' : mood === 'worried' ? 'M8 11H10V13H8Z' : 'M8 11H10V12H8Z'} />
      {mood === 'angry' && <path fill="#342633" d="M5 7H7V8H5ZM11 7H13V8H11Z" />}
    </svg>
  );
});

// 夜间街景只绘制一次，不随模拟时钟重绘。
export const SquareSkyline = React.memo(function SquareSkyline() {
  const id = React.useId();
  return (
    <svg aria-hidden viewBox="0 0 200 68" className="pointer-events-none absolute bottom-0 right-[130px] hidden w-[clamp(90px,calc(100%_-_288px),200px)] min-[375px]:block [@media(max-height:500px)]:hidden">
      <defs>
        <pattern id={id} width="12" height="10" patternUnits="userSpaceOnUse">
          <path fill="#a2cbe0" opacity=".45" d="M2 2H5V6H2Z" />
          <path fill="#f3c27b" d="M8 2H11V6H8Z" />
        </pattern>
      </defs>
      <circle cx="128" cy="26" r="20" fill="#fad99a" opacity=".87" />
      <path fill="#395270" d="M12 68V52H41V42H48V34H61V24H74V37H98V45H114V33H141V50H157V34H171V51H184V68Z" />
      {[[26,48,20],[54,40,28],[76,18,24],[117,40,28],[148,51,25],[95,33,22]].map(([x,y,w]) => (
        <g key={x}>
          <path fill="#1a3149" d={`M${x} 68V${y}l${w/2} -5 ${w/2} 5V68Z`} />
          <rect x={x+3} y={y+2} width={w-6} height={66-y} fill={`url(#${id})`} opacity=".82" />
          <path fill="#0b1c2f" opacity=".6" d={`M${x+w/2} ${y-5}l${w/2} 5V68H${x+w/2}Z`} />
        </g>
      ))}
      <path className="motion-safe:animate-pulse" fill="#94d5e9" d="M32 31h2v2h-2zM104 9h2v2h-2zM44 21h2v2h-2zM170 17h2v2h-2z" />
      <path fill="#102337" d="M0 68L16 60H50V58H77V62H123V55H146V64H192L200 68Z" />
    </svg>
  );
});
