/** Japanese. */
import type { CoachTexts, IssueKey, Phrases } from '../../coach/phrases';
import type { Intensity, SegName, Segment } from '../../training/plan';
import type { MetroMode } from '../../audio/metronome';
import type { OpponentLines } from '../../training/opponent';
import type { Messages } from './en';

const segName: Record<SegName, string> = {
  warm: 'ウォームアップ', base: '一定ペース', build: 'ビルドアップ', sprint: 'スプリント', work: '高強度', rest: 'リカバリー', cool: 'クールダウン', step: 'ステージ',
};

const issues: CoachTexts['issues'] = {
  startSlow: { short: '力を早めにかける', text: '<b>出だしがためらいがち：</b>力が入るのが遅すぎます。強く引くのではなく、同じ力を早めにかけましょう。ハンドルを握ったらすぐに脚で押し、助走をつけないこと。',
    say: ['強くではなく、早く。キャッチの瞬間に脚で押しましょう。', '同じ力で、ストロークの最初からかけましょう。'] },
  latePeak: { short: '脚を早めに', text: '<b>力のピークが遅い：</b>背中から引き始めるのではなく、脚でもっと早く、爆発的に押しましょう。',
    say: ['脚で早めに押しましょう。ストロークは背中ではなく脚から始まります。', '最初は脚をもっと使って。腕はまだ伸ばしたまま。'] },
  earlyDrop: { short: '脚のあとも圧をキープ', text: '<b>脚のあとで力が落ちる：</b>上体を早めに開き、腕が引き継ぐまで圧をキープしましょう。',
    say: ['脚のあと、上体を開いて圧をキープ。', '脚が伸びても力を抜かないで。上体を倒して引き続けましょう。'] },
  dip: { short: '脚から背中へなめらかに', text: '<b>中盤にへこみ：</b>脚から上体への移行がなめらかではありません。脚がまだ押しているうちに上体を開きましょう。',
    say: ['なめらかにつなげて。脚が押しているうちに上体を開きましょう。', '脚と上体の間で止まらないで。ひとつの動きで。'] },
  abruptEnd: { short: '腕で引き切る', text: '<b>力が急に途切れる：</b>ストロークを途中で止めず、腕を体まで積極的に引き切りましょう。',
    say: ['最後は腕をお腹まで引き切りましょう。', 'ストロークを最後まで。手を体まで。'] },
  jagged: { short: '均一な圧', text: '<b>カーブが不安定：</b>ぐいっと引かず、均一にコントロールしながら圧をかけましょう。',
    say: ['均一に引いて。ぐいっと引かないで。'] },
  rushed: { short: 'リカバリーはゆっくり', text: '<b>前に戻るのが速すぎる：</b>リカバリーはドライブの約2倍の時間をかけましょう。まず手、次に上体、最後に脚を曲げます。',
    say: ['ゆっくり前へ。手、上体、それから脚の順で。', 'リカバリーに時間をかけて。まず手を出して、それからゆっくり前へ。'] },
  armsEarly: { short: '腕は伸ばしたまま', text: '<b>腕で引くのが早すぎる：</b>最初にほとんど力が伝わっていません。脚がほぼ伸びるまで腕は伸ばしたままにしましょう。',
    say: ['脚が伸びるまで腕は伸ばしたまま。それから腕で引きましょう。'] },
};

