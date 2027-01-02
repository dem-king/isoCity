# IsoCity - Development Guide

## Overview

IsoCity is a 3D city builder with traffic, pedestrians and an economy simulation.

**Tech Stack**: Next.js 16 + React 19 + TypeScript + TailwindCSS + Three.js

## Quick Reference

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server on port 3000 |
| `npm run build` | Production build (includes image compression) |
| `npm run lint` | Run ESLint checks |
| `npm run start` | Start production server |

## Architecture Notes

- **Frontend-only**: No database or backend required for core functionality
- **State storage**: localStorage (client-side)
- **Supabase**: Optional, only for Co-op multiplayer features
- **Rendering**: Three.js and WebGL 2 for the city, HTML5 Canvas for the minimap and terrain previews
- **Hot reload**: Dev server uses Turbopack for fast compilation (~700ms ready time)

## Known Lint Warnings

The codebase has pre-existing React Hooks warnings (`react-hooks/set-state-in-effect`, `react-hooks/exhaustive-deps`). These are intentional patterns in the game systems and don't affect functionality.

## Routes

- `/` and `/city` - IsoCity menu and game
- `/coop/[roomCode]` - IsoCity multiplayer
