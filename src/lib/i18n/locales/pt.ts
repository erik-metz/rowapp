/** Portuguese (Brazil). */
import type { CoachTexts, IssueKey, Phrases } from '../../coach/phrases';
import type { Intensity, SegName, Segment } from '../../training/plan';
import type { MetroMode } from '../../audio/metronome';
import type { OpponentLines } from '../../training/opponent';
import type { Messages } from './en';

const segName: Record<SegName, string> = {
  warm: 'Aquecimento', base: 'Ritmo constante', build: 'Progressivo', sprint: 'Sprint', work: 'Esforço', rest: 'Recuperação', cool: 'Desaquecimento', step: 'Estágio',
};

const issues: CoachTexts['issues'] = {
  startSlow: { short: 'aplicar força mais cedo', text: '<b>Início hesitante:</b> A força chega tarde. Não puxe mais forte – aplique a mesma força mais cedo: pegue o punho e empurre com as pernas na hora, sem embalar.',
    say: ['Não mais forte, só mais cedo. Empurre com as pernas logo no ataque.', 'A mesma força, mas desde o começo da remada.'] },
  latePeak: { short: 'pernas mais cedo', text: '<b>Pico de força tardio:</b> Empurre mais cedo e de forma mais explosiva com as pernas, em vez de começar puxando com as costas.',
    say: ['Empurre mais cedo com as pernas. A remada começa nas pernas, não nas costas.', 'Mais pernas no começo. Braços ainda esticados.'] },
  earlyDrop: { short: 'manter a pressão depois das pernas', text: '<b>A força cai depois das pernas:</b> Abra o tronco mais cedo e mantenha a pressão até os braços assumirem.',
    say: ['Depois das pernas, abra o tronco e mantenha a pressão.', 'Não afrouxe quando as pernas esticarem. Incline para trás e continue puxando.'] },
  dip: { short: 'transição suave pernas → costas', text: '<b>Buraco no meio:</b> A passagem das pernas para o tronco não está fluida. Abra o tronco enquanto as pernas ainda empurram.',
    say: ['Transição suave. Abra o tronco enquanto as pernas ainda empurram.', 'Sem pausa entre pernas e tronco. Tudo num movimento só.'] },
  abruptEnd: { short: 'finalizar com os braços', text: '<b>A força termina de repente:</b> Puxe os braços ativamente até o corpo, em vez de interromper a remada.',
    say: ['No final, puxe os braços até a barriga.', 'Termine a remada por completo. Mãos até o corpo.'] },
  jagged: { short: 'pressão constante', text: '<b>Curva irregular:</b> Aumente a pressão de forma constante e controlada, sem trancos.',
    say: ['Puxe de forma constante, sem trancos.'] },
  rushed: { short: 'voltar com mais calma', text: '<b>Volta rápida demais:</b> A recuperação deve durar cerca do dobro da puxada. Primeiro as mãos, depois o tronco, depois dobre as pernas.',
    say: ['Volte com mais calma. Primeiro as mãos, depois o tronco, depois as pernas.', 'Mais tempo na recuperação. Afaste as mãos primeiro e depois deslize devagar.'] },
  armsEarly: { short: 'braços esticados', text: '<b>Os braços puxam cedo demais:</b> No começo quase não chega força. Mantenha os braços esticados até as pernas estarem quase estendidas.',
    say: ['Braços esticados até as pernas estenderem. Só então puxe com os braços.'] },
};

