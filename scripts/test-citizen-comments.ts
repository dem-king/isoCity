/** npm run test:citizen-comments */
import './test-citizen-comment-text';
import assert from 'node:assert/strict';
import { matchingComment } from '@/components/game/panels/citizenLabels';
import { TICKS_PER_DAY, TICK_MINUTES } from '@/games/isocity/config/realism';
import { advanceCitizenFeed, normalizeCitizenFeed, type CitizenPost } from '@/games/isocity/feedback';
import { advanceCitizenComments } from '@/games/isocity/feedback/comments';
import { chooseHotPost, discussionHeat, isHotPost } from '@/games/isocity/feedback/discussion';
import { advanceCitizenIssues, initCitizenIssue, issueStatus } from '@/games/isocity/feedback/issues';
import { personaForTile } from '@/games/isocity/feedback/names';
import { applyMayorAction, updateCitizenNotebook } from '@/games/isocity/feedback/notebook';
import { COMMENT_LIKE_LIMIT, commentLimit } from '@/games/isocity/feedback/types';
import { createInitialGameState } from '@/lib/simulation';

const hour = 60 / TICK_MINUTES;
const start = 120;
const home = { x: 2, y: 3 };
const site = { x: 4, y: 4 };
function report(id: string, patch: Partial<CitizenPost> = {}): CitizenPost {
  return {
    id, tick: start, topic: 'traffic', mood: 'angry', text: '路上好堵', hashtag: '#堵车',
    author: { home, ...personaForTile('2,3', 2) }, scope: 'site', locate: site,
    priority: 3, likes: 8, roadLevel: 0, ...patch,
  };
}

function city() {
  const v = createInitialGameState(16, '互评');
  v.tick = start;
  const residentKeys: string[] = [];
  for (let x = 1; x <= 14; x++) {
    for (const y of [2, 3]) {
      Object.assign(v.grid[y][x].building, {
        type: 'house_small', age: 4, population: 20, level: 2, powered: true, watered: true,
        onFire: false, abandoned: false, constructionProgress: 100,
      });
      residentKeys.push(x + ',' + y);
    }
  }
  v.citizenFeed = [report('120:traffic')];
  return { ...v, residentKeys };
}

{
  const v = city();
  const post = v.citizenFeed[0];
  assert.equal(advanceCitizenComments(v), v.citizenFeed);
  v.tick += hour - 1;
  assert.equal(advanceCitizenComments(v), v.citizenFeed);
  v.tick++;
  const ride = {
    id: 1, originX: 14, originY: 3, destX: 14, destY: 1, destType: 'job' as const,
    departTick: v.tick - 1, mode: 'car' as const, path: [site],
  };
  v.trips = [
    { ...ride, originX: 3, path: [{ ...site, level: 1 }] },
    { ...ride, originX: 4, freight: true },
    { ...ride, originX: 5, arriveTick: v.tick },
    { ...ride, originX: 6, departTick: v.tick + 1 },
  ];
  assert.equal(advanceCitizenComments(v)[0].comments?.[0].role, 'neighbor');
  v.trips.push(ride);
  const c = advanceCitizenComments(v)[0].comments?.[0];
  assert.equal(c?.role, 'commuter');
  assert.deepEqual(c.author.home, { x: 14, y: 3 });
  assert.equal(post.comments, undefined);
  v.grid[3][14].building.abandoned = true;
  assert.equal(advanceCitizenComments(v)[0].comments?.[0].role, 'neighbor');
  v.residentKeys = ['2,3', '14,3'];
  assert.equal(advanceCitizenComments(v), v.citizenFeed);
  v.citizenFeed = [{ ...post, author: { ...post.author, home: null } }];
  assert.equal(advanceCitizenComments({ ...v, residentKeys: undefined }), v.citizenFeed);
  console.log('✓ 仅在整点接话，同层在途乘客优先，货运、异层、离开住宅和无住址旧帖不误认');
}

{
  const v = city();
  v.tick += hour;
  const resident = { x: 7, y: 3 };
  const other = { x: 5, y: 2 };
  v.residentKeys = ['2,3', '5,2', '7,3'];
  const first = () => advanceCitizenComments(v)[0].comments?.[0];
  assert.deepEqual(first()?.author.home, other);
  v.districts = [{ id: 'a', kind: 'community', name: '湖畔花园', cells: [52, 53, 54, 55, 68] }];
  assert.deepEqual(first()?.author.home, resident, '同小区的邻居优先参与讨论');
  v.trips = [{ id: 8, originX: other.x, originY: other.y, destX: 10, destY: 1, destType: 'job',
    departTick: v.tick - 1, mode: 'car', path: [site] }];
  assert.equal(first()?.role, 'commuter');
  assert.deepEqual(first()?.author.home, other, '同小区的讨论优先级低于实际经过现场的住户');
}

function simulateDiscussion() {
  const v = city();
  const grid = structuredClone(v.grid);
  v.citizenFeed = Array.from({ length: 10 }, (_, n) => report('120:traffic:' + n, { priority: n < 6 ? 3 : 1 }));
  for (let i = 1; i <= 48; i++) {
    v.tick = start + i * hour;
    const previous = v.citizenFeed;
    const next = advanceCitizenComments(v);
    assert.deepEqual(advanceCitizenComments(v), next);
    const speakers = new Set<string>();
    for (const [index, post] of next.entries()) {
      const added = post.comments?.at(-1);
      const old = previous[index].comments?.length ?? 0;
      if (added?.tick === v.tick) {
        assert.equal(post.comments?.length, old + 1);
        assert(!speakers.has(added.id));
        speakers.add(added.id);
      } else assert.equal(post.comments?.length ?? 0, old);
    }
    v.citizenFeed = next;
    assert.equal(advanceCitizenComments(v), next);
  }
  v.tick += hour;
  assert.equal(advanceCitizenComments(v), v.citizenFeed);
  assert.deepEqual(v.grid, grid);
  return v.citizenFeed;
}

