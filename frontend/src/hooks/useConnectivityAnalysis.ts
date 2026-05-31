import { useMemo } from 'react';
import type { Facility, Road } from '../types';

interface ConnectivityResult {
  total: number;
  connected: number;
  isolated: Facility[];
}

/**
 * 分析指定目的地的道路网络连通性
 * 使用 BFS 从第一个有道路的节点出发，检查所有设施是否可达
 */
export function useConnectivityAnalysis(
  selectedDestId: string,
  facilities: Facility[],
  roads: Road[]
): ConnectivityResult | null {
  return useMemo(() => {
    if (!selectedDestId || facilities.length === 0 || roads.length === 0) return null;

    const adj = new Map<string, Set<string>>();
    for (const f of facilities) adj.set(f.id, new Set());

    for (const road of roads) {
      if (!adj.has(road.fromFacilityId) || !adj.has(road.toFacilityId)) continue;
      adj.get(road.fromFacilityId)!.add(road.toFacilityId);
      if (road.isBidirectional) adj.get(road.toFacilityId)!.add(road.fromFacilityId);
    }

    // BFS
    const visited = new Set<string>();
    const startNode = roads.find(r => adj.has(r.fromFacilityId))?.fromFacilityId;
    if (!startNode) return { total: facilities.length, connected: 0, isolated: facilities };
    const queue = [startNode];
    visited.add(startNode);

    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const neighbor of adj.get(current) || []) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          queue.push(neighbor);
        }
      }
    }

    const connectedIds = new Set(visited);
    const isolated = facilities.filter(f => !connectedIds.has(f.id));

    return { total: facilities.length, connected: connectedIds.size, isolated };
  }, [selectedDestId, facilities, roads]);
}
