import type { TransportType } from './types';

export interface GraphNode {
  id: string;
  name: string;
  lat: number;
  lng: number;
  floor?: number;
}

export interface GraphEdge {
  from: string;
  to: string;
  distance: number;
  time: number;
  transportType: TransportType;
  roadId?: string;
}

export class Graph {
  private nodes: Map<string, GraphNode> = new Map();
  private edges: Map<string, GraphEdge[]> = new Map();

  addNode(node: GraphNode): void {
    this.nodes.set(node.id, node);
    if (!this.edges.has(node.id)) this.edges.set(node.id, []);
  }

  addEdge(edge: GraphEdge): void {
    this.edges.get(edge.from)?.push(edge);
    this.edges.get(edge.to)?.push({
      from: edge.to,
      to: edge.from,
      distance: edge.distance,
      time: edge.time,
      transportType: edge.transportType,
      roadId: edge.roadId,
    });
  }

  addDirectedEdge(edge: GraphEdge): void {
    this.edges.get(edge.from)?.push(edge);
  }

  getNeighbors(nodeId: string): GraphEdge[] {
    return this.edges.get(nodeId) ?? [];
  }

  getNode(nodeId: string): GraphNode | undefined {
    return this.nodes.get(nodeId);
  }

  getAllNodes(): GraphNode[] {
    return Array.from(this.nodes.values());
  }
}

export function haversineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const r = 6371000;
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const dPhi = ((lat2 - lat1) * Math.PI) / 180;
  const dLambda = ((lng2 - lng1) * Math.PI) / 180;

  const a =
    Math.sin(dPhi / 2) * Math.sin(dPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) * Math.sin(dLambda / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return r * c;
}

export function simpleDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dx = (lng2 - lng1) * 111320 * Math.cos(((lat1 + lat2) / 2) * Math.PI / 180);
  const dy = (lat2 - lat1) * 110540;
  return Math.sqrt(dx * dx + dy * dy);
}
