/** 市民互评的对话内容回归，限纯组稿，评论的生成时机和存档由集成脚本检查。 */
import assert from 'node:assert/strict';
import { composeComment } from '@/games/isocity/feedback/commentText';
import { stableTileKey } from '@/games/isocity/feedback/names';
import type { CitizenComment, CitizenPost, CitizenTopic } from '@/games/isocity/feedback/types';

type Context = Parameters<typeof composeComment>[1];

function post(topic: CitizenTopic, variant?: string, positive = false): CitizenPost {
  return {
    id: '96:' + topic, tick: 96, topic, variant, mood: positive ? 'happy' : 'worried',
    author: { name: '王明', job: '医生', home: { x: 2, y: 3 } },
    text: '市民反馈', textEn: 'Citizen feedback', hashtag: '#关注', likes: 8, priority: 2,
  };
}

function context(options: Partial<Context> = {}): Context {
  return { homeKey: '4,5', seed: 'comment:100', role: 'neighbor', used: [], ...options };
}

function make(value: CitizenPost, c: Context): CitizenComment {
  const draft = composeComment(value, c);
  assert.ok(draft, '应生成评论 ' + (value.variant ?? value.topic));
  assert.match(draft.text, /[\u4e00-\u9fff]/u);
  assert.match(draft.textEn, /[a-z]/i);
  assert.doesNotMatch(draft.textEn, /[\u4e00-\u9fff]/u);
  assert.doesNotMatch(draft.text + draft.textEn, /[{}]|undefined|NaN|\[object Object\]/);
  assert.ok(draft.text.length <= 60 && draft.textEn.length <= 180);
  return { ...draft, author: value.author, id: c.seed, role: c.role, tick: value.tick + 4, likes: 0 };
}

const topics: CitizenTopic[] = [
  'traffic', 'parking', 'power', 'water', 'commute', 'health', 'education', 'safety', 'fire', 'noise',
  'pollution', 'leisure', 'life', 'accident', 'housing', 'jobs', 'weather',
];
const voices = new Set<string>();
for (const topic of topics) {
  const p = post(topic, undefined, ['life', 'leisure', 'housing'].includes(topic));
  const copy = structuredClone(p);
  const used: CitizenComment[] = [];
  for (let i = 0; i < 3; i++) {
    const c = context({ used, seed: 'loop:' + i });
    const direct = make(p, c);
    assert.deepEqual(make(p, c), direct, '同输入完全确定');
    assert.deepEqual(make(p, { ...c, homeKey: stableTileKey(19, 20, 15) }), direct, '扩城不改变口吻');
    assert.equal(used.length, i * 2, '组稿时不改写已有楼层');
    voices.add(direct.voice);
    used.push(direct);
    const reply = make(p, context({ parent: direct, used, role: i % 2 ? 'author' : 'neighbor' }));
    assert.notEqual(reply.text, direct.text);
    assert.notEqual(reply.textEn, direct.textEn);
    used.push(reply);
  }
  assert.deepEqual(p, copy);
  assert.equal(new Set(used.map(c => c.text)).size, used.length);
  assert.equal(new Set(used.map(c => c.textEn)).size, used.length);
}
assert.equal(voices.size, 5);
console.log('✓ 17 个话题均有三组不同的中英对话，覆盖五种语气，输入不变、扩城稳定');

{
  const p = post('traffic');
  const varied = new Set(Array.from({ length: 60 }, (_, i) => make(p, context({ homeKey: i + ',2' })).text));
  assert.ok(varied.size >= 4, '不同住宅有稳定的表达偏好');
  const used: CitizenComment[] = [];
  for (let i = 0; i < 20; i++) {
    const c = context({ used });
    if (!composeComment(p, c)) break;
    used.push(make(p, c));
  }
  assert.ok(used.length >= 4 && used.length < 20);
  assert.equal(composeComment(p, context({ used })), undefined, '文案耗尽不强发重复评论');
  const first = used[0];
  const duplicateEn = { ...first, text: '另一种说法' };
  const duplicateZh = { ...first, textEn: 'A different wording' };
  assert.notEqual(make(p, context({ used: [duplicateEn] })).textEn, first.textEn);
  assert.notEqual(make(p, context({ used: [duplicateZh] })).text, first.text);
  const question = used.find(c => c.text === '过了高峰还会堵吗？')!;
  const answer = make(p, context({ role: 'author', parent: question, used }));
  assert.match(question.text, /高峰/);
  assert.match(answer.text, /车流/);
  assert.match(answer.textEn, /traffic/);
  const another = make(p, context({ parent: question, used, role: 'neighbor' }));
  assert.match(another.text, /车流/);
  const follow = make(p, context({ parent: answer, used: [...used, answer], role: 'neighbor' }));
  assert.match(follow.text, /两个时段/);
  assert.equal(composeComment(p, context({ parent: follow, used: [...used, answer, follow] })), undefined);
}
console.log('✓ 人格参与选句，作者与邻居都能答上原问题，任何一种语言重复都跳过');