const friendly: Phrases = {
  ready: () => 'Treino pronto. A primeira remada dispara o cronômetro.',
  go: (s: Segment) => `Vamos lá. ${segName[s.name]}.`,
  seg: (s: Segment) => s.kind === 'warm' ? `Aquecimento. Bem leve, ritmo ${s.spm}, uns ${s.watt} watts.` : s.kind === 'step' ? (s.n === 1 ? `O teste começa. Estágio 1. ${s.watt} watts. A cada minuto fica um pouco mais puxado.` : `Estágio ${s.n}. ${s.watt} watts.`)
    : `${segName[s.kind]}. Ritmo ${s.spm}. Potência ${s.watt} watts.`,
  testLow: (s: Segment) => [`Segura! ${s.watt} watts. Não desista ainda.`, `Continue! Empurre forte com as pernas. ${s.watt} watts.`],
  testEnd: (w: number) => `Teste concluído. Sua potência máxima: ${w} watts. Agora reme leve por alguns minutos.`,
  sprintSoon: (s: Segment) => `Sprint em 5 segundos. Ritmo ${s.spm}. Potência ${s.watt} watts.`,
  sprintDone: () => 'Sprint concluído. Muito bem.',
  sprintMiss: () => 'Sprint encerrado. Da próxima vez, um pouco mais de pressão.',
  finish: () => 'Conseguiu! Ótimo treino.',
  aborted: () => 'Treino encerrado.',
  pLow: (s: Segment) => [`Mais pressão. Meta: ${s.watt} watts.`, `Empurre mais forte com as pernas. ${s.watt} watts.`],
  sLow: (s: Segment) => [`Aumente o ritmo para ${s.spm}.`, `Um pouco mais ágil na volta. Ritmo ${s.spm}.`],
  sHigh: (s: Segment) => [`Calma. Ritmo ${s.spm}. Deixe deslizar mais.`, `Menos remadas, mais força. Ritmo ${s.spm}.`],
  pHigh: (s: Segment) => [`Alivie um pouco. ${s.watt} watts bastam.`],
  issue: (k: IssueKey) => issues[k].say,
  good: () => ['Remada muito limpa. Continue assim.', 'Boa curva. Exatamente assim.', 'Ritmo bonito. Mantenha.'],
  test: () => 'Sprint em 5 segundos. Ritmo 27. Potência 81 watts. Empurre mais cedo com as pernas.',
};

const drillIssues: Partial<Record<IssueKey, string[]>> = {
  startSlow: ['Não mais forte, mais cedo! Pernas no ataque, já!', 'A mesma força, mas já! Nada de embalar!'],
  latePeak: ['Pernas mais cedo! A remada começa nas pernas, não nas costas!', 'Pernas primeiro! Quantas vezes eu vou ter que repetir?'],
  earlyDrop: ['Não amoleça depois das pernas! Tronco para trás e puxa!', 'Mantém a pressão! Até o fim, não até a metade!'],
  dip: ['Uma remada, um movimento! Sem pausa entre pernas e tronco!', 'Fluido! Abre o tronco enquanto as pernas empurram!'],
  abruptEnd: ['Puxa até a barriga! Aqui não tem meio-termo!', 'Braços até o fim! Inteiro! Até o corpo!'],
  jagged: ['Puxa constante! Nada de tranco de iniciante!'],
  rushed: ['Não corre na volta! Mãos, tronco, depois pernas! Nessa ordem!', 'Calma na volta! A força vai na puxada, não na volta!'],
  armsEarly: ['Braços esticados! Primeiro pernas, depois braços! Instrução básica!'],
};

