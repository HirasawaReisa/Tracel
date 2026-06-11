import { useCallback } from 'react';
import type { Destination, Facility, Road } from '../types';
import type { NavigationMode, RouteStrategy, TransportType } from '../utils/algorithms';
import type { NearbyReachableFacility, RouteSegmentPolyline, RouteSegmentSummary } from '../services/routeService';
import { gcj02ToWgs84, transformPolyline } from '../utils/coordTransform';
import { NEARBY_CATEGORY_WHITELIST } from '../pages/mapPageUtils';
import { getFacilityIntroduction } from '../utils/facilityIntroduction';
import { recordBehavior } from '../utils/recommendation';
import { isJunctionFacility } from '../utils/junction';
import type { Tip } from '../utils/tips';
import { TipPriority, TipType } from '../utils/tips';
import { useAdminStore } from '../store/modules/admin';

type PushMessage = (msg: {
  type: 'clickable' | 'non-clickable' | 'notification';
  title: string;
  content: string;
  source?: string;
  recommendScore?: number;
}) => void;

type RouteServiceModule = typeof import('../services/routeService');

async function reloadDestinationMapData(destinationId: string): Promise<{ facilities: Facility[]; roads: Road[] }> {
  await useAdminStore.getState().loadMapDataByDestination(destinationId, true);
  const state = useAdminStore.getState();
  return {
    facilities: state.adminFacilities,
    roads: state.adminRoads,
  };
}

