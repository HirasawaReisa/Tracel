import React, { useEffect, useState } from 'react';
import { Polyline, useMap } from 'react-leaflet';
import { toGcj02Array } from '../../utils/coordTransform';

/**
 * 可视范围道路过滤组件 —— 只渲染当前地图视口内的道路
 */
const ViewportRoads: React.FC<{
  destinationId: string;
  roads: Array<{
    id: string;
    destinationId: string;
    fromFacilityId: string;
    toFacilityId: string;
    isBidirectional: boolean;
    polyline?: Array<{ lat: number; lng: number }>;
  }>;
  facilityMap: Map<string, { id: string; lat: number; lng: number }>;
}> = ({ destinationId, roads, facilityMap }) => {
  const map = useMap();
  const [viewportRoads, setViewportRoads] = useState(roads.filter(r => r.destinationId === destinationId));

  useEffect(() => {
    if (!map) return;
    const update = () => {
      const bounds = map.getBounds();
      const destRoads = roads.filter(r => r.destinationId === destinationId);
      const visible = destRoads.filter(road => {
        const from = facilityMap.get(road.fromFacilityId);
        const to = facilityMap.get(road.toFacilityId);
        if (!from || !to) return false;
        const pts = road.polyline && road.polyline.length > 0
          ? [road.polyline[0], road.polyline[road.polyline.length - 1]]
          : [from, to];
        for (const p of pts) {
          const gcj = toGcj02Array(p.lat, p.lng);
          if (bounds.contains(gcj)) return true;
        }
        if (road.polyline && road.polyline.length > 2) {
          const mid = road.polyline[Math.floor(road.polyline.length / 2)];
          const gcjMid = toGcj02Array(mid.lat, mid.lng);
          if (bounds.contains(gcjMid)) return true;
        }
        return false;
      });
      setViewportRoads(visible);
    };

    update();
    map.on('moveend', update);
    map.on('zoomend', update);
    return () => {
      map.off('moveend', update);
      map.off('zoomend', update);
    };
  }, [map, destinationId, roads, facilityMap]);

  return (
    <>
      {viewportRoads.map(road => {
        const from = facilityMap.get(road.fromFacilityId);
        const to = facilityMap.get(road.toFacilityId);
        if (!from || !to) return null;
        const positions: [number, number][] = road.polyline && road.polyline.length > 0
          ? road.polyline.map(p => toGcj02Array(p.lat, p.lng))
          : [toGcj02Array(from.lat, from.lng), toGcj02Array(to.lat, to.lng)];
        return (
          <Polyline key={road.id} positions={positions}
            color={road.isBidirectional ? '#94a3b8' : '#f97316'}
            weight={2.5} opacity={0.4} dashArray={road.isBidirectional ? '' : '6,4'} />
        );
      })}
    </>
  );
};

export default ViewportRoads;
