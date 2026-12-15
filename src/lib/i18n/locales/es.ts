/** Spanish (Spain). */
import type { CoachTexts, IssueKey, Phrases } from '../../coach/phrases';
import type { Intensity, SegName, Segment } from '../../training/plan';
import type { MetroMode } from '../../audio/metronome';
import type { OpponentLines } from '../../training/opponent';
import type { Messages } from './en';

const segName: Record<SegName, string> = {
  warm: 'Calentamiento', base: 'Ritmo constante', build: 'Progresión', sprint: 'Sprint', work: 'Intervalo', rest: 'Recuperación', cool: 'Vuelta a la calma', step: 'Escalón',
};

const issues: CoachTexts['issues'] = {
  startSlow: { short: 'aplica la fuerza antes', text: '<b>Inicio indeciso:</b> La fuerza llega tarde. No tires más fuerte: aplica la misma fuerza antes. Agarra el puño y empuja con las piernas al instante, sin ir cogiendo impulso.',
    say: ['No más fuerte, solo antes. Empuja con las piernas justo en el ataque.', 'La misma fuerza, pero desde el principio de la palada.'] },
  latePeak: { short: 'antes con las piernas', text: '<b>El pico de fuerza llega tarde:</b> Empuja antes y con más explosividad con las piernas, en lugar de empezar tirando con la espalda.',
    say: ['Empuja antes con las piernas. La palada empieza con las piernas, no con la espalda.', 'Más piernas al principio. Brazos todavía estirados.'] },
  earlyDrop: { short: 'mantén la presión tras las piernas', text: '<b>La fuerza cae después de las piernas:</b> Abre el tronco antes y mantén la presión hasta que entren los brazos.',
    say: ['Después de las piernas, abre el tronco y mantén la presión.', 'No aflojes cuando estires las piernas. Échate atrás y sigue tirando.'] },
  dip: { short: 'transición fluida piernas → espalda', text: '<b>Bache en el medio:</b> El paso de piernas a tronco no es fluido. Abre el tronco mientras las piernas siguen empujando.',
    say: ['Transición fluida. Abre el tronco mientras las piernas siguen empujando.', 'Sin pausa entre piernas y tronco. Todo en un solo movimiento.'] },
  abruptEnd: { short: 'termina con los brazos', text: '<b>La fuerza se corta de golpe:</b> Lleva los brazos activamente hasta el cuerpo en lugar de cortar la palada.',
    say: ['Al final, lleva los brazos hasta el abdomen.', 'Termina la palada del todo. Manos hasta el cuerpo.'] },
  jagged: { short: 'presión uniforme', text: '<b>Curva irregular:</b> Aplica la presión de forma uniforme y controlada, sin tirones.',
    say: ['Tira de forma uniforme, sin tirones.'] },
  rushed: { short: 'sube el carro con calma', text: '<b>Demasiado rápido hacia delante:</b> La recuperación debe durar el doble que la pasada. Primero salen las manos, luego el tronco y después flexionas las piernas.',
    say: ['Sube el carro con calma. Primero manos, luego tronco, luego piernas.', 'Más tiempo en la recuperación. Saca primero las manos y luego avanza despacio.'] },
  armsEarly: { short: 'brazos estirados', text: '<b>Los brazos tiran demasiado pronto:</b> Al principio apenas llega fuerza. Mantén los brazos estirados hasta que las piernas estén casi extendidas.',
    say: ['Brazos estirados hasta extender las piernas. Solo entonces tira con los brazos.'] },
};

