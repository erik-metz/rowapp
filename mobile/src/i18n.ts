/** UI strings of the companion app, in the same 10 languages as the web app. Picked from the phone's language. */
import { getLocales } from 'expo-localization';

export type Locale = 'en' | 'de' | 'es' | 'fr' | 'it' | 'pt' | 'nl' | 'pl' | 'zh-Hans' | 'ja';

export interface Messages {
  title: string;
  bluetooth: { off: string; unauthorized: string; unsupported: string; denied: string; openSettings: string };
  connect: string;
  stop: string;
  bpm: string;
  /** after Connect, when the Apple Watch part is missing */
  watch: { notPaired: string; install: string; endFailed: string };
}

const en: Messages = {
  title: 'RowApp Heart Rate',
  bluetooth: {
    off: 'Bluetooth is off. Turn it on to broadcast.',
    unauthorized: 'RowApp may not use Bluetooth. Allow it in Settings.',
    unsupported: 'This device cannot act as a Bluetooth heart-rate sensor.',
    denied: 'Bluetooth permission was denied.',
    openSettings: 'Open Settings',
  },
  connect: 'Connect',
  stop: 'Stop',
  bpm: 'bpm',
  watch: {
    notPaired: 'No Apple Watch is paired with this iPhone.',
    install: 'Install RowApp on the watch: Watch app → My Watch → Available Apps. Then tap Connect again.',
    endFailed: 'The Apple Watch did not confirm the end. Keep it near the iPhone and tap Stop again.',
  },
};

const de: Messages = {
  title: 'RowApp Herzfrequenz',
  bluetooth: {
    off: 'Bluetooth ist aus. Schalte es ein, um zu senden.',
    unauthorized: 'RowApp darf Bluetooth nicht nutzen. Erlaube es in den Einstellungen.',
    unsupported: 'Dieses Gerät kann nicht als Bluetooth-Pulssensor senden.',
    denied: 'Die Bluetooth-Berechtigung wurde abgelehnt.',
    openSettings: 'Einstellungen öffnen',
  },
  connect: 'Verbinden',
  stop: 'Stopp',
  bpm: 'S/min',
  watch: {
    notPaired: 'Mit diesem iPhone ist keine Apple Watch gekoppelt.',
    install: 'Installiere RowApp auf der Uhr: Watch-App → Meine Watch → Verfügbare Apps. Tippe danach nochmal auf Verbinden.',
    endFailed: 'Die Apple Watch hat das Ende nicht bestätigt. Halte sie in die Nähe des iPhones und tippe nochmal auf Stopp.',
  },
};

const es: Messages = {
  title: 'RowApp Frecuencia cardíaca',
  bluetooth: {
    off: 'El Bluetooth está desactivado. Actívalo para emitir.',
    unauthorized: 'RowApp no puede usar Bluetooth. Permítelo en Ajustes.',
    unsupported: 'Este dispositivo no puede actuar como sensor de pulso Bluetooth.',
    denied: 'Se denegó el permiso de Bluetooth.',
    openSettings: 'Abrir Ajustes',
  },
  connect: 'Conectar',
  stop: 'Detener',
  bpm: 'ppm',
  watch: {
    notPaired: 'No hay ningún Apple Watch enlazado con este iPhone.',
    install: 'Instala RowApp en el reloj: app Watch → Mi reloj → Apps disponibles. Después toca Conectar de nuevo.',
    endFailed: 'El Apple Watch no confirmó el final. Acércalo al iPhone y toca Detener de nuevo.',
  },
};

const fr: Messages = {
  title: 'RowApp Fréquence cardiaque',
  bluetooth: {
    off: 'Le Bluetooth est désactivé. Active-le pour diffuser.',
    unauthorized: 'RowApp n’a pas accès au Bluetooth. Autorise-le dans Réglages.',
    unsupported: 'Cet appareil ne peut pas servir de capteur cardio Bluetooth.',
    denied: 'L’autorisation Bluetooth a été refusée.',
    openSettings: 'Ouvrir Réglages',
  },
  connect: 'Connecter',
  stop: 'Arrêter',
  bpm: 'bpm',
  watch: {
    notPaired: 'Aucune Apple Watch n’est jumelée avec cet iPhone.',
    install: 'Installe RowApp sur la montre : app Watch → Ma montre → Apps disponibles. Touche ensuite à nouveau Connecter.',
    endFailed: 'L’Apple Watch n’a pas confirmé la fin. Approche-la de l’iPhone et touche Arrêter à nouveau.',
  },
};

const it: Messages = {
  title: 'RowApp Frequenza cardiaca',
  bluetooth: {
    off: 'Il Bluetooth è spento. Accendilo per trasmettere.',
    unauthorized: 'RowApp non può usare il Bluetooth. Consentilo in Impostazioni.',
    unsupported: 'Questo dispositivo non può fare da sensore cardio Bluetooth.',
    denied: 'Il permesso Bluetooth è stato negato.',
    openSettings: 'Apri Impostazioni',
  },
  connect: 'Collega',
  stop: 'Ferma',
  bpm: 'bpm',
  watch: {
    notPaired: 'Nessun Apple Watch è abbinato a questo iPhone.',
    install: 'Installa RowApp sull’orologio: app Watch → Il mio orologio → App disponibili. Poi tocca di nuovo Collega.',
    endFailed: 'L’Apple Watch non ha confermato la fine. Avvicinalo all’iPhone e tocca di nuovo Ferma.',
  },
};

