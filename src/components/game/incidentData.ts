/**
 * Incident Data - Crime types, fire types, and their descriptions
 * Comprehensive incident system for city simulation
 */

// ============================================================================
// CRIME TYPES
// ============================================================================

export type CrimeType =
  // Violent Crimes
  | 'armed_robbery'
  | 'mugging'
  | 'assault'
  | 'aggravated_assault'
  | 'carjacking'
  | 'kidnapping'
  | 'hostage_situation'
  | 'gang_violence'
  | 'shooting'
  | 'stabbing'
  
  // Property Crimes
  | 'burglary'
  | 'home_invasion'
  | 'commercial_burglary'
  | 'car_theft'
  | 'bike_theft'
  | 'package_theft'
  | 'shoplifting'
  | 'smash_and_grab'
  | 'warehouse_theft'
  | 'construction_theft'
  
  // Financial Crimes
  | 'fraud'
  | 'identity_theft'
  | 'credit_card_fraud'
  | 'insurance_fraud'
  | 'embezzlement'
  | 'counterfeiting'
  
  // Public Order
  | 'disturbance'
  | 'public_intoxication'
  | 'disorderly_conduct'
  | 'noise_complaint'
  | 'loitering'
  | 'trespassing'
  | 'public_urination'
  | 'street_racing'
  | 'illegal_dumping'
  
  // Drug Related
  | 'drug_dealing'
  | 'drug_possession'
  | 'illegal_dispensary'
  | 'public_drug_use'
  
  // Traffic & Vehicle
  | 'hit_and_run'
  | 'dui'
  | 'reckless_driving'
  | 'traffic_violation'
  | 'parking_violation'
  | 'illegal_street_vendor'
  
  // Vandalism & Destruction
  | 'vandalism'
  | 'graffiti'
  | 'arson_attempt'
  | 'property_damage'
  | 'broken_windows'
  
  // Other
  | 'suspicious_activity'
  | 'prowler'
  | 'stalking'
  | 'domestic_disturbance'
  | 'animal_cruelty'
  | 'illegal_gambling'
  | 'prostitution'
  | 'solicitation';

export interface CrimeData {
  name: string;
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  duration: number; // seconds before incident expires if unresponded
  weight: number; // relative spawn frequency (higher = more common)
}

export type CrimeSeverity = CrimeData['severity'];