const drill: Phrases = {
  ready: () => 'Sentido! Nos carrinhos! A primeira remada dispara o cronômetro. Começamos leve.',
  go: (s: Segment) => s.kind === 'warm' ? 'Em frente, marche! Remada leve, aquecendo os músculos.' : `Vai, vai, vai! ${segName[s.name]}! Em frente, marche!`,
  seg: (s: Segment) => ({
    warm: `Aquecimento. Ritmo ${s.spm}, uns ${s.watt} watts. Bem leve, sem forçar ainda.`,
    base: `Ritmo constante! Ritmo ${s.spm}! ${s.watt} watts! Sem desculpas!`,
    work: `Esforço! Ritmo ${s.spm}! ${s.watt} watts! Agora é trabalho!`,
    sprint: `Sprint! Ritmo ${s.spm}! ${s.watt} watts! Dá tudo o que você tem!`,
    rest: `Recuperação! Ritmo ${s.spm}. Respira, mas não relaxa!`,
    cool: `Desaquecimento. Ritmo ${s.spm}. Reme leve. Você mereceu.`,
    step: s.n === 1 ? `O teste começa! Estágio 1! ${s.watt} watts! A cada minuto a gente aumenta!` : `Estágio ${s.n}! ${s.watt} watts! Continua!`,
  })[s.kind],
  testLow: (s: Segment) => [`Segura! ${s.watt} watts! Você não desiste agora!`, `Aguenta firme! ${s.watt} watts! Dor é só fraqueza saindo do corpo!`],
  testEnd: (w: number) => `Teste encerrado! ${w} watts de potência máxima! Agora reme leve, recruta!`,
  sprintSoon: (s: Segment) => `Sprint em 5 segundos! Prepare-se! ${s.watt} watts, ritmo ${s.spm}!`,
  sprintDone: () => 'Sprint concluído! Nada mal, recruta!',
  sprintMiss: () => 'Isso não foi um sprint, foi um passeio! No próximo eu quero ver mais!',
  finish: () => 'Conseguiu! Bom trabalho, recruta! Dispensado!',
  aborted: () => 'Desistiu? Eu não vou esquecer!',
  pLow: (s: Segment) => [`Mais pressão! ${s.watt} watts! Isso aqui não é chá da tarde!`, `Pernas! Empurra essa água! ${s.watt} watts!`, `Só isso? Eu quero ver ${s.watt} watts!`],
  sLow: (s: Segment) => [`Mais rápido! Ritmo ${s.spm}! Vamos, vamos!`, `Acelera! Ritmo ${s.spm}! Não dorme!`],
  sHigh: (s: Segment) => [`Sem pressa! Ritmo ${s.spm}! Força, não afobação!`, `Mais devagar na volta! Ritmo ${s.spm}! Ninguém está te perseguindo!`],
  pHigh: (s: Segment) => [`Calma, campeão! ${s.watt} watts bastam. Guarda isso para o sprint!`],
  issue: (k: IssueKey) => drillIssues[k] || issues[k].say,
  good: () => ['Limpo! É isso que eu quero ver!', 'Isso! Continua exatamente assim!', 'Isso sim é uma remada! Continua!'],
  test: () => 'Sprint em 5 segundos! Prepare-se! Mais pressão! Isso aqui não é chá da tarde!',
};

const coach: CoachTexts = {
  issues, friendly, drill,
  easy: {
    sHigh: (s: Segment) => `Bem calmo, sem estresse. Ritmo de uns ${s.spm}.`,
    pHigh: (s: Segment) => s.kind === 'warm' ? 'Comece devagar. Ainda é o aquecimento.' : 'Reme leve, não force mais.',
  },
};

const intensity: Record<Intensity, { name: string; text: string }> = {
  easy: { name: 'Leve', text: 'Tranquilo, ritmo calmo, alguns progressivos curtos' },
  mod: { name: 'Moderado', text: 'Ritmo constante com sprints regulares de 30 s' },
  hard: { name: 'Intenso', text: 'Intervalos acima da sua potência base e sprints fortes' },
};

const metroModes: Record<MetroMode, string> = { off: 'Desligado', click: 'Clique', stroke: '“Rema!”', andStroke: '“E… rema!”' };

