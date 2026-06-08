export function isJunctionFacility(facility: { id: string; name?: string | null; category?: string | null }): boolean {
  const name = facility.name ?? '';
  return (
    facility.id.startsWith('fac-rn-') ||
    facility.id.startsWith('syn-pt-') ||
    name.startsWith('路网节点-') ||
    name.startsWith('OSM道路点-') ||
    (name === 'Junction' && facility.category === 'road')
  );
}

export function isHiddenBaseMapRoad(road: { name?: string | null }): boolean {
  return (road.name ?? '') === '设施接入道路';
}