const posts = simulateDiscussion();
{
  let nested = 0, author = 0, likes = 0;
  for (const post of posts) {
    const thread = post.comments ?? [];
    const authors = new Map<string, number>();
    assert(thread.length <= commentLimit(post));
    assert.equal(new Set(thread.map(c => c.text)).size, thread.length);
    for (const [index, c] of thread.entries()) {
      assert(c.tick > (thread[index - 1]?.tick ?? post.tick));
      const key = c.author.home?.x + ',' + c.author.home?.y;
      authors.set(key, (authors.get(key) ?? 0) + 1);
      assert((authors.get(key) ?? 0) <= 2);
      assert.equal(c.author.name === post.author.name, c.role === 'author');
      if (c.role === 'author') { author++; assert(c.replyTo); }
      if (c.replyTo) {
        const parent = thread.find(p => p.id === c.replyTo);
        assert(parent && parent.tick < c.tick);
        assert.notDeepEqual(parent.author.home, c.author.home);
        if (parent.replyTo) nested++;
      }
      assert.equal(c.likes, new Set(c.likedBy).size);
      assert(!c.likedBy?.includes(key));
      assert(c.likes <= COMMENT_LIKE_LIMIT);
      likes += c.likes;
    }
  }
  assert(nested && likes && author);
  assert(posts.some(p => (p.comments?.length ?? 0) > 6));
  assert.equal(commentLimit(report('normal', { priority: 1 })), 6);
  assert.equal(commentLimit(report('popular')), 15);
  console.log('✓ 同种子可复现，每户每小时最多一条，父评严格在前，含多层接话、原作者回复和市民点赞');
}

{
  const v = city();
  const first = report('120:power', { topic: 'power', locate: home });
  v.grid[home.y][home.x].building.powered = false;
  first.issue = initCitizenIssue(v, first);
  assert(first.issue);
  v.citizenFeed = [first];
  v.tick += hour;
  v.citizenFeed = advanceCitizenFeed(v).filter(p => p.id === first.id);
  const speaker = v.citizenFeed[0].comments?.[0];
  assert(speaker);
  v.grid[home.y][home.x].building.powered = true;
  for (const status of ['improving', 'resolved']) {
    v.tick += hour;
    v.citizenFeed = advanceCitizenComments(v, advanceCitizenIssues(v));
    assert.equal(issueStatus(v, v.citizenFeed[0]), status);
    assert(!v.citizenFeed[0].comments?.some(c => c.role === 'followUp'));
  }
  const watched = applyMayorAction(v, v.citizenFeed[0], 'tracking');
  const archive = { ...watched, citizenFeed: [], tick: v.tick + hour };
  const saved = updateCitizenNotebook(archive).citizenNotebook?.[0].post;
  const [reloaded] = normalizeCitizenFeed(JSON.parse(JSON.stringify(v.citizenFeed)), v.tick, v.gridSize);
  v.citizenFeed = [reloaded];
  v.tick += hour;
  v.citizenFeed = advanceCitizenComments(v, advanceCitizenIssues(v));
  assert.deepEqual(saved?.comments, v.citizenFeed[0].comments);
  v.tick += hour;
  const thread = advanceCitizenComments(v, advanceCitizenIssues(v))[0].comments!;
  const visits = thread.filter(c => c.role === 'followUp');
  assert.equal(visits.length, 1);
  assert(thread.some(c => c.tick <= reloaded.issue!.followUpTick! && c.author.name === visits[0].author.name));
  const retired = { ...reloaded, issue: { ...reloaded.issue!, retired: true } };
  assert.equal(advanceCitizenComments(v, [retired])[0], retired);
  console.log('✓ 先连续复查再由一位参与者回访，读档和归档结果一致，原址失效时停止');
}

{
  const full = posts.find(p => (p.comments?.length ?? 0) > 6)!;
  const thread = full.comments!.slice(0, 7);
  const post = { ...full, comments: thread };
  const now = thread.at(-1)!.tick;
  assert.equal(discussionHeat(post), thread.length + 1);
  assert.equal(matchingComment(post, thread[4].text)?.id, thread[4].id);
  assert.equal(matchingComment(post, thread[1].author.name)?.author.name, thread[1].author.name);
  assert.equal(matchingComment(post, thread[0].textEn.toLowerCase())?.id, thread[0].id);
  const small = report('small', { likes: 49, comments: thread.slice(0, 2) });
  assert(!isHotPost(small));
  assert(isHotPost({ ...small, likes: 50 }));
  assert(isHotPost({ ...small, comments: thread.slice(0, 4) }));
  const life = report('life', { priority: 1, mood: 'happy', topic: 'life', likes: 200 });
  assert(isHotPost(life));
  assert.equal(chooseHotPost([life, post], now, [], new Set()), post);
  assert.equal(chooseHotPost([post, life], now, ['traffic'], new Set()), life);
  assert.equal(chooseHotPost([post, life], now, [], new Set([post.id])), life);
  assert.equal(chooseHotPost([life], start + TICKS_PER_DAY, [], new Set()), undefined);
  assert.equal(chooseHotPost([life], start - 1, [], new Set()), undefined);
  assert.equal(chooseHotPost([small], now, [], new Set()), undefined);
  console.log('✓ 讨论可中英文检索，热门弹幕兼顾生活帖，按热度排序并过滤忽略、播过、过期和未来的动态');
}
