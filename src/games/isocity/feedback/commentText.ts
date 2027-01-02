/** 一条发言配一句能接得上的回复。中英文共用选择结果，不读取或修改模拟状态。 */
import { favorsTopic, hash01, personalityForTile } from '@/games/isocity/feedback/names';
import type { CitizenComment, CitizenPost, CitizenTopic } from '@/games/isocity/feedback/types';

type Voice = CitizenComment['voice'];
type Context = {
  homeKey: string;
  seed: string;
  parent?: CitizenComment;
  role: 'neighbor' | 'commuter' | 'resident' | 'author' | 'followUp';
  evidence?: 'sameRoad' | 'power' | 'water' | 'noise' | 'pollution' | 'transit';
  used: CitizenComment[];
};
type CommentText = Pick<CitizenComment, 'text' | 'textEn' | 'mood' | 'voice'>;
type Line = [text: string, textEn: string];
type Exchange = [voice: Voice, text: string, textEn: string, reply: string, replyEn: string];

const discussions: Record<CitizenTopic, Exchange[]> = {
  traffic: [
    ['helpful', '出发前先看看两头的路况吧。', 'Check both ends of that stretch before heading out.', '对，光绕开中间这段也未必省时间。', 'Right, skipping just the middle might not save time.'],
    ['curious', '过了高峰还会堵吗？', 'Is it still busy off peak?', '我也想知道，晚一点再看看车流。', 'I wonder too. Let’s check traffic again later.'],
    ['skeptical', '光把这段拓宽，下一段接得住吗？', 'If we widen it, can the next stretch handle the extra cars?', '所以我想连着前后几个路口一起看。', 'That’s why I’d check the junctions on either side too.'],
    ['humorous', '希望导航别让大家一起抄同一条近道。', 'I hope everyone’s GPS doesn’t pick the same shortcut.', '哈哈，那条近道可就不近了。', 'Ha, so much for the shortcut.'],
    ['supportive', '赶时间的人看到这条，心里也好有个数。', 'A useful heads-up for anyone in a hurry.', '嗯，能让人早点出门几分钟也好。', 'Exactly. Even a few extra minutes might help.'],
    ['curious', '要是能错峰，大家会早走还是晚走？', 'If you could skip the rush, would you leave early or late?', '晚走吧，早上我实在起不来。', 'Later. I’m really not a morning person.'],
    ['helpful', '愿意拼车的街坊可以先对一对路线。', 'Neighbors open to carpooling could compare routes.', '再对一下上下班时间，说不定能搭个伴。', 'Compare work hours too. Someone might be a match.'],
    ['skeptical', '绕行可别把车都引进小区了。', 'I hope a detour won’t send all the cars down residential streets.', '这点我赞成，得给步行的人留条安全的路。', 'Agreed. People on foot need a safe route.'],
  ],
  parking: [
    ['curious', '大家更想在家附近停车，还是在车站边停？', 'Would you rather park close to home or by a station?', '我选车站，停好车就能换乘。', 'By a station for me. I could hop straight onto transit.'],
    ['helpful', '要加车位的话，先看看哪片最难停吧。', 'Let’s see where parking is hardest before adding spaces.', '对，车位离得太远也不方便。', 'Right. A space too far away isn’t much use.'],
    ['skeptical', '建停车场之前，进出口也得想好。', 'Worth planning the entrances and exits before building a lot.', '是啊，别让排队的车堵住路口。', 'Yes, we don’t want the queue blocking a junction.'],
    ['humorous', '要是车也能折起来带走就好了。', 'If only cars folded up like bikes.', '那我得先买个大点的包。', 'I’d need a bigger bag first.'],
    ['supportive', '找车位这份累，也该算进通勤里。', 'Time spent hunting for parking counts as commuting in my book.', '没错，停好车才算到。', 'Exactly. You’re only there once you’ve parked.'],
    ['curious', '白天和夜里，哪阵子停车更难？', 'Is parking harder by day or at night?', '得分地方看，住宅和商圈可能正好反过来。', 'It depends. Homes and shopping areas may be opposites.'],
    ['helpful', '有条件的话，能不能让不同楼错时共用车位？', 'Could different buildings share spaces at different times?', '上下班时间能错开的话，值得一试。', 'Worth a try if their schedules don’t overlap.'],
    ['skeptical', '车位要补，人行道可不能挤没了。', 'Let’s add parking without squeezing out the sidewalks.', '赞成，推着车带着孩子都得能过。', 'Agreed. There should be room for a stroller.'],
  ],
  power: [
    ['helpful', '先查供电够不够，再看看线路通没通。', 'I’d check both the power supply and the connections.', '对，供得上还得送得到。', 'Right. The power needs a way to get there too.'],
    ['curious', '有别的街坊能说说自家供电情况吗？', 'How’s the power at everyone else’s place?', '大家说说各自那栋就好，别的楼还不好说。', 'Let’s stick to our own buildings. Others may be different.'],
    ['supportive', '希望大家晚饭前能安心用上电。', 'Hope everyone has reliable power by dinner.', '嗯，能踏实做顿饭就好。', 'Yes, it would be good to cook without worrying.'],
    ['skeptical', '得看看用电高峰时还够不够。', 'Will there be enough power at peak demand?', '是啊，晚饭那阵尤其值得看。', 'Good point. Especially around dinner.'],
    ['helpful', '有充电宝的街坊，可以问问邻居需不需要。', 'If you have a spare power bank, see if a neighbor needs it.', '好主意，手机有电才方便联系。', 'Good idea. A charged phone makes it easier to keep in touch.'],
    ['supportive', '有老人独居的，记得问候一声。', 'Please check in on older neighbors who live alone.', '是啊，有人问一句心里就踏实些。', 'Yes, a quick check-in can be reassuring.'],
    ['curious', '能有个大概的供电恢复时间吗？', 'Any estimate for when power will be reliable again?', '得等确切消息，先别猜时间了。', 'Let’s wait for a confirmed time instead of guessing.'],
  ],
  water: [
    ['supportive', '希望拧开龙头就能安心接水。', 'I hope everyone can count on water from the tap.', '对，做饭洗漱都离不开水。', 'Yes, we need it to cook and wash.'],
    ['helpful', '供水量和水管接到哪儿，都得看看。', 'Worth checking the water supply and where the pipes reach.', '对，得看水能不能送到楼里。', 'Exactly. The water still has to reach each building.'],
    ['curious', '早晚用水多的时候供得上吗？', 'Can the supply keep up in the morning and evening?', '这两个时段确实值得再看一眼。', 'Those would be good times to check again.'],
    ['skeptical', '只加水塔就够了吗？管线也别漏查。', 'Would another tower be enough? Check the pipes too.', '嗯，两头一起查比较放心。', 'Agreed. Better to check both.'],
    ['helpful', '谁知道哪里能临时接水，麻烦说一声。', 'If anyone knows a temporary water point, please share.', '最好把能接水的时段也一起说说。', 'Please include the hours if you know them.'],
    ['supportive', '最惦记家里有小宝宝的街坊。', 'Thinking especially of families with babies.', '是啊，照顾小孩真离不开水。', 'Yes, water is so important when caring for little ones.'],
  ],
  commute: [
    ['curious', '要是能少换一次车，大家愿意走远点吗？', 'Would you walk farther to save a transfer?', '我愿意，能少等一趟车就好。', 'I would. One less wait sounds good.'],
    ['helpful', '希望住家和上班的地方之间多些直达车。', 'I’d love more direct routes between homes and workplaces.', '对，最好下班晚了也能坐上。', 'Yes, and late enough for people working late.'],
    ['humorous', '省下的通勤时间，我想全换成睡眠。', 'I’d trade every minute saved for extra sleep.', '我分一半给早饭。', 'I’d save half for breakfast.'],
    ['supportive', '路上少花点时间，回家还能好好吃顿饭。', 'A shorter trip home leaves time for a proper dinner.', '是呀，晚上也能多陪陪家人。', 'Yes, more time with family in the evening too.'],
  ],
  health: [
    ['helpful', '诊所最好能让老人走着就到。', 'A clinic older neighbors can walk to would help.', '对，还得有条好走的路。', 'Yes, with an easy walk to the door.'],
    ['curious', '哪几条街最需要补医疗服务？', 'Which streets need better access to healthcare most?', '得从离医院最远的住户看起吧。', 'I’d start with homes farthest from a hospital.'],
    ['supportive', '盼着每家附近都有地方看病。', 'I hope everyone can get care close to home.', '尤其是带孩子看病的家庭。', 'Especially families taking kids to the doctor.'],
    ['skeptical', '地图上看着近，沿路走过去也近吗？', 'It might look close on a map, but how long is the actual trip?', '对，得顺着路算一遍。', 'Right, let’s check the route itself.'],
    ['curious', '要是能添一所诊所，放在哪个路口合适？', 'Which corner would be best for a new clinic?', '我会挑几条街都能走到的地方。', 'I’d pick a spot within walking distance of several blocks.'],
    ['helpful', '能不能给去医院的街坊少安排几次换乘？', 'Could we cut down on transfers for trips to the hospital?', '看病来回折腾确实累，最好能直达。', 'Long trips for care can be tiring. A direct route would help.'],
    ['supportive', '生病时有人陪着去看医生，心里会踏实些。', 'Company on a trip to the doctor can be reassuring.', '嗯，能搭把手就帮一把。', 'Yes, let’s help where we can.'],
    ['skeptical', '看病方便不方便，得问问没车的人。', 'Ask people without cars how easy it is to get care.', '还有坐轮椅的街坊，也听听他们的意见吧。', 'Let’s hear from wheelchair users too.'],
  ],
  education: [
    ['curious', '附近有适合孩子步行上学的路吗？', 'Is there a good walking route to school nearby?', '我也关心这个，尤其是过马路的地方。', 'I’m curious too, especially about crossings.'],
    ['helpful', '学校选址时，能先看看孩子们住在哪儿吗？', 'Could we check where kids live before picking school sites?', '对，尽量让孩子们少绕路。', 'Right, let’s keep those walks short.'],
    ['supportive', '希望家长们很快就能少操点心。', 'I hope parents have one less thing to worry about soon.', '嗯，上学近一点，早上就能从容些。', 'Yes, a shorter school run makes mornings easier.'],
    ['skeptical', '学校离家近，也得看看学位够不够。', 'Even with a nearby school, will there be enough places?', '是啊，距离和名额都得考虑。', 'Yes, distance and places both matter.'],
    ['curious', '大家能接受孩子单程走多久？', 'How long a walk to school feels reasonable?', '得看孩子多大，小一点的最好就在家附近。', 'Depends on their age. Close to home is best for little kids.'],
    ['helpful', '以后盖新住宅时，最好早点留块地给学校。', 'When planning new homes, let’s set land aside for schools.', '是啊，等住满了再找地方可就难了。', 'Yes, finding space gets harder once everyone moves in.'],
    ['supportive', '想想能和街坊的孩子结伴上学，多好呀。', 'It’d be lovely for the kids to walk to school together.', '放学还能一路聊着回来。', 'And chat all the way home afterward.'],
    ['curious', '要补学校的话，先问问各家孩子读几年级吧？', 'Could we ask what grades the local kids are in first?', '有道理，这样才知道哪种学校最缺。', 'Good idea. That would show which kind of school is most needed.'],
  ],
  safety: [
    ['helpful', '希望巡逻时也能顾到小街巷。', 'I hope patrols can cover the side streets too.', '对，回家最后那段路也很重要。', 'Right, that last stretch home matters too.'],
    ['supportive', '愿大家出门安心，回家平安。', 'Hope everyone feels safe going out and coming home.', '谢谢，也祝你一路平安。', 'Thanks. Same to you.'],
    ['curious', '大家觉得哪里最需要加强巡逻？', 'Where would extra patrols help most?', '我会先看看警务覆盖薄弱的街区。', 'I’d check neighborhoods with little police coverage first.'],
    ['skeptical', '警局离得近，也得看车能不能快点到。', 'Even a nearby station needs a quick way to get there.', '对，出警路线也得通畅。', 'Right, officers need a clear route.'],
    ['helpful', '夜班下班那阵，车站附近也请多留意。', 'Please keep an eye on stations when the night shift ends.', '嗯，晚归的人也要有人照应。', 'Yes, people coming home late need support too.'],
    ['curious', '要不要让街坊们标出夜里不放心走的地方？', 'Could neighbors mark places they feel uneasy walking at night?', '好主意，也能帮着安排巡逻路线。', 'Good idea. That could help plan patrol routes.'],
    ['supportive', '大家做邻居，平时多照应一下吧。', 'Let’s look out for one another as neighbors.', '是啊，碰到困难有人搭把手就好。', 'Yes, it helps to have someone there when you need them.'],
    ['skeptical', '就算大路上有巡逻，小巷里怎么办？', 'Even with patrols on main roads, what about the alleys?', '步行巡逻说不定更适合小巷。', 'Foot patrols might work better in narrow lanes.'],
  ],
  fire: [
    ['helpful', '消防车到住宅的路线也得留通畅。', 'Fire engines need a clear route to homes too.', '对，尤其别把出入口堵住了。', 'Exactly. Keep the entrances clear in particular.'],
    ['curious', '哪里建消防站能多照顾几条街？', 'Where could a fire station reach more streets?', '我想先看看现在覆盖不到的住宅。', 'I’d check the homes outside coverage first.'],
    ['supportive', '希望每栋楼都能有消防保障。', 'I hope every building gets fire coverage.', '是啊，这事得提前准备。', 'Yes, it’s worth planning ahead.'],
    ['skeptical', '消防站直线距离近，车开过去会不会得绕远？', 'Could a nearby fire station still mean a long drive around?', '要沿着消防车能走的路看看才知道。', 'We’d have to trace a route the engine could actually take.'],
    ['helpful', '小区门口转弯的地方，能给大车多留点空吗？', 'Could we leave more turning room for large vehicles at entrances?', '对，拐角处尤其要留足地方。', 'Yes, especially on tight corners.'],
    ['curious', '怎么查哪些街道还没有消防保障？', 'How could we tell which streets still lack fire coverage?', '先看看消防覆盖图吧。', 'I’d start with the fire coverage map.'],
    ['supportive', '有机会的话，想参加一次社区消防演练。', 'I’d like to join a neighborhood fire drill sometime.', '算我一个，先熟悉一下疏散路线。', 'Count me in. I’d like to learn the evacuation routes.'],
    ['helpful', '提醒一下，楼道里也别堆杂物。', 'A quick reminder to keep stairwells clear too.', '是啊，大家进出都方便些。', 'Yes, that makes it easier to get in and out.'],
  ],
  noise: [
    ['curious', '最吵的是白天还是夜里？', 'Is it loudest by day or at night?', '还得分时段看看，光看一回说不准。', 'Hard to tell from one reading. Let’s compare a few times.'],
    ['helpful', '能不能让大车尽量绕开住宅？', 'Could heavy vehicles avoid residential streets?', '要是车流声占大头，这办法值得试。', 'Worth a try if traffic is the main source.'],
    ['supportive', '希望附近的街坊今晚能睡个好觉。', 'Hope the neighbors get a good night’s sleep.', '借你吉言，安安静静就好。', 'Fingers crossed for a quiet night.'],
    ['humorous', '有点想给整条街装个音量键。', 'I wish the whole street had a volume dial.', '那我先把夜间音量调低点。', 'I’d turn it down for the night first.'],
  ],
  pollution: [
    ['helpful', '先看看污染从哪儿来，再想办法减排吧。', 'Let’s find the source before deciding how to cut emissions.', '对，查清来源才能少走弯路。', 'Agreed. Finding the source saves guesswork.'],
    ['curious', '风向变了，受影响的街区会跟着变吗？', 'Do different blocks get affected when the wind shifts?', '得把风向和污染图放一起看。', 'Let’s compare the wind direction with the pollution map.'],
    ['supportive', '盼着大家都能放心开窗透气。', 'Hope everyone can open their windows without worrying.', '是啊，能自在散步就更好了。', 'Yes, and enjoy a walk outside too.'],
    ['skeptical', '多种树挺好，排放源也得管吧？', 'Trees are great, but what about the emissions source?', '我也想先把源头找出来。', 'I’d like to find the source too.'],
  ],
  accident: [
    ['helpful', '开车经过路口，给自己多留点反应时间。', 'Give yourself extra time to react at junctions.', '是啊，慢一点总比抢那几秒好。', 'Agreed. No need to race for a few seconds.'],
    ['curious', '能看看哪些路段更容易出事故吗？', 'Can we see which roads have the most crashes?', '得有具体地点才好判断。', 'We’d need the locations to tell.'],
    ['supportive', '希望每个出门的人都平安回家。', 'Hope everyone who heads out gets home safely.', '嗯，骑车走路的也都要平安。', 'Yes, people on foot and bikes too.'],
  ],
  leisure: [
    ['curious', '你们喜欢一早去，还是傍晚去？', 'Would you go early or in the evening?', '我选傍晚，顺便散个步。', 'Evening for me. I could fit in a walk.'],
    ['supportive', '周末又有个想去的地方了。', 'One more spot on my weekend list.', '带上朋友一起去吧。', 'Bring a friend along!'],
    ['helpful', '有人想约着一起去吗？', 'Anyone up for going together?', '算我一个，挑个大家都方便的时间。', 'Count me in. Let’s pick a time that works for everyone.'],
    ['humorous', '先把周末的懒觉往后排排。', 'My weekend lie-in may have to wait.', '睡个好觉再去也来得及呀。', 'There’s always time to go after a good sleep.'],
  ],
  life: [
    ['curious', '你最喜欢这座城的哪一点？', 'What’s your favorite thing about this city?', '我喜欢街坊们这样凑在一块儿聊天。', 'I like neighbors getting together to chat like this.'],
    ['supportive', '看着就高兴，愿大家越住越舒心。', 'Love to see it. Hope everyone feels more at home here.', '谢谢，也祝你住得开心。', 'Thanks. Hope you enjoy living here too.'],
    ['humorous', '这种好消息，多来几条我也看得完。', 'I’ve always got room for more good news like this.', '那就盼着明天还有。', 'Here’s hoping for more tomorrow.'],
    ['helpful', '多听听街坊们喜欢什么，往后就照着改。', 'Let’s listen to what neighbors like and build on it.', '对，大家喜欢的也得好好留住。', 'Yes, let’s hang on to what people love.'],
  ],
  housing: [
    ['curious', '新家附近会有小公园吗？', 'Will there be a little park by the new homes?', '希望有，小孩能有地方玩。', 'I hope so. Somewhere for kids to play.'],
    ['helpful', '趁着还在盖，水电和路也一起安排吧。', 'A good time to plan utilities and roads while they’re building.', '是啊，最好搬家前就能接好。', 'Yes, ideally before people move in.'],
    ['supportive', '期待认识将来的新邻居。', 'I look forward to meeting the new neighbors.', '到时来个街坊见面会吧。', 'Let’s have a neighborhood get-together then.'],
    ['skeptical', '房子盖好了，附近学位够吗？', 'Will there be enough school places when the homes are ready?', '这个确实得早点算一算。', 'That’s worth figuring out early.'],
  ],
  jobs: [
    ['curious', '大家最想在家附近做什么工作？', 'What kind of work would you like close to home?', '我想开家小店，早上走几步就到。', 'I’d love a little shop just a short walk away.'],
    ['helpful', '招工信息能不能按街区放在一起？', 'Could we group job listings by neighborhood?', '好主意，顺手还能看看怎么去上班。', 'Good idea. We could check the commute at the same time.'],
    ['skeptical', '岗位数是一回事，合不合适也很重要。', 'Job numbers are one thing. Finding a good fit matters too.', '是啊，还得看工种和上班时间。', 'Yes, the type of work and hours matter.'],
    ['supportive', '希望大家都能找到合心意的工作。', 'Hope everyone finds work they enjoy.', '也祝招人的早点找到合适的伙伴。', 'And I hope employers find the right people soon.'],
  ],
  weather: [
    ['helpful', '出门前再看看天气，路上多留点时间。', 'Check the weather before heading out and allow extra time.', '对，别为了赶时间着急。', 'Right. No need to rush.'],
    ['supportive', '在外面跑的人辛苦了。', 'Thinking of everyone working outdoors.', '希望他们能找地方歇歇。', 'Hope they can find somewhere to take a break.'],
    ['curious', '遇上帖子里这样的天气，大家通常怎么去上班？', 'How do you usually get to work in weather like that?', '我会先看看有没有顺路的公交。', 'I’d check for a bus along the way first.'],
  ],
};

