/** 市民广场互动、用户偏好、人口加权和档案。npm run test:citizen-experience */
import assert from 'node:assert/strict';
import { createInitialGameState } from '@/lib/simulation';
import { withFreeBuildings } from '@/games/isocity/freeBuildings';
import { migrateGameState } from '@/games/isocity/realism/state';
import { normalizeCitizenFeed, shiftCitizenFeed } from '@/games/isocity/feedback';
import { applyMayorAction, notebookFull, normalizeCitizenNotebook, NOTEBOOK_LIMIT, resizeCitizenNotebook, updateCitizenNotebook } from '@/games/isocity/feedback/notebook';
import { personaForTile } from '@/games/isocity/feedback/names';
import { district, homeKey, homeStats, citySentiment, formatPostTime, matchingComment, searchMatches } from '@/components/game/panels/citizenLabels';
import { countCitizenAlerts, markCitizenFeedRead, markFollowUpsRead, setCitizenEnglish, setCitizenReminderMode,
  toggleIgnoredTopic } from '@/components/game/panels/citizenFeedStore';
import { COMMENT_LIKE_LIMIT, commentLimit, type CitizenComment, type CitizenPost } from '@/games/isocity/feedback/types';
import type { Trip } from '@/games/isocity/types/realism';

const city = createInitialGameState(16, '样本城');
city.tick = 144;
const post: CitizenPost = {
  id: '120:traffic:1,1', tick: 120, priority: 3, topic: 'traffic', mood: 'angry', text: '好堵啊！',
  hashtag: '#堵车', textEn: 'Traffic is slow.', likes: 42, scope: 'site', placeName: '迎春路',
  locate: { x: 1, y: 1 }, author: { name: '小林', home: { x: 2, y: 2 }, job: '医生' },
};
city.citizenFeed = [post];

const neighbor: CitizenComment = {
  id: 'a', tick: 124, author: { name: '小周', home: { x: 1, y: 1 }, job: '老师' },
  mood: 'neutral', text: '早上也堵吗？', textEn: 'Is it busy in the morning, too?',
  role: 'neighbor', voice: 'curious', likes: 1, likedBy: ['2,2'],
};
const answer: CitizenComment = {
  ...neighbor, id: 'b', tick: 128, author: post.author, role: 'author', replyTo: 'a',
  text: '我也想知道。', textEn: 'I wonder about that too.', likedBy: ['1,1'],
};
const nested: CitizenComment = {
  ...neighbor, id: 'c', tick: 132, replyTo: 'b', text: '希望能好起来。', textEn: 'I hope it gets better.',
};
const thread: CitizenPost = { ...post, comments: [neighbor, answer, nested] };
const discussing = { ...city, citizenFeed: [thread] };