const friendly: Phrases = {
  ready: () => 'トレーニングの準備ができました。最初のひと漕ぎでタイマーが始まります。',
  go: (s: Segment) => `さあ、いきましょう。${segName[s.name]}。`,
  seg: (s: Segment) => s.kind === 'warm' ? `ウォームアップ。ゆったりと、レート${s.spm}、約${s.watt}ワット。` : s.kind === 'step' ? (s.n === 1 ? `テスト開始。ステージ1。${s.watt}ワット。1分ごとに少しずつ上がります。` : `ステージ${s.n}。${s.watt}ワット。`)
    : `${segName[s.kind]}。レート${s.spm}。パワー${s.watt}ワット。`,
  testLow: (s: Segment) => [`粘って！${s.watt}ワット。まだあきらめないで。`, `がんばって！脚でしっかり押して。${s.watt}ワット。`],
  testEnd: (w: number) => `テスト終了。あなたの最大パワーは${w}ワットです。数分間、軽く漕ぎましょう。`,
  sprintSoon: (s: Segment) => `5秒後にスプリント。レート${s.spm}。パワー${s.watt}ワット。`,
  sprintDone: () => 'スプリント達成。よくできました。',
  sprintMiss: () => 'スプリント終了。次はもう少し力を入れましょう。',
  finish: () => 'お疲れさまでした！最高のトレーニングでした。',
  aborted: () => 'トレーニングを終了しました。',
  pLow: (s: Segment) => [`もっと力を。目標は${s.watt}ワット。`, `脚でもっと強く押して。${s.watt}ワット。`],
  sLow: (s: Segment) => [`レートを${s.spm}に上げましょう。`, `少しテンポよく前へ。レート${s.spm}。`],
  sHigh: (s: Segment) => [`落ち着いて。レート${s.spm}。もっと長く滑らせて。`, `回数を減らして、1本を力強く。レート${s.spm}。`],
  pHigh: (s: Segment) => [`少しゆるめて。${s.watt}ワットで十分です。`],
  issue: (k: IssueKey) => issues[k].say,
  good: () => ['とてもきれいなストロークです。その調子。', 'いいカーブです。そのままで。', 'いいリズムです。キープしましょう。'],
  test: () => '5秒後にスプリント。レート27。パワー81ワット。脚で早めに押しましょう。',
};

const drillIssues: Partial<Record<IssueKey, string[]>> = {
  startSlow: ['強くじゃない、早くだ！キャッチで脚、今すぐ！', '同じ力を、すぐにだ！助走はいらん！'],
  latePeak: ['脚を早く！ストロークは脚からだ、背中じゃない！', '脚が先だ！何度言わせる！'],
  earlyDrop: ['脚のあとで気を抜くな！上体を倒して引き続けろ！', '圧をキープしろ！最後までだ、半分じゃない！'],
  dip: ['ひと漕ぎ、ひとつの動き！脚と上体の間で止まるな！', 'なめらかに！脚が押しているうちに上体を開け！'],
  abruptEnd: ['お腹まで引き切れ！中途半端は許さん！', '腕を最後まで！完全にだ！体まで！'],
  jagged: ['均一に引け！初心者みたいにぐいっと引くな！'],
  rushed: ['前に急ぐな！手、上体、それから脚！この順番だ！', '前へはゆっくり！力はドライブで出すんだ、戻りじゃない！'],
  armsEarly: ['腕は伸ばせ！脚が先、腕はあとだ！基本中の基本！'],
};

const drill: Phrases = {
  ready: () => '気をつけ！シートにつけ！最初のひと漕ぎでタイマーが始まる。まずは軽くいくぞ。',
  go: (s: Segment) => s.kind === 'warm' ? '出発！軽く漕いで、筋肉を温めろ。' : `行け、行け、行け！${segName[s.name]}！出発！`,
  seg: (s: Segment) => ({
    warm: `ウォームアップ。レート${s.spm}、約${s.watt}ワット。軽くだ、まだ飛ばすな。`,
    base: `一定ペース！レート${s.spm}！${s.watt}ワット！言い訳は聞かん！`,
    work: `高強度！レート${s.spm}！${s.watt}ワット！ここからが本番だ！`,
    sprint: `スプリント！レート${s.spm}！${s.watt}ワット！全部出し切れ！`,
    rest: `リカバリー！レート${s.spm}。息を整えろ、だが休むな！`,
    cool: `クールダウン。レート${s.spm}。軽く漕げ。よくやった。`,
    step: s.n === 1 ? `テスト開始！ステージ1！${s.watt}ワット！1分ごとに上げていくぞ！` : `ステージ${s.n}！${s.watt}ワット！続けろ！`,
  })[s.kind],
  testLow: (s: Segment) => [`耐えろ！${s.watt}ワット！ここであきらめるな！`, `歯を食いしばれ！${s.watt}ワット！痛みは弱さが体から出ていく証拠だ！`],
  testEnd: (w: number) => `テスト終了！最大パワー${w}ワット！あとは軽く漕げ、新兵！`,
  sprintSoon: (s: Segment) => `5秒後にスプリント！構えろ！${s.watt}ワット、レート${s.spm}！`,
  sprintDone: () => 'スプリント達成！悪くないぞ、新兵！',
  sprintMiss: () => 'あれはスプリントじゃない、散歩だ！次はもっと見せろ！',
  finish: () => '完了！よくやった、新兵！解散！',
  aborted: () => 'あきらめるのか？覚えておくぞ！',
  pLow: (s: Segment) => [`もっと力を！${s.watt}ワット！お茶会じゃないんだぞ！`, `脚だ！水を押しのけろ！${s.watt}ワット！`, `それで全部か？${s.watt}ワットを見せろ！`],
  sLow: (s: Segment) => [`もっと速く！レート${s.spm}！急げ、急げ！`, `テンポを上げろ！レート${s.spm}！寝るな！`],
  sHigh: (s: Segment) => [`焦るな！レート${s.spm}！慌てず力で漕げ！`, `前へはゆっくり！レート${s.spm}！誰も追ってこないぞ！`],
  pHigh: (s: Segment) => [`落ち着け、虎！${s.watt}ワットで十分だ。スプリントに取っておけ！`],
  issue: (k: IssueKey) => drillIssues[k] || issues[k].say,
  good: () => ['きれいだ！それが見たかった！', 'よし！そのまま続けろ！', 'それでこそストロークだ！その調子！'],
  test: () => '5秒後にスプリント！構えろ！もっと力を！お茶会じゃないんだぞ！',
};

