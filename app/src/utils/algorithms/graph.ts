/**
 * 图数据结构
 */

import type { TransportType } from './types';

// ==================== 图数据结构 ====================

/**
 * 图节点（设施）
 */
export interface GraphNode {
  id: string;
  name: string;
  lat: number;
  lng: number;
  floor?: number; // 楼层（用于室内导航）
}

/**
 * 图边（路径）
 */
export interface GraphEdge {
  from: string;
  to: string;
  distance: number; // 米
  time: number; // 秒（按步行速度估算）
  transportType: TransportType;
}

/**
 * 图
 */
export class Graph {
  private nodes: Map<string, GraphNode> = new Map();
  private edges: Map<string, GraphEdge[]> = new Map(); // adjacency list

  addNode(node: GraphNode): void {
    this.nodes.set(node.id, node);
    if (!this.edges.has(node.id)) {
      this.edges.set(node.id, []);
    }
  }

  addEdge(edge: GraphEdge): void {
    // 双向边
    this.edges.get(edge.from)?.push(edge);
    this.edges.get(edge.to)?.push({
      from: edge.to,
      to: edge.from,
      distance: edge.distance,
      time: edge.time,
      transportType: edge.transportType,
    });
  }

  addDirectedEdge(edge: GraphEdge): void {
    // 仅单向边
    this.edges.get(edge.from)?.push(edge);
  }

  getNeighbors(nodeId: string): GraphEdge[] {
    return this.edges.get(nodeId) || [];
  }

  getNode(nodeId: string): GraphNode | undefined {
    return this.nodes.get(nodeId);
  }

  getAllNodes(): GraphNode[] {
    return Array.from(this.nodes.values());
  }
}

// ==================== 距离计算 ====================

/**
 * 计算两点间直线距离（Haversine公式，单位：米）
 */
export function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000; // 地球半径（米）
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lng2 - lng1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

/**
 * 计算两点间直线距离（简化版，小范围适用）
 */
export function simpleDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dx = (lng2 - lng1) * 111320 * Math.cos(((lat1 + lat2) / 2) * Math.PI / 180);
  const dy = (lat2 - lat1) * 110540;
  return Math.sqrt(dx * dx + dy * dy);
}
