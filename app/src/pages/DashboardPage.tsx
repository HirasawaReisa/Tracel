// 风控监控Dashboard
import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { riskControlSystem, CrowdLevel, RiskLevel } from '../utils/riskControl';
import type { EmergencyEvent, RiskAssessment, DispersionRecommendation } from '../utils/riskControl';
import { DESTINATIONS } from '../data/mockData';
import AnalyticsRealtimeView from '../components/dashboard/AnalyticsRealtimeView';
import AnalyticsDataView from '../components/dashboard/AnalyticsDataView';

// 风控监控Dashboard主组件
const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const selectedDestId = searchParams.get('dest') || 'dest-1';

  const [activeEvents, setActiveEvents] = useState<EmergencyEvent[]>([]);
  const [riskAssessments, setRiskAssessments] = useState<Map<string, RiskAssessment>>(new Map());
  const [dispersionRecommendations, setDispersionRecommendations] = useState<Map<string, DispersionRecommendation>>(new Map());
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [activeTab, setActiveTab] = useState<'realtime' | 'analytics'>('realtime');

  // 刷新数据
  const refreshData = () => {
    riskControlSystem.simulateRealTimeData();
    setActiveEvents(riskControlSystem.getActiveEmergencyEvents());

    const assessments = new Map<string, RiskAssessment>();
    DESTINATIONS.forEach(dest => {
      assessments.set(dest.id, riskControlSystem.assessRisk(dest.id));
    });
    setRiskAssessments(assessments);

    const recommendations = new Map<string, DispersionRecommendation>();
    assessments.forEach((assessment, destId) => {
      if (assessment.riskLevel !== RiskLevel.SAFE && assessment.crowdLevel !== CrowdLevel.LOW) {
        const recommendation = riskControlSystem.generateDispersionRecommendation(destId);
        if (recommendation) {
          recommendations.set(destId, recommendation);
        }
      }
    });
    setDispersionRecommendations(recommendations);
  };

  useEffect(() => {
    refreshData();
    let interval: NodeJS.Timeout;
    if (autoRefresh) {
      interval = setInterval(refreshData, 30000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [autoRefresh]);

  // 添加紧急事件
  const handleAddEmergency = () => {
    const event: EmergencyEvent = {
      id: `emergency-${Date.now()}`,
      type: 'weather',
      severity: RiskLevel.HIGH,
      destinationId: selectedDestId,
      location: {
        lat: 39.9163 + (Math.random() - 0.5) * 0.01,
        lng: 116.3972 + (Math.random() - 0.5) * 0.01,
      },
      description: '模拟雷暴天气预警',
      startTime: new Date(),
      status: 'active',
      affectedAreaRadius: 500,
    };
    riskControlSystem.addEmergencyEvent(event);
    refreshData();
  };

  // 解除紧急事件
  const handleResolveEmergency = (eventId: string) => {
    riskControlSystem.updateEmergencyEventStatus(eventId, 'resolved');
    refreshData();
  };

  const selectedDest = DESTINATIONS.find(d => d.id === selectedDestId);
  const selectedAssessment = riskAssessments.get(selectedDestId);
  const selectedRecommendation = dispersionRecommendations.get(selectedDestId);

  return (
    <div className="h-full flex flex-col overflow-hidden bg-gradient-to-br from-primary-50 to-white">
      {/* 顶部导航栏 */}
      <div className="px-6 py-4 glass border-b border-white/60 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/')}
            className="w-8 h-8 rounded-lg bg-primary-100 flex items-center justify-center hover:bg-primary-200 transition-colors cursor-pointer"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" strokeWidth="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
          </button>
          <div>
            <div className="text-lg font-bold text-primary-900">风控监控中心</div>
            <div className="text-xs text-text-muted">实时监控景区安全状态</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex bg-white/60 rounded-lg p-1">
            <button
              onClick={() => setActiveTab('realtime')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                activeTab === 'realtime' ? 'bg-primary-500 text-white' : 'text-text-secondary hover:bg-white/80'
              }`}
            >
              实时监控
            </button>
            <button
              onClick={() => setActiveTab('analytics')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                activeTab === 'analytics' ? 'bg-primary-500 text-white' : 'text-text-secondary hover:bg-white/80'
              }`}
            >
              数据分析
            </button>
          </div>
          <button
            onClick={refreshData}
            className="px-4 py-2 bg-primary-500 text-white rounded-lg text-sm font-medium hover:bg-primary-600 transition-colors cursor-pointer flex items-center gap-2"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 21h5v-5"/></svg>
            刷新数据
          </button>
          <div className="flex items-center gap-2 px-3 py-2 bg-white/60 rounded-lg">
            <div className={`w-2 h-2 rounded-full ${autoRefresh ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`} />
            <span className="text-xs text-text-muted">自动刷新</span>
            <button
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`w-8 h-5 rounded-full transition-colors ${autoRefresh ? 'bg-primary-500' : 'bg-gray-300'} relative cursor-pointer`}
            >
              <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${autoRefresh ? 'left-4' : 'left-0.5'}`} />
            </button>
          </div>
        </div>
      </div>

      {/* 主要内容区 */}
      <div className="flex-1 flex overflow-hidden p-6">
        {activeTab === 'realtime' ? (
          <AnalyticsRealtimeView
            selectedDestId={selectedDestId}
            selectedDest={selectedDest}
            selectedAssessment={selectedAssessment}
            selectedRecommendation={selectedRecommendation}
            riskAssessments={riskAssessments}
            activeEvents={activeEvents}
            navigate={navigate}
            handleAddEmergency={handleAddEmergency}
            handleResolveEmergency={handleResolveEmergency}
          />
        ) : (
          <AnalyticsDataView />
        )}
      </div>
    </div>
  );
};

export default DashboardPage;
