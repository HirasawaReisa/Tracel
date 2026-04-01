// 风控监控Dashboard
import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { riskControlSystem, CrowdLevel, RiskLevel } from '../utils/riskControl';
import type { EmergencyEvent, RiskAssessment, DispersionRecommendation } from '../utils/riskControl';
import { feedbackLoop } from '../utils/feedback';
import type { TipStatistics } from '../utils/feedback';
import { DESTINATIONS } from '../data/mockData';

// 获取风险级别颜色
const getRiskLevelColor = (level: RiskLevel): string => {
  const colors: Record<RiskLevel, string> = {
    [RiskLevel.SAFE]: 'bg-green-500',
    [RiskLevel.LOW]: 'bg-blue-500',
    [RiskLevel.MEDIUM]: 'bg-yellow-500',
    [RiskLevel.HIGH]: 'bg-orange-500',
    [RiskLevel.CRITICAL]: 'bg-red-500',
  };
  return colors[level];
};

// 获取拥堵级别颜色
const getCrowdLevelColor = (level: CrowdLevel): string => {
  const colors: Record<CrowdLevel, string> = {
    [CrowdLevel.LOW]: 'bg-green-400',
    [CrowdLevel.MEDIUM]: 'bg-yellow-400',
    [CrowdLevel.HIGH]: 'bg-orange-400',
    [CrowdLevel.CRITICAL]: 'bg-red-500',
  };
  return colors[level];
};

