import React from 'react';
import type { NavigateFunction } from 'react-router-dom';
import { DESTINATIONS } from '../../data/mockData';
import { riskControlSystem, RiskLevel } from '../../utils/riskControl';
import type { EmergencyEvent, RiskAssessment, DispersionRecommendation, RiskFactor, RouteSuggestion } from '../../utils/riskControl';
import { CrowdLevel } from '../../utils/riskControl';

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

interface AnalyticsRealtimeViewProps {
  selectedDestId: string;
  selectedDest: ReturnType<typeof DESTINATIONS.find>;
  selectedAssessment: RiskAssessment | undefined;
  selectedRecommendation: DispersionRecommendation | undefined;
  riskAssessments: Map<string, RiskAssessment>;
  activeEvents: EmergencyEvent[];
  navigate: NavigateFunction;
  handleAddEmergency: () => void;
  handleResolveEmergency: (eventId: string) => void;
}

const AnalyticsRealtimeView: React.FC<AnalyticsRealtimeViewProps> = ({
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
                    {selectedAssessment.factors.map((factor: RiskFactor, index: number) => (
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
                    {selectedRecommendation.routeSuggestions.map((route: RouteSuggestion, index: number) => (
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

export default AnalyticsRealtimeView;
