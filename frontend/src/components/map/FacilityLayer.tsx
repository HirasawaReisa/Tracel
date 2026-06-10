import React, { useEffect, useMemo, useState } from 'react';
import { CircleMarker, Tooltip, useMap } from 'react-leaflet';
import { toGcj02Array } from '../../utils/coordTransform';
import type { Facility } from '../../types';
import { isJunctionFacility } from '../../utils/junction';

interface ViewportState {
  zoom: number;
  south: number;
  west: number;
  north: number;
  east: number;
}

interface ClusterPoint {
  lat: number;
  lng: number;
  count: number;
  facilityId?: string;
}

function inBounds(p: [number, number], view: ViewportState): boolean {
  return p[0] >= view.south && p[0] <= view.north && p[1] >= view.west && p[1] <= view.east;
}

function expandBounds(view: ViewportState, factor = 0.18): ViewportState {
  const latPad = (view.north - view.south) * factor;
  const lngPad = (view.east - view.west) * factor;
  return {
    zoom: view.zoom,
    south: view.south - latPad,
    west: view.west - lngPad,
    north: view.north + latPad,
    east: view.east + lngPad,
  };
}

function clusterCellSize(zoom: number): number {
  if (zoom <= 11) return 0.05;
  if (zoom <= 12) return 0.03;
  if (zoom <= 13) return 0.018;
  if (zoom <= 14) return 0.01;
  if (zoom <= 15) return 0.006;
  return 0.0035;
}

const MAX_VISIBLE_FACILITIES = 1400;

const FacilityLayer: React.FC<{
  facilities: Facility[];
  selectedFacilityId: string | null;
  highlightedFacilityIds?: string[];
  onFacilityClick: (id: string) => void;
}> = ({ facilities, selectedFacilityId, highlightedFacilityIds = [], onFacilityClick }) => {
  const map = useMap();
  const [view, setView] = useState<ViewportState>(() => {
    const b = map.getBounds();
    return {
      zoom: map.getZoom(),
      south: b.getSouth(),
      west: b.getWest(),
      north: b.getNorth(),
      east: b.getEast(),
    };
  });

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;

    const update = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const b = map.getBounds();
        setView({
          zoom: map.getZoom(),
          south: b.getSouth(),
          west: b.getWest(),
          north: b.getNorth(),
          east: b.getEast(),
        });
      }, 90);
    };

    map.on('moveend', update);
    map.on('zoomend', update);

    return () => {
      if (timer) clearTimeout(timer);
      map.off('moveend', update);
      map.off('zoomend', update);
    };
  }, [map]);

  const convertedFacilities = useMemo(
    () =>
      facilities
        .filter((f) => !isJunctionFacility(f))
        .map((f) => ({
          ...f,
          gcj: toGcj02Array(f.lat, f.lng),
          hot: f.hotScore ?? 0,
        })),
    [facilities]
  );

  const expandedView = useMemo(() => expandBounds(view), [view]);

  const inViewport = useMemo(
    () => convertedFacilities.filter((f) => inBounds(f.gcj, expandedView)),
    [convertedFacilities, expandedView]
  );

  const clusters = useMemo(() => {
    if (view.zoom >= 16) return null;
    const size = clusterCellSize(view.zoom);
    const clusterMap = new Map<string, { latSum: number; lngSum: number; count: number; singleId?: string }>();

    for (const f of inViewport) {
      const gx = Math.floor(f.gcj[0] / size);
      const gy = Math.floor(f.gcj[1] / size);
      const key = `${gx}:${gy}`;
      const current = clusterMap.get(key);
      if (!current) {
        clusterMap.set(key, { latSum: f.gcj[0], lngSum: f.gcj[1], count: 1, singleId: f.id });
      } else {
        current.latSum += f.gcj[0];
        current.lngSum += f.gcj[1];
        current.count += 1;
        if (current.singleId && current.singleId !== f.id) current.singleId = undefined;
      }
    }

    const result: ClusterPoint[] = [];
    for (const c of clusterMap.values()) {
      result.push({
        lat: c.latSum / c.count,
        lng: c.lngSum / c.count,
        count: c.count,
        facilityId: c.count === 1 ? c.singleId : undefined,
      });
    }
    return result;
  }, [inViewport, view.zoom]);

  const visibleFacilities = useMemo(() => {
    if (view.zoom < 16) return null;
    if (inViewport.length <= MAX_VISIBLE_FACILITIES) return inViewport;
    return [...inViewport].sort((a, b) => b.hot - a.hot).slice(0, MAX_VISIBLE_FACILITIES);
  }, [inViewport, view.zoom]);
  const highlightedSet = useMemo(() => new Set(highlightedFacilityIds), [highlightedFacilityIds]);

  if (view.zoom < 16 && clusters) {
    return (
      <>
        {clusters.map((c, idx) => {
          const radius = c.count === 1 ? 5 : c.count < 8 ? 8 : c.count < 20 ? 11 : 14;
          return (
            <CircleMarker
              key={`cluster-${idx}`}
              center={[c.lat, c.lng]}
              radius={radius}
              pathOptions={{
                color: c.count === 1
                  ? (c.facilityId && highlightedSet.has(c.facilityId) ? '#16a34a' : '#8b5cf6')
                  : '#2563eb',
                fillColor: c.count === 1
                  ? (c.facilityId && highlightedSet.has(c.facilityId) ? '#4ade80' : '#a78bfa')
                  : '#60a5fa',
                fillOpacity: 0.84,
                weight: 1.5,
              }}
              eventHandlers={{
                click: () => {
                  if (c.count === 1 && c.facilityId) {
                    onFacilityClick(c.facilityId);
                  } else {
                    map.setView([c.lat, c.lng], Math.min(map.getZoom() + 2, 18), { animate: true });
                  }
                },
              }}
            >
              {c.count > 1 && (
                <Tooltip permanent direction="center" className="pointer-events-none">
                  <span className="text-[11px] font-bold text-slate-900">{c.count}</span>
                </Tooltip>
              )}
            </CircleMarker>
          );
        })}
      </>
    );
  }

  if (!visibleFacilities) return null;

  return (
    <>
      {visibleFacilities.map((fac) => {
        const selected = selectedFacilityId === fac.id;
        const highlighted = highlightedSet.has(fac.id);
        return (
          <CircleMarker
            key={fac.id}
            center={fac.gcj}
            radius={selected ? 8 : highlighted ? 7 : 5}
            pathOptions={{
              color: selected ? '#0ea5e9' : highlighted ? '#16a34a' : '#7c3aed',
              fillColor: selected ? '#38bdf8' : highlighted ? '#4ade80' : '#a78bfa',
              fillOpacity: selected ? 0.92 : highlighted ? 0.9 : 0.82,
              weight: selected ? 2.5 : highlighted ? 2.2 : 1.5,
            }}
            eventHandlers={{ click: () => onFacilityClick(fac.id) }}
          />
        );
      })}
    </>
  );
};

export default FacilityLayer;
