/** UI strings of the companion app, in the same 10 languages as the web app. Picked from the phone's language. */
import { getLocales } from 'expo-localization';

export type Locale = 'en' | 'de' | 'es' | 'fr' | 'it' | 'pt' | 'nl' | 'pl' | 'zh-Hans' | 'ja';

export interface Messages {
  title: string;
  subtitle: string;
  bluetooth: { off: string; unauthorized: string; unsupported: string; denied: string; openSettings: string };
  status: { idle: string; advertising: string; connected: (n: number) => string };
  start: string;
  stop: string;
  testHr: string;
  bpm: string;
  /** how to connect from the RowApp web app; `name` is the name the browser shows */
  howTo: (name: string) => string;
  keepOpen: string;
  /** shown with the test heart rate controls */
  simNote: string;
  watch: { title: string; start: string; end: string; running: string; hint: string; auto: string };
  error: (msg: string) => string;
}

const en: Messages = {
  title: 'RowApp Heart Rate',
  subtitle: 'Sends your heart rate to RowApp like a chest strap.',
  bluetooth: {
    off: 'Bluetooth is off. Turn it on to broadcast.',
    unauthorized: 'RowApp may not use Bluetooth. Allow it in Settings.',
    unsupported: 'This device cannot act as a Bluetooth heart-rate sensor.',
    denied: 'Bluetooth permission was denied.',
    openSettings: 'Open Settings',
  },
  status: {
    idle: 'Not broadcasting',
    advertising: 'Broadcasting – waiting for RowApp',
    connected: (n) => (n === 1 ? 'Connected to RowApp' : `Connected to ${n} devices`),
  },
  start: 'Start broadcasting',
  stop: 'Stop',
  testHr: 'Test heart rate',
  bpm: 'bpm',
  howTo: (name) => `In RowApp in Chrome, tap Connect on the Heart rate card and choose “${name}”.`,
  keepOpen: 'Keep this app open during the workout.',
  simNote: 'Sends a simulated heart rate – only for testing without a watch.',
  watch: {
    title: 'Apple Watch',
    start: 'Start on Apple Watch',
    end: 'End workout',
    running: 'Workout running on the watch',
    hint: 'Or open RowApp on the watch and tap Start workout. The workout is saved to Apple Health.',
    auto: 'The watch workout starts automatically with your first strokes in RowApp and ends with the workout. It is saved to Apple Health.',
  },
  error: (msg) => `Bluetooth error: ${msg}`,
};

const de: Messages = {
  title: 'RowApp Herzfrequenz',
  subtitle: 'Sendet deinen Puls wie ein Brustgurt an RowApp.',
  bluetooth: {
    off: 'Bluetooth ist aus. Schalte es ein, um zu senden.',
    unauthorized: 'RowApp darf Bluetooth nicht nutzen. Erlaube es in den Einstellungen.',
    unsupported: 'Dieses Gerät kann nicht als Bluetooth-Pulssensor senden.',
    denied: 'Die Bluetooth-Berechtigung wurde abgelehnt.',
    openSettings: 'Einstellungen öffnen',
  },
  status: {
    idle: 'Sendet nicht',
    advertising: 'Sendet – wartet auf RowApp',
    connected: (n) => (n === 1 ? 'Mit RowApp verbunden' : `Mit ${n} Geräten verbunden`),
  },
  start: 'Senden starten',
  stop: 'Stopp',
  testHr: 'Test-Puls',
  bpm: 'S/min',
  howTo: (name) => `Tippe in RowApp in Chrome auf der Karte Herzfrequenz auf Verbinden und wähle „${name}“.`,
  keepOpen: 'Lass diese App während des Trainings geöffnet.',
  simNote: 'Sendet einen simulierten Puls – nur zum Testen ohne Uhr.',
  watch: {
    title: 'Apple Watch',
    start: 'Auf der Apple Watch starten',
    end: 'Training beenden',
    running: 'Training läuft auf der Uhr',
    hint: 'Oder öffne RowApp auf der Uhr und tippe auf Training starten. Das Training wird in Apple Health gespeichert.',
    auto: 'Das Training auf der Uhr startet automatisch mit deinen ersten Schlägen in RowApp und endet mit dem Training. Es wird in Apple Health gespeichert.',
  },
  error: (msg) => `Bluetooth-Fehler: ${msg}`,
};

