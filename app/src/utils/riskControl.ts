// 动态风控系统
import type { Destination, Facility } from '../types';

/**
 * 拥堵级别
 */
export enum CrowdLevel {
  LOW = 'low', // 较少
  MEDIUM = 'medium', // 适中
  HIGH = 'high', // 较多
  CRITICAL = 'critical', // 严重拥堵
}

/**
 * 风险级别
 */
export enum RiskLevel {
  SAFE = 'safe',
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

/**
 * 紧急事件类型
 */
export enum EmergencyType {
  WEATHER = 'weather', // 恶劣天气
  EQUIPMENT_FAILURE = 'equipment_failure', // 设施故障
  ACCIDENT = 'accident', // 意外事故
  SECURITY = 'security', // 安全事件
  MAINTENANCE = 'maintenance', // 维护检修
}

/**
 * 拥堵数据点
 */
export interface CrowdDataPoint {
  destinationId: string;
  facilityId?: string;
  timestamp: Date;
  level: CrowdLevel;
  visitorCount: number;
  capacity: number;
  waitTime?: number; // 预计等待时间(分钟)
}

/**
 * 风险评估结果
 */
export interface RiskAssessment {
  destinationId: string;
  riskLevel: RiskLevel;
  crowdLevel: CrowdLevel;
  factors: RiskFactor[];
  recommendations: string[];
  timestamp: Date;
}

/**
 * 风险因子
 */
export interface RiskFactor {
  type: 'crowd' | 'weather' | 'facility' | 'other';
  severity: RiskLevel;
  description: string;
  location?: {
    lat: number;
    lng: number;
  };
}

/**
 * 紧急事件
 */
export interface EmergencyEvent {
  id: string;
  type: EmergencyType;
  severity: RiskLevel;
  destinationId: string;
  facilityId?: string;
  location: {
    lat: number;
    lng: number;
  };
  description: string;
  startTime: Date;
  estimatedEndTime?: Date;
  status: 'active' | 'resolved' | 'canceled';
  affectedAreaRadius?: number; // 影响范围(米)
}

/**
 * 疏导建议
 */
export interface DispersionRecommendation {
  destinationId: string;
  sourceFacilities: string[]; // 拥堵点
  targetFacilities: string[]; // 建议前往
  routeSuggestions: RouteSuggestion[];
  estimatedTimeReduction: number; // 预计节省时间(分钟)
  urgency: RiskLevel;
  timestamp: Date;
}

/**
 * 路线建议
 */
export interface RouteSuggestion {
  from: string;
  to: string;
  distance: number;
  estimatedTime: number;
  transportType: 'walk' | 'bicycle' | 'shuttle' | 'car' | 'bus';
}

/**
 * 动态风控系统
 */
class RiskControlSystem {
  private crowdData: Map<string, CrowdDataPoint[]> = new Map();
  private emergencyEvents: EmergencyEvent[] = [];
  private riskAssessments: Map<string, RiskAssessment> = new Map();
  private capacityCache: Map<string, number> = new Map();

  constructor() {
    this.initCapacityCache();
  }

  /**
   * 初始化容量缓存
   */
  private initCapacityCache(): void {
    // 模拟景点容量(实际应从配置或API获取)
    this.capacityCache.set('dest-1', 5000); // 天坛
    this.capacityCache.set('dest-2', 3000); // 故宫
    this.capacityCache.set('dest-3', 2000); // 颐和园
    this.capacityCache.set('dest-4', 1500); // 什刹海
    this.capacityCache.set('dest-5', 1000); // 景山公园
  }

