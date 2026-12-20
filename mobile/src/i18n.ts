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
  spikeNote: string;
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
  spikeNote: 'Test version: sends a simulated heart rate. Apple Watch support comes next.',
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
  spikeNote: 'Testversion: sendet einen simulierten Puls. Die Apple Watch kommt als Nächstes.',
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
  spikeNote: 'Versión de prueba: envía un pulso simulado. El Apple Watch llegará después.',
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
  spikeNote: 'Version de test : envoie un pouls simulé. L’Apple Watch arrive ensuite.',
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
  spikeNote: 'Versione di prova: invia un battito simulato. L’Apple Watch arriverà dopo.',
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
  spikeNote: 'Versão de teste: envia um pulso simulado. O Apple Watch vem a seguir.',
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
  spikeNote: 'Testversie: stuurt een gesimuleerde hartslag. De Apple Watch volgt hierna.',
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
  spikeNote: 'Wersja testowa: wysyła symulowane tętno. Apple Watch będzie następny.',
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
  spikeNote: '测试版：发送模拟心率。接下来将支持 Apple Watch。',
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
  spikeNote: 'テスト版：シミュレーションの心拍数を送信します。次は Apple Watch に対応します。',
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