const es: Messages = {
  title: 'RowApp Frecuencia cardíaca',
  subtitle: 'Envía tu pulso a RowApp como una banda de pecho.',
  bluetooth: {
    off: 'El Bluetooth está desactivado. Actívalo para emitir.',
    unauthorized: 'RowApp no puede usar Bluetooth. Permítelo en Ajustes.',
    unsupported: 'Este dispositivo no puede actuar como sensor de pulso Bluetooth.',
    denied: 'Se denegó el permiso de Bluetooth.',
    openSettings: 'Abrir Ajustes',
  },
  status: {
    idle: 'Sin emitir',
    advertising: 'Emitiendo – esperando a RowApp',
    connected: (n) => (n === 1 ? 'Conectado a RowApp' : `Conectado a ${n} dispositivos`),
  },
  start: 'Empezar a emitir',
  stop: 'Detener',
  testHr: 'Pulso de prueba',
  bpm: 'ppm',
  howTo: (name) => `En RowApp en Chrome, toca Conectar en la tarjeta Frecuencia cardíaca y elige «${name}».`,
  keepOpen: 'Mantén esta app abierta durante el entrenamiento.',
  simNote: 'Envía un pulso simulado – solo para probar sin reloj.',
  watch: {
    title: 'Apple Watch',
    start: 'Iniciar en el Apple Watch',
    end: 'Terminar entrenamiento',
    running: 'Entrenamiento en curso en el reloj',
    hint: 'O abre RowApp en el reloj y toca Iniciar entrenamiento. El entrenamiento se guarda en Apple Salud.',
    auto: 'El entrenamiento en el reloj empieza automáticamente con tus primeras paladas en RowApp y termina con el entrenamiento. Se guarda en Apple Salud.',
  },
  error: (msg) => `Error de Bluetooth: ${msg}`,
};

const fr: Messages = {
  title: 'RowApp Fréquence cardiaque',
  subtitle: 'Envoie ton pouls à RowApp comme une ceinture cardio.',
  bluetooth: {
    off: 'Le Bluetooth est désactivé. Active-le pour diffuser.',
    unauthorized: 'RowApp n’a pas accès au Bluetooth. Autorise-le dans Réglages.',
    unsupported: 'Cet appareil ne peut pas servir de capteur cardio Bluetooth.',
    denied: 'L’autorisation Bluetooth a été refusée.',
    openSettings: 'Ouvrir Réglages',
  },
  status: {
    idle: 'Pas de diffusion',
    advertising: 'Diffusion – en attente de RowApp',
    connected: (n) => (n === 1 ? 'Connecté à RowApp' : `Connecté à ${n} appareils`),
  },
  start: 'Démarrer la diffusion',
  stop: 'Arrêter',
  testHr: 'Pouls de test',
  bpm: 'bpm',
  howTo: (name) => `Dans RowApp sous Chrome, touche Connecter sur la carte Fréquence cardiaque et choisis « ${name} ».`,
  keepOpen: 'Garde cette app ouverte pendant l’entraînement.',
  simNote: 'Envoie un pouls simulé – uniquement pour tester sans montre.',
  watch: {
    title: 'Apple Watch',
    start: 'Démarrer sur l’Apple Watch',
    end: 'Terminer l’entraînement',
    running: 'Entraînement en cours sur la montre',
    hint: 'Ou ouvre RowApp sur la montre et touche Démarrer l’entraînement. L’entraînement est enregistré dans Apple Santé.',
    auto: 'L’entraînement sur la montre démarre automatiquement avec tes premiers coups dans RowApp et se termine avec la séance. Il est enregistré dans Apple Santé.',
  },
  error: (msg) => `Erreur Bluetooth : ${msg}`,
};

const it: Messages = {
  title: 'RowApp Frequenza cardiaca',
  subtitle: 'Invia il tuo battito a RowApp come una fascia cardio.',
  bluetooth: {
    off: 'Il Bluetooth è spento. Accendilo per trasmettere.',
    unauthorized: 'RowApp non può usare il Bluetooth. Consentilo in Impostazioni.',
    unsupported: 'Questo dispositivo non può fare da sensore cardio Bluetooth.',
    denied: 'Il permesso Bluetooth è stato negato.',
    openSettings: 'Apri Impostazioni',
  },
  status: {
    idle: 'Non trasmette',
    advertising: 'Trasmette – in attesa di RowApp',
    connected: (n) => (n === 1 ? 'Connesso a RowApp' : `Connesso a ${n} dispositivi`),
  },
  start: 'Avvia trasmissione',
  stop: 'Ferma',
  testHr: 'Battito di prova',
  bpm: 'bpm',
  howTo: (name) => `In RowApp su Chrome, tocca Connetti nella scheda Frequenza cardiaca e scegli «${name}».`,
  keepOpen: 'Tieni aperta questa app durante l’allenamento.',
  simNote: 'Invia un battito simulato – solo per provare senza orologio.',
  watch: {
    title: 'Apple Watch',
    start: 'Avvia su Apple Watch',
    end: 'Termina allenamento',
    running: 'Allenamento in corso sull’orologio',
    hint: 'Oppure apri RowApp sull’orologio e tocca Avvia allenamento. L’allenamento viene salvato in Apple Salute.',
    auto: 'L’allenamento sull’orologio parte automaticamente con le prime palate in RowApp e termina con l’allenamento. Viene salvato in Apple Salute.',
  },
  error: (msg) => `Errore Bluetooth: ${msg}`,
};