  /**
   * 更新拥堵数据
   */
  updateCrowdData(data: CrowdDataPoint): void {
    const key = data.facilityId ? `${data.destinationId}-${data.facilityId}` : data.destinationId;

    if (!this.crowdData.has(key)) {
      this.crowdData.set(key, []);
    }

    const points = this.crowdData.get(key)!;
    points.push(data);

    // 只保留最近2小时的数据
    const twoHoursAgo = new Date(Date.now() - 7200000);
    const filtered = points.filter(p => p.timestamp >= twoHoursAgo);
    this.crowdData.set(key, filtered);

    // 触发风险评估
    this.assessRisk(data.destinationId);
  }

  /**
   * 获取当前拥堵级别
   */
  getCurrentCrowdLevel(destinationId: string, facilityId?: string): CrowdLevel {
    const key = facilityId ? `${destinationId}-${facilityId}` : destinationId;
    const points = this.crowdData.get(key);

    if (!points || points.length === 0) {
      return CrowdLevel.LOW;
    }

    // 取最新的数据点
    const latest = points[points.length - 1];
    return latest.level;
  }

  /**
   * 估算等待时间
   */
  estimateWaitTime(destinationId: string, facilityId?: string): number {
    const key = facilityId ? `${destinationId}-${facilityId}` : destinationId;
    const points = this.crowdData.get(key);

    if (!points || points.length === 0) {
      return 0;
    }

    const latest = points[points.length - 1];
    if (latest.waitTime !== undefined) {
      return latest.waitTime;
    }

    // 根据拥堵级别估算
    const level = latest.level;
    const waitTimes: Record<CrowdLevel, number> = {
      [CrowdLevel.LOW]: 5,
      [CrowdLevel.MEDIUM]: 15,
      [CrowdLevel.HIGH]: 30,
      [CrowdLevel.CRITICAL]: 60,
    };

    return waitTimes[level] + Math.floor(Math.random() * 5);
  }

  /**
   * 风险评估
   */
  assessRisk(destinationId: string): RiskAssessment {
    const crowdLevel = this.getCurrentCrowdLevel(destinationId);
    const factors: RiskFactor[] = [];
    const recommendations: string[] = [];

    // 1. 拥堵因子
    if (crowdLevel !== CrowdLevel.LOW) {
      const severity = this.crowdLevelToRiskLevel(crowdLevel);
      factors.push({
        type: 'crowd',
        severity,
        description: `当前${this.getCrowdLevelText(crowdLevel)},人流量较大`,
      });

      // 生成建议
      if (crowdLevel === CrowdLevel.CRITICAL) {
        recommendations.push('建议错峰游览,避开高峰期');
        recommendations.push('可先前往周边人流较少的区域');
      } else if (crowdLevel === CrowdLevel.HIGH) {
        recommendations.push('注意排队时间可能较长');
        recommendations.push('建议先参观其他景点');
      }
    }

    // 2. 天气因子(模拟)
    const weatherFactor = this.assessWeatherFactor();
    if (weatherFactor) {
      factors.push(weatherFactor);
      if (weatherFactor.severity === RiskLevel.HIGH || weatherFactor.severity === RiskLevel.CRITICAL) {
        recommendations.push('建议暂停户外活动,寻找室内避护');
      }
    }

    // 3. 设施故障因子(检查紧急事件)
    const activeEvents = this.emergencyEvents.filter(e =>
      e.destinationId === destinationId && e.status === 'active'
    );
    for (const event of activeEvents) {
      const severity = event.severity;
      factors.push({
        type: 'facility',
        severity,
        description: `${event.description}(${this.getEmergencyTypeText(event.type)})`,
        location: event.location,
      });

      if (severity === RiskLevel.CRITICAL) {
        recommendations.push('建议立即远离该区域');
        recommendations.push('听从现场工作人员指挥');
      }
    }

    // 综合评估风险级别
    const riskLevel = this.calculateOverallRisk(factors);

    const assessment: RiskAssessment = {
      destinationId,
      riskLevel,
      crowdLevel,
      factors,
      recommendations,
      timestamp: new Date(),
    };

    this.riskAssessments.set(destinationId, assessment);
    return assessment;
  }