const friendly: Phrases = {
  ready: () => 'Entrenamiento listo. La primera palada pone en marcha el reloj.',
  go: (s: Segment) => `Vamos allá. ${segName[s.name]}.`,
  seg: (s: Segment) => s.kind === 'warm' ? `Calentamiento. Muy suave, ritmo ${s.spm}, unos ${s.watt} vatios.` : s.kind === 'step' ? (s.n === 1 ? `Empieza el test. Escalón 1. ${s.watt} vatios. Cada minuto será un poco más duro.` : `Escalón ${s.n}. ${s.watt} vatios.`)
    : `${segName[s.kind]}. Ritmo ${s.spm}. Potencia ${s.watt} vatios.`,
  testLow: (s: Segment) => [`¡Aguanta! ${s.watt} vatios. Todavía no te rindas.`, `¡Sigue ahí! Empuja fuerte con las piernas. ${s.watt} vatios.`],
  testEnd: (w: number) => `Test terminado. Tu potencia máxima: ${w} vatios. Ahora rema suave unos minutos.`,
  sprintSoon: (s: Segment) => `Sprint en 5 segundos. Ritmo ${s.spm}. Potencia ${s.watt} vatios.`,
  sprintDone: () => 'Sprint completado. Muy bien.',
  sprintMiss: () => 'Sprint terminado. La próxima vez, un poco más de presión.',
  finish: () => '¡Conseguido! Gran entrenamiento.',
  aborted: () => 'Entrenamiento terminado.',
  pLow: (s: Segment) => [`Más presión. Objetivo: ${s.watt} vatios.`, `Empuja más fuerte con las piernas. ${s.watt} vatios.`],
  sLow: (s: Segment) => [`Sube el ritmo a ${s.spm}.`, `Un poco más ágil hacia delante. Ritmo ${s.spm}.`],
  sHigh: (s: Segment) => [`Con calma. Ritmo ${s.spm}. Deja que el barco corra.`, `Menos paladas, pero más fuertes. Ritmo ${s.spm}.`],
  pHigh: (s: Segment) => [`Afloja un poco. Con ${s.watt} vatios basta.`],
  issue: (k: IssueKey) => issues[k].say,
  good: () => ['Palada muy limpia. Sigue así.', 'Buena curva. Justo así.', 'Buen ritmo. Mantenlo.'],
  test: () => 'Sprint en 5 segundos. Ritmo 27. Potencia 81 vatios. Empuja antes con las piernas.',
};

const drillIssues: Partial<Record<IssueKey, string[]>> = {
  startSlow: ['¡No más fuerte, antes! ¡Piernas en el ataque, ya!', '¡La misma fuerza, pero ya! ¡Nada de coger impulso!'],
  latePeak: ['¡Antes con las piernas! ¡La palada empieza con las piernas, no con la espalda!', '¡Piernas primero! ¿Cuántas veces te lo tengo que decir?'],
  earlyDrop: ['¡No te relajes después de las piernas! ¡Tronco atrás y sigue tirando!', '¡Mantén la presión! ¡Hasta el final, no hasta la mitad!'],
  dip: ['¡Una palada, un movimiento! ¡Sin pausa entre piernas y tronco!', '¡Fluido! ¡Abre el tronco mientras las piernas empujan!'],
  abruptEnd: ['¡Tira hasta el abdomen! ¡Aquí no se hacen las cosas a medias!', '¡Brazos hasta el final! ¡Del todo! ¡Hasta el cuerpo!'],
  jagged: ['¡Tira uniforme! ¡No des tirones como un novato!'],
  rushed: ['¡No corras hacia delante! ¡Manos, tronco, luego piernas! ¡En ese orden!', '¡Con calma hacia delante! ¡La fuerza va en la pasada, no en la vuelta!'],
  armsEarly: ['¡Brazos estirados! ¡Primero piernas, luego brazos! ¡Instrucción básica!'],
};

