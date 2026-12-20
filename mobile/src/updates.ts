/** Over-the-air updates (EAS Update, channel "production"). Only JS and assets change this way; native code
 *  (Swift/Kotlin, watch app) needs a new store build – the fingerprint runtime version keeps the two apart. */
import * as Updates from 'expo-updates';

import HrPeripheral from '../modules/hr-peripheral';

/** Download a newer update and apply it right away, unless the phone is busy (browser connected or watch workout):
 *  then it is applied on the next app start. */
export async function checkForUpdate() {
  if (!Updates.isEnabled || __DEV__) return;
  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) return;
    const fetched = await Updates.fetchUpdateAsync();
    if (!fetched.isNew) return;
    const busy = HrPeripheral.getState().subscribers > 0 || HrPeripheral.getWatchState().active;
    if (!busy) await Updates.reloadAsync();
  } catch {
    // offline or update server unreachable: keep the current version
  }
}
