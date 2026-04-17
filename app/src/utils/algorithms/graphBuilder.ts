/**
 * 图构建工具（从设施数据/道路数据构建图）
 */

import { Graph } from './graph';
import type { GraphEdge } from './graph';
import type { TransportType } from './types';
import { simpleDistance } from './graph';
import { estimateTransportTime } from './transport';

/**
 * 从道路数据构建图（第七阶段：管理员编辑道路网络）
 * 每条 Road 定义两个设施/大门节点之间的连通关系
 * 图只包含被道路连接的节点，未被连接的设施不可达
 */
export function buildGraphFromRoads(
  facilities: Array<{ id: string; name: string; lat: number; lng: number; floor?: number }>,
  roads: Array<{
    fromFacilityId: string;
    toFacilityId: string;
    distance: number;
    transportTypes: TransportType[];
    isBidirectional: boolean;
  }>
): Graph {
  const graph = new Graph();

  // 添加所有设施节点（包括大门）
  for (const fac of facilities) {
    graph.addNode({
      id: fac.id,
      name: fac.name,
      lat: fac.lat,
      lng: fac.lng,
      floor: fac.floor,
    });
  }

  // 根据道路添加边
  for (const road of roads) {
    // 跳过设施不存在的道路
    const fromExists = facilities.some(f => f.id === road.fromFacilityId);
    const toExists = facilities.some(f => f.id === road.toFacilityId);
    if (!fromExists || !toExists) continue;

    // 取道路允许的交通方式中第一个（简化处理）
    const primaryTransport = road.transportTypes[0] || 'walk';

    // 正向边
    const forwardEdge: GraphEdge = {
      from: road.fromFacilityId,
      to: road.toFacilityId,
      distance: road.distance,
      time: estimateTransportTime(road.distance, primaryTransport),
      transportType: primaryTransport,
    };

    if (road.isBidirectional) {
      graph.addEdge(forwardEdge);
    } else {
      graph.addDirectedEdge(forwardEdge);
    }
  }

  return graph;
}

/**
 * 构建图（从设施数据，按距离自动连边）
 * @deprecated 推荐使用 buildGraphFromRoads
 */
export function buildGraphFromFacilities(
  facilities: Array<{ id: string; name: string; lat: number; lng: number; floor?: number }>,
  maxEdgeDistance: number = 500 // 米
): Graph {
  const graph = new Graph();

  // 添加节点
  for (const fac of facilities) {
    graph.addNode({
      id: fac.id,
      name: fac.name,
      lat: fac.lat,
      lng: fac.lng,
      floor: fac.floor,
    });
  }

  // 添加边（基于距离）
  const nodes = graph.getAllNodes();
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const dist = simpleDistance(
        nodes[i].lat,
        nodes[i].lng,
        nodes[j].lat,
        nodes[j].lng
      );

      if (dist <= maxEdgeDistance) {
        const time = estimateTransportTime(dist, 'walk');
        graph.addEdge({
          from: nodes[i].id,
          to: nodes[j].id,
          distance: dist,
          time,
          transportType: 'walk',
        });
      }
    }
  }

  return graph;
}