export const CRIME_DATA: Record<CrimeType, CrimeData> = {
  // Violent Crimes (critical/high severity, longer duration)
  armed_robbery: {
    name: '持械抢劫',
    description: '持械嫌疑人威胁路人，已亮出武器。',
    severity: 'critical',
    duration: 45,
    weight: 3,
  },
  mugging: {
    name: '街头抢劫',
    description: '街头有受害者正被抢劫，嫌疑人正在逃跑。',
    severity: 'high',
    duration: 30,
    weight: 5,
  },
  assault: {
    name: '殴打他人',
    description: '正在发生肢体冲突，涉及多人。',
    severity: 'high',
    duration: 25,
    weight: 6,
  },
  aggravated_assault: {
    name: '严重袭击',
    description: '可能持械的暴力袭击，有人受伤。',
    severity: 'critical',
    duration: 40,
    weight: 2,
  },
  carjacking: {
    name: '劫车',
    description: '持械嫌疑人正从司机手中抢车。',
    severity: 'critical',
    duration: 35,
    weight: 2,
  },
  kidnapping: {
    name: '绑架',
    description: '有人正被强行带上车辆，需紧急处置。',
    severity: 'critical',
    duration: 50,
    weight: 1,
  },
  hostage_situation: {
    name: '人质事件',
    description: '持械嫌疑人劫持人质，需要谈判专家。',
    severity: 'critical',
    duration: 60,
    weight: 0.5,
  },
  gang_violence: {
    name: '帮派冲突',
    description: '两个团伙正在对峙，涉及多名嫌疑人。',
    severity: 'critical',
    duration: 40,
    weight: 2,
  },
  shooting: {
    name: '枪击',
    description: '有人报告听到枪声，可能有人伤亡。',
    severity: 'critical',
    duration: 45,
    weight: 1,
  },
  stabbing: {
    name: '持刀伤人',
    description: '有人报告持刀袭击，需要医疗救援。',
    severity: 'critical',
    duration: 40,
    weight: 1.5,
  },

  // Property Crimes (medium/high severity)
  burglary: {
    name: '入室盗窃',
    description: '检测到有人闯入，嫌疑人仍在建筑内。',
    severity: 'high',
    duration: 30,
    weight: 8,
  },
  home_invasion: {
    name: '住宅入侵',
    description: '有人闯入有人居住的住宅，居民有危险。',
    severity: 'critical',
    duration: 35,
    weight: 3,
  },
  commercial_burglary: {
    name: '商铺盗窃',
    description: '商家正在被闯入，警报已触发。',
    severity: 'high',
    duration: 28,
    weight: 6,
  },
  car_theft: {
    name: '盗窃车辆',
    description: '车辆正在被盗，嫌疑人正撬车。',
    severity: 'medium',
    duration: 22,
    weight: 10,
  },
  bike_theft: {
    name: '盗窃自行车',
    description: '自行车正在被盗，嫌疑人正剪车锁。',
    severity: 'low',
    duration: 15,
    weight: 12,
  },
  package_theft: {
    name: '包裹失窃',
    description: '有人正在偷走已送达的包裹。',
    severity: 'low',
    duration: 12,
    weight: 15,
  },
  shoplifting: {
    name: '商店行窃',
    description: '商店内正在发生盗窃，嫌疑人正在逃跑。',
    severity: 'low',
    duration: 15,
    weight: 20,
  },
  smash_and_grab: {
    name: '砸窗抢劫',
    description: '橱窗被砸，多名嫌疑人正抢夺商品。',
    severity: 'high',
    duration: 25,
    weight: 4,
  },
  warehouse_theft: {
    name: '仓库失窃',
    description: '工业设施发生大规模盗窃。',
    severity: 'high',
    duration: 35,
    weight: 3,
  },
  construction_theft: {
    name: '工地失窃',
    description: '工地设备或建材正在被盗。',
    severity: 'medium',
    duration: 25,
    weight: 5,
  },

  // Financial Crimes
  fraud: {
    name: '诈骗',
    description: '疑似诈骗，受害者报告财产损失。',
    severity: 'medium',
    duration: 30,
    weight: 4,
  },
  identity_theft: {
    name: '身份盗用',
    description: '个人信息正被冒用。',
    severity: 'medium',
    duration: 30,
    weight: 3,
  },
  credit_card_fraud: {
    name: '信用卡诈骗',
    description: '正在发生未经授权的刷卡交易。',
    severity: 'medium',
    duration: 25,
    weight: 5,
  },
  insurance_fraud: {
    name: '保险欺诈',
    description: '发现伪造事故或虚假理赔。',
    severity: 'medium',
    duration: 35,
    weight: 2,
  },
  embezzlement: {
    name: '挪用公款',
    description: '员工挪用公司资金被抓现行。',
    severity: 'high',
    duration: 40,
    weight: 1,
  },
  counterfeiting: {
    name: '伪造假币',
    description: '假币或假冒商品正在流通。',
    severity: 'high',
    duration: 35,
    weight: 2,
  },

  // Public Order (low/medium severity, short duration)
  disturbance: {
    name: '公共滋事',
    description: '大声争吵升级，人群开始聚集。',
    severity: 'low',
    duration: 18,
    weight: 25,
  },
  public_intoxication: {
    name: '公共场所醉酒',
    description: '醉酒者正在闹事。',
    severity: 'low',
    duration: 15,
    weight: 18,
  },
  disorderly_conduct: {
    name: '扰乱秩序',
    description: '有人拒不配合，正在闹事。',
    severity: 'low',
    duration: 18,
    weight: 15,
  },
  noise_complaint: {
    name: '噪音投诉',
    description: '噪音过大，扰民。',
    severity: 'low',
    duration: 12,
    weight: 20,
  },
  loitering: {
    name: '闲逛徘徊',
    description: '可疑人员在他人物业附近逗留。',
    severity: 'low',
    duration: 10,
    weight: 12,
  },
  trespassing: {
    name: '非法闯入',
    description: '未经许可进入私人领地。',
    severity: 'low',
    duration: 15,
    weight: 14,
  },
  public_urination: {
    name: '公共场所便溺',
    description: '公共场所发生不雅行为。',
    severity: 'low',
    duration: 8,
    weight: 10,
  },
  street_racing: {
    name: '街头飙车',
    description: '车辆正以危险速度竞速。',
    severity: 'high',
    duration: 20,
    weight: 4,
  },
  illegal_dumping: {
    name: '非法倾倒',
    description: '有人擅自倾倒废弃物。',
    severity: 'low',
    duration: 20,
    weight: 6,
  },

  // Drug Related
  drug_dealing: {
    name: '毒品交易',
    description: '疑似正在交易毒品。',
    severity: 'high',
    duration: 20,
    weight: 8,
  },
  drug_possession: {
    name: '持有毒品',
    description: '有人疑似持有违禁药物。',
    severity: 'medium',
    duration: 18,
    weight: 10,
  },
  illegal_dispensary: {
    name: '非法药房',
    description: '发现无证经营的药品场所。',
    severity: 'high',
    duration: 35,
    weight: 2,
  },
  public_drug_use: {
    name: '公共场所吸毒',
    description: '有人在公共场合公然使用药物。',
    severity: 'low',
    duration: 15,
    weight: 12,
  },

  // Traffic & Vehicle
  hit_and_run: {
    name: '肇事逃逸',
    description: '碰撞后司机逃逸，可能有人受伤。',
    severity: 'high',
    duration: 25,
    weight: 6,
  },
  dui: {
    name: '酒后驾驶',
    description: '疑似醉驾，驾驶行为异常。',
    severity: 'high',
    duration: 22,
    weight: 7,
  },
  reckless_driving: {
    name: '危险驾驶',
    description: '车辆危险行驶，危及他人。',
    severity: 'medium',
    duration: 18,
    weight: 10,
  },
  traffic_violation: {
    name: '交通违法',
    description: '发现动态交通违法，司机被开罚单。',
    severity: 'low',
    duration: 12,
    weight: 25,
  },
  parking_violation: {
    name: '违章停车',
    description: '违停车辆阻碍通行。',
    severity: 'low',
    duration: 10,
    weight: 20,
  },
  illegal_street_vendor: {
    name: '非法摊贩',
    description: '无证摊贩正在经营。',
    severity: 'low',
    duration: 15,
    weight: 8,
  },

  // Vandalism & Destruction
  vandalism: {
    name: '故意毁坏财物',
    description: '财产正在被损坏。',
    severity: 'medium',
    duration: 18,
    weight: 12,
  },
  graffiti: {
    name: '涂鸦',
    description: '有人正在建筑或墙面喷漆涂鸦。',
    severity: 'low',
    duration: 15,
    weight: 15,
  },
  arson_attempt: {
    name: '纵火未遂',
    description: '有人企图点火，情况紧急。',
    severity: 'critical',
    duration: 30,
    weight: 2,
  },
  property_damage: {
    name: '破坏财物',
    description: '正在故意破坏财物。',
    severity: 'medium',
    duration: 20,
    weight: 8,
  },
  broken_windows: {
    name: '砸窗',
    description: '窗户被砸，可能有人入室盗窃。',
    severity: 'medium',
    duration: 18,
    weight: 10,
  },

  // Other
  suspicious_activity: {
    name: '可疑活动',
    description: '不明人员在建筑附近行为异常。',
    severity: 'low',
    duration: 15,
    weight: 18,
  },
  prowler: {
    name: '徘徊可疑人员',
    description: '夜间有人在物业周围徘徊。',
    severity: 'medium',
    duration: 18,
    weight: 8,
  },
  stalking: {
    name: '跟踪骚扰',
    description: '有人被不明人员跟踪。',
    severity: 'high',
    duration: 25,
    weight: 3,
  },
  domestic_disturbance: {
    name: '家庭纠纷',
    description: '住所内激烈争吵，可能发生暴力。',
    severity: 'high',
    duration: 25,
    weight: 10,
  },
  animal_cruelty: {
    name: '虐待动物',
    description: '动物正被虐待或处于危险。',
    severity: 'medium',
    duration: 20,
    weight: 3,
  },
  illegal_gambling: {
    name: '非法赌博',
    description: '发现无证赌博场所。',
    severity: 'medium',
    duration: 30,
    weight: 2,
  },
  prostitution: {
    name: '卖淫',
    description: '该区域报告非法性交易。',
    severity: 'medium',
    duration: 20,
    weight: 4,
  },
  solicitation: {
    name: '拉客招嫖',
    description: '有人强行向路人拉客。',
    severity: 'low',
    duration: 12,
    weight: 8,
  },
};

