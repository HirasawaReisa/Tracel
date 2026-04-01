// 智能随身小贴士引擎
import type { Destination, Facility } from '../types';
import type { UserProfile } from './recommendation';
import { getPreferredCategories } from './recommendation';

/**
 * 小贴士类型
 */
export enum TipType {
  FACILITY_RECOMMENDATION = 'facility_recommendation', // 设施推荐
  ROUTE_SUGGESTION = 'route_suggestion', // 路线建议
  SAFETY_ALERT = 'safety_alert', // 安全提醒
  WEATHER_TIP = 'weather_tip', // 天气提示
  CROWD_WARNING = 'crowd_warning', // 拥堵警告
  PROMOTION = 'promotion', // 优惠活动
  KNOWLEDGE = 'knowledge', // 知识科普
}

/**
 * 小贴士优先级
 */
export enum TipPriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  URGENT = 'urgent',
}

/**
 * 小贴士接口
 */
export interface Tip {
  id: string;
  type: TipType;
  priority: TipPriority;
  title: string;
  content: string;
  location?: {
    lat: number;
    lng: number;
    radius?: number; // 影响范围(米)
  };
  destinationId?: string;
  facilityId?: string;
  validFrom?: Date;
  validTo?: Date;
  tags?: string[];
  action?: {
    text: string;
    link?: string;
    type: 'navigate' | 'view' | 'book' | 'none';
  };
}

/**
 * 上下文信息
 */
export interface TipContext {
  user: UserProfile;
  currentLocation?: {
    lat: number;
    lng: number;
  };
  currentDestination?: Destination;
  currentFacility?: Facility;
  time?: Date;
  weather?: {
    temperature: number;
    condition: 'sunny' | 'cloudy' | 'rainy' | 'snowy';
  };
  crowdLevel?: {
    destinationId: string;
    level: 'low' | 'medium' | 'high' | 'critical';
  };
}

/**
 * 小贴士生成策略
 */
class TipGenerator {
  private templates: Map<TipType, TipTemplate[]> = new Map();

  constructor() {
    this.initTemplates();
  }

  /**
   * 初始化模板库
   */
  private initTemplates(): void {
    // 设施推荐模板
    this.templates.set(TipType.FACILITY_RECOMMENDATION, [
      {
        title: '附近有超赞的{facilityType}!',
        content: '距离您{distance}米,游客评分{rating}⭐,当前人流量{crowdLevel}',
        condition: (ctx) => this.checkFacilityProximity(ctx, 200),
      },
      {
        title: '发现宝藏{facilityType}',
        content: '这里是{destination}的热门地点,特别适合{preference}',
        condition: (ctx) => this.checkInterestMatch(ctx),
      },
    ]);

    // 路线建议模板
    this.templates.set(TipType.ROUTE_SUGGESTION, [
      {
        title: '智能路线推荐',
        content: '从当前位置到{target}的最佳路径:预计{time}分钟,{transportType}',
        condition: (ctx) => this.checkNearbyTarget(ctx),
      },
      {
        title: '避开拥堵路线',
        content: '{route}当前人流量较高,建议走{alternative}路线',
        condition: (ctx) => this.checkCrowdLevel(ctx, 'high'),
      },
    ]);

    // 安全提醒模板
    this.templates.set(TipType.SAFETY_ALERT, [
      {
        title: '注意脚下安全',
        content: '前方{facility}区域台阶较多,请小心慢行',
        condition: (ctx) => this.checkTerrainRisk(ctx),
      },
      {
        title: '请勿翻越护栏',
        content: '当前区域{facility}临近危险区域,请遵守安全规定',
        condition: (ctx) => this.checkSafetyZone(ctx),
      },
    ]);

    // 天气提示模板
    this.templates.set(TipType.WEATHER_TIP, [
      {
        title: '天气提醒',
        content: '当前{condition},建议携带{equipment}',
        condition: (ctx) => this.checkWeatherCondition(ctx, 'rainy'),
      },
      {
        title: '防晒提示',
        content: '今日气温{temp}°C,紫外线较强,请注意防晒',
        condition: (ctx) => this.checkWeatherCondition(ctx, 'sunny'),
      },
    ]);

    // 拥堵警告模板
    this.templates.set(TipType.CROWD_WARNING, [
      {
        title: '人流拥挤提醒',
        content: '{destination}当前人流量{level},建议错峰游览',
        condition: (ctx) => this.checkCrowdLevel(ctx, 'critical'),
      },
      {
        title: '排队时间较长',
        content: '{facility}当前排队约{waitTime}分钟,建议先参观其他区域',
        condition: (ctx) => this.checkCrowdLevel(ctx, 'high'),
      },
    ]);

    // 优惠活动模板
    this.templates.set(TipType.PROMOTION, [
      {
        title: '限时优惠',
        content: '{facility}当前{discount}优惠,截止{deadline}',
        condition: (ctx) => this.checkActivePromotion(ctx),
      },
    ]);

    // 知识科普模板
    this.templates.set(TipType.KNOWLEDGE, [
      {
        title: '你知道吗?',
        content: '{destination}的{feature}有着{history}的历史',
        condition: (ctx) => this.checkLocationContext(ctx),
      },
    ]);
  }

