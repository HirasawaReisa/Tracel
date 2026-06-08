import { useEffect } from 'react';
import type { MutableRefObject } from 'react';
import type { Facility, Road, TourRoute } from '../types';
import type { NavigationMode, RouteStrategy, TransportType } from '../utils/algorithms';
import type { RouteSegmentPolyline, RouteSegmentSummary } from '../services/routeService';
import { transformPolyline } from '../utils/coordTransform';
import { api } from '../lib/api';

type RouteServiceModule = typeof import('../services/routeService');

type PushMessage = (msg: {
  type: 'clickable' | 'non-clickable' | 'notification';
  title: string;
  content: string;
  source?: string;
  recommendScore?: number;
}) => void;

export function useClassicRouteLoader(args: {
  currentDestination: { id: string } | null;
  routeParam: string | null;
  facilities: Facility[];
  adminFacilities: Facility[];
  adminRoads: Road[];
  transportType: TransportType;
  routeStrategy: RouteStrategy;
  navigationMode: NavigationMode;
  pushMessage: PushMessage;
  loadRouteService: () => Promise<RouteServiceModule>;
  autoNavKeyRef: MutableRefObject<string>;
  setNavMode: (mode: 'single' | 'multi') => void;
  setMultiSelectedFacilityIds: (ids: string[]) => void;
  setNavTarget: (v: { id: string; name: string } | null) => void;
  resetRouteState: () => void;
  setFacilityNavPolyline: (v: [number, number][]) => void;
  setFacilityNavInfo: (v: { time: number; distance: number; startName: string; endName: string; segments?: RouteSegmentSummary[] } | null) => void;
  setFacilitySegmentPolylines: (v: RouteSegmentPolyline[]) => void;
  setSelectedSegmentIndex: (v: number | null) => void;
  setFacilityPreviewOpen: (v: boolean) => void;
  setMultiRoutePolyline: (v: [number, number][]) => void;
  setMultiRouteInfo: (v: { time: number; distance: number } | null) => void;
}) {
  const {
    currentDestination,
    routeParam,
    facilities,
    adminFacilities,
    adminRoads,
    transportType,
    routeStrategy,
    navigationMode,
    pushMessage,
    loadRouteService,
    autoNavKeyRef,
    setNavMode,
    setMultiSelectedFacilityIds,
    setNavTarget,
    resetRouteState,
    setFacilityNavPolyline,
    setFacilityNavInfo,
    setFacilitySegmentPolylines,
    setSelectedSegmentIndex,
    setFacilityPreviewOpen,
    setMultiRoutePolyline,
    setMultiRouteInfo,
  } = args;

  useEffect(() => {
    if (!currentDestination || !routeParam) return;

    const key = `${currentDestination.id}:route:${routeParam}`;
    if (autoNavKeyRef.current === key) return;
    autoNavKeyRef.current = key;

    void (async () => {
      try {
        const route = await api.get<TourRoute>(`/tour-routes/${routeParam}`);
        if (!route || route.destinationId !== currentDestination.id) return;
        const stopIds = Array.isArray(route.stops)
          ? route.stops.filter((id): id is string => typeof id === 'string' && id.length > 0)
          : [];
        const existedStops = stopIds.filter((id) => facilities.some((f) => f.id === id));
        if (existedStops.length < 2) {
          pushMessage({
            type: 'non-clickable',
            title: '路线不可用',
            content: '该路线有效站点不足（少于 2 个）',
            source: 'navigation',
            recommendScore: 0.3,
          });
          return;
        }

        setNavMode('multi');
        setMultiSelectedFacilityIds(existedStops);
        setNavTarget(null);
        resetRouteState();
        setFacilityNavPolyline([]);
        setFacilityNavInfo(null);
        setFacilitySegmentPolylines([]);
        setSelectedSegmentIndex(null);
        setFacilityPreviewOpen(false);

        const startId = existedStops[0];
        const visitIds = existedStops.slice(1);
        const routeService = await loadRouteService();
        const result = routeService.planMultiPointRoute(
          currentDestination.id,
          startId,
          visitIds,
          adminFacilities,
          adminRoads,
          false,
          transportType,
          true,
          routeStrategy,
          navigationMode
        );
        if (!result) {
          pushMessage({
            type: 'non-clickable',
            title: '路线规划失败',
            content: `无法生成“${route.name}”`,
            source: 'navigation',
            recommendScore: 0.3,
          });
          return;
        }
        const detailed = routeService.buildDetailedPolyline(result, adminRoads, adminFacilities);
        setMultiRoutePolyline(transformPolyline(detailed));
        setMultiRouteInfo({ time: result.totalTime, distance: result.totalDistance });
        pushMessage({
          type: 'non-clickable',
          title: '经典路线已生成',
          content: `${route.name}：共 ${existedStops.length} 站，约 ${Math.round(result.totalTime / 60)} 分钟，${Math.round(result.totalDistance)} 米，已返回起点`,
          source: 'navigation',
          recommendScore: 0.9,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '路线加载失败';
        pushMessage({
          type: 'non-clickable',
          title: '路线加载失败',
          content: msg,
          source: 'navigation',
          recommendScore: 0.3,
        });
      }
    })();
  }, [
    currentDestination,
    routeParam,
    facilities,
    adminFacilities,
    adminRoads,
    transportType,
    routeStrategy,
    navigationMode,
    pushMessage,
    resetRouteState,
    setFacilityNavInfo,
    setFacilityNavPolyline,
    setFacilityPreviewOpen,
    setFacilitySegmentPolylines,
    setMultiRouteInfo,
    setMultiRoutePolyline,
    setMultiSelectedFacilityIds,
    setNavMode,
    setNavTarget,
    setSelectedSegmentIndex,
    loadRouteService,
    autoNavKeyRef,
  ]);
}
