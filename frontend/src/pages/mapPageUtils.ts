import L from 'leaflet';
import type { DestinationType } from '../types';
import type { NavigationMode, TransportType } from '../utils/algorithms';

const METERS_PER_ARROW = 120;

export const NEARBY_CATEGORY_WHITELIST = [
  'supermarket', 'restroom', 'restaurant', 'parking', 'firstaid', 'gift_shop',
  'cafe', 'playground', 'library', 'canteen', 'information', 'atm',
];

export function segmentColor(mode: TransportType): string {
  if (mode === 'walk') return '#0ea5e9';
  if (mode === 'bicycle') return '#16a34a';
  if (mode === 'shuttle') return '#f97316';
  return '#0ea5e9';
}

export const SEGMENT_LEGEND_ITEMS: Array<{ mode: TransportType; label: string; color: string }> = [
  { mode: 'walk', label: '步行', color: segmentColor('walk') },
  { mode: 'bicycle', label: '自行车', color: segmentColor('bicycle') },
  { mode: 'shuttle', label: '电瓶车', color: segmentColor('shuttle') },
];

export function getAllowedNavigationModes(destinationType?: DestinationType): NavigationMode[] {
  return destinationType === 'scenic'
    ? ['shuttle_only', 'auto_fastest_mix']
    : ['bicycle_only', 'auto_fastest_mix'];
}

export function getPreferredTransportFromMode(
  mode: NavigationMode,
  destinationType?: DestinationType
): TransportType {
  switch (mode) {
    case 'bicycle_only':
      return 'bicycle';
    case 'shuttle_only':
      return 'shuttle';
    case 'auto_fastest_mix':
      return destinationType === 'scenic' ? 'shuttle' : 'bicycle';
    default:
      return 'walk';
  }
}

export function computeMultiRouteArrows(route: [number, number][]): Array<{ position: [number, number]; angle: number }> {
  if (route.length < 2) return [];

  const arrows: Array<{ position: [number, number]; angle: number }> = [];
  let accumulatedDistance = 0;

  for (let i = 1; i < route.length; i++) {
    const prev = route[i - 1];
    const curr = route[i];
    const prevLatLng = L.latLng(prev[0], prev[1]);
    const currLatLng = L.latLng(curr[0], curr[1]);
    const segmentDistance = prevLatLng.distanceTo(currLatLng);
    accumulatedDistance += segmentDistance;

    const isLast = i === route.length - 1;
    if (accumulatedDistance < METERS_PER_ARROW && !isLast) continue;

    const p0 = L.CRS.EPSG3857.project(prevLatLng);
    const p1 = L.CRS.EPSG3857.project(currLatLng);
    const dx = p1.x - p0.x;
    const dy = p0.y - p1.y;
    if (dx === 0 && dy === 0) continue;

    const mid: [number, number] = [(prev[0] + curr[0]) / 2, (prev[1] + curr[1]) / 2];
    const angle = Math.atan2(dy, dx) * 180 / Math.PI;
    arrows.push({ position: mid, angle });
    accumulatedDistance = 0;
  }

  return arrows;
}

export function buildRoutePreviewImage(route: [number, number][], title?: string): string | null {
  if (!route || route.length < 2) return null;
  const width = 900;
  const height = 520;
  const padding = 48;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const lats = route.map((p) => p[0]);
  const lngs = route.map((p) => p[1]);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const latSpan = Math.max(maxLat - minLat, 1e-6);
  const lngSpan = Math.max(maxLng - minLng, 1e-6);
  const drawW = width - padding * 2;
  const drawH = height - padding * 2;

  const project = (lat: number, lng: number): [number, number] => {
    const x = padding + ((lng - minLng) / lngSpan) * drawW;
    const y = height - padding - ((lat - minLat) / latSpan) * drawH;
    return [x, y];
  };

  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#eff6ff');
  bg.addColorStop(1, '#f8fafc');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#dbeafe';
  ctx.lineWidth = 1;
  for (let i = 0; i < 8; i++) {
    const y = padding + (drawH / 7) * i;
    ctx.beginPath();
    ctx.moveTo(padding, y);
    ctx.lineTo(width - padding, y);
    ctx.stroke();
  }

  ctx.beginPath();
  route.forEach((point, idx) => {
    const [x, y] = project(point[0], point[1]);
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = '#0ea5e9';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();

  const [sx, sy] = project(route[0][0], route[0][1]);
  const [ex, ey] = project(route[route.length - 1][0], route[route.length - 1][1]);

  ctx.fillStyle = '#16a34a';
  ctx.beginPath();
  ctx.arc(sx, sy, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(ex, ey, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(title || '导航路线图', padding, 34);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText('绿色为起点，红色为终点', padding, height - 16);

  return canvas.toDataURL('image/png');
}
