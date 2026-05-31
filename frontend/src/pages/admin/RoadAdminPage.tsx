import React, { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { useAdminStore } from '@/store';
import { usePreloadMapData } from '../../hooks/usePreloadMapData';
import { simpleDistance } from '../../utils/algorithms';
import { gcj02ToWgs84, toGcj02Array } from '../../utils/coordTransform';
import type { Facility, Road, RoadTransportType } from '../../types';
import { selectNavigationGate } from '../../services/routeService';
import ViewportRoads from '../../components/map/ViewportRoads';
import FacilityLayer from '../../components/map/FacilityLayer';

const EXTRA_TRANSPORT_OPTIONS: { value: Exclude<RoadTransportType, 'walk'>; label: string }[] = [
  { value: 'bicycle', label: '自行车' },
  { value: 'shuttle', label: '电瓶车' },
];

const DELETE_ROAD_THRESHOLD_METERS = 25;
const DELETE_PREFILTER_MULTIPLIER = 4;
const ROAD_ATTACH_THRESHOLD_METERS = 1;

const startIcon = L.divIcon({
  html: '<div style="width:30px;height:30px;border-radius:50%;background:#22c55e;border:3px solid white;box-shadow:0 2px 10px rgba(34,197,94,0.5);display:flex;align-items:center;justify-content:center;color:white;font-size:13px;font-weight:700;">A</div>',
  className: '',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

const endIcon = L.divIcon({
  html: '<div style="width:30px;height:30px;border-radius:50%;background:#ef4444;border:3px solid white;box-shadow:0 2px 10px rgba(239,68,68,0.5);display:flex;align-items:center;justify-content:center;color:white;font-size:13px;font-weight:700;">B</div>',
  className: '',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

const waypointIcon = L.divIcon({
  html: '<div style="width:12px;height:12px;border-radius:50%;background:#f59e0b;border:2px solid white;box-shadow:0 1px 5px rgba(0,0,0,0.25);"></div>',
  className: '',
  iconSize: [12, 12],
  iconAnchor: [6, 6],
});

const nearestGateIcon = L.divIcon({
  html: '<div style="width:28px;height:28px;border-radius:50%;background:#f97316;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;color:white;">G</div>',
  className: '',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

type EditorMode = 'draw' | 'delete';

type PreparedRoadItem = {
  road: Road;
  points: Array<{ lat: number; lng: number }>;
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
};

function calcPolylineLength(points: Array<{ lat: number; lng: number }>): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += simpleDistance(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng);
  }
  return total;
}

function getRoadPoints(road: {
  polyline?: Array<{ lat: number; lng: number }>;
}, from: Facility, to: Facility): Array<{ lat: number; lng: number }> {
  if (road.polyline && road.polyline.length > 1) return road.polyline;
  return [{ lat: from.lat, lng: from.lng }, { lat: to.lat, lng: to.lng }];
}

function minDistanceToRoadMeters(clickLat: number, clickLng: number, points: Array<{ lat: number; lng: number }>): number {
  if (points.length === 0) return Infinity;
  if (points.length === 1) {
    return simpleDistance(clickLat, clickLng, points[0].lat, points[0].lng);
  }

  const pointToSegmentDistanceMeters = (
    pLat: number,
    pLng: number,
    aLat: number,
    aLng: number,
    bLat: number,
    bLng: number
  ): number => {
    const latScale = 110540;
    const lngScale = 111320 * Math.cos((pLat * Math.PI) / 180);

    const ax = (aLng - pLng) * lngScale;
    const ay = (aLat - pLat) * latScale;
    const bx = (bLng - pLng) * lngScale;
    const by = (bLat - pLat) * latScale;
    const abx = bx - ax;
    const aby = by - ay;
    const denom = abx * abx + aby * aby;

    if (denom <= 1e-12) {
      return Math.sqrt(ax * ax + ay * ay);
    }

    const tRaw = ((-ax) * abx + (-ay) * aby) / denom;
    const t = Math.max(0, Math.min(1, tRaw));
    const cx = ax + t * abx;
    const cy = ay + t * aby;
    return Math.sqrt(cx * cx + cy * cy);
  };

  let minDist = Infinity;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const d = pointToSegmentDistanceMeters(clickLat, clickLng, a.lat, a.lng, b.lat, b.lng);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

function metersToLatDelta(meters: number): number {
  return meters / 111000;
}

function metersToLngDelta(meters: number, lat: number): number {
  const cos = Math.cos((lat * Math.PI) / 180);
  if (Math.abs(cos) < 1e-6) return meters / 111000;
  return meters / (111000 * cos);
}

function nearestPointOnRoadToPoint(
  clickLat: number,
  clickLng: number,
  points: Array<{ lat: number; lng: number }>
): { point: { lat: number; lng: number }; distance: number } | null {
  if (points.length === 0) return null;
  if (points.length === 1) {
    return {
      point: { lat: points[0].lat, lng: points[0].lng },
      distance: simpleDistance(clickLat, clickLng, points[0].lat, points[0].lng),
    };
  }

  const latScale = 110540;
  const lngScale = 111320 * Math.cos((clickLat * Math.PI) / 180);
  const safeLngScale = Math.abs(lngScale) < 1e-6 ? 111000 : lngScale;

  let best: { point: { lat: number; lng: number }; distance: number } | null = null;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];

    const ax = (a.lng - clickLng) * safeLngScale;
    const ay = (a.lat - clickLat) * latScale;
    const bx = (b.lng - clickLng) * safeLngScale;
    const by = (b.lat - clickLat) * latScale;
    const abx = bx - ax;
    const aby = by - ay;
    const denom = abx * abx + aby * aby;

    let t = 0;
    if (denom > 1e-12) {
      const tRaw = ((-ax) * abx + (-ay) * aby) / denom;
      t = Math.max(0, Math.min(1, tRaw));
    }
    const cx = ax + t * abx;
    const cy = ay + t * aby;
    const distance = Math.sqrt(cx * cx + cy * cy);
    const snapped = {
      lat: clickLat + cy / latScale,
      lng: clickLng + cx / safeLngScale,
    };

    if (!best || distance < best.distance) {
      best = { point: snapped, distance };
    }
  }
  return best;
}

const MapFlyTo: React.FC<{ center: [number, number]; zoom: number }> = ({ center, zoom }) => {
  const map = useMap();
  const [lat, lng] = center;
  useEffect(() => {
    map.setView(toGcj02Array(lat, lng), zoom, { animate: true });
  }, [map, lat, lng, zoom]);
  return null;
};

const MapClickHandler: React.FC<{ onClickMap: (lat: number, lng: number) => void }> = ({ onClickMap }) => {
  useMapEvents({
    click(e) {
      const [wgsLat, wgsLng] = gcj02ToWgs84(e.latlng.lat, e.latlng.lng);
      onClickMap(wgsLat, wgsLng);
    },
  });
  return null;
};

const DestinationPickerButtons = React.memo(function DestinationPickerButtons({
  destinations,
  selectedDestId,
  roadCountByDestination,
  onSelect,
}: {
  destinations: Array<{ id: string; name: string; type: string }>;
  selectedDestId: string;
  roadCountByDestination: Map<string, number>;
  onSelect: (destId: string) => void;
}) {
  const ROW_HEIGHT = 38;
  const VISIBLE_HEIGHT = 208;
  const OVERSCAN = 8;
  const [scrollTop, setScrollTop] = useState(0);
  const total = destinations.length;
  const startIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const visibleCount = Math.ceil(VISIBLE_HEIGHT / ROW_HEIGHT) + OVERSCAN * 2;
  const endIndex = Math.min(total, startIndex + visibleCount);
  const topSpacer = startIndex * ROW_HEIGHT;
  const bottomSpacer = Math.max(0, (total - endIndex) * ROW_HEIGHT);
  const visibleItems = destinations.slice(startIndex, endIndex);

  return (
    <div className="h-52 overflow-y-auto pr-1" onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}>
      <div style={{ height: topSpacer }} />
      <div className="space-y-2">
        {visibleItems.map((dest) => (
          <button
            key={dest.id}
            onClick={() => onSelect(dest.id)}
            className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer border ${
              selectedDestId === dest.id
                ? dest.type === 'scenic'
                  ? 'bg-gradient-to-r from-sky-500 to-sky-400 text-white border-sky-500 shadow-md'
                  : 'bg-gradient-to-r from-violet-500 to-violet-400 text-white border-violet-500 shadow-md'
                : 'bg-white/60 text-sky-700 border-sky-100 hover:bg-sky-50'
            }`}
          >
            {dest.name}
            <span className="ml-1 opacity-60">
              ({roadCountByDestination.get(dest.id) ?? 0}条路)
            </span>
          </button>
        ))}
      </div>
      <div style={{ height: bottomSpacer }} />
    </div>
  );
});

const MapCanvasPanel = React.memo(function MapCanvasPanel({
  mode,
  mapCenter,
  mapZoom,
  onMapClick,
  selectedDestId,
  destRoads,
  facilityMap,
  destFacilities,
  selectedFacilityId,
  onFacilityNodeClick,
  fromFacility,
  toFacility,
  nearestGate,
  waypoints,
  draftPolylinePositions,
  isContentLoading,
}: {
  mode: EditorMode;
  mapCenter: [number, number];
  mapZoom: number;
  onMapClick: (lat: number, lng: number) => void;
  selectedDestId: string;
  destRoads: Road[];
  facilityMap: Map<string, Facility>;
  destFacilities: Facility[];
  selectedFacilityId: string | null;
  onFacilityNodeClick: (facilityId: string) => void;
  fromFacility: Facility | null;
  toFacility: Facility | null;
  nearestGate: Facility | null;
  waypoints: Array<{ lat: number; lng: number }>;
  draftPolylinePositions: [number, number][];
  isContentLoading: boolean;
}) {
  return (
    <div className="relative h-[680px]">
      <MapContainer
        center={mapCenter}
        zoom={mapZoom}
        maxZoom={22}
        className={`w-full h-full ${mode === 'draw' ? 'road-map-draw-cursor' : ''}`}
        zoomControl={false}
        preferCanvas={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}"
          subdomains="1234"
          maxNativeZoom={18}
          maxZoom={22}
        />
        <MapFlyTo center={mapCenter} zoom={mapZoom} />
        <MapClickHandler onClickMap={onMapClick} />

        <ViewportRoads destinationId={selectedDestId} roads={destRoads} facilityMap={facilityMap} />
        <FacilityLayer
          facilities={destFacilities}
          selectedFacilityId={selectedFacilityId}
          onFacilityClick={onFacilityNodeClick}
        />

        {fromFacility && (
          <Marker
            position={toGcj02Array(fromFacility.lat, fromFacility.lng)}
            icon={startIcon}
            eventHandlers={{
              click: () => {
                onFacilityNodeClick(fromFacility.id);
              },
            }}
          >
            <Popup>
              <div className="text-sm font-semibold text-sky-900">{fromFacility.name}</div>
              <div className="text-xs text-sky-500">起点 A</div>
            </Popup>
          </Marker>
        )}

        {toFacility && (
          <Marker
            position={toGcj02Array(toFacility.lat, toFacility.lng)}
            icon={endIcon}
            eventHandlers={{
              click: () => {
                onFacilityNodeClick(toFacility.id);
              },
            }}
          >
            <Popup>
              <div className="text-sm font-semibold text-sky-900">{toFacility.name}</div>
              <div className="text-xs text-sky-500">终点 B</div>
            </Popup>
          </Marker>
        )}

        {nearestGate && (
          <Marker
            position={toGcj02Array(nearestGate.lat, nearestGate.lng)}
            icon={nearestGateIcon}
            eventHandlers={{
              click: () => {
                onFacilityNodeClick(nearestGate.id);
              },
            }}
          >
            <Popup>
              <div className="text-sm font-semibold text-sky-900">{nearestGate.name}</div>
              <div className="text-xs text-sky-500">导航最近大门 G（可作为A/B点）</div>
            </Popup>
          </Marker>
        )}

        {mode === 'draw' && waypoints.map((wp, index) => (
          <Marker key={`wp-${index}`} position={toGcj02Array(wp.lat, wp.lng)} icon={waypointIcon} />
        ))}

        {mode === 'draw' && draftPolylinePositions.length > 1 && (
          <Polyline positions={draftPolylinePositions} color="#0ea5e9" weight={5} opacity={0.95} />
        )}
      </MapContainer>

      {isContentLoading && (
        <div className="absolute inset-0 z-[500] bg-white/45 backdrop-blur-[1px] flex items-center justify-center pointer-events-auto">
          <div className="px-4 py-2 rounded-xl bg-white/90 border border-sky-100 text-xs text-sky-600 shadow-sm flex items-center gap-2">
            <div className="w-4 h-4 border-2 border-sky-200 border-t-sky-500 rounded-full animate-spin" />
            正在加载地图数据...
          </div>
        </div>
      )}
    </div>
  );
}, (prev, next) => (
  prev.mode === next.mode &&
  prev.mapCenter[0] === next.mapCenter[0] &&
  prev.mapCenter[1] === next.mapCenter[1] &&
  prev.mapZoom === next.mapZoom &&
  prev.onMapClick === next.onMapClick &&
  prev.selectedDestId === next.selectedDestId &&
  prev.destRoads === next.destRoads &&
  prev.facilityMap === next.facilityMap &&
  prev.destFacilities === next.destFacilities &&
  prev.selectedFacilityId === next.selectedFacilityId &&
  prev.onFacilityNodeClick === next.onFacilityNodeClick &&
  prev.fromFacility === next.fromFacility &&
  prev.toFacility === next.toFacility &&
  prev.nearestGate === next.nearestGate &&
  prev.waypoints === next.waypoints &&
  prev.draftPolylinePositions === next.draftPolylinePositions &&
  prev.isContentLoading === next.isContentLoading
));

export default function RoadAdminPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { adminDestinations, adminFacilities, adminRoads, loading: baseLoading, addRoad, updateRoad, deleteRoad } = useAdminStore();
  const initialDestFromQuery = searchParams.get('dest') ?? '';

  const [selectedDestId, setSelectedDestId] = useState(initialDestFromQuery);
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [roadName, setRoadName] = useState('');
  const [newRoadCongestion, setNewRoadCongestion] = useState('0.85');
  const [roadCongestionDrafts, setRoadCongestionDrafts] = useState<Record<string, string>>({});
  const [extraTransportTypes, setExtraTransportTypes] = useState<Array<Exclude<RoadTransportType, 'walk'>>>([]);
  const [isBidirectional, setIsBidirectional] = useState(true);
  const [mode, setMode] = useState<EditorMode>('draw');
  const [isConnected, setIsConnected] = useState(false);
  const [isConnectedToB, setIsConnectedToB] = useState(false);
  const [waypoints, setWaypoints] = useState<Array<{ lat: number; lng: number }>>([]);
  const [destPickerOpen, setDestPickerOpen] = useState(false);
  const [isSwitchingDestination, startDestinationTransition] = useTransition();
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const destPickerLayerRef = useRef<HTMLDivElement | null>(null);

  const loading = usePreloadMapData(selectedDestId || undefined);
  const isContentLoading = Boolean(selectedDestId) && loading;

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const [gcjLat, gcjLng] = toGcj02Array(pos.coords.latitude, pos.coords.longitude);
        setUserLocation({ lat: gcjLat, lng: gcjLng });
      },
      () => {
        setUserLocation(null);
      }
    );
  }, []);

  useEffect(() => {
    if (!destPickerOpen) return;
    const onDocPointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (destPickerLayerRef.current && destPickerLayerRef.current.contains(target)) return;
      setDestPickerOpen(false);
    };
    document.addEventListener('mousedown', onDocPointerDown);
    return () => {
      document.removeEventListener('mousedown', onDocPointerDown);
    };
  }, [destPickerOpen]);

  const selectedDestination = useMemo(
    () => adminDestinations.find((d) => d.id === selectedDestId) ?? null,
    [adminDestinations, selectedDestId]
  );

  const facilitiesByDestination = useMemo(() => {
    const grouped = new Map<string, Facility[]>();
    for (const f of adminFacilities) {
      const list = grouped.get(f.destinationId);
      if (list) list.push(f);
      else grouped.set(f.destinationId, [f]);
    }
    return grouped;
  }, [adminFacilities]);

  const roadsByDestination = useMemo(() => {
    const grouped = new Map<string, typeof adminRoads>();
    for (const r of adminRoads) {
      const list = grouped.get(r.destinationId);
      if (list) list.push(r);
      else grouped.set(r.destinationId, [r]);
    }
    return grouped;
  }, [adminRoads]);

  const destFacilities = useMemo(() => {
    if (!selectedDestId) return [];
    const facilities = facilitiesByDestination.get(selectedDestId) ?? [];
    return [...facilities]
      .sort((a, b) => {
        const aIsGate = a.is_gate ? 0 : 1;
        const bIsGate = b.is_gate ? 0 : 1;
        return aIsGate - bIsGate || a.name.localeCompare(b.name);
      });
  }, [selectedDestId, facilitiesByDestination]);

  const destRoads = useMemo(() => {
    if (!selectedDestId) return [];
    return roadsByDestination.get(selectedDestId) ?? [];
  }, [selectedDestId, roadsByDestination]);

  const roadCountByDestination = useMemo(() => {
    const counts = new Map<string, number>();
    for (const [destId, roads] of roadsByDestination.entries()) {
      counts.set(destId, roads.length);
    }
    return counts;
  }, [roadsByDestination]);

  const facilityMap = useMemo(() => {
    const map = new Map<string, Facility>();
    for (const fac of destFacilities) map.set(fac.id, fac);
    return map;
  }, [destFacilities]);

  const fromFacility = useMemo(() => destFacilities.find((f) => f.id === fromId) ?? null, [destFacilities, fromId]);
  const toFacility = useMemo(() => destFacilities.find((f) => f.id === toId) ?? null, [destFacilities, toId]);
  const nearestGate = useMemo(() => {
    if (!selectedDestId || destFacilities.length === 0) return null;
    const origin = userLocation ?? selectedDestination?.location;
    if (!origin) return null;
    return selectNavigationGate(selectedDestId, origin.lat, origin.lng, destFacilities);
  }, [selectedDestId, destFacilities, userLocation, selectedDestination]);

  const fullPolyline = useMemo(() => {
    const points: Array<{ lat: number; lng: number }> = [];
    if (fromFacility) points.push({ lat: fromFacility.lat, lng: fromFacility.lng });
    points.push(...waypoints);
    if (isConnected && isConnectedToB && toFacility) points.push({ lat: toFacility.lat, lng: toFacility.lng });
    return points;
  }, [fromFacility, toFacility, waypoints, isConnected, isConnectedToB]);

  const draftDistance = useMemo(() => calcPolylineLength(fullPolyline), [fullPolyline]);

  const draftPolylinePositions = useMemo(
    () => fullPolyline.map((p) => toGcj02Array(p.lat, p.lng)),
    [fullPolyline]
  );

  const mapCenter = useMemo<[number, number]>(() => {
    if (fromFacility && toFacility) {
      return [
        (fromFacility.lat + toFacility.lat) / 2,
        (fromFacility.lng + toFacility.lng) / 2,
      ];
    }
    if (selectedDestination) {
      return [selectedDestination.location.lat, selectedDestination.location.lng];
    }
    return [39.9163, 116.3972];
  }, [selectedDestination, fromFacility, toFacility]);

  const mapZoom = useMemo(() => {
    if (fromFacility && toFacility) {
      const dist = simpleDistance(fromFacility.lat, fromFacility.lng, toFacility.lat, toFacility.lng);
      if (dist < 250) return 18;
      if (dist < 1000) return 17;
      return 16;
    }
    if (selectedDestination) return 16;
    return 13;
  }, [selectedDestination, fromFacility, toFacility]);

  const getFacilityName = useCallback((id: string) => {
    const fac = adminFacilities.find((f) => f.id === id);
    return fac ? fac.name : id;
  }, [adminFacilities]);

  const isGate = useCallback((id: string) => Boolean(adminFacilities.find((f) => f.id === id)?.is_gate), [adminFacilities]);

  const resetDraft = useCallback(() => {
    setWaypoints([]);
    setIsConnected(false);
    setIsConnectedToB(false);
  }, []);

  useEffect(() => {
    const next: Record<string, string> = {};
    for (const road of destRoads) {
      next[road.id] = roadCongestionDrafts[road.id] ?? String(road.congestionFactor ?? 1);
    }
    setRoadCongestionDrafts(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDestId, destRoads]);

  const canDraw = Boolean(selectedDestId && fromFacility && toFacility && fromId !== toId);

  const canReachToFacilitySet = useMemo(() => {
    if (!toId) return new Set<string>();
    const reverseAdj = new Map<string, string[]>();
    const push = (from: string, to: string) => {
      const list = reverseAdj.get(from);
      if (list) list.push(to);
      else reverseAdj.set(from, [to]);
    };

    for (const road of destRoads) {
      // reverse edge: to -> from
      push(road.toFacilityId, road.fromFacilityId);
      if (road.isBidirectional) {
        // reverse edge of to->from is from -> to
        push(road.fromFacilityId, road.toFacilityId);
      }
    }

    const reachable = new Set<string>([toId]);
    const queue: string[] = [toId];
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      const prevs = reverseAdj.get(cur) ?? [];
      for (const p of prevs) {
        if (reachable.has(p)) continue;
        reachable.add(p);
        queue.push(p);
      }
    }
    return reachable;
  }, [destRoads, toId]);

  const preparedRoadsForDelete = useMemo<PreparedRoadItem[]>(() => {
    return destRoads
      .map((road) => {
        const from = facilityMap.get(road.fromFacilityId);
        const to = facilityMap.get(road.toFacilityId);
        if (!from || !to) return null;
        const points = getRoadPoints(road, from, to);
        let minLat = Infinity;
        let maxLat = -Infinity;
        let minLng = Infinity;
        let maxLng = -Infinity;
        for (const p of points) {
          if (p.lat < minLat) minLat = p.lat;
          if (p.lat > maxLat) maxLat = p.lat;
          if (p.lng < minLng) minLng = p.lng;
          if (p.lng > maxLng) maxLng = p.lng;
        }
        return { road, points, minLat, maxLat, minLng, maxLng };
      })
      .filter((x): x is {
        road: typeof destRoads[number];
        points: Array<{ lat: number; lng: number }>;
        minLat: number;
        maxLat: number;
        minLng: number;
        maxLng: number;
      } => Boolean(x));
  }, [destRoads, facilityMap]);

  const effectiveConnected = isConnected;

  const findReachableRoadSnapTarget = useCallback((point: { lat: number; lng: number }) => {
    const latPad = metersToLatDelta(ROAD_ATTACH_THRESHOLD_METERS);
    const lngPad = metersToLngDelta(ROAD_ATTACH_THRESHOLD_METERS, point.lat);

    const best = preparedRoadsForDelete
      .filter((r) => {
        if (!canReachToFacilitySet.has(r.road.fromFacilityId) && !canReachToFacilitySet.has(r.road.toFacilityId)) {
          return false;
        }
        const bboxDisjoint =
          r.maxLat < point.lat - latPad ||
          r.minLat > point.lat + latPad ||
          r.maxLng < point.lng - lngPad ||
          r.minLng > point.lng + lngPad;
        return !bboxDisjoint;
      })
      .map((r) => {
        const snapped = nearestPointOnRoadToPoint(point.lat, point.lng, r.points);
        if (!snapped) return null;
        return { snappedPoint: snapped.point, distance: snapped.distance };
      })
      .filter((x): x is { snappedPoint: { lat: number; lng: number }; distance: number } => Boolean(x))
      .sort((a, b) => a.distance - b.distance)[0];

    if (!best || best.distance > ROAD_ATTACH_THRESHOLD_METERS) return null;
    return best;
  }, [preparedRoadsForDelete, canReachToFacilitySet]);

  const handleFacilityNodeClick = useCallback((facilityId: string) => {
    if (loading) return;
    if (mode !== 'draw') return;
    if (!fromId) {
      setFromId(facilityId);
      resetDraft();
      return;
    }
    if (!toId && facilityId !== fromId) {
      setToId(facilityId);
      resetDraft();
      return;
    }
    // A/B 均已选中后，点击终点 B 视为手动完成连接
    if (canDraw && facilityId === toId) {
      setIsConnected(true);
      setIsConnectedToB(true);
    }
  }, [loading, mode, fromId, toId, canDraw, resetDraft]);

  const handleMapClick = useCallback(async (lat: number, lng: number) => {
    if (loading) return;
    if (!selectedDestId) return;

    if (mode === 'delete') {
      if (preparedRoadsForDelete.length === 0) return;

      const prefilterMeters = DELETE_ROAD_THRESHOLD_METERS * DELETE_PREFILTER_MULTIPLIER;
      const latDelta = metersToLatDelta(prefilterMeters);
      const lngDelta = metersToLngDelta(prefilterMeters, lat);

      const nearest = preparedRoadsForDelete
        .filter((r) => !(r.maxLat < lat - latDelta || r.minLat > lat + latDelta || r.maxLng < lng - lngDelta || r.minLng > lng + lngDelta))
        .map((r) => ({ road: r.road, minDist: minDistanceToRoadMeters(lat, lng, r.points) }))
        .sort((a, b) => a.minDist - b.minDist)[0];

      if (!nearest || nearest.minDist > DELETE_ROAD_THRESHOLD_METERS) return;
      if (window.confirm(`删除道路「${nearest.road.name}」？`)) {
        await deleteRoad(nearest.road.id);
      }
      return;
    }

    if (!canDraw || mode !== 'draw' || !toFacility || !fromFacility) return;

    const distToStart = simpleDistance(lat, lng, fromFacility.lat, fromFacility.lng);
    if (distToStart <= 12) return;

    const distToEnd = simpleDistance(lat, lng, toFacility.lat, toFacility.lng);
    if (distToEnd <= ROAD_ATTACH_THRESHOLD_METERS) {
      setIsConnected(true);
      setIsConnectedToB(true);
      return;
    }

    const snap = findReachableRoadSnapTarget({ lat, lng });
    if (snap) {
      setWaypoints((prev) => [...prev, snap.snappedPoint]);
      setIsConnected(true);
      setIsConnectedToB(false);
      return;
    }

    setWaypoints((prev) => [...prev, { lat, lng }]);
  }, [
    loading,
    selectedDestId,
    mode,
    preparedRoadsForDelete,
    canDraw,
    toFacility,
    fromFacility,
    findReachableRoadSnapTarget,
    deleteRoad,
  ]);

  const handleMapClickSync = useCallback((lat: number, lng: number) => {
    void handleMapClick(lat, lng);
  }, [handleMapClick]);

  const handleUndo = () => {
    if (isConnected) {
      setIsConnected(false);
      setIsConnectedToB(false);
      return;
    }
    setWaypoints((prev) => prev.slice(0, -1));
  };

  const toggleExtraTransport = (t: Exclude<RoadTransportType, 'walk'>) => {
    setExtraTransportTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const handleDestinationSelect = useCallback((destId: string) => {
    startDestinationTransition(() => {
      setSelectedDestId(destId);
      setFromId('');
      setToId('');
      setRoadName('');
      resetDraft();
      setMode('draw');
      setDestPickerOpen(false);
    });
  }, [resetDraft, startDestinationTransition]);

  const handleAddRoad = async () => {
    if (!selectedDestId || !fromId || !toId) {
      window.alert('请先选择目的地、起点和终点');
      return;
    }
    if (fromId === toId) {
      window.alert('起点和终点不能相同');
      return;
    }
    if (!effectiveConnected) {
      window.alert(`请先连接到终点B，或将落点吸附接入可达B道路（≤${ROAD_ATTACH_THRESHOLD_METERS}m）后再保存`);
      return;
    }
    if (fullPolyline.length < 2 || draftDistance <= 0) {
      window.alert('道路路径无效，请重新绘制');
      return;
    }
    const congestionValue = Number(newRoadCongestion);
    if (!Number.isFinite(congestionValue) || congestionValue <= 0 || congestionValue > 1) {
      window.alert('拥挤度请输入 (0, 1] 的数字');
      return;
    }

    const hasEndpointClash = destRoads.some((r) =>
      (r.fromFacilityId === fromId && r.toFacilityId === toId) ||
      (r.fromFacilityId === toId && r.toFacilityId === fromId)
    );
    if (hasEndpointClash) {
      window.alert('保存失败：该两点之间已存在道路（后端不允许重复 A-B 端点道路）');
      return;
    }

    const transportTypes: RoadTransportType[] = ['walk', ...extraTransportTypes];
    const name = roadName.trim() || `${getFacilityName(fromId)}—${getFacilityName(toId)}`;
    try {
      await addRoad({
        destinationId: selectedDestId,
        name,
        fromFacilityId: fromId,
        toFacilityId: toId,
        distance: Math.round(draftDistance),
        congestionFactor: congestionValue,
        transportTypes,
        isBidirectional,
        polyline: fullPolyline,
      });

      setRoadName('');
      setNewRoadCongestion('0.85');
      setExtraTransportTypes([]);
      setIsBidirectional(true);
      setFromId('');
      setToId('');
      resetDraft();
    } catch (err) {
      const message = err instanceof Error ? err.message : '未知错误';
      window.alert(`保存失败：${message}`);
    }
  };

  const saveRoadCongestion = async (road: Road) => {
    const raw = roadCongestionDrafts[road.id] ?? String(road.congestionFactor ?? 1);
    const value = Number(raw);
    if (!Number.isFinite(value) || value <= 0 || value > 1) {
      window.alert('拥挤度请输入 (0, 1] 的数字');
      return;
    }
    await updateRoad(road.id, { congestionFactor: value });
    setRoadCongestionDrafts((prev) => ({ ...prev, [road.id]: String(value) }));
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-gradient-to-br from-sky-50 via-white to-orange-50/30">
      <div className="flex-shrink-0 z-20 glass border-b border-white/40 px-6 py-3 flex items-center gap-4">
        <button
          onClick={() => navigate('/settings')}
          className="w-8 h-8 rounded-lg bg-white/60 flex items-center justify-center hover:bg-sky-100 transition-colors cursor-pointer"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" strokeWidth="2.5"><path d="M19 12H5M12 5l-7 7 7 7" /></svg>
        </button>
        <h1 className="text-lg font-bold text-sky-900">道路管理</h1>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-7xl mx-auto px-6 py-6">
        <div className="glass rounded-2xl p-5 mb-6 relative z-[1200]" ref={destPickerLayerRef}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <label className="block text-sm font-semibold text-sky-800">选择目的地</label>
              <div className="text-xs text-sky-500 mt-0.5">
                {selectedDestination ? `当前：${selectedDestination.name}` : '当前未选择'}
              </div>
            </div>
            <button
              onClick={() => setDestPickerOpen((x) => !x)}
              className="px-3 py-1.5 rounded-lg bg-white/80 border border-sky-200 text-xs text-sky-700 hover:bg-sky-50 transition-colors cursor-pointer"
            >
              {destPickerOpen ? '收起' : '展开'}
            </button>
          </div>

          {destPickerOpen && (
            <div className="absolute left-4 right-4 top-[calc(100%-0.25rem)] z-[1300] rounded-2xl border border-sky-100 bg-white/95 backdrop-blur p-3 shadow-xl">
              {baseLoading && adminDestinations.length === 0 ? (
                <div className="h-52 flex items-center justify-center text-xs text-sky-500">目的地加载中...</div>
              ) : (
                <DestinationPickerButtons
                  destinations={adminDestinations}
                  selectedDestId={selectedDestId}
                  roadCountByDestination={roadCountByDestination}
                  onSelect={handleDestinationSelect}
                />
              )}
            </div>
          )}
          {isSwitchingDestination && (
            <div className="mt-2 text-xs text-sky-500">正在切换目的地...</div>
          )}
        </div>

        {!selectedDestId && (
          <div className="text-center py-20 text-sm text-sky-400">
            请先选择一个目的地
          </div>
        )}

        {selectedDestId && (
          <>
            <div className="grid grid-cols-1 xl:grid-cols-[360px_1fr] gap-6">
              <div className="space-y-6">
                <div className="glass rounded-2xl p-5">
                  <h2 className="text-sm font-bold text-sky-900 mb-4">地图新增道路</h2>

                  {isContentLoading && (
                    <div className="mb-3 text-xs text-sky-500">地图数据加载中...</div>
                  )}

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-sky-700 mb-1">起点设施 A</label>
                      <select
                        value={fromId}
                        onChange={(e) => {
                          setFromId(e.target.value);
                          resetDraft();
                        }}
                        disabled={isContentLoading}
                        className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none focus:ring-2 focus:ring-sky-500/20"
                      >
                        <option value="">-- 选择起点 --</option>
                        {destFacilities.map((f) => (
                          <option key={f.id} value={f.id}>
                            {isGate(f.id) ? '[门] ' : ''}{f.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-sky-700 mb-1">终点设施 B</label>
                      <select
                        value={toId}
                        onChange={(e) => {
                          setToId(e.target.value);
                          resetDraft();
                        }}
                        disabled={isContentLoading}
                        className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none focus:ring-2 focus:ring-sky-500/20"
                      >
                        <option value="">-- 选择终点 --</option>
                        {destFacilities.filter((f) => f.id !== fromId).map((f) => (
                          <option key={f.id} value={f.id}>
                            {isGate(f.id) ? '[门] ' : ''}{f.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-sky-700 mb-1">道路名称（选填）</label>
                      <input
                        value={roadName}
                        onChange={(e) => setRoadName(e.target.value)}
                        disabled={isContentLoading}
                        className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none focus:ring-2 focus:ring-sky-500/20"
                        placeholder="如：教学楼主干道"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-sky-700 mb-1">拥挤度 (0, 1]</label>
                      <input
                        type="number"
                        min={0.001}
                        max={1}
                        step={0.01}
                        value={newRoadCongestion}
                        onChange={(e) => setNewRoadCongestion(e.target.value)}
                        disabled={isContentLoading}
                        className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none focus:ring-2 focus:ring-sky-500/20"
                        placeholder="默认 0.85"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-sky-700 mb-1.5">附加交通方式（步行默认支持）</label>
                      <div className="flex flex-wrap gap-2">
                        {EXTRA_TRANSPORT_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            onClick={() => toggleExtraTransport(opt.value)}
                            disabled={isContentLoading}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer border ${
                              extraTransportTypes.includes(opt.value)
                                ? 'bg-sky-500 text-white border-sky-500'
                                : 'bg-white/60 text-sky-600 border-sky-100 hover:bg-sky-50'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <div
                        className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-colors ${
                          isBidirectional ? 'bg-sky-500 border-sky-500' : 'bg-white border-sky-200'
                        }`}
                        onClick={() => {
                          if (isContentLoading) return;
                          setIsBidirectional(!isBidirectional);
                        }}
                      >
                        {isBidirectional && (
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3"><polyline points="20 6 9 17 4 12" /></svg>
                        )}
                      </div>
                      <span className="text-sm text-sky-800">双向通行</span>
                    </label>

                    <div className="pt-1 text-xs text-sky-500">
                      {canDraw
                        ? effectiveConnected
                          ? `${isConnectedToB ? '已连接终点B' : '已接入可达B道路'}，路径长度约 ${Math.round(draftDistance)} 米`
                          : `点击地图添加路径点；若落点距离“可达B道路”≤${ROAD_ATTACH_THRESHOLD_METERS}m将自动吸附并连通`
                        : ''}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => setMode('draw')}
                        disabled={isContentLoading}
                        className={`px-3 py-2 rounded-xl text-sm font-medium border transition-all cursor-pointer ${
                          mode === 'draw'
                            ? 'bg-sky-500 text-white border-sky-500'
                            : 'bg-white/70 text-sky-700 border-sky-200'
                        }`}
                      >
                        添加模式
                      </button>
                      <button
                        onClick={() => setMode('delete')}
                        disabled={isContentLoading}
                        className={`px-3 py-2 rounded-xl text-sm font-medium border transition-all cursor-pointer ${
                          mode === 'delete'
                            ? 'bg-red-500 text-white border-red-500'
                            : 'bg-white/70 text-red-600 border-red-200'
                        }`}
                      >
                        删除模式
                      </button>
                    </div>

                    {mode === 'draw' && (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={handleUndo}
                          disabled={isContentLoading || (waypoints.length === 0 && !isConnected)}
                          className="px-3 py-2 rounded-xl text-sm font-medium bg-white/70 border border-sky-200 text-sky-700 disabled:opacity-50 cursor-pointer"
                        >
                          撤销
                        </button>
                        <button
                          onClick={resetDraft}
                          disabled={isContentLoading || (waypoints.length === 0 && !isConnected)}
                          className="px-3 py-2 rounded-xl text-sm font-medium bg-white/70 border border-red-200 text-red-600 disabled:opacity-50 cursor-pointer"
                        >
                          清空
                        </button>
                      </div>
                    )}

                    <button
                      onClick={() => void handleAddRoad()}
                      disabled={isContentLoading || !canDraw || !effectiveConnected}
                      className={`w-full px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                        !isContentLoading && canDraw && effectiveConnected
                          ? 'bg-gradient-to-r from-green-500 to-green-400 text-white shadow-md hover:shadow-lg cursor-pointer'
                          : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                      }`}
                    >
                      保存道路
                    </button>
                  </div>
                </div>

                <div className="glass rounded-2xl p-5">
                  <h2 className="text-sm font-bold text-sky-900 mb-4">道路拥挤度编辑</h2>
                  {destRoads.length === 0 ? (
                    <div className="text-xs text-sky-500">当前目的地暂无道路</div>
                  ) : (
                    <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
                      {destRoads.map((road) => (
                        <div key={road.id} className="rounded-xl border border-sky-100 bg-white/70 p-3">
                          <div className="text-xs font-semibold text-sky-900 truncate">{road.name}</div>
                          <div className="text-[11px] text-sky-500 mb-2">
                            {facilityMap.get(road.fromFacilityId)?.name || road.fromFacilityId}
                            {' -> '}
                            {facilityMap.get(road.toFacilityId)?.name || road.toFacilityId}
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={0.001}
                              max={1}
                              step={0.01}
                              value={roadCongestionDrafts[road.id] ?? String(road.congestionFactor ?? 1)}
                              onChange={(e) => setRoadCongestionDrafts((prev) => ({ ...prev, [road.id]: e.target.value }))}
                              className="w-28 px-2 py-1.5 rounded-lg bg-white border border-sky-200 text-xs outline-none focus:ring-2 focus:ring-sky-500/20"
                            />
                            <button
                              onClick={() => void saveRoadCongestion(road)}
                              className="px-3 py-1.5 rounded-lg bg-sky-500 text-white text-xs font-medium hover:bg-sky-600 transition-colors cursor-pointer"
                            >
                              保存拥挤度
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>

              <div className="glass rounded-2xl overflow-hidden border border-sky-100/70 relative z-0">
                <div className="px-4 py-3 border-b border-sky-100/70 bg-white/60 flex items-center justify-between">
                  <div className="text-sm font-semibold text-sky-900">
                    {mode === 'draw' ? '地图添加道路' : '地图删除道路'}
                  </div>
                  {mode === 'delete' && (
                    <div className="text-xs px-2 py-1 rounded-lg bg-red-100 text-red-700">
                      点道路删除
                    </div>
                  )}
                </div>

                <MapCanvasPanel
                  mode={mode}
                  mapCenter={mapCenter}
                  mapZoom={mapZoom}
                  onMapClick={handleMapClickSync}
                  selectedDestId={selectedDestId}
                  destRoads={destRoads}
                  facilityMap={facilityMap}
                  destFacilities={destFacilities}
                  selectedFacilityId={toId || fromId || null}
                  onFacilityNodeClick={handleFacilityNodeClick}
                  fromFacility={fromFacility}
                  toFacility={toFacility}
                  nearestGate={nearestGate}
                  waypoints={waypoints}
                  draftPolylinePositions={draftPolylinePositions}
                  isContentLoading={isContentLoading}
                />
              </div>
            </div>
          </>
        )}
        </div>
      </div>
    </div>
  );
}
