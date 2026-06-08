import React from 'react';
import { Popup } from 'react-leaflet';
import type { Facility } from '../../types';
import type { NearbyReachableFacility } from '../../services/routeService';
import { FACILITY_CATEGORY_LABELS } from '../../utils/constants';

interface FacilityPreviewPopupProps {
  facility: Facility;
  position: [number, number];
  canOpenIndoorNavigation: boolean;
  nearbyLoading: boolean;
  nearbyResults: NearbyReachableFacility[];
  nearbySearched: boolean;
  nearbyCategoryFilter: string;
  nearbyCategoryOptions: string[];
  displayedNearbyResults: NearbyReachableFacility[];
  onClose: () => void;
  onPreviewNavigate: () => void;
  onSearchNearby: () => void;
  onOpenIndoorNavigation: () => void;
  onNearbyCategoryChange: (category: string) => void;
  onNearbyFacilityNavigate: (facilityId: string) => void;
}

const FacilityPreviewPopup: React.FC<FacilityPreviewPopupProps> = ({
  facility,
  position,
  canOpenIndoorNavigation,
  nearbyLoading,
  nearbyResults,
  nearbySearched,
  nearbyCategoryFilter,
  nearbyCategoryOptions,
  displayedNearbyResults,
  onClose,
  onPreviewNavigate,
  onSearchNearby,
  onOpenIndoorNavigation,
  onNearbyCategoryChange,
  onNearbyFacilityNavigate,
}) => (
  <Popup
    position={position}
    eventHandlers={{ remove: onClose }}
  >
    <div className="glass rounded-xl p-3 min-w-[180px] -m-1">
      <div className="text-sm font-bold text-sky-900 mb-1">{facility.name}</div>
      <div className="inline-block px-2 py-0.5 rounded-md bg-gradient-to-r from-violet-400 to-violet-500 text-white text-[11px] font-medium">
        {FACILITY_CATEGORY_LABELS[facility.category] || facility.category}
      </div>
      {facility.hotScore !== undefined && (
        <div className="text-[11px] text-orange-500 mt-1.5 flex items-center gap-1">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>
          热度 {facility.hotScore}
        </div>
      )}
      {facility.isOpen !== undefined && (
        <div className={`text-[11px] mt-1 ${facility.isOpen ? 'text-green-600' : 'text-red-500'}`}>
          {facility.isOpen ? '开放' : '关闭'}
        </div>
      )}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onPreviewNavigate();
        }}
        className="mt-2 w-full py-1.5 rounded-lg bg-sky-500 text-white text-xs font-medium hover:bg-sky-600 transition-colors cursor-pointer"
      >
        导航到这里
      </button>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onSearchNearby();
        }}
        disabled={nearbyLoading}
        className="mt-2 w-full py-1.5 rounded-lg bg-violet-500 text-white text-xs font-medium hover:bg-violet-600 transition-colors cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5"
      >
        {nearbyLoading && <span className="w-3 h-3 rounded-full border border-white/70 border-t-transparent animate-spin" />}
        {nearbyLoading ? '搜索中...' : '搜索附近'}
      </button>
      {canOpenIndoorNavigation && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onOpenIndoorNavigation();
          }}
          className="mt-2 w-full py-1.5 rounded-lg bg-emerald-500 text-white text-xs font-medium hover:bg-emerald-600 transition-colors cursor-pointer"
        >
          室内导航
        </button>
      )}
      {nearbyLoading && (
        <div className="mt-2 text-[11px] text-text-muted inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full border border-slate-400/70 border-t-transparent animate-spin" />
          正在搜索可达设施...
        </div>
      )}
      {!nearbyLoading && nearbyResults.length > 0 && (
        <div className="mt-2 pt-2 border-t border-gray-200">
          <div className="flex items-center gap-2 mb-1">
            <div className="text-[11px] text-text-muted">附近可达（按道路距离）</div>
            <select
              value={nearbyCategoryFilter}
              onChange={(e) => onNearbyCategoryChange(e.target.value)}
              className="ml-auto px-1.5 py-0.5 rounded-md border border-gray-200 bg-white text-[11px] text-text-secondary outline-none"
            >
              <option value="all">全部类别</option>
              {nearbyCategoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {FACILITY_CATEGORY_LABELS[cat] || cat}
                </option>
              ))}
            </select>
          </div>
          <div className="max-h-[180px] overflow-y-auto space-y-1">
            {displayedNearbyResults.map((item) => (
              <div key={item.facility.id} className="rounded-lg border border-gray-200 bg-white/80 p-2">
                <div className="text-xs font-semibold text-sky-900 truncate">{item.facility.name}</div>
                <div className="text-[11px] text-text-muted">
                  {FACILITY_CATEGORY_LABELS[item.facility.category] || item.facility.category} · {Math.round(item.distance)} 米 · 约 {Math.max(1, Math.round(item.time / 60))} 分钟
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onNearbyFacilityNavigate(item.facility.id);
                  }}
                  className="mt-1 w-full py-1 rounded-md bg-sky-500 text-white text-[11px] font-medium hover:bg-sky-600 transition-colors cursor-pointer"
                >
                  导航到这里
                </button>
              </div>
            ))}
          </div>
          {displayedNearbyResults.length === 0 && (
            <div className="mt-2 text-[11px] text-text-muted">当前类别下无结果</div>
          )}
        </div>
      )}
      {!nearbyLoading && nearbySearched && nearbyResults.length === 0 && (
        <div className="mt-2 text-[11px] text-text-muted">附近无可达设施</div>
      )}
      {!nearbyLoading && !nearbySearched && nearbyResults.length === 0 && (
        <div className="mt-2 text-[11px] text-text-muted">点击“搜索附近”后展示结果</div>
      )}
    </div>
  </Popup>
);

export default FacilityPreviewPopup;
