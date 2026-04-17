import React, { useEffect, useRef, useState } from 'react';
import type { Tip } from '../../utils/tips';

interface TipsPanelProps {
  tips: Tip[];
  visible: boolean;
  onRefresh: () => void;
  onAction: (tip: Tip) => void;
  onClose: () => void;
}

/** 智能小贴士面板（可拖动） */
const TipsPanel: React.FC<TipsPanelProps> = ({ tips, visible, onRefresh, onAction, onClose }) => {
  const [pos, setPos] = useState({ x: 16, y: 200 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  const handleDragStart = (e: React.MouseEvent) => {
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
    e.preventDefault();
  };

  useEffect(() => {
    if (!isDragging) return;
    const handleMove = (e: MouseEvent) => {
      if (!dragStartRef.current) return;
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      setPos({ x: dragStartRef.current.px - dx, y: dragStartRef.current.py + dy });
    };
    const handleUp = () => { setIsDragging(false); dragStartRef.current = null; };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => { window.removeEventListener('mousemove', handleMove); window.removeEventListener('mouseup', handleUp); };
  }, [isDragging]);

  if (!visible || tips.length === 0) return null;

  return (
    <div
      className="absolute z-[30] w-80 glass rounded-2xl shadow-lg overflow-hidden"
      style={{ right: pos.x, top: pos.y, cursor: isDragging ? 'grabbing' : 'default' }}
    >
      <div
        className="px-4 py-2.5 bg-gradient-to-r from-primary-500 to-primary-400 flex items-center justify-between select-none"
        onMouseDown={handleDragStart}
        style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
      >
        <div className="flex items-center gap-2">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><path d="M12 2v3m0 14v3M2 12h3m14 0h3M12 17l-5 5m0-10l5 5"/></svg>
          <span className="text-sm font-semibold text-white">智能小贴士</span>
        </div>
        <button
          onClick={onClose}
          className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 transition-colors cursor-pointer"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      <div className="max-h-64 overflow-y-auto">
        {tips.map(tip => (
          <div
            key={tip.id}
            className={`px-4 py-3 border-b border-primary-50 last:border-0 ${
              tip.priority === 'urgent' ? 'bg-red-50' :
              tip.priority === 'high' ? 'bg-orange-50' :
              tip.priority === 'medium' ? 'bg-yellow-50' : ''
            }`}
          >
            <div className="flex items-start gap-2">
              <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${
                tip.priority === 'urgent' ? 'bg-red-500' :
                tip.priority === 'high' ? 'bg-orange-500' :
                tip.priority === 'medium' ? 'bg-yellow-500' : 'bg-blue-400'
              }`}>
                {tip.type === 'safety_alert' && (<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>)}
                {tip.type === 'crowd_warning' && (<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>)}
                {tip.type === 'weather_tip' && (<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><path d="M16.6 6A5 5 0 0 0 7 6.5a5 5 0 0 0 3 9.5V16H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M16 3v3"/><path d="M20.3 3.3l-2.1 2.1"/></svg>)}
                {tip.type === 'facility_recommendation' && (<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22,4 12,14.01 9,11.01"/></svg>)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-primary-900 mb-0.5">{tip.title}</div>
                <div className="text-xs text-text-secondary leading-relaxed">{tip.content}</div>
                {tip.action && tip.action.type !== 'none' && (
                  <button onClick={() => onAction(tip)} className="mt-2 text-xs font-medium text-primary-600 hover:text-primary-700 cursor-pointer">
                    {tip.action.text} →
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="px-3 py-2 bg-primary-50 text-center">
        <button onClick={onRefresh} className="text-xs text-primary-600 hover:text-primary-700 font-medium cursor-pointer">
          刷新小贴士
        </button>
      </div>
    </div>
  );
};

export default TipsPanel;
