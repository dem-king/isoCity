/**
 * 市民吐槽 · 文案层
 * 模板与发言人均确定性生成。全城指标只描述全城，定位点不推断为事故或案件现场。
 */
import type { CitizenCandidate, CitizenFeedView, CitizenPost } from '@/games/isocity/feedback/types';
import { siteTile } from '@/games/isocity/freeBuildings';
import { areaLabel, hash01, hashString, namedArea, personaForTile, stableTileKey, personalityForTile } from '@/games/isocity/feedback/names';

// 两种语言使用同一模板下标，保存时一起生成，切换语言不会改变事实或重新抽签。
const TEMPLATES: Record<string, [string, string][]> = {
  parking: [
    ['全城公共车位满足率才{rate}%，多建点停车场吧 #停车难', 'Only {rate}% of public parking demand is met. Could we add a few more spaces?'],
    ['全城公共车位还缺约{gap}个，停车真让人发愁 #停车难', 'We’re about {gap} public spaces short. Finding parking is such a headache.'],
    ['全城平均找车位得花{min}分钟，能省下来多好 #停车难', 'It takes {min} minutes on average to find a spot. I’d love that time back.'],
    ['全城停车需求只满足了{rate}%，大伙都停哪儿啊 #停车难', 'Only {rate}% of parking demand is met. Where’s everyone parking?'],
    ['公共车位缺口约{gap}个，@市长 想想办法吧 #停车难', 'We need about {gap} more public parking spaces. Any ideas, Mayor?'],
    ['平均要找{min}分钟车位，出门还是坐车吧 #停车难', 'An average of {min} minutes looking for a space? I might catch a bus instead.'],
  ],
  traffic: [
    ['{area}这段路好堵，车流是设计容量的{ratioPct}% #堵车', 'Traffic here in {area} is at {ratioPct}% of capacity. What a jam.'],
    ['经过{area}这段路得多留点时间了 #堵车', 'Leave extra time to get through {area}.'],
    ['想绕开{area}的堵点，有人知道怎么走吗 #堵车', 'Anyone know a way around this bottleneck in {area}?'],
    ['{area}这段路堵起来真让人头疼 #堵车', 'Getting through {area} is giving me a headache.'],
    ['希望{area}这段路能通畅些，@市长 看看吧 #堵车', 'Mayor, could you take a look at this stretch of road in {area}?'],
    ['看到{area}的路况，我想换条路了 #堵车', 'Seeing that jam in {area} makes me want to take another route.'],
  ],
  power: [
    ['家里没电了，啥时候能恢复啊 #停电', 'The power’s out at home. Any idea when it’ll be back?'],
    ['冰箱里的东西可别化了，快来电吧 #停电', 'Hope everything in the fridge holds up. Can we get the power back soon?'],
    ['住在{area}，我家这会儿没电，邻居们呢 #停电', 'No power at my place in {area}. How about the neighbors?'],
    ['手机还没充上电，家里就没电了 #停电', 'I was just about to charge my phone when the power went out.'],
    ['全城有{n}栋住人的楼缺电，我家就是其中一栋 #停电', 'My building is one of {n} occupied homes without power in the city.'],
    ['家里没电真不方便，盼着早点恢复 #停电', 'Everything is harder without power. Hope it comes back soon.'],
  ],
  water: [
    ['全城有{n}栋住人的楼缺水，我家也在里面 #停水', 'My place is one of {n} occupied homes without water in the city.'],
    ['家里没水了，这下可怎么洗澡 #停水', 'No water at home. How am I meant to shower?'],
    ['没水刷牙都成问题，什么时候来水 #停水', 'Can’t even brush my teeth. When will the water come back?'],
    ['做饭没水可不行，有人知道何时恢复吗 #停水', 'No water to cook with. Has anyone heard when it’ll be back?'],
    ['我家没水了，{area}的邻居们还好吗 #停水', 'No water here in {area}. Are the neighbors okay?'],
    ['没水用太不方便了，盼着早点恢复 #停水', 'Life without running water is hard. Hope it’s back soon.'],
  ],
  commute: [
    ['单程要{min}分钟，来回花在路上的时间可真不少 #通勤', 'It takes {min} minutes each way. That adds up.'],
    ['从{area}去上班约{min}分钟，该搬家还是换工作 #通勤', 'About {min} minutes to work from {area}. Move house or switch jobs?'],
    ['住在{area}，通勤约{min}分钟，想有条近路 #通勤', 'I live in {area} and commute for about {min} minutes. I need a shortcut.'],
    ['约{min}分钟的通勤路，谁懂啊 #通勤', 'Anyone else doing a {min}-minute commute?'],
    ['上班路上要花约{min}分钟，真想住近点 #通勤', 'About {min} minutes getting to work. I wish I lived closer.'],
    ['通勤约{min}分钟，能再缩短一点就好了 #通勤', 'I’d love to shave a few minutes off this {min}-minute commute.'],
  ],
  health: [
    ['{area}我家这边还没医疗覆盖，希望看病能方便些 #看病难', 'Our place in {area} is outside healthcare coverage. I wish seeing a doctor were easier.'],
    ['从家里去看病不方便，能改善一下吗 #看病难', 'It’s hard to get to a doctor from home. Could we improve that?'],
    ['医疗服务还没覆盖到我家，老人看病怎么办 #看病难', 'No healthcare coverage at home. How will older neighbors see a doctor?'],
    ['我家这块医疗覆盖是零，求个社区诊所 #看病难', 'Zero healthcare coverage at my place. Could we get a local clinic?'],
    ['住的地方还没有医疗服务覆盖，生病了可咋办 #看病难', 'What if I get sick? My home is outside healthcare coverage.'],
    ['盼着医疗服务早点覆盖到我家 #看病难', 'Hope medical services reach our neighborhood soon.'],
  ],
  education: [
    ['{area}我家这块还没教育覆盖，孩子上学怎么办 #上学难', 'No school coverage at our place in {area}. What about the kids?'],
    ['教育服务还没覆盖到我家，家长太难了 #上学难', 'School services don’t reach our home. It’s tough on parents.'],
    ['想让孩子就近上学，希望改善教育覆盖 #上学难', 'I’d love for kids to attend school nearby. Please improve coverage.'],
    ['我家这边的教育覆盖是零，真让人发愁 #上学难', 'Zero school coverage here. That worries me.'],
    ['求求了，优先给我们这边安排学校吧 #上学难', 'Please put our neighborhood on the list for a school.'],
    ['什么时候能让教育服务覆盖到我们家 #上学难', 'When will school services reach our home?'],
  ],
  safety: [
    ['{area}我家这边还是警务服务盲区 #治安', 'Our home in {area} is outside police coverage.'],
    ['我家治安覆盖是零，晚上出门有点担心 #治安', 'No police coverage where I live. I worry about going out at night.'],
    ['希望警务服务早点覆盖到我们家 #治安', 'I hope police services reach our place soon.'],
    ['警务服务还没覆盖到我住的地方，不太踏实 #治安', 'Police services don’t reach my home. I feel uneasy about it.'],
    ['住的地方缺警务覆盖，希望能建个派出所 #治安', 'No police coverage where I live. Could we get a station?'],
    ['希望巡逻时也能照顾到我家这片 #治安', 'I hope patrols can reach our street too.'],
  ],
  fire: [
    ['消防服务还没覆盖到我家，有点担心 #消防', 'My home has no fire service coverage. A bit worrying.'],
    ['{area}我家这块是消防盲区，能补个消防站吗 #消防', 'No fire coverage at my place in {area}. Could we get a station?'],
    ['我家这边消防覆盖是零，真让人捏把汗 #消防', 'Fire coverage is zero at my place. It makes me nervous.'],
    ['万一起火怎么办，希望补上消防覆盖 #消防', 'What happens if there’s a fire? Please extend coverage here.'],
    ['盼着消防服务能早日覆盖到我家 #消防', 'I hope the fire service can reach our home soon.'],
    ['住的地方缺消防保障，@市长 能看看吗 #消防', 'Mayor, could you look into fire protection where I live?'],
  ],
  noise: [
    ['家里噪声指数都{n}了，想安静一会儿 #好吵', 'The noise index here is {n}. I’d love a little quiet.'],
    ['住在{area}，家里这边真的很吵 #好吵', 'It’s so loud at my place in {area}.'],
    ['家里这么吵，休息都难 #好吵', 'How can I rest with all this noise at home?'],
    ['噪声指数{n}，能不能想想办法 #好吵', 'The noise index is {n}. Could we do something about it?'],
    ['家里这边太吵了，窗户都不想开 #好吵', 'It’s so noisy I don’t want to open the windows.'],
    ['噪声指数{n}，希望能降下来 #好吵', 'Noise is at {n}. I hope it comes down soon.'],
  ],
  pollution: [
    ['{area}我家这块污染有点重，想呼吸新鲜空气 #空气差', 'Pollution is high near my place in {area}. I miss fresh air.'],
    ['我家附近污染指数都{n}了，真让人发愁 #空气差', 'The pollution index around my home is {n}. That’s worrying.'],
    ['住的地方污染有点重，想搬家了 #空气差', 'It’s polluted enough here that I’m thinking of moving.'],
    ['我家这边的环境该改善一下了 #空气差', 'I’d love to see a cleaner neighborhood.'],
    ['污染指数{n}，@市长 能帮忙看看吗 #空气差', 'Mayor, could you take a look? Pollution is at {n}.'],
    ['希望家附近的污染能少点，能放心开窗就好了 #空气差', 'I wish it were clean enough to open the windows without worrying.'],
  ],
  accident: [
    ['全城本月交通事故指数已到{n}，出行小心 #交通事故', 'The city’s traffic incident index is at {n} this month. Travel safely.'],
    ['看了这个月的事故数据，提醒大家慢点开 #交通事故', 'Looking at this month’s accident figures, please take it slowly.'],
    ['全城本月有交通事故，大家出门多留神 #交通事故', 'There have been crashes in town this month. Take care out there.'],
    ['开车请互相礼让，盼着交通事故少一点 #交通事故', 'Give each other room. I’d love to see fewer crashes.'],
    ['出门在外安全第一，本月事故指数{n}了 #交通事故', 'Safety first. This month’s accident index is at {n}.'],
    ['希望市里多关注道路安全，少些交通事故 #交通事故', 'I hope the city makes road safety a priority so we see fewer crashes.'],
  ],
  life: [
    ['住在{area}真不错，我们这栋满意度有{score}分 #宜居', 'I like living in {area}. Our building scores {score} for satisfaction.'],
    ['喜欢现在住的地方，住着挺舒心 #宜居', 'I’m happy where I live. It feels like home.'],
    ['我们这栋满意度有{score}分，我也挺喜欢这儿 #宜居', 'Our building scores {score} for satisfaction. I like it here too.'],
    ['住在{area}挺自在，舍不得搬走 #宜居', 'I’m so comfortable here in {area} I wouldn’t want to leave.'],
    ['城市住着挺舒服的，给市长点个赞 #宜居', 'I like living in this city. Thanks, Mayor!'],
    ['这里住着挺合心意，邻居们觉得呢 #宜居', 'I like it here. What do the neighbors think?'],
  ],
  leisure: [
    ['家附近有个公园，周末想去放风筝 #家门口的公园', 'There’s a park near home. I might take a kite this weekend.'],
    ['{area}的公园离家不远，晚饭后去散散步 #家门口的公园', 'The park in {area} is close. Perfect for an after-dinner stroll.'],
    ['有个离家近的公园真好 #家门口的公园', 'It’s lovely having a park close to home.'],
    ['想找地方走走，正好家附近就有公园 #家门口的公园', 'I feel like a walk. Good thing there’s a park nearby.'],
    ['周末就去家附近的公园吧 #家门口的公园', 'I think I’ll head to the neighborhood park this weekend.'],
    ['附近有公园，想约邻居一起去走走 #家门口的公园', 'Anyone up for a walk in the park near home?'],
  ],
  power_shortage: [
    ['全城供电只能满足约{pct}%的需求，盼着早日补足 #供电不足', 'The city can meet about {pct}% of electricity demand. Hope supply catches up.'],
    ['电力供需比约{pct}%，担心用电紧张 #供电不足', 'Power supply is about {pct}% of demand. I’m worried about shortages.'],
    ['全城供电有缺口，大家一起省点电吧 #供电不足', 'There’s a citywide power shortfall. Let’s all save a little electricity.'],
  ],
  water_shortage: [
    ['全城供水只能满足约{pct}%的需求，希望能补足 #供水不足', 'The city can meet about {pct}% of water demand. Hope supply catches up.'],
    ['供水供需比约{pct}%，担心用水紧张 #供水不足', 'Water supply is about {pct}% of demand. That worries me.'],
    ['全城供水有缺口，大家一起节约用水吧 #供水不足', 'Water is in short supply across the city. Let’s conserve it.'],
  ],
  parking_ratio: [
    ['全城公共车位满足率约{rate}%，停车有点难 #停车难', 'About {rate}% of citywide parking demand is met. It’s hard to park.'],
    ['全城停车需求只满足了约{rate}%，希望能改善 #停车难', 'The city meets just {rate}% of parking demand. I hope that improves.'],
    ['全城公共车位满足率才{rate}%，能补些车位吗 #停车难', 'Just {rate}% of public parking needs are met. Can we add spaces?'],
  ],
  parking_local: [
    ['我家这边找车位难，附近能多些车位吗 #停车难', 'Parking is hard near my place. Could we get a few more spaces?'],
    ['{area}我家这块停车压力有点大 #停车难', 'There’s a lot of pressure on parking in my part of {area}.'],
    ['家附近车位紧张，大家都停哪儿啊 #停车难', 'Spaces are scarce nearby. Where’s everyone parking?'],
  ],
  services_low: [
    ['我们这栋公共服务评分才{score}分，想多点配套 #公共服务', 'Public services score just {score} for our building. We could use more amenities.'],
    ['这边公共服务评分只有{score}分，盼着能改善 #公共服务', 'Local public services score only {score}. I hope that improves.'],
    ['公共服务评分{score}分，住在这儿还想要更多便利 #公共服务', 'Public services score {score}. I’d love more amenities around here.'],
  ],
  hospital_open: [
    ['{area}有座医院，给这项建设点个赞 #医疗设施', 'Glad to see a hospital in {area}.'],
    ['看到{area}有座医院，心里踏实些 #医疗设施', 'It’s reassuring to see a hospital in {area}.'],
    ['{area}有医院，盼着看病更方便 #医疗设施', 'There’s a hospital in {area}. I hope it makes seeing a doctor easier.'],
  ],
  hospital_new: [
    ['{area}新医院刚建成，希望看病更方便 #医院落成', 'The new hospital in {area} is finished. I hope seeing a doctor gets easier.'],
    ['新医院落成啦，给{area}点个赞 #医院落成', 'The new hospital is complete. Good news for {area}!'],
    ['{area}的医院终于竣工了，真高兴 #医院落成', 'They’ve finished the hospital in {area}. So happy to see it.'],
  ],
  park_new: [
    ['{area}的新公园刚建成，周末想去转转 #新公园', 'The new park in {area} is ready. Might go this weekend.'],
    ['听说{area}新公园竣工了，想去看看 #新公园', 'I hear the new park in {area} is finished. I’d like to see it.'],
    ['新公园落成啦，给{area}点个赞 #新公园', 'A new park is ready in {area}. Nice!'],
  ],
  recreation: [
    ['{area}有个休闲去处，周末去看看吧 #休闲好去处', 'There’s a recreation spot in {area}. Let’s check it out this weekend.'],
    ['有空想去{area}的休闲设施转转 #休闲好去处', 'I’d like to check out the recreation facilities in {area} sometime.'],
    ['{area}有休闲设施，周末知道去哪儿了 #休闲好去处', 'There’s a place for a day out in {area}. That’s my weekend sorted.'],
  ],
  weather_heatwave: [
    ['热浪来了，全城平均通勤约{min}分钟，带好水啊 #热浪', 'Heat wave alert. The average commute is about {min} minutes. Take water!'],
    ['这么热，平均约{min}分钟的通勤路可不好熬 #热浪', 'An average commute of {min} minutes is rough in this heat.'],
    ['全城平均通勤约{min}分钟，上班路上注意防暑 #热浪', 'The city’s average commute is about {min} minutes. Keep cool on the way.'],
  ],
  weather_heatwave_plain: [
    ['这天气热得像蒸笼，出门五分钟就一身汗 #热浪', 'I’m sweating after five minutes outside. It feels like a sauna.'],
    ['气温这么高，晚上怕是睡不好了 #热浪', 'It’s so hot I’m worried I won’t sleep well.'],
    ['热浪来了，大家注意防暑 #热浪', 'Heat wave! Stay cool, everyone.'],
    ['{area}热得我不想出门 #热浪', 'It’s too hot to go out in {area}.'],
  ],
  weather_storm: [
    ['暴雨天全城平均通勤约{min}分钟，路上小心 #暴雨', 'It’s pouring. The average commute is around {min} minutes. Take care.'],
    ['全城平均通勤约{min}分钟，这么大的雨别忘带伞 #暴雨', 'The city’s average commute is about {min} minutes. Don’t forget your umbrella.'],
    ['暴雨赶上平均约{min}分钟的通勤路，真不容易 #暴雨', 'An average commute of {min} minutes is tough in this downpour.'],
  ],
  weather_storm_plain: [
    ['雨这么大，出门小心脚下 #暴雨', 'It’s really coming down. Watch your step.'],
    ['暴雨天出门记得带伞 #暴雨', 'Take an umbrella if you head out in this storm.'],
    ['雨下得好大，真不想出门 #暴雨', 'It’s pouring. I don’t want to go outside.'],
    ['这场暴雨什么时候能停啊 #暴雨', 'When will this storm let up?'],
  ],
  weather_snow: [
    ['下雪天全城平均通勤约{min}分钟，一路当心 #下雪', 'Snow today. The average commute is about {min} minutes. Take care.'],
    ['全城平均通勤约{min}分钟，雪天出门多穿点 #下雪', 'The city’s average commute is about {min} minutes. Dress warmly in the snow.'],
    ['雪天平均约{min}分钟的通勤路，大家注意保暖 #下雪', 'Stay warm on the way. The average commute in this snow is about {min} minutes.'],
  ],
  weather_snow_plain: [
    ['雪下到{area}了，大家慢点走 #下雪', 'Snow in {area}! Take it slowly out there.'],
    ['下雪了，孩子开心，上班族发愁 #下雪', 'Snow makes kids happy and commuters nervous.'],
    ['窗外飘雪了，大家注意保暖 #下雪', 'Snow outside. Stay warm!'],
    ['下雪啦，想出去堆雪人 #下雪', 'It’s snowing. I want to build a snowman.'],
  ],
  jobs_shortage: [
    ['全城每百人约有{pct}个岗位，希望多些机会 #找工作', 'Around {pct} jobs per hundred residents. I’d love more opportunities.'],
    ['全城人口比岗位多{n}，找工作怕是不容易 #找工作', 'There are {n} more residents than jobs. Finding work looks tough.'],
    ['{area}想在本地找工作，盼岗位再多些 #找工作', 'I’d love to find work locally in {area}. Here’s hoping for more jobs.'],
    ['全城每百人约有{pct}个岗位，大家求职还顺利吗 #找工作', 'About {pct} jobs per hundred residents. How’s the job hunt going?'],
    ['希望多引进些企业，多些本地工作机会 #找工作', 'I hope we can attract more businesses and local jobs.'],
    ['全城岗位还不到人口的一半，@市长 想想办法吧 #找工作', 'Fewer than half as many jobs as people. Any ideas, Mayor?'],
  ],
  jobs_booming: [
    ['全城岗位比人口还多，企业招人容易吗 #招工难', 'There are more jobs than people. How’s hiring going?'],
    ['全城岗位那么多，欢迎来我们这儿找工作 #招工难', 'So many jobs in town. Come work here!'],
    ['全城岗位数比人口多{n}，招人得多费心了 #招工难', 'There are {n} more jobs than residents. Hiring might take some effort.'],
    ['岗位比人口多出{n}个，哪儿能多找些人来 #招工难', 'Jobs outnumber residents by {n}. Where can we find more people?'],
    ['全城岗位数远超人口，企业得想想怎么吸引人 #招工难', 'Jobs far outnumber residents. Businesses will have to attract new people.'],
  ],
  crime_recent: [
    ['全城本月已有{n}起案子，晚上出门有点担心 #治安', 'There have been {n} cases citywide this month. I worry about going out at night.'],
    ['听说全城这个月发生了{n}起案件，大家多留意 #治安', 'I heard about {n} cases across the city this month. Stay alert.'],
    ['全城本月{n}起案子，这治安真让人担心 #治安', 'There have been {n} cases citywide this month. I’m worried about safety.'],
    ['本月全城有{n}起案件，盼着平安些 #治安', 'This month there have been {n} cases across the city. I hope things calm down.'],
    ['看了全城本月的案件数据，希望多些巡逻 #治安', 'After seeing the city’s figures this month I’d like more patrols.'],
  ],
  trips_car: [
    ['现在约{pct}%的出行靠开车，担心路上会堵 #堵车', 'About {pct}% of trips are by car right now. I worry about congestion.'],
    ['眼下自驾出行占约{pct}%，希望多些出行选择 #堵车', 'Cars account for about {pct}% of trips. I’d love more ways to get around.'],
    ['眼下约{pct}%的出行靠开车，想多些公交线路 #堵车', 'About {pct}% of trips are by car. Could we get more bus routes?'],
    ['当前自驾占出行人次约{pct}%，路上压力不小吧 #堵车', 'About {pct}% of trips are by car. That must put pressure on the roads.'],
    ['现在自驾出行占约{pct}%，公交能再方便点吗 #堵车', 'About {pct}% of trips are by car. Could we make transit easier?'],
  ],
  trips_transit: [
    ['当前约{pct}%的出行靠公共交通，挺好 #绿色出行', 'About {pct}% of trips are on public transit. Nice!'],
    ['公共交通占当前出行人次的约{pct}%，点个赞 #绿色出行', 'Public transit accounts for about {pct}% of trips. Thumbs up.'],
    ['眼下约{pct}%的出行靠公共交通，我也想试试 #绿色出行', 'About {pct}% of trips are on public transit. I’d like to try it too.'],
    ['公共交通出行占了约{pct}%，少开车真好 #绿色出行', 'Public transit accounts for about {pct}% of trips. Good to see less driving.'],
    ['现在约{pct}%的出行靠公共交通，继续加油 #绿色出行', 'About {pct}% of trips are on public transit. Keep it up!'],
  ],
  trips_active: [
    ['步行和骑车占当前出行人次约{pct}%，挺好 #慢行城市', 'Walking and biking make up about {pct}% of trips. Nice!'],
    ['眼下约{pct}%的出行靠走路或骑车，真不错 #慢行城市', 'About {pct}% of trips are on foot or by bike. Great!'],
    ['现在步行加骑车占约{pct}%，我也想动起来 #慢行城市', 'Walking and biking make up about {pct}% of trips. I feel like getting moving too.'],
    ['步行和骑车占眼下出行的约{pct}%，给慢行点个赞 #慢行城市', 'About {pct}% of trips are on foot or by bike. Thumbs up!'],
    ['现在慢行出行占了约{pct}%，希望多些步道 #慢行城市', 'About {pct}% of trips are on foot or by bike. I’d love more paths.'],
  ],
  monthly_commute: [
    ['上月平均通勤比前一个月多了约{diff}分钟 #通勤', 'The average commute rose by about {diff} minutes last month.'],
    ['上个月平均通勤涨了约{diff}分钟，打工人太难了 #通勤', 'The average commute grew by about {diff} minutes last month. Tough on workers.'],
    ['上月平均通勤比前一个月多约{diff}分钟，希望路能好走点 #通勤', 'Last month’s average commute rose by about {diff} minutes. I hope travel gets easier.'],
    ['上月平均通勤多了约{diff}分钟，盼着能短些 #通勤', 'The average commute rose by about {diff} minutes last month. I hope it gets shorter.'],
  ],
  monthly_life: [
    ['上个月满意度比前一个月高了{delta}分，日子有盼头 #月底盘点', 'Satisfaction rose by {delta} points last month. Things are looking up!'],
    ['上月居民满意度涨了{delta}分，看来努力没白费 #月底盘点', 'Satisfaction rose by {delta} points last month. Looks like the work paid off.'],
    ['上个月满意度提升{delta}分，继续加油 #月底盘点', 'Satisfaction rose by {delta} points last month. Keep it up!'],
  ],
  monthly_pop: [
    ['上个月搬来了{n}位新邻居，城里更热闹了 #新邻居', 'We gained {n} new neighbors last month. The city feels livelier.'],
    ['上月有{n}位市民迁入，欢迎大家 #新邻居', 'Welcome to the {n} people who moved here last month.'],
    ['上个月迁入{n}位新邻居，欢迎安家 #新邻居', 'Last month {n} new neighbors moved in. Welcome home!'],
  ],
  monthly_out: [
    ['上个月搬走了{n}位邻居，有点舍不得 #舍不得', 'We said goodbye to {n} neighbors last month. I’ll miss them.'],
    ['上个月有{n}位市民迁出，希望大家都好 #舍不得', 'Last month {n} people moved away. Wishing them well.'],
  ],
  new_shop: [
    ['{area}商业项目开工了，希望以后买东西更方便 #商业项目开工', 'Construction started on a commercial project in {area}. Hope shopping gets easier.'],
    ['{area}有新商业项目动工了，期待开业 #商业项目开工', 'A commercial project broke ground in {area}. Looking forward to opening day.'],
    ['看到{area}有商业项目开工，盼着早日完工 #商业项目开工', 'I saw a commercial project get underway in {area}. Can’t wait to see it finished.'],
    ['商业项目动工了，希望早点开业 #商业项目开工', 'A commercial project broke ground. I hope it opens soon.'],
    ['{area}的商业项目开工了，会是什么样呢 #商业项目开工', 'A commercial project is underway in {area}. Wonder what it’ll look like.'],
  ],
  new_home: [
    ['新楼盘开工了，以后又能认识新邻居 #新盘开工', 'Work has started on new homes. Looking forward to new neighbors.'],
    ['{area}那边开始盖新住宅了 #新盘开工', 'They’ve started building homes in {area}.'],
    ['新住宅动工了，希望建得漂亮点 #新盘开工', 'New homes are under construction. I hope they turn out well.'],
    ['听说{area}要盖新楼了，以后房价会涨吗 #新盘开工', 'New homes in {area}. Will that affect prices?'],
    ['新盘动工了，期待交房的那一天 #新盘开工', 'Construction has started. Looking forward to move-in day.'],
  ],
  new_factory: [
    ['{area}工业项目开工了，希望别太吵 #新厂开工', 'An industrial project is underway in {area}. Hope it’s not too noisy.'],
    ['听说{area}有工业项目动工，希望能多些岗位 #新厂开工', 'An industrial project broke ground in {area}. I hope it brings jobs.'],
    ['工业项目开工了，招工启事会不会很快就来 #新厂开工', 'Work has started on the industrial project. Will they be hiring soon?'],
    ['{area}的工业项目开工了，环境会不会变差 #新厂开工', 'An industrial project is underway in {area}. Will it affect the environment?'],
  ],
  praise_health: [
    ['全城健康评分有{score}分，给医护人员点个赞 #医疗', 'The city’s health score is {score}. Thanks to our healthcare workers!'],
    ['全城健康评分达到{score}分，真高兴 #医疗', 'A city health score of {score}. Glad to see it.'],
    ['看到全城健康评分{score}分，心里踏实些 #医疗', 'The city’s health score of {score} is reassuring.'],
    ['全城健康评分{score}分，希望保持下去 #医疗', 'The city’s health score is {score}. I hope it stays there.'],
    ['全城健康拿了{score}分，继续加油 #医疗', 'The city scored {score} for health. Keep it up!'],
  ],
  praise_education: [
    ['全城教育评分有{score}分，给老师们点赞 #教育', 'The city scored {score} in education. Thanks, teachers!'],
    ['全城教育拿到{score}分，挺让人高兴 #教育', 'The city scored {score} for education. Great to see.'],
    ['全城教育评分{score}分，盼着孩子们学得开心 #教育', 'The city’s education score is {score}. I hope kids enjoy learning here.'],
    ['教育评分{score}分，给这座城一个赞 #教育', 'An education score of {score}. Well done to our city!'],
    ['全城教育评分{score}分，继续加油 #教育', 'The city’s education score is {score}. Keep it up!'],
  ],
  praise_safety: [
    ['全城安全评分有{score}分，真让人高兴 #平安城市', 'Our city scored {score} for safety. Great news!'],
    ['全城安全拿到{score}分，继续加油 #平安城市', 'Our city scored {score} for safety. Keep it up!'],
    ['看到全城安全评分{score}分，心里踏实些 #平安城市', 'Our city’s safety score of {score} is reassuring.'],
    ['全城安全评分{score}分，希望一直保持 #平安城市', 'A city safety score of {score}. I hope we keep it up.'],
  ],
  praise_environment: [
    ['全城环境评分{score}分，真不错 #好环境', 'The city’s environment score is {score}. Nice!'],
    ['全城环境拿到{score}分，一起守住好环境 #好环境', 'Our city scored {score} for the environment. Let’s protect it.'],
    ['全城环境评分有{score}分，住着真高兴 #好环境', 'An environment score of {score} for the city. Glad to live here.'],
    ['看到全城环境评分{score}分，给大家点个赞 #好环境', 'The city’s environment score is {score}. Well done, everyone!'],
  ],
  fire_active: [
    ['{area}有楼着火了，路过的街坊给消防车让个道 #火情', 'A building is on fire in {area}. Please make room for fire trucks.'],
    ['{area}还有明火，经过附近请注意安全 #火情', 'There are still flames in {area}. Take care passing nearby.'],
    ['{area}有火情，大家先别往现场挤 #火情', 'There’s a fire in {area}. Please stay clear.'],
  ],
  crash_handled: [
    ['{area}的事故已经处置了，谢谢救护人员 #事故处置', 'The crash in {area} has been handled. Thanks to the ambulance crew.'],
    ['{area}有起事故刚处置完，回家路上慢些 #事故处置', 'Crews dealt with a crash in {area}. Take care on the way home.'],
  ],
  crash_cleared: [
    ['{area}的事故现场已撤除，经过时还是慢点好 #事故撤离', 'The crash scene in {area} has cleared. Please take it slowly.'],
    ['听说{area}那起事故已经撤场，大家注意安全 #事故撤离', 'I hear the crash scene in {area} is clear. Stay safe.'],
  ],
  crime_resolved: [
    ['{area}有起案子破了，给出警的警员点个赞 #案件破获', 'A case in {area} has been solved. Thanks to the officers who responded.'],
    ['听说{area}的案子破了，心里踏实些 #案件破获', 'It’s reassuring to hear that a case in {area} has been solved.'],
  ],
  crime_escaped: [
    ['{area}有起案件的嫌疑人逃脱了，街坊们多留意 #治安提醒', 'A suspect in a case in {area} got away. Please stay alert.'],
    ['听说{area}有嫌疑人逃脱，盼着早点破案 #治安提醒', 'I hear a suspect got away in {area}. I hope they solve the case soon.'],
  ],
  journey: [
    ['我们楼有人{mode}{purpose}了，路上顺利呀 #街坊出行', 'Someone in our building is heading {purposeEn} {modeEn}. Safe travels!'],
    ['刚有邻居{mode}{purpose}，这一路到{area}呢 #街坊出行', 'A neighbor just set off {purposeEn} {modeEn}, headed for {area}.'],
    ['我们这栋有人{mode}{purpose}，大家今天怎么走 #街坊出行', 'Someone in our building is going {purposeEn} {modeEn}. How are you getting around today?'],
  ],
  school_open: [
    ['{area}的学校建好了，真想看看新校园 #校园落成', 'The school in {area} is finished. I’d love to see the new campus.'],
    ['新校园落成啦，盼着{area}的孩子上学方便些 #校园落成', 'The campus is ready. I hope that makes school trips easier in {area}.'],
  ],
  visit_school: [
    ['经过{area}的学校，想起自己背书包的日子 #校园', 'The school in {area} reminds me of my own school days.'],
    ['{area}有学校，放学时路过记得慢点 #校园', 'There’s a school in {area}. Please slow down around dismissal time.'],
    ['好奇{area}的学校都有什么课外活动 #校园', 'I wonder what clubs the school in {area} has.'],
  ],
  shop_open: [
    ['{area}新店开张了，想去逛逛 #新店开张', 'A shop just opened in {area}. I’d like to have a look.'],
    ['{area}有新店了，有谁已经逛过了吗 #新店开张', 'There’s a new shop in {area}. Has anyone visited yet?'],
  ],
  visit_shop: [
    ['打算去{area}逛店，街坊们有什么推荐 #逛街', 'Thinking of shopping in {area}. Any recommendations?'],
    ['想约朋友去{area}逛逛，顺便买点东西 #逛街', 'I’d love to go shopping with friends in {area}.'],
  ],
  visit_library: [
    ['想去{area}的图书馆找本书，最近大家都在读啥 #去读书', 'I’d like a book from the library in {area}. What’s everyone reading?'],
    ['周末想在{area}的图书馆安静读会儿书 #去读书', 'I’d love a quiet weekend read at the library in {area}.'],
  ],
  visit_landmark: [
    ['想去{landmark}附近走走，带上相机拍几张 #城市地标', 'I’d like to take a walk near the landmark in {area} and bring my camera.'],
    ['朋友来玩，想带他们去看看{landmark} #城市地标', 'When friends visit I’d love to show them the landmark in {area}.'],
    ['想画张城市明信片，就从{landmark}开始吧 #城市地标', 'I want to draw a city postcard. I’ll start with the landmark in {area}.'],
  ],
  landmark_night: [
    ['夜里想拍一张{landmark}，站在哪儿取景好呀 #城市夜景', 'I’d love a night photo of the landmark in {area}. Where’s a good spot?'],
    ['这么晚了，还有人想看{landmark}附近的夜景吗 #城市夜景', 'Anyone still up for a night view near the landmark in {area}?'],
  ],
};