const proofCases: [CitizenTopic, string | undefined, Context['evidence'], RegExp, RegExp][] = [
  ['traffic', undefined, 'sameRoad', /楼|这栋/, /building/],
  ['commute', undefined, 'transit', /公共交通/, /transit/],
  ['power', undefined, 'power', /我家|我们这栋/, /my|our/i],
  ['water', undefined, 'water', /我家|我们这栋/, /my|our|we/i],
  ['noise', undefined, 'noise', /我家|我们楼/, /my|our/i],
  ['pollution', undefined, 'pollution', /我家|我们楼/, /my|our/i],
];
for (const [topic, variant, evidence, zh, en] of proofCases) {
  const p = post(topic, variant);
  for (let i = 0; i < 40; i++) {
    const c = context({ seed: 'proof:' + i, role: 'commuter', evidence });
    const withProof = make(p, c);
    assert.match(withProof.text, zh);
    assert.match(withProof.textEn, en);
    const generic = make(p, { ...c, evidence: undefined });
    assert.doesNotMatch(generic.text, /我家|我们楼|我们这栋|我刚|我正|亲眼/);
    const wrongProof = make(p, { ...c, evidence: topic === 'water' ? 'power' : 'water' });
    assert.equal(wrongProof.text, generic.text);
  }
}
console.log('✓ 行程只落到住宅群体，停电、停水、噪声和污染需要对应证据才能说亲历');

const variants: Partial<Record<CitizenTopic, string[]>> = {
  weather: ['weather_heatwave', 'weather_storm', 'weather_snow', 'weather_snow_plain'],
  accident: ['crash_handled', 'crash_cleared'],
  education: ['school_open', 'visit_school', 'services_low', 'praise_education'],
  fire: ['fire_active'], safety: ['crime_recent', 'crime_escaped', 'crime_resolved', 'praise_safety'],
  traffic: ['trips_car'], commute: ['journey', 'monthly_commute', 'trips_transit', 'trips_active'],
  life: ['shop_open', 'visit_shop', 'new_shop', 'monthly_life', 'monthly_pop', 'monthly_out'],
  leisure: ['visit_landmark', 'landmark_night', 'visit_library', 'park_new', 'recreation'],
  jobs: ['new_factory', 'jobs_shortage', 'jobs_booming'], housing: ['new_home'],
  power: ['power_shortage'], water: ['water_shortage'], parking: ['parking_local', 'parking_ratio'],
  health: ['hospital_new', 'hospital_open', 'praise_health'], pollution: ['praise_environment'],
};
for (const [topic, ids] of Object.entries(variants)) {
  for (const id of ids) {
    const positive = /^(visit_|praise_|hospital_|shop_open|school_open|park_new|trips_(active|transit)|monthly_(life|pop)|journey|crime_resolved|landmark_night)/.test(id);
    const p = post(topic as CitizenTopic, id, positive);
    p.emergency = /^(crime_escaped|fire_active|crash_handled)$/.test(id);
    for (let i = 0; i < 20; i++) {
      const first = make(p, context({ seed: id + i }));
      const reply = make(p, context({ role: 'author', parent: first, used: [first] }));
      const content = first.text + reply.text;
      if (p.emergency) {
        assert.notEqual(first.voice, 'humorous');
        assert.equal(first.mood, 'worried');
      }
      if (positive) assert.doesNotMatch(content, /没电|停水|盲区|缺少|污染指数|未覆盖/);
      if (id === 'fire_active') assert.doesNotMatch(content, /火灭了|已扑灭|火已灭/);
      if (id === 'crime_escaped') assert.doesNotMatch(content, /案子破了|破案了|抓到了/);
      if (id === 'crash_cleared') assert.doesNotMatch(content, /送医|救护车|救护人员/);
      if (id === 'new_shop') assert.doesNotMatch(content, /开业了|已经开|逛过/);
      if (id === 'journey') assert.doesNotMatch(content, /我正在|我坐过|已经到/);
    }
  }
}
console.log('✓ 事故结局、火情、案件、开工与开业、出行、正面评价、天气和月报不会串用语境');

