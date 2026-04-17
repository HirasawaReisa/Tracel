import React from 'react';
import { useMap } from 'react-leaflet';
import { toGcj02Array } from '../../utils/coordTransform';

/** 地图自动定位组件（WGS-84 → GCJ-02） */
const MapFlyTo: React.FC<{ center: [number, number]; zoom: number }> = ({ center, zoom }) => {
  const map = useMap();
  React.useEffect(() => {
    const gcj = toGcj02Array(center[0], center[1]);
    map.flyTo(gcj, zoom, { duration: 1.2 });
  }, [center[0], center[1], zoom]);
  return null;
};

export default MapFlyTo;
