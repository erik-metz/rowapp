/** Bluetooth state of the phone, as reported by the native side. */
export type BluetoothState = 'on' | 'off' | 'unauthorized' | 'unsupported' | 'resetting' | 'unknown';

export type PeripheralState = {
  bluetooth: BluetoothState;
  /** the phone is advertising the heart-rate service */
  advertising: boolean;
  /** number of connected devices (e.g. the RowApp browser) that receive heart-rate notifications */
  subscribers: number;
};

export type HrPeripheralModuleEvents = {
  onState: (state: PeripheralState) => void;
  onSubscribers: (e: { subscribers: number }) => void;
  onError: (e: { message: string }) => void;
};
