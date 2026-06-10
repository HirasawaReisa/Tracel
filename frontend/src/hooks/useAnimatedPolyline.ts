import { useEffect, useMemo, useRef, useState } from 'react';

export type LatLngTuple = [number, number];

type SegmentPolyline<T extends { points: LatLngTuple[] }> = T;

const MIN_ROUTE_ANIMATION_MS = 900;
const MAX_ROUTE_ANIMATION_MS = 4200;
const ROUTE_ANIMATION_SPEED_MPS = 180;

function distanceMeters(a: LatLngTuple, b: LatLngTuple): number {
  const midLat = ((a[0] + b[0]) / 2) * Math.PI / 180;
  const dx = (b[1] - a[1]) * 111320 * Math.cos(midLat);
  const dy = (b[0] - a[0]) * 110540;
  return Math.sqrt(dx * dx + dy * dy);
}

function polylineLength(points: LatLngTuple[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += distanceMeters(points[i - 1], points[i]);
  }
  return total;
}

function routeKey(points: LatLngTuple[]): string {
  if (points.length === 0) return 'empty';
  const first = points[0];
  const last = points[points.length - 1];
  const length = Math.round(polylineLength(points));
  return `${points.length}:${first[0].toFixed(6)},${first[1].toFixed(6)}:${last[0].toFixed(6)},${last[1].toFixed(6)}:${length}`;
}

function animationDuration(points: LatLngTuple[]): number {
  const byLength = polylineLength(points) / ROUTE_ANIMATION_SPEED_MPS * 1000;
  return Math.min(MAX_ROUTE_ANIMATION_MS, Math.max(MIN_ROUTE_ANIMATION_MS, byLength));
}

export function clipPolylineByProgress(points: LatLngTuple[], progress: number): LatLngTuple[] {
  if (points.length <= 1 || progress >= 1) return points;
  if (progress <= 0) return points.length > 0 ? [points[0]] : [];

  const total = polylineLength(points);
  if (total <= 0) return points;

  const target = total * progress;
  let walked = 0;
  const out: LatLngTuple[] = [points[0]];

  for (let i = 1; i < points.length; i += 1) {
    const from = points[i - 1];
    const to = points[i];
    const segment = distanceMeters(from, to);
    if (walked + segment <= target) {
      out.push(to);
      walked += segment;
      continue;
    }

    const ratio = segment <= 0 ? 1 : (target - walked) / segment;
    out.push([
      from[0] + (to[0] - from[0]) * ratio,
      from[1] + (to[1] - from[1]) * ratio,
    ]);
    return out;
  }

  return points;
}

export function clipSegmentPolylinesByProgress<T extends { points: LatLngTuple[] }>(
  segments: Array<SegmentPolyline<T>>,
  progress: number
): Array<SegmentPolyline<T>> {
  if (segments.length === 0 || progress >= 1) return segments;
  if (progress <= 0) {
    const first = segments[0];
    return first?.points.length ? [{ ...first, points: [first.points[0]] }] : [];
  }

  const total = segments.reduce((sum, segment) => sum + polylineLength(segment.points), 0);
  if (total <= 0) return segments;

  let remaining = total * progress;
  const out: Array<SegmentPolyline<T>> = [];

  for (const segment of segments) {
    const length = polylineLength(segment.points);
    if (remaining >= length) {
      out.push(segment);
      remaining -= length;
      continue;
    }

    if (remaining > 0) {
      out.push({ ...segment, points: clipPolylineByProgress(segment.points, remaining / Math.max(length, 1e-6)) });
    }
    break;
  }

  return out;
}

export function useAnimatedPolyline(points: LatLngTuple[]): { points: LatLngTuple[]; progress: number } {
  const key = useMemo(() => routeKey(points), [points]);
  const duration = useMemo(() => animationDuration(points), [points]);
  const [animation, setAnimation] = useState(() => ({ key, progress: points.length > 1 ? 0 : 1 }));
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    if (points.length <= 1) {
      return undefined;
    }

    const start = performance.now();
    const tick = (now: number) => {
      const next = Math.min(1, (now - start) / duration);
      setAnimation({ key, progress: next });
      if (next < 1) frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);

    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    };
  }, [duration, key, points.length]);

  const progress = animation.key === key ? animation.progress : points.length > 1 ? 0 : 1;
  const clipped = useMemo(() => clipPolylineByProgress(points, progress), [points, progress]);
  return { points: clipped, progress };
}
