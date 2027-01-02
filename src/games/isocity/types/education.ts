import { parcels } from './sports';
/**
 * IsoCity 教育建筑目录与教育档案（单一数据源）
 *
 * 现有基础服务建筑只有「学校」和「大学」。这里按真实教育体系补齐：
 *   学前教育（幼儿园）→ 义务教育（小学、初中）→ 高中阶段（高中、中职）
 *   → 高等教育（已有大学）→ 社会教育（公共图书馆）→ 特殊教育 / 国际教育
 *
 * 每栋建筑除了外观成本，还带一份 EducationProfile，被以下系统共同读取，
 * 让建筑真正影响城市而不只是装饰：
 *   - simulation.ts  教育覆盖半径、预算维护费、学位/学段说明、学区与产业需求加成
 *   - realism/services.ts 教育服务节点（容量、可接受通学时间）
 *   - realism/traffic.ts  通学出行终点与容量
 *   - realism/urban.ts    可达性锚点权重
 *   - cityLife/cityIndex.ts 城市生活通学目的地与容量
 *   - gridFinders / pedestrianSystem 学校类型判定、到校行为
 *   - TileInfoPanel     在读学生 / 学位估算
 *
 * 新增建筑追加在 LANDMARK_DEFINITIONS 末尾，保持既有分享码中的编号不变。
 */

import { msg } from 'gt-next';
import type { LandmarkDefinition } from './landmarks';

export type EducationStage =
  | 'preschool' | 'primary' | 'middle' | 'high' | 'vocational'
  | 'special' | 'international' | 'higher' | 'lifelong' | 'basic';

export interface EducationProfile {
  stage: EducationStage;
  /** 学段中文名（面板展示） */
  stageName: string;
  /** 1 级时的基础学位数；0 表示不招收在读学生的社会教育场所（如图书馆） */
  seats: number;
  /** 教育覆盖半径（格，1 级；与其它服务建筑一样每级 +20%） */
  range: number;
  /** 对应学龄人口占常住人口比例（估算在读学生数） */
  studentShare: number;
  /** 每日通学出行容量（城市生活与写实交通的学校引力权重） */
  tripCapacity: number;
  /** 写实层教育服务节点容量（覆盖常住人口，随等级 ×(1+0.25×(级-1))） */
  serviceCapacity: number;
  /** 写实层可接受的最长通学时间（分钟） */
  maxEtaMinutes: number;
  /** 写实层可达性锚点基础权重（每级 ×1.5） */
  accessWeight: number;
  /** 是否算学校（有在读学位，参与通学与学校名单）；图书馆等为社会教育场所 */
  isSchool: boolean;
  /** 教育预算中的每月维护费 */
  upkeep: number;
}

/** 所有教育类建筑的教育档案；包含原有的 school / university，全系统统一查询 */
export const EDUCATION_PROFILES: Record<string, EducationProfile> = {
  // ===== 原有基础服务建筑 =====
  school: {
    stage: 'basic', stageName: '基础教育', seats: 160, range: 11, studentShare: 0.12,
    tripCapacity: 160, serviceCapacity: 6000, maxEtaMinutes: 20, accessWeight: 14,
    isSchool: true, upkeep: 30,
  },
  university: {
    stage: 'higher', stageName: '高等教育', seats: 260, range: 19, studentShare: 0.07,
    tripCapacity: 260, serviceCapacity: 6000, maxEtaMinutes: 20, accessWeight: 28,
    isSchool: true, upkeep: 100,
  },
  // ===== 新增教育建筑 =====
  kindergarten: {
    stage: 'preschool', stageName: '学前教育', seats: 180, range: 6, studentShare: 0.055,
    tripCapacity: 120, serviceCapacity: 1500, maxEtaMinutes: 12, accessWeight: 10,
    isSchool: true, upkeep: 15,
  },
  primary_school: {
    stage: 'primary', stageName: '小学', seats: 600, range: 9, studentShare: 0.09,
    tripCapacity: 360, serviceCapacity: 4200, maxEtaMinutes: 15, accessWeight: 16,
    isSchool: true, upkeep: 40,
  },
  middle_school: {
    stage: 'middle', stageName: '初中', seats: 900, range: 11, studentShare: 0.06,
    tripCapacity: 420, serviceCapacity: 5200, maxEtaMinutes: 18, accessWeight: 18,
    isSchool: true, upkeep: 55,
  },
  high_school: {
    stage: 'high', stageName: '高中', seats: 1500, range: 14, studentShare: 0.045,
    tripCapacity: 520, serviceCapacity: 6000, maxEtaMinutes: 22, accessWeight: 22,
    isSchool: true, upkeep: 85,
  },
  vocational_school: {
    stage: 'vocational', stageName: '中职', seats: 900, range: 12, studentShare: 0.03,
    tripCapacity: 360, serviceCapacity: 4600, maxEtaMinutes: 22, accessWeight: 16,
    isSchool: true, upkeep: 65,
  },
  special_education_school: {
    stage: 'special', stageName: '特殊教育', seats: 120, range: 14, studentShare: 0.012,
    tripCapacity: 60, serviceCapacity: 1800, maxEtaMinutes: 24, accessWeight: 12,
    isSchool: true, upkeep: 40,
  },
  international_school: {
    stage: 'international', stageName: '国际教育', seats: 720, range: 10, studentShare: 0.02,
    tripCapacity: 220, serviceCapacity: 3600, maxEtaMinutes: 20, accessWeight: 20,
    isSchool: true, upkeep: 140,
  },
  public_library: {
    stage: 'lifelong', stageName: '社会教育', seats: 0, range: 8, studentShare: 0,
    tripCapacity: 0, serviceCapacity: 2400, maxEtaMinutes: 18, accessWeight: 12,
    isSchool: false, upkeep: 35,
  },
};

