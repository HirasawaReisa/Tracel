import { z } from 'zod';

export const idParamSchema = z.object({
  id: z.string().min(1),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

export const destinationFiltersSchema = paginationQuerySchema.extend({
  search: z.string().optional(),
  type: z.string().optional(),
  city: z.string().optional(),
  tag: z.string().optional(),
});

export const destinationSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: z.enum(['scenic', 'campus']),
  category: z.string().default(''),
  tags: z.array(z.string()).default([]),
  description: z.string().default(''),
  coverImage: z.string().default(''),
  coverImageLandscape: z.string().optional(),
  coverImageSquare: z.string().optional(),
  location: z.object({
    lat: z.number(),
    lng: z.number(),
    address: z.string().default(''),
    city: z.string().default(''),
  }),
  visitCount: z.number().nullable().optional(),
});

export const rateDestinationSchema = z.object({
  score: z.number().min(1).max(5),
});

export const facilityFiltersSchema = paginationQuerySchema.extend({
  destinationId: z.string().optional(),
  category: z.string().optional(),
  isGate: z.union([z.literal('1'), z.literal('0'), z.literal('true'), z.literal('false')]).optional(),
  search: z.string().optional(),
});

export const facilitySchema = z.object({
  id: z.string().min(1),
  destinationId: z.string().min(1),
  name: z.string().min(1),
  category: z.string().default('other'),
  lat: z.number(),
  lng: z.number(),
  floor: z.number().nullable().optional(),
  buildingId: z.string().nullable().optional(),
  hotScore: z.number().nullable().optional(),
  isOpen: z.boolean().optional(),
  isGate: z.boolean().optional(),
  is_gate: z.boolean().optional(),
});

export const roadsQuerySchema = z.object({
  destinationId: z.string().min(1),
});

export const roadSchema = z.object({
  id: z.string().min(1),
  destinationId: z.string().min(1),
  name: z.string().default(''),
  fromFacilityId: z.string().min(1),
  toFacilityId: z.string().min(1),
  distance: z.number().nonnegative(),
  congestionFactor: z.number().positive().max(1).default(0.85),
  congestionByMode: z.object({
    walk: z.number().positive().max(1).optional(),
    bicycle: z.number().positive().max(1).optional(),
    shuttle: z.number().positive().max(1).optional(),
  }).partial().optional(),
  transportTypes: z.array(z.enum(['walk', 'bicycle', 'shuttle'])).min(1),
  isBidirectional: z.boolean().default(true),
  polyline: z.array(z.object({ lat: z.number(), lng: z.number() })).optional(),
});

export const foodsQuerySchema = paginationQuerySchema.extend({
  destinationId: z.string().optional(),
});

export const foodSchema = z.object({
  id: z.string().min(1),
  destinationId: z.string().min(1),
  name: z.string().min(1),
  cuisine: z.string().default(''),
  restaurant: z.string().default(''),
  image: z.string().default(''),
  facilityId: z.string().nullable().optional(),
});

export const rateFoodSchema = z.object({
  score: z.number().min(1).max(5),
});

export const tourRoutesQuerySchema = paginationQuerySchema.extend({
  destinationId: z.string().optional(),
  type: z.string().optional(),
});

export const tourRouteSchema = z.object({
  id: z.string().min(1),
  destinationId: z.string().min(1),
  type: z.string().default('custom'),
  name: z.string().min(1),
  description: z.string().default(''),
  stops: z.array(z.string()).default([]),
  estimatedTime: z.number().nonnegative().default(0),
  season: z.string().nullable().optional(),
  hotScore: z.number().nullable().optional(),
});

export const loginSchema = z.object({
  username: z.string().trim().min(3).max(20).regex(/^[a-zA-Z0-9_]+$/),
  password: z.string().min(6).max(64),
});

export const registerSchema = z.object({
  username: z.string().trim().min(3).max(20).regex(/^[a-zA-Z0-9_]+$/),
  password: z.string().min(6).max(64),
  nickname: z.string().trim().min(1).max(40).optional(),
});

export const diariesQuerySchema = paginationQuerySchema.extend({
  destinationId: z.string().optional(),
  search: z.string().optional(),
  exactTitle: z.union([z.literal('1'), z.literal('0'), z.literal('true'), z.literal('false')]).optional(),
});

export const diarySchema = z.object({
  id: z.string().min(1).optional(),
  authorId: z.string().min(1),
  authorName: z.string().min(1),
  authorAvatar: z.string().optional(),
  title: z.string().min(1),
  content: z.string().min(1),
  destinationId: z.string().min(1),
  destinationName: z.string().min(1),
  media: z.array(
    z.object({
      type: z.enum(['image', 'video']),
      url: z.string(),
      thumbnail: z.string().optional(),
      compressedUrl: z.string().optional(),
    })
  ).default([]),
  tags: z.array(
    z.object({
      type: z.enum(['location', 'cost', 'weather', 'complaint', 'highlight']),
      value: z.string(),
    })
  ).default([]),
  hotScore: z.number().default(0),
  rating: z.number().default(0),
  ratingCount: z.number().default(0),
  viewCount: z.number().default(0),
  voteCount: z.number().default(0),
  isAIGenerated: z.boolean().default(false),
});

export const diaryCommentSchema = z.object({
  diaryId: z.string().min(1).optional(),
  authorId: z.string().min(1),
  authorName: z.string().min(1),
  content: z.string().min(1),
  replyToId: z.string().optional(),
  replyToName: z.string().optional(),
});

export const rateDiarySchema = z.object({
  score: z.number().min(1).max(5),
});

export const voteDiarySchema = z.object({
  vote: z.enum(['up', 'down']),
});

export const clearAllDiariesSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  confirmText: z.literal('CLEAR'),
});

export const aiVideoJobSchema = z.object({
  diaryId: z.string().min(1),
  title: z.string().min(1),
  content: z.string().min(1),
  destinationName: z.string().min(1),
  style: z
    .enum([
      'cinematic',
      'travel-vlog',
      'campus-youth',
      'documentary',
      'aerial-epic',
      'retro-film',
      'anime-dream',
      'night-neon',
    ])
    .default('cinematic'),
  media: z.array(
    z.object({
      type: z.enum(['image', 'video']),
      url: z.string().min(1),
    })
  ).min(1),
});

export const updateAIApiKeySchema = z.object({
  apiKey: z.string().trim().min(1).max(512),
});

export const aiItineraryPlanSchema = z.object({
  destinationId: z.string().min(1),
  durationMinutes: z.number().int().min(60).max(24 * 60),
  startTime: z.string().optional(),
  preferences: z.string().trim().min(1).max(2000),
});
