/**
 * 混合交通时间估算
 */

import type { TransportType } from './types';

export interface TransportConfig {
  walkSpeed: number;       // m/s，默认 1.4（步行）
  bicycleSpeed: number;    // m/s，默认 4.0（自行车）
  shuttleSpeed: number;    // m/s，默认 5（电瓶车）
  shuttleWaitTime: number; // 平均等待时间（秒），默认 180（3分钟）
  carSpeed: number;        // m/s，默认 13.9（约50km/h）
  carWaitTime: number;     // 平均等待/找车位时间（秒），默认 300（5分钟）
  busSpeed: number;        // m/s，默认 8（约29km/h）
  busWaitTime: number;     // 平均等待时间（秒），默认 300（5分钟）
}

const DEFAULT_TRANSPORT_CONFIG: TransportConfig = {
  walkSpeed: 1.4,
  bicycleSpeed: 4.0,
  shuttleSpeed: 5,
  shuttleWaitTime: 180,
  carSpeed: 13.9,
  carWaitTime: 300,
  busSpeed: 8,
  busWaitTime: 300,
};

/**
 * 估算交通时间
 */
export function estimateTransportTime(
  distance: number,
  type: TransportType,
  config: TransportConfig = DEFAULT_TRANSPORT_CONFIG
): number {
  switch (type) {
    case 'walk':
      return distance / config.walkSpeed;
    case 'bicycle':
      return distance / config.bicycleSpeed;
    case 'shuttle':
      return config.shuttleWaitTime + distance / config.shuttleSpeed;
    case 'car':
      return config.carWaitTime + distance / config.carSpeed;
    case 'bus':
      return config.busWaitTime + distance / config.busSpeed;
  }
}
