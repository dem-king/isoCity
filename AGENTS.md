# AGENTS.md

## Commands
- `npm run dev` - Start development server
- `npm run build` - Production build (also type-checks)
- `npm run lint` - Run ESLint
- `npm run test:city-life` / `npm run test:transit` / `npm run test:realism` - Node regression scripts (esbuild bundle + node, no test framework)

## Architecture
Next.js 16 + React 19 isometric city-builder game with canvas rendering.
- `src/components/game/cityLife/` - City-life trip director: residents leave homes, pick destinations/modes (walk, bike, car, bus, metro, rail, high-speed, plane), spawn only at doors/curbs/stops/edge; `useCityLife` hooks it into the canvas loop, `engine.ts` holds the logic, `cityIndex.ts`/`tripPlanner.ts` are pure helpers.
- `src/app/` - Next.js App Router pages
  - `src/app/page.tsx` - Unified game hub / launcher (choose a game)
  - `src/app/city/page.tsx` - IsoCity landing page + game
  - `src/app/coaster/page.tsx` - IsoCoaster landing page + game
  - `src/app/coop/[roomCode]/` and `src/app/coaster/coop/[roomCode]/` - co-op rooms
- `src/components/` - React components (Game.tsx is main entry, `game/` for game UI, `buildings/` for building renderers, `ui/` for shadcn components)
- `src/context/` - React context (GameContext for global state)
- `src/hooks/` - Custom hooks (useMobile, useCheatCodes)
- `src/lib/` - Utilities (simulation.ts for game logic, renderConfig.ts for canvas)
- `src/types/game.ts` - TypeScript types

## Code Style
- TypeScript with strict mode; use `@/*` path alias for imports
- React functional components with 'use client' directive
- shadcn/ui + Radix UI + Tailwind CSS for styling
- ESLint with eslint-config-next
