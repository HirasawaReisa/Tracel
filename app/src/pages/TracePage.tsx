import React from 'react';
import { useTraceStore } from '@/store';

const TracePage: React.FC = () => {
  const { photos, traces } = useTraceStore();

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="flex-shrink-0 px-6 py-4 glass border-b border-white/50">
        <h2 className="text-lg font-bold text-primary-900">旅游行迹</h2>
        <p className="text-xs text-text-muted mt-0.5">记录你走过的每一段旅程</p>
      </div>
      <div className="flex-1 overflow-y-auto p-6">
        {/* 照片墙 */}
        <div className="mb-6">
          <div className="text-sm font-semibold text-primary-900 mb-3">旅途照片 ({photos.length})</div>
          {photos.length === 0 ? (
            <div className="glass rounded-2xl p-8 text-center text-text-muted">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mx-auto mb-3 text-primary-200">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                <circle cx="12" cy="13" r="4"/>
              </svg>
              <div className="text-sm">还没有照片，点击相机按钮开始记录</div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {photos.map(photo => (
                <div key={photo.id} className="aspect-square rounded-xl overflow-hidden relative glass group cursor-pointer">
                  <img src={photo.url} alt="旅途照片" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/50 to-transparent p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="text-[10px] text-white">
                      {new Date(photo.takenAt).toLocaleDateString('zh-CN')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 行迹历史 */}
        <div>
          <div className="text-sm font-semibold text-primary-900 mb-3">历史行迹 ({traces.length})</div>
          {traces.length === 0 ? (
            <div className="glass rounded-2xl p-6 text-center text-text-muted text-sm">暂无行迹记录</div>
          ) : (
            traces.map(trace => (
              <div key={trace.id} className="glass rounded-xl p-4 mb-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-primary-900">{trace.destinationId}</div>
                    <div className="text-xs text-text-muted">
                      {new Date(trace.startAt).toLocaleDateString('zh-CN')} · {trace.photos.length} 张照片 · {trace.routePoints.length} 个轨迹点
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default TracePage;