// Get all crime types as an array
export const CRIME_TYPES = Object.keys(CRIME_DATA) as CrimeType[];

// 时段权重修正：深夜以入室/盗车/破坏为主，白天以商店行窃/诈骗/包裹失窃为主
const CRIME_NIGHT_BIAS: Partial<Record<CrimeType, number>> = {
  burglary: 1.7,
  home_invasion: 1.5,
  commercial_burglary: 1.5,
  car_theft: 1.6,
  smash_and_grab: 1.4,
  warehouse_theft: 1.5,
  construction_theft: 1.4,
  prowler: 2.2,
  vandalism: 1.6,
  graffiti: 1.8,
  arson_attempt: 1.5,
  broken_windows: 1.4,
  street_racing: 1.8,
  public_intoxication: 1.4,
  illegal_gambling: 1.6,
  suspicious_activity: 1.3,
  drug_dealing: 1.4,
  public_drug_use: 1.4,
  prostitution: 1.3,
  shoplifting: 0.45,
  fraud: 0.5,
  credit_card_fraud: 0.6,
  identity_theft: 0.6,
  illegal_street_vendor: 0.2,
  traffic_violation: 0.5,
  parking_violation: 0.5,
  bike_theft: 0.8,
};

const CRIME_DAY_BIAS: Partial<Record<CrimeType, number>> = {
  shoplifting: 1.5,
  package_theft: 1.4,
  fraud: 1.6,
  credit_card_fraud: 1.4,
  identity_theft: 1.3,
  illegal_street_vendor: 1.6,
  bike_theft: 1.4,
  traffic_violation: 1.5,
  parking_violation: 1.5,
  burglary: 0.55,
  home_invasion: 0.5,
  prowler: 0.35,
  street_racing: 0.5,
  public_intoxication: 0.5,
  vandalism: 0.8,
  graffiti: 0.9,
  illegal_gambling: 0.8,
  drug_dealing: 0.8,
  arson_attempt: 0.8,
  prostitution: 0.7,
};

