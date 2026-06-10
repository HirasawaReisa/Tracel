export function isJunctionFacility(facility: { id: string; name?: string | null; category?: string | null }): boolean {
  const name = facility.name ?? '';
  return (
    facility.id.startsWith('fac-rn-') ||
    facility.id.startsWith('syn-pt-') ||
    name.startsWith('路网节点-') ||
    name.startsWith('OSM道路点') ||
    name.startsWith('璺綉鑺傜偣-') ||
    name.startsWith('OSM閬撹矾鐐?') ||
    (name === 'Junction' && facility.category === 'road')
  );
}

export function isFacilityConnectorRoad(road: { id?: string | null; name?: string | null }): boolean {
  const id = road.id ?? '';
  const name = road.name ?? '';
  return (
    id.startsWith('syn-fac-') ||
    name === '设施接入道路' ||
    name === '璁炬柦鎺ュ叆閬撹矾'
  );
}

export function isNavigationConnectorRoad(road: { id?: string | null; name?: string | null }): boolean {
  const id = road.id ?? '';
  const name = road.name ?? '';
  return (
    /^fix[bcdeg]\d{3}/.test(id) ||
    name === '导航连接线' ||
    name === '自行车导航连接线' ||
    name === '瀵艰埅杩炴帴绾?'
  );
}

export function isHiddenBaseMapRoad(road: { id?: string | null; name?: string | null }): boolean {
  return isFacilityConnectorRoad(road) || isNavigationConnectorRoad(road);
}
