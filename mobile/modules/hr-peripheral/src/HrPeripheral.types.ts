/** Bluetooth state of the phone, as reported by the native side. */
export type BluetoothState = 'on' | 'off' | 'unauthorized' | 'unsupported' | 'resetting' | 'unknown';

export type PeripheralState = {
  bluetooth: BluetoothState;
  /** the phone is advertising the heart-rate service */
  advertising: boolean;
  /** number of connected devices (e.g. the RowApp browser) that receive heart-rate notifications */
  subscribers: number;
};

/** State of the Apple Watch heart rate on this iPhone (iOS only; always inactive on Android). */
export type WatchState = {
  /** HealthKit exists on this device (false on iPad and Android) */
  available: boolean;
  /** Connect is on, or a workout runs */
  active: boolean;
  /** 'pulse' (Connect, heart rate only), 'workout' (the browser's workout is being recorded), '' none */
  mode: 'pulse' | 'workout' | '';
  /** heart rate from the watch, 0 without a recent one */
  bpm: number;
  /** an Apple Watch is paired with this iPhone */
  paired: boolean;
  /** the RowApp watch app is installed on the paired watch */
  installed: boolean;
  /** the user allowed RowApp to save workouts to Apple Health */
  authorized: boolean;
};

export type HrPeripheralModuleEvents = {
  onWatch: (state: WatchState) => void;
  onState: (state: PeripheralState) => void;
  onSubscribers: (e: { subscribers: number }) => void;
  onError: (e: { message: string }) => void;
  /** a command written by the RowApp browser to the companion service */
  onCommand: (e: { cmd: string }) => void;
};
