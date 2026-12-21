import { NativeModule, requireNativeModule } from 'expo';

import type { HrPeripheralModuleEvents, PeripheralState, WatchState } from './HrPeripheral.types';

declare class HrPeripheralModule extends NativeModule<HrPeripheralModuleEvents> {
  getState(): PeripheralState;
  /** Add the heart-rate service and advertise under `name`. Asks for Bluetooth permission on first use (iOS). */
  start(name: string): void;
  /** Stop broadcasting. Never ends a watch workout: only the RowApp browser starts and ends workouts. */
  stop(): void;
  /** Send one Heart Rate Measurement to all subscribers. RR intervals in ms are optional. */
  /** Ignored while a watch workout is mirrored: then the watch heart rate is sent natively. */
  setHeartRate(bpm: number, rr?: number[] | null): void;
  getWatchState(): WatchState;
  /** Ask for HealthKit access (iOS), so the browser can start the watch workout later in the background. */
  requestHealthAuthorization(): Promise<void>;
  /** "Connect Apple Watch": ask for HealthKit access and refresh the paired / installed state (iOS). */
  connectWatch(): Promise<void>;
}

export default requireNativeModule<HrPeripheralModule>('HrPeripheral');