const pt: Messages = {
  app: {
    subtitle: 'Treino com barco treinador, sprints e análise da curva de força para o seu WP1000',
    description: 'Treino de remo como jogo – barco treinador, sprints e análise da curva de força para o remo ergômetro de água inteligente',
    language: 'Idioma',
  },
  conn: {
    idle: 'desconectado',
    searching: 'procurando…',
    connecting: 'conectando…',
    connected: (name: string) => `conectado a ${name}`,
    device: 'remo ergômetro',
    failed: 'falha na conexão – tente de novo',
    lost: 'conexão perdida – reconectando…',
    sim: 'simulação ativa',
    noBluetooth: 'Este navegador não tem Web Bluetooth. Use o Chrome (no Brave, ative brave://flags/#brave-web-bluetooth-api).',
  },
  setup: {
    machine: 'Remo ergômetro',
    connect: 'Conectar remo ergômetro',
    simulate: 'Testar sem aparelho (simulação)',
    tip: 'Dica: puxe o punho uma vez antes, para o ESP32 acordar. Feche o web app do ESP Rowing Monitor em outras abas.',
    workout: 'Treino',
    byTime: 'Por tempo',
    byDistance: 'Por distância',
    fitnessTest: 'Teste de desempenho',
    customValue: 'valor próprio',
    minutes: 'minutos',
    metres: 'metros',
    plan: 'Seu plano',
    legendWork: 'Sprint / esforço',
    refLabel: 'Sua potência base (moderada):',
    refNote: 'watts – todas as metas são calculadas a partir dela. O teste de desempenho a determina com mais precisão.',
    best: 'Remar contra o meu recorde (se houver)',
    voice: 'Avisos por voz',
    metronome: 'Metrônomo:',
    metronomeTitle: 'Marca o ritmo-alvo (durante o treino, troque com a tecla M)',
    coach: 'Treinador:',
    voiceLabel: 'Voz:',
    speed: 'Velocidade:',
    rates: { calm: 'calma', normal: 'normal', brisk: 'rápida' },
    sample: '▶ Ouvir',
    loading: '⏳ carregando…',
    playing: '🔊 tocando',
    voiceError: (detail: string) => `Erro: ${detail}`,
    audioBlocked: 'Som bloqueado – clique uma vez na página',
    start: 'Iniciar treino',
    fitnessHistory: 'Sua evolução',
    planSummary: (p) =>
      `<b>${p.label}</b> – cerca de ${p.total} min, o barco treinador percorre ${p.coachDist}.<br>` +
      `${p.warm} de aquecimento, ${p.main} de parte principal` +
      (p.sprints ? ` com ${p.sprints.n} × ${p.sprints.name} (${p.sprints.secs} s, ${p.sprints.watt} W, ${p.sprints.spm}/min)` : '') +
      `, ${p.cool} de desaquecimento.` +
      (p.target ? ` Meta principal: ${p.target.watt} W a ${p.target.spm} remadas/min (${p.target.pace} /500 m).` : '') +
      (p.best ? `<br>Recorde neste treino: ${p.best.time} · ${p.best.dist} – o barco roxo repete o percurso.` : ''),
    testIntro: (p) =>
      `<b>Teste em estágios</b> – descobre a potência máxima que você alcança e depois ajusta todos os planos de treino.<br>` +
      `5 min de aquecimento, depois o estágio 1 começa com <b>${p.start} W</b>. A cada minuto entram mais <b>${p.inc} W</b> (o ritmo também sobe). Reme até não conseguir mais manter o estágio – ` +
      `o teste termina sozinho se você ficar 15 s claramente abaixo da meta ou parar de remar. Um teste costuma durar 8–12 minutos.<br>` +
      `<span class="muted" style="font-size:14px">Faça descansado e não logo depois de comer, e só se estiver saudável – pare imediatamente se sentir tontura, dor no peito ou falta de ar. Os estágios dependem da sua potência base configurada (${p.ref} W).</span>`,
  },
  intensity,
  segName,
  planLabel: { test: 'Teste de desempenho', minutes: (n: number) => `${n} min` },
  history: {
    title: 'Últimos treinos', date: 'Data', workout: 'Treino', time: 'Tempo', distance: 'Distância', avgW: 'W médio', technique: 'Técnica', points: 'Pontos',
    aborted: ' (interrompido)',
  },
  zones: {
    zone: 'Zona', watts: 'Watts', purpose: 'Para quê',
    list: [
      { name: 'Regenerativo', use: 'bem leve, para soltar' },
      { name: 'Base', use: 'sessões longas, dá para conversar – a maior parte do treino' },
      { name: 'Ritmo', use: 'puxado, frases inteiras ficam difíceis' },
      { name: 'Limiar', use: 'forte, 2–4 × 8–10 min' },
      { name: 'VO₂máx', use: 'muito forte, 4–6 × 3 min' },
      { name: 'Anaeróbico', use: 'sprints de 20–40 s' },
    ],
    upTo: (w: number) => `até ${w} W`,
    over: (w: number) => `acima de ${w} W`,
  },
  tests: { test: 'Teste', map: 'Potência máxima', ftp: 'Limiar (estimado)', change: 'Variação' },
  training: {
    distLeft: (m: number) => `faltam ${m} m`,
    timeLeft: (t: string) => `faltam ${t}`,
    next: (label: string, w: number) => ` · depois: ${label} (${w} W)`,
    nextFinish: ' · depois: chegada!',
    zone: { ok: 'na meta', warm: 'aquecendo leve', cool: 'soltando leve', ready: 'pronto', pLow: 'mais pressão', sLow: 'aumente o ritmo', sHigh: 'mais calma, deslize mais', pHigh: 'alivie um pouco' },
    target: 'Meta',
    guide: 'Referência',
    approx: 'aprox. ',
    points: 'pontos',
    streak: (n: number) => ` · sequência ${n}`,
    paused: 'Pausa',
    pausedHint: 'Continue remando para retomar o treino',
    waitTitle: 'Bora –',
    waitHint: 'a primeira remada inicia o treino',
    simulation: 'Simulação:',
    easier: '− mais leve',
    harder: '+ mais forte',
    simLevel: (pct: number) => `${pct} % da meta`,
    forceTitle: 'Curva de força – última remada',
    technique: ' / 100 técnica',
    lastStroke: 'Sua última remada',
    targetCurve: 'Curva ideal',
    prevStrokes: '3 remadas anteriores',
    pacerTitle: 'Marcador de ritmo: a figura rema no ritmo-alvo (tecla T mostra/oculta)',
    time: 'Tempo', remaining: 'Faltam', distance: 'Distância', power: 'Potência', pace: '/500 m', rate: 'Ritmo', strokes: 'Remadas', kcal: 'kcal',
    end: 'Encerrar treino',
    endConfirm: 'Encerrar o treino agora?',
  },
  game: {
    sprintSoon: 'Sprint em 5 segundos!',
    hold: (w: number) => `Segura! ${w} W`,
    sprintDone: 'Sprint concluído! +50',
    sprintMissed: 'Sprint encerrado – da próxima vez, mais pressão!',
    segment: (label: string, w: number, spm: number) => `${label}: ${w} W · ${spm} remadas/min`,
    connectionLost: 'Conexão com o remo ergômetro perdida – reconectando…',
    metronome: (mode: string) => `Metrônomo: ${mode}`,
    tipInitial: 'A curva aparece depois de cada remada.',
    tipClean: '<span style="color:var(--ok);font-weight:700">Curva limpa</span> – pernas, costas e braços trabalham bem juntos. Continue exatamente assim!',
    tipOff: 'Nenhum erro grave, mas a forma ainda se afasta da ideal – compare sua curva com a curva ideal tracejada.',
    focus: (n: number, short: string) => `Foco técnico (${n} das últimas 10 remadas): ${short}`,
  },
  result: {
    done: 'Conseguiu!',
    ended: 'Treino encerrado',
    testTitle: (w: number) => `Teste de desempenho: ${w} W`,
    testAborted: 'Teste interrompido (cedo demais – só pode ser avaliado a partir do estágio 2)',
    yourResult: 'Seu resultado',
    map: 'Potência máxima (MAP)',
    ftp: 'Limiar (estimado)',
    steps: 'Estágios concluídos',
    peak: 'Pico (1 remada)',
    maxRate: 'Ritmo máx.',
    sinceLast: 'Desde o último teste',
    firstTest: 'primeiro teste',
    explain: '<b>Potência máxima</b> = o estágio mais alto que você sustentou (proporcional ao minuto iniciado). O <b>limiar</b> (≈ 75 %) é a potência ' +
      'que você conseguiria manter por cerca de uma hora. Dela saem suas zonas de treino:',
    note: 'O condicionamento se mede melhor comparando com você mesmo: repita o teste a cada 4–6 semanas nas mesmas condições. Os watts do WP1000 são estimados a partir da ' +
      'calibração e não são diretamente comparáveis com um Concept2 ou outros aparelhos – mas a variação de um teste para o outro é significativa.',
    cards: { time: 'Tempo', distance: 'Distância', avgPower: 'Potência média', avgPace: '/500 m médio', avgRate: 'Ritmo médio', strokes: 'Remadas', kcal: 'kcal', points: 'Pontos', inZone: 'Na meta', avgTechnique: 'Técnica média' },
    bestStroke: 'Sua melhor remada (técnica)',
    segments: 'Trechos',
    segment: 'Trecho', target: 'Meta', actual: 'Real (média)', inZone: 'na meta',
    back: 'Voltar à seleção',
    tipBest: (score: number) => `Melhor remada: ${score} / 100. `,
    tipTop: (text: string) => `Tema mais frequente: ${text}`,
    tipNone: 'Nenhum erro técnico recorrente – excelente!',
    tipNoCurves: 'Nenhuma curva de força recebida.',
    refFromTest: (ref: number, cur: number) => `Ajustar os planos a este resultado: potência base ${ref} W (antes ${cur} W)`,
    refFromTestSaved: 'Salvo ✓ – todos os planos agora usam os valores do seu teste',
    refAdjust: (sug: number, cur: number) => `Ajustar a potência base para ${sug} W (antes ${cur} W)`,
    refSaved: 'Salvo ✓',
  },
  chart: {
    regions: { legs: 'Pernas', back: 'Costas', arms: 'Braços' },
    noStroke: 'Nenhuma remada ainda – a curva aparece depois de cada remada',
    target: 'Ideal',
    peak: (n: number, pct: number) => `Pico ${n} N em ${pct} %`,
    hoverTarget: (n: number) => ` · ideal ${n} N`,
  },
  pacer: {
    paused: 'Pausa',
    ready: 'Pronto – a primeira remada começa',
    catch: 'REMA!',
    forward: 'volta…',
    drive: 'Puxada',
    recovery: 'voltar com calma',
    rate: 'Ritmo',
    you: 'Você',
  },
  scene: { best: 'Recorde', coach: 'Treinador', you: 'Você', zoomed: (m: number) => `Visão: ${m} m (afastada)` },
  metro: { modes: metroModes, stroke: 'Rema.', strokeDrill: 'Rema!', and: 'e' },
  voices: {
    online: 'Vozes naturais (online, recomendadas)',
    local: 'Vozes offline (Piper)',
    browser: 'Vozes do navegador',
    fallback: 'Voz padrão',
    male: 'masculina',
    female: 'feminina',
    traits: { natural: 'muito natural', clear: 'clara', young: 'jovem', deep: 'grave e forte', brisk: 'enérgica', calm: 'calma' },
    drill: 'Instrutor militar',
  },
  /** coach boat as an opponent (plan 9) */
  opponent: {
    label: 'Barco do treinador:',
    title: 'O quanto o barco do treinador compete com você. Marcador de ritmo rema exatamente conforme o plano, como antes.',
    /** aggressiveness 0–3 */
    levels: ['Marcador de ritmo', 'Tranquilo', 'Competitivo', 'Difícil (com ataques)'],
    overtaken: (n: number) => `Ultrapassagem! +${n} pontos`,
    /** spoken lines per coach style */
    friendly: { overtake: ['Ultrapassagem! Ótimo, agora me mantenha atrás de você.', 'Você me passou! Segure a liderança!'], attack: ['Vou acelerar agora – venha comigo se puder!', 'Atenção, vou atacar. Aguente firme!'], passed: ['Passei você. Venha me buscar!', 'Estou na frente – lute!'] } satisfies OpponentLines,
    drill: { overtake: ['Ultrapassagem! Nem pense em me deixar passar de novo!', 'Você me passou! Não afrouxe!'], attack: ['Estou indo atrás de você!', 'Ataque! Aguente!'], passed: ['Lento demais! Passei você!', 'Está vendo minha popa? Venha buscá-la!'] } satisfies OpponentLines,
  },
  coachStyles: { friendly: 'Treinador gentil', drill: 'Instrutor militar' },
  heartRate: {
    title: 'Frequência cardíaca',
    connect: 'Ligar cinta cardíaca',
    /** connection status when the strap has no name */
    device: 'cinta cardíaca',
    tip: 'Opcional: qualquer cinta cardíaca Bluetooth com o sinal padrão de frequência cardíaca (p. ex. Polar H10, Garmin HRM). O treino também funciona sem ela.',
    maxHr: 'Frequência cardíaca máx.',
    birthYear: 'Ano de nascimento',
    maxEstimated: (n: number) => `Máximo estimado: ${n} bpm (208 − 0,7 × idade)`,
    maxSet: (n: number) => `Zonas com base em ${n} bpm`,
    noMax: 'Indica o teu ano de nascimento ou a frequência cardíaca máxima para ver as zonas.',
    bpm: 'bpm',
    avg: 'FC média',
    max: 'FC mais alta',
    history: 'FC média / máx.',
    /** short zone label in the workout display */
    zone: (n: number) => `Z${n}`,
    /** names of zones 1–5 (50–60 % … 90–100 % of the maximum heart rate) */
    zones: ['Muito leve', 'Leve', 'Moderada', 'Intensa', 'Máxima'],
    lost: 'Cinta cardíaca desligada – a ligar de novo …',
  },
  coach,
};

export default pt;