export function useMapNavigationActions(args: {
  currentDestination: Destination | null;
  userLocation: { lat: number; lng: number } | null;
  facilities: Facility[];
  destinationFacilities: Facility[];
  adminFacilities: Facility[];
  adminRoads: Road[];
  navigationGateCandidate: (Facility & { is_gate?: boolean }) | null;
  multiSelectedFacilityIds: string[];
  selectedFacilityData: Facility | null;
  transportType: TransportType;
  routeStrategy: RouteStrategy;
  navigationMode: NavigationMode;
  pushMessage: PushMessage;
  loadRouteService: () => Promise<RouteServiceModule>;
  setFacilityNavPolyline: (v: [number, number][]) => void;
  setFacilityNavInfo: (v: { time: number; distance: number; startName: string; endName: string; segments?: RouteSegmentSummary[] } | null) => void;
  setFacilitySegmentPolylines: (v: RouteSegmentPolyline[]) => void;
  setSelectedSegmentIndex: (v: number | null) => void;
  setMultiRoutePolyline: (v: [number, number][]) => void;
  setMultiRouteInfo: (v: { time: number; distance: number } | null) => void;
  setNavTarget: (v: { id: string; name: string } | null) => void;
  resetRouteState: () => void;
  setRoutePolyline: (v: [number, number][]) => void;
  setRouteInfo: (v: { time: number; distance: number; segments?: RouteSegmentSummary[] } | null) => void;
  setRouteSegmentPolylines: (v: RouteSegmentPolyline[]) => void;
  setNavigationGate: (v: { id: string; name: string; lat: number; lng: number } | null) => void;
  setNearbyLoading: (v: boolean) => void;
  setNearbySearched: (v: boolean) => void;
  setNearbyCategoryFilter: (v: string) => void;
  setNearbyResults: (v: NearbyReachableFacility[]) => void;
  setIsFacilityNavMode: (v: boolean) => void;
  setFacilityNavStart: (v: string | null) => void;
  setFacilityNavEnd: (v: string | null) => void;
  setFacilityPreviewOpen: (v: boolean) => void;
  setManualFacilityIntroTip: (v: Tip | null) => void;
  setActiveTips: (updater: ((prev: Tip[]) => Tip[]) | Tip[]) => void;
  clearSearch: () => void;
  blurSearch: () => void;
  navMode: 'single' | 'multi';
  isFacilityNavMode: boolean;
  facilityNavStart: string | null;
  facilityNavEnd: string | null;
  setMultiSelectedFacilityIds: (updater: ((prev: string[]) => string[]) | string[]) => void;
  focusOnFacility: (fac: Facility) => void;
}) {
  const handleNavigateTo = useCallback((facilityId: string, name: string, silent = false) => {
    args.setNavTarget({ id: facilityId, name });
    const targetFac = args.destinationFacilities.find((f) => f.id === facilityId);
    if (targetFac) {
      const intro = getFacilityIntroduction({
        destinationId: args.currentDestination?.id,
        facility: targetFac,
      });
      if (intro) {
        const introTip: Tip = {
          id: `tip-fac-intro-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
          type: TipType.DESTINATION_INTRO,
          priority: TipPriority.HIGH,
          title: `${targetFac.name}介绍`,
          content: intro.content,
          destinationId: args.currentDestination?.id,
          facilityId,
          validFrom: new Date(),
          action: { text: '知道了', type: 'none' },
        };
        args.setManualFacilityIntroTip(introTip);
        args.setActiveTips((prev) => {
          const list = Array.isArray(prev) ? prev : [];
          const filtered = list.filter((tip) => !tip.id.startsWith('tip-fac-intro-'));
          return [introTip, ...filtered].slice(0, 10);
        });
      } else {
        args.setManualFacilityIntroTip(null);
        args.setActiveTips((prev) => {
          const list = Array.isArray(prev) ? prev : [];
          return list.filter((tip) => !tip.id.startsWith('tip-fac-intro-'));
        });
      }
    }

    if (!args.currentDestination) {
      if (!silent) {
        args.pushMessage({
          type: 'non-clickable',
          title: '导航失败',
          content: '当前未选择目的地',
          source: 'navigation',
          recommendScore: 0.1,
        });
      }
      return;
    }

    if (!args.userLocation) {
      args.resetRouteState();
      if (!silent) {
        args.pushMessage({
          type: 'non-clickable',
          title: '瀵艰埅澶辫触',
          content: 'GPS 瀹氫綅涓嶅彲鐢紝鏃犳硶瑙勫垝璺嚎',
          source: 'navigation',
          recommendScore: 0.1,
        });
      }
      return;
    }

    const [wgsLat, wgsLng] = gcj02ToWgs84(args.userLocation.lat, args.userLocation.lng);
    const gate = args.navigationGateCandidate;
    if (!gate) {
      args.resetRouteState();
      if (!silent) {
        args.pushMessage({
          type: 'non-clickable',
          title: '瀵艰埅澶辫触',
          content: `${args.currentDestination.name} 鏆傛棤鍙敤澶ч棬`,
          source: 'navigation',
          recommendScore: 0.1,
        });
      }
      return;
    }

    void (async () => {
      const routeService = await args.loadRouteService();
      let planningFacilities = args.destinationFacilities;
      let planningRoads = args.adminRoads;
      let result = routeService.planGateNavigation(
        wgsLat,
        wgsLng,
        args.currentDestination!,
        gate,
        facilityId,
        planningFacilities,
        planningRoads,
        args.transportType,
        args.routeStrategy,
        args.navigationMode
      );
      let internalResult = routeService.planRoute(
        args.currentDestination!.id,
        gate.id,
        facilityId,
        planningFacilities,
        planningRoads,
        true,
        args.transportType,
        args.routeStrategy,
        args.navigationMode
      );
      if (!internalResult) {
        const fresh = await reloadDestinationMapData(args.currentDestination!.id);
        planningFacilities = fresh.facilities.filter((f) => f.destinationId === args.currentDestination!.id);
        planningRoads = fresh.roads;
        result = routeService.planGateNavigation(
          wgsLat,
          wgsLng,
          args.currentDestination!,
          gate,
          facilityId,
          planningFacilities,
          planningRoads,
          args.transportType,
          args.routeStrategy,
          args.navigationMode
        );
        internalResult = routeService.planRoute(
          args.currentDestination!.id,
          gate.id,
          facilityId,
          planningFacilities,
          planningRoads,
          true,
          args.transportType,
          args.routeStrategy,
          args.navigationMode
        );
      }
      if (facilityId !== gate.id && !internalResult) {
        args.resetRouteState();
        if (!silent) {
          args.pushMessage({
            type: 'non-clickable',
            title: '鐎佃壈鍩呮径杈Е',
            content: '鍒锋柊鍦板浘鏁版嵁鍚庝粛鏃犳硶瑙勫垝鍥唴璺嚎',
            source: 'navigation',
            recommendScore: 0.3,
          });
        }
        return;
      }
      const route = result.internalLine?.length ? result.internalLine : result.polyline;
      args.setNavigationGate({ id: gate.id, name: gate.name, lat: gate.lat, lng: gate.lng });
      args.setRoutePolyline(transformPolyline(route));
      args.setRouteInfo({
        time: result.internalTime,
        distance: result.internalDistance,
        segments: result.internalSegments,
      });
      args.setRouteSegmentPolylines(internalResult ? routeService.buildSegmentPolylines(internalResult) : []);
      args.setSelectedSegmentIndex(null);

      if (!silent) {
        recordBehavior({
          type: 'navigation',
          itemId: facilityId,
          itemType: 'facility',
          destinationId: args.currentDestination!.id,
          category: targetFac?.category ?? args.currentDestination!.category,
          tags: [args.currentDestination!.type, ...args.currentDestination!.tags],
          timestamp: new Date().toISOString(),
        });
        args.pushMessage({
          type: 'non-clickable',
          title: '导航完成',
          content: `导航到 ${name}，约 ${Math.round(result.internalTime / 60)} 分钟，${Math.round(result.internalDistance)} 米`,
          source: 'navigation',
          recommendScore: 0.9,
        });
      }
    })();
  }, [args]);

  const runFacilityNavPlan = useCallback((startId: string, endId: string, announce: boolean) => {
    if (!args.currentDestination) return;
    const startFac = args.facilities.find((f) => f.id === startId);
    const endFac = args.facilities.find((f) => f.id === endId);
    void (async () => {
      const routeService = await args.loadRouteService();
      let planningFacilities = args.adminFacilities;
      let planningRoads = args.adminRoads;
      let result = routeService.planRoute(
        args.currentDestination!.id,
        startId,
        endId,
        planningFacilities,
        planningRoads,
        true,
        args.transportType,
        args.routeStrategy,
        args.navigationMode
      );
      if (!result) {
        const fresh = await reloadDestinationMapData(args.currentDestination!.id);
        planningFacilities = fresh.facilities;
        planningRoads = fresh.roads;
        result = routeService.planRoute(
          args.currentDestination!.id,
          startId,
          endId,
          planningFacilities,
          planningRoads,
          true,
          args.transportType,
          args.routeStrategy,
          args.navigationMode
        );
      }
      if (result && startFac && endFac) {
        const detailed = routeService.buildDetailedPolyline(result, planningRoads, planningFacilities);
        const segments = routeService.summarizePathSegments(result);
        const segmentPolylines = routeService.buildSegmentPolylines(result);
        args.setFacilityNavPolyline(transformPolyline(detailed));
        args.setFacilityNavInfo({
          time: result.totalTime,
          distance: result.totalDistance,
          startName: startFac.name,
          endName: endFac.name,
          segments,
        });
        args.setFacilitySegmentPolylines(segmentPolylines);
        args.setSelectedSegmentIndex(null);
        if (announce) {
          args.pushMessage({
            type: 'non-clickable',
            title: '设施导航',
            content: `${startFac.name} -> ${endFac.name}, about ${Math.round(result.totalTime / 60)} min, ${Math.round(result.totalDistance)} m`,
            source: 'navigation',
            recommendScore: 0.9,
          });
        }
        return;
      }
      if (announce) {
        args.pushMessage({
          type: 'non-clickable',
          title: '导航失败',
          content: '无法规划设施间路线',
          source: 'navigation',
          recommendScore: 0.3,
        });
      }
    })();
  }, [args]);

  const runMultiRoutePlan = useCallback(() => {
    if (!args.currentDestination) return;
    const currentFacilityIds = new Set(args.facilities.map((facility) => facility.id));
    const selectedIds = Array.from(new Set(args.multiSelectedFacilityIds))
      .filter((id) => currentFacilityIds.has(id));
    if (selectedIds.length !== args.multiSelectedFacilityIds.length) {
      args.setMultiSelectedFacilityIds(selectedIds);
      args.setMultiRoutePolyline([]);
      args.setMultiRouteInfo(null);
    }

    if (selectedIds.length < 2) {
      args.pushMessage({
        type: 'non-clickable',
        title: '多点路线',
        content: selectedIds.length === args.multiSelectedFacilityIds.length
          ? '请至少选择 2 个设施'
          : '已清除不属于当前目的地的旧点位，请重新选择至少 2 个设施',
        source: 'navigation',
        recommendScore: 0.3,
      });
      return;
    }

    const startId = selectedIds[0];
    const visitIds = selectedIds.slice(1);
    void (async () => {
      const routeService = await args.loadRouteService();
      let planningFacilities = args.adminFacilities;
      let planningRoads = args.adminRoads;
      let result = routeService.planMultiPointRoute(
        args.currentDestination!.id,
        startId,
        visitIds,
        planningFacilities,
        planningRoads,
        false,
        args.transportType,
        true,
        args.routeStrategy,
        args.navigationMode
      );
      if (!result) {
        const fresh = await reloadDestinationMapData(args.currentDestination!.id);
        planningFacilities = fresh.facilities;
        planningRoads = fresh.roads;
        result = routeService.planMultiPointRoute(
          args.currentDestination!.id,
          startId,
          visitIds,
          planningFacilities,
          planningRoads,
          false,
          args.transportType,
          true,
          args.routeStrategy,
          args.navigationMode
        );
      }
      if (!result) {
        args.pushMessage({
          type: 'non-clickable',
          title: '多点路线失败',
          content: '刷新地图数据后仍无法规划当前点位路线',
          source: 'navigation',
          recommendScore: 0.3,
        });
        return;
      }

      const detailed = routeService.buildDetailedPolyline(result, planningRoads, planningFacilities);
      args.setMultiRoutePolyline(transformPolyline(detailed));
      args.setMultiRouteInfo({ time: result.totalTime, distance: result.totalDistance });
      args.setNavTarget(null);
      args.resetRouteState();
      args.setFacilityNavPolyline([]);
      args.setFacilityNavInfo(null);
      args.setFacilitySegmentPolylines([]);
      args.setSelectedSegmentIndex(null);
      args.pushMessage({
        type: 'non-clickable',
        title: '多点路线已生成',
        content: `共 ${selectedIds.length} 个点，约 ${Math.round(result.totalTime / 60)} 分钟，${Math.round(result.totalDistance)} 米，已返回起点`,
        source: 'navigation',
        recommendScore: 0.9,
      });
    })();
  }, [args]);

  const handleSearchNearby = useCallback(() => {
    if (!args.currentDestination || !args.selectedFacilityData) return;
    args.setNearbyLoading(true);
    args.setNearbySearched(true);
    args.setNearbyCategoryFilter('all');
    window.setTimeout(() => {
      void (async () => {
        const routeService = await args.loadRouteService();
        const results = routeService.findNearbyReachableFacilities(
          args.currentDestination!.id,
          args.selectedFacilityData!.id,
          NEARBY_CATEGORY_WHITELIST,
          args.adminFacilities,
          args.adminRoads,
          args.transportType,
          args.routeStrategy,
          args.navigationMode
        );
        args.setNearbyResults(results.filter((item) => !isJunctionFacility(item.facility)));
        args.setNearbyLoading(false);
      })();
    }, 0);
  }, [args]);

  const handleNearbyFacilityNavigate = useCallback((targetId: string) => {
    if (!args.selectedFacilityData || targetId === args.selectedFacilityData.id) return;
    const target = args.facilities.find((f) => f.id === targetId);
    if (!target) return;

    args.setIsFacilityNavMode(true);
    args.setFacilityNavStart(args.selectedFacilityData.id);
    args.setFacilityNavEnd(targetId);
    args.setNavTarget(null);
    args.resetRouteState();
    runFacilityNavPlan(args.selectedFacilityData.id, targetId, true);
    args.setFacilityPreviewOpen(false);
  }, [args, runFacilityNavPlan]);

  const handleFacilityClick = useCallback((facilityId: string) => {
    const fac = args.facilities.find((f) => f.id === facilityId);
    if (!fac) return;

    if (args.navMode === 'multi') {
      args.setMultiSelectedFacilityIds((prev: string[]) => (
        prev.includes(facilityId)
          ? prev.filter((id) => id !== facilityId)
          : [...prev, facilityId]
      ));
      args.setMultiRoutePolyline([]);
      args.setMultiRouteInfo(null);
      args.focusOnFacility(fac);
      args.setFacilityPreviewOpen(false);
      args.setNearbyResults([]);
      args.setNearbyCategoryFilter('all');
      args.setNearbySearched(false);
      args.clearSearch();
      args.blurSearch();
      return;
    }

    if (args.isFacilityNavMode) {
      if (!args.facilityNavStart || (args.facilityNavStart && args.facilityNavEnd)) {
        args.setFacilityNavStart(facilityId);
        args.setFacilityNavEnd(null);
        args.setFacilityNavPolyline([]);
        args.setFacilityNavInfo(null);
        args.setFacilitySegmentPolylines([]);
        args.setSelectedSegmentIndex(null);
        args.focusOnFacility(fac);
      } else if (facilityId === args.facilityNavStart) {
        return;
      } else {
        args.setFacilityNavEnd(facilityId);
        args.focusOnFacility(fac);
        runFacilityNavPlan(args.facilityNavStart, facilityId, true);
      }
      return;
    }

    args.focusOnFacility(fac);
    args.setFacilityPreviewOpen(true);
    args.setNearbyResults([]);
    args.setNearbyCategoryFilter('all');
    args.setNearbySearched(false);
    args.clearSearch();
    args.blurSearch();
  }, [args, runFacilityNavPlan]);

  return {
    handleNavigateTo,
    handleFacilityClick,
    runFacilityNavPlan,
    runMultiRoutePlan,
    handleSearchNearby,
    handleNearbyFacilityNavigate,
  };
}