// 正面和特殊事件独立选题。例如消防站覆盖不足和正在着火不能用同一组对话。
const scenes: Record<string, Exchange[]> = {
  fire_active: [
    ['helpful', '别往现场凑，给消防车留出路。', 'Please stay clear and leave room for fire engines.', '对，路口也别站人。', 'Right, keep the junctions clear too.'],
    ['supportive', '希望楼里的人都平安。', 'I hope everyone in the building is safe.', '也盼着救援人员平安。', 'And the emergency crews too.'],
    ['curious', '火情有新消息了吗？', 'Any updates on the fire?', '先等确切消息吧，大家注意安全。', 'Let’s wait for a confirmed update. Stay safe.'],
    ['helpful', '别转没核实的伤亡消息。', 'Please don’t share unconfirmed reports about injuries.', '嗯，能确认多少就说多少。', 'Agreed. Let’s stick to confirmed information.'],
    ['supportive', '住在附近的街坊也请当心。', 'Take care if you live nearby too.', '谢谢提醒，大家都离现场远些。', 'Thanks. Let’s all keep away from the scene.'],
    ['helpful', '要找家人的先试试电话联系，别往里跑。', 'Try calling loved ones rather than running inside to find them.', '希望大家都能尽快报个平安。', 'I hope everyone can check in soon.'],
    ['supportive', '谢谢提醒，有人还不知道的话也请转告一声。', 'Thanks for the warning. Please pass it along to anyone who may have missed it.', '嗯，提醒大家避开那一带就好。', 'Yes, just let people know to avoid the area.'],
  ],
  crash_handled: [
    ['supportive', '谢谢赶去处置的救护人员。', 'Thanks to the ambulance crew who responded.', '是啊，处理事故辛苦了。', 'Yes, that’s hard work.'],
    ['helpful', '事故处理完也别急着抢道。', 'Even after a crash is handled, give each other room.', '对，还是慢一点稳妥。', 'Right, taking it slowly is safer.'],
  ],
  crash_cleared: [
    ['helpful', '现场撤了，也得看清路况再走。', 'Even with the scene cleared, check the road first.', '嗯，路上可能还得缓一缓。', 'Yes, traffic may still need time to settle.'],
    ['supportive', '谢谢告知撤场的消息。', 'Thanks for the update that the scene’s clear.', '路上当心，平安到家。', 'Take care on the way home.'],
  ],
  crime_escaped: [
    ['helpful', '有线索就交给警方，别自己去追。', 'Pass any tips to the police. Don’t give chase.', '对，先顾好自己的安全。', 'Right, put your own safety first.'],
    ['supportive', '希望受影响的人都能安心下来。', 'Hope those affected can feel safe again soon.', '也盼着案子早点有进展。', 'I hope there’s progress on the case soon too.'],
    ['curious', '这起案子后来有消息吗？', 'Any more news on this case?', '还是等警方确认吧，别乱猜。', 'Let’s wait for confirmation from the police.'],
    ['helpful', '别在这里贴别人的姓名和住址。', 'Please keep people’s names and addresses out of the thread.', '同意，有消息直接给警方。', 'Agreed. Send any information to the police directly.'],
  ],
  crime_resolved: [
    ['supportive', '听到破案的消息，心里踏实些了。', 'It’s reassuring to hear the case was solved.', '是啊，给办案的警员道声辛苦。', 'Yes, thanks to the officers who worked on it.'],
    ['helpful', '案子破了，也别传当事人的私事。', 'Even with the case solved, let’s respect the people involved.', '对，希望他们早点恢复平静。', 'Yes, I hope life settles down for them soon.'],
    ['supportive', '替受影响的街坊松了口气。', 'I’m relieved for the neighbors affected.', '希望他们往后都平平安安。', 'I hope they stay safe from here on.'],
  ],
  transit: [
    ['curious', '大家更在意少换乘，还是少等车？', 'Would you prefer fewer transfers or shorter waits?', '少等车吧，尤其是下雨天。', 'Shorter waits, especially in the rain.'],
    ['helpful', '车站到家那段路也得好走。', 'The walk home from a stop matters too.', '对，推着婴儿车也能走就好了。', 'Yes, I’d love a route that works with a stroller.'],
    ['supportive', '希望愿意坐公共交通的人越来越多。', 'I hope more people give transit a try.', '要是班次方便，我也愿意。', 'I’d be up for it if the schedule worked.'],
    ['skeptical', '换乘得绕一大圈的话，我可要犹豫了。', 'A long detour to change lines would put me off.', '是啊，换乘距离越短越好。', 'Right, the shorter the transfer the better.'],
  ],
  trips_active: [
    ['curious', '短途你会选骑车还是走路？', 'Walk or bike for a short trip?', '走路吧，一路上还能慢慢逛。', 'I’d walk and take my time looking around.'],
    ['helpful', '多留点安全过街的地方吧。', 'I’d like more safe crossings.', '对，骑车走路都用得上。', 'Yes, for people walking and cycling alike.'],
    ['humorous', '走路出门，连找车位都省了。', 'Walking has its perks. No parking hunt!', '顺便还能多走几步。', 'And a few extra steps never hurt.'],
  ],
  journey: [
    ['supportive', '祝这趟一路顺利呀。', 'Hope the trip goes smoothly!', '也祝你出门顺顺当当。', 'Safe travels to you too.'],
    ['curious', '大家出门会挑近的路还是好走的路？', 'Would you take the shortest route or the easiest one?', '我宁可多绕一点，走条省心的。', 'I’d take a small detour for an easier trip.'],
    ['helpful', '要是有几种走法，出发前可以比比时间。', 'If there are several ways to go, compare times first.', '我还会看看哪条路少绕弯。', 'I’d also check which route is more direct.'],
    ['humorous', '我的理想路线，半路能顺手买个包子。', 'My ideal route has a steamed bun stop along the way.', '那我还想再加一杯豆浆。', 'I’d add a cup of soy milk!'],
  ],
  school: [
    ['curious', '要是能回学校上一节课，你想选哪门？', 'If you could go back for one class, which would you pick?', '美术课，想画张校园地图。', 'Art. I’d draw a campus map.'],
    ['supportive', '希望孩子们都能在学校交到好朋友。', 'I hope the kids make good friends at school.', '有好朋友，一起上学都开心。', 'Good friends make the trip to school fun too.'],
    ['helpful', '学校门口给步行的孩子多留点地方吧。', 'Let’s leave plenty of space for kids walking to school.', '对，接送的车也别挤到门口。', 'Right, let’s keep cars clear of the gates.'],
    ['humorous', '一说校园，我脑子里就响起下课铃。', 'Mention school and I can hear the recess bell.', '哈哈，我想到的是食堂。', 'Ha, I thought of the cafeteria.'],
  ],
  store: [
    ['curious', '逛店你们会直奔目标，还是慢慢看？', 'Do you shop from a list or browse?', '我喜欢慢慢挑，没准能碰上喜欢的。', 'I like browsing. You never know what you’ll find.'],
    ['humorous', '我打算只看看，先说给钱包听。', 'Just looking, I promise. That’s for my wallet’s benefit.', '钱包说记住这句话了。', 'Your wallet is holding you to that.'],
    ['supportive', '希望街边的小店都能长长久久。', 'I hope the local shops are here for years to come.', '喜欢的店，记得常去逛逛。', 'Let’s keep visiting the ones we like.'],
    ['helpful', '不赶时间的话，约个邻居一块儿逛吧。', 'If you have time, why not browse with a neighbor?', '好呀，一起挑东西还能拿个主意。', 'Good idea. A second opinion comes in handy.'],
  ],
  new_shop: [
    ['curious', '等盖好了，你最希望这里开什么店？', 'What would you love to see here when it’s built?', '我投早餐店一票。', 'My vote goes to a breakfast spot.'],
    ['supportive', '希望以后不用跑太远就能买齐日用品。', 'Hope we can buy the essentials close to home someday.', '是啊，能步行去买菜就好了。', 'Yes, I’d love to walk to get groceries.'],
    ['skeptical', '先等建好吧，开业还得看后续。', 'Let’s see it finished first. Opening day can come later.', '对，有新进展再聊。', 'Right, we can catch up when there’s news.'],
  ],
  new_factory: [
    ['curious', '建好以后会招哪些工种呢？', 'What jobs might there be once it’s built?', '等有招工消息了再看看吧。', 'Let’s see when they start posting openings.'],
    ['helpful', '想趁早把货车路线和住宅区分开。', 'I’d plan truck routes away from homes early on.', '对，能少打扰街坊就好。', 'Yes, that could keep things quieter for neighbors.'],
    ['skeptical', '有新岗位当然好，排放也得盯着。', 'New jobs would be good. Let’s watch emissions too.', '同意，这两件事都重要。', 'Agreed. Both matter.'],
  ],
  library: [
    ['curious', '想找本周末看的书，有人推荐吗？', 'Any picks for a weekend read?', '可以试试短篇集，一次看一篇。', 'Try a short story collection, one story at a time.'],
    ['humorous', '只借一本书，是我给自己定的目标。', 'My goal is to borrow just one book.', '我猜要带个结实点的袋子。', 'I’d bring a sturdy bag just in case.'],
  ],
  landmark: [
    ['curious', '拍照你会选日出还是日落？', 'Sunrise or sunset for photos?', '日落，等天色刚暗下来的时候。', 'Sunset, just as the sky starts to dim.'],
    ['helpful', '试试退远一点，把周围的街道也拍进去。', 'Try stepping back to get the surrounding streets in the shot.', '好主意，这样更有城市的味道。', 'Good idea. That gives it a real sense of place.'],
  ],
  landmark_night: [
    ['helpful', '拍夜景可以找个稳当的地方架好相机。', 'For a night shot, try setting the camera on a steady surface.', '对，光线暗的时候手一抖就糊了。', 'Yes, even a little shake can blur a low-light shot.'],
    ['curious', '夜景照你们喜欢留点天光，还是等天完全黑？', 'For night photos, do you like a little twilight or a dark sky?', '我喜欢天刚擦黑时那种蓝。', 'I love that deep blue just after dusk.'],
    ['supportive', '要是拍到了，真想看看你镜头里的夜色。', 'I’d love to see how you capture the city at night.', '也想看看同一个地方不同角度的夜景。', 'It’d be fun to compare night views from different angles.'],
    ['helpful', '可以退远点，把地标的轮廓和夜空一起拍进去。', 'Try stepping back to frame the landmark against the night sky.', '我也喜欢给天空多留点位置。', 'I like leaving some space for the sky too.'],
    ['curious', '有人想约个周末晚上一起拍夜景吗？', 'Anyone up for a night photo walk one weekend?', '算我一个，趁天还没黑先挑个机位。', 'Count me in. Let’s scout a spot before it gets dark.'],
    ['humorous', '拍夜景最难的是说完“最后一张”就收工。', 'The hardest part of night photography is stopping after “one last shot.”', '哈哈，再拍一张换个角度。', 'Ha, just one more from a different angle.'],
  ],
  hospital: [
    ['supportive', '有座医院在那儿，让人安心不少。', 'It’s reassuring to have a hospital there.', '是啊，希望医护们也能好好休息。', 'Yes, I hope the staff get enough rest too.'],
    ['helpful', '医院门口给救护车留条顺畅的路吧。', 'Keep the way clear for ambulances at the hospital.', '对，接送病人也别挡住通道。', 'Right, even during patient drop-offs.'],
    ['curious', '坐公共交通去医院方便吗？', 'Is the hospital easy to reach by transit?', '我也想看看最近的站要走多远。', 'I’m curious how far the nearest stop is too.'],
  ],
  weather_heatwave: [
    ['helpful', '碰上热浪，出门可别忘了带水。', 'Remember to bring water when heading out in a heatwave.', '也尽量挑有树荫的路走。', 'And look for a shady route if you can.'],
    ['humorous', '天热时，我的理想路线是从一片树荫到另一片。', 'On hot days my ideal route goes from shade to shade.', '我还想在终点加杯冰饮。', 'I’d add a cold drink at the end.'],
  ],
  weather_storm: [
    ['helpful', '遇上暴雨，我会尽量等雨小点再出门。', 'In a downpour I’d wait for the rain to ease before heading out.', '嗯，路上安全最要紧。', 'Yes, staying safe comes first.'],
    ['supportive', '希望那场雨没给赶路的人添太多麻烦。', 'I hope that storm didn’t cause too much trouble for travelers.', '是啊，能平安到家就好。', 'Yes, getting home safely is what matters.'],
  ],
  weather_snow: [
    ['helpful', '下雪天，转弯和过街都慢些。', 'Take turns and crossings slowly in the snow.', '对，也给前面的人多留点距离。', 'Yes, leave extra room ahead too.'],
    ['curious', '大家喜欢拍飘着的雪花，还是雪后的街道？', 'Do you prefer photos of falling snow or snowy streets afterward?', '我喜欢雪后的街道，尤其是傍晚。', 'Snowy streets for me, especially at dusk.'],
  ],
  monthly_pop: [
    ['supportive', '欢迎新邻居，慢慢熟悉这座城吧。', 'Welcome, new neighbors! Take your time settling in.', '愿大家在这里住得开心。', 'Hope everyone feels at home here.'],
    ['curious', '要带新街坊逛逛，第一站选哪儿？', 'Where would you take a new neighbor first?', '先从家门口的小街走起吧。', 'I’d start with a walk around their block.'],
  ],
  monthly_out: [
    ['supportive', '祝搬走的邻居在新家一切顺利。', 'Wishing our former neighbors well in their new homes.', '有空也欢迎常回来看看。', 'They’re always welcome back for a visit.'],
    ['curious', '大家觉得什么能让人愿意长住？', 'What makes people want to stay for years?', '对我来说，是好相处的街坊。', 'For me, it’s friendly neighbors.'],
    ['skeptical', '只看迁出人数，还不知道是什么原因。', 'The number leaving doesn’t tell us why.', '对，每家都有自己的打算。', 'Right. Every household has its own plans.'],
  ],
  praise: [
    ['supportive', '这个分数看着真提气。', 'What an encouraging score!', '嗯，希望下个月也有好消息。', 'Yes, here’s to more good news next month.'],
    ['curious', '大家最想把哪一项也提上来？', 'Which other score would you like to see rise?', '我挺关心每天花在路上的时间。', 'I care a lot about the time we spend on the road.'],
    ['skeptical', '全城分数挺好，各个街区也都照顾到了吗？', 'Good city score. Is every neighborhood getting a fair share?', '是啊，也得听听各片区怎么说。', 'Yes, let’s hear from each neighborhood too.'],
    ['supportive', '想给默默出力的人鼓个掌。', 'A round of applause for everyone working behind the scenes.', '算我一份，辛苦了。', 'Count me in. Thanks for all the work.'],
  ],
};