const pt: Messages = {
  title: 'RowApp Frequência cardíaca',
  subtitle: 'Envia o seu pulso para a RowApp como uma cinta peitoral.',
  bluetooth: {
    off: 'O Bluetooth está desligado. Ligue-o para transmitir.',
    unauthorized: 'A RowApp não pode usar o Bluetooth. Permita nos Ajustes.',
    unsupported: 'Este dispositivo não pode atuar como sensor de pulso Bluetooth.',
    denied: 'A permissão de Bluetooth foi negada.',
    openSettings: 'Abrir Ajustes',
  },
  status: {
    idle: 'Sem transmitir',
    advertising: 'A transmitir – à espera da RowApp',
    connected: (n) => (n === 1 ? 'Ligado à RowApp' : `Ligado a ${n} dispositivos`),
  },
  start: 'Começar a transmitir',
  stop: 'Parar',
  testHr: 'Pulso de teste',
  bpm: 'bpm',
  howTo: (name) => `Na RowApp no Chrome, toque em Conectar no cartão Frequência cardíaca e escolha “${name}”.`,
  keepOpen: 'Mantenha esta app aberta durante o treino.',
  simNote: 'Envia um pulso simulado – só para testar sem relógio.',
  watch: {
    title: 'Apple Watch',
    start: 'Iniciar no Apple Watch',
    end: 'Terminar treino',
    running: 'Treino a decorrer no relógio',
    hint: 'Ou abra a RowApp no relógio e toque em Iniciar treino. O treino é guardado no Apple Saúde.',
    auto: 'O treino no relógio começa automaticamente com as primeiras remadas na RowApp e termina com o treino. É guardado no Apple Saúde.',
  },
  error: (msg) => `Erro de Bluetooth: ${msg}`,
};

const nl: Messages = {
  title: 'RowApp Hartslag',
  subtitle: 'Stuurt je hartslag naar RowApp zoals een borstband.',
  bluetooth: {
    off: 'Bluetooth staat uit. Zet het aan om te zenden.',
    unauthorized: 'RowApp mag Bluetooth niet gebruiken. Sta het toe in Instellingen.',
    unsupported: 'Dit apparaat kan niet als Bluetooth-hartslagsensor werken.',
    denied: 'Bluetooth-toestemming is geweigerd.',
    openSettings: 'Instellingen openen',
  },
  status: {
    idle: 'Zendt niet',
    advertising: 'Zendt – wacht op RowApp',
    connected: (n) => (n === 1 ? 'Verbonden met RowApp' : `Verbonden met ${n} apparaten`),
  },
  start: 'Zenden starten',
  stop: 'Stoppen',
  testHr: 'Testhartslag',
  bpm: 'spm',
  howTo: (name) => `Tik in RowApp in Chrome op de kaart Hartslag op Verbinden en kies ‘${name}’.`,
  keepOpen: 'Houd deze app open tijdens de training.',
  simNote: 'Stuurt een gesimuleerde hartslag – alleen om te testen zonder horloge.',
  watch: {
    title: 'Apple Watch',
    start: 'Starten op Apple Watch',
    end: 'Training beëindigen',
    running: 'Training loopt op het horloge',
    hint: 'Of open RowApp op het horloge en tik op Training starten. De training wordt bewaard in Apple Gezondheid.',
    auto: 'De training op het horloge start automatisch met je eerste halen in RowApp en stopt met de training. Ze wordt bewaard in Apple Gezondheid.',
  },
  error: (msg) => `Bluetooth-fout: ${msg}`,
};

const pl: Messages = {
  title: 'RowApp Tętno',
  subtitle: 'Wysyła tętno do RowApp jak pas piersiowy.',
  bluetooth: {
    off: 'Bluetooth jest wyłączony. Włącz go, aby nadawać.',
    unauthorized: 'RowApp nie może używać Bluetooth. Zezwól w Ustawieniach.',
    unsupported: 'To urządzenie nie może działać jako czujnik tętna Bluetooth.',
    denied: 'Odmówiono uprawnienia Bluetooth.',
    openSettings: 'Otwórz Ustawienia',
  },
  status: {
    idle: 'Nie nadaje',
    advertising: 'Nadaje – czeka na RowApp',
    connected: (n) => (n === 1 ? 'Połączono z RowApp' : `Połączono z urządzeniami: ${n}`),
  },
  start: 'Zacznij nadawać',
  stop: 'Zatrzymaj',
  testHr: 'Tętno testowe',
  bpm: 'ud./min',
  howTo: (name) => `W RowApp w Chrome dotknij Połącz na karcie Tętno i wybierz „${name}”.`,
  keepOpen: 'Nie zamykaj tej aplikacji podczas treningu.',
  simNote: 'Wysyła symulowane tętno – tylko do testów bez zegarka.',
  watch: {
    title: 'Apple Watch',
    start: 'Uruchom na Apple Watch',
    end: 'Zakończ trening',
    running: 'Trening trwa na zegarku',
    hint: 'Albo otwórz RowApp na zegarku i dotknij Rozpocznij trening. Trening zostanie zapisany w aplikacji Zdrowie.',
    auto: 'Trening na zegarku zaczyna się automatycznie z pierwszymi pociągnięciami w RowApp i kończy razem z treningiem. Zostaje zapisany w aplikacji Zdrowie.',
  },
  error: (msg) => `Błąd Bluetooth: ${msg}`,
};