/** 共享 2×2 / 3×3 教育建筑的通用字段（外观坐标、成本、岗位等各自覆盖） */
const schoolBase = {
  group: 'education',
  sheet: 'education',
  maxPop: 0,
  pollution: 0,
  scale: 1.25,
} as const;

/**
 * 新增学校相关地标（8 种）。
 * 追加在 LANDMARK_DEFINITIONS 末尾，分享码编号只在后方延续。
 */
export const EDUCATION_DEFINITIONS = [
  {
    ...schoolBase,
    type: 'kindergarten',
    name: msg('幼儿园'),
    cost: 1200,
    description: msg('2×2 社区幼儿园，就近提供学前教育：服务半径小、学位少，但接送方便，明显抬升周边地价'),
    row: 0,
    col: 0,
    size: 2,
    maxJobs: 16,
    landValue: 20,
    auraRadius: 3,
    auraBonus: 5,
  },
  {
    ...schoolBase,
    type: 'primary_school',
    name: msg('小学'),
    cost: 2600,
    description: msg('六年制小学：覆盖周边社区的义务教育学位，早高峰带来接送车流，学区效应拉高居住需求'),
    row: 0,
    col: 1,
    size: parcels.primary_school,
    maxJobs: 42,
    landValue: 24,
    auraRadius: 3,
    auraBonus: 5,
  },
  {
    ...schoolBase,
    type: 'middle_school',
    name: msg('初中'),
    cost: 3800,
    description: msg('三年制初中：覆盖更大片区的义务教育学位，与小学共同构成完整学区'),
    row: 0,
    col: 2,
    size: parcels.middle_school,
    maxJobs: 60,
    landValue: 26,
    auraRadius: 4,
    auraBonus: 5,
  },
  {
    ...schoolBase,
    type: 'high_school',
    name: msg('高中'),
    cost: 6200,
    description: msg('三年制高中：面向全城招生的升学教育，通学范围大、学生多，带动交通与居住需求'),
    row: 0,
    col: 3,
    size: parcels.high_school,
    maxJobs: 95,
    landValue: 30,
    auraRadius: 4,
    auraBonus: 6,
    scale: 1.15,
  },
  {
    ...schoolBase,
    type: 'vocational_school',
    name: msg('职业学校'),
    cost: 5200,
    description: msg('职业技术学校：培养技能人才，为工业区输送技工，提升全城工业需求'),
    row: 1,
    col: 0,
    size: parcels.vocational_school,
    maxJobs: 85,
    landValue: 20,
    pollution: 2,
    auraRadius: 3,
    auraBonus: 3,
    scale: 1.15,
  },
  {
    ...schoolBase,
    type: 'public_library',
    name: msg('公共图书馆'),
    cost: 2600,
    description: msg('2×2 公共图书馆：面向全龄段的社会教育场所，提供安静自习空间，提升周边地价与文化氛围'),
    row: 1,
    col: 1,
    size: 2,
    maxJobs: 26,
    landValue: 36,
    auraRadius: 4,
    auraBonus: 7,
    culturalVenue: true,
  },
  {
    ...schoolBase,
    type: 'special_education_school',
    name: msg('特殊教育学校'),
    cost: 3200,
    description: msg('2×2 特殊教育学校：小班化教育，覆盖半径大、学位少，体现教育公平并改善周边宜学环境'),
    row: 1,
    col: 2,
    size: 2,
    maxJobs: 34,
    landValue: 14,
    auraRadius: 3,
    auraBonus: 3,
  },
  {
    ...schoolBase,
    type: 'international_school',
    name: msg('国际学校'),
    cost: 9000,
    description: msg('国际学校：面向外籍与海归家庭的高端 K-12 学校，显著提升周边地价、居住与商业需求'),
    row: 1,
    col: 3,
    size: parcels.international_school,
    maxJobs: 120,
    landValue: 46,
    auraRadius: 5,
    auraBonus: 9,
    scale: 1.15,
  },
] as const satisfies readonly LandmarkDefinition[];

export function getEducationProfile(type: string): EducationProfile | undefined {
  return EDUCATION_PROFILES[type];
}

/** 是否为教育类建筑（含图书馆等社会教育场所） */
export function isEducationBuildingType(type: string): boolean {
  return type in EDUCATION_PROFILES;
}

/** 是否为招收在读学生的学校（参与通学、学校名单，如图书馆返回 false） */
export function isSchoolBuildingType(type: string): type is string {
  return EDUCATION_PROFILES[type]?.isSchool === true;
}

/** 学校的学段名称；非教育建筑返回 null */
export function getEducationStageName(type: string): string | null {
  return EDUCATION_PROFILES[type]?.stageName ?? null;
}

/** 学位数（按等级 1.5 倍成长，与原有学校/大学口径一致）；图书馆等返回 0 */
export function getEducationCapacity(type: string, level: number = 1): number {
  const profile = EDUCATION_PROFILES[type];
  if (!profile || profile.seats <= 0) return 0;
  return Math.round(profile.seats * Math.pow(1.5, Math.max(0, level - 1)));
}

/** 所有学校类型的列表（含原有 school / university，不含图书馆） */
export const SCHOOL_BUILDING_TYPES: string[] = Object.keys(EDUCATION_PROFILES)
  .filter((type) => EDUCATION_PROFILES[type].isSchool);

/** 所有教育类建筑类型（含图书馆） */
export const EDUCATION_BUILDING_TYPES: string[] = Object.keys(EDUCATION_PROFILES);