function crimeTimeBias(type: CrimeType, hour: number | undefined): number {
  if (hour === undefined) return 1;
  const h = ((hour % 24) + 24) % 24;
  if (h >= 22 || h < 5) return CRIME_NIGHT_BIAS[type] ?? 1;
  if (h >= 18) {
    const night = CRIME_NIGHT_BIAS[type];
    return night !== undefined ? 1 + (night - 1) * 0.6 : 1;
  }
  if (h >= 8 && h < 17) return CRIME_DAY_BIAS[type] ?? 1;
  return 1;
}

// Get a weighted random crime type（传入小时时按昼夜时段调整权重，更贴近真实发案规律）
export function getRandomCrimeType(hour?: number): CrimeType {
  let totalWeight = 0;
  for (const type of CRIME_TYPES) {
    totalWeight += CRIME_DATA[type].weight * crimeTimeBias(type, hour);
  }
  let random = Math.random() * totalWeight;
  
  for (const type of CRIME_TYPES) {
    random -= CRIME_DATA[type].weight * crimeTimeBias(type, hour);
    if (random <= 0) {
      return type;
    }
  }
  
  return CRIME_TYPES[0];
}

// ============================================================================
// FIRE TYPES
// ============================================================================

export type FireType =
  | 'structural'
  | 'electrical'
  | 'kitchen'
  | 'industrial'
  | 'chemical'
  | 'vehicle'
  | 'brush'
  | 'explosion'
  | 'gas_leak'
  | 'arson';

