import { START_YEAR } from '@/games/isocity/config/realism';
import { migrateGameState } from '@/games/isocity/realism/state';
import { ensureCitySaveId } from '@/lib/citySaveSnapshot';
import type { GameState } from '@/types/game';

/** 自动读档和文件导入共用。只传入刚解码的对象，迁移会原地补齐旧字段。 */
export function migrateCitySave(city: GameState): GameState {
  if (!Number.isFinite(city.year) || city.year < START_YEAR) city.year = START_YEAR;
  city.adjacentCities ??= [];
  for (const neighbor of city.adjacentCities) neighbor.discovered ??= true;
  city.waterBodies ??= [];
  city.cities ??= [{
    id: city.id || 'default-city',
    name: city.cityName || 'City',
    bounds: { minX: 0, minY: 0, maxX: city.gridSize - 1, maxY: city.gridSize - 1 },
    economy: {
      population: city.stats.population || 0,
      jobs: city.stats.jobs || 0,
      income: city.stats.income || 0,
      expenses: city.stats.expenses || 0,
      happiness: city.stats.happiness || 50,
      lastCalculated: 0,
    },
    color: '#3b82f6',
  }];
  ensureCitySaveId(city);
  city.effectiveTaxRate ??= city.taxRate ?? 9;
  if (String(city.selectedTool) === 'park_medium') city.selectedTool = 'park_large';
  for (const row of city.grid) {
    for (const { building } of row) {
      if (String(building.type) === 'park_medium') building.type = 'park_large';
      building.constructionProgress ??= 100;
      building.abandoned ??= false;
    }
  }
  return migrateGameState(city);
}
