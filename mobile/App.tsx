import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { Linking, PermissionsAndroid, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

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

export default function App() {
  const m = useMemo(messages, []);
  const [state, setState] = useState<PeripheralState>(() => HrPeripheral.getState());
  const [watch, setWatch] = useState<WatchState>(() => HrPeripheral.getWatchState());
  const [error, setError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    const subs = [
      HrPeripheral.addListener('onState', (s) => setState(s)),
      HrPeripheral.addListener('onSubscribers', ({ subscribers }) => setState((s) => ({ ...s, subscribers }))),
      HrPeripheral.addListener('onError', ({ message }) => setError(message)),
      HrPeripheral.addListener('onWatch', (w) => setWatch(w)),
    ];
    // The watch may have started the workout (and the broadcast) before the screen was shown.
    setState(HrPeripheral.getState());
    setWatch(HrPeripheral.getWatchState());
    return () => subs.forEach((s) => s.remove());
  }, []);

  // Broadcast as a heart-rate strap right away, so the browser can pair at any time.
  useEffect(() => {
    void start();
    void checkForUpdate();
  }, []);

  const advertising = state.advertising;

  async function start() {
    setError(null);
    if (!(await ensurePermissions())) {
      setError(m.bluetooth.denied);
      return;
    }
    HrPeripheral.start(BLE_NAME);
  }

  function stop() {
    HrPeripheral.stop();
  }

  /** HealthKit access (the browser later starts the watch workout while this app may be in the background)
   *  and a fresh check that a watch is paired and RowApp is installed on it. */
  async function connectWatch() {
    setError(null);
    setConnecting(true);
    try {
      await HrPeripheral.connectWatch();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setWatch(HrPeripheral.getWatchState());
      setConnecting(false);
    }
  }

  const problem =
    state.bluetooth === 'off' ? m.bluetooth.off
    : state.bluetooth === 'unauthorized' ? m.bluetooth.unauthorized
    : state.bluetooth === 'unsupported' ? m.bluetooth.unsupported
    : null;

  const connected = state.subscribers > 0;
  const statusText = connected ? m.status.connected(state.subscribers) : advertising ? m.status.advertising : m.status.idle;
  const statusColor = connected ? colors.ok : advertising ? colors.accent : colors.muted;
  const watchReady = watch.paired && watch.installed && watch.authorized;
  const watchText =
    watch.active ? m.watch.running
    : watchReady ? m.watch.ready
    : !watch.paired ? m.watch.notPaired
    : !watch.installed ? m.watch.install
    : m.watch.connectHint;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{m.title}</Text>
        <Text style={styles.muted}>{m.subtitle}</Text>

        <View style={[styles.card, { borderColor: statusColor }]}>
          <View style={styles.row}>
            <View style={[styles.dot, { backgroundColor: statusColor }]} />
            <Text style={styles.status}>{statusText}</Text>
          </View>
          {advertising && watch.active && (
            <Text style={styles.bpm}>
              {watch.bpm > 0 ? watch.bpm : '--'} <Text style={styles.unit}>{m.bpm}</Text>
            </Text>
          )}
        </View>

        {problem && (
          <View style={[styles.card, { borderColor: colors.warn }]}>
            <Text style={styles.text}>{problem}</Text>
            {state.bluetooth === 'unauthorized' && (
              <Pressable style={styles.button} onPress={() => Linking.openSettings()}>
                <Text style={styles.buttonText}>{m.bluetooth.openSettings}</Text>
              </Pressable>
            )}
          </View>
        )}
        {error && <Text style={[styles.text, { color: colors.bad }]}>{m.error(error)}</Text>}

        <Text style={styles.text}>{m.howTo(Platform.OS === 'ios' ? BLE_NAME : 'RowApp')}</Text>

        {Platform.OS === 'ios' && watch.available && (
          <View style={[styles.card, (watch.active || watchReady) && { borderColor: colors.ok }]}>
            <View style={styles.row}>
              <View style={[styles.dot, { backgroundColor: watch.active || watchReady ? colors.ok : colors.muted }]} />
              <Text style={styles.label}>{watchReady || watch.active ? m.watch.connected : m.watch.title}</Text>
            </View>
            {/* Start and end come from the RowApp browser (first stroke / end of the workout), not from here. */}
            <Text style={styles.text}>{watchText}</Text>
            {!watchReady && !watch.active && (
              <Pressable style={[styles.button, styles.primary]} onPress={connectWatch} disabled={connecting}>
                <Text style={[styles.buttonText, styles.primaryText]}>{m.watch.connect}</Text>
              </Pressable>
            )}
          </View>
        )}

        <Text style={styles.muted}>{m.keepOpen}</Text>

        {advertising ? (
          <Pressable style={styles.button} onPress={stop}>
            <Text style={styles.buttonText}>{m.stop}</Text>
          </Pressable>
        ) : (
          <Pressable style={[styles.button, styles.primary]} onPress={start}>
            <Text style={[styles.buttonText, styles.primaryText]}>{m.start}</Text>
          </Pressable>
        )}

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingTop: 72, paddingBottom: 48, gap: 16 },
  title: { color: colors.fg, fontSize: 28, fontWeight: '700' },
  text: { color: colors.fg, fontSize: 16, lineHeight: 22 },
  muted: { color: colors.muted, fontSize: 15, lineHeight: 21 },
  label: { color: colors.muted, fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  card: { backgroundColor: colors.panel, borderColor: colors.line, borderWidth: 1, borderRadius: 18, padding: 18, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  status: { color: colors.fg, fontSize: 18, fontWeight: '600', flexShrink: 1 },
  bpm: { color: colors.fg, fontSize: 56, fontWeight: '700', fontVariant: ['tabular-nums'] },
  unit: { color: colors.muted, fontSize: 20, fontWeight: '600' },
  button: { backgroundColor: colors.panel2, borderRadius: 12, minHeight: 52, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  primary: { backgroundColor: colors.accent },
  buttonText: { color: colors.fg, fontSize: 17, fontWeight: '600' },
  primaryText: { color: '#04121f' },
});
