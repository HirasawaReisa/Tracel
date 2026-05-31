import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAdminStore } from '@/store';
import { getIndoorLayout } from '@/data/indoorLayouts';
import {
  getIndoorGraphNodes,
  planIndoorPath,
  planIndoorPathToRoom,
  type IndoorGraphNode,
  type IndoorLayout,
} from '@/services/indoorNavigation';

// ─── Isometric projection ─────────────────────────────────────────────────────
const ISO_SCALE = 0.52;
const FLOOR_H   = 100;
const ORIGIN_X  = 580;
const ORIGIN_Y  = 420;

function isoProject(x: number, y: number, floorLevel: number): { sx: number; sy: number } {
  return {
    sx: ORIGIN_X + (x - y) * ISO_SCALE,
    sy: ORIGIN_Y + (x + y) * ISO_SCALE * 0.5 - floorLevel * FLOOR_H,
  };
}

function pts(points: { sx: number; sy: number }[]): string {
  return points.map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join(' ');
}

// ─── Geometry helpers ─────────────────────────────────────────────────────────
function rectLeftFace(x: number, y: number, w: number, h: number, floor: number): string {
  const bl = isoProject(x,     y + h, floor);
  const br = isoProject(x + w, y + h, floor);
  return pts([bl, br, { sx: br.sx, sy: br.sy + FLOOR_H }, { sx: bl.sx, sy: bl.sy + FLOOR_H }]);
}

function rectFrontFace(x: number, y: number, w: number, h: number, floor: number): string {
  const tr = isoProject(x + w, y,     floor);
  const br = isoProject(x + w, y + h, floor);
  return pts([tr, br, { sx: br.sx, sy: br.sy + FLOOR_H }, { sx: tr.sx, sy: tr.sy + FLOOR_H }]);
}

function rectTopFace(x: number, y: number, w: number, h: number, floor: number): string {
  return pts([
    isoProject(x,     y,     floor),
    isoProject(x + w, y,     floor),
    isoProject(x + w, y + h, floor),
    isoProject(x,     y + h, floor),
  ]);
}


// ─── Cross-floor steps ────────────────────────────────────────────────────────
function buildCrossFloorSteps(
  pathNodeIds: string[],
  nodeMap: Map<string, IndoorGraphNode>,
  floors: IndoorLayout['floors']
): string[] {
  const steps: string[] = [];
  for (let i = 1; i < pathNodeIds.length; i++) {
    const a = nodeMap.get(pathNodeIds[i - 1]);
    const b = nodeMap.get(pathNodeIds[i]);
    if (!a || !b || a.floor === b.floor) continue;
    const from   = floors.find((f) => f.level === a.floor)?.label ?? `${a.floor}F`;
    const to     = floors.find((f) => f.level === b.floor)?.label ?? `${b.floor}F`;
    const method = a.connectorType === 'elevator' || b.connectorType === 'elevator' ? '电梯' : '楼梯';
    steps.push(`${from} → ${to}（${method}）`);
  }
  return steps;
}

// ─── Connector icon ───────────────────────────────────────────────────────────
function ConnectorIcon({
  node, focused, inPath, isTarget,
}: {
  node: IndoorGraphNode;
  focused: boolean;
  inPath: boolean;
  isTarget: boolean;
}) {
  const pt = isoProject(node.x, node.y, node.floor);
  const opacity = focused ? 1 : 0.35;
  const color = inPath ? '#2563eb' : node.connectorType === 'elevator' ? '#7c3aed' : '#0369a1';

  if (node.connectorType === 'elevator') {
    const s = 14;
    return (
      <g opacity={opacity} style={{ cursor: 'pointer' }}>
        <rect x={pt.sx - s / 2} y={pt.sy - s / 2} width={s} height={s}
          fill={inPath ? '#dbeafe' : '#ede9fe'} stroke={color} strokeWidth={isTarget ? 3 : 2} rx={3} />
        <text x={pt.sx} y={pt.sy + 4} textAnchor="middle" fontSize="9" fontWeight="700" fill={color}
          style={{ pointerEvents: 'none' }}>电梯</text>
        {isTarget && <rect x={pt.sx - s / 2 - 4} y={pt.sy - s / 2 - 4} width={s + 8} height={s + 8}
          fill="none" stroke={color} strokeWidth={1.5} strokeDasharray="4 3" rx={5} />}
      </g>
    );
  }
  // stairs
  const s = 13;
  return (
    <g opacity={opacity} style={{ cursor: 'pointer' }}>
      <polygon points={`${pt.sx},${pt.sy - s} ${pt.sx + s},${pt.sy + s * 0.6} ${pt.sx - s},${pt.sy + s * 0.6}`}
        fill={inPath ? '#dbeafe' : '#e0f2fe'} stroke={color} strokeWidth={isTarget ? 3 : 2} />
      <text x={pt.sx} y={pt.sy + 4} textAnchor="middle" fontSize="9" fontWeight="700" fill={color}
        style={{ pointerEvents: 'none' }}>梯</text>
      {isTarget && <circle cx={pt.sx} cy={pt.sy} r={s + 6} fill="none" stroke={color}
        strokeWidth={1.5} strokeDasharray="4 3" />}
    </g>
  );
}

