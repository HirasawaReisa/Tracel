/**
 * WGS-84 <-> GCJ-02 坐标转换
 *
 * 高德地图瓦片使用 GCJ-02 坐标系，而 OSM 数据通常是 WGS-84。
 * 直接将 WGS-84 坐标绘制在高德底图上会产生约 100~500 米偏移。
 * 因此在传入 Leaflet Marker / Polyline 前需要先转换到 GCJ-02。
 */

const PI = Math.PI;
const A = 6378245.0; // semi-major axis
const EE = 0.006693421622965943; // eccentricity squared // 扁率
const GCJ_CACHE_LIMIT = 200000;
const gcjCache = new Map<string, [number, number]>();

function toKey(lat: number, lng: number): string {
  return `${lat.toFixed(7)},${lng.toFixed(7)}`;
}

function cachePut(key: string, value: [number, number]): void {
  gcjCache.set(key, value);
  if (gcjCache.size > GCJ_CACHE_LIMIT) {
    const firstKey = gcjCache.keys().next().value;
    if (firstKey) gcjCache.delete(firstKey);
  }
}

function outOfChina(lat: number, lng: number): boolean {
  return !(lng > 73.66 && lng < 135.05 && lat > 3.86 && lat < 53.55);
}

function transformLat(x: number, y: number): number {
  let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
  ret += (20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0 / 3.0;
  ret += (20.0 * Math.sin(y * PI) + 40.0 * Math.sin(y / 3.0 * PI)) * 2.0 / 3.0;
  ret += (160.0 * Math.sin(y / 12.0 * PI) + 320.0 * Math.sin(y * PI / 30.0)) * 2.0 / 3.0;
  return ret;
}

function transformLng(x: number, y: number): number {
  let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
  ret += (20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0 / 3.0;
  ret += (20.0 * Math.sin(x * PI) + 40.0 * Math.sin(x / 3.0 * PI)) * 2.0 / 3.0;
  ret += (150.0 * Math.sin(x / 12.0 * PI) + 300.0 * Math.sin(x / 30.0 * PI)) * 2.0 / 3.0;
  return ret;
}

/**
 * WGS-84 -> GCJ-02
 * @param wgsLat WGS-84 纬度
 * @param wgsLng WGS-84 经度
 * @returns GCJ-02 坐标 [lat, lng]
 */
export function wgs84ToGcj02(wgsLat: number, wgsLng: number): [number, number] {
  if (outOfChina(wgsLat, wgsLng)) {
    return [wgsLat, wgsLng];
  }
  let dLat = transformLat(wgsLng - 105.0, wgsLat - 35.0);
  let dLng = transformLng(wgsLng - 105.0, wgsLat - 35.0);
  const radLat = (wgsLat / 180.0) * PI;
  let magic = Math.sin(radLat);
  magic = 1 - EE * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180.0) / (((A * (1 - EE)) / (magic * sqrtMagic)) * PI);
  dLng = (dLng * 180.0) / ((A / sqrtMagic) * Math.cos(radLat) * PI);
  return [wgsLat + dLat, wgsLng + dLng];
}

/**
 * GCJ-02 -> WGS-84（反向转换，常用于 GPS 定位等场景）
 * @param gcjLat GCJ-02 纬度
 * @param gcjLng GCJ-02 经度
 * @returns WGS-84 坐标 [lat, lng]
 */
export function gcj02ToWgs84(gcjLat: number, gcjLng: number): [number, number] {
  if (outOfChina(gcjLat, gcjLng)) {
    return [gcjLat, gcjLng];
  }
  let dLat = transformLat(gcjLng - 105.0, gcjLat - 35.0);
  let dLng = transformLng(gcjLng - 105.0, gcjLat - 35.0);
  const radLat = (gcjLat / 180.0) * PI;
  let magic = Math.sin(radLat);
  magic = 1 - EE * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180.0) / (((A * (1 - EE)) / (magic * sqrtMagic)) * PI);
  dLng = (dLng * 180.0) / ((A / sqrtMagic) * Math.cos(radLat) * PI);
  return [gcjLat - dLat, gcjLng - dLng];
}

/**
 * 便捷函数：将 WGS-84 坐标转换为 Leaflet 使用的 [lat, lng]（GCJ-02）
 */
export function toGcj02Array(wgsLat: number, wgsLng: number): [number, number] {
  const key = toKey(wgsLat, wgsLng);
  const cached = gcjCache.get(key);
  if (cached) return cached;
  const converted = wgs84ToGcj02(wgsLat, wgsLng);
  cachePut(key, converted);
  return converted;
}

/**
 * 批量转换 polyline 坐标点
 */
export function transformPolyline(
  points: Array<{ lat: number; lng: number }>
): Array<[number, number]> {
  const converted: Array<[number, number]> = new Array(points.length);
  for (let i = 0; i < points.length; i++) {
    converted[i] = toGcj02Array(points[i].lat, points[i].lng);
  }
  return converted;
}
