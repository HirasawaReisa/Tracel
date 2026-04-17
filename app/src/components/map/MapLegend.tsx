import React from 'react';
import { riskControlSystem, CrowdLevel } from '../../utils/riskControl';
import type { Destination } from '../../types';

interface MapLegendProps {
  currentDestination: Destination | null;
}

const MapLegend: React.FC<MapLegendProps> = ({ currentDestination }) => {
  const crowdLevel = currentDestination ? riskControlSystem.getCurrentCrowdLevel(currentDestination.id) : null;

  const crowdColorMap: Record<string, string> = {
    [CrowdLevel.CRITICAL]: 'bg-red-500 animate-pulse',
    [CrowdLevel.HIGH]: 'bg-orange-500',
    [CrowdLevel.MEDIUM]: 'bg-yellow-500',
    [CrowdLevel.LOW]: 'bg-green-500',
  };
  const crowdLabelMap: Record<string, string> = {
    [CrowdLevel.CRITICAL]: '严重拥堵',
    [CrowdLevel.HIGH]: '人流较多',
    [CrowdLevel.MEDIUM]: '人流适中',
    [CrowdLevel.LOW]: '人流较少',
  };

  return (
    <div className="absolute bottom-4 left-4 z-[30] glass rounded-xl p-3 text-xs space-y-1.5">
      <div className="flex items-center gap-2">
        <div className="w-3 h-3 rounded-full bg-primary-500" />
        <span className="text-text-secondary">目的地</span>
      </div>
      <div className="flex items-center gap-2">
        <div className="w-3 h-3 rounded-full bg-accent" />
        <span className="text-text-secondary">我的位置</span>
      </div>
      <div className="flex items-center gap-2">
        <div className="w-3 h-3 rounded-full bg-violet-500" />
        <span className="text-text-secondary">景区场所</span>
      </div>
      <div className="flex items-center gap-2">
        <div className="w-8 h-0.5" style={{backgroundImage: 'repeating-linear-gradient(90deg,#0ea5e9 0,#0ea5e9 4px,transparent 4px,transparent 8px)'}} />
        <span className="text-text-secondary">规划路径</span>
      </div>
      {currentDestination && crowdLevel && (
        <>
          <div className="h-px bg-primary-100" />
          <div className="flex items-center gap-2">
            <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${crowdColorMap[crowdLevel] || 'bg-green-500'}`} />
            <span className="font-medium text-primary-900">{crowdLabelMap[crowdLevel] || '人流较少'}</span>
          </div>
        </>
      )}
    </div>
  );
};

export default MapLegend;