{
  const original = structuredClone(thread);
  let next = applyMayorAction(discussing, post, { commentId: 'b', action: 'liked' });
  assert.equal(next.citizenFeed, discussing.citizenFeed);
  assert.equal(next.citizenNotebook?.[0].liked, undefined);
  assert.equal(applyMayorAction(next, thread, { commentId: 'gone', action: 'thanks' }), next);
  assert.equal(applyMayorAction(next, thread, { commentId: 'b', action: 'withdraw' }), next);
  next = applyMayorAction(next, thread, 'liked');
  next = applyMayorAction(next, thread, 'checking');
  next = applyMayorAction(next, thread, { commentId: 'a', action: 'received' });
  next = applyMayorAction(next, thread, { commentId: 'b', action: 'checking' });
  next = applyMayorAction(next, thread, { commentId: 'b', action: 'thanks' });
  const [note] = next.citizenNotebook!;
  assert.deepEqual(note.commentActions, [
    { commentId: 'b', liked: true, reply: 'thanks', replyTick: 144 },
    { commentId: 'a', reply: 'received', replyTick: 144 },
  ]);
  assert.equal(note.reply, 'checking');
  assert.equal(note.liked, true);
  const loaded = migrateGameState(JSON.parse(JSON.stringify(next)));
  assert.deepEqual(loaded.citizenNotebook?.[0].commentActions, note.commentActions);
  next = applyMayorAction(next, thread, { commentId: 'b', action: 'withdraw' });
  assert.equal(next.citizenNotebook?.[0].commentActions?.[0].liked, true);
  assert.equal(next.citizenNotebook?.[0].reply, 'checking');
  next = applyMayorAction(next, thread, 'withdraw');
  next = applyMayorAction(next, thread, 'liked');
  next = applyMayorAction(next, thread, { commentId: 'a', action: 'withdraw' });
  assert.deepEqual(next.citizenNotebook?.[0].commentActions, [{ commentId: 'b', liked: true }]);
  next = applyMayorAction(next, thread, { commentId: 'b', action: 'liked' });
  assert.deepEqual(next.citizenNotebook, []);
  assert.deepEqual(thread, original);
}
{
  let next = applyMayorAction(discussing, thread, { commentId: 'a', action: 'received' });
  const favorite = { ...thread, id: 'favorite' };
  next = applyMayorAction(next, favorite, { commentId: 'a', action: 'liked' });
  for (let i = 0; i < NOTEBOOK_LIMIT - 1; i++) {
    next = applyMayorAction(next, { ...post, id: 'stored' + i }, 'bookmarked');
  }
  assert.equal(next.citizenNotebook!.length, NOTEBOOK_LIMIT);
  assert.equal(next.citizenNotebook!.some(n => n.post.id === favorite.id), false);
  assert.equal(next.citizenNotebook!.some(n => n.post.id === thread.id), true);
  assert.ok(notebookFull(next.citizenNotebook!));
  assert.equal(applyMayorAction(next, favorite, { commentId: 'a', action: 'thanks' }), next);
  next = applyMayorAction(next, thread, { commentId: 'a', action: 'withdraw' });
  assert.equal(next.citizenNotebook!.length, NOTEBOOK_LIMIT - 1);
}
{
  const valid = [nested, answer, neighbor];
  const dirty = [
    null, {}, { ...neighbor, id: 'parent', tick: 116 }, { ...answer, replyTo: 'parent' },
    { ...neighbor, id: 'late', tick: 148 }, { ...neighbor, id: 'bad', tick: 129 },
    { ...neighbor, id: 'bad-role', role: 'mayor' }, { ...neighbor, id: 'bad-author', author: post.author },
    { ...neighbor, id: 'fake', voice: 'fake' }, { ...neighbor, id: 'bad-mood', mood: 'fake' },
    { ...neighbor, id: 'missing', textEn: '  ' }, { ...neighbor, id: 'cycle', replyTo: 'cycle' },
    { ...neighbor, id: 'self', replyTo: 'a', tick: 128 }, { ...answer, id: 'late-parent', replyTo: 'c' },
    { ...answer, id: 'fake-author', author: neighbor.author },
    { ...neighbor, id: 'first', role: 'followUp', tick: 136 },
    { ...neighbor, id: 'third', tick: 140 },
    { ...neighbor, tick: 144 }, { ...answer, tick: 144 },
  ];
  const [clean] = normalizeCitizenFeed([{ ...post, comments: [...dirty, ...valid] }], city.tick, city.gridSize);
  assert.deepEqual(clean.comments?.map(c => [c.id, c.replyTo]), [['a', undefined], ['b', 'a'], ['c', 'b']]);
  const actions = [null, { commentId: 'self', liked: true }, { commentId: 'a', liked: 'yes' },
    { commentId: 'a', reply: 'thanks', replyTick: 120 }, { commentId: 'a', reply: 'thanks', replyTick: 145 },
    { commentId: 'a', reply: 'invalid', replyTick: 128 }, { commentId: 'a', reply: 'thanks', replyTick: 124 },
    { commentId: 'a', liked: true }];
  const notes = normalizeCitizenNotebook([{ post: thread, commentActions: actions }], 144, 16);
  assert.deepEqual(notes[0].commentActions, [{ commentId: 'a', reply: 'thanks', replyTick: 124 }]);
  assert.deepEqual(normalizeCitizenNotebook([{ post, commentActions: actions }], 144, 16), []);
  assert.equal(normalizeCitizenFeed([post])[0].comments, undefined);
}
{
  const resolved: CitizenPost = {
    ...thread, roadLevel: 0,
    issue: {
      kind: 'traffic', before: { value: 1.5, speedRatio: 0.4 }, now: { value: 1.1, speedRatio: 0.6 },
      healthySince: 132, followUpTick: 136, checkedTick: 144, homeType: 'house_small', homeAge: 5,
    },
  };
  const returning: CitizenComment = {
    ...neighbor, role: 'followUp', id: 'welcome', tick: 140, text: '看到改善了！', textEn: 'Glad it improved!',
  };
  const others = [
    { ...returning, id: 'early', tick: 136 },
    { ...returning, id: 'unknown', author: { ...neighbor.author, home: { x: 9, y: 1 } } },
    { ...returning, id: 'original', author: post.author },
    returning,
    { ...returning, id: 'repeated', tick: 144, text: '谢谢！', textEn: 'Thanks!' },
    { ...answer, id: 'duplicate', tick: 144, textEn: 'A new translation' },
  ];
  const [clean] = normalizeCitizenFeed([{ ...resolved, comments: [...thread.comments!, ...others] }], 144, 16);
  assert.deepEqual(clean.comments?.map(c => c.id), ['a', 'b', 'c', 'welcome']);
}
{
  const archived = structuredClone(city);
  archived.tick = 140;
  for (const i of [1, 2]) Object.assign(archived.grid[i][i].building, {
    type: 'house_small', age: 5, constructionProgress: 100, population: 10, watered: true,
    abandoned: false, onFire: false,
  });
  const contributor = { ...neighbor, author: { ...personaForTile('1,1'), home: { x: 1, y: 1 } } };
  const resolved: CitizenPost = {
    ...post, topic: 'water', scope: 'site', locate: { x: 2, y: 2 }, comments: [contributor],
    issue: {
      kind: 'water', before: { value: 0 }, now: { value: 1 }, healthySince: 132, followUpTick: 136,
      checkedTick: 136, homeType: 'house_small', homeAge: 5,
    },
  };
  archived.citizenFeed = [];
  const onlyLike = applyMayorAction(archived, resolved, { commentId: 'a', action: 'liked' });
  assert.equal(updateCitizenNotebook(onlyLike), onlyLike);
  const replied = applyMayorAction(archived, resolved, { commentId: 'a', action: 'thanks' });
  const busy = updateCitizenNotebook({
    ...replied, citizenFeed: [{ ...post, id: 'another', comments: [{ ...contributor, tick: 140 }] }],
  });
  assert.equal(busy.citizenNotebook?.[0].post.comments?.length, 1);
  const updated = updateCitizenNotebook({ ...busy, tick: 144 });
  assert.equal(updated.citizenFeed.length, 1);
  const [note] = updated.citizenNotebook!;
  assert.equal(note.post.issue?.checkedTick, 144);
  assert.equal(note.post.comments?.[1].role, 'followUp');
  assert.deepEqual(note.post.comments?.[1].author.home, contributor.author.home);
  assert.equal(note.commentActions?.[0].reply, 'thanks');
  assert.equal(updateCitizenNotebook(updated), updated);
  const [restored] = normalizeCitizenNotebook([note], 144, 16);
  assert.equal(restored.post.comments?.[1].role, 'followUp');
  assert.equal(restored.commentActions?.[0].reply, 'thanks');
}
{
  const likes = ['1,1', '2,2', '2,2', '-1,-2', '00,1', '0,+1', 'X', '0,0,1', null, 4,
    ...Array.from({ length: 20 }, (_, i) => i + ',8')];
  const [clean] = normalizeCitizenFeed([{ ...thread, comments: [{ ...neighbor, likes: 5000, likedBy: likes }, answer, nested] }], 144, 16);
  assert.equal(clean.comments?.[0].likes, COMMENT_LIKE_LIMIT);
  assert.deepEqual(clean.comments?.[0].likedBy?.slice(0, 3), ['2,2', '-1,-2', '0,8']);
  const [bigger] = shiftCitizenFeed([clean], 4, 24);
  assert.deepEqual(bigger.comments?.[0].author.home, { x: 5, y: 5 });
  assert.deepEqual(bigger.comments?.[0].likedBy, clean.comments?.[0].likedBy);
  const expanded = { ...bigger, comments: [{ ...bigger.comments![0], likedBy: ['1,1', '5,5'] }] };
  assert.deepEqual(normalizeCitizenFeed([expanded], 144, 24, 1, 4)[0].comments?.[0].likedBy, ['5,5']);
  const notes = resizeCitizenNotebook({ ...city, citizenNotebook: [{
    post: clean, commentActions: [{ commentId: 'b', liked: true }],
  }] }, 10)!;
  const [cropped] = normalizeCitizenNotebook(notes, 144, 10, -3);
  assert.deepEqual(cropped.post.comments?.map(c => c.author.home), [null, null, null]);
  assert.equal(cropped.post.comments?.[2].replyTo, 'b');
  assert.equal(cropped.commentActions?.[0].commentId, 'b');
  assert.deepEqual(clean.comments?.[0].author.home, { x: 1, y: 1 });
  const large = Array.from({ length: 20 }, (_, i) => ({
    ...neighbor, id: String(i), tick: neighbor.tick + 4 * i, author: { ...neighbor.author, name: '市民' + i, home: { x: i, y: 8 } },
    text: '消息' + i, textEn: 'Message ' + i,
  }));
  for (const priority of [1, 3] as const) {
    const [result] = normalizeCitizenFeed([{ ...post, comments: large, priority }], 240, 32);
    assert.equal(result.comments!.length, commentLimit(result));
  }
}
{
  let next = applyMayorAction(city, post, 'liked');
  assert.equal(next.citizenFeed, city.citizenFeed);
  assert.equal(post.likes, 42);
  assert.equal(next.stats, city.stats);
  assert.equal(next.citizenNotebook?.[0].liked, true);
  next = applyMayorAction(next, post, 'bookmarked');
  next = applyMayorAction(next, post, 'checking');
  next = applyMayorAction(next, post, 'received');
  assert.equal(next.citizenNotebook?.length, 1);
  assert.equal(next.citizenNotebook?.[0].reply, 'received');
  assert.equal(next.citizenNotebook?.[0].replyTick, 144);
  const loaded = migrateGameState(JSON.parse(JSON.stringify(next)));
  assert.equal(loaded.citizenNotebook?.[0].reply, 'received');
  assert.equal(loaded.citizenNotebook?.[0].bookmarked, true);
  next = applyMayorAction(next, post, 'withdraw');
  next = applyMayorAction(next, post, 'bookmarked');
  next = applyMayorAction(next, post, 'liked');
  assert.deepEqual(next.citizenNotebook, []);
  assert.equal(applyMayorAction(city, { ...post, tick: 145 }, 'liked'), city);
  assert.equal(applyMayorAction(city, post, 'tracking'), city);
}
{
  let next = applyMayorAction(city, post, 'liked');
  for (let i = 0; i < NOTEBOOK_LIMIT; i++) {
    next = applyMayorAction(next, { ...post, id: 'saved' + i }, 'bookmarked');
  }
  assert.equal(next.citizenNotebook?.length, NOTEBOOK_LIMIT);
  assert.equal(next.citizenNotebook?.some(n => n.post.id === post.id), false);
  assert(notebookFull(next.citizenNotebook!));
  assert.equal(applyMayorAction(next, post, 'received'), next);
  next = applyMayorAction(next, next.citizenNotebook![0].post, 'bookmarked');
  assert.equal(next.citizenNotebook?.length, NOTEBOOK_LIMIT - 1);
}
{
  const valid = { post, liked: true };
  const clean = normalizeCitizenNotebook([null, {}, { post, reply: 'thanks', replyTick: 145 },
    { post, reply: 'forged', replyTick: 130 }, { post: { ...post, tick: 170 }, liked: true }, valid, valid], 144, 16);
  assert.equal(clean.length, 1);
  assert.equal(clean[0].liked, true);
  assert.equal(clean[0].reply, undefined);
  const bigger = resizeCitizenNotebook({ ...city, citizenNotebook: clean }, 24)!;
  assert.equal(homeKey(bigger[0].post, 4), homeKey(post, 0));
  assert.deepEqual(bigger[0].post.locate, { x: 5, y: 5 });
  const cropped = resizeCitizenNotebook({ ...city, citizenNotebook: clean }, 10)!;
  assert.equal(cropped[0].post.locate, undefined);
  assert.equal(cropped[0].post.author.home, null);
}
{
  for (const x of [2,3]) Object.assign(city.grid[2][x].building, {
    type: 'house_small', age: 2, constructionProgress: 100, population: x === 2 ? 10 : 30, abandoned: false,
  });
  const common = { serviceScore: 80, commuteMin: 17.6, envScore: 60, housingScore: 60 };
  city.satisfaction = [
    { ...common, tileKey: '2,2', score: 40, population: 10 },
    { ...common, tileKey: '3,2', score: 80, population: 30 },
    { ...common, tileKey: '9,9', score: 100, population: 500 },
  ];
  assert.deepEqual(citySentiment(city), { score: 70, counts: [30, 0, 10], surveyed: 40 });
  const trip: Trip = { id: 1, originX: 2, originY: 2, destX: 1, destY: 1, destType: 'job', mode: 'car', departTick: 140 };
  city.trips = [trip, { ...trip, id: 2, mode: 'walk' }, { ...trip, id: 3, mode: 'transit', transitKind: 'metro', weight: 5 },
    { ...trip, id: 4, weight: 150, freight: true }, { ...trip, id: 5, weight: 150, originX: 3 },
    { ...trip, id: 6, weight: 90, departTick: 150 }, { ...trip, id: 7, weight: 90, arriveTick: 144 }];
  assert.deepEqual(homeStats(city, post, false), { mode: '地铁', score: 40, commute: 18 });
  assert.equal(homeStats(city, post, true)?.mode, 'Metro');
  const home = { x: 7.123456789, y: 6.25 };
  const free = withFreeBuildings(city, [{ ...city.grid[2][2].building, id: 1, freeLot: [home.x, home.y, .16] }]);
  free.satisfaction = [...city.satisfaction, { ...common, tileKey: `${home.x},${home.y}`, score: 60, population: 10 }];
  free.trips = [{ ...trip, originX: home.x, originY: home.y }];
  const freePost = { ...post, author: { ...post.author, home } };
  assert.deepEqual(homeStats(free, freePost, false), { mode: '自驾', score: 60, commute: 18 });
  assert.deepEqual(citySentiment(free), { score: 68, counts: [30, 10, 10], surveyed: 50 });
  assert.equal(homeStats(city, freePost, false), undefined, '自由住宅拆除后不再显示档案读数');
  city.realism.features.traffic = false;
  city.realism.features.satisfaction = false;
  assert.equal(citySentiment(city), undefined);
  assert.deepEqual(homeStats(city, post, false), { mode: undefined, score: null, commute: null });
  city.grid[2][2].building.abandoned = true;
  assert.equal(homeStats(city, post, false), undefined);
}
{
  for (const q of ['traffic', '医生', 'doctor', '小林', '迎春', '西北', 'slow', '堵车']) assert(searchMatches(post, q, city), q);
  assert.equal(searchMatches(post, '大风', city), false);
  assert.equal(formatPostTime(96, 144), '今天 00:00');
  assert.equal(formatPostTime(96, 192, true), 'Yesterday 00:00');
}
{
  const named = { ...city, districts: [
    { kind: 'community' as const, id: 'a', name: '湖畔花园', cells: [34] },
    { kind: 'district' as const, id: 'b', name: '松林区', cells: [34] },
    { kind: 'district' as const, id: 'c', name: '沿江区', cells: [17] },
  ] };
  assert.equal(district(post.author.home, named, false, true), '松林区 · 湖畔花园');
  assert.equal(district(post.author.home, named, true), '湖畔花园');
  assert.equal(district(post.locate, named, false), '沿江区');
  for (const q of ['松林区', '湖畔花园', '沿江', '迎春路']) assert(searchMatches(post, q, named), q);
  assert.equal(matchingComment(thread, '沿江区', named)?.id, neighbor.id);
  const renamed = { ...named, districts: named.districts.map(d => d.id === 'a' ? { ...d, name: '桂花苑' } : d) };
  assert.equal(searchMatches(post, '湖畔花园', renamed), false);
  assert(searchMatches(post, '桂花苑', renamed));
  assert.equal(homeKey(post, 0), '2,2');
  assert.equal(district(null, renamed, false), '');
  assert.equal(district({ x: 8, y: 8 }, named, true), 'Downtown');
}
{
  const data = new Map<string, string>([['isocity_citizen_ignored_topics', '{"a":["traffic","ghost","toString"]}']]);
  Object.assign(globalThis, { window: { localStorage: {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  } } });
  toggleIgnoredTopic('b', 'life');
  toggleIgnoredTopic('a', 'weather');
  toggleIgnoredTopic('b', 'life');
  assert.deepEqual(JSON.parse(data.get('isocity_citizen_ignored_topics')!), { a: ['traffic', 'weather'], b: [] });
  assert.equal(countCitizenAlerts([post], 100, ['traffic']), 0);
  assert.equal(countCitizenAlerts([post], 100, ['weather']), 1);
  markCitizenFeedRead('a', 100);
  markFollowUpsRead('a', 120);
  assert.deepEqual(JSON.parse(data.get('isocity_citizen_feed_read_tick')!), { a: 100 });
  assert.deepEqual(JSON.parse(data.get('isocity_citizen_follow_up_read_tick')!), { a: 120 });
  setCitizenReminderMode('major');
  setCitizenEnglish(true);
  assert.equal(data.get('isocity_citizen_reminder_mode'), '"major"');
  assert.equal(data.get('isocity_citizen_language'), '"en"');
}
console.log('市民广场原帖与评论互动、容量、迁移、归档回访、满意度与档案、住址与双语搜索、偏好共 13 组通过');
