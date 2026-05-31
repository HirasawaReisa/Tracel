import type { TransportType } from './types';

export interface TransportConfig {
  walkSpeed: number;
  bicycleSpeed: number;
  shuttleSpeed: number;
  shuttleWaitTime: number;
}

const DEFAULT_TRANSPORT_CONFIG: TransportConfig = {
  walkSpeed: 1.4,
  bicycleSpeed: 4.0,
  shuttleSpeed: 5,
  shuttleWaitTime: 180,
};

export function getTransportBaseSpeed(
  type: TransportType,
  config: TransportConfig = DEFAULT_TRANSPORT_CONFIG
): number {
  switch (type) {
    case 'walk':
      return config.walkSpeed;
    case 'bicycle':
      return config.bicycleSpeed;
    case 'shuttle':
      return config.shuttleSpeed;
    default:
      return config.walkSpeed;
  }
}

export function getTransportWaitTime(
  type: TransportType,
  config: TransportConfig = DEFAULT_TRANSPORT_CONFIG
): number {
  switch (type) {
    case 'shuttle':
      return config.shuttleWaitTime;
    default:
      return 0;
  }
}

export function estimateTransportTime(
  distance: number,
  type: TransportType,
  config: TransportConfig = DEFAULT_TRANSPORT_CONFIG
): number {
  const speed = Math.max(1e-6, getTransportBaseSpeed(type, config));
  const wait = getTransportWaitTime(type, config);
  return wait + distance / speed;
}