const drill: Phrases = {
  ready: () => '¡Atención! ¡A los carros! La primera palada pone en marcha el reloj. Empezamos suave.',
  go: (s: Segment) => s.kind === 'warm' ? '¡En marcha! Remo suave, a calentar esos músculos.' : `¡Vamos, vamos, vamos! ¡${segName[s.name]}! ¡En marcha!`,
  seg: (s: Segment) => ({
    warm: `Calentamiento. Ritmo ${s.spm}, unos ${s.watt} vatios. Suave, todavía sin apretar.`,
    base: `¡Ritmo constante! ¡Ritmo ${s.spm}! ¡${s.watt} vatios! ¡Sin excusas!`,
    work: `¡Intervalo! ¡Ritmo ${s.spm}! ¡${s.watt} vatios! ¡Ahora toca trabajar!`,
    sprint: `¡Sprint! ¡Ritmo ${s.spm}! ¡${s.watt} vatios! ¡Dalo todo!`,
    rest: `¡Recuperación! Ritmo ${s.spm}. ¡Respira, pero no te duermas!`,
    cool: `Vuelta a la calma. Ritmo ${s.spm}. Rema suave. Te lo has ganado.`,
    step: s.n === 1 ? `¡Empieza el test! ¡Escalón 1! ¡${s.watt} vatios! ¡Cada minuto subimos!` : `¡Escalón ${s.n}! ¡${s.watt} vatios! ¡Sigue!`,
  })[s.kind],
  testLow: (s: Segment) => [`¡Aguanta! ¡${s.watt} vatios! ¡Ahora no te rindes!`, `¡Aprieta los dientes! ¡${s.watt} vatios! ¡El dolor es la debilidad saliendo del cuerpo!`],
  testEnd: (w: number) => `¡Test terminado! ¡${w} vatios de potencia máxima! ¡Ahora rema suave, recluta!`,
  sprintSoon: (s: Segment) => `¡Sprint en 5 segundos! ¡Prepárate! ¡${s.watt} vatios, ritmo ${s.spm}!`,
  sprintDone: () => '¡Sprint completado! ¡Nada mal, recluta!',
  sprintMiss: () => '¡Eso no ha sido un sprint, ha sido un paseo! ¡En el próximo quiero ver más!',
  finish: () => '¡Conseguido! ¡Buen trabajo, recluta! ¡Rompan filas!',
  aborted: () => '¿Te rindes? ¡No lo olvidaré!',
  pLow: (s: Segment) => [`¡Más presión! ¡${s.watt} vatios! ¡Esto no es una merienda!`, `¡Piernas! ¡Empuja esa agua! ¡${s.watt} vatios!`, `¿Eso es todo? ¡Quiero ver ${s.watt} vatios!`],
  sLow: (s: Segment) => [`¡Más rápido! ¡Ritmo ${s.spm}! ¡Vamos, vamos!`, `¡Ritmo! ¡${s.spm}! ¡No te duermas!`],
  sHigh: (s: Segment) => [`¡Sin prisas! ¡Ritmo ${s.spm}! ¡Fuerza, no nervios!`, `¡Más despacio hacia delante! ¡Ritmo ${s.spm}! ¡Nadie te persigue!`],
  pHigh: (s: Segment) => [`¡Tranquilo, tigre! Con ${s.watt} vatios basta. ¡Guárdalo para el sprint!`],
  issue: (k: IssueKey) => drillIssues[k] || issues[k].say,
  good: () => ['¡Limpio! ¡Así lo quiero ver!', '¡Eso es! ¡Sigue exactamente así!', '¡Eso sí es una palada! ¡Sigue así!'],
  test: () => '¡Sprint en 5 segundos! ¡Prepárate! ¡Más presión! ¡Esto no es una merienda!',
};

const coach: CoachTexts = {
  issues, friendly, drill,
  easy: {
    sHigh: (s: Segment) => `Con calma, sin estrés. Ritmo de unos ${s.spm}.`,
    pHigh: (s: Segment) => s.kind === 'warm' ? 'Empieza despacio. Todavía es el calentamiento.' : 'Rema suave, ya no aprietes.',
  },
};

const intensity: Record<Intensity, { name: string; text: string }> = {
  easy: { name: 'Suave', text: 'Relajado, ritmo tranquilo, algunas progresiones cortas' },
  mod: { name: 'Moderado', text: 'Remo constante con sprints regulares de 30 s' },
  hard: { name: 'Intenso', text: 'Intervalos por encima de tu potencia base y sprints duros' },
};

const metroModes: Record<MetroMode, string> = { off: 'Apagado', click: 'Clic', stroke: '«¡Rema!»', andStroke: '«Y… ¡rema!»' };

