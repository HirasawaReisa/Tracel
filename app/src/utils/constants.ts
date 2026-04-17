/**
 * 全局公共常量
 */

/** 设施分类中文标签 */
export const FACILITY_CATEGORY_LABELS: Record<string, string> = {
  restroom: '卫生间',
  supermarket: '超市',
  restaurant: '餐厅',
  parking: '停车场',
  firstaid: '急救站',
  scenic_spot: '景点',
  building: '建筑',
  other: '其他',
};

/** 设施分类 SVG path（用于内联图标） */
export const FACILITY_CATEGORY_ICONS: Record<string, string> = {
  restroom:
    'M12 5C9.24 5 7 7.24 7 10c0 3.75 5 9 5 9s5-5.25 5-9c0-2.76-2.24-5-5-5zm0 7.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5z',
  supermarket:
    'M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2 4h12m-5-4v4m-2-4v4m4-4v4',
  restaurant:
    'M3 2v7c0 1.1.9 2 2 2h4a2 2 0 002-2V2M7 2v20M21 15V2v0a5 5 0 00-5 5v6c0 1.1.9 2 2 2h3zm0 0v7',
  parking:
    'M5 17h2m10 0h2M3 9l1.5 4h15L21 9M3 9h18M3 9L4 5h16l1 4',
  firstaid: 'M4.5 12.75l6 6 9-13.5',
  scenic_spot:
    'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
  building:
    'M3 21h18M3 7v14M21 7v14M6 11h0M10 11h0M14 11h0M18 11h0M6 15h0M10 15h0M14 15h0M18 15h0',
  other:
    'M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10zm1-15h-2v4H7v2h4v4h2v-4h4v-2h-4V7z',
};

/** 设施分类颜色（用于 Marker / 标签背景） */
export const FACILITY_CATEGORY_COLORS: Record<string, string> = {
  restroom: '#3b82f6',
  supermarket: '#f59e0b',
  restaurant: '#ef4444',
  parking: '#6366f1',
  firstaid: '#ec4899',
  scenic_spot: '#22c55e',
  building: '#64748b',
  other: '#94a3b8',
};

/** 交通方式选项（MapPage / RoadDrawPage / RoadAdminPage 共用） */
export const TRANSPORT_OPTIONS = [
  { key: 'walk' as const, label: '步行', icon: '🚶' },
  { key: 'bicycle' as const, label: '自行车', icon: '🚲' },
  { key: 'shuttle' as const, label: '电瓶车', icon: '🛵' },
  { key: 'car' as const, label: '汽车', icon: '🚗' },
  { key: 'bus' as const, label: '公交车', icon: '🚌' },
] as const;

/** 交通方式中文标签 */
export const TRANSPORT_LABELS: Record<string, string> = {
  walk: '步行',
  bicycle: '自行车',
  shuttle: '电瓶车',
  car: '汽车',
  bus: '公交车',
};
