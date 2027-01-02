/**
 * 市民画像：由地块 key 确定性派生 姓名 / 职业 / 片区名。
 * 纯函数、无 Math.random()：同一地块永远是同一个人，跨客户端与单测可复现。
 */
import { districtsAt } from '@/games/isocity/districts';
import type { GameState } from '@/games/isocity/types/game';

export type DistrictView = Pick<GameState, 'gridSize' | 'districts'>;

/** 住址和现场各自按坐标查询。档案显示完整归属，短文案优先使用小区名。 */
export function namedArea(view: DistrictView, point: { x: number; y: number } | null | undefined, full = false): string {
  if (!point) return '';
  const { district, community } = districtsAt(view, point.x, point.y);
  if (full && district && community && district.name !== community.name) return district.name + ' · ' + community.name;
  return community?.name ?? district?.name ?? '';
}

/** 扩缩地图会移动地块，用初始坐标保证同一住宅的昵称与关注关系稳定。 */
export function stableTileKey(x: number, y: number, offset = 0): string {
  // 只对社交标识消除坐标平移的浮点误差，建筑查询和定位仍使用原始坐标。
  return `${Math.round((x - offset) * 1e6) / 1e6},${Math.round((y - offset) * 1e6) / 1e6}`;
}

export function isStableTileKey(key: string) {
  if (!/^-?\d{1,16}(?:\.\d{1,6})?,-?\d{1,16}(?:\.\d{1,6})?$/.test(key)) return false;
  const [x, y] = key.split(',').map(Number);
  return Math.abs(x) <= Number.MAX_SAFE_INTEGER && Math.abs(y) <= Number.MAX_SAFE_INTEGER && stableTileKey(x, y) === key;
}

export function validPoint(point: { x: number; y: number } | null | undefined, size: number) {
  if (!point) return;
  const { x, y } = point;
  if (Number.isFinite(x) && Number.isFinite(y) && x >= 0 && y >= 0 && x < size && y < size) return { x, y };
}

/** FNV-1a 32 位哈希（无符号） */
export function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** 字符串 → [0, 1) 的确定性伪随机数 */
export function hash01(input: string): number {
  let x = hashString(input);
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  return x / 0x100000000;
}

const SURNAMES = [
  '陈', '林', '王', '李', '张', '刘', '杨', '黄', '赵', '周',
  '吴', '徐', '孙', '马', '朱', '胡', '郭', '何', '高', '罗',
  '郑', '梁', '谢', '宋', '唐', '许', '韩', '冯', '邓', '曹',
  '彭', '曾', '萧', '田', '董', '袁', '潘', '于', '蒋', '蔡',
];

const GIVEN_NAMES = [
  '晓雨', '建国', '思远', '嘉怡', '志强', '婷婷', '子豪', '梦琪', '明轩', '小梅',
  '浩然', '静怡', '一鸣', '佳慧', '文博', '雨桐', '天宇', '欣怡', '家豪', '丽娟',
  '宇轩', '可馨', '铭泽', '诗涵', '俊杰', '雅婷', '鑫磊', '美玲', '晨阳', '秀英',
  '博文', '梓涵', '海洋', '玉兰', '立新', '晓燕', '文静', '国庆', '春梅', '子涵',
  '振华', '雪梅', '云帆', '丹丹', '建平', '淑芬', '泽宇', '梦洁', '嘉豪', '桂英',
  '瑞霖', '月华', '一凡', '晓东', '若曦', '子矜', '志远', '慧敏', '浩宇', '秋月',
];

const JOBS_BY_LEVEL: string[][] = [
  ['便利店店员', '外卖骑手', '快递员', '保安', '保洁员', '收银员', '餐馆帮工'],
  ['公司职员', '小学老师', '护士', '公交司机', '厨师', '理发师', '电工', '店员'],
  ['程序员', '设计师', '医生', '律师', '中学教师', '咖啡店店主', '建筑师', '会计'],
];

/**
 * 由住宅地块 key 与住宅等级派生一个稳定的「发言人」。
 * @param tileKey 住宅地块 `${x},${y}`
 * @param buildingLevel 住宅建筑等级（1 起步）
 */
export function personaForTile(tileKey: string, buildingLevel = 1): { name: string; job: string } {
  const surname = SURNAMES[Math.floor(hash01(`${tileKey}:surname`) * SURNAMES.length) % SURNAMES.length];
  const given = GIVEN_NAMES[Math.floor(hash01(`${tileKey}:given`) * GIVEN_NAMES.length) % GIVEN_NAMES.length];
  const tier = Math.max(0, Math.min(JOBS_BY_LEVEL.length - 1, Math.floor(buildingLevel) - 1));
  const jobs = JOBS_BY_LEVEL[tier];
  const job = jobs[Math.floor(hash01(`${tileKey}:job`) * jobs.length) % jobs.length];
  return { name: `${surname}${given}`, job };
}

/** 坐标 → 片区名：城东 / 城东北 / 城北 / 市中心 …… */
export function areaLabel(x: number, y: number, size: number): string {
  const denom = Math.max(1, size - 1);
  const fx = x / denom;
  const fy = y / denom;
  const ew = fx < 0.34 ? '西' : fx > 0.66 ? '东' : '';
  const ns = fy < 0.34 ? '北' : fy > 0.66 ? '南' : '';
  if (!ew && !ns) return '市中心';
  return `城${ew}${ns}`;
}

/** 固定的表达偏好同时用于个人页、选题和语气，不依赖会变化的住宅等级。 */
const PERSONALITIES = [
  { zh: '热心街坊', en: 'Helpful neighbor', topics: ['health', 'education', 'safety', 'fire', 'accident'] },
  { zh: '通勤达人', en: 'Everyday commuter', topics: ['traffic', 'parking', 'commute', 'jobs'] },
  { zh: '户外爱好者', en: 'Outdoors enthusiast', topics: ['leisure', 'weather', 'pollution', 'noise'] },
  { zh: '生活观察家', en: 'Neighborhood observer', topics: ['housing', 'life', 'power', 'water'] },
];

function personality(tileKey: string) {
  return PERSONALITIES[Math.floor(hash01(`${tileKey}:personality`) * PERSONALITIES.length)];
}

export function personalityForTile(tileKey: string, en = false): string {
  const trait = personality(tileKey);
  return en ? trait.en : trait.zh;
}

export function favorsTopic(tileKey: string, topic: string): boolean {
  return personality(tileKey).topics.includes(topic);
}