const pt: Messages = {
  title: 'RowApp Frequência cardíaca',
  bluetooth: {
    off: 'O Bluetooth está desligado. Ligue-o para transmitir.',
    unauthorized: 'A RowApp não pode usar o Bluetooth. Permita nos Ajustes.',
    unsupported: 'Este dispositivo não pode atuar como sensor de pulso Bluetooth.',
    denied: 'A permissão de Bluetooth foi negada.',
    openSettings: 'Abrir Ajustes',
  },
  connect: 'Ligar',
  stop: 'Parar',
  bpm: 'bpm',
  watch: {
    notPaired: 'Nenhum Apple Watch está emparelhado com este iPhone.',
    install: 'Instala o RowApp no relógio: app Watch → O meu relógio → Apps disponíveis. Depois toca de novo em Ligar.',
    endFailed: 'O Apple Watch não confirmou o fim. Aproxima-o do iPhone e toca novamente em Parar.',
  },
};

const nl: Messages = {
  title: 'RowApp Hartslag',
  bluetooth: {
    off: 'Bluetooth staat uit. Zet het aan om te zenden.',
    unauthorized: 'RowApp mag Bluetooth niet gebruiken. Sta het toe in Instellingen.',
    unsupported: 'Dit apparaat kan niet als Bluetooth-hartslagsensor werken.',
    denied: 'Bluetooth-toestemming is geweigerd.',
    openSettings: 'Instellingen openen',
  },
  connect: 'Verbinden',
  stop: 'Stoppen',
  bpm: 'spm',
  watch: {
    notPaired: 'Er is geen Apple Watch met deze iPhone gekoppeld.',
    install: 'Installeer RowApp op het horloge: Watch-app → Mijn horloge → Beschikbare apps. Tik daarna opnieuw op Verbinden.',
    endFailed: 'De Apple Watch heeft het einde niet bevestigd. Houd hem bij de iPhone en tik nogmaals op Stoppen.',
  },
};

const pl: Messages = {
  title: 'RowApp Tętno',
  bluetooth: {
    off: 'Bluetooth jest wyłączony. Włącz go, aby nadawać.',
    unauthorized: 'RowApp nie może używać Bluetooth. Zezwól w Ustawieniach.',
    unsupported: 'To urządzenie nie może działać jako czujnik tętna Bluetooth.',
    denied: 'Odmówiono uprawnienia Bluetooth.',
    openSettings: 'Otwórz Ustawienia',
  },
  connect: 'Połącz',
  stop: 'Zatrzymaj',
  bpm: 'ud./min',
  watch: {
    notPaired: 'Z tym iPhone’em nie jest sparowany żaden Apple Watch.',
    install: 'Zainstaluj RowApp na zegarku: aplikacja Watch → Mój zegarek → Dostępne aplikacje. Potem dotknij ponownie Połącz.',
    endFailed: 'Apple Watch nie potwierdził zakończenia. Zbliż go do iPhone’a i ponownie stuknij Zatrzymaj.',
  },
};

const zhHans: Messages = {
  title: 'RowApp 心率',
  bluetooth: {
    off: '蓝牙已关闭。请打开蓝牙以开始广播。',
    unauthorized: 'RowApp 无法使用蓝牙。请在设置中允许。',
    unsupported: '此设备无法作为蓝牙心率传感器。',
    denied: '蓝牙权限被拒绝。',
    openSettings: '打开设置',
  },
  connect: '连接',
  stop: '停止',
  bpm: '次/分',
  watch: {
    notPaired: '此 iPhone 未配对 Apple Watch。',
    install: '请在手表上安装 RowApp：Watch App → 我的手表 → 可用的 App。然后再次轻点“连接”。',
    endFailed: 'Apple Watch 未确认结束。请将其靠近 iPhone，然后再次轻点停止。',
  },
};

const ja: Messages = {
  title: 'RowApp 心拍数',
  bluetooth: {
    off: 'Bluetooth がオフです。送信するにはオンにしてください。',
    unauthorized: 'RowApp は Bluetooth を使用できません。設定で許可してください。',
    unsupported: 'このデバイスは Bluetooth 心拍センサーとして動作できません。',
    denied: 'Bluetooth の許可が拒否されました。',
    openSettings: '設定を開く',
  },
  connect: '接続',
  stop: '停止',
  bpm: 'bpm',
  watch: {
    notPaired: 'この iPhone にペアリングされた Apple Watch はありません。',
    install: 'ウォッチに RowApp をインストールしてください：Watch アプリ → マイウォッチ → 利用可能な App。その後もう一度「接続」をタップしてください。',
    endFailed: 'Apple Watch が終了を確認しませんでした。iPhone の近くに置いて、もう一度停止をタップしてください。',
  },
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
