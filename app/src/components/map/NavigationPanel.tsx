import React from 'react';
import type { TransportType } from '../../utils/algorithms';
import { FACILITY_CATEGORY_LABELS, FACILITY_CATEGORY_ICONS, TRANSPORT_OPTIONS } from '../../utils/constants';
import { TRANSPORT_LABELS } from '../../utils/constants';
import type { FarNavigationResult, Destination, Facility } from '../../types';

interface NavigationPanelProps {
  navTarget: { id: string; name: string } | null;
  isFacilityNavMode: boolean;
  currentDestination: Destination | null;
  facilities: Facility[];
  transportType: TransportType;
  routeInfo: { time: number; distance: number } | null;
  facilityNavInfo: { time: number; distance: number; startName: string; endName: string } | null;
  farNavResult: FarNavigationResult | null;
  facilityNavStart: string | null;
  facilityNavEnd: string | null;
  searchQuery: string;
  searchFocused: boolean;
  filteredFacilities: Facility[];
  filteredDestinations: Destination[];
  searchInputRef: React.RefObject<HTMLInputElement | null>;

  onSearchQueryChange: (q: string) => void;
  onSearchFocus: () => void;
  onClearSearch: () => void;
  onNavTargetClick: (id: string, name: string) => void;
  onFacilityClick: (id: string) => void;
  onSetFacilityNavMode: () => void;
  onTransportTypeChange: (t: TransportType) => void;
  onClearNavigation: () => void;
}