  /**
   * 生成疏导建议
   */
  generateDispersionRecommendation(destinationId: string): DispersionRecommendation | null {
    const crowdLevel = this.getCurrentCrowdLevel(destinationId);

    if (crowdLevel === CrowdLevel.LOW) {
      return null;
    }

    const assessment = this.riskAssessments.get(destinationId);
    if (!assessment) {
      return null;
    }

    // 模拟拥堵点和目标设施
    const sourceFacilities = ['入口', '主景区', '热门景点'].slice(0, Math.floor(Math.random() * 3) + 1);
    const targetFacilities = ['西侧园林', '北门区域', '文化展馆'].slice(0, Math.floor(Math.random() * 3) + 1);

    // 模拟路线建议
    const routeSuggestions: RouteSuggestion[] = [];
    for (let i = 0; i < Math.min(sourceFacilities.length, targetFacilities.length); i++) {
      routeSuggestions.push({
        from: sourceFacilities[i],
        to: targetFacilities[i],
        distance: Math.floor(Math.random() * 500 + 100),
        estimatedTime: Math.floor(Math.random() * 10 + 5),
        transportType: Math.random() > 0.5 ? 'walk' : 'shuttle',
      });
    }

    const recommendation: DispersionRecommendation = {
      destinationId,
      sourceFacilities,
      targetFacilities,
      routeSuggestions,
      estimatedTimeReduction: Math.floor(Math.random() * 20 + 10),
      urgency: assessment.riskLevel,
      timestamp: new Date(),
    };

    return recommendation;
  }

  /**
   * 添加紧急事件
   */
  addEmergencyEvent(event: EmergencyEvent): void {
    this.emergencyEvents.push(event);
    this.assessRisk(event.destinationId);
  }

  /**
   * 更新紧急事件状态
   */
  updateEmergencyEventStatus(eventId: string, status: EmergencyEvent['status']): void {
    const event = this.emergencyEvents.find(e => e.id === eventId);
    if (event) {
      event.status = status;
      if (status === 'resolved' || status === 'canceled') {
        event.estimatedEndTime = new Date();
        this.assessRisk(event.destinationId);
      }
    }
  }

  /**
   * 获取活跃紧急事件
   */
  getActiveEmergencyEvents(): EmergencyEvent[] {
    return this.emergencyEvents.filter(e => e.status === 'active');
  }

  /**
   * 模拟实时数据更新
   */
  simulateRealTimeData(): void {
    // 模拟各目的地的实时人流量变化
    const destinations = ['dest-1', 'dest-2', 'dest-3', 'dest-4', 'dest-5'];
    const levels: CrowdLevel[] = [CrowdLevel.LOW, CrowdLevel.MEDIUM, CrowdLevel.HIGH, CrowdLevel.CRITICAL];

    for (const destId of destinations) {
      const capacity = this.capacityCache.get(destId) || 1000;
      const currentCount = Math.floor(Math.random() * capacity * 0.8);
      const utilization = currentCount / capacity;

      let level: CrowdLevel;
      if (utilization < 0.3) level = CrowdLevel.LOW;
      else if (utilization < 0.5) level = CrowdLevel.MEDIUM;
      else if (utilization < 0.8) level = CrowdLevel.HIGH;
      else level = CrowdLevel.CRITICAL;

      const dataPoint: CrowdDataPoint = {
        destinationId: destId,
        timestamp: new Date(),
        level,
        visitorCount: currentCount,
        capacity,
        waitTime: this.calculateWaitTime(level),
      };

      this.updateCrowdData(dataPoint);
    }
  }

  /**
   * 获取风险评估历史
   */
  getRiskAssessmentHistory(destinationId: string, hours: number = 24): RiskAssessment[] {
    // 简化实现,只返回当前评估
    const assessment = this.riskAssessments.get(destinationId);
    return assessment ? [assessment] : [];
  }