// 仅调用方提供本条评论发生时的证据才允许第一人称陈述。行程是按住宅聚合的。
const evidenceLines: Record<NonNullable<Context['evidence']>, Exchange[]> = {
  sameRoad: [
    ['helpful', '我们楼有人这趟的路线经过那儿，谢谢提醒。', 'Someone in our building has this road on their route. Thanks for the warning.', '希望他们一路顺利，别赶时间。', 'Hope they have a smooth trip. No need to hurry.'],
    ['curious', '我们这栋有人这趟得经过那儿，有别的走法吗？', 'Someone in our building is routed that way. Any alternatives?', '得先看看周围的路况，绕远也未必快。', 'Check the nearby roads first. A detour may not be quicker.'],
    ['supportive', '我们楼有人这趟也经过那段，希望路上都平安。', 'It’s on the route of someone in our building too. Safe travels, everyone.', '嗯，能不着急就慢慢走。', 'Yes, take it easy if you can.'],
  ],
  power: [
    ['supportive', '我家这会儿没电，盼着早点恢复。', 'My place is without power right now. Hope it comes back soon.', '你家也受影响了，盼着早点来电。', 'Sorry it’s affecting you too. Hope it’s back soon.'],
    ['curious', '我家现在停电，还有哪栋受影响？', 'My power is out. Any other buildings affected?', '等其他楼的街坊来说说吧。', 'Let’s hear from neighbors in other buildings.'],
    ['helpful', '报个情况，我们这栋现在没通电。', 'An update from our building. We have no power right now.', '谢谢你补充这栋的情况。', 'Thanks for letting us know about your building.'],
  ],
  water: [
    ['supportive', '我家现在没水，确实不方便。', 'We have no water at home right now. It’s tough.', '盼你家早点恢复供水。', 'Hope the water’s back at your place soon.'],
    ['curious', '我们这栋停水了，别的楼呢？', 'Our building is without water. How about the others?', '等别的楼也来报个情况。', 'Let’s see what other buildings report.'],
    ['helpful', '补充一下，我家这会儿也用不上水。', 'Just adding that we have no water at home right now.', '谢谢你说一声，希望快些恢复。', 'Thanks for sharing. Hope it’s back soon.'],
  ],
  noise: [
    ['curious', '我家这边也挺吵，哪儿传来的呢？', 'It’s noisy at my place too. Where could it be coming from?', '还得找找声源，先别下结论。', 'We’ll have to find the source before drawing conclusions.'],
    ['supportive', '我们楼这会儿也不安静，真想清静一会儿。', 'It’s noisy in our building too. I’d love a little quiet.', '希望你们那儿也能静下来。', 'Hope things quiet down for you too.'],
  ],
  pollution: [
    ['helpful', '补个情况，我家这边污染指数也偏高。', 'The pollution reading by my home is high as well.', '谢谢补充，看来得多看看几处的读数。', 'Thanks. We should compare readings from several places.'],
    ['curious', '我们楼附近污染也偏高，会是同一个来源吗？', 'Pollution is high by our building too. Could it be the same source?', '还不好说，得看污染分布。', 'Hard to say. We’d need to see the pollution pattern.'],
  ],
  transit: [
    ['supportive', '我们楼有人这趟坐的是公共交通，祝一路顺利。', 'Someone in our building is taking transit. Hope the trip goes well.', '也祝路上的大家都顺利。', 'Safe travels to everyone out there.'],
    ['curious', '我们这栋有人正搭公共交通，大家会怎么选？', 'Someone in our building is taking transit. What would you pick?', '如果能直达，我也愿意坐。', 'I’d take transit too if it were direct.'],
  ],
};

