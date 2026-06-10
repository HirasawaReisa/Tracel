import {
  buildDetailedPolyline,
  buildSegmentPolylines,
  clearRouteCache,
  findNearbyReachableFacilities,
  planGateNavigation,
  planMultiPointRoute,
  planRoute,
  selectNavigationGate,
  summarizePathSegments,
} from '../src/services/routeService';
import type { Destination, Facility, Road } from '../src/types';
import type { ShortestPathResult } from '../src/utils/algorithms';
import { isFacilityConnectorRoad, isHiddenBaseMapRoad, isJunctionFacility, isNavigationConnectorRoad } from '../src/utils/junction';

type TestCase = {
  name: string;
  run: () => void;
};

function assert(condition: unknown, message: string): void {
  if (!condition) throw new Error(message);
}

function approxEqual(a: number, b: number, tolerance = 1e-6): boolean {
  return Math.abs(a - b) <= tolerance;
}

const destination: Destination = {
  id: 'dest-test',
  name: 'Test Campus',
  type: 'campus',
  category: 'test',
  tags: [],
  description: 'regression test destination',
  coverImage: '',
  location: { lat: 30, lng: 114, address: 'test', city: 'test' },
  hotScore: 0,
  rating: 0,
  ratingCount: 0,
  visitCount: 0,
};

const facilities: Facility[] = [
  { id: 'gate-1', destinationId: destination.id, name: 'Gate 1', category: 'information', lat: 30.0, lng: 114.0, is_gate: true },
  { id: 'gate-2', destinationId: destination.id, name: 'Gate 2', category: 'information', lat: 30.0, lng: 114.01, is_gate: true },
  { id: 'a', destinationId: destination.id, name: 'Point A', category: 'building', lat: 30.0, lng: 114.001 },
  { id: 'b', destinationId: destination.id, name: 'Point B', category: 'building', lat: 30.0, lng: 114.002 },
  { id: 'c', destinationId: destination.id, name: 'Point C', category: 'building', lat: 30.001, lng: 114.002 },
  { id: 'cafe-1', destinationId: destination.id, name: 'Cafe', category: 'cafe', lat: 30.0, lng: 114.003 },
  { id: 'restroom-1', destinationId: destination.id, name: 'Restroom', category: 'restroom', lat: 30.001, lng: 114.003 },
  { id: 'closer-non-gate', destinationId: destination.id, name: 'Closer Non Gate', category: 'building', lat: 30.0, lng: 114.00005 },
];

const roads: Road[] = [
  {
    id: 'r-ga',
    destinationId: destination.id,
    name: 'gate-a',
    fromFacilityId: 'gate-1',
    toFacilityId: 'a',
    distance: 100,
    congestionFactor: 1,
    transportTypes: ['walk', 'bicycle'],
    isBidirectional: true,
    polyline: [{ lat: 30.0, lng: 114.0 }, { lat: 30.0, lng: 114.0005 }, { lat: 30.0, lng: 114.001 }],
  },
  {
    id: 'r-ab',
    destinationId: destination.id,
    name: 'a-b',
    fromFacilityId: 'a',
    toFacilityId: 'b',
    distance: 100,
    congestionFactor: 0.1,
    transportTypes: ['walk'],
    isBidirectional: true,
  },
  {
    id: 'r-bc',
    destinationId: destination.id,
    name: 'b-c',
    fromFacilityId: 'b',
    toFacilityId: 'c',
    distance: 100,
    congestionFactor: 0.1,
    transportTypes: ['walk', 'shuttle'],
    isBidirectional: true,
    polyline: [{ lat: 30.0, lng: 114.002 }, { lat: 30.0005, lng: 114.002 }, { lat: 30.001, lng: 114.002 }],
  },
  {
    id: 'r-ac',
    destinationId: destination.id,
    name: 'a-c-direct',
    fromFacilityId: 'a',
    toFacilityId: 'c',
    distance: 250,
    congestionFactor: 1,
    transportTypes: ['walk'],
    isBidirectional: true,
  },
  {
    id: 'r-b-cafe',
    destinationId: destination.id,
    name: 'b-cafe',
    fromFacilityId: 'b',
    toFacilityId: 'cafe-1',
    distance: 90,
    congestionFactor: 1,
    transportTypes: ['walk'],
    isBidirectional: true,
  },
  {
    id: 'r-b-restroom',
    destinationId: destination.id,
    name: 'b-restroom',
    fromFacilityId: 'b',
    toFacilityId: 'restroom-1',
    distance: 120,
    congestionFactor: 1,
    transportTypes: ['walk'],
    isBidirectional: true,
  },
];