const DISTRICT_EN: Record<string, string> = {
  市中心: 'the city center', 城东: 'the east', 城西: 'the west', 城北: 'the north', 城南: 'the south',
  城东北: 'the northeast', 城西北: 'the northwest', 城东南: 'the southeast', 城西南: 'the southwest',
};

function fill(text: string, params: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (whole, key: string) => (key in params ? String(params[key]) : whole));
}

export function composePost(view: CitizenFeedView, tick: number, cand: CitizenCandidate): CitizenPost {
  const templates = TEMPLATES[cand.variant ?? cand.topic] ?? TEMPLATES[cand.topic];
  const seed = `${cand.key}:${tick}`;
  const homeKey = stableTileKey(cand.home.x, cand.home.y, view.citizenGridOffset);
  const preference = personalityForTile(homeKey, true);
  const index = Math.floor(hash01(`${preference}:${seed}`) * templates.length);
  const [template, english] = templates[index];
  const named = namedArea(view, cand.locate);
  const district = named || areaLabel(cand.locate.x, cand.locate.y, view.gridSize);
  const road = cand.roadLevel !== undefined || cand.variant?.startsWith('crash_');
  const useStreet = road && cand.placeName && Array.from(cand.placeName).length <= 12;
  const area = useStreet ? cand.placeName! : district;
  const areaEn = useStreet || named ? area : DISTRICT_EN[district];
  const params = {
    area, landmark: cand.placeName || `${district}的地标`,
    ...cand.params,
  };
  const id = `${tick}:${cand.key}`;
  const { x, y } = cand.home;
  const homeTile = siteTile(view.grid, x, y);
  const persona = personaForTile(homeKey, homeTile?.building?.level ?? 1);

  // 以受影响人口和严重程度估计互动规模，最多为全城常住人口。
  const population = Math.max(1, view.stats?.population ?? 0, homeTile?.building?.population ?? 0);
  const reach = Math.min(population, Number(cand.params.affected ?? population));
  const participation = 0.2 + hash01(`likes:${seed}`) * 0.2;
  const likes = Math.max(1, Math.round(reach * participation * Math.min(1, cand.weight / 100) * (cand.priority / 3)));

  return {
    id,
    tick,
    author: { name: persona.name, job: persona.job, home: { x, y } },
    mood: cand.mood,
    topic: cand.topic,
    text: fill(template, params),
    textEn: fill(english, { ...params, area: areaEn }),
    emergency: cand.emergency || undefined,
    placeName: cand.placeName,
    scope: cand.scope ?? 'site',
    roadLevel: cand.roadLevel,
    templateId: hashString(template).toString(36),
    variant: cand.variant,
    hashtag: cand.hashtag,
    likes,
    locate: cand.scope === 'city' ? undefined : { x: cand.locate.x, y: cand.locate.y },
    priority: cand.priority,
  };
}
