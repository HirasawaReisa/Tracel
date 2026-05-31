export type UserRole = 'user' | 'admin';

export interface User {
  id: string;
  username: string;
  password: string;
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
  category: string;
  tags: string[];
  description: string;
  coverImage: string;
  coverImageLandscape?: string;
  coverImageSquare?: string;
  location: {
    lat: number;
    lng: number;
    address: string;
    city: string;
  };
  lat?: number;
  lng?: number;
  address?: string;
  city?: string;
  radius?: number;
  hotScore: number | null;
  rating: number | null;
  ratingCount: number | null;
  visitCount: number | null;
}

export type FacilityCategory =
  | 'restroom' | 'supermarket' | 'restaurant' | 'parking' | 'firstaid'
  | 'scenic_spot' | 'building' | 'other'
  | 'ticket_office' | 'gift_shop' | 'cafe' | 'playground'
  | 'library' | 'lab' | 'dormitory' | 'canteen'
  | 'information' | 'atm'
  | (string & {});

export interface Facility {
  id: string;
  destinationId: string;
  name: string;
  category: FacilityCategory;
  lat: number;
  lng: number;
  floor?: number;
  buildingId?: string;
  type?: string;
  is_gate?: boolean;
  isGate?: boolean;
  hotScore?: number;
  rating?: number;
  isOpen?: boolean;
}

export interface Food {
  id: string;
  destinationId: string;
  name: string;
  cuisine: string;
  restaurant: string;
  rating: number | null;
  ratingCount?: number;
  hasRated?: boolean;
  hotScore: number | null;
  image?: string;
  facilityId?: string;
}

export interface DiaryMedia {
  type: 'image' | 'video';
  url: string;
  thumbnail?: string;
  compressedUrl?: string;
  source?: 'user' | 'ai';
  aiJobId?: string;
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
  hotScore: number | null;
  rating: number;
  ratingCount: number;
  viewCount: number;
  voteCount: number;
  commentCount?: number;
  createdAt: string;
  updatedAt: string;
  isAIGenerated: boolean;
  aiVideo?: {
    jobId: string;
    status: 'queued' | 'running' | 'succeeded' | 'failed';
    progress: number;
    errorMessage?: string;
    finalVideoUrl?: string;
    coverUrl?: string;
    clips?: Array<{
      seq: number;
      status: 'queued' | 'running' | 'succeeded' | 'failed';
      clipUrl?: string;
      errorMessage?: string;
    }>;
  };
}

export interface DiaryComment {
  id: string;
  diaryId: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAt: string;
  likeCount: number;
  replyToId?: string;
  replyToName?: string;
}

export type SidePanelMessageType = 'clickable' | 'non-clickable' | 'notification';

export interface SidePanelMessage {
  id: string;
  type: SidePanelMessageType;
  title: string;
  content: string;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  targetRoute?: string;
  createdAt: string;
  thumbsUp: number;
  thumbsDown: number;
  userVote?: 'up' | 'down' | null;
  isRead: boolean;
  source?: string;
  recommendScore?: number;
}

export interface TabItem {
  id: string;
  title: string;
  route: string;
  icon?: string;
  closable: boolean;
}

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
  totalDistance: number;
  estimatedTime: number;
  polyline: Array<{ lat: number; lng: number }>;
}

export type DiaryDraft = Pick<TravelDiary, 'title' | 'content' | 'destinationId' | 'destinationName' | 'media' | 'rating'> & {
  tags?: DiaryTag[];
};

export interface CompressionMeta {
  originalSize: number;
  compressedSize: number;
  ratio: number;
  algorithm: 'lz-string' | 'image-quality' | 'btoa-base64';
}

export type TourRouteType = 'season' | 'popular' | 'custom' | 'classic' | 'adventure' | 'relax';

export interface TourRoute {
  id: string;
  destinationId: string;
  type: TourRouteType;
  name: string;
  description: string;
  stops: string[];
  estimatedTime: number;
  season?: string;
  hotScore: number;
}

export type RoadTransportType = 'walk' | 'bicycle' | 'shuttle';

export interface Road {
  id: string;
  destinationId: string;
  name: string;
  fromFacilityId: string;
  toFacilityId: string;
  distance: number;
  congestionFactor: number;
  congestionByMode?: Partial<Record<RoadTransportType, number>>;
  transportTypes: RoadTransportType[];
  isBidirectional: boolean;
  polyline?: Array<{ lat: number; lng: number }>;
}

export interface GateNode {
  id: string;
  destinationId: string;
  name: string;
  category?: FacilityCategory;
  lat: number;
  lng: number;
  isOpen: boolean;
  is_gate?: boolean;
}

export interface GateNavigationResult {
  polyline: Array<{ lat: number; lng: number }>;
  externalLine: Array<{ lat: number; lng: number }>;
  internalLine: Array<{ lat: number; lng: number }>;
  externalDistance: number;
  internalDistance: number;
  externalTime: number;
  internalTime: number;
  internalSegments?: Array<{
    transportType: RoadTransportType;
    distance: number;
    time: number;
    fromId: string;
    toId: string;
  }>;
  hasInternalRoute: boolean;
  gateName: string;
  targetName: string;
  gate?: Facility | null;
}