export interface FireData {
  name: string;
  description: string;
  severity: 'minor' | 'moderate' | 'major' | 'catastrophic';
}

export const FIRE_DATA: Record<FireType, FireData> = {
  structural: {
    name: '建筑火灾',
    description: '火焰在建筑内蔓延，多层受威胁，请立即疏散。',
    severity: 'major',
  },
  electrical: {
    name: '电气火灾',
    description: '电路过载，插座冒烟，电线打火。',
    severity: 'moderate',
  },
  kitchen: {
    name: '厨房火灾',
    description: '烹饪起火失控，油火迅速蔓延，通风系统受损。',
    severity: 'moderate',
  },
  industrial: {
    name: '工业火灾',
    description: '工厂大火浓烟滚滚，可能涉及危险品，需大范围警戒。',
    severity: 'catastrophic',
  },
  chemical: {
    name: '化学品火灾',
    description: '有毒化学品燃烧，危险烟雾扩散，需专业处置。',
    severity: 'catastrophic',
  },
  vehicle: {
    name: '车辆火灾',
    description: '汽车起火，油箱可能爆炸，请远离。',
    severity: 'minor',
  },
  brush: {
    name: '灌木火灾',
    description: '植被起火随风蔓延，附近建筑受威胁。',
    severity: 'moderate',
  },
  explosion: {
    name: '爆炸',
    description: '建筑遭爆炸冲击，结构受损，可能有人伤亡。',
    severity: 'catastrophic',
  },
  gas_leak: {
    name: '燃气火灾',
    description: '天然气泄漏被点燃，持续燃烧，需关闭阀门。',
    severity: 'major',
  },
  arson: {
    name: '人为纵火',
    description: '检测到故意纵火，使用了助燃剂，火势迅速蔓延。',
    severity: 'major',
  },
};

export const FIRE_TYPES = Object.keys(FIRE_DATA) as FireType[];

// Get a random fire type (weighted toward structural/electrical for realism)
export function getRandomFireType(): FireType {
  const weights: Record<FireType, number> = {
    structural: 25,
    electrical: 20,
    kitchen: 15,
    industrial: 8,
    chemical: 3,
    vehicle: 10,
    brush: 5,
    explosion: 2,
    gas_leak: 7,
    arson: 5,
  };
  
  const totalWeight = Object.values(weights).reduce((a, b) => a + b, 0);
  let random = Math.random() * totalWeight;
  
  for (const [type, weight] of Object.entries(weights)) {
    random -= weight;
    if (random <= 0) {
      return type as FireType;
    }
  }
  
  return 'structural';
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

export function getCrimeName(crimeType: CrimeType): string {
  return CRIME_DATA[crimeType]?.name || '未知事件';
}

export function getCrimeDescription(crimeType: CrimeType): string {
  return CRIME_DATA[crimeType]?.description || '已报告事件。';
}

export function getCrimeDuration(crimeType: CrimeType): number {
  return CRIME_DATA[crimeType]?.duration || 20;
}

export function getCrimeSeverity(crimeType: CrimeType): CrimeSeverity {
  return CRIME_DATA[crimeType]?.severity || 'medium';
}

export function getFireName(fireType: FireType): string {
  return FIRE_DATA[fireType]?.name || '火灾';
}

export function getFireDescription(fireType: FireType): string {
  return FIRE_DATA[fireType]?.description || '建筑起火，消防车正在赶往现场。';
}

// Get fire description based on tile coordinates (deterministic)
export function getFireDescriptionForTile(x: number, y: number): string {
  // Use coordinates to deterministically pick a fire type
  const index = Math.abs((x * 31 + y * 17) % FIRE_TYPES.length);
  return FIRE_DATA[FIRE_TYPES[index]].description;
}

// Get fire name based on tile coordinates (deterministic)
export function getFireNameForTile(x: number, y: number): string {
  const index = Math.abs((x * 31 + y * 17) % FIRE_TYPES.length);
  return FIRE_DATA[FIRE_TYPES[index]].name;
}
