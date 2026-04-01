// ===== 用户与认证 =====
export type UserRole = 'user' | 'admin';

export interface User {
  id: string;
  username: string;
  password: string;     // mock 明文（演示用）
  nickname: string;
  avatar?: string;
  role: UserRole;
  createdAt: string;
}
export type DestinationType = 'scenic' | 'campus';

export interface Destination {
  id: string;
  name: string;
  type: DestinationType;
  category: string;       // 如：自然风光、历史文化、综合大学、理工大学
  tags: string[];
  description: string;
  coverImage: string;
  location: {
    lat: number;
    lng: number;
    address: string;
    city: string;
  };
  hotScore: number;       // 热度分（浏览量加权）
  rating: number;         // 评分 1~5
  ratingCount: number;    // 评分人数
  visitCount: number;     // 浏览量
}

// ===== 设施与场所 =====
export type FacilityCategory = 'restroom' | 'supermarket' | 'restaurant' | 'parking' | 'firstaid' | 'scenic_spot' | 'building' | 'other';

export interface Facility {
  id: string;
  destinationId: string;
  name: string;
  category: FacilityCategory;
  lat: number;
  lng: number;
  floor?: number;         // 室内楼层
  buildingId?: string;
  hotScore?: number;
  isOpen?: boolean;
}

// ===== 美食 =====
export interface Food {
  id: string;
  destinationId: string;
  name: string;
  cuisine: string;        // 菜系
  restaurant: string;     // 饭店/窗口名
  price: number;
  rating: number;
  hotScore: number;
  image?: string;
  facilityId?: string;    // 关联设施
}

// ===== 旅游日记 =====
export interface DiaryMedia {
  type: 'image' | 'video';
  url: string;
  thumbnail?: string;
  compressedUrl?: string;
}

export interface DiaryTag {
  type: 'location' | 'cost' | 'weather' | 'complaint' | 'highlight';
  value: string;
}

export interface TravelDiary {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  title: string;
  content: string;
  destinationId: string;
  destinationName: string;
  media: DiaryMedia[];
  tags: DiaryTag[];
  hotScore: number;       // = viewCount
  rating: number;
  ratingCount: number;
  viewCount: number;
  voteCount: number;      // 点赞数
  createdAt: string;
  updatedAt: string;
  isAIGenerated: boolean;
}

// ===== 评论 =====
export interface DiaryComment {
  id: string;
  diaryId: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAt: string;
  likeCount: number;      // 被点赞数
  replyToId?: string;     // 回复某条评论的 ID
  replyToName?: string;   // 被回复人姓名
}

// ===== 旅游行迹 =====
export interface TracePhoto {
  id: string;
  url: string;
  lat: number;
  lng: number;
  takenAt: string;
  destinationId?: string;
}

export interface TravelTrace {
  id: string;
  userId: string;
  destinationId: string;
  startAt: string;
  endAt?: string;
  routePoints: Array<{ lat: number; lng: number; timestamp: string }>;
  photos: TracePhoto[];
}

// ===== 侧窗消息 =====
export type SidePanelMessageType = 'clickable' | 'non-clickable';

export interface SidePanelMessage {
  id: string;
  type: SidePanelMessageType;
  title: string;
  content: string;
  targetRoute?: string;   // 可点击消息的跳转路由
  createdAt: string;
  thumbsUp: number;
  thumbsDown: number;
  userVote?: 'up' | 'down' | null;
  isRead: boolean;
  source?: string;        // 消息来源标识
  recommendScore?: number;
}

// ===== 选项卡 =====
export interface TabItem {
  id: string;
  title: string;
  route: string;
  icon?: string;
  closable: boolean;
}

// ===== 导航路线 =====
export interface RoutePoint {
  lat: number;
  lng: number;
  name?: string;
  facilityId?: string;
}

export interface NavigationRoute {
  id: string;
  strategy: 'shortest' | 'fastest' | 'mixed';
  transportMode: 'walk' | 'bicycle' | 'vehicle' | 'mixed';
  waypoints: RoutePoint[];
  totalDistance: number;  // 米
  estimatedTime: number;  // 秒
  polyline: Array<{ lat: number; lng: number }>;
}

// ===== 日记草稿（CRUD用）=====
export interface DiaryDraft {
  title: string;
  content: string;
  destinationId: string;
  destinationName: string;
  media: DiaryMedia[];
  rating: number;  // 用户在发布前打分
  tags?: DiaryTag[]; // 标签（可选）
}

// ===== 压缩元数据 =====
export interface CompressionMeta {
  originalSize: number;   // bytes
  compressedSize: number; // bytes
  ratio: number;          // 压缩率 0~1
  algorithm: 'lz-string' | 'image-quality';
}

// ===== 游览路线推荐 =====
export type TourRouteType = 'season' | 'popular' | 'custom';

export interface TourRoute {
  id: string;
  destinationId: string;
  type: TourRouteType;
  name: string;
  description: string;
  stops: string[];        // facilityId 列表
  estimatedTime: number;  // 分钟
  season?: string;        // 适用季节
  hotScore: number;
}

// ===== 道路网络 =====
export type RoadTransportType = 'walk' | 'bicycle' | 'shuttle' | 'car' | 'bus';

export interface Road {
  id: string;
  destinationId: string;
  name: string;             // 道路名称（如"午门—太和殿大道"）
  fromFacilityId: string;   // 起点设施ID（可以是普通设施或大门）
  toFacilityId: string;     // 终点设施ID
  distance: number;         // 实际道路长度（米）
  transportTypes: RoadTransportType[];  // 允许的交通方式
  isBidirectional: boolean; // 是否双向通行
  polyline?: Array<{ lat: number; lng: number }>;  // 道路中间路径点（含起终点），用于地图折线渲染；为空时导航回退为直线
}

// 大门节点（作为特殊设施存在）
export interface GateNode {
  id: string;               // 格式 gate-xxx，同时也是 facilityId
  destinationId: string;
  name: string;             // 如"午门（南门）"
  lat: number;
  lng: number;
  isOpen: boolean;          // 是否开放
}