// 交通问题的缓解频率高，轮换回访口吻。只评价原帖路段的复查结果，不声称自己再次经过。
const trafficUpdates: Line[] = [
  ['又翻到这条，看到那段路缓过来就好。', 'Back on this thread. Glad traffic has eased on that stretch.'],
  ['路况好些了，替要走这段的街坊高兴。', 'Glad the road is moving better for neighbors who take it.'],
  ['谢谢回来报信，原来那段路没那么堵了。', 'Thanks for the update. Good to hear that road is less congested.'],
  ['看到这段路通畅些了，希望下个高峰也能稳住。', 'Glad traffic is moving better there. Hope it holds through the next rush.'],
  ['还惦记着你说的堵点呢，路况有起色就好。', 'I’d been wondering about that bottleneck. Glad the road is clearing up.'],
  ['看了更新，这段路好走些了，大家也别赶太急。', 'The update says traffic is easing on that stretch. Take it easy out there.'],
  ['这段路缓下来了，出门的人可以松口气了。', 'People taking that road can breathe a little easier now that traffic has eased.'],
  ['回来看看路况，好消息呀，盼着能一直这么走。', 'Checking back on traffic. Good news! I hope the road stays this way.'],
];

const followUps: Record<string, Line> = {
  power: ['回来看看，知道你家来电就放心了。', 'Checking back. I’m glad your power is back.'],
  water: ['看到你家恢复供水，替你松了口气。', 'Relieved to hear you have water again.'],
  power_shortage: ['回来一看，全城供电缓过来了，希望能稳住。', 'Checking back. The city power supply looks better. Hope it holds.'],
  water_shortage: ['供水缺口小了些，回来给这条报个喜。', 'Good news on this thread. The city’s water shortfall is down.'],
  parking: ['回来看看，停车情况有改善，挺好。', 'Checking back. Good to see parking has improved.'],
  parking_local: ['看到你家附近停车压力小了，替你高兴。', 'Glad parking pressure near your home has eased.'],
  noise: ['看到你那儿安静些了，今晚睡个好觉呀。', 'Glad it’s quieter there. Sleep well tonight!'],
  pollution: ['回来看看，污染读数降了，希望稳住。', 'Checking back. Pollution is down. I hope it stays down.'],
  commute: ['通勤短些了，省下的时间留给自己吧。', 'A shorter commute! Enjoy the time you’ve gained.'],
  fire_active: ['回来看到明火已经没了，总算松口气。', 'Relieved to see the flames are out on this follow-up.'],
  services_low: ['看到你那栋的服务评分上来了，真好。', 'Glad the service score for your building is up.'],
  health: ['这一带有医疗覆盖了，替你高兴。', 'Glad healthcare now reaches your place.'],
  education: ['回来一看，你家也有教育覆盖了。', 'Good to see school coverage now reaches your home.'],
  fire: ['看到消防服务覆盖到你家，放心多了。', 'I’m relieved fire coverage now reaches your home.'],
  safety: ['看到你家有警务覆盖了，心里踏实些。', 'It’s reassuring to see police coverage reach your home.'],
};