const es: Messages = {
  app: {
    subtitle: 'Entrenamiento con barco entrenador, sprints y análisis de la curva de fuerza para tu WP1000',
    description: 'Entrenamiento de remo como juego: barco entrenador, sprints y análisis de la curva de fuerza para el remoergómetro de agua inteligente',
    language: 'Idioma',
  },
  conn: {
    idle: 'sin conexión',
    searching: 'buscando…',
    connecting: 'conectando…',
    connected: (name: string) => `conectado a ${name}`,
    device: 'remoergómetro',
    failed: 'fallo de conexión: inténtalo de nuevo',
    lost: 'conexión perdida: reconectando…',
    sim: 'simulación activa',
    noBluetooth: 'Este navegador no tiene Web Bluetooth. Usa Chrome (en Brave, activa brave://flags/#brave-web-bluetooth-api).',
  },
  setup: {
    machine: 'Remoergómetro',
    connect: 'Conectar remoergómetro',
    simulate: 'Probar sin aparato (simulación)',
    tip: 'Consejo: tira una vez del puño antes para que el ESP32 se active. Cierra la web app de ESP Rowing Monitor en otras pestañas.',
    workout: 'Entrenamiento',
    byTime: 'Por tiempo',
    byDistance: 'Por distancia',
    fitnessTest: 'Test de rendimiento',
    customValue: 'valor propio',
    minutes: 'minutos',
    metres: 'metros',
    plan: 'Tu plan',
    legendWork: 'Sprint / intervalo',
    refLabel: 'Tu potencia base (moderada):',
    refNote: 'vatios: de aquí salen todos los objetivos. El test de rendimiento la determina con más precisión.',
    best: 'Competir contra mi mejor marca (si existe)',
    voice: 'Avisos por voz',
    metronome: 'Metrónomo:',
    metronomeTitle: 'Marca el ritmo objetivo (durante el entrenamiento se cambia con la tecla M)',
    coach: 'Entrenador:',
    voiceLabel: 'Voz:',
    speed: 'Velocidad:',
    rates: { calm: 'tranquila', normal: 'normal', brisk: 'rápida' },
    sample: '▶ Probar',
    loading: '⏳ cargando…',
    playing: '🔊 sonando',
    voiceError: (detail: string) => `Error: ${detail}`,
    audioBlocked: 'Sonido bloqueado: haz clic una vez en la página',
    start: 'Empezar entrenamiento',
    fitnessHistory: 'Tu evolución',
    planSummary: (p) =>
      `<b>${p.label}</b>: unos ${p.total} min, el barco entrenador recorre ${p.coachDist}.<br>` +
      `${p.warm} de calentamiento, ${p.main} de parte principal` +
      (p.sprints ? ` con ${p.sprints.n} × ${p.sprints.name} (${p.sprints.secs} s, ${p.sprints.watt} W, ${p.sprints.spm}/min)` : '') +
      ` y ${p.cool} de vuelta a la calma.` +
      (p.target ? ` Objetivo principal: ${p.target.watt} W a ${p.target.spm} paladas/min (${p.target.pace} /500 m).` : '') +
      (p.best ? `<br>Mejor marca en este entrenamiento: ${p.best.time} · ${p.best.dist}; el barco morado la repite.` : ''),
    testIntro: (p) =>
      `<b>Test por escalones</b>: averigua la potencia máxima que alcanzas y ajusta después todos los planes de entrenamiento.<br>` +
      `5 min de calentamiento; después empieza el escalón 1 con <b>${p.start} W</b>. Cada minuto se añaden <b>${p.inc} W</b> (el ritmo también sube). Rema hasta que no puedas mantener el escalón: ` +
      `el test termina solo si pasas 15 s claramente por debajo del objetivo o dejas de remar. Lo normal son 8–12 minutos de test.<br>` +
      `<span class="muted" style="font-size:14px">Hazlo descansado y no justo después de comer, y solo si estás sano: para de inmediato si notas mareo, dolor en el pecho o falta de aire. Los escalones dependen de tu potencia base configurada (${p.ref} W).</span>`,
  },
  intensity,
  segName,
  planLabel: { test: 'Test de rendimiento', minutes: (n: number) => `${n} min` },
  history: {
    title: 'Últimos entrenamientos', date: 'Fecha', workout: 'Entrenamiento', time: 'Tiempo', distance: 'Distancia', avgW: 'W medios', technique: 'Técnica', points: 'Puntos',
    aborted: ' (interrumpido)',
  },
  zones: {
    zone: 'Zona', watts: 'Vatios', purpose: 'Para qué',
    list: [
      { name: 'Regeneración', use: 'muy suave, para soltar' },
      { name: 'Resistencia', use: 'sesiones largas, se puede hablar: la mayor parte del entrenamiento' },
      { name: 'Tempo', use: 'ágil, cuesta decir frases completas' },
      { name: 'Umbral', use: 'duro, 2–4 × 8–10 min' },
      { name: 'VO₂máx', use: 'muy duro, 4–6 × 3 min' },
      { name: 'Anaeróbica', use: 'sprints de 20–40 s' },
    ],
    upTo: (w: number) => `hasta ${w} W`,
    over: (w: number) => `más de ${w} W`,
  },
  tests: { test: 'Test', map: 'Potencia máxima', ftp: 'Umbral (estimado)', change: 'Cambio' },
  training: {
    distLeft: (m: number) => `faltan ${m} m`,
    timeLeft: (t: string) => `faltan ${t}`,
    next: (label: string, w: number) => ` · después: ${label} (${w} W)`,
    nextFinish: ' · después: ¡meta!',
    zone: { ok: 'en objetivo', warm: 'calentar suave', cool: 'soltar suave', ready: 'listo', pLow: 'más presión', sLow: 'sube el ritmo', sHigh: 'más calma, desliza más', pHigh: 'afloja un poco' },
    target: 'Objetivo',
    guide: 'Referencia',
    approx: 'aprox. ',
    points: 'puntos',
    streak: (n: number) => ` · racha ${n}`,
    paused: 'Pausa',
    pausedHint: 'Sigue remando para continuar el entrenamiento',
    waitTitle: '¡Adelante!',
    waitHint: 'la primera palada inicia el entrenamiento',
    simulation: 'Simulación:',
    easier: '− más suave',
    harder: '+ más fuerte',
    simLevel: (pct: number) => `${pct} % del objetivo`,
    forceTitle: 'Curva de fuerza – última palada',
    technique: ' / 100 técnica',
    lastStroke: 'Tu última palada',
    targetCurve: 'Curva objetivo',
    prevStrokes: '3 paladas anteriores',
    pacerTitle: 'Marcador de ritmo: la figura rema al ritmo objetivo (la tecla T la muestra/oculta)',
    time: 'Tiempo', remaining: 'Faltan', distance: 'Distancia', power: 'Potencia', pace: '/500 m', rate: 'Ritmo', strokes: 'Paladas', kcal: 'kcal',
    end: 'Terminar entrenamiento',
    endConfirm: '¿Terminar el entrenamiento ahora?',
  },
  game: {
    sprintSoon: '¡Sprint en 5 segundos!',
    hold: (w: number) => `¡Aguanta! ${w} W`,
    sprintDone: '¡Sprint completado! +50',
    sprintMissed: 'Sprint terminado: ¡la próxima vez, más presión!',
    segment: (label: string, w: number, spm: number) => `${label}: ${w} W · ${spm} paladas/min`,
    connectionLost: 'Conexión con el remoergómetro perdida: reconectando…',
    metronome: (mode: string) => `Metrónomo: ${mode}`,
    tipInitial: 'La curva aparece después de cada palada.',
    tipClean: '<span style="color:var(--ok);font-weight:700">Curva limpia</span>: piernas, espalda y brazos trabajan bien juntos. ¡Sigue exactamente así!',
    tipOff: 'Ningún error grave, pero la forma aún se aleja del objetivo: compara tu curva con la curva objetivo discontinua.',
    focus: (n: number, short: string) => `Foco técnico (${n} de las últimas 10 paladas): ${short}`,
  },
  result: {
    done: '¡Conseguido!',
    ended: 'Entrenamiento terminado',
    testTitle: (w: number) => `Test de rendimiento: ${w} W`,
    testAborted: 'Test interrumpido (demasiado pronto: solo se evalúa a partir del escalón 2)',
    yourResult: 'Tu resultado',
    map: 'Potencia máxima (MAP)',
    ftp: 'Umbral (estimado)',
    steps: 'Escalones superados',
    peak: 'Pico (1 palada)',
    maxRate: 'Ritmo máx.',
    sinceLast: 'Desde el último test',
    firstTest: 'primer test',
    explain: '<b>Potencia máxima</b> = el escalón más alto que mantuviste (proporcional en el minuto empezado). El <b>umbral</b> (≈ 75 %) es la potencia ' +
      'que podrías mantener durante una hora aproximadamente. De ahí salen tus zonas de entrenamiento:',
    note: 'Tu forma física se mide mejor contra ti mismo: repite el test cada 4–6 semanas en las mismas condiciones. Los vatios del WP1000 se estiman a partir de la ' +
      'calibración y no son directamente comparables con un Concept2 u otros aparatos, pero los cambios de un test a otro sí son significativos.',
    cards: { time: 'Tiempo', distance: 'Distancia', avgPower: 'Potencia media', avgPace: '/500 m medio', avgRate: 'Ritmo medio', strokes: 'Paladas', kcal: 'kcal', points: 'Puntos', inZone: 'En objetivo', avgTechnique: 'Técnica media' },
    bestStroke: 'Tu mejor palada (técnica)',
    segments: 'Tramos',
    segment: 'Tramo', target: 'Objetivo', actual: 'Real (media)', inZone: 'en objetivo',
    back: 'Volver a la selección',
    tipBest: (score: number) => `Mejor palada: ${score} / 100. `,
    tipTop: (text: string) => `Tema más frecuente: ${text}`,
    tipNone: 'Ningún error técnico recurrente: ¡genial!',
    tipNoCurves: 'No se recibieron curvas de fuerza.',
    refFromTest: (ref: number, cur: number) => `Ajustar los planes a este resultado: potencia base ${ref} W (antes ${cur} W)`,
    refFromTestSaved: 'Guardado ✓: todos los planes usan ahora tus valores del test',
    refAdjust: (sug: number, cur: number) => `Ajustar la potencia base a ${sug} W (antes ${cur} W)`,
    refSaved: 'Guardado ✓',
  },
  chart: {
    regions: { legs: 'Piernas', back: 'Espalda', arms: 'Brazos' },
    noStroke: 'Aún no hay paladas: la curva aparece después de cada palada',
    target: 'Objetivo',
    peak: (n: number, pct: number) => `Pico ${n} N al ${pct} %`,
    hoverTarget: (n: number) => ` · objetivo ${n} N`,
  },
  pacer: {
    paused: 'Pausa',
    ready: 'Listo: la primera palada arranca',
    catch: '¡REMA!',
    forward: 'adelante…',
    drive: 'Pasada',
    recovery: 'volver con calma',
    rate: 'Ritmo',
    you: 'Tú',
  },
  scene: { best: 'Mejor marca', coach: 'Entrenador', you: 'Tú', zoomed: (m: number) => `Vista: ${m} m (alejada)` },
  metro: { modes: metroModes, stroke: 'Rema.', strokeDrill: '¡Rema!', and: 'y' },
  voices: {
    online: 'Voces naturales (online, recomendadas)',
    local: 'Voces sin conexión (Piper)',
    browser: 'Voces del navegador',
    fallback: 'Voz predeterminada',
    male: 'masculina',
    female: 'femenina',
    traits: { natural: 'muy natural', clear: 'clara', young: 'joven', deep: 'grave y potente', brisk: 'enérgica', calm: 'tranquila' },
    drill: 'Instructor militar',
  },
  /** coach boat as an opponent (plan 9) */
  opponent: {
    label: 'Barco del entrenador:',
    title: 'Cuánto compite contigo el barco del entrenador. Marcapasos rema exactamente según el plan, como antes.',
    /** aggressiveness 0–3 */
    levels: ['Marcapasos', 'Tranquilo', 'Competitivo', 'Duro (con ataques)'],
    overtaken: (n: number) => `¡Adelantado! +${n} puntos`,
    /** spoken lines per coach style */
    friendly: { overtake: ['¡Adelantado! Genial, ahora mantenme detrás.', '¡Me has pasado! ¡Mantén la ventaja!'], attack: ['Voy a apretar ahora. ¡Ven conmigo si puedes!', 'Atención, ataco. ¡Aguanta conmigo!'], passed: ['Te he pasado. ¡Recupera tu sitio!', 'Voy delante. ¡Lucha!'] } satisfies OpponentLines,
    drill: { overtake: ['¡Adelantado! ¡Ni se te ocurra dejarme pasar otra vez!', '¡Me has pasado! ¡No aflojes!'], attack: ['¡Voy a por ti!', '¡Ataque! ¡Aguanta!'], passed: ['¡Demasiado lento! ¡Te he pasado!', '¿Ves mi popa? ¡Ven a por ella!'] } satisfies OpponentLines,
  },
  coachStyles: { friendly: 'Entrenador amable', drill: 'Instructor militar' },
  heartRate: {
    title: 'Frecuencia cardíaca',
    connect: 'Conectar banda de pecho',
    /** connection status when the strap has no name */
    device: 'banda de pecho',
    tip: 'Opcional: cualquier banda de pecho Bluetooth con la señal estándar de frecuencia cardíaca (p. ej., Polar H10, Garmin HRM). El entrenamiento funciona también sin ella.',
    maxHr: 'Frecuencia cardíaca máxima',
    birthYear: 'Año de nacimiento',
    maxEstimated: (n: number) => `Máximo estimado: ${n} ppm (208 − 0,7 × edad)`,
    maxSet: (n: number) => `Zonas basadas en ${n} ppm`,
    noMax: 'Introduce tu año de nacimiento o tu frecuencia cardíaca máxima para ver las zonas.',
    bpm: 'ppm',
    avg: 'FC media',
    max: 'FC máxima',
    history: 'FC media / máx.',
    /** short zone label in the workout display */
    zone: (n: number) => `Z${n}`,
    /** names of zones 1–5 (50–60 % … 90–100 % of the maximum heart rate) */
    zones: ['Muy suave', 'Suave', 'Moderada', 'Intensa', 'Máxima'],
    lost: 'Banda de pecho desconectada – reconectando …',
  },
  coach,
};

export default es;