  /**
   * 获取拥堵趋势
   */
  getCrowdTrend(destinationId: string, hours: number = 24): CrowdDataPoint[] {
    const key = destinationId;
    return this.crowdData.get(key) || [];
  }

  // ============ 工具函数 ============

  private crowdLevelToRiskLevel(level: CrowdLevel): RiskLevel {
    const map: Record<CrowdLevel, RiskLevel> = {
      [CrowdLevel.LOW]: RiskLevel.SAFE,
      [CrowdLevel.MEDIUM]: RiskLevel.LOW,
      [CrowdLevel.HIGH]: RiskLevel.MEDIUM,
      [CrowdLevel.CRITICAL]: RiskLevel.HIGH,
    };
    return map[level];
  }

  private getCrowdLevelText(level: CrowdLevel): string {
    const map: Record<CrowdLevel, string> = {
      [CrowdLevel.LOW]: '人流量较少',
      [CrowdLevel.MEDIUM]: '人流量适中',
      [CrowdLevel.HIGH]: '人流量较多',
      [CrowdLevel.CRITICAL]: '严重拥堵',
    };
    return map[level];
  }

  private assessWeatherFactor(): RiskFactor | null {
    // 模拟天气评估(实际应接入天气API)
    const weatherConditions = ['sunny', 'cloudy', 'rainy', 'stormy'];
    const currentWeather = weatherConditions[Math.floor(Math.random() * weatherConditions.length)];

    if (currentWeather === 'stormy') {
      return {
        type: 'weather',
        severity: RiskLevel.CRITICAL,
        description: '当前雷暴天气,存在安全隐患',
      };
    } else if (currentWeather === 'rainy') {
      return {
        type: 'weather',
        severity: RiskLevel.MEDIUM,
        description: '当前下雨,路面湿滑',
      };
    }

    return null;
  }

  private calculateOverallRisk(factors: RiskFactor[]): RiskLevel {
    if (factors.length === 0) return RiskLevel.SAFE;

    // 取最高风险级别
    const severityLevels = factors.map(f => f.severity);
    const levelOrder = [RiskLevel.SAFE, RiskLevel.LOW, RiskLevel.MEDIUM, RiskLevel.HIGH, RiskLevel.CRITICAL];

    let maxLevel = RiskLevel.SAFE;
    for (const severity of severityLevels) {
      if (levelOrder.indexOf(severity) > levelOrder.indexOf(maxLevel)) {
        maxLevel = severity;
      }
    }

    // 如果有多个高危因子,提升一级
    const highRiskCount = severityLevels.filter(s =>
      s === RiskLevel.HIGH || s === RiskLevel.CRITICAL
    ).length;
    if (highRiskCount >= 3 && maxLevel !== RiskLevel.CRITICAL) {
      const currentIndex = levelOrder.indexOf(maxLevel);
      maxLevel = levelOrder[Math.min(currentIndex + 1, levelOrder.length - 1)];
    }

    return maxLevel;
  }

  private calculateWaitTime(level: CrowdLevel): number {
    const baseTimes: Record<CrowdLevel, number> = {
      [CrowdLevel.LOW]: 5,
      [CrowdLevel.MEDIUM]: 15,
      [CrowdLevel.HIGH]: 30,
      [CrowdLevel.CRITICAL]: 60,
    };
    return baseTimes[level] + Math.floor(Math.random() * 10);
  }

  private getEmergencyTypeText(type: EmergencyType): string {
    const map: Record<EmergencyType, string> = {
      [EmergencyType.WEATHER]: '恶劣天气',
      [EmergencyType.EQUIPMENT_FAILURE]: '设施故障',
      [EmergencyType.ACCIDENT]: '意外事故',
      [EmergencyType.SECURITY]: '安全事件',
      [EmergencyType.MAINTENANCE]: '维护检修',
    };
    return map[type];
  }
}

// 导出单例
export const riskControlSystem = new RiskControlSystem();