function exchanges(post: CitizenPost): Exchange[] {
  const ordinary = discussions[post.topic];
  const variant = typeof post.variant === 'string' ? post.variant : '';
  if (variant.startsWith('weather_')) return [...(scenes[variant.replace(/_plain$/, '')] ?? []), ...ordinary];
  if (variant.startsWith('praise_') || variant === 'monthly_life') return scenes.praise;
  if (variant.startsWith('hospital_')) return scenes.hospital;
  if (variant === 'crash_handled' || variant === 'crash_cleared') return [...scenes[variant], ...ordinary];
  switch (variant) {
    case 'trips_car': case 'trips_transit': return scenes.transit;
    case 'school_open': case 'visit_school': return scenes.school;
    case 'shop_open': case 'visit_shop': return scenes.store;
    case 'visit_library': return [...scenes.library, ...ordinary];
    case 'visit_landmark': return [...scenes.landmark, ...ordinary];
    case 'monthly_pop': return [...scenes.monthly_pop, ...ordinary];
    case 'services_low': return [
      ['curious', '最希望先改善哪项服务？', 'Which service would you most like to improve?', '我想先看看哪项评分最低。', 'I’d check which one has the lowest score first.'],
      ['helpful', '把各项服务分开看看，找找哪里还差一点。', 'Let’s look at each service to see where help is needed.', '对，光看总分不容易看出来。', 'Right, the overall score only tells us so much.'],
      ['supportive', '希望下次看到的服务评分能高点。', 'I hope the service score is higher next time.', '是啊，也盼着办事更方便。', 'Yes, and easier access to services too.'],
    ];
  }
  if (Object.hasOwn(scenes, variant)) return scenes[variant];
  if ((post.mood === 'proud' || post.mood === 'happy') && !['leisure', 'housing', 'life'].includes(post.topic)) {
    return scenes.praise;
  }
  return ordinary;
}

