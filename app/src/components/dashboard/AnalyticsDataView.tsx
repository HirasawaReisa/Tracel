import React from 'react';
import { feedbackLoop } from '../../utils/feedback';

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

export default AnalyticsDataView;
