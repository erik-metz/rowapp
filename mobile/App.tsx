import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { AppState, Linking, PermissionsAndroid, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import HrPeripheral, { type PeripheralState, type WatchState } from './modules/hr-peripheral';
import { messages } from './src/i18n';
import { colors } from './src/theme';
import { checkForUpdate } from './src/updates';

/** Name the browser shows in its device picker (iOS; Android shows the phone's Bluetooth name). */
const BLE_NAME = 'RowApp HR';

/** Android 12+ needs runtime permissions to advertise and accept connections. */
async function ensurePermissions(): Promise<boolean> {
  if (Platform.OS !== 'android' || Platform.Version < 31) return true;
  const res = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADVERTISE,
    PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
  ]);
  return Object.values(res).every((r) => r === PermissionsAndroid.RESULTS.GRANTED);
}

/** One screen: Connect, then the heart rate and Stop. Connect starts the broadcast and a heart-rate-only session on the
 *  watch (never saved); Stop ends both. The RowApp browser starts and ends the workout (first strokes / end of the
 *  workout), never this app. */
export default function App() {
  const m = useMemo(messages, []);
  const [state, setState] = useState<PeripheralState>(() => HrPeripheral.getState());
  const [watch, setWatch] = useState<WatchState>(() => HrPeripheral.getWatchState());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const subs = [
      HrPeripheral.addListener('onState', (s) => setState(s)),
      HrPeripheral.addListener('onSubscribers', ({ subscribers }) => setState((s) => ({ ...s, subscribers }))),
      HrPeripheral.addListener('onError', ({ message }) => setError(message)),
      HrPeripheral.addListener('onWatch', (w) => {
        setWatch(w);
        if (w.bpm > 0) setError(null); // it works: an earlier problem is over
      }),
    ];
    // The watch may have started the workout (and the broadcast) before the screen was shown, and events
    // sent while the app was in the background can be missed: read the native state again on every return.
    const refresh = () => {
      setState(HrPeripheral.getState());
      setWatch(HrPeripheral.getWatchState());
    };
    refresh();
    const appState = AppState.addEventListener('change', (s) => {
      if (s === 'active') refresh();
    });
    // an old heart rate disappears without an event
    const age = setInterval(() => { if (AppState.currentState === 'active') setWatch(HrPeripheral.getWatchState()); }, 3000);
    void checkForUpdate();
    return () => {
      subs.forEach((s) => s.remove());
      appState.remove();
      clearInterval(age);
    };
  }, []);

  /** Broadcast as a heart-rate strap; on iOS also HealthKit access, a check that the watch is ready, and the
   *  heart-rate-only session on the watch (opens the RowApp watch app). */
  async function connect() {
    setError(null);
    setBusy(true);
    try {
      if (!(await ensurePermissions())) throw new Error(m.bluetooth.denied);
      HrPeripheral.start(BLE_NAME);
      if (Platform.OS === 'ios') {
        await HrPeripheral.connectWatch();
        const w = HrPeripheral.getWatchState();
        setWatch(w);
        if (!w.paired) setError(m.watch.notPaired);
        else if (!w.installed) setError(m.watch.install);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  /** Stop broadcasting and the watch's heart-rate session (a running workout is the browser's). The screen follows
   *  the native onState event. */
  function stop() {
    setError(null);
    HrPeripheral.stop();
  }

  const problem =
    state.bluetooth === 'off' ? m.bluetooth.off
    : state.bluetooth === 'unauthorized' ? m.bluetooth.unauthorized
    : state.bluetooth === 'unsupported' ? m.bluetooth.unsupported
    : null;
  const connected = state.advertising;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <Text style={styles.title}>{m.title}</Text>

      <View style={styles.center}>
        {connected && (
          <Text style={styles.bpm}>
            {watch.bpm > 0 ? watch.bpm : '--'} <Text style={styles.unit}>{m.bpm}</Text>
          </Text>
        )}
        {problem && <Text style={styles.message}>{problem}</Text>}
        {state.bluetooth === 'unauthorized' && (
          <Pressable style={styles.button} onPress={() => Linking.openSettings()}>
            <Text style={styles.buttonText}>{m.bluetooth.openSettings}</Text>
          </Pressable>
        )}
        {error && <Text style={[styles.message, { color: colors.bad }]}>{error}</Text>}
      </View>

      {connected ? (
        <Pressable style={styles.button} onPress={stop}>
          <Text style={styles.buttonText}>{m.stop}</Text>
        </Pressable>
      ) : (
        <Pressable style={[styles.button, styles.primary]} onPress={connect} disabled={busy}>
          <Text style={[styles.buttonText, styles.primaryText]}>{m.connect}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, padding: 20, paddingTop: 72, paddingBottom: 48 },
  title: { color: colors.fg, fontSize: 28, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  message: { color: colors.muted, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  bpm: { color: colors.fg, fontSize: 96, fontWeight: '700', fontVariant: ['tabular-nums'] },
  unit: { color: colors.muted, fontSize: 28, fontWeight: '600' },
  button: { backgroundColor: colors.panel2, borderRadius: 14, minHeight: 60, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  primary: { backgroundColor: colors.accent },
  buttonText: { color: colors.fg, fontSize: 19, fontWeight: '600' },
  primaryText: { color: '#04121f' },
});
