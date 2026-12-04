import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, FlatList, KeyboardAvoidingView, Platform } from 'react-native';
import { Link } from 'expo-router';
import { useAppSelector } from '../../src/store/hooks';

const BFF_URL = process.env.EXPO_PUBLIC_BFF_URL ?? 'http://localhost:80';

export default function AiScreen() {
  const accessToken = useAppSelector((s) => s.auth.accessToken);
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!input.trim() || busy) return;
    const text = input;
    setInput('');
    setMessages((m) => [...m, { role: 'user', content: text }]);
    setBusy(true);
    try {
      const res = await fetch(`${BFF_URL}/api/bff/mobile/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ message: text }),
      });
      const reader = (res.body as any)?.getReader?.();
      const decoder = new TextDecoder();
      let assistant = '';
      setMessages((m) => [...m, { role: 'assistant', content: '' }]);
      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          for (const line of decoder.decode(value).split('\n')) {
            if (!line.startsWith('data: ')) continue;
            try {
              const evt = JSON.parse(line.slice(6));
              if (evt.type === 'content') {
                assistant += evt.content;
                setMessages((m) => {
                  const c = [...m];
                  c[c.length - 1] = { role: 'assistant', content: assistant };
                  return c;
                });
              }
            } catch { /* ignore */ }
          }
        }
      } else {
        const data = await res.json().catch(() => ({}));
        setMessages((m) => [...m.slice(0, -1), { role: 'assistant', content: JSON.stringify(data) }]);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={s.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={s.nav}>
        <Link href="/portfolio" style={s.navLink}>Portfolio</Link>
        <Link href="/terminal" style={s.navLink}>Terminal</Link>
        <Link href="/ai" style={s.navLink}>AI</Link>
      </View>
      <Text style={s.title}>AI Copilot</Text>
      <FlatList
        data={messages}
        keyExtractor={(_, i) => String(i)}
        renderItem={({ item }) => (
          <View style={[s.bubble, item.role === 'user' ? s.userBubble : s.aiBubble]}>
            <Text style={s.bubbleText}>{item.content}</Text>
          </View>
        )}
      />
      <View style={s.composer}>
        <TextInput style={s.input} value={input} onChangeText={setInput} placeholder="Ask…" placeholderTextColor="#64748b" />
        <TouchableOpacity style={s.sendBtn} onPress={send} disabled={busy}><Text style={s.sendText}>Send</Text></TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a', padding: 16 },
  nav: { flexDirection: 'row', gap: 14, marginBottom: 12 },
  navLink: { color: '#93c5fd' },
  title: { fontSize: 22, fontWeight: '700', color: '#e2e8f0', marginBottom: 12 },
  bubble: { padding: 12, borderRadius: 10, marginVertical: 4, maxWidth: '80%' },
  userBubble: { backgroundColor: '#1d4ed8', alignSelf: 'flex-end' },
  aiBubble: { backgroundColor: '#1e293b', alignSelf: 'flex-start' },
  bubbleText: { color: '#e2e8f0' },
  composer: { flexDirection: 'row', gap: 8, marginTop: 12 },
  input: { flex: 1, backgroundColor: '#1e293b', color: '#e2e8f0', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#334155' },
  sendBtn: { backgroundColor: '#3b82f6', paddingHorizontal: 20, borderRadius: 8, justifyContent: 'center' },
  sendText: { color: '#fff', fontWeight: '600' },
});
