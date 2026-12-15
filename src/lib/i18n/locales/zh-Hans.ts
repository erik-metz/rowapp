/** Simplified Chinese. */
import type { CoachTexts, IssueKey, Phrases } from '../../coach/phrases';
import type { Intensity, SegName, Segment } from '../../training/plan';
import type { MetroMode } from '../../audio/metronome';
import type { OpponentLines } from '../../training/opponent';
import type { Messages } from './en';

const segName: Record<SegName, string> = {
  warm: '热身', base: '匀速划', build: '渐加速', sprint: '冲刺', work: '强度段', rest: '恢复', cool: '放松', step: '阶段',
};

const issues: CoachTexts['issues'] = {
  startSlow: { short: '更早发力', text: '<b>起桨犹豫：</b>力量来得太晚。不用拉得更狠，只要更早发同样的力：握住把手后立刻蹬腿，不要慢慢起势。',
    say: ['不是更用力，而是更早。入水一刻就蹬腿。', '同样的力量，从一桨的开头就用上。'] },
  latePeak: { short: '腿更早发力', text: '<b>力量峰值出现太晚：</b>用腿更早、更爆发地蹬，而不是先用背去拉。',
    say: ['腿更早蹬。一桨从腿开始，不是从背开始。', '开头多用腿，手臂保持伸直。'] },
  earlyDrop: { short: '蹬腿后保持压力', text: '<b>蹬腿后力量下降：</b>更早打开上身，保持压力，直到手臂接上。',
    say: ['蹬完腿，打开上身，保持压力。', '腿伸直后别松劲。上身后倒，继续拉。'] },
  dip: { short: '腿到背流畅衔接', text: '<b>中段有凹陷：</b>从腿到上身的衔接不流畅。在腿还在蹬的时候就打开上身。',
    say: ['衔接要流畅。腿还在蹬时就打开上身。', '腿和上身之间不要停顿，一气呵成。'] },
  abruptEnd: { short: '手臂拉到底', text: '<b>力量戛然而止：</b>主动把手臂拉到身体，而不是把一桨截断。',
    say: ['最后把手臂一直拉到腹部。', '把这一桨拉完整，手拉到身体。'] },
  jagged: { short: '均匀用力', text: '<b>曲线不平稳：</b>均匀、可控地加力，不要猛拽。',
    say: ['均匀地拉，不要猛拽。'] },
  rushed: { short: '回桨更从容', text: '<b>回桨太快：</b>回桨的时间应该大约是拉桨的两倍。先推手，再前倾上身，最后屈腿。',
    say: ['回桨慢一点。先手，再上身，最后腿。', '回桨多花点时间。先把手推出去，再慢慢滑向前。'] },
  armsEarly: { short: '手臂保持伸直', text: '<b>手臂拉得太早：</b>开头几乎没有力量传出去。保持手臂伸直，直到腿几乎蹬直。',
    say: ['手臂伸直，等腿蹬直了，再用手臂拉。'] },
};

const friendly: Phrases = {
  ready: () => '训练准备好了。第一桨开始计时。',
  go: (s: Segment) => `开始吧。${segName[s.name]}。`,
  seg: (s: Segment) => s.kind === 'warm' ? `热身。轻松划，桨频${s.spm}，大约${s.watt}瓦。` : s.kind === 'step' ? (s.n === 1 ? `测试开始。第1阶段。${s.watt}瓦。每分钟会加一点。` : `第${s.n}阶段。${s.watt}瓦。`)
    : `${segName[s.kind]}。桨频${s.spm}。功率${s.watt}瓦。`,
  testLow: (s: Segment) => [`坚持住！${s.watt}瓦。先别放弃。`, `顶住！腿用力蹬。${s.watt}瓦。`],
  testEnd: (w: number) => `测试结束。你的最大功率：${w}瓦。现在轻松划几分钟。`,
  sprintSoon: (s: Segment) => `5秒后冲刺。桨频${s.spm}。功率${s.watt}瓦。`,
  sprintDone: () => '冲刺完成。干得好。',
  sprintMiss: () => '冲刺结束。下次再多加点力。',
  finish: () => '完成了！训练很棒。',
  aborted: () => '训练结束。',
  pLow: (s: Segment) => [`再加点力。目标${s.watt}瓦。`, `腿再用力蹬。${s.watt}瓦。`],
  sLow: (s: Segment) => [`桨频提到${s.spm}。`, `回桨稍微快一点。桨频${s.spm}。`],
  sHigh: (s: Segment) => [`放稳。桨频${s.spm}。让船多滑一会儿。`, `少划几桨，每桨更有力。桨频${s.spm}。`],
  pHigh: (s: Segment) => [`稍微放松点。${s.watt}瓦就够了。`],
  issue: (k: IssueKey) => issues[k].say,
  good: () => ['这一桨很干净，继续保持。', '曲线很好，就这样。', '节奏很好，保持住。'],
  test: () => '5秒后冲刺。桨频27。功率81瓦。腿更早蹬。',
};

