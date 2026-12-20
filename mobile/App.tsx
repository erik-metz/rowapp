import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { AppState, Linking, PermissionsAndroid, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import HrPeripheral, { type PeripheralState, type WatchState } from './modules/hr-peripheral';
import { messages } from './src/i18n';
import { colors } from './src/theme';
import { checkForUpdate } from './src/updates';

/** How long Stop waits for the watch to confirm the end before it says so. */
const STOP_TIMEOUT_MS = 20_000;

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

/** One screen: Connect, then the heart rate and Stop. The RowApp browser ends the watch workout. */
export default function App() {
  const m = useMemo(messages, []);
  const [state, setState] = useState<PeripheralState>(() => HrPeripheral.getState());
  const [watch, setWatch] = useState<WatchState>(() => HrPeripheral.getWatchState());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Stop was pressed and the watch has not confirmed the end yet: show the idle screen already. */
  const [stopping, setStopping] = useState(false);

  useEffect(() => {
    const subs = [
      HrPeripheral.addListener('onState', (s) => setState(s)),
      HrPeripheral.addListener('onSubscribers', ({ subscribers }) => setState((s) => ({ ...s, subscribers }))),
      HrPeripheral.addListener('onError', ({ message }) => setError(message)),
      HrPeripheral.addListener('onWatch', (w) => setWatch(w)),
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
    void checkForUpdate();
    return () => {
      subs.forEach((s) => s.remove());
      appState.remove();
    };
  }, []);

  // Stop is done once the broadcast is off and the watch workout has ended.
  useEffect(() => {
    if (stopping && !state.advertising && !watch.active) setStopping(false);
  }, [stopping, state.advertising, watch.active]);

  // The watch did not confirm the end (out of range, switched off): say so and offer Stop again.
  useEffect(() => {
    if (!stopping) return;
    const t = setTimeout(() => {
      const w = HrPeripheral.getWatchState();
      setWatch(w);
      setState(HrPeripheral.getState());
      if (w.active) setError(m.watch.endFailed);
      setStopping(false);
    }, STOP_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [stopping, m]);

  /** Broadcast as a heart-rate strap and, on iOS, start the watch workout so the heart rate flows right away. */
  async function connect() {
    setError(null);
    setStopping(false);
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
        // The watch only measures the heart rate during a workout, so start it now. The browser's first stroke
        // then finds it running; the end still comes from the browser (or Stop).
        else if (!w.active) await HrPeripheral.startWatchWorkout();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  /** End the watch workout (natively over every channel, also if this screen's state is stale) and stop broadcasting. */
  function stop() {
    setError(null);
    setStopping(true);
    HrPeripheral.stopAll();
    setState(HrPeripheral.getState());
    setWatch(HrPeripheral.getWatchState());
  }

  const problem =
    state.bluetooth === 'off' ? m.bluetooth.off
    : state.bluetooth === 'unauthorized' ? m.bluetooth.unauthorized
    : state.bluetooth === 'unsupported' ? m.bluetooth.unsupported
    : null;
  const connected = !stopping && (state.advertising || watch.active);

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
