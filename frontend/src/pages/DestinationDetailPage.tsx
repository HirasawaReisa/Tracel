import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAdminStore, useDiaryStore, useNavigationStore, useSidePanelStore, useTabStore } from '@/store';
import { usePreloadMapData } from '../hooks/usePreloadMapData';
import { api } from '../lib/api';
import type { FacilityCategory } from '../types';
import { FACILITY_CATEGORY_LABELS } from '../utils/constants';
import { recordBehavior } from '../utils/recommendation';

type AIItineraryPlanSegment = {
  index: number;
  start: string;
  end: string;
  facilityId: string;
  facilityName: string;
  activity: string;
  reason: string;
  tags?: string[];
};

type AIItineraryPlanResult = {
  summary: string;
  totalMinutes: number;
  segments: AIItineraryPlanSegment[];
  tips: string[];
};

type SegmentStyle = {
  label: string;
  dotClass: string;
  chipClass: string;
  borderClass: string;
};

const SEGMENT_STYLES: Record<'walk' | 'rest' | 'meal' | 'indoor' | 'sight', SegmentStyle> = {
  walk: {
    label: '游览',
    dotClass: 'bg-sky-500',
    chipClass: 'bg-sky-50 text-sky-700 border-sky-200',
    borderClass: 'border-sky-200',
  },
  rest: {
    label: '休息',
    dotClass: 'bg-emerald-500',
    chipClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    borderClass: 'border-emerald-200',
  },
  meal: {
    label: '用餐',
    dotClass: 'bg-amber-500',
    chipClass: 'bg-amber-50 text-amber-700 border-amber-200',
    borderClass: 'border-amber-200',
  },
  indoor: {
    label: '室内',
    dotClass: 'bg-violet-500',
    chipClass: 'bg-violet-50 text-violet-700 border-violet-200',
    borderClass: 'border-violet-200',
  },
  sight: {
    label: '景点',
    dotClass: 'bg-rose-500',
    chipClass: 'bg-rose-50 text-rose-700 border-rose-200',
    borderClass: 'border-rose-200',
  },
};

function inferSegmentStyle(seg: AIItineraryPlanSegment): SegmentStyle {
  const text = `${seg.activity} ${seg.reason} ${(seg.tags || []).join(' ')}`.toLowerCase();
  if (/(午餐|早餐|晚餐|就餐|吃饭|餐厅|dining|lunch|dinner|meal)/.test(text)) return SEGMENT_STYLES.meal;
  if (/(休息|咖啡|下午茶|rest|break)/.test(text)) return SEGMENT_STYLES.rest;
  if (/(室内|indoor|博物馆|图书馆|展馆)/.test(text)) return SEGMENT_STYLES.indoor;
  if (/(景点|打卡|观景|拍照|sightseeing|view)/.test(text)) return SEGMENT_STYLES.sight;
  return SEGMENT_STYLES.walk;
}

const DestinationDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const mapDataLoading = usePreloadMapData(id);
  const navigate = useNavigate();
  const { addTab } = useTabStore();
  const { startNavigation } = useNavigationStore();
  const { pushMessage } = useSidePanelStore();
  const { searchDiaries, generateAIDiary, incrementView, rateDiary } = useDiaryStore();
  const { adminDestinations, adminFacilities, adminFoods, adminTourRoutes, rateDestination } = useAdminStore();

  React.useEffect(() => {
    void useAdminStore.getState().ensureFoodsLoaded();
    void useAdminStore.getState().ensureTourRoutesLoaded();
    if (id) {
      void useAdminStore.getState().loadMapDataByDestination(id);
    }
  }, [id]);

  const [tab, setTab] = useState<'overview' | 'facilities' | 'food' | 'routes' | 'diaries'>('overview');
  const [facilityFilter, setFacilityFilter] = useState<FacilityCategory | 'all'>('all');
  const [facilityQuery, setFacilityQuery] = useState('');
  const [itineraryDurationHours, setItineraryDurationHours] = useState('6');
  const [itineraryStartTime, setItineraryStartTime] = useState('09:00');
  const [itineraryPreferences, setItineraryPreferences] = useState('每2小时需要休息；中午要找地方吃饭；下午2-4点尽量在室内');
  const [itineraryLoading, setItineraryLoading] = useState(false);
  const [itineraryError, setItineraryError] = useState('');
  const [itineraryPlan, setItineraryPlan] = useState<AIItineraryPlanResult | null>(null);
  const [showSegmentReason, setShowSegmentReason] = useState(true);
  const [copyingPlan, setCopyingPlan] = useState(false);
  const [hoverRating, setHoverRating] = useState(0);
  const [ratingPending, setRatingPending] = useState(false);
  const [ratedIds, setRatedIds] = useState<Set<string>>(() => {
    try {
      const raw = sessionStorage.getItem('destination-rated-ids');
      if (!raw) return new Set<string>();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return new Set<string>();
      return new Set<string>(parsed.filter((x): x is string => typeof x === 'string' && x.length > 0));
    } catch {
      return new Set<string>();
    }
  });

  const dest = adminDestinations.find((d) => d.id === id);
  const destId = dest?.id ?? '';
  const facilities = adminFacilities.filter((f) => f.destinationId === destId);
  const foods = adminFoods.filter((f) => f.destinationId === destId);
  const routes = adminTourRoutes.filter((r) => r.destinationId === destId);
  const diaries = searchDiaries('', destId);

  const categories = useMemo(() => Array.from(new Set(facilities.map((f) => f.category))), [facilities]);
  const filteredFacilities = useMemo(
    () => facilities.filter((f) => (facilityFilter === 'all' || f.category === facilityFilter) && (!facilityQuery || f.name.includes(facilityQuery))),
    [facilities, facilityFilter, facilityQuery]
  );
  const safeRating = typeof dest?.rating === 'number' ? dest.rating.toFixed(1) : '暂无';
  const safeHot = typeof dest?.hotScore === 'number' ? String(dest.hotScore) : '暂无';
  const safeRatingCount = typeof dest?.ratingCount === 'number' ? dest.ratingCount : 0;
  const hasRated = dest ? ratedIds.has(dest.id) : false;

  const markRated = (destinationId: string) => {
    setRatedIds((prev) => {
      const next = new Set(prev);
      next.add(destinationId);
      sessionStorage.setItem('destination-rated-ids', JSON.stringify(Array.from(next)));
      return next;
    });
  };

  const handleRateDestination = async (score: number) => {
    if (!dest || hasRated || ratingPending) return;
    try {
      setRatingPending(true);
      await rateDestination(dest.id, score);
      markRated(dest.id);
      setHoverRating(0);
      pushMessage({
        type: 'non-clickable',
        title: '评分成功',
        content: '感谢你的评分反馈',
        source: 'destination',
        recommendScore: 0.7,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '评分失败';
      pushMessage({
        type: 'non-clickable',
        title: '评分失败',
        content: msg,
        source: 'destination',
        recommendScore: 0.5,
      });
    } finally {
      setRatingPending(false);
    }
  };

  const goMap = () => {
    if (!dest) return;
    recordBehavior({
      type: 'navigation',
      itemId: dest.id,
      itemType: 'destination',
      destinationId: dest.id,
      category: dest.category,
      tags: dest.tags,
      timestamp: new Date().toISOString(),
    });
    startNavigation(dest);
    addTab({ title: `导航 ${dest.name}`, route: `/map?dest=${dest.id}`, icon: 'map', closable: true });
    navigate(`/map?dest=${dest.id}`);
    pushMessage({ type: 'non-clickable', title: '开始导航', content: `正在前往 ${dest.name}`, source: 'navigation', recommendScore: 0.9 });
  };

  const goFacilityMap = (facilityId: string, facilityName: string) => {
    if (!dest) return;
    addTab({
      title: `${dest.name}-${facilityName}`,
      route: `/map?dest=${dest.id}&facility=${facilityId}`,
      icon: 'map',
      closable: true,
    });
    navigate(`/map?dest=${dest.id}&facility=${facilityId}`);
  };

  const goFoodMap = (foodName: string, facilityId?: string) => {
    if (!dest) return;
    const route = facilityId
      ? `/map?dest=${dest.id}&facility=${facilityId}`
      : `/map?dest=${dest.id}`;
    addTab({
      title: `${dest.name}-${foodName}`,
      route,
      icon: 'map',
      closable: true,
    });
    navigate(route);
  };

  const goRouteMap = (routeId: string, routeName: string) => {
    if (!dest) return;
    const route = `/map?dest=${dest.id}&route=${routeId}`;
    addTab({
      title: `${dest.name}-${routeName}`,
      route,
      icon: 'map',
      closable: true,
    });
    navigate(route);
  };

  const handleGenerateAIItinerary = async () => {
    if (!dest) return;
    const hours = Number(itineraryDurationHours);
    if (!Number.isFinite(hours) || hours <= 0 || hours > 24) {
      setItineraryError('预计游览时长请输入 0~24 小时内的数字');
      return;
    }
    if (!itineraryPreferences.trim()) {
      setItineraryError('请填写偏好关键词');
      return;
    }

    setItineraryLoading(true);
    setItineraryError('');
    setCopyingPlan(false);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const startTime = `${today}T${itineraryStartTime || '09:00'}:00+08:00`;
      const plan = await api.post<AIItineraryPlanResult>('/ai/itineraries/plan', {
        destinationId: dest.id,
        durationMinutes: Math.round(hours * 60),
        startTime,
        preferences: itineraryPreferences.trim(),
      });
      setItineraryPlan(plan);
      pushMessage({
        type: 'non-clickable',
        title: 'AI 行程单',
        content: '已生成行程建议，可在路线页查看详情',
        source: 'ai',
        recommendScore: 0.88,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '生成失败，请稍后重试';
      setItineraryError(msg);
      setItineraryPlan(null);
    } finally {
      setItineraryLoading(false);
    }
  };

  const copyPlanText = async () => {
    if (!itineraryPlan) return;
    const lines = [
      `AI 行程单`,
      `总时长：${itineraryPlan.totalMinutes} 分钟`,
      `概述：${itineraryPlan.summary}`,
      '',
      ...itineraryPlan.segments.map((seg) => `${seg.index}. ${seg.start}-${seg.end} ${seg.facilityName} | ${seg.activity}${seg.reason ? ` | 理由：${seg.reason}` : ''}`),
      ...(itineraryPlan.tips.length > 0 ? ['', `提示：${itineraryPlan.tips.join('；')}`] : []),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopyingPlan(true);
      setTimeout(() => setCopyingPlan(false), 1600);
    } catch {
      setItineraryError('复制失败，请检查浏览器剪贴板权限');
    }
  };

  if (!dest) {
    return (
      <div className="h-full flex items-center justify-center">
        <button className="text-primary-500" onClick={() => navigate('/')}>目的地不存在，返回首页</button>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-5 space-y-4">
      <div className="glass rounded-2xl p-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">{dest.name}</h1>
            <p className="text-sm text-text-muted">{dest.location.address}</p>
          </div>
          <button onClick={goMap} className="px-3 py-2 rounded-xl bg-primary-500 text-white text-sm">开始导航</button>
        </div>
        <p className="mt-3 text-sm text-text-secondary">{dest.description}</p>
      </div>

      <div className="flex gap-2">
        {(['overview', 'facilities', 'food', 'routes', 'diaries'] as const).map((k) => (
          <button key={k} onClick={() => setTab(k)} className={`px-3 py-1.5 rounded-lg text-xs ${tab === k ? 'bg-primary-500 text-white' : 'bg-white/70'}`}>
            {{ overview: '概览', facilities: '设施', food: '美食', routes: '路线', diaries: '日记' }[k]}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="glass rounded-xl p-4 text-sm space-y-2">
          <div>热度 {safeHot}</div>
          <div className="flex items-center gap-1">
            <span>评分</span>
            {[1, 2, 3, 4, 5].map((i) => (
              <button
                key={i}
                type="button"
                onClick={() => { void handleRateDestination(i); }}
                onMouseEnter={() => {
                  if (hasRated) return;
                  setHoverRating(i);
                }}
                onMouseLeave={() => setHoverRating(0)}
                className={`cursor-pointer p-0.5 ${(hasRated || ratingPending) ? 'opacity-50 cursor-not-allowed' : 'hover:scale-125 transition-transform'}`}
              >
                <svg width="12" height="12" viewBox="0 0 24 24"
                  fill={i <= (hoverRating || Math.round(dest?.rating ?? 0)) ? '#f97316' : 'none'}
                  stroke={i <= (hoverRating || Math.round(dest?.rating ?? 0)) ? '#f97316' : '#cbd5e1'}
                  strokeWidth="2">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                </svg>
              </button>
            ))}
            <span className="text-text-muted ml-1">
              {typeof dest?.rating === 'number' ? `${safeRating}（${safeRatingCount}人）` : '暂无'}
            </span>
          </div>
        </div>
      )}

      {tab === 'facilities' && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <input value={facilityQuery} onChange={(e) => setFacilityQuery(e.target.value)} placeholder="搜索设施" className="px-3 py-2 rounded-lg border" />
            <select value={facilityFilter} onChange={(e) => setFacilityFilter(e.target.value as FacilityCategory | 'all')} className="px-3 py-2 rounded-lg border">
              <option value="all">全部</option>
              {categories.map((c) => <option key={c} value={c}>{FACILITY_CATEGORY_LABELS[c] || c}</option>)}
            </select>
          </div>
          {mapDataLoading && facilities.length === 0 && (
            <div className="glass rounded-xl p-3 text-sm text-text-muted">设施数据加载中...</div>
          )}
          {filteredFacilities.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => goFacilityMap(f.id, f.name)}
              className="w-full text-left glass rounded-xl p-3 text-sm hover:bg-primary-50/70 transition-colors cursor-pointer"
            >
              {f.name} · {FACILITY_CATEGORY_LABELS[f.category] || f.category}
            </button>
          ))}
        </div>
      )}

      {tab === 'food' && foods.map((f) => (
        <button
          key={f.id}
          type="button"
          onClick={() => goFoodMap(f.name, f.facilityId)}
          className="w-full text-left glass rounded-xl p-3 text-sm hover:bg-primary-50/70 transition-colors cursor-pointer"
        >
          {f.name} · {f.restaurant}
        </button>
      ))}

      {tab === 'routes' && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-violet-200/70 bg-gradient-to-br from-violet-50/80 via-white to-sky-50/80 p-4 space-y-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-violet-900">AI 行程规划</div>
                <div className="text-xs text-violet-700/80 mt-1">输入时长和偏好，生成更舒适的游览节奏</div>
              </div>
              <button
                type="button"
                onClick={() => void handleGenerateAIItinerary()}
                disabled={itineraryLoading}
                className="shrink-0 px-4 py-2 rounded-xl bg-violet-600 text-white text-sm font-medium disabled:opacity-60 cursor-pointer"
              >
                {itineraryLoading ? '生成中...' : '生成 AI 行程单'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <label className="text-xs text-text-muted">
                预计游览时长（小时）
                <input
                  type="number"
                  min={1}
                  max={24}
                  step={0.5}
                  value={itineraryDurationHours}
                  onChange={(e) => setItineraryDurationHours(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-lg border bg-white"
                  placeholder="例如 6"
                />
              </label>
              <label className="text-xs text-text-muted">
                计划开始时间
                <input
                  type="time"
                  value={itineraryStartTime}
                  onChange={(e) => setItineraryStartTime(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-lg border bg-white"
                />
              </label>
            </div>

            <textarea
              value={itineraryPreferences}
              onChange={(e) => setItineraryPreferences(e.target.value)}
              className="w-full min-h-[96px] px-3 py-2 rounded-lg border text-sm bg-white resize-none"
              placeholder='偏好关键词，例如："每2小时休息一次；中午要吃饭；14:00-16:00尽量室内"'
            />

            {itineraryError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                生成失败：{itineraryError}
              </div>
            )}

            {itineraryLoading && (
              <div className="rounded-xl border border-violet-100 bg-white/80 p-3 space-y-3 animate-pulse">
                <div className="h-4 w-1/2 rounded bg-violet-100" />
                <div className="h-3 w-1/3 rounded bg-violet-100" />
                {[1, 2, 3].map((i) => (
                  <div key={i} className="rounded-lg border border-violet-100 p-2.5 space-y-2">
                    <div className="h-3 w-2/3 rounded bg-violet-100" />
                    <div className="h-3 w-5/6 rounded bg-violet-100" />
                  </div>
                ))}
              </div>
            )}

            {itineraryPlan && (
              <div className="rounded-xl bg-white/85 border border-violet-100 p-3 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-violet-800">{itineraryPlan.summary}</div>
                    <div className="text-xs text-text-muted mt-1">总时长：{itineraryPlan.totalMinutes} 分钟 · 共 {itineraryPlan.segments.length} 段</div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => { void copyPlanText(); }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white hover:bg-slate-50"
                    >
                      {copyingPlan ? '已复制' : '复制行程'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSegmentReason((v) => !v)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white hover:bg-slate-50"
                    >
                      {showSegmentReason ? '收起理由' : '展开理由'}
                    </button>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-2">
                  <div className="text-[11px] text-slate-600 mb-2">分段图例</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.values(SEGMENT_STYLES) as SegmentStyle[]).map((style) => (
                      <span key={style.label} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] ${style.chipClass}`}>
                        <span className={`inline-block h-1.5 w-1.5 rounded-full ${style.dotClass}`} />
                        {style.label}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  {itineraryPlan.segments.map((seg) => {
                    const style = inferSegmentStyle(seg);
                    return (
                      <div key={`${seg.index}-${seg.facilityId}`} className={`rounded-xl border bg-white p-3 ${style.borderClass}`}>
                        <div className="flex items-start gap-3">
                          <div className="w-16 shrink-0 text-[11px] text-slate-500 leading-4">
                            <div>{seg.start}</div>
                            <div>{seg.end}</div>
                          </div>
                          <div className="mt-0.5">
                            <span className={`inline-block h-2.5 w-2.5 rounded-full ${style.dotClass}`} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-semibold text-primary-900">{seg.index}. {seg.facilityName}</span>
                              <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] ${style.chipClass}`}>{style.label}</span>
                            </div>
                            <div className="text-xs text-text-secondary mt-1">{seg.activity}</div>
                            {showSegmentReason && seg.reason && <div className="text-[11px] text-text-muted mt-1">理由：{seg.reason}</div>}
                            {(seg.tags || []).length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {seg.tags!.slice(0, 4).map((tag) => (
                                  <span key={`${seg.index}-${tag}`} className="text-[10px] rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-slate-600">
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {itineraryPlan.tips.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    提示：{itineraryPlan.tips.join('；')}
                  </div>
                )}
              </div>
            )}
          </div>

          {routes.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => goRouteMap(r.id, r.name)}
              className="w-full text-left glass rounded-xl p-3 text-sm hover:bg-primary-50/70 transition-colors cursor-pointer"
            >
              {r.name} · {r.estimatedTime} 分钟
            </button>
          ))}
        </div>
      )}

      {tab === 'diaries' && (
        <div className="space-y-3">
          <button
            className="px-3 py-2 rounded-lg bg-violet-500 text-white text-sm"
            onClick={() => {
              generateAIDiary(dest.id);
              recordBehavior({
                type: 'view',
                itemId: dest.id,
                itemType: 'destination',
                destinationId: dest.id,
                category: dest.category,
                tags: dest.tags,
                timestamp: new Date().toISOString(),
              });
              pushMessage({ type: 'non-clickable', title: 'AI 日记', content: '已生成草稿，可在日记大厅编辑发布', source: 'ai', recommendScore: 0.8 });
            }}
          >
            AI 生成日记
          </button>
          {diaries.map((d) => (
            <div key={d.id} className="glass rounded-xl p-3">
              <div className="font-medium text-sm">{d.title}</div>
              <div className="text-xs text-text-muted mt-1">{d.authorName} · {new Date(d.createdAt).toLocaleDateString('zh-CN')}</div>
              <p className="text-sm mt-2 line-clamp-2">{d.content}</p>
              <div className="mt-2 flex gap-2">
                <button className="text-xs text-primary-500" onClick={() => incrementView(d.id)}>浏览 +1</button>
                <button className="text-xs text-orange-500" onClick={() => rateDiary(d.id, 5)}>五星</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default DestinationDetailPage;
