// 反馈闭环机制
import type { Tip } from './tips';
import type { RiskAssessment, DispersionRecommendation } from './riskControl';

/**
 * 反馈类型
 */
export enum FeedbackType {
  TIP_USEFUL = 'tip_useful', // 小贴士有用
  TIP_NOT_USEFUL = 'tip_not_useful', // 小贴士无用
  TIP_ACTION_TAKEN = 'tip_action_taken', // 小贴士操作已执行
  RECOMMENDATION_FOLLOWED = 'recommendation_followed', // 疏导建议已采纳
  RECOMMENDATION_IGNORED = 'recommendation_ignored', // 疏导建议被忽略
  SAFETY_ALERT_ACKNOWLEDGED = 'safety_alert_acknowledged', // 安全提醒已确认
  RISK_PREDICTION_ACCURATE = 'risk_prediction_accurate', // 风险预测准确
  RISK_PREDICTION_INACCURATE = 'risk_prediction_inaccurate', // 风险预测不准确
}

/**
 * 反馈数据
 */
export interface Feedback {
  id: string;
  type: FeedbackType;
  timestamp: Date;
  userId: string;
  destinationId: string;
  itemId?: string; // 关联的tipId或recommendationId
  rating?: number; // 1-5评分
  comment?: string;
  metadata?: Record<string, any>;
}

/**
 * 小贴士统计
 */
export interface TipStatistics {
  tipId: string;
  tipTitle: string;
  tipType: string;
  shownCount: number;
  usefulCount: number;
  notUsefulCount: number;
  actionTakenCount: number;
  averageRating: number;
  effectivenessScore: number; // 综合评分 0-1
}

/**
 * 风险预测准确度
 */
export interface RiskPredictionAccuracy {
  destinationId: string;
  timestamp: Date;
  predictedRiskLevel: string;
  actualRiskLevel: string;
  isAccurate: boolean;
  crowdPredictionError: number; // 预测拥堵级别误差
}

/**
 * 反馈闭环系统
 */
class FeedbackLoop {
  private feedbacks: Feedback[] = [];
  private tipStats: Map<string, TipStatistics> = new Map();
  private riskAccuracy: RiskPredictionAccuracy[] = [];

  /**
   * 记录反馈
   */
  recordFeedback(feedback: Feedback): void {
    this.feedbacks.push(feedback);

    // 更新小贴士统计
    if (feedback.itemId) {
      this.updateTipStatistics(feedback);
    }

    // 记录风险预测准确度
    if (feedback.type === FeedbackType.RISK_PREDICTION_ACCURATE ||
        feedback.type === FeedbackType.RISK_PREDICTION_INACCURATE) {
      this.recordRiskAccuracy(feedback);
    }
  }

  /**
   * 更新小贴士统计
   */
  private updateTipStatistics(feedback: Feedback): void {
    if (!feedback.itemId) return;

    const stats = this.tipStats.get(feedback.itemId) || {
      tipId: feedback.itemId,
      tipTitle: feedback.metadata?.tipTitle || '',
      tipType: feedback.metadata?.tipType || '',
      shownCount: 0,
      usefulCount: 0,
      notUsefulCount: 0,
      actionTakenCount: 0,
      averageRating: 0,
      effectivenessScore: 0,
    };

    stats.shownCount++;

    if (feedback.type === FeedbackType.TIP_USEFUL) {
      stats.usefulCount++;
    } else if (feedback.type === FeedbackType.TIP_NOT_USEFUL) {
      stats.notUsefulCount++;
    } else if (feedback.type === FeedbackType.TIP_ACTION_TAKEN) {
      stats.actionTakenCount++;
    }

    if (feedback.rating !== undefined) {
      const totalRatings = stats.shownCount * stats.averageRating;
      const newCount = stats.shownCount;
      stats.averageRating = (totalRatings + feedback.rating) / newCount;
    }

    // 计算综合评分
    stats.effectivenessScore = this.calculateEffectivenessScore(stats);

    this.tipStats.set(feedback.itemId, stats);
  }

  /**
   * 记录风险预测准确度
   */
  private recordRiskAccuracy(feedback: Feedback): void {
    if (!feedback.metadata) return;

    const accuracy: RiskPredictionAccuracy = {
      destinationId: feedback.destinationId,
      timestamp: feedback.timestamp,
      predictedRiskLevel: feedback.metadata.predictedRiskLevel || '',
      actualRiskLevel: feedback.metadata.actualRiskLevel || '',
      isAccurate: feedback.type === FeedbackType.RISK_PREDICTION_ACCURATE,
      crowdPredictionError: feedback.metadata.crowdPredictionError || 0,
    };

    this.riskAccuracy.push(accuracy);
  }

  /**
   * 计算小贴士有效性评分
   */
  private calculateEffectivenessScore(stats: TipStatistics): number {
    if (stats.shownCount === 0) return 0;

    const usefulnessWeight = 0.5;
    const actionWeight = 0.3;
    const ratingWeight = 0.2;

    const usefulnessScore = stats.usefulCount / stats.shownCount;
    const actionScore = stats.actionTakenCount / stats.shownCount;
    const ratingScore = stats.averageRating / 5;

    return usefulnessWeight * usefulnessScore +
           actionWeight * actionScore +
           ratingWeight * ratingScore;
  }