  /**
   * 生成小贴士
   */
  generateTips(context: TipContext): Tip[] {
    const tips: Tip[] = [];

    for (const [type, templates] of this.templates) {
      for (const template of templates) {
        if (template.condition(context)) {
          const tip = this.createTipFromTemplate(type, template, context);
          if (tip) {
            tips.push(tip);
          }
        }
      }
    }

    // 按优先级排序
    const priorityOrder = [TipPriority.URGENT, TipPriority.HIGH, TipPriority.MEDIUM, TipPriority.LOW];
    tips.sort((a, b) => priorityOrder.indexOf(a.priority) - priorityOrder.indexOf(b.priority));

    // 最多返回5条
    return tips.slice(0, 5);
  }

  /**
   * 从模板创建小贴士
   */
  private createTipFromTemplate(type: TipType, template: TipTemplate, context: TipContext): Tip | null {
    let title = template.title;
    let content = template.content;

    // 智能填充模板变量
    const variables = this.extractVariables(type, context);
    for (const [key, value] of Object.entries(variables)) {
      const placeholder = `{${key}}`;
      title = title.replace(placeholder, String(value));
      content = content.replace(placeholder, String(value));
    }

    // 确定优先级
    const priority = this.determinePriority(type, context);

    return {
      id: `tip-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type,
      priority,
      title,
      content,
      location: context.currentLocation ? { ...context.currentLocation, radius: 300 } : undefined,
      destinationId: context.currentDestination?.id,
      facilityId: context.currentFacility?.id,
      validFrom: context.time,
      validTo: context.time ? new Date(context.time.getTime() + 3600000) : undefined, // 1小时内有效
      tags: [type, priority],
      action: this.createAction(type, context),
    };
  }

  /**
   * 提取模板变量
   */
  private extractVariables(type: TipType, context: TipContext): Record<string, any> {
    const vars: Record<string, any> = {};

    if (context.currentDestination) {
      vars.destination = context.currentDestination.name;
    }
    if (context.currentFacility) {
      vars.facility = context.currentFacility.name;
      vars.facilityType = this.getFacilityType(context.currentFacility);
      vars.rating = context.currentFacility.rating?.toFixed(1) || '4.5';
    }

    if (context.currentLocation && context.currentFacility) {
      const distance = this.calculateDistance(
        context.currentLocation.lat,
        context.currentLocation.lng,
        context.currentFacility.lat,
        context.currentFacility.lng
      );
      vars.distance = Math.round(distance);
    }

    if (context.weather) {
      vars.condition = this.getWeatherCondition(context.weather.condition);
      vars.temp = context.weather.temperature;
    }

    if (context.crowdLevel) {
      vars.level = this.getCrowdLevelText(context.crowdLevel.level);
      vars.waitTime = this.estimateWaitTime(context.crowdLevel.level);
    }

    const preferences = getPreferredCategories(context.user);
    vars.preference = preferences[0] || '游玩';

    vars.time = Math.round(Math.random() * 15 + 5); // 5-20分钟
    vars.transportType = '步行';
    vars.alternative = '西侧';
    vars.equipment = context.weather?.condition === 'rainy' ? '雨具' : '遮阳帽';
    vars.feature = '建筑风格';
    vars.history = '百年';
    vars.discount = '8折';
    vars.deadline = '今日18:00';
    vars.crowdLevel = this.getCrowdLevelText('medium');

    return vars;
  }

  /**
   * 确定优先级
   */
  private determinePriority(type: TipType, context: TipContext): TipPriority {
    if (type === TipType.SAFETY_ALERT) return TipPriority.URGENT;
    if (type === TipType.CROWD_WARNING && context.crowdLevel?.level === 'critical') return TipPriority.URGENT;
    if (type === TipType.CROWD_WARNING) return TipPriority.HIGH;
    if (type === TipType.WEATHER_TIP) return TipPriority.HIGH;
    if (type === TipType.ROUTE_SUGGESTION) return TipPriority.MEDIUM;
    return TipPriority.LOW;
  }

  /**
   * 创建操作按钮
   */
  private createAction(type: TipType, context: TipContext): Tip['action'] {
    if (type === TipType.FACILITY_RECOMMENDATION && context.currentFacility) {
      return {
        text: '导航前往',
        type: 'navigate',
      };
    }
    if (type === TipType.PROMOTION) {
      return {
        text: '查看详情',
        type: 'view',
      };
    }
    return {
      text: '知道了',
      type: 'none',
    };
  }

  // ============ 条件检查函数 ============

  private checkFacilityProximity(ctx: TipContext, maxDistance: number): boolean {
    if (!ctx.currentLocation || !ctx.currentFacility) return false;
    const distance = this.calculateDistance(
      ctx.currentLocation.lat,
      ctx.currentLocation.lng,
      ctx.currentFacility.lat,
      ctx.currentFacility.lng
    );
    return distance <= maxDistance;
  }

  private checkInterestMatch(ctx: TipContext): boolean {
    const preferences = getPreferredCategories(ctx.user);
    if (!ctx.currentFacility || preferences.length === 0) return false;
    return preferences.some(pref =>
      ctx.currentFacility!.name.toLowerCase().includes(pref.toLowerCase())
    );
  }

  private checkNearbyTarget(ctx: TipContext): boolean {
    return ctx.currentDestination !== undefined && ctx.currentLocation !== undefined;
  }

  private checkCrowdLevel(ctx: TipContext, level: string): boolean {
    if (!ctx.crowdLevel) return false;
    return ctx.crowdLevel.level === level;
  }

  private checkTerrainRisk(ctx: TipContext): boolean {
    if (!ctx.currentFacility) return false;
    return ctx.currentFacility.name.includes('台阶') ||
           ctx.currentFacility.name.includes('山') ||
           ctx.currentFacility.name.includes('桥');
  }

  private checkSafetyZone(ctx: TipContext): boolean {
    if (!ctx.currentFacility) return false;
    return ctx.currentFacility.name.includes('观景台') ||
           ctx.currentFacility.name.includes('边缘');
  }

  private checkWeatherCondition(ctx: TipContext, condition: string): boolean {
    if (!ctx.weather) return false;
    return ctx.weather.condition === condition;
  }

  private checkActivePromotion(ctx: TipContext): boolean {
    return Math.random() > 0.7; // 30%概率触发
  }

  private checkLocationContext(ctx: TipContext): boolean {
    return ctx.currentDestination !== undefined;
  }

  // ============ 工具函数 ============

  private getFacilityType(facility: Facility): string {
    if (facility.type === 'food') return '美食';
    if (facility.type === 'toilet') return '洗手间';
    if (facility.type === 'ticket') return '售票处';
    return '景点';
  }

  private getWeatherCondition(condition: string): string {
    const map: Record<string, string> = {
      sunny: '晴天',
      cloudy: '多云',
      rainy: '雨天',
      snowy: '雪天',
    };
    return map[condition] || condition;
  }

  private getCrowdLevelText(level: string): string {
    const map: Record<string, string> = {
      low: '较少',
      medium: '适中',
      high: '较多',
      critical: '非常拥挤',
    };
    return map[level] || level;
  }

  private estimateWaitTime(level: string): number {
    const map: Record<string, number> = {
      low: 5,
      medium: 15,
      high: 30,
      critical: 60,
    };
    return map[level] || 15;
  }

  private calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371000; // 地球半径(米)
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }
}

/**
 * 模板接口
 */
interface TipTemplate {
  title: string;
  content: string;
  condition: (ctx: TipContext) => boolean;
}

// 导出单例
export const tipGenerator = new TipGenerator();
