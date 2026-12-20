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
  bpm: string;
  /** how to connect from the RowApp web app; `name` is the name the browser shows */
  howTo: (name: string) => string;
  keepOpen: string;
  watch: {
    title: string;
    running: string;
    connect: string;
    connected: string;
    /** watch connected: how start and end work */
    ready: string;
    notPaired: string;
    install: string;
    /** paired and installed, HealthKit access still missing */
    connectHint: string;
  };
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
  bpm: 'bpm',
  howTo: (name) => `In RowApp in Chrome, tap Connect on the Heart rate card and choose “${name}”.`,
  keepOpen: 'Keep this app open while you connect it in the browser. After that it keeps sending in the background.',
  watch: {
    title: 'Apple Watch',
    running: 'Workout running on the watch',
    connect: 'Connect Apple Watch',
    connected: 'Apple Watch connected',
    ready: 'The watch workout starts automatically with your first strokes in RowApp and ends with the workout. It is saved to Apple Health.',
    notPaired: 'No Apple Watch is paired with this iPhone.',
    install: 'Install RowApp on the watch: Watch app → My Watch → Available Apps. Then tap Connect again.',
    connectHint: 'Allow RowApp to use Apple Health, so RowApp in the browser can start the workout on your watch.',
  },
  error: (msg) => `Error: ${msg}`,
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
  bpm: 'S/min',
  howTo: (name) => `Tippe in RowApp in Chrome auf der Karte Herzfrequenz auf Verbinden und wähle „${name}“.`,
  keepOpen: 'Lass die App offen, während du sie im Browser verbindest. Danach sendet sie auch im Hintergrund weiter.',
  watch: {
    title: 'Apple Watch',
    running: 'Training läuft auf der Uhr',
    connect: 'Apple Watch verbinden',
    connected: 'Apple Watch verbunden',
    ready: 'Das Training auf der Uhr startet automatisch mit deinen ersten Schlägen in RowApp und endet mit dem Training. Es wird in Apple Health gespeichert.',
    notPaired: 'Mit diesem iPhone ist keine Apple Watch gekoppelt.',
    install: 'Installiere RowApp auf der Uhr: Watch-App → Meine Watch → Verfügbare Apps. Tippe danach nochmal auf Verbinden.',
    connectHint: 'Erlaube RowApp den Zugriff auf Apple Health, damit RowApp im Browser das Training auf deiner Uhr starten kann.',
  },
  error: (msg) => `Fehler: ${msg}`,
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
  bpm: 'ppm',
  howTo: (name) => `En RowApp en Chrome, toca Conectar en la tarjeta Frecuencia cardíaca y elige «${name}».`,
  keepOpen: 'Mantén esta app abierta mientras la conectas en el navegador. Después sigue enviando en segundo plano.',
  watch: {
    title: 'Apple Watch',
    running: 'Entrenamiento en curso en el reloj',
    connect: 'Conectar Apple Watch',
    connected: 'Apple Watch conectado',
    ready: 'El entrenamiento en el reloj empieza automáticamente con tus primeras paladas en RowApp y termina con el entrenamiento. Se guarda en Apple Salud.',
    notPaired: 'No hay ningún Apple Watch enlazado con este iPhone.',
    install: 'Instala RowApp en el reloj: app Watch → Mi reloj → Apps disponibles. Después toca Conectar de nuevo.',
    connectHint: 'Permite que RowApp use Apple Salud para que RowApp en el navegador pueda iniciar el entrenamiento en tu reloj.',
  },
  error: (msg) => `Error: ${msg}`,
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
  bpm: 'bpm',
  howTo: (name) => `Dans RowApp sous Chrome, touche Connecter sur la carte Fréquence cardiaque et choisis « ${name} ».`,
  keepOpen: 'Garde cette app ouverte pendant que tu la connectes dans le navigateur. Ensuite, elle continue d’envoyer en arrière-plan.',
  watch: {
    title: 'Apple Watch',
    running: 'Entraînement en cours sur la montre',
    connect: 'Connecter l’Apple Watch',
    connected: 'Apple Watch connectée',
    ready: 'L’entraînement sur la montre démarre automatiquement avec tes premiers coups dans RowApp et se termine avec la séance. Il est enregistré dans Apple Santé.',
    notPaired: 'Aucune Apple Watch n’est jumelée avec cet iPhone.',
    install: 'Installe RowApp sur la montre : app Watch → Ma montre → Apps disponibles. Touche ensuite à nouveau Connecter.',
    connectHint: 'Autorise RowApp à utiliser Apple Santé, pour que RowApp dans le navigateur puisse démarrer l’entraînement sur ta montre.',
  },
  error: (msg) => `Erreur : ${msg}`,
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
  bpm: 'bpm',
  howTo: (name) => `In RowApp su Chrome, tocca Connetti nella scheda Frequenza cardiaca e scegli «${name}».`,
  keepOpen: 'Tieni aperta questa app mentre la colleghi nel browser. Dopo continua a inviare in background.',
  watch: {
    title: 'Apple Watch',
    running: 'Allenamento in corso sull’orologio',
    connect: 'Collega Apple Watch',
    connected: 'Apple Watch collegato',
    ready: 'L’allenamento sull’orologio parte automaticamente con le prime palate in RowApp e termina con l’allenamento. Viene salvato in Apple Salute.',
    notPaired: 'Nessun Apple Watch è abbinato a questo iPhone.',
    install: 'Installa RowApp sull’orologio: app Watch → Il mio orologio → App disponibili. Poi tocca di nuovo Collega.',
    connectHint: 'Consenti a RowApp di usare Apple Salute, così RowApp nel browser può avviare l’allenamento sul tuo orologio.',
  },
  error: (msg) => `Errore: ${msg}`,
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
  bpm: 'bpm',
  howTo: (name) => `Na RowApp no Chrome, toque em Conectar no cartão Frequência cardíaca e escolha “${name}”.`,
  keepOpen: 'Mantém esta app aberta enquanto a ligas no navegador. Depois continua a enviar em segundo plano.',
  watch: {
    title: 'Apple Watch',
    running: 'Treino a decorrer no relógio',
    connect: 'Ligar Apple Watch',
    connected: 'Apple Watch ligado',
    ready: 'O treino no relógio começa automaticamente com as tuas primeiras remadas no RowApp e termina com o treino. É guardado no Apple Saúde.',
    notPaired: 'Nenhum Apple Watch está emparelhado com este iPhone.',
    install: 'Instala o RowApp no relógio: app Watch → O meu relógio → Apps disponíveis. Depois toca de novo em Ligar.',
    connectHint: 'Permite que o RowApp use o Apple Saúde, para que o RowApp no navegador possa iniciar o treino no teu relógio.',
  },
  error: (msg) => `Erro: ${msg}`,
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
  bpm: 'spm',
  howTo: (name) => `Tik in RowApp in Chrome op de kaart Hartslag op Verbinden en kies ‘${name}’.`,
  keepOpen: 'Houd deze app open terwijl je hem in de browser verbindt. Daarna blijft hij op de achtergrond verzenden.',
  watch: {
    title: 'Apple Watch',
    running: 'Training loopt op het horloge',
    connect: 'Apple Watch verbinden',
    connected: 'Apple Watch verbonden',
    ready: 'De training op het horloge start automatisch met je eerste halen in RowApp en stopt met de training. Hij wordt bewaard in Apple Gezondheid.',
    notPaired: 'Er is geen Apple Watch met deze iPhone gekoppeld.',
    install: 'Installeer RowApp op het horloge: Watch-app → Mijn horloge → Beschikbare apps. Tik daarna opnieuw op Verbinden.',
    connectHint: 'Sta RowApp toe Apple Gezondheid te gebruiken, zodat RowApp in de browser de training op je horloge kan starten.',
  },
  error: (msg) => `Fout: ${msg}`,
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
  bpm: 'ud./min',
  howTo: (name) => `W RowApp w Chrome dotknij Połącz na karcie Tętno i wybierz „${name}”.`,
  keepOpen: 'Nie zamykaj tej aplikacji, gdy łączysz ją w przeglądarce. Potem wysyła dalej w tle.',
  watch: {
    title: 'Apple Watch',
    running: 'Trening trwa na zegarku',
    connect: 'Połącz Apple Watch',
    connected: 'Apple Watch połączony',
    ready: 'Trening na zegarku zaczyna się automatycznie od pierwszych pociągnięć w RowApp i kończy razem z treningiem. Zapisuje się w aplikacji Zdrowie.',
    notPaired: 'Z tym iPhone’em nie jest sparowany żaden Apple Watch.',
    install: 'Zainstaluj RowApp na zegarku: aplikacja Watch → Mój zegarek → Dostępne aplikacje. Potem dotknij ponownie Połącz.',
    connectHint: 'Pozwól RowApp korzystać z aplikacji Zdrowie, aby RowApp w przeglądarce mógł uruchomić trening na zegarku.',
  },
  error: (msg) => `Błąd: ${msg}`,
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
  bpm: '次/分',
  howTo: (name) => `在 Chrome 中的 RowApp 里，点击“心率”卡片上的“连接”，然后选择“${name}”。`,
  keepOpen: '在浏览器中连接时请保持此 App 打开。之后它会在后台继续发送。',
  watch: {
    title: 'Apple Watch',
    running: '手表上的训练进行中',
    connect: '连接 Apple Watch',
    connected: 'Apple Watch 已连接',
    ready: '手表上的训练会在你于 RowApp 中划出第一桨时自动开始，并随训练结束。训练会保存到 Apple 健康。',
    notPaired: '此 iPhone 未配对 Apple Watch。',
    install: '请在手表上安装 RowApp：Watch App → 我的手表 → 可用的 App。然后再次轻点“连接”。',
    connectHint: '请允许 RowApp 使用 Apple 健康，这样浏览器中的 RowApp 就能在你的手表上开始训练。',
  },
  error: (msg) => `错误：${msg}`,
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
  bpm: 'bpm',
  howTo: (name) => `Chrome の RowApp で「心拍数」カードの「接続」をタップし、「${name}」を選んでください。`,
  keepOpen: 'ブラウザで接続する間はこのアプリを開いたままにしてください。その後はバックグラウンドで送信を続けます。',
  watch: {
    title: 'Apple Watch',
    running: 'ウォッチでトレーニング中',
    connect: 'Apple Watch を接続',
    connected: 'Apple Watch 接続済み',
    ready: 'ウォッチのワークアウトは RowApp での最初のストロークで自動的に始まり、トレーニングの終了とともに終わります。Apple ヘルスケアに保存されます。',
    notPaired: 'この iPhone にペアリングされた Apple Watch はありません。',
    install: 'ウォッチに RowApp をインストールしてください：Watch アプリ → マイウォッチ → 利用可能な App。その後もう一度「接続」をタップしてください。',
    connectHint: 'RowApp に Apple ヘルスケアの使用を許可すると、ブラウザの RowApp がウォッチでワークアウトを開始できます。',
  },
  error: (msg) => `エラー：${msg}`,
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