// ─── Entrance icon ────────────────────────────────────────────────────────────
function EntranceIcon({ node, inPath }: { node: IndoorGraphNode; inPath: boolean }) {
  const pt = isoProject(node.x, node.y, node.floor);
  const color = inPath ? '#2563eb' : '#ea580c';
  return (
    <g style={{ pointerEvents: 'none' }}>
      <circle cx={pt.sx} cy={pt.sy} r={10} fill={inPath ? '#dbeafe' : '#fff7ed'}
        stroke={color} strokeWidth={2.5} />
      <text x={pt.sx} y={pt.sy + 4} textAnchor="middle" fontSize="9" fontWeight="800" fill={color}>入</text>
      <text x={pt.sx} y={pt.sy - 15} textAnchor="middle" fontSize="10" fontWeight="700" fill={color}>大门</text>
    </g>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────
const IndoorMapPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { adminDestinations, adminFacilities } = useAdminStore();

  const destinationId      = searchParams.get('dest')     ?? '';
  const buildingFacilityId = searchParams.get('building') ?? '';
  const layout = getIndoorLayout(destinationId, buildingFacilityId);

  const destination      = adminDestinations.find((d) => d.id === destinationId);
  const buildingFacility = adminFacilities.find((f) => f.id === buildingFacilityId);

  const initialFloor = layout?.floors[0]?.level ?? 1;
  const [activeFloor,  setActiveFloor]  = useState(initialFloor);
  const [targetNodeId, setTargetNodeId] = useState('');

  const graphNodes   = useMemo(() => (layout ? getIndoorGraphNodes(layout) : []), [layout]);
  const graphNodeMap = useMemo(() => new Map(graphNodes.map((n) => [n.id, n])), [graphNodes]);

  const pathResult = useMemo(() => {
    if (!layout || !targetNodeId) return null;
    const node = graphNodeMap.get(targetNodeId);
    if (!node) return null;
    return node.roomId
      ? planIndoorPathToRoom(layout, node.roomId)
      : planIndoorPath(layout, targetNodeId);
  }, [layout, targetNodeId, graphNodeMap]);

  const pathNodeIds = useMemo(() => pathResult?.pathNodeIds ?? [], [pathResult]);
  const pathNodeSet = useMemo(() => new Set(pathNodeIds), [pathNodeIds]);

  const crossFloorSteps = useMemo(
    () => (layout ? buildCrossFloorSteps(pathNodeIds, graphNodeMap, layout.floors) : []),
    [layout, pathNodeIds, graphNodeMap]
  );

  const floorsSorted = useMemo(
    () => [...(layout?.floors ?? [])].sort((a, b) => a.level - b.level),
    [layout]
  );

  const renderOrder = useMemo(() => {
    const inactive = floorsSorted.filter((f) => f.level !== activeFloor);
    const active   = floorsSorted.find((f)   => f.level === activeFloor);
    return active ? [...inactive, active] : inactive;
  }, [floorsSorted, activeFloor]);

  const targetNode = targetNodeId ? graphNodeMap.get(targetNodeId) : undefined;

  const svgWidth  = 1240;
  const svgHeight = 860;

  if (!layout) {
    return (
      <div className="h-full flex items-center justify-center p-6">
        <div className="glass rounded-2xl p-6 max-w-lg text-center space-y-3">
          <div className="text-lg font-bold text-sky-900">该场所暂未制作室内导航</div>
          <div className="text-sm text-text-muted">
            {destination?.name ?? '当前目的地'} / {buildingFacility?.name ?? '当前场所'} 尚未配置室内布局数据。
          </div>
          <button className="px-4 py-2 rounded-xl bg-primary-500 text-white text-sm" onClick={() => navigate(-1)}>
            返回上一页
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden p-5 gap-3">
      {/* Header */}
      <div className="glass rounded-2xl p-4 shrink-0">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-lg font-bold text-sky-900">{layout.buildingName} 室内导航</div>
            {targetNode && (
              <div className="text-xs text-sky-700 mt-1.5">
                导航至：<span className="font-semibold">{targetNode.label}</span>
                （{layout.floors.find((f) => f.level === targetNode.floor)?.label ?? `${targetNode.floor}F`}）
                {pathResult && (
                  <span className="ml-2 text-slate-500">
                    · 约 {Math.round(pathResult.totalWeight / 1.2)} 步
                  </span>
                )}
              </div>
            )}
          </div>
          <button
            className="px-3 py-2 rounded-lg bg-white/80 border border-sky-200 text-sm text-sky-700 shrink-0"
            onClick={() => navigate(`/map?dest=${layout.destinationId}&facility=${layout.buildingFacilityId}`)}
          >
            返回地图
          </button>
        </div>
      </div>

      <div className="glass rounded-2xl p-4 flex flex-col gap-3 flex-1 overflow-hidden">
        {/* Floor selector + legend */}
        <div className="flex items-center justify-between shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {layout.floors.map((floor) => (
              <button
                key={floor.level}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  activeFloor === floor.level
                    ? 'bg-primary-500 text-white shadow-sm'
                    : 'bg-white/70 text-sky-700 hover:bg-sky-50'
                }`}
                onClick={() => setActiveFloor(floor.level)}
              >
                {floor.label}
              </button>
            ))}
          </div>
          {/* Legend */}
          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <span className="inline-block w-3 h-3 rounded-full bg-orange-400" />入口
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block w-3 h-3 rounded bg-violet-500" />电梯
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block w-3 h-3 rounded bg-sky-400" />楼梯
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block w-8 h-1 rounded bg-blue-500" />路径
            </span>
          </div>
        </div>

        {/* Isometric SVG */}
        <div className="rounded-xl border border-sky-100 bg-gradient-to-br from-sky-50/60 to-slate-50/60 flex-1 overflow-hidden relative">
          <svg
            width="100%"
            height="100%"
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              <filter id="room-shadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="1" dy="3" stdDeviation="4" floodColor="#1e293b" floodOpacity="0.15" />
              </filter>
              <filter id="path-glow" x="-30%" y="-30%" width="160%" height="160%">
                <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#2563eb" floodOpacity="0.5" />
              </filter>
              <marker id="path-arrow" markerWidth="8" markerHeight="8" refX="4" refY="3" orient="auto">
                <path d="M0,0 L0,6 L8,3 z" fill="#2563eb" />
              </marker>
              <style>{`
                @keyframes dashFlow {
                  to { stroke-dashoffset: -28; }
                }
                .path-animated {
                  stroke-dasharray: 14 8;
                  animation: dashFlow 0.8s linear infinite;
                }
                .path-cross-animated {
                  stroke-dasharray: 10 8;
                  animation: dashFlow 1.2s linear infinite;
                }
              `}</style>
            </defs>

            {renderOrder.map((floor) => {
              const focused      = floor.level === activeFloor;
              const layerOpacity = focused ? 1 : 0.5;

              const rooms     = layout.rooms.filter((r) => r.floor === floor.level);
              const nodes     = graphNodes.filter((n) => n.floor === floor.level);
              const corrRects = (layout.corridorRects ?? []).filter((c) => c.floor === floor.level);

              // Path segments for this floor
              const pathSegs: Array<{ ax: number; ay: number; bx: number; by: number; cross: boolean }> = [];
              for (let i = 1; i < pathNodeIds.length; i++) {
                const a = graphNodeMap.get(pathNodeIds[i - 1]);
                const b = graphNodeMap.get(pathNodeIds[i]);
                if (!a || !b) continue;
                if (a.floor === floor.level || b.floor === floor.level) {
                  pathSegs.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, cross: a.floor !== b.floor });
                }
              }

              // Door gaps: map roomId → door position
              const doorByRoom = new Map(layout.doors.filter((d) => d.floor === floor.level).map((d) => [d.roomId, d]));

              return (
                <g
                  key={`floor-${floor.level}`}
                  opacity={layerOpacity}
                  onClick={() => setActiveFloor(floor.level)}
                  style={{ cursor: focused ? 'default' : 'pointer' }}
                >
                  {/* ── Floor slab ── */}
                  <polygon
                    points={rectTopFace(0, 0, floor.width, floor.height, floor.level)}
                    fill={focused ? '#f8fafc' : '#f1f5f9'}
                    stroke={focused ? '#bae6fd' : '#cbd5e1'}
                    strokeWidth={focused ? 2 : 1.5}
                  />
                  <polygon
                    points={rectLeftFace(0, 0, floor.width, floor.height, floor.level)}
                    fill={focused ? '#e0f2fe' : '#e2e8f0'}
                    stroke={focused ? '#7dd3fc' : '#94a3b8'}
                    strokeWidth={1}
                  />
                  <polygon
                    points={rectFrontFace(0, 0, floor.width, floor.height, floor.level)}
                    fill={focused ? '#bae6fd' : '#cbd5e1'}
                    stroke={focused ? '#7dd3fc' : '#94a3b8'}
                    strokeWidth={1}
                  />

                  {/* Floor label */}
                  {(() => {
                    const lp = isoProject(0, floor.height, floor.level);
                    return (
                      <text x={lp.sx - 6} y={lp.sy + FLOOR_H * 0.5 + 5}
                        textAnchor="end" fontSize="14" fontWeight="800"
                        fill={focused ? '#0369a1' : '#94a3b8'}>
                        {floor.label}
                      </text>
                    );
                  })()}

                  {/* ── Corridor rects (rendered below rooms) ── */}
                  {corrRects.map((cr, idx) => (
                    <g key={`corr-${floor.level}-${idx}`}>
                      <polygon
                        points={rectTopFace(cr.x, cr.y, cr.width, cr.height, floor.level)}
                        fill={focused ? '#f0f9ff' : '#e2e8f0'}
                        stroke={focused ? '#bae6fd' : '#cbd5e1'}
                        strokeWidth={1}
                      />
                    </g>
                  ))}

                  {/* ── Rooms ── */}
                  {rooms.map((room) => {
                    const fillColor   = room.fill   ?? '#e2e8f0';
                    const strokeColor = room.stroke ?? '#94a3b8';
                    const door = doorByRoom.get(room.id);

                    // Door gap: find which edge the door is on and compute notch points
                    // Door is on bottom edge if door.y ≈ room.y + room.height, top if door.y ≈ room.y
                    // We determine gap side from proximity
                    let doorNotchPoints: string | null = null;
                    if (door && focused) {
                      const GAP = 22;
                      const onBottom = Math.abs(door.y - (room.y + room.height)) < 30;
                      const onTop    = Math.abs(door.y - room.y) < 30;
                      const onRight  = Math.abs(door.x - (room.x + room.width)) < 30;
                      if (onBottom || onTop || onRight) {
                        const dy = onBottom ? room.y + room.height : onTop ? room.y : door.y;
                        const dx = onRight  ? room.x + room.width  : door.x;
                        // Draw notch as small gap polygon on the edge
                        const p1 = isoProject(dx - GAP / 2, dy, floor.level);
                        const p2 = isoProject(dx + GAP / 2, dy, floor.level);
                        doorNotchPoints = `${p1.sx.toFixed(1)},${p1.sy.toFixed(1)} ${p2.sx.toFixed(1)},${p2.sy.toFixed(1)}`;
                      }
                    }

                    return (
                      <g
                        key={room.id}
                        filter={focused ? 'url(#room-shadow)' : undefined}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          const d = layout.doors.find((dd) => dd.roomId === room.id && dd.floor === room.floor);
                          if (!d) return;
                          setTargetNodeId(d.id);
                          setActiveFloor(d.floor);
                        }}
                      >
                        {/* Top face only */}
                        <polygon points={rectTopFace(room.x, room.y, room.width, room.height, floor.level)}
                          fill={fillColor} stroke={strokeColor}
                          strokeWidth={focused ? 2 : 1} opacity={focused ? 1 : 0.65} />

                        {/* Door notch line (gap indicator) */}
                        {doorNotchPoints && (
                          <line
                            x1={doorNotchPoints.split(' ')[0].split(',')[0]}
                            y1={doorNotchPoints.split(' ')[0].split(',')[1]}
                            x2={doorNotchPoints.split(' ')[1].split(',')[0]}
                            y2={doorNotchPoints.split(' ')[1].split(',')[1]}
                            stroke="#ffffff" strokeWidth={5} strokeLinecap="round"
                          />
                        )}

                        {/* Room label */}
                        {focused && (() => {
                          const c = isoProject(room.x + room.width / 2, room.y + room.height / 2, floor.level);
                          return (
                            <text x={c.sx} y={c.sy + 4} textAnchor="middle"
                              fontSize="12" fontWeight="700" fill="#1e293b"
                              style={{ pointerEvents: 'none' }}>
                              {room.name}
                            </text>
                          );
                        })()}
                      </g>
                    );
                  })}

                  {/* ── Path segments ── */}
                  {pathSegs.map((seg, idx) => {
                    const a = isoProject(seg.ax, seg.ay, floor.level);
                    const b = isoProject(seg.bx, seg.by, floor.level);
                    return (
                      <line key={`seg-${floor.level}-${idx}`}
                        x1={a.sx} y1={a.sy} x2={b.sx} y2={b.sy}
                        stroke={seg.cross ? '#f59e0b' : '#2563eb'}
                        strokeWidth={seg.cross ? 4 : 5}
                        strokeLinecap="round"
                        className={seg.cross ? 'path-cross-animated' : 'path-animated'}
                        filter={focused ? 'url(#path-glow)' : undefined}
                        opacity={focused ? 1 : 0.45}
                      />
                    );
                  })}

                  {/* ── Graph nodes ── */}
                  {nodes.map((node) => {
                    const inPath   = pathNodeSet.has(node.id);
                    const isTarget = node.id === targetNodeId;

                    if (node.kind === 'entrance') {
                      return (
                        <g key={node.id} onClick={(e) => { e.stopPropagation(); setTargetNodeId(node.id); setActiveFloor(node.floor); }}>
                          <EntranceIcon node={node} inPath={inPath} />
                        </g>
                      );
                    }

                    if (node.kind === 'connector') {
                      return (
                        <g key={node.id} onClick={(e) => { e.stopPropagation(); setTargetNodeId(node.id); setActiveFloor(node.floor); }}>
                          <ConnectorIcon node={node} focused={focused} inPath={inPath} isTarget={isTarget} />
                          {focused && (
                            <text
                              x={isoProject(node.x, node.y, floor.level).sx}
                              y={isoProject(node.x, node.y, floor.level).sy - 18}
                              textAnchor="middle" fontSize="10" fontWeight="600"
                              fill={node.connectorType === 'elevator' ? '#7c3aed' : '#0369a1'}
                              style={{ pointerEvents: 'none' }}
                            >
                              {node.connectorType === 'elevator' ? '电梯' : '楼梯'}
                            </text>
                          )}
                        </g>
                      );
                    }

                    if (node.kind === 'corridor') return null;

                    // door node
                    const pt = isoProject(node.x, node.y, floor.level);
                    const r  = isTarget ? 9 : inPath ? 7 : 5;
                    const color = inPath ? '#2563eb' : '#0ea5e9';
                    return (
                      <g key={node.id} className="cursor-pointer"
                        onClick={(e) => { e.stopPropagation(); setTargetNodeId(node.id); setActiveFloor(node.floor); }}
                        opacity={focused ? 1 : 0.3}>
                        <circle cx={pt.sx} cy={pt.sy} r={r}
                          fill={inPath ? '#dbeafe' : '#e0f9ff'} stroke={color}
                          strokeWidth={isTarget ? 2.5 : 1.5} />
                        {isTarget && (
                          <circle cx={pt.sx} cy={pt.sy} r={r + 6}
                            fill="none" stroke={color} strokeWidth={1.5} strokeDasharray="4 3" />
                        )}
                        {focused && (
                          <text x={pt.sx} y={pt.sy - r - 4} textAnchor="middle"
                            fontSize="10" fontWeight={inPath || isTarget ? 700 : 500}
                            fill="#0f172a" style={{ pointerEvents: 'none' }}>
                            {node.label}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </svg>

          {/* Cross-floor floating card */}
          {crossFloorSteps.length > 0 && (
            <div className="absolute bottom-3 right-3 rounded-xl bg-white/92 backdrop-blur-sm border border-amber-200 shadow-lg p-3 max-w-[200px]">
              <div className="text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1">
                <span>🔀</span> 跨层路线
              </div>
              <div className="space-y-1">
                {crossFloorSteps.map((step, idx) => (
                  <div key={idx} className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-md px-2 py-1">
                    {idx + 1}. {step}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Hint when nothing selected */}
          {!targetNodeId && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-xl bg-white/85 backdrop-blur-sm border border-sky-100 shadow px-4 py-2 text-xs text-sky-700">
              点击房间或节点开始导航
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default IndoorMapPage;
