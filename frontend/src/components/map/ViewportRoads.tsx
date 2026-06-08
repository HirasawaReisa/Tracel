import React, { useEffect, useMemo, useState } from 'react';
import { Polyline, useMap } from 'react-leaflet';
import { toGcj02Array } from '../../utils/coordTransform';
import { isHiddenBaseMapRoad } from '../../utils/junction';

/**
 * 可视范围道路过滤组件 —— 只渲染当前地图视口内的道路
 */
type PreparedRoad = {
  id: string;
  isBidirectional: boolean;
  congestionFactor: number;
  points: [number, number][];
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
};

const LOW_ZOOM_HIDE = 12;
const MID_ZOOM_MIN = 15;
const ROAD_RENDER_LIMIT_LOW = 700;
const ROAD_RENDER_LIMIT_HIGH = 1800;

const ViewportRoads: React.FC<{
  destinationId: string;
  roads: Array<{
    id: string;
    name?: string;
    destinationId: string;
    fromFacilityId: string;
    toFacilityId: string;
    congestionFactor: number;
    isBidirectional: boolean;
    polyline?: Array<{ lat: number; lng: number }>;
  }>;
  facilityMap: Map<string, { id: string; lat: number; lng: number }>;
}> = ({ destinationId, roads, facilityMap }) => {
  const map = useMap();
  const [viewportRoads, setViewportRoads] = useState<PreparedRoad[]>([]);

  const preparedRoads = useMemo(() => {
    const destRoads = roads.filter((r) => (
      r.destinationId === destinationId &&
      !r.id.startsWith('syn-') &&
      !isHiddenBaseMapRoad(r)
    ));
    const prepared: PreparedRoad[] = [];

    for (const road of destRoads) {
      const from = facilityMap.get(road.fromFacilityId);
      const to = facilityMap.get(road.toFacilityId);
      if (!from || !to) continue;

      const points =
        road.polyline && road.polyline.length > 0
          ? road.polyline.map((p) => toGcj02Array(p.lat, p.lng))
          : [toGcj02Array(from.lat, from.lng), toGcj02Array(to.lat, to.lng)];

      let minLat = Infinity;
      let maxLat = -Infinity;
      let minLng = Infinity;
      let maxLng = -Infinity;
      for (const p of points) {
        if (p[0] < minLat) minLat = p[0];
        if (p[0] > maxLat) maxLat = p[0];
        if (p[1] < minLng) minLng = p[1];
        if (p[1] > maxLng) maxLng = p[1];
      }

      prepared.push({
        id: road.id,
        isBidirectional: road.isBidirectional,
        congestionFactor: road.congestionFactor,
        points,
        minLat,
        maxLat,
        minLng,
        maxLng,
      });
    }

    return prepared;
  }, [roads, destinationId, facilityMap]);

  useEffect(() => {
    if (!map) return;

    let timer: ReturnType<typeof setTimeout> | null = null;

    const update = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const zoom = map.getZoom();
        if (zoom < LOW_ZOOM_HIDE) {
          setViewportRoads([]);
          return;
        }

        const b = map.getBounds();
        const south = b.getSouth();
        const north = b.getNorth();
        const west = b.getWest();
        const east = b.getEast();
        const latPad = (north - south) * 0.1;
        const lngPad = (east - west) * 0.1;
        const exSouth = south - latPad;
        const exNorth = north + latPad;
        const exWest = west - lngPad;
        const exEast = east + lngPad;

        const visible = preparedRoads.filter((road) => {
          if (road.maxLat < exSouth || road.minLat > exNorth) return false;
          if (road.maxLng < exWest || road.minLng > exEast) return false;
          return true;
        });

        const limit = zoom < MID_ZOOM_MIN ? ROAD_RENDER_LIMIT_LOW : ROAD_RENDER_LIMIT_HIGH;
        setViewportRoads(visible.length > limit ? visible.slice(0, limit) : visible);
      }, 80);
    };

    update();
    map.on('moveend', update);
    map.on('zoomend', update);
    return () => {
      if (timer) clearTimeout(timer);
      map.off('moveend', update);
      map.off('zoomend', update);
    };
  }, [map, preparedRoads]);

  return (
    <>
      {viewportRoads.map(road => {
        const positions = road.points;
        const safeCongestion = Math.min(1, Math.max(1e-3, road.congestionFactor ?? 1));
        const jamLevel = 1 - safeCongestion;
        const gray = Math.round(160 - jamLevel * 135); // jam high -> darker
        const roadColor = `rgb(${gray},${gray},${gray})`;
        return (
          <Polyline key={road.id} positions={positions}
            color={roadColor}
            weight={2.5} opacity={0.4} dashArray={road.isBidirectional ? '' : '6,4'} />
        );
      })}
    </>
  );
};

export default ViewportRoads;
