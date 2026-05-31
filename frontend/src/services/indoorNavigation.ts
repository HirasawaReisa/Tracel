export type IndoorConnectorType = 'stairs' | 'elevator';

export interface IndoorFloor {
  level: number;
  label: string;
  width: number;
  height: number;
}

export interface IndoorRoomBlock {
  id: string;
  floor: number;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fill?: string;
  stroke?: string;
}

export interface IndoorDoorNode {
  id: string;
  floor: number;
  roomId: string;
  x: number;
  y: number;
}

export interface IndoorCorridorNode {
  id: string;
  floor: number;
  x: number;
  y: number;
}

export interface IndoorConnectorNode {
  id: string;
  floor: number;
  type: IndoorConnectorType;
  x: number;
  y: number;
}

export interface IndoorWallSegment {
  floor: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thickness?: number;
}

export interface IndoorWalkEdge {
  from: string;
  to: string;
  bidirectional?: boolean;
  weight?: number;
}

export interface IndoorConnectorEdge {
  from: string;
  to: string;
  connectorType: IndoorConnectorType;
  bidirectional?: boolean;
  weight?: number;
}

export type IndoorNodeKind = 'entrance' | 'door' | 'corridor' | 'connector';

export interface IndoorGraphNode {
  id: string;
  kind: IndoorNodeKind;
  floor: number;
  x: number;
  y: number;
  label: string;
  roomId?: string;
  connectorType?: IndoorConnectorType;
  isEntrance?: boolean;
}

