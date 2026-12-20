import { useKeepAwake } from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { Linking, PermissionsAndroid, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import HrPeripheral, { type PeripheralState } from './modules/hr-peripheral';
import { messages } from './src/i18n';
import { colors } from './src/theme';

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
  useKeepAwake();
  const m = useMemo(messages, []);
  const [state, setState] = useState<PeripheralState>(() => HrPeripheral.getState());
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [baseBpm, setBaseBpm] = useState(120);
  const [bpm, setBpm] = useState(120);

  useEffect(() => {
    const subs = [
      HrPeripheral.addListener('onState', (s) => setState(s)),
      HrPeripheral.addListener('onSubscribers', ({ subscribers }) => setState((s) => ({ ...s, subscribers }))),
      HrPeripheral.addListener('onError', ({ message }) => setError(message)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);

  // Simulated heart rate (stage 11.1): the chosen value with a little drift, once per second.
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const value = Math.round(baseBpm + (Math.random() * 4 - 2));
      setBpm(value);
      HrPeripheral.setHeartRate(value, [Math.round(60000 / value)]);
    }, 1000);
    return () => clearInterval(id);
  }, [running, baseBpm]);

  async function start() {
    setError(null);
    if (!(await ensurePermissions())) {
      setError(m.bluetooth.denied);
      return;
    }
    HrPeripheral.start(BLE_NAME);
    setRunning(true);
  }

  function stop() {
    HrPeripheral.stop();
    setRunning(false);
  }

  const problem =
    state.bluetooth === 'off' ? m.bluetooth.off
    : state.bluetooth === 'unauthorized' ? m.bluetooth.unauthorized
    : state.bluetooth === 'unsupported' ? m.bluetooth.unsupported
    : null;

  const connected = state.subscribers > 0;
  const statusText = connected ? m.status.connected(state.subscribers) : state.advertising ? m.status.advertising : m.status.idle;
  const statusColor = connected ? colors.ok : state.advertising ? colors.accent : colors.muted;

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
          {running && (
            <Text style={styles.bpm}>
              {bpm} <Text style={styles.unit}>{m.bpm}</Text>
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

        {running ? (
          <Pressable style={styles.button} onPress={stop}>
            <Text style={styles.buttonText}>{m.stop}</Text>
          </Pressable>
        ) : (
          <Pressable style={[styles.button, styles.primary]} onPress={start}>
            <Text style={[styles.buttonText, styles.primaryText]}>{m.start}</Text>
          </Pressable>
        )}

        <View style={styles.card}>
          <Text style={styles.label}>{m.testHr}</Text>
          <View style={styles.row}>
            <Pressable style={styles.step} onPress={() => setBaseBpm((b) => Math.max(40, b - 5))}>
              <Text style={styles.buttonText}>−5</Text>
            </Pressable>
            <Text style={styles.stepValue}>{baseBpm}</Text>
            <Pressable style={styles.step} onPress={() => setBaseBpm((b) => Math.min(220, b + 5))}>
              <Text style={styles.buttonText}>+5</Text>
            </Pressable>
          </View>
        </View>

        <Text style={styles.text}>{m.howTo(Platform.OS === 'ios' ? BLE_NAME : 'RowApp')}</Text>
        <Text style={styles.muted}>{m.keepOpen}</Text>
        <Text style={[styles.muted, styles.note]}>{m.spikeNote}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingTop: 72, gap: 16 },
  title: { color: colors.fg, fontSize: 28, fontWeight: '700' },
  text: { color: colors.fg, fontSize: 16, lineHeight: 22 },
  muted: { color: colors.muted, fontSize: 15, lineHeight: 21 },
  note: { fontSize: 13 },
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
  step: { backgroundColor: colors.panel2, borderRadius: 12, minWidth: 64, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  stepValue: { color: colors.fg, fontSize: 28, fontWeight: '700', minWidth: 64, textAlign: 'center', fontVariant: ['tabular-nums'] },
});