function allowedEvidence(post: CitizenPost, evidence: Context['evidence']): Exchange[] {
  if (!evidence || !Object.hasOwn(evidenceLines, evidence)) return [];
  if (evidence === 'sameRoad') return post.topic === 'traffic' && !post.variant ? evidenceLines.sameRoad : [];
  if (evidence === 'transit') {
    return post.variant === 'journey' || post.variant === 'trips_transit' || post.variant === 'trips_car' ||
      post.topic === 'commute' || post.topic === 'traffic' ? evidenceLines.transit : [];
  }
  return evidence === post.topic && post.mood !== 'happy' && post.mood !== 'proud' ? evidenceLines[evidence] : [];
}

// 第三个人可以接着上一个人的话往下聊。没有合适的下句就让这一支对话自然结束。
const continuations = new Map<string, Line>([
  ['我也想知道，晚一点再看看车流。', ['最好挑同一段路，把两个时段放在一起比。', 'Compare the same stretch at both times.']],
  ['所以我想连着前后几个路口一起看。', ['还可以看看车都往哪个方向转。', 'We could also check where the cars are turning.']],
  ['晚走吧，早上我实在起不来。', ['哈哈，看来你也想多睡会儿。', 'Ha, sounds like you’d like a little more sleep too.']],
  ['哈哈，那条近道可就不近了。', ['那咱们还是各走各的吧。', 'Let’s each go our own way then.']],
  ['我选车站，停好车就能换乘。', ['那停车场和站台之间最好能挡雨。', 'A covered walk from the lot to the platform would be nice.']],
  ['那我得先买个大点的包。', ['买好了别忘了推荐给我。', 'Let me know if you find a good one.']],
  ['是啊，别让排队的车堵住路口。', ['把入口往路口外挪一些会不会好点？', 'Would moving the entrance farther from the junction help?']],
  ['好主意，手机有电才方便联系。', ['对，先留点电给家里报个平安。', 'Yes, save enough charge to check in with family.']],
  ['得等确切消息，先别猜时间了。', ['那我就等等看，有消息了再来。', 'I’ll check back when there’s news.']],
  ['最好把能接水的时段也一起说说。', ['还有具体的路口，方便大家找。', 'And the nearest junction, so people can find it.']],
  ['我分一半给早饭。', ['听你这么一说，我开始想吃煎饼了。', 'Now you’ve got me thinking about pancakes.']],
  ['那我先把夜间音量调低点。', ['午休那会儿能不能也调一下？', 'Could we turn it down at lunchtime too?']],
  ['好主意，这样更有城市的味道。', ['还可以在同一个位置拍张夜景对比。', 'Try a night shot from the same spot for comparison.']],
  ['钱包说记住这句话了。', ['看来出门前还得列张清单。', 'Better make a shopping list before heading out.']],
  ['那我还想再加一杯豆浆。', ['热的还是冰的？', 'Hot or iced?']],
  ['算我一个，挑个大家都方便的时间。', ['周末下午怎么样？', 'How about a weekend afternoon?']],
  ['美术课，想画张校园地图。', ['别忘了把操场也画上。', 'Don’t forget to draw the playground.']],
  ['先等确切消息吧，大家注意安全。', ['收到，等有了准信我再来看。', 'Understood. I’ll check back for a confirmed update.']],
]);