const tests: TestCase[] = [
  {
    name: 'selectNavigationGate prioritizes gate candidates',
    run: () => {
      clearRouteCache();
      const gate = selectNavigationGate(destination.id, 30.0, 114.00002, facilities);
      assert(gate?.id === 'gate-1', `expected gate-1, got ${gate?.id}`);
    },
  },
  {
    name: 'selectNavigationGate falls back when no gates',
    run: () => {
      clearRouteCache();
      const noGateFacilities = facilities.map((f) => ({ ...f, is_gate: false }));
      const pick = selectNavigationGate(destination.id, 30.001, 114.0032, noGateFacilities);
      assert(pick?.id === 'restroom-1', `expected restroom-1, got ${pick?.id}`);
    },
  },
  {
    name: 'planRoute differs by strategy (fastest vs shortest)',
    run: () => {
      clearRouteCache();
      const shortest = planRoute(destination.id, 'a', 'c', facilities, roads, true, 'walk', 'shortest');
      const fastest = planRoute(destination.id, 'a', 'c', facilities, roads, true, 'walk', 'fastest');
      assert(shortest !== null && fastest !== null, 'expected both paths');
      assert(approxEqual(shortest!.totalDistance, 200), `shortest distance expected 200, got ${shortest!.totalDistance}`);
      assert(approxEqual(fastest!.totalDistance, 250), `fastest distance expected 250, got ${fastest!.totalDistance}`);
      const shortestIds = shortest!.path.map((n) => n.id);
      const fastestIds = fastest!.path.map((n) => n.id);
      assert(shortestIds.includes('b'), 'shortest path should pass through b');
      assert(fastestIds.length === 2 && fastestIds[0] === 'a' && fastestIds[1] === 'c', `fastest path should be direct a->c, got ${fastestIds.join('->')}`);
    },
  },
  {
    name: 'planGateNavigation returns external + internal route',
    run: () => {
      clearRouteCache();
      const gate = facilities.find((f) => f.id === 'gate-1')!;
      const result = planGateNavigation(30.0003, 114.0002, destination, gate, 'c', facilities, roads, 'walk', 'fastest');
      assert(result.hasInternalRoute === true, 'expected hasInternalRoute=true');
      assert(result.internalDistance > 0, 'expected internalDistance > 0');
      assert(result.polyline.length > result.externalLine.length, 'expected merged polyline to include internal path');
      assert((result.internalSegments?.length ?? 0) > 0, 'expected internal segments');
    },
  },
  {
    name: 'findNearbyReachableFacilities filters and sorts',
    run: () => {
      clearRouteCache();
      const nearby = findNearbyReachableFacilities(destination.id, 'b', ['cafe', 'restroom'], facilities, roads, 'walk', 'shortest');
      assert(nearby.length === 2, `expected 2 nearby items, got ${nearby.length}`);
      assert(nearby[0].facility.id === 'cafe-1', `expected cafe first, got ${nearby[0].facility.id}`);
      assert(nearby[1].facility.id === 'restroom-1', `expected restroom second, got ${nearby[1].facility.id}`);
      assert(nearby[0].distance <= nearby[1].distance, 'nearby results should be sorted by distance');
    },
  },
  {
    name: 'planMultiPointRoute returns to the first selected point',
    run: () => {
      clearRouteCache();
      const result = planMultiPointRoute(destination.id, 'a', ['b', 'cafe-1'], facilities, roads, false, 'walk', true, 'shortest');
      assert(result !== null, 'expected multi-point route');
      assert(result!.path[0].id === 'a', `expected route to start at first selected point a, got ${result!.path[0].id}`);
      assert(result!.path[result!.path.length - 1].id === 'a', `expected route to return to first selected point a, got ${result!.path[result!.path.length - 1].id}`);
      const pathIds = new Set(result!.path.map((n) => n.id));
      assert(pathIds.has('a') && pathIds.has('b') && pathIds.has('cafe-1'), `path should include all key nodes, got ${Array.from(pathIds).join(',')}`);
      assert(!pathIds.has('gate-1'), 'multi-point route should not inject navigation gate as the start');
    },
  },
  {
    name: 'walking multi-point route can return over one-way campus roads',
    run: () => {
      clearRouteCache();
      const oneWayRoads = roads.map((road) => (
        road.id === 'r-bc' ? { ...road, isBidirectional: false } : road
      ));
      const result = planMultiPointRoute(destination.id, 'b', ['c'], facilities, oneWayRoads, false, 'walk', true, 'shortest');
      assert(result !== null, 'expected walking route to return over one-way road');
      assert(result!.path[0].id === 'b', `expected route to start at b, got ${result!.path[0].id}`);
      assert(result!.path[result!.path.length - 1].id === 'b', `expected route to return to b, got ${result!.path[result!.path.length - 1].id}`);
    },
  },
  {
    name: 'junction facilities are detected for UI filtering',
    run: () => {
      assert(isJunctionFacility({ id: 'fac-rn-001', name: 'Any' }), 'fac-rn-* should be hidden as junction');
      assert(isJunctionFacility({ id: 'fac-001', name: '路网节点-1' }), '路网节点-* should be hidden as junction');
      assert(isJunctionFacility({ id: 'fac-001', name: 'OSM道路点-1' }), 'OSM道路点-* should be hidden as junction');
      assert(isJunctionFacility({ id: 'fac-001', name: '路网节点-1' }), '路网节点-* should be hidden as junction');
      assert(isJunctionFacility({ id: 'syn-pt-001', name: 'Junction', category: 'road' }), 'syn-pt-* should be hidden as junction');
      assert(isJunctionFacility({ id: 'fac-001', name: 'Junction', category: 'road' }), 'Junction road facilities should be hidden');
      assert(!isJunctionFacility({ id: 'fac-001', name: '教学楼' }), 'normal facilities should remain visible');
    },
  },
  {
    name: 'connector roads are hidden from base map only',
    run: () => {
      assert(isFacilityConnectorRoad({ id: 'syn-fac-00001', name: '瑞幸咖啡' }), 'syn-fac-* should be treated as facility connector');
      assert(isFacilityConnectorRoad({ id: 'road-pbf-0001', name: '设施接入道路' }), '设施接入道路 should be treated as facility connector');
      assert(isNavigationConnectorRoad({ id: 'fixb0010001', name: '自行车导航连接线' }), 'fixb* should be treated as navigation connector');
      assert(isNavigationConnectorRoad({ id: 'road-pbf-0002', name: '导航连接线' }), '导航连接线 should be treated as navigation connector');
      assert(isHiddenBaseMapRoad({ id: 'syn-fac-00001', name: '瑞幸咖啡' }), 'facility connectors should be hidden in base road layer');
      assert(isHiddenBaseMapRoad({ id: 'fixc0010001', name: '导航连接线' }), 'navigation connectors should be hidden in base road layer');
      assert(!isHiddenBaseMapRoad({ id: 'road-001', name: '主路' }), 'normal roads should remain visible in base road layer');
    },
  },
  {
    name: 'summarizePathSegments and buildSegmentPolylines merge adjacent same mode',
    run: () => {
      const fakeResult: ShortestPathResult = {
        path: [
          { id: 'n1', name: 'n1', lat: 0, lng: 0 },
          { id: 'n2', name: 'n2', lat: 0, lng: 1 },
          { id: 'n3', name: 'n3', lat: 0, lng: 2 },
          { id: 'n4', name: 'n4', lat: 0, lng: 3 },
        ],
        totalDistance: 60,
        totalTime: 60,
        transportTypes: ['walk', 'walk', 'bicycle'],
        segmentModes: [
          { fromId: 'n1', toId: 'n2', transportType: 'walk', distance: 10, time: 10 },
          { fromId: 'n2', toId: 'n3', transportType: 'walk', distance: 20, time: 20 },
          { fromId: 'n3', toId: 'n4', transportType: 'bicycle', distance: 30, time: 30 },
        ],
      };
      const merged = summarizePathSegments(fakeResult);
      assert(merged.length === 2, `expected 2 merged segments, got ${merged.length}`);
      assert(merged[0].fromId === 'n1' && merged[0].toId === 'n3', 'first merged segment should be n1->n3');
      assert(merged[0].distance === 30 && merged[0].time === 30, 'first merged metrics should be 30/30');

      const polylines = buildSegmentPolylines(fakeResult);
      assert(polylines.length === 2, `expected 2 segment polylines, got ${polylines.length}`);
      assert(polylines[0].points.length === 3, `first polyline should have 3 points, got ${polylines[0].points.length}`);
    },
  },
  {
    name: 'buildDetailedPolyline respects reverse road polyline direction',
    run: () => {
      const fakeResult: ShortestPathResult = {
        path: [
          { id: 'c', name: 'Point C', lat: 30.001, lng: 114.002 },
          { id: 'b', name: 'Point B', lat: 30.0, lng: 114.002 },
        ],
        totalDistance: 100,
        totalTime: 100,
        transportTypes: ['walk'],
        segmentModes: [{ fromId: 'c', toId: 'b', transportType: 'walk', distance: 100, time: 100 }],
      };
      const points = buildDetailedPolyline(fakeResult, roads, facilities);
      assert(points.length >= 3, `expected at least 3 points with midpoint, got ${points.length}`);
      assert(approxEqual(points[0].lat, 30.001) && approxEqual(points[0].lng, 114.002), 'first point should be C');
      assert(approxEqual(points[points.length - 1].lat, 30.0) && approxEqual(points[points.length - 1].lng, 114.002), 'last point should be B');
    },
  },
];

let passed = 0;
for (const test of tests) {
  try {
    test.run();
    passed += 1;
    console.log(`PASS: ${test.name}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`FAIL: ${test.name}`);
    console.error(`  ${message}`);
  }
}

if (passed !== tests.length) {
  console.error(`Navigation regression failed: ${passed}/${tests.length} passed`);
  process.exit(1);
}

console.log(`Navigation regression passed: ${passed}/${tests.length}`);