const drillIssues: Partial<Record<IssueKey, string[]>> = {
  startSlow: ['不是更狠，是更早！入水就蹬腿，马上！', '一样的力，立刻用上！别慢慢起势！'],
  latePeak: ['腿更早！一桨从腿开始，不是从背！', '先用腿！还要我说几遍？'],
  earlyDrop: ['蹬完腿别泄劲！上身后倒，继续拉！', '保持压力！拉到底，不是拉一半！'],
  dip: ['一桨，一个动作！腿和上身之间不许停！', '要流畅！腿还在蹬就打开上身！'],
  abruptEnd: ['拉到腹部！这里没有半途而废！', '手臂拉到底！全部！拉到身体！'],
  jagged: ['均匀拉！别像新手一样猛拽！'],
  rushed: ['回桨别抢！手、上身、再腿！按这个顺序！', '回桨放稳！力量用在拉桨，不是用在回桨！'],
  armsEarly: ['手臂伸直！先腿后手！基本功！'],
};

const drill: Phrases = {
  ready: () => '立正！上座位！第一桨开始计时。我们先轻松开始。',
  go: (s: Segment) => s.kind === 'warm' ? '出发！轻松划，把肌肉热起来。' : `快，快，快！${segName[s.name]}！出发！`,
  seg: (s: Segment) => ({
    warm: `热身。桨频${s.spm}，大约${s.watt}瓦。轻松划，先别发力。`,
    base: `匀速划！桨频${s.spm}！${s.watt}瓦！没有借口！`,
    work: `强度段！桨频${s.spm}！${s.watt}瓦！开始干活！`,
    sprint: `冲刺！桨频${s.spm}！${s.watt}瓦！拿出你的全部！`,
    rest: `恢复！桨频${s.spm}。喘口气，但别偷懒！`,
    cool: `放松。桨频${s.spm}。轻松划完。这是你应得的。`,
    step: s.n === 1 ? `测试开始！第1阶段！${s.watt}瓦！每分钟都往上加！` : `第${s.n}阶段！${s.watt}瓦！继续！`,
  })[s.kind],
  testLow: (s: Segment) => [`顶住！${s.watt}瓦！现在不许放弃！`, `咬紧牙！${s.watt}瓦！痛苦就是软弱在离开身体！`],
  testEnd: (w: number) => `测试结束！最大功率${w}瓦！现在轻松划，新兵！`,
  sprintSoon: (s: Segment) => `5秒后冲刺！准备好！${s.watt}瓦，桨频${s.spm}！`,
  sprintDone: () => '冲刺完成！还不错，新兵！',
  sprintMiss: () => '这不叫冲刺，这叫散步！下一次我要看到更多！',
  finish: () => '完成！干得好，新兵！解散！',
  aborted: () => '放弃了？我会记住的！',
  pLow: (s: Segment) => [`加力！${s.watt}瓦！这里不是喝下午茶！`, `腿！把水蹬开！${s.watt}瓦！`, `就这点？我要看到${s.watt}瓦！`],
  sLow: (s: Segment) => [`快点！桨频${s.spm}！动起来！`, `提速！桨频${s.spm}！别睡着了！`],
  sHigh: (s: Segment) => [`别抢！桨频${s.spm}！要力量，不要慌乱！`, `回桨慢点！桨频${s.spm}！没人在追你！`],
  pHigh: (s: Segment) => [`慢着点，老虎！${s.watt}瓦就够了。留着冲刺用！`],
  issue: (k: IssueKey) => drillIssues[k] || issues[k].say,
  good: () => ['干净！我要的就是这个！', '对！就这样继续！', '这才叫一桨！保持住！'],
  test: () => '5秒后冲刺！准备好！加力！这里不是喝下午茶！',
};