for (const [topic, variant, expected] of [
  ['power', undefined, '来电'], ['water', undefined, '供水'], ['traffic', undefined, '路'],
  ['parking', 'parking_local', '停车'], ['power', 'power_shortage', '全城'],
  ['water', 'water_shortage', '缺口'], ['fire', 'fire_active', '明火'],
  ['education', 'services_low', '评分'], ['noise', undefined, '安静'],
] as const) {
  const p = post(topic, variant);
  const followUp = make(p, context({ role: 'followUp', evidence: 'power' }));
  assert.equal(followUp.mood, 'happy');
  assert.match(followUp.text, new RegExp(expected));
  assert.doesNotMatch(followUp.text, /我家来电|我家恢复|我家有水|全部恢复|全城恢复/);
}
console.log('✓ 确认缓解后由参与者回应原帖，区分供需改善、作者家恢复和一般服务评分');

{
  const p = post('traffic');
  const seen = new Set<string>();
  for (let i = 0; i < 80; i++) {
    const c = context({ role: 'followUp', seed: 'traffic:' + i, homeKey: i + ',2' });
    const line = make(p, c);
    assert.deepEqual(make(p, c), line);
    assert.match(line.text, /路/);
    assert.doesNotMatch(line.text, /刚走过|全城|亲眼|一路畅通/);
    seen.add(line.text);
  }
  assert.ok(seen.size >= 6);
  const old = make(post('leisure', undefined, true), context());
  const night = post('leisure', 'landmark_night', true);
  const invitation = { ...old, text: '算我一个，挑个大家都方便的时间。' };
  const answer = composeComment(night, context({ parent: invitation, used: [invitation] }));
  assert.doesNotMatch(answer?.text ?? '', /下午|早晨|一早|日出/);
  for (const value of [
    night, post('weather', 'weather_storm'), post('weather', 'weather_heatwave_plain'), post('weather', 'weather_snow'),
  ]) {
    const used: CitizenComment[] = [];
    for (let i = 0; i < 10; i++) {
      const request = context({ seed: 'scene:' + i, used });
      if (!composeComment(value, request)) break;
      const first = make(value, request);
      used.push(first);
      const reply = make(value, context({ parent: first, used, role: 'author' }));
      used.push(reply);
      const third = composeComment(value, context({ parent: reply, used }));
      for (const line of [first, reply, third]) {
        if (!line) continue;
        const content = line.text + line.textEn;
        if (value === night) assert.doesNotMatch(content, /下午|早晨|一早|日出|morning|sunrise|afternoon/i);
        else assert.doesNotMatch(content, /今天|雨这么大|盼着雨势|等雪停|this rain|today|it’s hot|when the snow stops/i);
      }
    }
    assert.ok(used.length >= 8);
  }
}
console.log('✓ 交通回访有多种确定性说法，夜景回复不约白天，天气变了仍可对原帖接话');

{
  for (const [topic, evidence] of [['traffic', 'sameRoad'], ['power', 'power'], ['parking', undefined]] as const) {
    const p = post(topic);
    p.priority = 3;
    const used: CitizenComment[] = [];
    for (let i = 0; i < 15; i++) {
      const direct = i % 2 === 0;
      const c = context({
        seed: 'hot:' + i, used, homeKey: i + ',2', role: direct ? 'neighbor' : i % 4 === 1 ? 'author' : 'resident',
        parent: direct ? undefined : used.at(-1), evidence: direct ? evidence : undefined,
      });
      used.push(make(p, c));
    }
    assert.equal(new Set(used.map(c => c.text)).size, 15);
    assert.equal(new Set(used.map(c => c.textEn)).size, 15);
    const prefixed = used.map(c => ({ ...c, text: '我也说一句，' + c.text, textEn: 'One more thought. ' + c.textEn }));
    const next = composeComment(p, context({ used: prefixed, evidence }));
    assert.ok(!next || used.every(c => c.text !== next.text && c.textEn !== next.textEn));
  }
}
console.log('✓ 交通、停电和停车热门帖连续十五条不重复，旧版接话前缀不能绕过去重');

for (const variant of ['crash_Unknown', 'constructor', '__proto__', 'toString', 'weather___proto__', '']) {
  const p = post('accident', variant);
  make(p, context());
  make(p, context({ role: 'followUp' }));
}
assert.equal(composeComment(post('__proto__' as CitizenTopic), context()), undefined);
console.log('✓ 老存档未知变体安全回退，非法话题不生成');
