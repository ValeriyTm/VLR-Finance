import { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet } from 'react-native';
import { Link } from 'expo-router';
import { useAppSelector } from '../../src/store/hooks';

const BFF_URL = process.env.EXPO_PUBLIC_BFF_URL ?? 'http://localhost:80';

export default function TerminalScreen() {
  const accessToken = useAppSelector((s) => s.auth.accessToken);
  const [ticks, setTicks] = useState<any[]>([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    let alive = true;
    let retry: ReturnType<typeof setTimeout>;

    const poll = async () => {
      try {
        const res = await fetch(`${BFF_URL}/api/bff/mobile/terminal/ticks`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (res.ok) {
          const data = await res.json();
          if (alive) {
            setTicks(Array.isArray(data) ? data.slice(0, 50) : []);
            setConnected(true);
          }
        }
      } catch {
        if (alive) setConnected(false);
      } finally {
        if (alive) retry = setTimeout(poll, 2000);
      }
    };
    poll();
    return () => {
      alive = false;
      clearTimeout(retry);
    };
  }, [accessToken]);

  return (
    <View style={s.container}>
      <View style={s.nav}>
        <Link href="/portfolio" style={s.navLink}>Portfolio</Link>
        <Link href="/terminal" style={s.navLink}>Terminal</Link>
        <Link href="/ai" style={s.navLink}>AI</Link>
      </View>
      <Text style={s.title}>Terminal {connected ? '●' : '○'}</Text>
      <FlatList
        data={ticks}
        keyExtractor={(_, i) => String(i)}
        renderItem={({ item }) => (
          <Text style={s.tick}>{item.symbol}: {item.price}</Text>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a', padding: 16 },
  nav: { flexDirection: 'row', gap: 14, marginBottom: 12 },
  navLink: { color: '#93c5fd' },
  title: { fontSize: 22, fontWeight: '700', color: '#e2e8f0', marginBottom: 12 },
  tick: { color: '#cbd5e1', fontFamily: 'monospace', paddingVertical: 4 },
});