const coach: CoachTexts = {
  issues, friendly, drill,
  easy: {
    sHigh: (s: Segment) => `放轻松，别着急。桨频大约${s.spm}。`,
    pHigh: (s: Segment) => s.kind === 'warm' ? '慢慢开始，现在还是热身。' : '轻松划完，别再用力了。',
  },
};

const intensity: Record<Intensity, { name: string; text: string }> = {
  easy: { name: '轻松', text: '放松、节奏平稳，穿插几次短暂加速' },
  mod: { name: '中等', text: '匀速划为主，定期 30 秒冲刺' },
  hard: { name: '高强度', text: '高于基础功率的间歇和高强度冲刺' },
};

const metroModes: Record<MetroMode, string> = { off: '关闭', click: '咔嗒声', stroke: '“划！”', andStroke: '“准备—划！”' };

const zh: Messages = {
  app: {
    subtitle: '为你的 WP1000 打造的训练：教练船、冲刺和力量曲线分析',
    description: '把划船训练变成游戏——教练船、冲刺和力量曲线分析，适用于智能水阻划船机',
    language: '语言',
  },
  conn: {
    idle: '未连接',
    searching: '正在搜索…',
    connecting: '正在连接…',
    connected: (name: string) => `已连接：${name}`,
    device: '划船机',
    failed: '连接失败——请重试',
    lost: '连接已断开——正在重新连接…',
    sim: '模拟模式已开启',
    noBluetooth: '此浏览器不支持 Web Bluetooth。请使用 Chrome（Brave 需开启 brave://flags/#brave-web-bluetooth-api）。',
  },
  setup: {
    machine: '划船机',
    connect: '连接划船机',
    simulate: '无设备试用（模拟）',
    tip: '提示：先拉一下把手，唤醒 ESP32。请先关闭其他标签页中的 ESP Rowing Monitor 网页应用。',
    workout: '训练',
    byTime: '按时间',
    byDistance: '按距离',
    fitnessTest: '体能测试',
    customValue: '自定义',
    minutes: '分钟',
    metres: '米',
    plan: '你的计划',
    legendWork: '冲刺 / 强度段',
    refLabel: '你的基础功率（中等）：',
    refNote: '瓦——所有目标都据此计算。体能测试测得最准。',
    best: '与我的最好成绩比赛（如果有）',
    voice: '语音提示',
    metronome: '节拍器：',
    metronomeTitle: '按目标桨频打拍（训练中按 M 键切换）',
    coach: '教练：',
    voiceLabel: '声音：',
    speed: '语速：',
    rates: { calm: '慢', normal: '正常', brisk: '快' },
    sample: '▶ 试听',
    loading: '⏳ 加载中…',
    playing: '🔊 播放中',
    voiceError: (detail: string) => `错误：${detail}`,
    audioBlocked: '声音被阻止——请在页面上点击一次',
    start: '开始训练',
    fitnessHistory: '你的体能变化',
    planSummary: (p) =>
      `<b>${p.label}</b>——约 ${p.total} 分钟，教练船划 ${p.coachDist}。<br>` +
      `热身 ${p.warm}，主体 ${p.main}` +
      (p.sprints ? `，含 ${p.sprints.n} × ${p.sprints.name}（${p.sprints.secs} 秒，${p.sprints.watt} W，${p.sprints.spm}/分钟）` : '') +
      `，放松 ${p.cool}。` +
      (p.target ? `主要目标：${p.target.watt} W，桨频 ${p.target.spm}/分钟（${p.target.pace} /500 m）。` : '') +
      (p.best ? `<br>本训练最好成绩：${p.best.time} · ${p.best.dist}——紫色船会重现它。` : ''),
    testIntro: (p) =>
      `<b>阶梯测试</b>——测出你能达到的最大功率，然后据此调整所有训练计划。<br>` +
      `热身 5 分钟，之后第 1 阶段从 <b>${p.start} W</b> 开始。每分钟增加 <b>${p.inc} W</b>（桨频也随之提高）。一直划到你保持不住当前阶段为止——` +
      `如果你连续 15 秒明显低于目标或停止划桨，测试会自动结束。测试通常持续 8–12 分钟。<br>` +
      `<span class="muted" style="font-size:14px">请在休息充分、非饭后立即的状态下进行，且仅在身体健康时进行——如出现头晕、胸痛或呼吸困难，请立即停止。各阶段依据你设定的基础功率（${p.ref} W）。</span>`,
  },
  intensity,
  segName,
  planLabel: { test: '体能测试', minutes: (n: number) => `${n} 分钟` },
  history: {
    title: '最近的训练', date: '日期', workout: '训练', time: '时间', distance: '距离', avgW: '平均 W', technique: '技术', points: '得分',
    aborted: '（已中止）',
  },
  zones: {
    zone: '区间', watts: '瓦', purpose: '用途',
    list: [
      { name: '恢复', use: '非常轻松，放松划' },
      { name: '基础耐力', use: '长时间训练，可以聊天——训练的主体' },
      { name: '节奏', use: '有点快，说整句话会吃力' },
      { name: '乳酸阈', use: '艰苦，2–4 × 8–10 分钟' },
      { name: '最大摄氧量', use: '非常艰苦，4–6 × 3 分钟' },
      { name: '无氧', use: '20–40 秒冲刺' },
    ],
    upTo: (w: number) => `${w} W 以下`,
    over: (w: number) => `${w} W 以上`,
  },
  tests: { test: '测试', map: '最大功率', ftp: '阈值（估算）', change: '变化' },
  training: {
    distLeft: (m: number) => `还剩 ${m} m`,
    timeLeft: (t: string) => `还剩 ${t}`,
    next: (label: string, w: number) => ` · 下一段：${label}（${w} W）`,
    nextFinish: ' · 下一段：终点！',
    zone: { ok: '达标', warm: '轻松热身', cool: '轻松放松', ready: '准备', pLow: '加力', sLow: '提桨频', sHigh: '放稳，多滑行', pHigh: '稍微放松' },
    target: '目标',
    guide: '参考',
    approx: '约 ',
    points: '分',
    streak: (n: number) => ` · 连续 ${n}`,
    paused: '暂停',
    pausedHint: '继续划桨即可恢复训练',
    waitTitle: '开始吧——',
    waitHint: '第一桨开始训练',
    simulation: '模拟：',
    easier: '− 更轻',
    harder: '+ 更强',
    simLevel: (pct: number) => `目标的 ${pct} %`,
    forceTitle: '力量曲线——上一桨',
    technique: ' / 100 技术',
    lastStroke: '你的上一桨',
    targetCurve: '目标曲线',
    prevStrokes: '前 3 桨',
    pacerTitle: '节奏提示：小人按目标桨频示范（按 T 键显示/隐藏）',
    time: '时间', remaining: '剩余', distance: '距离', power: '功率', pace: '/500 m', rate: '桨频', strokes: '桨数', kcal: '千卡',
    end: '结束训练',
    endConfirm: '现在结束训练吗？',
  },
  game: {
    sprintSoon: '5 秒后冲刺！',
    hold: (w: number) => `坚持住！${w} W`,
    sprintDone: '冲刺完成！+50',
    sprintMissed: '冲刺结束——下次多加点力！',
    segment: (label: string, w: number, spm: number) => `${label}：${w} W · ${spm} 桨/分钟`,
    connectionLost: '与划船机的连接已断开——正在重新连接…',
    metronome: (mode: string) => `节拍器：${mode}`,
    tipInitial: '每划一桨后显示曲线。',
    tipClean: '<span style="color:var(--ok);font-weight:700">曲线很干净</span>——腿、背和手臂配合得很好。就这样继续！',
    tipOff: '没有大问题，但形状还偏离目标——把你的曲线和虚线目标曲线对比一下。',
    focus: (n: number, short: string) => `技术重点（最近 10 桨中有 ${n} 桨）：${short}`,
  },
  result: {
    done: '完成了！',
    ended: '训练结束',
    testTitle: (w: number) => `体能测试：${w} W`,
    testAborted: '体能测试已中止（太早——从第 2 阶段起才能评估）',
    yourResult: '你的结果',
    map: '最大功率（MAP）',
    ftp: '阈值（估算）',
    steps: '完成阶段',
    peak: '峰值（单桨）',
    maxRate: '最高桨频',
    sinceLast: '与上次测试相比',
    firstTest: '首次测试',
    explain: '<b>最大功率</b> = 你坚持住的最高阶段（已开始的那一分钟按比例计算）。<b>阈值</b>（≈ 75 %）是' +
      '你大约能坚持一小时的功率。你的训练区间由此得出：',
    note: '体能最好和自己比：每 4–6 周在相同条件下重复测试。WP1000 的瓦数是根据' +
      '校准估算的，不能直接与 Concept2 或其他设备比较——但每次测试之间的变化是有意义的。',
    cards: { time: '时间', distance: '距离', avgPower: '平均功率', avgPace: '平均 /500 m', avgRate: '平均桨频', strokes: '桨数', kcal: '千卡', points: '得分', inZone: '达标', avgTechnique: '平均技术' },
    bestStroke: '你最好的一桨（技术）',
    segments: '分段',
    segment: '分段', target: '目标', actual: '实际（平均）', inZone: '达标',
    back: '返回选择',
    tipBest: (score: number) => `最佳一桨：${score} / 100。`,
    tipTop: (text: string) => `最常见的问题：${text}`,
    tipNone: '没有反复出现的技术问题——很棒！',
    tipNoCurves: '没有收到力量曲线。',
    refFromTest: (ref: number, cur: number) => `按此结果调整训练计划：基础功率 ${ref} W（原为 ${cur} W）`,
    refFromTestSaved: '已保存 ✓——所有计划现在都使用你的测试数据',
    refAdjust: (sug: number, cur: number) => `将基础功率调整为 ${sug} W（原为 ${cur} W）`,
    refSaved: '已保存 ✓',
  },
  chart: {
    regions: { legs: '腿', back: '背', arms: '手臂' },
    noStroke: '还没有划桨——每划一桨后显示曲线',
    target: '目标',
    peak: (n: number, pct: number) => `峰值 ${n} N，位于 ${pct} %`,
    hoverTarget: (n: number) => ` · 目标 ${n} N`,
  },
  pacer: {
    paused: '暂停',
    ready: '准备——第一桨开始',
    catch: '划！',
    forward: '回桨…',
    drive: '拉桨',
    recovery: '平稳回桨',
    rate: '节奏',
    you: '你',
  },
  scene: { best: '最好成绩', coach: '教练', you: '你', zoomed: (m: number) => `视野：${m} m（已缩小）` },
  metro: { modes: metroModes, stroke: '划。', strokeDrill: '划！', and: '准备' },
  voices: {
    online: '自然语音（在线，推荐）',
    local: '离线语音（Piper）',
    browser: '浏览器语音',
    fallback: '默认语音',
    male: '男声',
    female: '女声',
    traits: { natural: '非常自然', clear: '清晰', young: '年轻', deep: '低沉响亮', brisk: '干脆', calm: '沉稳' },
    drill: '魔鬼教官',
  },
  /** coach boat as an opponent (plan 9) */
  opponent: {
    label: '教练船：',
    title: '教练船和你较劲的程度。配速员像以前一样严格按照计划划行。',
    /** aggressiveness 0–3 */
    levels: ['配速员', '轻松', '好胜', '强硬（会突袭）'],
    overtaken: (n: number) => `超越！+${n} 分`,
    /** spoken lines per coach style */
    friendly: { overtake: ['超过我了！很好，保持住，别让我追上。', '你领先了！守住优势！'], attack: ['我要加速了——能跟就跟上！', '注意，我要进攻了。坚持住！'], passed: ['我超过你了。把位置抢回来！', '我在前面——拼一把！'] } satisfies OpponentLines,
    drill: { overtake: ['超过我了！别让我再超回去！', '你领先了！不许松劲！'], attack: ['我来追你了！', '进攻！顶住！'], passed: ['太慢了！我超过你了！', '看见我的船尾了吗？来追啊！'] } satisfies OpponentLines,
  },
  coachStyles: { friendly: '友好教练', drill: '魔鬼教官' },
  heartRate: {
    title: '心率',
    connect: '连接心率带',
    /** connection status when the strap has no name */
    device: '心率带',
    tip: '可选：任何发送标准心率信号的蓝牙胸带（如 Polar H10、Garmin HRM）。没有心率带也可以训练。',
    maxHr: '最大心率',
    birthYear: '出生年份',
    maxEstimated: (n: number) => `估算最大心率：${n} 次/分（208 − 0.7 × 年龄）`,
    maxSet: (n: number) => `心率区间基于 ${n} 次/分`,
    noMax: '填写出生年份或最大心率即可查看心率区间。',
    bpm: '次/分',
    avg: '平均心率',
    max: '最高心率',
    history: '心率 平均 / 最高',
    /** short zone label in the workout display */
    zone: (n: number) => `Z${n}`,
    /** names of zones 1–5 (50–60 % … 90–100 % of the maximum heart rate) */
    zones: ['非常轻松', '轻松', '中等', '高强度', '极限'],
    lost: '心率带已断开 – 正在重新连接 …',
  },
  coach,
};

export default zh;