  /**
   * 获取小贴士统计
   */
  getTipStatistics(tipId: string): TipStatistics | undefined {
    return this.tipStats.get(tipId);
  }

  /**
   * 获取所有小贴士统计
   */
  getAllTipStatistics(): TipStatistics[] {
    return Array.from(this.tipStats.values());
  }

  /**
   * 获取最有效的小贴士
   */
  getMostEffectiveTips(limit: number = 10): TipStatistics[] {
    return this.getAllTipStatistics()
      .sort((a, b) => b.effectivenessScore - a.effectivenessScore)
      .slice(0, limit);
  }

  /**
   * 获取需要优化的小贴士(低分)
   */
  getUnderperformingTips(threshold: number = 0.3): TipStatistics[] {
    return this.getAllTipStatistics()
      .filter(stats => stats.effectivenessScore < threshold)
      .sort((a, b) => a.effectivenessScore - b.effectivenessScore);
  }

  /**
   * 获取风险预测准确率
   */
  getRiskPredictionAccuracy(): {
    overall: number;
    byDestination: Map<string, number>;
    byRiskLevel: Map<string, number>;
  } {
    if (this.riskAccuracy.length === 0) {
      return {
        overall: 0,
        byDestination: new Map(),
        byRiskLevel: new Map(),
      };
    }

    const correctCount = this.riskAccuracy.filter(a => a.isAccurate).length;
    const overall = correctCount / this.riskAccuracy.length;

    const byDestination = new Map<string, number>();
    const byRiskLevel = new Map<string, number>();

    // 按目的地统计
    const destAccuracy = new Map<string, { correct: number; total: number }>();
    for (const accuracy of this.riskAccuracy) {
      const existing = destAccuracy.get(accuracy.destinationId) || { correct: 0, total: 0 };
      existing.total++;
      if (accuracy.isAccurate) {
        existing.correct++;
      }
      destAccuracy.set(accuracy.destinationId, existing);
    }
    for (const [destId, data] of destAccuracy) {
      byDestination.set(destId, data.correct / data.total);
    }

    // 按风险级别统计
    const levelAccuracy = new Map<string, { correct: number; total: number }>();
    for (const accuracy of this.riskAccuracy) {
      const existing = levelAccuracy.get(accuracy.predictedRiskLevel) || { correct: 0, total: 0 };
      existing.total++;
      if (accuracy.isAccurate) {
        existing.correct++;
      }
      levelAccuracy.set(accuracy.predictedRiskLevel, existing);
    }
    for (const [level, data] of levelAccuracy) {
      byRiskLevel.set(level, data.correct / data.total);
    }

    return { overall, byDestination, byRiskLevel };
  }

  /**
   * 生成优化建议
   */
  generateOptimizationSuggestions(): string[] {
    const suggestions: string[] = [];

    // 检查低效小贴士
    const underperforming = this.getUnderperformingTips();
    if (underperforming.length > 0) {
      suggestions.push(
        `发现${underperforming.length}个低效小贴士，建议优化模板或调整触发条件`
      );
    }

    // 检查风险预测准确率
    const accuracy = this.getRiskPredictionAccuracy();
    if (accuracy.overall < 0.7) {
      suggestions.push(
        `风险预测准确率为${(accuracy.overall * 100).toFixed(1)}%，建议调整预测模型参数`
      );
    }

    // 检查特定目的地预测问题
    for (const [destId, acc] of accuracy.byDestination) {
      if (acc < 0.6) {
        suggestions.push(
          `目的地${destId}预测准确率较低(${(acc * 100).toFixed(1)}%)，建议增加该景区的历史数据采集`
        );
      }
    }

    if (suggestions.length === 0) {
      suggestions.push('系统运行良好，当前无需优化');
    }

    return suggestions;
  }

  /**
   * 模拟反馈收集
   */
  simulateFeedbackCollection(tips: Tip[]): void {
    // 模拟用户对小贴士的反馈
    tips.forEach(tip => {
      if (Math.random() > 0.5) {
        const feedback: Feedback = {
          id: `feedback-${Date.now()}-${Math.random()}`,
          type: Math.random() > 0.2 ? FeedbackType.TIP_USEFUL : FeedbackType.TIP_NOT_USEFUL,
          timestamp: new Date(),
          userId: 'user-1',
          destinationId: tip.destinationId || '',
          itemId: tip.id,
          rating: Math.floor(Math.random() * 3) + 3, // 3-5分
          metadata: {
            tipTitle: tip.title,
            tipType: tip.type,
          },
        };
        this.recordFeedback(feedback);
      }
    });
  }

  /**
   * 清理过期数据
   */
  cleanupOldData(days: number = 30): void {
    const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    // 清理反馈数据
    this.feedbacks = this.feedbacks.filter(f => f.timestamp >= cutoffDate);

    // 清理风险准确度数据
    this.riskAccuracy = this.riskAccuracy.filter(a => a.timestamp >= cutoffDate);

    // 清理小贴士统计中的过时数据(简化实现,不清理tipStats)
  }
}

// 导出单例
export const feedbackLoop = new FeedbackLoop();