// 旧版的接话前缀不应使同一句话被当成新内容。
const core = (text: string) => text.replace(/^(?:谢谢你来聊。|我也说一句，|Thanks for chiming in\. |One more thought\. )/, '').trim();

const voices: Voice[] = ['helpful', 'curious', 'skeptical', 'supportive', 'humorous'];
const evidenceCards = Object.values(evidenceLines).flat();
const closingLines = new Set([...continuations.values()].map(([zh]) => zh));

export function composeComment(post: CitizenPost, context: Context): CommentText | undefined {
  const { parent, homeKey, seed, role, used } = context;
  if (!Object.hasOwn(discussions, post.topic)) return;
  const spoken = new Set<string>();
  for (const comment of parent ? [...used, parent] : used) {
    spoken.add(core(comment.text));
    spoken.add(core(comment.textEn));
  }
  const seen = (text: string, textEn: string) => spoken.has(core(text)) || spoken.has(core(textEn));
  const happy = post.mood === 'proud' || post.mood === 'happy';
  function line(voice: Voice, text: string, textEn: string): CommentText {
    const mood = role === 'followUp' || (happy && voice !== 'skeptical') ? 'happy' :
      post.emergency ? 'worried' : voice === 'skeptical' ? 'annoyed' :
      voice === 'supportive' && post.mood === 'worried' ? 'worried' : 'neutral';
    return { text, textEn, mood, voice };
  }
  if (role === 'followUp') {
    const topic = post.issue?.kind ?? post.variant ?? post.topic;
    if (topic === 'traffic') {
      const start = Math.floor(hash01(seed + ':traffic:' + homeKey) * trafficUpdates.length);
      for (let i = 0; i < trafficUpdates.length; i++) {
        const update = trafficUpdates[(start + i) % trafficUpdates.length];
        if (!seen(...update)) return line('supportive', ...update);
      }
    }
    const update = Object.hasOwn(followUps, topic) ? followUps[topic] : followUps[post.topic];
    if (update && !seen(...update)) return line('supportive', ...update);
    const thanks: Line = ['谢谢回来报个信，看到有改善就好。', 'Thanks for the update. Glad things have improved.'];
    return seen(...thanks) ? undefined : line('supportive', ...thanks);
  }

  const cards = exchanges(post);
  if (parent) {
    const previous = core(parent.text);
    if (closingLines.has(previous)) return;
    const next = continuations.get(previous);
    if (next && post.variant !== 'landmark_night') {
      return seen(...next) ? undefined : line(next[0].endsWith('？') ? 'curious' : 'supportive', ...next);
    }
    // 接话只引用已发表的内容，不要求这刻的线路或供给情况和上文一样。
    const available = [...cards, ...evidenceCards];
    const match = available.find(c => c[1] === previous);
    if (match) {
      if (seen(match[3], match[4])) return;
      return line(match[0] === 'curious' ? 'helpful' : 'supportive', match[3], match[4]);
    }
    if (available.some(c => c[3] === previous)) return;
  }

  const trait = personalityForTile(homeKey);
  const preferred = voices[Math.floor(hash01(homeKey + ':' + trait) * voices.length)];
  const affinity = favorsTopic(homeKey, post.topic);
  const evidence = allowedEvidence(post, context.evidence);
  let best: Exchange | undefined;
  let high = -1;
  for (const card of [...evidence, ...cards]) {
    const [voice, text, en] = card;
    if (seen(text, en) || (post.emergency && voice === 'humorous')) continue;
    const rank = hash01(seed + ':' + homeKey + ':' + text) + (voice === preferred ? 0.6 : 0) +
      (affinity && voice === 'helpful' ? 0.2 : 0) + (evidence.includes(card) ? 2 : 0);
    if (rank > high) { high = rank; best = card; }
  }
  if (!best) return;
  const [voice, zh, en] = best;
  if (!parent) return line(voice, zh, en);
  // 旧存档的原句可能已换版。保留对话语气，不猜测旧句提出了什么具体事实。
  if (role === 'author') return line(voice, '谢谢你来聊。' + zh, 'Thanks for chiming in. ' + en);
  return line(voice, '我也说一句，' + zh, 'One more thought. ' + en);
}
