/**
 * 全局公共常量
 */

/** 设施分类中文标签 */
export const FACILITY_CATEGORY_LABELS: Record<string, string> = {
  restroom: '卫生间',
  supermarket: '超市/便利店',
  restaurant: '餐厅',
  parking: '停车场',
  firstaid: '急救站',
  scenic_spot: '景点/场所',
  building: '建筑',
  other: '其他',
  ticket_office: '售票处',
  gift_shop: '纪念品/文创店',
  cafe: '咖啡厅/茶饮',
  playground: '游乐场/运动场',
  library: '图书馆',
  lab: '实验楼',
  dormitory: '宿舍楼',
  canteen: '食堂',
  information: '游客中心/咨询台',
  atm: 'ATM/银行',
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
  ticket_office:
    'M2 9a3 3 0 013-3h14a3 3 0 013 3v0a3 3 0 01-3 3H5a3 3 0 01-3-3v0zM2 15a3 3 0 013-3h14a3 3 0 013 3v0a3 3 0 01-3 3H5a3 3 0 01-3-3v0z',
  gift_shop:
    'M20 12v10H4V12M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 110-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 100-5C13 2 12 7 12 7z',
  cafe:
    'M18 8h1a4 4 0 010 8h-1M2 8h16v9a4 4 0 01-4 4H6a4 4 0 01-4-4V8zM6 1v3M10 1v3M14 1v3',
  playground:
    'M6 21V9a3 3 0 013-3h6a3 3 0 013 3v12M9 21v-4h6v4M9 12h0M15 12h0',
  library:
    'M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25',
  lab:
    'M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714a2.25 2.25 0 00.659 1.591L19 14.5M14.25 3.104c.251.023.501.05.75.082M5 14.5l-2.43 2.43a1.5 1.5 0 000 2.12l.71.71a1.5 1.5 0 002.12 0L8 17.17m6.17-6.17l2.43 2.43a1.5 1.5 0 010 2.12l-.71.71a1.5 1.5 0 01-2.12 0L12 13.83',
  dormitory:
    'M2.25 12l8.954-8.955a1.126 1.126 0 011.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25',
  canteen:
    'M12 8.25v-1.5m0 1.5c-1.355 0-2.697.056-4.024.166C6.845 8.51 6 9.473 6 10.608v2.513m6-4.871c1.355 0 2.697.056 4.024.166C17.155 8.51 18 9.473 18 10.608v2.513M15 8.25v-1.5m-6 1.5v-1.5m12 9.75l-1.5.75a3.354 3.354 0 01-3 0 3.354 3.354 0 00-3 0 3.354 3.354 0 01-3 0 3.354 3.354 0 00-3 0 3.354 3.354 0 01-3 0L3 16.5m15-3.379a48.474 48.474 0 00-6-.371c-2.032 0-4.034.126-6 .371m12 0c.39.049.777.102 1.163.16 1.07.16 1.837 1.094 1.837 2.175v5.169c0 .621-.504 1.125-1.125 1.125H4.125A1.125 1.125 0 013 20.625v-5.17c0-1.08.768-2.014 1.837-2.174A47.78 47.78 0 016 13.12',
  information:
    'M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z',
  atm:
    'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z',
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
  ticket_office: '#f97316',
  gift_shop: '#a855f7',
  cafe: '#78350f',
  playground: '#0ea5e9',
  library: '#7c3aed',
  lab: '#0891b2',
  dormitory: '#475569',
  canteen: '#ea580c',
  information: '#2563eb',
  atm: '#059669',
};

/** 设施分类 emoji 图标（用于列表/卡片展示） */
export const FACILITY_CATEGORY_EMOJIS: Record<string, string> = {
  restroom: '🚻',
  supermarket: '🛒',
  restaurant: '🍜',
  parking: '🅿️',
  firstaid: '🏥',
  scenic_spot: '🌟',
  building: '🏛️',
  other: '📍',
  ticket_office: '🎫',
  gift_shop: '🎁',
  cafe: '☕',
  playground: '🎮',
  library: '📚',
  lab: '🔬',
  dormitory: '🏠',
  canteen: '🍽️',
  information: 'ℹ️',
  atm: '🏧',
};

/** 设施分类 Tailwind 颜色类名（用于卡片/标签背景） */
export const FACILITY_CATEGORY_TW_COLORS: Record<string, string> = {
  restroom: 'bg-blue-50 border-blue-200',
  supermarket: 'bg-green-50 border-green-200',
  restaurant: 'bg-orange-50 border-orange-200',
  parking: 'bg-slate-50 border-slate-200',
  firstaid: 'bg-red-50 border-red-200',
  scenic_spot: 'bg-yellow-50 border-yellow-200',
  building: 'bg-indigo-50 border-indigo-200',
  other: 'bg-gray-50 border-gray-200',
  ticket_office: 'bg-amber-50 border-amber-200',
  gift_shop: 'bg-purple-50 border-purple-200',
  cafe: 'bg-amber-50 border-amber-200',
  playground: 'bg-sky-50 border-sky-200',
  library: 'bg-violet-50 border-violet-200',
  lab: 'bg-cyan-50 border-cyan-200',
  dormitory: 'bg-slate-50 border-slate-200',
  canteen: 'bg-orange-50 border-orange-200',
  information: 'bg-blue-50 border-blue-200',
  atm: 'bg-emerald-50 border-emerald-200',
};

/** 所有设施分类值（用于下拉选择、筛选器等） */
export const ALL_FACILITY_CATEGORIES: string[] = [
  'restroom', 'supermarket', 'restaurant', 'parking', 'firstaid',
  'scenic_spot', 'building', 'other',
  'ticket_office', 'gift_shop', 'cafe', 'playground',
  'library', 'lab', 'dormitory', 'canteen',
  'information', 'atm',
];

/** 交通方式选项（MapPage / RoadDrawPage / RoadAdminPage 共用） */
export const TRANSPORT_OPTIONS = [
  { key: 'walk' as const, label: '步行', icon: '🚶' },
  { key: 'bicycle' as const, label: '自行车', icon: '🚲' },
  { key: 'shuttle' as const, label: '电瓶车', icon: '🛵' },
] as const;

/** 交通方式中文标签 */
export const TRANSPORT_LABELS: Record<string, string> = {
  walk: '步行',
  bicycle: '自行车',
  shuttle: '电瓶车',
};

export const CAMPUS_NAVIGATION_MODE_OPTIONS = [
  { key: 'bicycle_only' as const, label: '自行车', icon: '🚲' },
  { key: 'auto_fastest_mix' as const, label: '智能', icon: '⚡' },
] as const;

export const SCENIC_NAVIGATION_MODE_OPTIONS = [
  { key: 'shuttle_only' as const, label: '电瓶车', icon: '🛵' },
  { key: 'auto_fastest_mix' as const, label: '智能', icon: '⚡' },
] as const;
