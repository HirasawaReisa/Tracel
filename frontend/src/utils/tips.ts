// 智能随身小贴士引擎
import type { Destination, Facility } from '../types';
import type { UserProfile } from './recommendation';
import { getPreferredCategories } from './recommendation';

/**
 * 小贴士类型
 */
export enum TipType {
  DESTINATION_INTRO = 'destination_intro', // 目的地介绍
  FACILITY_RECOMMENDATION = 'facility_recommendation', // 设施推荐
  SAFETY_ALERT = 'safety_alert', // 安全提醒
  WEATHER_TIP = 'weather_tip', // 天气提示
  TIME_REMINDER = 'time_reminder', // 时间段提醒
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
  navTargetName?: string;
  isNavigating?: boolean;
  time?: Date;
  weather?: {
    temperature: number;
    condition: 'sunny' | 'cloudy' | 'rainy' | 'snowy';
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
    // 目的地介绍模板
    this.templates.set(TipType.DESTINATION_INTRO, [
      {
        title: '{destination}介绍',
        content: '{destinationIntro}',
        condition: (ctx) => this.checkDestinationIntro(ctx),
      },
    ]);

    // 设施推荐模板（已移至 NavigationPanel 兴趣推荐区）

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
      {
        title: '雪天路滑提醒',
        content: '当前{condition},路面可能湿滑,建议穿防滑鞋并注意保暖',
        condition: (ctx) => this.checkWeatherCondition(ctx, 'snowy'),
      },
      {
        title: '多云出行提示',
        content: '当前{condition},体感较舒适,建议备一件薄外套',
        condition: (ctx) => this.checkWeatherCondition(ctx, 'cloudy'),
      },
      {
        title: '高温提醒',
        content: '今日气温{temp}°C,建议及时补水并避免长时间暴晒',
        condition: (ctx) => this.checkTemperatureAtLeast(ctx, 32),
      },
      {
        title: '低温提醒',
        content: '今日气温{temp}°C,建议注意保暖,避免久留风口区域',
        condition: (ctx) => this.checkTemperatureAtMost(ctx, 5),
      },
      {
        title: '温度提醒',
        content: '当前气温{temp}°C,体感较舒适,建议保持适当活动量',
        condition: (ctx) => this.checkTemperatureBetween(ctx, 6, 31),
      },
    ]);

    // PROMOTION / KNOWLEDGE 依赖模拟文案，已移除生成模板

    // 时间段提醒模板
    this.templates.set(TipType.TIME_REMINDER, [
      {
        title: '景区早晨人少',
        content: '早晨人流稀少，光线清晨，适合拍照留念',
        condition: (ctx) => this.checkHourBetween(ctx, 7, 8.5),
      },
      {
        title: '傍晚光线柔和',
        content: '傍晚光线柔和，是拍照留念的好时机',
        condition: (ctx) => this.checkHourBetween(ctx, 17, 18),
      },
      {
        title: '天色渐暗，注意安全',
        content: '天色渐暗，注意人身安全，尽快前往出口',
        condition: (ctx) => this.checkHourAtLeast(ctx, 18),
      },
    ]);
  }

  /**
   * 生成小贴士
   */
  generateTips(context: TipContext): Tip[] {
    const tips: Tip[] = [];

    for (const [type, templates] of this.templates) {
      if (type === TipType.WEATHER_TIP) {
        for (const template of templates) {
          if (!template.condition(context)) continue;
          const tip = this.createTipFromTemplate(type, template, context);
          if (tip) {
            tips.push(tip);
            break;
          }
        }
        continue;
      }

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

    // 最多返回10条
    return tips.slice(0, 10);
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

    // 若仍有未替换占位符，说明缺少真实数据，直接不生成
    if (/{[^{}]+}/.test(title) || /{[^{}]+}/.test(content)) {
      return null;
    }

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
  private extractVariables(_type: TipType, context: TipContext): Record<string, string | number> {
    const vars: Record<string, string | number> = {};

    if (context.currentDestination) {
      vars.destination = context.currentDestination.name;
      if (typeof context.currentDestination.description === 'string') {
        vars.destinationIntro = context.currentDestination.description.trim();
      }
    }
    vars.target = context.navTargetName || context.currentFacility?.name || context.currentDestination?.name || '目标地点';
    if (context.currentFacility) {
      vars.facility = context.currentFacility.name;
      vars.facilityType = this.getFacilityType(context.currentFacility);
      if (typeof context.currentFacility.rating === 'number') {
        vars.rating = context.currentFacility.rating.toFixed(1);
      }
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

    const preferences = getPreferredCategories(context.user);
    vars.preference = preferences[0] || '游玩';
    vars.equipment = this.getWeatherEquipment(context.weather?.condition);
    return vars;
  }

  /**
   * 确定优先级
   */
  private determinePriority(type: TipType, context: TipContext): TipPriority {
    if (type === TipType.DESTINATION_INTRO && context.isNavigating) return TipPriority.HIGH;
    if (type === TipType.SAFETY_ALERT) return TipPriority.URGENT;
    if (type === TipType.WEATHER_TIP) return TipPriority.HIGH;
    if (type === TipType.TIME_REMINDER) {
      const hour = context.time ? context.time.getHours() + context.time.getMinutes() / 60 : -1;
      if (hour >= 18) return TipPriority.HIGH; // 夜间安全提醒优先级高
      return TipPriority.MEDIUM;
    }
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
    return {
      text: '知道了',
      type: 'none',
    };
  }

  // ============ 条件检查函数 ============

  private checkFacilityProximity(ctx: TipContext): boolean {
    return ctx.currentFacility !== undefined;
  }

  private checkDestinationIntro(ctx: TipContext): boolean {
    const intro = ctx.currentDestination?.description?.trim();
    return Boolean(ctx.isNavigating && intro && intro.length > 0);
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

  private checkHourBetween(ctx: TipContext, startHour: number, endHour: number): boolean {
    if (!ctx.time) return false;
    const hour = ctx.time.getHours() + ctx.time.getMinutes() / 60;
    return hour >= startHour && hour < endHour;
  }

  private checkHourAtLeast(ctx: TipContext, minHour: number): boolean {
    if (!ctx.time) return false;
    const hour = ctx.time.getHours() + ctx.time.getMinutes() / 60;
    return hour >= minHour;
  }

  private checkTemperatureAtLeast(ctx: TipContext, minTemp: number): boolean {
    if (!ctx.weather) return false;
    return ctx.weather.temperature >= minTemp;
  }

  private checkTemperatureAtMost(ctx: TipContext, maxTemp: number): boolean {
    if (!ctx.weather) return false;
    return ctx.weather.temperature <= maxTemp;
  }

  private checkTemperatureBetween(ctx: TipContext, minTemp: number, maxTemp: number): boolean {
    if (!ctx.weather) return false;
    return ctx.weather.temperature >= minTemp && ctx.weather.temperature <= maxTemp;
  }

  // ============ 工具函数 ============

  private getFacilityType(facility: Facility): string {
    const map: Record<string, string> = {
      restroom: '卫生间',
      supermarket: '超市/便利店',
      restaurant: '餐厅',
      parking: '停车场',
      firstaid: '急救站',
      scenic_spot: '景点',
      building: '建筑',
      ticket_office: '售票处',
      gift_shop: '纪念品店',
      cafe: '咖啡厅',
      playground: '游乐场',
      library: '图书馆',
      lab: '实验楼',
      dormitory: '宿舍楼',
      canteen: '食堂',
      information: '游客中心',
      atm: 'ATM',
    };
    return map[facility.category] ?? '设施';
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

  private getWeatherEquipment(condition?: string): string {
    if (condition === 'rainy') return '雨具';
    if (condition === 'snowy') return '保暖外套';
    if (condition === 'cloudy') return '薄外套';
    return '遮阳帽';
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
