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
  navigationGateCandidate: (Facility & { is_gate?: boolean }) | null;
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
  useEffect(() => {
    if (!args.currentDestination || !args.routeParam) return;

    const key = `${args.currentDestination.id}:route:${args.routeParam}`;
    if (args.autoNavKeyRef.current === key) return;
    args.autoNavKeyRef.current = key;

    void (async () => {
      try {
        const route = await api.get<TourRoute>(`/tour-routes/${args.routeParam}`);
        if (!route || route.destinationId !== args.currentDestination!.id) return;
        const stopIds = Array.isArray(route.stops)
          ? route.stops.filter((id): id is string => typeof id === 'string' && id.length > 0)
          : [];
        const existedStops = stopIds.filter((id) => args.facilities.some((f) => f.id === id));
        if (existedStops.length < 2) {
          args.pushMessage({
            type: 'non-clickable',
            title: '路线不可用',
            content: '该路线有效站点不足（少于2个）',
            source: 'navigation',
            recommendScore: 0.3,
          });
          return;
        }

        args.setNavMode('multi');
        args.setMultiSelectedFacilityIds(existedStops);
        args.setNavTarget(null);
        args.resetRouteState();
        args.setFacilityNavPolyline([]);
        args.setFacilityNavInfo(null);
        args.setFacilitySegmentPolylines([]);
        args.setSelectedSegmentIndex(null);
        args.setFacilityPreviewOpen(false);

        const startId = args.navigationGateCandidate?.id ?? existedStops[0];
        const visitIds = existedStops.filter((id) => id !== startId);
        const routeService = await args.loadRouteService();
        const result = routeService.planMultiPointRoute(
          args.currentDestination.id,
          startId,
          visitIds,
          args.adminFacilities,
          args.adminRoads,
          false,
          args.transportType,
          false,
          args.routeStrategy,
          args.navigationMode
        );
        if (!result) {
          args.pushMessage({
            type: 'non-clickable',
            title: '路线规划失败',
            content: `无法生成“${route.name}”`,
            source: 'navigation',
            recommendScore: 0.3,
          });
          return;
        }
        const detailed = routeService.buildDetailedPolyline(result, args.adminRoads, args.adminFacilities);
        args.setMultiRoutePolyline(transformPolyline(detailed));
        args.setMultiRouteInfo({ time: result.totalTime, distance: result.totalDistance });
        args.pushMessage({
          type: 'non-clickable',
          title: '经典路线已生成',
          content: `${route.name}：共 ${existedStops.length} 站，约 ${Math.round(result.totalTime / 60)} 分钟，${Math.round(result.totalDistance)} 米`,
          source: 'navigation',
          recommendScore: 0.9,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '路线加载失败';
        args.pushMessage({
          type: 'non-clickable',
          title: '路线加载失败',
          content: msg,
          source: 'navigation',
          recommendScore: 0.3,
        });
      }
    })();
  }, [
    args.currentDestination,
    args.routeParam,
    args.facilities,
    args.navigationGateCandidate,
    args.adminFacilities,
    args.adminRoads,
    args.transportType,
    args.routeStrategy,
    args.navigationMode,
    args.pushMessage,
    args.resetRouteState,
    args.setFacilityNavInfo,
    args.setFacilityNavPolyline,
    args.setFacilityPreviewOpen,
    args.setFacilitySegmentPolylines,
    args.setMultiRouteInfo,
    args.setMultiRoutePolyline,
    args.setMultiSelectedFacilityIds,
    args.setNavMode,
    args.setNavTarget,
    args.setSelectedSegmentIndex,
    args.loadRouteService,
    args.autoNavKeyRef,
  ]);
}
