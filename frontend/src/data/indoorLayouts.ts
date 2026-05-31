import rawLayouts from './indoor-layouts.json';
import { validateIndoorLayoutStrict, type IndoorLayout } from '@/services/indoorNavigation';

function normalizeLayoutKey(layout: IndoorLayout): string {
  return layout.key || `${layout.destinationId}:${layout.buildingFacilityId}`;
}

function validateLayout(layout: IndoorLayout): boolean {
  const result = validateIndoorLayoutStrict(layout);
  if (!result.valid) {
    console.warn(`[indoor-layouts] skip invalid layout "${layout.key}"`);
    for (const err of result.errors) {
      console.warn(`  - ${err}`);
    }
    return false;
  }
  return true;
}

const layoutMap = (() => {
  const map = new Map<string, IndoorLayout>();
  const items = rawLayouts as IndoorLayout[];
  for (const layout of items) {
    const key = normalizeLayoutKey(layout);
    if (map.has(key)) {
      console.warn(`[indoor-layouts] duplicated layout key "${key}", keep first one`);
      continue;
    }
    if (!validateLayout(layout)) continue;
    map.set(key, { ...layout, key });
  }
  return map;
})();

export function getIndoorLayout(destinationId: string, buildingFacilityId: string): IndoorLayout | null {
  return layoutMap.get(`${destinationId}:${buildingFacilityId}`) ?? null;
}

export function hasIndoorLayout(destinationId: string, buildingFacilityId: string): boolean {
  return layoutMap.has(`${destinationId}:${buildingFacilityId}`);
}
