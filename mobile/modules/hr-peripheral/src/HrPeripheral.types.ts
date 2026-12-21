/** Bluetooth state of the phone, as reported by the native side. */
export type BluetoothState = 'on' | 'off' | 'unauthorized' | 'unsupported' | 'resetting' | 'unknown';

export type PeripheralState = {
  bluetooth: BluetoothState;
  /** the phone is advertising the heart-rate service */
  advertising: boolean;
  /** number of connected devices (e.g. the RowApp browser) that receive heart-rate notifications */
  subscribers: number;
};

/** Apple Watch workout mirrored to this iPhone (iOS only; always inactive on Android). */
export type WatchState = {
  /** HealthKit exists on this device (false on iPad and Android) */
  available: boolean;
  /** a workout runs on the watch and is mirrored to the phone */
  active: boolean;
  /** what the watch session is for: 'pulse' (Connect, heart rate only), 'workout' (started by the browser), '' none */
  mode: 'pulse' | 'workout' | '';
  /** last heart rate from the watch, 0 if none yet */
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
