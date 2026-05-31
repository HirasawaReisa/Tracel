import fs from 'fs';
import path from 'path';
import { execute, query } from '../db';

type SuggestedStop = {
  id: string;
  name?: string;
  category?: string;
};

type SuggestedRoute = {
  name: string;
  stopCount: number;
  stops: SuggestedStop[];
};

type DestinationSuggestion = {
  destinationId: string;
  destinationName: string;
  type: string;
  facilityCount: number;
  routeSuggestions: SuggestedRoute[];
};

type SuggestionsFile = {
  generatedAt: string;
  totalDestinations: number;
  suggestedDestinations: number;
  skippedByLowFacilities: number;
  suggestions: DestinationSuggestion[];
};

function tinyHash(input: string) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function makeRouteId(destinationId: string, routeName: string, stopIds: string[]) {
  const seed = `${destinationId}|${routeName}|${stopIds.join(',')}`;
  const hash = tinyHash(seed).slice(0, 8);
  // tour_routes.id is VARCHAR(20)
  return `rc${hash}${destinationId.replace('dest-', '').padStart(3, '0')}`.slice(0, 20);
}

async function allStopsBelongToDestination(destinationId: string, stopIds: string[]) {
  if (stopIds.length === 0) return false;
  const placeholders = stopIds.map(() => '?').join(',');
  const rows = await query<{ total: number }>(
    `SELECT COUNT(*) AS total
     FROM facilities
     WHERE id IN (${placeholders}) AND destination_id = ?`,
    [...stopIds, destinationId]
  );
  return Number(rows[0]?.total ?? 0) === stopIds.length;
}

async function run() {
  const suggestionsPath = path.resolve(__dirname, '../../../classic-route-suggestions.json');
  if (!fs.existsSync(suggestionsPath)) {
    throw new Error(`Suggestions file not found: ${suggestionsPath}`);
  }

  const raw = fs.readFileSync(suggestionsPath, 'utf8');
  const payload = JSON.parse(raw) as SuggestionsFile;
  const suggestions = Array.isArray(payload.suggestions) ? payload.suggestions : [];

  let created = 0;
  let updated = 0;
  let skippedTooShort = 0;
  let skippedInvalidStops = 0;

  for (const dest of suggestions) {
    const destinationId = String(dest.destinationId || '').trim();
    if (!destinationId) continue;

    for (const route of dest.routeSuggestions ?? []) {
      const stopIds = (route.stops ?? [])
        .map((s) => String(s.id || '').trim())
        .filter((id) => id.length > 0);

      if (stopIds.length < 4) {
        skippedTooShort += 1;
        continue;
      }

      const validStops = await allStopsBelongToDestination(destinationId, stopIds);
      if (!validStops) {
        skippedInvalidStops += 1;
        continue;
      }

      const id = makeRouteId(destinationId, route.name, stopIds);
      const name = String(route.name || '经典路线').trim() || '经典路线';
      const description = `经典路线：${name}`;
      const estimatedTime = Math.max(30, stopIds.length * 20);
      const hotScore = 80;
      const season = null;

      const exists = await query<{ id: string }>('SELECT id FROM tour_routes WHERE id = ? LIMIT 1', [id]);
      if (exists.length > 0) {
        await execute(
          `UPDATE tour_routes
           SET destination_id=?, type=?, name=?, description=?, stops=?, estimated_time=?, season=?, hot_score=?
           WHERE id=?`,
          [
            destinationId,
            'classic',
            name,
            description,
            JSON.stringify(stopIds),
            estimatedTime,
            season,
            hotScore,
            id,
          ]
        );
        updated += 1;
      } else {
        await execute(
          `INSERT INTO tour_routes
           (id, destination_id, type, name, description, stops, estimated_time, season, hot_score)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            destinationId,
            'classic',
            name,
            description,
            JSON.stringify(stopIds),
            estimatedTime,
            season,
            hotScore,
          ]
        );
        created += 1;
      }
    }
  }

  const totalRows = await query<{ total: number }>('SELECT COUNT(*) AS total FROM tour_routes');
  const classicRows = await query<{ total: number }>('SELECT COUNT(*) AS total FROM tour_routes WHERE type = ?', ['classic']);

  console.log(
    JSON.stringify(
      {
        created,
        updated,
        skippedTooShort,
        skippedInvalidStops,
        tourRoutesTotal: Number(totalRows[0]?.total ?? 0),
        classicRoutesTotal: Number(classicRows[0]?.total ?? 0),
      },
      null,
      2
    )
  );
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