const coach: CoachTexts = {
  issues, friendly, drill,
  easy: {
    sHigh: (s: Segment) => `ゆったりと、あせらずに。レートは${s.spm}くらいで。`,
    pHigh: (s: Segment) => s.kind === 'warm' ? 'ゆっくり始めましょう。まだウォームアップです。' : '軽く漕いで、もう力は入れなくて大丈夫。',
  },
};

const intensity: Record<Intensity, { name: string; text: string }> = {
  easy: { name: 'ゆったり', text: 'リラックスした穏やかなリズム、短いビルドアップを数回' },
  mod: { name: 'ふつう', text: '一定ペースに、定期的な 30 秒スプリント' },
  hard: { name: 'ハード', text: '基準パワーを超えるインターバルと激しいスプリント' },
};

const metroModes: Record<MetroMode, string> = { off: 'オフ', click: 'クリック音', stroke: '「漕げ！」', andStroke: '「せーの、漕げ！」' };

const ja: Messages = {
  app: {
    subtitle: 'WP1000 のためのトレーニング：コーチボート、スプリント、フォースカーブ分析',
    description: 'ローイングトレーニングをゲームに――スマート水抵抗ローイングマシン向けのコーチボート、スプリント、フォースカーブ分析',
    language: '言語',
  },
  conn: {
    idle: '未接続',
    searching: '検索中…',
    connecting: '接続中…',
    connected: (name: string) => `${name} に接続しました`,
    device: 'ローイングマシン',
    failed: '接続に失敗しました。もう一度お試しください',
    lost: '接続が切れました。再接続中…',
    sim: 'シミュレーション中',
    noBluetooth: 'このブラウザは Web Bluetooth に対応していません。Chrome をお使いください（Brave の場合は brave://flags/#brave-web-bluetooth-api を有効にしてください）。',
  },
  setup: {
    machine: 'ローイングマシン',
    connect: 'ローイングマシンに接続',
    simulate: '機器なしで試す（シミュレーション）',
    tip: 'ヒント：先にハンドルを一度引いて ESP32 を起こしておきましょう。ほかのタブで開いている ESP Rowing Monitor のウェブアプリは閉じてください。',
    workout: 'トレーニング',
    byTime: '時間で',
    byDistance: '距離で',
    fitnessTest: '体力テスト',
    customValue: '任意の値',
    minutes: '分',
    metres: 'メートル',
    plan: 'あなたのプラン',
    legendWork: 'スプリント / 高強度',
    refLabel: 'あなたの基準パワー（ふつう）：',
    refNote: 'ワット――すべての目標値はここから計算されます。体力テストで最も正確に測れます。',
    best: '自己ベストと競う（記録がある場合）',
    voice: '音声案内',
    metronome: 'メトロノーム：',
    metronomeTitle: '目標レートで拍を刻みます（トレーニング中は M キーで切り替え）',
    coach: 'コーチ：',
    voiceLabel: '声：',
    speed: '話す速さ：',
    rates: { calm: 'ゆっくり', normal: 'ふつう', brisk: '速め' },
    sample: '▶ 試聴',
    loading: '⏳ 読み込み中…',
    playing: '🔊 再生中',
    voiceError: (detail: string) => `エラー：${detail}`,
    audioBlocked: '音声がブロックされています。ページを一度クリックしてください',
    start: 'トレーニング開始',
    fitnessHistory: '体力の推移',
    planSummary: (p) =>
      `<b>${p.label}</b>――約 ${p.total} 分、コーチボートは ${p.coachDist} 進みます。<br>` +
      `ウォームアップ ${p.warm}、メイン ${p.main}` +
      (p.sprints ? `（${p.sprints.name} × ${p.sprints.n}：${p.sprints.secs} 秒、${p.sprints.watt} W、${p.sprints.spm}/分）` : '') +
      `、クールダウン ${p.cool}。` +
      (p.target ? `メインの目標：${p.target.watt} W、レート ${p.target.spm}/分（${p.target.pace} /500 m）。` : '') +
      (p.best ? `<br>このトレーニングの自己ベスト：${p.best.time} · ${p.best.dist}――紫のボートがその記録を再現します。` : ''),
    testIntro: (p) =>
      `<b>ステップテスト</b>――あなたが出せる最大パワーを測り、その結果に合わせてすべてのトレーニングプランを調整します。<br>` +
      `ウォームアップ 5 分のあと、ステージ 1 が <b>${p.start} W</b> で始まります。1 分ごとに <b>${p.inc} W</b> ずつ上がります（レートも上がります）。ステージを維持できなくなるまで漕ぎ続けてください――` +
      `目標を 15 秒間はっきり下回るか、漕ぐのをやめるとテストは自動で終了します。テストは通常 8～12 分です。<br>` +
      `<span class="muted" style="font-size:14px">十分に休んだ状態で、食後すぐは避け、体調が良いときだけ行ってください。めまい、胸の痛み、息苦しさを感じたらすぐに中止してください。各ステージは設定した基準パワー（${p.ref} W）に基づきます。</span>`,
  },
  intensity,
  segName,
  planLabel: { test: '体力テスト', minutes: (n: number) => `${n} 分` },
  history: {
    title: '最近のトレーニング', date: '日付', workout: 'トレーニング', time: '時間', distance: '距離', avgW: '平均 W', technique: 'テクニック', points: 'ポイント',
    aborted: '（中断）',
  },
  zones: {
    zone: 'ゾーン', watts: 'ワット', purpose: '目的',
    list: [
      { name: 'リカバリー', use: 'とても軽く、ほぐし漕ぎ' },
      { name: '持久力', use: '長めのセッション、会話できる強度――トレーニングの大部分' },
      { name: 'テンポ', use: 'きびきびと、文章で話すのがきつい' },
      { name: '閾値', use: 'きつい、2～4 × 8～10 分' },
      { name: 'VO₂max', use: 'とてもきつい、4～6 × 3 分' },
      { name: '無酸素', use: '20～40 秒のスプリント' },
    ],
    upTo: (w: number) => `${w} W まで`,
    over: (w: number) => `${w} W 超`,
  },
  tests: { test: 'テスト', map: '最大パワー', ftp: '閾値（推定）', change: '変化' },
  training: {
    distLeft: (m: number) => `残り ${m} m`,
    timeLeft: (t: string) => `残り ${t}`,
    next: (label: string, w: number) => ` · 次：${label}（${w} W）`,
    nextFinish: ' · 次：ゴール！',
    zone: { ok: '目標どおり', warm: '軽くウォームアップ', cool: '軽くクールダウン', ready: '準備OK', pLow: 'もっと力を', sLow: 'レートを上げて', sHigh: '落ち着いて長く滑らせて', pHigh: '少しゆるめて' },
    target: '目標',
    guide: '目安',
    approx: '約 ',
    points: 'ポイント',
    streak: (n: number) => ` · ${n} 連続`,
    paused: '一時停止',
    pausedHint: '漕ぎ始めるとトレーニングが再開します',
    waitTitle: 'さあ、どうぞ――',
    waitHint: '最初のひと漕ぎでトレーニングが始まります',
    simulation: 'シミュレーション：',
    easier: '− 弱く',
    harder: '+ 強く',
    simLevel: (pct: number) => `目標の ${pct} %`,
    forceTitle: 'フォースカーブ（直前のストローク）',
    technique: ' / 100 テクニック',
    lastStroke: '直前のストローク',
    targetCurve: '目標カーブ',
    prevStrokes: '直前の 3 ストローク',
    pacerTitle: 'ペースメーカー：人形が目標レートで漕いで見せます（T キーで表示/非表示）',
    time: '時間', remaining: '残り', distance: '距離', power: 'パワー', pace: '/500 m', rate: 'レート', strokes: 'ストローク', kcal: 'kcal',
    end: 'トレーニング終了',
    endConfirm: '今すぐトレーニングを終了しますか？',
  },
  game: {
    sprintSoon: '5 秒後にスプリント！',
    hold: (w: number) => `粘って！${w} W`,
    sprintDone: 'スプリント達成！+50',
    sprintMissed: 'スプリント終了――次はもっと力を！',
    segment: (label: string, w: number, spm: number) => `${label}：${w} W · ${spm} 回/分`,
    connectionLost: 'ローイングマシンとの接続が切れました。再接続中…',
    metronome: (mode: string) => `メトロノーム：${mode}`,
    tipInitial: 'ストロークごとにカーブが表示されます。',
    tipClean: '<span style="color:var(--ok);font-weight:700">きれいなカーブ</span>――脚、背中、腕がうまく連動しています。この調子で！',
    tipOff: '大きな問題はありませんが、形がまだ目標とずれています――点線の目標カーブと比べてみましょう。',
    focus: (n: number, short: string) => `テクニックの重点（直近 10 ストローク中 ${n} 回）：${short}`,
  },
  result: {
    done: 'お疲れさまでした！',
    ended: 'トレーニング終了',
    testTitle: (w: number) => `体力テスト：${w} W`,
    testAborted: '体力テストを中断しました（早すぎます――ステージ 2 以降から評価できます）',
    yourResult: 'あなたの結果',
    map: '最大パワー（MAP）',
    ftp: '閾値（推定）',
    steps: 'クリアしたステージ',
    peak: 'ピーク（1 ストローク）',
    maxRate: '最高レート',
    sinceLast: '前回のテストから',
    firstTest: '初回テスト',
    explain: '<b>最大パワー</b> = 維持できた最も高いステージ（途中の 1 分は割合で計算）。<b>閾値</b>（≈ 75 %）は' +
      '約 1 時間維持できるパワーです。ここからあなたのトレーニングゾーンが決まります：',
    note: '体力は自分自身と比べるのがいちばんです。4～6 週間ごとに同じ条件でテストを繰り返しましょう。WP1000 のワット値は' +
      'キャリブレーションからの推定で、Concept2 などほかの機器とは直接比較できません――ですが、テストごとの変化には意味があります。',
    cards: { time: '時間', distance: '距離', avgPower: '平均パワー', avgPace: '平均 /500 m', avgRate: '平均レート', strokes: 'ストローク', kcal: 'kcal', points: 'ポイント', inZone: '目標どおり', avgTechnique: '平均テクニック' },
    bestStroke: 'ベストストローク（テクニック）',
    segments: '区間',
    segment: '区間', target: '目標', actual: '実績（平均）', inZone: '目標どおり',
    back: '選択画面に戻る',
    tipBest: (score: number) => `ベストストローク：${score} / 100。`,
    tipTop: (text: string) => `最も多かった課題：${text}`,
    tipNone: '繰り返し出るテクニックの問題はありません――すばらしい！',
    tipNoCurves: 'フォースカーブを受信していません。',
    refFromTest: (ref: number, cur: number) => `この結果にプランを合わせる：基準パワー ${ref} W（これまで ${cur} W）`,
    refFromTestSaved: '保存しました ✓――すべてのプランがテスト結果を使います',
    refAdjust: (sug: number, cur: number) => `基準パワーを ${sug} W に変更（これまで ${cur} W）`,
    refSaved: '保存しました ✓',
  },
  chart: {
    regions: { legs: '脚', back: '背中', arms: '腕' },
    noStroke: 'まだストロークがありません――ストロークごとにカーブが表示されます',
    target: '目標',
    peak: (n: number, pct: number) => `ピーク ${n} N（${pct} % 地点）`,
    hoverTarget: (n: number) => ` · 目標 ${n} N`,
  },
  pacer: {
    paused: '一時停止',
    ready: '準備OK――最初のひと漕ぎでスタート',
    catch: '漕げ！',
    forward: '前へ…',
    drive: 'ドライブ',
    recovery: 'ゆっくりリカバリー',
    rate: 'レート',
    you: 'あなた',
  },
  scene: { best: '自己ベスト', coach: 'コーチ', you: 'あなた', zoomed: (m: number) => `表示範囲：${m} m（縮小表示）` },
  metro: { modes: metroModes, stroke: '漕いで。', strokeDrill: '漕げ！', and: 'せーの' },
  voices: {
    online: '自然な音声（オンライン、おすすめ）',
    local: 'オフライン音声（Piper）',
    browser: 'ブラウザの音声',
    fallback: '標準の音声',
    male: '男性',
    female: '女性',
    traits: { natural: 'とても自然', clear: 'はっきり', young: '若々しい', deep: '低く力強い', brisk: 'きびきび', calm: '落ち着いた' },
    drill: '鬼教官',
  },
  /** coach boat as an opponent (plan 9) */
  opponent: {
    label: 'コーチボート：',
    title: 'コーチボートがどれだけ本気で競ってくるか。ペースメーカーは従来どおりプラン通りに漕ぎます。',
    /** aggressiveness 0–3 */
    levels: ['ペースメーカー', 'ゆるめ', '本気', 'ハード（アタックあり）'],
    overtaken: (n: number) => `追い抜いた！+${n}ポイント`,
    /** spoken lines per coach style */
    friendly: { overtake: ['抜きましたね！その調子で、後ろに抑えておきましょう。', '前に出ました！リードを守りましょう！'], attack: ['ここでペースを上げます。行けたらついてきて！', 'アタックします。粘りましょう！'], passed: ['抜かせてもらいました。取り返しましょう！', '今はこちらがリード。追いかけて！'] } satisfies OpponentLines,
    drill: { overtake: ['抜いたな！二度と前に出させるな！', '前に出たぞ！緩めるな！'], attack: ['捕まえに行くぞ！', 'アタックだ！耐えろ！'], passed: ['遅い！抜いたぞ！', '俺の船尾が見えるか？取り返してみろ！'] } satisfies OpponentLines,
  },
  coachStyles: { friendly: 'やさしいコーチ', drill: '鬼教官' },
  heartRate: {
    title: '心拍数',
    connect: '心拍ベルトを接続',
    /** connection status when the strap has no name */
    device: '心拍ベルト',
    tip: '任意：標準の心拍信号を送る Bluetooth 胸ベルト（例：Polar H10、Garmin HRM）。なくてもトレーニングできます。',
    maxHr: '最大心拍数',
    birthYear: '生まれた年',
    maxEstimated: (n: number) => `推定最大心拍数：${n} bpm（208 − 0.7 × 年齢）`,
    maxSet: (n: number) => `${n} bpm に基づくゾーン`,
    noMax: '生まれた年か最大心拍数を入力すると心拍ゾーンが表示されます。',
    bpm: 'bpm',
    avg: '平均心拍数',
    max: '最高心拍数',
    history: '心拍 平均 / 最高',
    /** short zone label in the workout display */
    zone: (n: number) => `Z${n}`,
    /** names of zones 1–5 (50–60 % … 90–100 % of the maximum heart rate) */
    zones: ['とても楽', '楽', 'ふつう', 'きつい', '最大'],
    lost: '心拍ベルトの接続が切れました – 再接続中 …',
  },
  coach,
};

export default ja;