const NavigationPanel: React.FC<NavigationPanelProps> = ({
  navTarget, isFacilityNavMode, currentDestination, facilities, transportType,
  routeInfo, facilityNavInfo, farNavResult, facilityNavStart, facilityNavEnd,
  searchQuery, searchFocused, filteredFacilities, filteredDestinations, searchInputRef,
  onSearchQueryChange, onSearchFocus, onClearSearch,
  onNavTargetClick, onFacilityClick, onSetFacilityNavMode,
  onTransportTypeChange, onClearNavigation,
}) => {
  return (
    <div className="absolute top-4 left-4 z-[30] w-[400px]" onClick={e => e.stopPropagation()}>
      {/* 搜索模式（无导航目标） */}
      {!navTarget && !isFacilityNavMode && (
        <div className="relative">
          {/* 搜索输入框 */}
          <div className="bg-white rounded-2xl shadow-lg border border-gray-200/80 px-5 py-4 flex items-center gap-3">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={e => onSearchQueryChange(e.target.value)}
              onFocus={onSearchFocus}
              placeholder="搜索景点、设施..."
              className="flex-1 bg-transparent text-base text-primary-900 placeholder-text-muted outline-none"
            />
            {searchQuery && (
              <button onClick={onClearSearch} className="text-text-muted hover:text-primary-500 cursor-pointer">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            )}
          </div>

          {/* 搜索下拉结果 */}
          {searchFocused && searchQuery && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-xl border border-gray-200/80 overflow-hidden max-h-[50vh] overflow-y-auto">
              {filteredFacilities.length > 0 && (
                <div>
                  <div className="px-4 pt-3 pb-1.5 text-[10px] font-semibold text-text-muted uppercase tracking-wider">
                    景区设施 ({filteredFacilities.length})
                  </div>
                  {filteredFacilities.map(fac => (
                    <button
                      key={fac.id}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 hover:bg-primary-50 transition-colors cursor-pointer text-left"
                      onClick={(e) => { e.stopPropagation(); e.preventDefault(); onFacilityClick(fac.id); }}
                    >
                      <div className="w-8 h-8 rounded-xl bg-violet-100 flex items-center justify-center flex-shrink-0">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d={FACILITY_CATEGORY_ICONS[fac.category] || FACILITY_CATEGORY_ICONS.other} />
                        </svg>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-primary-900 truncate">{fac.name}</div>
                        <div className="text-[10px] text-text-muted">{FACILITY_CATEGORY_LABELS[fac.category] || fac.category}</div>
                      </div>
                      {fac.hotScore && <span className="text-[10px] text-orange-500">🔥 {fac.hotScore}</span>}
                    </button>
                  ))}
                </div>
              )}

              {filteredDestinations.length > 0 && (
                <div>
                  <div className="h-px bg-primary-100 mx-3" />
                  <div className="px-4 pt-2 pb-1.5 text-[10px] font-semibold text-text-muted uppercase tracking-wider">
                    其他目的地 ({filteredDestinations.length})
                  </div>
                  {filteredDestinations.slice(0, 5).map(dest => (
                    <button
                      key={dest.id}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 hover:bg-primary-50 transition-colors cursor-pointer text-left"
                      onClick={(e) => { e.stopPropagation(); e.preventDefault(); onNavTargetClick(`dest-${dest.id}`, dest.name); }}
                    >
                      <div className="w-8 h-8 rounded-xl bg-primary-100 flex items-center justify-center flex-shrink-0">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" strokeWidth="1.8">
                          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
                        </svg>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-primary-900 truncate">{dest.name}</div>
                        <div className="text-[10px] text-text-muted">{dest.location.city} · {dest.category}</div>
                      </div>
                      <span className={dest.type === 'scenic' ? 'badge-scenic' : 'badge-campus'}>
                        {dest.type === 'scenic' ? '景区' : '校园'}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {filteredFacilities.length === 0 && filteredDestinations.length === 0 && (
                <div className="px-4 py-6 text-center text-sm text-text-muted">未找到相关结果</div>
              )}
            </div>
          )}

          {/* 设施间导航入口 */}
          {searchFocused && !searchQuery && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-xl border border-gray-200/80 p-3">
              <button
                onClick={onSetFacilityNavMode}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-green-500 to-emerald-500 text-white text-sm font-semibold shadow-sm hover:shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
                设施间导航
              </button>
            </div>
          )}
        </div>
      )}

      {/* 导航目标卡片 */}
      {navTarget && (
        <NavTargetCard
          navTarget={navTarget}
          currentDestination={currentDestination}
          facilities={facilities}
          transportType={transportType}
          isFacilityNavMode={isFacilityNavMode}
          routeInfo={routeInfo}
          facilityNavInfo={facilityNavInfo}
          farNavResult={farNavResult}
          facilityNavStart={facilityNavStart}
          facilityNavEnd={facilityNavEnd}
          onTransportTypeChange={onTransportTypeChange}
          onClearNavigation={onClearNavigation}
          onFacilityClick={onFacilityClick}
        />
      )}

      {/* 设施间导航卡片（无 navTarget 时） */}
      {isFacilityNavMode && !navTarget && (
        <FacilityNavCard
          facilities={facilities}
          transportType={transportType}
          facilityNavInfo={facilityNavInfo}
          facilityNavStart={facilityNavStart}
          facilityNavEnd={facilityNavEnd}
          onTransportTypeChange={onTransportTypeChange}
          onClearNavigation={onClearNavigation}
        />
      )}
    </div>
  );
};

/* ===== 导航目标卡片 ===== */
const NavTargetCard: React.FC<{
  navTarget: { id: string; name: string };
  currentDestination: Destination | null;
  facilities: Facility[];
  transportType: TransportType;
  isFacilityNavMode: boolean;
  routeInfo: { time: number; distance: number } | null;
  facilityNavInfo: { time: number; distance: number; startName: string; endName: string } | null;
  farNavResult: FarNavigationResult | null;
  facilityNavStart: string | null;
  facilityNavEnd: string | null;
  onTransportTypeChange: (t: TransportType) => void;
  onClearNavigation: () => void;
  onFacilityClick: (id: string) => void;
}> = ({ navTarget, currentDestination, facilities, transportType, isFacilityNavMode, routeInfo, facilityNavInfo, farNavResult, facilityNavStart, facilityNavEnd, onTransportTypeChange, onClearNavigation, onFacilityClick }) => {
  const isDestMode = navTarget.id.startsWith('dest-');

  return (
    <div className="bg-white rounded-2xl shadow-xl border border-gray-200/80 overflow-hidden">
      {/* 头部 */}
      <div className="px-5 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${isDestMode ? 'bg-orange-100' : 'bg-primary-100'}`}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={isDestMode ? '#f97316' : '#0ea5e9'} strokeWidth="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
          </div>
          <div className="min-w-0">
            <div className="text-xs text-text-muted leading-none mb-1">{isDestMode ? '已切换至' : '导航至'}</div>
            <div className="text-base font-bold text-primary-900 truncate">{navTarget.name}</div>
          </div>
        </div>
        <button onClick={onClearNavigation} className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors cursor-pointer flex-shrink-0 ml-2">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>

      <div className="px-5 pb-4 space-y-3">
        {isDestMode ? (
          <div>
            <div className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-sky-50 border border-sky-100 text-sm text-sky-600 font-medium mb-3">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
              请点击下方设施或地图标记进行导航
            </div>
            {facilities.length > 0 ? (
              <div>
                <div className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">景区设施</div>
                <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                  {facilities.slice(0, 8).map(fac => (
                    <button key={fac.id} onClick={() => onFacilityClick(fac.id)}
                      className="flex-shrink-0 px-3 py-2.5 rounded-lg bg-gray-50 border border-gray-200 hover:border-primary-300 hover:bg-primary-50 transition-all cursor-pointer">
                      <div className="text-sm font-medium text-primary-900 whitespace-nowrap">{fac.name}</div>
                      <div className="text-xs text-text-muted whitespace-nowrap">{FACILITY_CATEGORY_LABELS[fac.category] || fac.category}</div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-sm text-text-muted text-center py-3">该目的地暂无设施数据</div>
            )}
          </div>
        ) : (
          <>
            {/* 当前目的地 */}
            {currentDestination && (
              <div className="flex items-center gap-2 text-sm text-text-secondary">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>
                <span>当前目的地：</span>
                <span className="font-semibold text-primary-900">{currentDestination.name}</span>
              </div>
            )}

            {/* 交通方式 */}
            <TransportSelector transportType={transportType} onChange={onTransportTypeChange} theme="blue" />

            {/* 设施间导航起终点 */}
            {isFacilityNavMode && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center flex-shrink-0"><span className="text-sm font-bold text-white">A</span></div>
                  <div className="flex-1 text-sm text-primary-900 bg-green-50 rounded-xl px-3 py-2.5">
                    {facilityNavStart ? facilities.find(f => f.id === facilityNavStart)?.name ?? '已选择起点' : '点击地图设施设为起点'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-red-500 flex items-center justify-center flex-shrink-0"><span className="text-sm font-bold text-white">B</span></div>
                  <div className="flex-1 text-sm text-primary-900 bg-red-50 rounded-xl px-3 py-2.5">
                    {facilityNavEnd ? facilities.find(f => f.id === facilityNavEnd)?.name ?? '已选择终点' : facilityNavStart ? '点击地图设施设为终点' : '请先选择起点'}
                  </div>
                </div>
              </div>
            )}

            {/* 距离 & 用时 */}
            {(routeInfo || facilityNavInfo) && (
              <div className="grid grid-cols-2 gap-2">
                {isFacilityNavMode && facilityNavInfo ? (
                  <>
                    <div className="rounded-xl bg-primary-50 border border-primary-100 px-3 py-3 text-center">
                      <div className="text-xs text-primary-400 mb-1">距离</div>
                      <div className="text-base font-bold text-primary-700">{Math.round(facilityNavInfo.distance)} 米</div>
                    </div>
                    <div className="rounded-xl bg-primary-50 border border-primary-100 px-3 py-3 text-center">
                      <div className="text-xs text-primary-400 mb-1">预计用时</div>
                      <div className="text-base font-bold text-primary-700">约 {Math.round(facilityNavInfo.time / 60)} 分钟</div>
                    </div>
                  </>
                ) : routeInfo && farNavResult ? (
                  <>
                    <div className="rounded-xl bg-blue-50 border border-blue-100 px-3 py-3 text-center">
                      <div className="text-xs text-blue-500 mb-1">外部路程</div>
                      <div className="text-base font-bold text-blue-700">{(farNavResult.externalDistance / 1000).toFixed(1)} km</div>
                      <div className="text-xs text-blue-400">约 {Math.round(farNavResult.externalTime / 60)} 分钟</div>
                    </div>
                    {farNavResult.hasInternalRoute && (
                      <div className="rounded-xl bg-green-50 border border-green-100 px-3 py-3 text-center">
                        <div className="text-xs text-green-500 mb-1">园区内部</div>
                        <div className="text-base font-bold text-green-700">{Math.round(farNavResult.internalDistance)} 米</div>
                        <div className="text-xs text-green-400">约 {Math.round(farNavResult.internalTime / 60)} 分钟</div>
                      </div>
                    )}
                  </>
                ) : routeInfo ? (
                  <>
                    <div className="rounded-xl bg-primary-50 border border-primary-100 px-3 py-3 text-center">
                      <div className="text-xs text-primary-400 mb-1">距离</div>
                      <div className="text-base font-bold text-primary-700">{routeInfo.distance >= 1000 ? (routeInfo.distance / 1000).toFixed(1) + ' km' : Math.round(routeInfo.distance) + ' 米'}</div>
                    </div>
                    <div className="rounded-xl bg-primary-50 border border-primary-100 px-3 py-3 text-center">
                      <div className="text-xs text-primary-400 mb-1">预计用时</div>
                      <div className="text-base font-bold text-primary-700">{routeInfo.time >= 3600 ? Math.round(routeInfo.time / 3600) + ' 小时' : routeInfo.time >= 60 ? Math.round(routeInfo.time / 60) + ' 分钟' : Math.round(routeInfo.time) + ' 秒'}</div>
                    </div>
                  </>
                ) : null}
              </div>
            )}

            {/* 远距离导航提示 */}
            {farNavResult && (
              <div className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-orange-50 border border-orange-100 text-sm text-orange-600 font-medium">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                请先前往「{farNavResult.gateName}」进入园区
              </div>
            )}

            {/* 周边景点推荐 */}
            {facilities.length > 0 && !isFacilityNavMode && (
              <div>
                <div className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">周边景点</div>
                <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                  {facilities.filter(f => f.id !== navTarget.id).slice(0, 6).map(fac => (
                    <button key={fac.id} onClick={() => onFacilityClick(fac.id)}
                      className="flex-shrink-0 px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 hover:border-primary-300 hover:bg-primary-50 transition-all cursor-pointer">
                      <div className="text-sm font-medium text-primary-900 whitespace-nowrap">{fac.name}</div>
                      <div className="text-xs text-text-muted whitespace-nowrap">{FACILITY_CATEGORY_LABELS[fac.category] || fac.category}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

/* ===== 设施间导航卡片 ===== */
const FacilityNavCard: React.FC<{
  facilities: Facility[];
  transportType: TransportType;
  facilityNavInfo: { time: number; distance: number; startName: string; endName: string } | null;
  facilityNavStart: string | null;
  facilityNavEnd: string | null;
  onTransportTypeChange: (t: TransportType) => void;
  onClearNavigation: () => void;
}> = ({ facilities, transportType, facilityNavInfo, facilityNavStart, facilityNavEnd, onTransportTypeChange, onClearNavigation }) => (
  <div className="bg-white rounded-2xl shadow-xl border border-gray-200/80 overflow-hidden">
    <div className="px-5 py-4 flex items-center justify-between">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-green-100 flex items-center justify-center flex-shrink-0">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2"><path d="M9 18l6-6-6-6"/></svg>
        </div>
        <span className="text-base font-bold text-primary-900">设施间导航</span>
      </div>
      <button onClick={onClearNavigation} className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors cursor-pointer">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>

    <div className="px-5 pb-4 space-y-3">
      <TransportSelector transportType={transportType} onChange={onTransportTypeChange} theme="green" />

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center flex-shrink-0"><span className="text-sm font-bold text-white">A</span></div>
          <div className="flex-1 text-sm text-primary-900 bg-green-50 rounded-xl px-3 py-2.5">
            {facilityNavStart ? facilities.find(f => f.id === facilityNavStart)?.name ?? '已选择起点' : '点击地图设施设为起点'}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-red-500 flex items-center justify-center flex-shrink-0"><span className="text-sm font-bold text-white">B</span></div>
          <div className="flex-1 text-sm text-primary-900 bg-red-50 rounded-xl px-3 py-2.5">
            {facilityNavEnd ? facilities.find(f => f.id === facilityNavEnd)?.name ?? '已选择终点' : facilityNavStart ? '点击地图设施设为终点' : '请先选择起点'}
          </div>
        </div>
      </div>

      {facilityNavInfo && (
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-green-50 border border-green-100 px-3 py-3 text-center">
            <div className="text-xs text-green-500 mb-1">距离</div>
            <div className="text-base font-bold text-green-700">{Math.round(facilityNavInfo.distance)} 米</div>
          </div>
          <div className="rounded-xl bg-green-50 border border-green-100 px-3 py-3 text-center">
            <div className="text-xs text-green-500 mb-1">预计用时</div>
            <div className="text-base font-bold text-green-700">约 {Math.round(facilityNavInfo.time / 60)} 分钟</div>
          </div>
        </div>
      )}
    </div>
  </div>
);

/* ===== 交通方式选择器 ===== */
const TransportSelector: React.FC<{
  transportType: TransportType;
  onChange: (t: TransportType) => void;
  theme: 'blue' | 'green';
  onNavTargetClick?: (id: string, name: string) => void;
}> = ({ transportType, onChange, theme }) => {
  const activeColor = theme === 'green' ? 'bg-green-500' : 'bg-primary-500';
  const hoverColor = theme === 'green' ? 'hover:border-green-300 hover:bg-green-50' : 'hover:border-primary-300 hover:bg-primary-50';

  return (
    <div>
      <div className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">交通方式</div>
      <div className="flex gap-1.5">
        {TRANSPORT_OPTIONS.map(opt => (
          <button
            key={opt.key}
            onClick={() => onChange(opt.key)}
            className={`flex-1 px-2 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
              transportType === opt.key
                ? `${activeColor} text-white shadow-sm`
                : `bg-gray-50 text-text-secondary border border-gray-200 ${hoverColor}`
            }`}
          >
            {opt.icon} {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
};

export default NavigationPanel;
