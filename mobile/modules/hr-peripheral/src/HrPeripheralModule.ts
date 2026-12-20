import { NativeModule, requireNativeModule } from 'expo';

import type { HrPeripheralModuleEvents, PeripheralState, WatchState } from './HrPeripheral.types';

declare class HrPeripheralModule extends NativeModule<HrPeripheralModuleEvents> {
  getState(): PeripheralState;
  /** Add the heart-rate service and advertise under `name`. Asks for Bluetooth permission on first use (iOS). */
  start(name: string): void;
  stop(): void;
  /** Send one Heart Rate Measurement to all subscribers. RR intervals in ms are optional. */
  /** Ignored while a watch workout is mirrored: then the watch heart rate is sent natively. */
  setHeartRate(bpm: number, rr?: number[] | null): void;
  getWatchState(): WatchState;
  /** Ask for HealthKit access and start the indoor rowing workout on the paired Apple Watch (iOS). */
  startWatchWorkout(): Promise<void>;
  /** Ask for HealthKit access (iOS), so the browser can start the watch workout later in the background. */
  requestHealthAuthorization(): Promise<void>;
  /** "Connect Apple Watch": ask for HealthKit access and refresh the paired / installed state (iOS). */
  connectWatch(): Promise<void>;
  /** Ask the watch to end and save the workout. */
  endWatchWorkout(): void;
  /** "Stop": end the watch workout over every channel and stop broadcasting (iOS; Android only stops). */
  stopAll(): void;
}

export default requireNativeModule<HrPeripheralModule>('HrPeripheral');
