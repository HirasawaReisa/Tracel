import React, { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { DESTINATIONS, TOUR_ROUTES } from '../data/mockData';
import { useTabStore, useNavigationStore, useSidePanelStore, useDiaryStore, useAdminStore } from '@/store';
import { usePreloadMapData } from '../hooks/usePreloadMapData';
import CameraButton from '../components/common/CameraButton';
import type { FacilityCategory } from '../types';
import { useSidePanelStore as useSidePanelStoreOnly } from '@/store';

const CATEGORY_LABELS: Record<FacilityCategory, string> = {
  restroom: '卫生间',
  supermarket: '超市/便利店',
  restaurant: '餐厅',
  parking: '停车场',
  firstaid: '急救站',
  scenic_spot: '景点/场所',
  building: '建筑',
  other: '其他',
};

const CATEGORY_ICONS: Record<FacilityCategory, string> = {
  restroom: '🚻',
  supermarket: '🛒',
  restaurant: '🍜',
  parking: '🅿️',
  firstaid: '🏥',
  scenic_spot: '🌟',
  building: '🏛️',
  other: '📍',
};

const DestinationDetailPage: React.FC = () => {
  const loading = usePreloadMapData();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { addTab } = useTabStore();
  const { startNavigation } = useNavigationStore();
  const { pushMessage } = useSidePanelStore();
  const { incrementView, rateDiary, searchDiaries, generateAIDiary } = useDiaryStore();
  const { adminFacilities, adminFoods } = useAdminStore();
  const [activeTab, setActiveTab] = useState<'overview' | 'facilities' | 'food' | 'routes' | 'diaries'>('overview');
  const [facilityFilter, setFacilityFilter] = useState<FacilityCategory | 'all'>('all');
  const [facilityQuery, setFacilityQuery] = useState('');
  const [userRating, setUserRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);

  const dest = DESTINATIONS.find(d => d.id === id);
  if (!dest) {
    return (
      <div className="h-full flex items-center justify-center text-text-muted">
        <div className="text-center">
          <div className="text-4xl mb-3">🗺️</div>
          <div className="text-lg font-medium">目的地未找到</div>
          <button className="mt-4 text-primary-500 hover:underline cursor-pointer" onClick={() => navigate('/')}>返回首页</button>
        </div>
      </div>
    );
  }

  const facilities = adminFacilities.filter(f => f.destinationId === dest.id);
  const foods = adminFoods.filter(f => f.destinationId === dest.id);
  const routes = TOUR_ROUTES.filter(r => r.destinationId === dest.id);
  const diaries = searchDiaries('', dest.id);

  // 设施类别去重
  const availableCategories = useMemo(() => {
    const cats = new Set(facilities.map(f => f.category));
    return Array.from(cats);
  }, [facilities]);

  // 过滤后的设施列表
  const filteredFacilities = useMemo(() => {
    return facilities.filter(f => {
      const matchCat = facilityFilter === 'all' || f.category === facilityFilter;
      const matchQ = !facilityQuery || f.name.includes(facilityQuery);
      return matchCat && matchQ;
    });
  }, [facilities, facilityFilter, facilityQuery]);

  const handleStartNavigation = () => {
    startNavigation(dest);
    addTab({ title: `导航 · ${dest.name}`, route: `/map?dest=${dest.id}`, icon: 'map', closable: true });
    navigate(`/map?dest=${dest.id}`);
    pushMessage({
      type: 'non-clickable',
      title: '开始导航',
      content: `正在前往 ${dest.name}，祝旅途愉快！`,
      source: 'navigation',
      recommendScore: 0.9,
    });
  };

  const stars = (rating: number) => {
    return [1,2,3,4,5].map(i => (
      <svg key={i} width="14" height="14" viewBox="0 0 24 24"
        fill={i <= Math.round(rating) ? '#f97316' : 'none'}
        stroke={i <= Math.round(rating) ? '#f97316' : '#cbd5e1'}
        strokeWidth="2">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
      </svg>
    ));
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-primary-200 border-t-primary-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* 封面区 */}
      <div className="relative flex-shrink-0 h-48 overflow-hidden">
        <img src={dest.coverImage} alt={dest.name} className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        {/* 基本信息 */}
        <div className="absolute bottom-0 left-0 right-0 p-5">
          <div className="flex items-end justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className={dest.type === 'scenic' ? 'badge-scenic' : 'badge-campus'}>
                  {dest.type === 'scenic' ? '景区' : '校园'}
                </span>
                <span className="text-xs text-white/80">{dest.category}</span>
              </div>
              <h1 className="text-2xl font-bold text-white">{dest.name}</h1>
              <div className="flex items-center gap-1 mt-1">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                <span className="text-xs text-white/80">{dest.location.address}</span>
              </div>
            </div>
            {/* 相机按钮 */}
            <CameraButton variant="floating" destinationId={dest.id} />
          </div>
        </div>
      </div>

      {/* 统计数据行 */}
      <div className="flex-shrink-0 glass border-b border-white/50 px-5 py-3">
        <div className="flex items-center gap-6">
          {/* 评分 */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5">{stars(dest.rating)}</div>
            <span className="text-lg font-bold text-primary-900">{dest.rating.toFixed(1)}</span>
            <span className="text-xs text-text-muted">({dest.ratingCount.toLocaleString()}人评)</span>
          </div>
          {/* 热度 */}
          <div className="flex items-center gap-1.5">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f97316" strokeWidth="2"><path d="M12 2c0 0-7 7-7 13a7 7 0 0 0 14 0c0-6-7-13-7-13z"/></svg>
            <span className="text-sm font-semibold text-orange-500">{(dest.hotScore / 1000).toFixed(1)}k</span>
            <span className="text-xs text-text-muted">热度</span>
          </div>
          {/* 标签 */}
          <div className="flex items-center gap-1 flex-wrap">
            {dest.tags.slice(0, 3).map(tag => (
              <span key={tag} className="text-xs bg-primary-50 text-primary-600 px-2 py-0.5 rounded-full border border-primary-100">{tag}</span>
            ))}
          </div>
          {/* 导航按钮 */}
          <button
            onClick={handleStartNavigation}
            className="ml-auto flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-primary-500 to-primary-400 text-white text-sm font-medium rounded-xl hover:from-primary-600 hover:to-primary-500 transition-all shadow-sm cursor-pointer"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>
            开始导航
          </button>
        </div>
      </div>

      {/* 选项卡切换 */}
      <div className="flex-shrink-0 border-b border-primary-100/50 px-5">
        <div className="flex items-center gap-1">
          {[
            { key: 'overview', label: '概览' },
            { key: 'facilities', label: `设施 (${facilities.length})` },
            { key: 'food', label: `美食 (${foods.length})` },
            { key: 'routes', label: `推荐路线 (${routes.length})` },
            { key: 'diaries', label: `日记 (${diaries.length})` },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as typeof activeTab)}
              className={`px-4 py-2.5 text-sm font-medium transition-all cursor-pointer border-b-2 -mb-px ${
                activeTab === tab.key
                  ? 'border-primary-500 text-primary-600'
                  : 'border-transparent text-text-secondary hover:text-primary-600'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 内容区 */}
      <div className="flex-1 overflow-y-auto p-5">
        {activeTab === 'overview' && (
          <div className="space-y-4">
            <div className="glass rounded-2xl p-4">
              <h3 className="text-sm font-semibold text-primary-900 mb-2">简介</h3>
              <p className="text-sm text-text-secondary leading-relaxed">{dest.description}</p>
            </div>
            <div className="glass rounded-2xl p-4">
              <h3 className="text-sm font-semibold text-primary-900 mb-3">地理位置</h3>
              <div className="flex items-center gap-2 text-sm text-text-secondary">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" strokeWidth="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                {dest.location.address}
              </div>
              <div className="mt-2 text-xs text-text-muted">
                坐标：{dest.location.lat.toFixed(4)}°N, {dest.location.lng.toFixed(4)}°E
              </div>
            </div>
          </div>
        )}

        {activeTab === 'facilities' && (
          <div className="space-y-3">
            {/* 搜索 + 类别过滤器 */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 bg-white/60 rounded-xl px-3 py-2 border border-primary-100">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                <input
                  type="text" value={facilityQuery}
                  onChange={e => setFacilityQuery(e.target.value)}
                  placeholder="搜索设施名称..."
                  className="flex-1 bg-transparent text-sm text-primary-900 placeholder-text-muted outline-none"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button onClick={() => setFacilityFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${facilityFilter === 'all' ? 'bg-primary-500 text-white' : 'bg-white/60 text-text-secondary border border-primary-100 hover:border-primary-300'}`}>
                  全部
                </button>
                {availableCategories.map(cat => (
                  <button key={cat} onClick={() => setFacilityFilter(cat)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${facilityFilter === cat ? 'bg-primary-500 text-white' : 'bg-white/60 text-text-secondary border border-primary-100 hover:border-primary-300'}`}>
                    {CATEGORY_ICONS[cat]} {CATEGORY_LABELS[cat]}
                  </button>
                ))}
              </div>
            </div>
            {/* 设施列表 */}
            {filteredFacilities.length === 0 ? (
              <div className="text-center py-8 text-text-muted text-sm">暂无符合条件的设施</div>
            ) : (
              filteredFacilities.map(fac => (
                <div key={fac.id} className="glass rounded-xl px-4 py-3 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-primary-50 flex items-center justify-center flex-shrink-0 text-base">
                    {CATEGORY_ICONS[fac.category]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-primary-900">{fac.name}</div>
                    <div className="text-xs text-text-muted">{CATEGORY_LABELS[fac.category]}</div>
                    {fac.floor !== undefined && (
                      <div className="text-xs text-primary-400">第 {fac.floor} 层</div>
                    )}
                  </div>
                  <div className="text-right flex-shrink-0">
                    {fac.hotScore ? (
                      <div className="text-xs text-orange-500 font-medium">{fac.hotScore} 热度</div>
                    ) : null}
                    {fac.isOpen !== undefined && (
                      <div className={`text-xs font-medium mt-0.5 ${fac.isOpen ? 'text-green-500' : 'text-red-400'}`}>
                        {fac.isOpen ? '营业中' : '已关闭'}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'food' && (
          <div className="space-y-2">
            {foods.length === 0 ? (
              <div className="text-center py-8 text-text-muted text-sm">暂无美食数据</div>
            ) : (
              foods.map(food => (
                <div key={food.id} className="glass rounded-xl px-4 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-sm font-medium text-primary-900">{food.name}</span>
                      <span className="text-xs bg-orange-50 text-orange-500 px-1.5 py-0.5 rounded-full border border-orange-100">{food.cuisine}</span>
                    </div>
                    <div className="text-xs text-text-muted">{food.restaurant}</div>
                    <div className="flex items-center gap-0.5 mt-1">
                      {[1,2,3,4,5].map(i => (
                        <svg key={i} width="10" height="10" viewBox="0 0 24 24" fill={i <= Math.round(food.rating) ? '#f97316' : 'none'} stroke={i <= Math.round(food.rating) ? '#f97316' : '#cbd5e1'} strokeWidth="2">
                          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                        </svg>
                      ))}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold text-primary-600">¥{food.price}</div>
                    <div className="text-xs text-text-muted">人均</div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'routes' && (
          <div className="space-y-3">
            {routes.length === 0 ? (
              <div className="text-center py-8 text-text-muted text-sm">暂无推荐路线</div>
            ) : (
              routes.map(route => (
                <div key={route.id} className="glass rounded-xl p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          route.type === 'season' ? 'bg-green-100 text-green-600' : 'bg-orange-100 text-orange-600'
                        }`}>
                          {route.type === 'season' ? '时令路线' : '人气路线'}
                        </span>
                        {route.season && <span className="text-xs text-text-muted">适合{route.season}季</span>}
                      </div>
                      <div className="text-sm font-semibold text-primary-900">{route.name}</div>
                      <div className="text-xs text-text-secondary mt-1">{route.description}</div>
                    </div>
                    <div className="text-right flex-shrink-0 ml-3">
                      <div className="text-sm font-medium text-primary-600">{route.estimatedTime}min</div>
                      <div className="text-xs text-text-muted">预计用时</div>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center gap-1 flex-wrap">
                    <span className="text-xs text-text-muted">经过：</span>
                    {route.stops.map((stopId, idx) => {
                      const fac = adminFacilities.find(f => f.id === stopId);
                      return (
                        <React.Fragment key={stopId}>
                          <span className="text-xs bg-primary-50 text-primary-600 px-1.5 py-0.5 rounded">{fac?.name || stopId}</span>
                          {idx < route.stops.length - 1 && <span className="text-text-muted text-xs">→</span>}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'diaries' && (
          <div className="space-y-3">
            {/* AI生成按钮 */}
            <button
              onClick={() => {
                generateAIDiary(dest.id);
                pushMessage({
                  type: 'clickable',
                  title: 'AI日记生成',
                  content: '已为你生成日记草稿，可在日记编辑器中编辑后发布',
                  source: 'ai-diary',
                  recommendScore: 0.9,
                });
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-gradient-to-r from-violet-500 to-purple-500 text-white text-sm font-medium rounded-xl hover:from-violet-600 hover:to-purple-600 transition-all shadow-sm cursor-pointer"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/><path d="M12 8v4l3 3"/></svg>
              AI一键生成日记
            </button>

            {diaries.length === 0 ? (
              <div className="text-center py-8 text-text-muted text-sm">暂无相关日记，快去写第一篇吧！</div>
            ) : (
              diaries.map(diary => (
                <div key={diary.id} className="glass rounded-2xl overflow-hidden shadow-sm"
                  onClick={() => incrementView(diary.id)}>
                  {diary.media[0] && (
                    <img src={diary.media[0].url} alt={diary.title} className="w-full h-32 object-cover" />
                  )}
                  <div className="p-3">
                    <div className="flex items-center gap-2 mb-1.5">
                      <div className="w-6 h-6 rounded-full bg-primary-100 flex items-center justify-center text-xs font-bold text-primary-600">
                        {diary.authorName[0]}
                      </div>
                      <span className="text-xs font-medium text-text-secondary">{diary.authorName}</span>
                      {diary.isAIGenerated && <span className="text-xs bg-violet-50 text-violet-500 px-1.5 py-0.5 rounded-full">AI生成</span>}
                      <span className="ml-auto text-xs text-text-muted">{new Date(diary.createdAt).toLocaleDateString('zh-CN')}</span>
                    </div>
                    <h3 className="text-sm font-bold text-primary-900 mb-1">{diary.title}</h3>
                    <p className="text-xs text-text-secondary line-clamp-2 mb-2">{diary.content}</p>
                    {/* 标签 */}
                    <div className="flex flex-wrap gap-1 mb-2">
                      {diary.tags.slice(0, 3).map((tag, i) => (
                        <span key={i} className={`text-xs px-1.5 py-0.5 rounded-full ${
                          tag.type === 'complaint' ? 'bg-red-50 text-red-500' :
                          tag.type === 'highlight' ? 'bg-green-50 text-green-600' :
                          'bg-primary-50 text-primary-600'
                        }`}>{tag.value}</span>
                      ))}
                    </div>
                    {/* 评分行 */}
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-text-muted">{diary.viewCount} 浏览</span>
                      <span className="text-xs text-orange-500">{diary.rating.toFixed(1)} 分 ({diary.ratingCount}人)</span>
                      {/* 用户评分 */}
                      <div className="ml-auto flex items-center gap-0.5">
                        {[1,2,3,4,5].map(i => (
                          <button key={i}
                            onMouseEnter={() => setHoverRating(i)}
                            onMouseLeave={() => setHoverRating(0)}
                            onClick={(e) => { e.stopPropagation(); setUserRating(i); rateDiary(diary.id, i); }}
                            className="cursor-pointer p-0.5">
                            <svg width="12" height="12" viewBox="0 0 24 24"
                              fill={(hoverRating || userRating) >= i ? '#f97316' : 'none'}
                              stroke={(hoverRating || userRating) >= i ? '#f97316' : '#cbd5e1'}
                              strokeWidth="2">
                              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                            </svg>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default DestinationDetailPage;