export interface IndoorCorridorRect {
  floor: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface IndoorLayout {
  key: string;
  destinationId: string;
  buildingFacilityId: string;
  buildingName: string;
  entranceNodeId: string;
  floorHeight?: number;
  floors: IndoorFloor[];
  rooms: IndoorRoomBlock[];
  doors: IndoorDoorNode[];
  corridorNodes: IndoorCorridorNode[];
  connectorNodes: IndoorConnectorNode[];
  walkEdges: IndoorWalkEdge[];
  connectorEdges: IndoorConnectorEdge[];
  walls?: IndoorWallSegment[];
  corridorRects?: IndoorCorridorRect[];
}

export interface IndoorPathResult {
  pathNodeIds: string[];
  totalWeight: number;
}

function distance2D(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function findRoom(roomId: string, rooms: IndoorRoomBlock[]): IndoorRoomBlock | undefined {
  return rooms.find((room) => room.id === roomId);
}

export function getIndoorGraphNodes(layout: IndoorLayout): IndoorGraphNode[] {
  const roomNameMap = new Map(layout.rooms.map((room) => [room.id, room.name]));
  const nodes = [
    ...layout.corridorNodes.map((node): IndoorGraphNode => ({
      id: node.id,
      kind: node.id === layout.entranceNodeId ? 'entrance' : 'corridor',
      floor: node.floor,
      x: node.x,
      y: node.y,
      label: node.id === layout.entranceNodeId ? '大门' : '过道',
      isEntrance: node.id === layout.entranceNodeId,
    })),
    ...layout.doors.map((door): IndoorGraphNode => ({
      id: door.id,
      kind: 'door',
      floor: door.floor,
      x: door.x,
      y: door.y,
      roomId: door.roomId,
      label: `${roomNameMap.get(door.roomId) ?? door.roomId}门`,
    })),
    ...layout.connectorNodes.map((node): IndoorGraphNode => ({
      id: node.id,
      kind: 'connector',
      floor: node.floor,
      x: node.x,
      y: node.y,
      connectorType: node.type,
      label: node.type === 'stairs' ? '楼梯' : '电梯',
    })),
  ];
  return nodes;
}

function getNodeById(layout: IndoorLayout): Map<string, IndoorGraphNode> {
  return new Map(getIndoorGraphNodes(layout).map((node) => [node.id, node]));
}

function isWalkableKind(kind: IndoorNodeKind): boolean {
  return kind === 'entrance' || kind === 'door' || kind === 'corridor' || kind === 'connector';
}

export function validateIndoorLayoutStrict(layout: IndoorLayout): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const floors = new Set(layout.floors.map((f) => f.level));
  const nodeMap = getNodeById(layout);
  const connectorNodeMap = new Map(layout.connectorNodes.map((node) => [node.id, node]));
  const roomDoorCount = new Map<string, number>();

  if (!nodeMap.has(layout.entranceNodeId)) {
    errors.push(`entrance node "${layout.entranceNodeId}" not found in corridor/door/connector nodes`);
  } else {
    const entrance = nodeMap.get(layout.entranceNodeId)!;
    if (entrance.floor !== 1) errors.push('entrance node must be on floor 1');
    if (entrance.kind !== 'entrance' && entrance.kind !== 'corridor') errors.push('entrance node must be corridor-like');
  }

  for (const room of layout.rooms) {
    if (!floors.has(room.floor)) errors.push(`room "${room.id}" has invalid floor ${room.floor}`);
  }

  for (const door of layout.doors) {
    if (!floors.has(door.floor)) errors.push(`door "${door.id}" has invalid floor ${door.floor}`);
    const room = findRoom(door.roomId, layout.rooms);
    if (!room) {
      errors.push(`door "${door.id}" references missing room "${door.roomId}"`);
    } else if (room.floor !== door.floor) {
      errors.push(`door "${door.id}" floor mismatch with room "${room.id}"`);
    }
    roomDoorCount.set(door.roomId, (roomDoorCount.get(door.roomId) ?? 0) + 1);
  }

  for (const room of layout.rooms) {
    if ((roomDoorCount.get(room.id) ?? 0) < 1) {
      errors.push(`room "${room.id}" has no door`);
    }
  }

  const walkEdgesByNode = new Map<string, number>();
  const increaseWalkDegree = (id: string) => {
    walkEdgesByNode.set(id, (walkEdgesByNode.get(id) ?? 0) + 1);
  };

  for (const edge of layout.walkEdges) {
    const a = nodeMap.get(edge.from);
    const b = nodeMap.get(edge.to);
    if (!a || !b) {
      errors.push(`walkEdge "${edge.from}->${edge.to}" references missing node`);
      continue;
    }
    if (!isWalkableKind(a.kind) || !isWalkableKind(b.kind)) {
      errors.push(`walkEdge "${edge.from}->${edge.to}" has non-walkable endpoint`);
      continue;
    }
    if (a.floor !== b.floor) {
      errors.push(`walkEdge "${edge.from}->${edge.to}" crosses floor; use connectorEdges instead`);
    }
    // Door can only connect to corridor/entrance/connector, never door-to-door direct.
    if (a.kind === 'door' && b.kind === 'door') {
      errors.push(`walkEdge "${edge.from}->${edge.to}" is door-to-door; forbidden`);
    }
    increaseWalkDegree(edge.from);
    increaseWalkDegree(edge.to);
  }

  for (const door of layout.doors) {
    if ((walkEdgesByNode.get(door.id) ?? 0) < 1) {
      errors.push(`door "${door.id}" is not connected to corridor graph`);
    }
  }

  for (const edge of layout.connectorEdges) {
    const a = connectorNodeMap.get(edge.from);
    const b = connectorNodeMap.get(edge.to);
    if (!a || !b) {
      errors.push(`connectorEdge "${edge.from}->${edge.to}" must connect connectorNodes`);
      continue;
    }
    if (a.type !== edge.connectorType || b.type !== edge.connectorType) {
      errors.push(`connectorEdge "${edge.from}->${edge.to}" type mismatch`);
    }
    if (a.floor === b.floor) {
      errors.push(`connectorEdge "${edge.from}->${edge.to}" must connect different floors`);
    }
  }

  return { valid: errors.length === 0, errors };
}

function estimateEdgeWeight(a: IndoorGraphNode, b: IndoorGraphNode): number {
  if (a.floor === b.floor) return distance2D(a, b);
  return 24;
}

export function planIndoorPathToRoom(layout: IndoorLayout, roomId: string): IndoorPathResult | null {
  const roomDoors = layout.doors.filter((door) => door.roomId === roomId).map((door) => door.id);
  if (roomDoors.length === 0) return null;

  let best: IndoorPathResult | null = null;
  for (const doorId of roomDoors) {
    const result = planIndoorPath(layout, doorId);
    if (!result) continue;
    if (!best || result.totalWeight < best.totalWeight) best = result;
  }
  return best;
}

export function planIndoorPath(layout: IndoorLayout, targetNodeId: string): IndoorPathResult | null {
  const nodes = getIndoorGraphNodes(layout);
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  if (!nodeMap.has(layout.entranceNodeId) || !nodeMap.has(targetNodeId)) return null;

  const adjacency = new Map<string, Array<{ to: string; weight: number }>>();
  const addNeighbor = (from: string, to: string, weight: number) => {
    const list = adjacency.get(from);
    if (list) list.push({ to, weight });
    else adjacency.set(from, [{ to, weight }]);
  };

  for (const edge of layout.walkEdges) {
    const from = nodeMap.get(edge.from);
    const to = nodeMap.get(edge.to);
    if (!from || !to) continue;
    const w = edge.weight ?? estimateEdgeWeight(from, to);
    addNeighbor(from.id, to.id, w);
    if (edge.bidirectional !== false) addNeighbor(to.id, from.id, w);
  }
  for (const edge of layout.connectorEdges) {
    const from = nodeMap.get(edge.from);
    const to = nodeMap.get(edge.to);
    if (!from || !to) continue;
    const w = edge.weight ?? estimateEdgeWeight(from, to);
    addNeighbor(from.id, to.id, w);
    if (edge.bidirectional !== false) addNeighbor(to.id, from.id, w);
  }

  const dist = new Map<string, number>();
  const prev = new Map<string, string>();
  const visited = new Set<string>();
  for (const node of nodes) dist.set(node.id, Number.POSITIVE_INFINITY);
  dist.set(layout.entranceNodeId, 0);

  while (true) {
    let currentId: string | null = null;
    let best = Number.POSITIVE_INFINITY;
    for (const [id, d] of dist) {
      if (!visited.has(id) && d < best) {
        best = d;
        currentId = id;
      }
    }
    if (!currentId || currentId === targetNodeId) break;
    visited.add(currentId);
    for (const next of adjacency.get(currentId) ?? []) {
      const alt = (dist.get(currentId) ?? Number.POSITIVE_INFINITY) + next.weight;
      if (alt < (dist.get(next.to) ?? Number.POSITIVE_INFINITY)) {
        dist.set(next.to, alt);
        prev.set(next.to, currentId);
      }
    }
  }

  const finalDist = dist.get(targetNodeId);
  if (finalDist === undefined || !Number.isFinite(finalDist)) return null;

  const reversed: string[] = [];
  let cur: string | undefined = targetNodeId;
  while (cur) {
    reversed.push(cur);
    if (cur === layout.entranceNodeId) break;
    cur = prev.get(cur);
  }
  if (reversed[reversed.length - 1] !== layout.entranceNodeId) return null;
  reversed.reverse();
  return { pathNodeIds: reversed, totalWeight: finalDist };
}
