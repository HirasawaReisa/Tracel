import React from 'react';
import { useMap } from 'react-leaflet';
import { toGcj02Array } from '../../utils/coordTransform';

const EPSILON = 0.00001;
const MIN_DURATION = 0.28;
const MAX_DURATION = 1.2;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const dx = (bLng - aLng) * 111320 * Math.cos(((aLat + bLat) / 2) * Math.PI / 180);
  const dy = (bLat - aLat) * 110540;
  return Math.sqrt(dx * dx + dy * dy);
}

const MapViewSync: React.FC<{
  center: [number, number];
  zoom: number;
}> = ({ center, zoom }) => {
  const map = useMap();
  const [lat, lng] = center;
  const animTokenRef = React.useRef(0);
  const userInterruptedRef = React.useRef(false);

  React.useEffect(() => {
    const onUserIntent = () => {
      userInterruptedRef.current = true;
      map.stop();
    };

    map.on('dragstart', onUserIntent);
    map.on('zoomstart', onUserIntent);
    map.on('mousedown', onUserIntent);
    map.on('touchstart', onUserIntent);
    map.on('wheel', onUserIntent);

    return () => {
      map.off('dragstart', onUserIntent);
      map.off('zoomstart', onUserIntent);
      map.off('mousedown', onUserIntent);
      map.off('touchstart', onUserIntent);
      map.off('wheel', onUserIntent);
    };
  }, [map]);

  React.useEffect(() => {
    const token = animTokenRef.current + 1;
    animTokenRef.current = token;
    userInterruptedRef.current = false;

    const [targetLat, targetLng] = toGcj02Array(lat, lng);
    const currentCenter = map.getCenter();
    const currentZoom = map.getZoom();
    const centerChanged = Math.abs(currentCenter.lat - targetLat) > EPSILON || Math.abs(currentCenter.lng - targetLng) > EPSILON;
    const zoomChanged = Math.abs(currentZoom - zoom) > 0.001;
    if (!(centerChanged || zoomChanged)) return;

    const dist = distanceMeters(currentCenter.lat, currentCenter.lng, targetLat, targetLng);
    const zoomDiff = Math.abs(currentZoom - zoom);
    const baseDuration = clamp(0.3 + dist / 9000 + zoomDiff * 0.09, MIN_DURATION, MAX_DURATION);
    const ease = clamp(0.18 + dist / 18000, 0.18, 0.36);

    map.stop();
    if (zoomDiff < 0.2 && dist <= 2500) {
      map.panTo([targetLat, targetLng], {
        animate: true,
        duration: clamp(baseDuration * 0.8, MIN_DURATION, 0.75),
        easeLinearity: ease,
      });
      return;
    }

    if (dist > 9000 && zoomDiff > 1.2) {
      const overviewZoom = Math.min(currentZoom, zoom, 14);
      map.flyTo([targetLat, targetLng], overviewZoom, {
        animate: true,
        duration: clamp(baseDuration * 0.55, MIN_DURATION, 0.7),
        easeLinearity: ease,
      });
      map.once('moveend', () => {
        if (animTokenRef.current !== token || userInterruptedRef.current) return;
        map.flyTo([targetLat, targetLng], zoom, {
          animate: true,
          duration: clamp(baseDuration * 0.7, 0.35, MAX_DURATION),
          easeLinearity: ease,
        });
      });
      return;
    }

    map.flyTo([targetLat, targetLng], zoom, {
      animate: true,
      duration: baseDuration,
      easeLinearity: ease,
    });
  }, [map, lat, lng, zoom]);

  return null;
};

export default MapViewSync;