// 实时监控视图组件
const AnalyticsRealtimeView: React.FC<{
  selectedDestId: string;
  selectedDest: any;
  selectedAssessment: any;
  selectedRecommendation: any;
  riskAssessments: Map<string, any>;
  activeEvents: EmergencyEvent[];
  navigate: ReturnType<typeof useNavigate>;
  handleAddEmergency: () => void;
  handleResolveEmergency: (eventId: string) => void;
}> = ({
  selectedDestId,
  selectedDest,
  selectedAssessment,
  selectedRecommendation,
  riskAssessments,
  activeEvents,
  navigate,
  handleAddEmergency,
  handleResolveEmergency,
}) => {
  return (
    <div className="flex gap-6 w-full">
      {/* 左侧面板 */}
      <div className="w-80 flex flex-col gap-4 flex-shrink-0">
          {/* 目的地选择 */}
          <div className="glass rounded-2xl p-4">
            <div className="text-sm font-semibold text-primary-900 mb-3">选择监控景区</div>
            <div className="space-y-2">
              {DESTINATIONS.map(dest => {
                const assessment = riskAssessments.get(dest.id);
                return (
                  <button
                    key={dest.id}
                    onClick={() => navigate(`/dashboard?dest=${dest.id}`)}
                    className={`w-full px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer ${
                      selectedDestId === dest.id
                        ? 'bg-primary-500 text-white shadow-lg'
                        : 'bg-white/60 hover:bg-white/80'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="text-sm font-medium">{dest.name}</div>
                      {assessment && (
                        <div className={`w-2.5 h-2.5 rounded-full ${getRiskLevelColor(assessment.riskLevel)}`} />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 活跃紧急事件 */}
          <div className="glass rounded-2xl p-4 flex-1 overflow-y-auto">
            <div className="text-sm font-semibold text-primary-900 mb-3">活跃紧急事件</div>
            {activeEvents.length === 0 ? (
              <div className="text-center py-8 text-text-muted text-sm">
                <svg className="w-12 h-12 mx-auto mb-3 text-green-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                </svg>
                <div>暂无活跃事件</div>
              </div>
            ) : (
              <div className="space-y-3">
                {activeEvents.map(event => (
                  <div key={event.id} className="p-3 bg-red-50 rounded-xl border border-red-100">
                    <div className="flex items-start justify-between mb-2">
                      <div className="text-xs font-semibold text-red-700">{event.description}</div>
                      <button
                        onClick={() => handleResolveEmergency(event.id)}
                        className="px-2 py-1 bg-green-500 text-white text-xs rounded-lg hover:bg-green-600 transition-colors cursor-pointer"
                      >
                        解除
                      </button>
                    </div>
                    <div className="text-xs text-text-muted mb-1">
                      类型：{event.type === 'weather' ? '恶劣天气' : event.type === 'accident' ? '意外事故' : '其他'}
                    </div>
                    <div className="text-xs text-text-muted">
                      严重级别：{event.severity === RiskLevel.CRITICAL ? '严重' : event.severity === RiskLevel.HIGH ? '高危' : '中等'}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <button
              onClick={handleAddEmergency}
              className="w-full mt-4 px-4 py-2 bg-red-100 text-red-600 rounded-xl text-sm font-medium hover:bg-red-200 transition-colors cursor-pointer"
            >
              + 模拟添加紧急事件
            </button>
          </div>
        </div>

        {/* 中间面板 - 风险评估 */}
        <div className="flex-1 flex flex-col gap-4 min-w-0">
          {selectedDest && selectedAssessment && (
            <>
              {/* 实时状态概览 */}
              <div className="glass rounded-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <div className="text-sm text-text-muted mb-1">{selectedDest.name}</div>
                    <div className="text-2xl font-bold text-primary-900">
                      {selectedAssessment.riskLevel === RiskLevel.SAFE && '安全'}
                      {selectedAssessment.riskLevel === RiskLevel.LOW && '低风险'}
                      {selectedAssessment.riskLevel === RiskLevel.MEDIUM && '中等风险'}
                      {selectedAssessment.riskLevel === RiskLevel.HIGH && '高风险'}
                      {selectedAssessment.riskLevel === RiskLevel.CRITICAL && '严重风险'}
                    </div>
                  </div>
                  <div className={`w-20 h-20 rounded-full flex items-center justify-center ${getRiskLevelColor(selectedAssessment.riskLevel)} shadow-lg`}>
                    <svg className="w-10 h-10 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                    </svg>
                  </div>
                </div>

                {/* 指标卡片 */}
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-white/60 rounded-xl p-4">
                    <div className="text-xs text-text-muted mb-2">人流量</div>
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${getCrowdLevelColor(selectedAssessment.crowdLevel)}`} />
                      <div className="text-lg font-bold text-primary-900">
                        {selectedAssessment.crowdLevel === CrowdLevel.LOW ? '较少' :
                         selectedAssessment.crowdLevel === CrowdLevel.MEDIUM ? '适中' :
                         selectedAssessment.crowdLevel === CrowdLevel.HIGH ? '较多' : '严重拥堵'}
                      </div>
                    </div>
                  </div>
                  <div className="bg-white/60 rounded-xl p-4">
                    <div className="text-xs text-text-muted mb-2">风险因子</div>
                    <div className="text-lg font-bold text-primary-900">{selectedAssessment.factors.length}</div>
                  </div>
                  <div className="bg-white/60 rounded-xl p-4">
                    <div className="text-xs text-text-muted mb-2">建议数量</div>
                    <div className="text-lg font-bold text-primary-900">{selectedAssessment.recommendations.length}</div>
                  </div>
                </div>
              </div>

              {/* 风险因子详情 */}
              <div className="glass rounded-2xl p-6 flex-1 overflow-y-auto">
                <div className="text-sm font-semibold text-primary-900 mb-4">风险因子</div>
                {selectedAssessment.factors.length === 0 ? (
                  <div className="text-center py-8 text-text-muted text-sm">暂无风险因子</div>
                ) : (
                  <div className="space-y-3">
                    {selectedAssessment.factors.map((factor: any, index: number) => (
                      <div key={index} className="p-4 bg-white/60 rounded-xl">
                        <div className="flex items-center gap-2 mb-2">
                          <div className={`w-2 h-2 rounded-full ${getRiskLevelColor(factor.severity)}`} />
                          <div className="text-sm font-medium text-primary-900">
                            {factor.type === 'crowd' ? '人流量' :
                             factor.type === 'weather' ? '天气' :
                             factor.type === 'facility' ? '设施' : '其他'}
                          </div>
                          <div className={`px-2 py-0.5 rounded text-xs font-medium ${
                            factor.severity === RiskLevel.CRITICAL ? 'bg-red-100 text-red-700' :
                            factor.severity === RiskLevel.HIGH ? 'bg-orange-100 text-orange-700' :
                            factor.severity === RiskLevel.MEDIUM ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'
                          }`}>
                            {factor.severity}
                          </div>
                        </div>
                        <div className="text-sm text-text-muted">{factor.description}</div>
                      </div>
                    ))}
                  </div>
                )}

                {/* 处理建议 */}
                {selectedAssessment.recommendations.length > 0 && (
                  <>
                    <div className="text-sm font-semibold text-primary-900 mb-4 mt-6">处理建议</div>
                    <div className="space-y-2">
                      {selectedAssessment.recommendations.map((rec: string, index: number) => (
                        <div key={index} className="flex items-start gap-2 p-3 bg-primary-50 rounded-xl">
                          <div className="w-5 h-5 rounded-full bg-primary-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                            <span className="text-xs font-bold text-primary-600">{index + 1}</span>
                          </div>
                          <div className="text-sm text-primary-900">{rec}</div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>

        {/* 右侧面板 - 疏导建议 */}
        <div className="w-96 flex-shrink-0">
          {selectedRecommendation && (
            <div className="glass rounded-2xl p-6 h-full flex flex-col">
              <div className="text-sm font-semibold text-primary-900 mb-4">疏导建议</div>

              <div className={`mb-4 p-3 rounded-xl ${
                selectedRecommendation.urgency === RiskLevel.CRITICAL ? 'bg-red-100' :
                selectedRecommendation.urgency === RiskLevel.HIGH ? 'bg-orange-100' :
                selectedRecommendation.urgency === RiskLevel.MEDIUM ? 'bg-yellow-100' : 'bg-green-100'
              }`}>
                <div className="flex items-center gap-2">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                    <line x1="12" y1="9" x2="12" y2="13"/>
                    <line x1="12" y1="17" x2="12.01" y2="17"/>
                  </svg>
                  <div className="text-sm font-semibold">
                    {selectedRecommendation.urgency === RiskLevel.CRITICAL ? '紧急' :
                     selectedRecommendation.urgency === RiskLevel.HIGH ? '高优先级' :
                     selectedRecommendation.urgency === RiskLevel.MEDIUM ? '中优先级' : '低优先级'}
                  </div>
                </div>
                <div className="text-xs text-text-muted mt-1">预计节省 {selectedRecommendation.estimatedTimeReduction} 分钟</div>
              </div>

              <div className="flex-1 overflow-y-auto space-y-4">
                {/* 拥堵区域 */}
                <div>
                  <div className="text-xs text-text-muted mb-2">当前拥堵区域</div>
                  <div className="space-y-2">
                    {selectedRecommendation.sourceFacilities.map((source: string, index: number) => (
                      <div key={index} className="p-3 bg-red-50 rounded-xl border border-red-100">
                        <div className="text-sm font-medium text-red-700">{source}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 建议路线 */}
                <div>
                  <div className="text-xs text-text-muted mb-2">建议路线</div>
                  <div className="space-y-2">
                    {selectedRecommendation.routeSuggestions.map((route: any, index: number) => (
                      <div key={index} className="p-3 bg-green-50 rounded-xl border border-green-100">
                        <div className="flex items-center justify-between mb-1">
                          <div className="text-sm font-medium text-green-700">{route.from} → {route.to}</div>
                          <div className="text-xs text-text-muted">{route.estimatedTime} 分钟</div>
                        </div>
                        <div className="text-xs text-text-muted">
                          {route.transportType === 'walk' ? '步行' : '电瓶车'} · {route.distance} 米
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-primary-100 text-xs text-text-muted">
                最后更新：{selectedRecommendation.timestamp.toLocaleString('zh-CN')}
              </div>
            </div>
          )}

          {!selectedRecommendation && (
            <div className="glass rounded-2xl p-6 h-full flex flex-col items-center justify-center text-text-muted">
              <svg className="w-16 h-16 mb-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
              </svg>
              <div className="text-sm">当前状态良好</div>
              <div className="text-xs mt-2">暂无疏导建议</div>
            </div>
          )}
        </div>
      </div>
  );
};

// 数据分析视图组件
const AnalyticsDataView: React.FC = () => {
  const accuracy = feedbackLoop.getRiskPredictionAccuracy();
  const effectiveTips = feedbackLoop.getMostEffectiveTips(5);
  const underperformingTips = feedbackLoop.getUnderperformingTips();
  const suggestions = feedbackLoop.generateOptimizationSuggestions();

  return (
    <div className="flex gap-6 w-full h-full">
      {/* 左侧 - 风险预测准确率 */}
      <div className="w-1/3 glass rounded-2xl p-6 flex flex-col">
        <div className="text-sm font-semibold text-primary-900 mb-4">风险预测准确率</div>

        <div className="mb-6 text-center">
          <div className="text-4xl font-bold text-primary-900 mb-2">
            {(accuracy.overall * 100).toFixed(1)}%
          </div>
          <div className="text-xs text-text-muted">整体准确率</div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3">
          <div className="text-xs text-text-muted mb-2">按目的地</div>
          {Array.from(accuracy.byDestination.entries()).map(([destId, acc]) => (
            <div key={destId} className="p-3 bg-white/60 rounded-xl">
              <div className="flex items-center justify-between mb-2">
                <div className="text-sm font-medium text-primary-900">{destId}</div>
                <div className="text-xs font-bold text-primary-600">
                  {(acc * 100).toFixed(1)}%
                </div>
              </div>
              <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-primary-400 to-primary-500 transition-all duration-500"
                  style={{ width: `${acc * 100}%` }}
                />
              </div>
            </div>
          ))}

          <div className="text-xs text-text-muted mb-2 mt-4">按风险级别</div>
          {Array.from(accuracy.byRiskLevel.entries()).map(([level, acc]) => (
            <div key={level} className="p-3 bg-white/60 rounded-xl">
              <div className="flex items-center justify-between mb-2">
                <div className="text-sm font-medium text-primary-900">{level}</div>
                <div className="text-xs font-bold text-primary-600">
                  {(acc * 100).toFixed(1)}%
                </div>
              </div>
              <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-accent to-orange-400 transition-all duration-500"
                  style={{ width: `${acc * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 中间 - 小贴士效果分析 */}
      <div className="w-1/3 glass rounded-2xl p-6 flex flex-col">
        <div className="text-sm font-semibold text-primary-900 mb-4">小贴士效果分析</div>

        <div className="flex-1 overflow-y-auto space-y-6">
          {/* 最有效的小贴士 */}
          <div>
            <div className="text-xs text-text-muted mb-2">TOP 5 高效小贴士</div>
            <div className="space-y-2">
              {effectiveTips.length === 0 ? (
                <div className="text-center py-4 text-xs text-text-muted">暂无数据</div>
              ) : (
                effectiveTips.map((stats) => (
                  <div key={stats.tipId} className="p-3 bg-green-50 rounded-xl border border-green-100">
                    <div className="flex items-start justify-between mb-1">
                      <div className="text-xs font-medium text-green-700">{stats.tipTitle}</div>
                      <div className="text-xs font-bold text-green-600">
                        {(stats.effectivenessScore * 100).toFixed(0)}%
                      </div>
                    </div>
                    <div className="text-[10px] text-text-muted">
                      展示{stats.shownCount}次 · 有效{stats.usefulCount}次 · 操作{stats.actionTakenCount}次
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* 需要优化的小贴士 */}
          {underperformingTips.length > 0 && (
            <div>
              <div className="text-xs text-text-muted mb-2">需要优化</div>
              <div className="space-y-2">
                {underperformingTips.slice(0, 3).map((stats) => (
                  <div key={stats.tipId} className="p-3 bg-orange-50 rounded-xl border border-orange-100">
                    <div className="flex items-start justify-between mb-1">
                      <div className="text-xs font-medium text-orange-700">{stats.tipTitle}</div>
                      <div className="text-xs font-bold text-orange-600">
                        {(stats.effectivenessScore * 100).toFixed(0)}%
                      </div>
                    </div>
                    <div className="text-[10px] text-text-muted">
                      展示{stats.shownCount}次 · 有效{stats.usefulCount}次
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 右侧 - 优化建议 */}
      <div className="w-1/3 glass rounded-2xl p-6 flex flex-col">
        <div className="text-sm font-semibold text-primary-900 mb-4">优化建议</div>

        <div className="flex-1 overflow-y-auto space-y-3">
          {suggestions.length === 0 ? (
            <div className="text-center py-8">
              <svg className="w-16 h-16 mx-auto mb-3 text-green-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                <polyline points="22,4 12,14.01 9,11.01"/>
              </svg>
              <div className="text-sm text-text-muted">系统运行良好</div>
              <div className="text-xs text-text-muted mt-1">暂无优化建议</div>
            </div>
          ) : (
            suggestions.map((suggestion, index) => (
              <div key={index} className="p-4 bg-primary-50 rounded-xl border border-primary-100">
                <div className="flex items-start gap-2">
                  <div className="w-6 h-6 rounded-full bg-primary-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" strokeWidth="2.5">
                      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                      <line x1="12" y1="9" x2="12" y2="13"/>
                      <line x1="12" y1="17" x2="12.01" y2="17"/>
                    </svg>
                  </div>
                  <div className="text-sm text-primary-900">{suggestion}</div>
                </div>
              </div>
            ))
          )}
        </div>

        <button
          onClick={() => feedbackLoop.simulateFeedbackCollection([])}
          className="mt-4 px-4 py-2 bg-primary-500 text-white rounded-xl text-sm font-medium hover:bg-primary-600 transition-colors cursor-pointer"
        >
          模拟收集反馈
        </button>
      </div>
    </div>
  );
};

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