const zhHans: Messages = {
  title: 'RowApp 心率',
  subtitle: '像胸带一样把你的心率发送给 RowApp。',
  bluetooth: {
    off: '蓝牙已关闭。请打开蓝牙以开始广播。',
    unauthorized: 'RowApp 无法使用蓝牙。请在设置中允许。',
    unsupported: '此设备无法作为蓝牙心率传感器。',
    denied: '蓝牙权限被拒绝。',
    openSettings: '打开设置',
  },
  status: {
    idle: '未广播',
    advertising: '正在广播 – 等待 RowApp',
    connected: (n) => (n === 1 ? '已连接 RowApp' : `已连接 ${n} 台设备`),
  },
  start: '开始广播',
  stop: '停止',
  testHr: '测试心率',
  bpm: '次/分',
  howTo: (name) => `在 Chrome 中的 RowApp 里，点击“心率”卡片上的“连接”，然后选择“${name}”。`,
  keepOpen: '训练期间请保持此应用打开。',
  simNote: '发送模拟心率——仅用于没有手表时的测试。',
  watch: {
    title: 'Apple Watch',
    start: '在 Apple Watch 上开始',
    end: '结束训练',
    running: '手表上的训练进行中',
    hint: '或在手表上打开 RowApp 并点击“开始训练”。训练会保存到 Apple 健康。',
    auto: '手表上的训练会在你于 RowApp 中划出第一桨时自动开始，并随训练结束。训练会保存到 Apple 健康。',
  },
  error: (msg) => `蓝牙错误：${msg}`,
};

const ja: Messages = {
  title: 'RowApp 心拍数',
  subtitle: '胸ベルトのように心拍数を RowApp に送信します。',
  bluetooth: {
    off: 'Bluetooth がオフです。送信するにはオンにしてください。',
    unauthorized: 'RowApp は Bluetooth を使用できません。設定で許可してください。',
    unsupported: 'このデバイスは Bluetooth 心拍センサーとして動作できません。',
    denied: 'Bluetooth の許可が拒否されました。',
    openSettings: '設定を開く',
  },
  status: {
    idle: '送信していません',
    advertising: '送信中 – RowApp を待っています',
    connected: (n) => (n === 1 ? 'RowApp に接続済み' : `${n} 台のデバイスに接続済み`),
  },
  start: '送信を開始',
  stop: '停止',
  testHr: 'テスト心拍数',
  bpm: 'bpm',
  howTo: (name) => `Chrome の RowApp で「心拍数」カードの「接続」をタップし、「${name}」を選んでください。`,
  keepOpen: 'トレーニング中はこのアプリを開いたままにしてください。',
  simNote: 'シミュレーションの心拍数を送信します（ウォッチなしでのテスト専用）。',
  watch: {
    title: 'Apple Watch',
    start: 'Apple Watch で開始',
    end: 'トレーニングを終了',
    running: 'ウォッチでトレーニング中',
    hint: 'または、ウォッチで RowApp を開いて「トレーニングを開始」をタップします。ワークアウトは Apple ヘルスケアに保存されます。',
    auto: 'ウォッチのワークアウトは RowApp での最初のストロークで自動的に始まり、トレーニングの終了とともに終わります。Apple ヘルスケアに保存されます。',
  },
  error: (msg) => `Bluetooth エラー：${msg}`,
};

export const MESSAGES: Record<Locale, Messages> = { en, de, es, fr, it, pt, nl, pl, 'zh-Hans': zhHans, ja };

/** First phone language we support, else English. Chinese maps to Simplified. */
export function pickLocale(tags: string[]): Locale {
  for (const tag of tags) {
    const lang = tag.split('-')[0].toLowerCase();
    if (lang === 'zh') return 'zh-Hans';
    if (lang in MESSAGES) return lang as Locale;
  }
  return 'en';
}

export function messages(): Messages {
  return MESSAGES[pickLocale(getLocales().map((l) => l.languageTag))];
}
