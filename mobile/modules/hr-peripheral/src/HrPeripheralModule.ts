import { NativeModule, requireNativeModule } from 'expo';

import type { HrPeripheralModuleEvents, PeripheralState } from './HrPeripheral.types';

declare class HrPeripheralModule extends NativeModule<HrPeripheralModuleEvents> {
  getState(): PeripheralState;
  /** Add the heart-rate service and advertise under `name`. Asks for Bluetooth permission on first use (iOS). */
  start(name: string): void;
  stop(): void;
  /** Send one Heart Rate Measurement to all subscribers. RR intervals in ms are optional. */
  setHeartRate(bpm: number, rr?: number[] | null): void;
}

export default requireNativeModule<HrPeripheralModule>('HrPeripheral');
