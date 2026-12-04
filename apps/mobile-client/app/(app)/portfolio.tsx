import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert } from 'react-native';
import { Link, useRouter } from 'expo-router';
import {
  useGetTransactionsQuery,
  useCreateTransactionMutation,
  useLogoutMutation,
  useLogoutAllMutation,
} from '../../src/lib/api';
import { useAppDispatch } from '../../src/store/hooks';
import { loggedOut } from '../../src/store/authSlice';
import { clearTokens, getRefreshToken } from '../../src/lib/secureStorage';

export default function PortfolioScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { data: transactions, isLoading } = useGetTransactionsQuery();
  const [createTx] = useCreateTransactionMutation();
  const [logout] = useLogoutMutation();
  const [logoutAll] = useLogoutAllMutation();
  const [form, setForm] = useState({ symbol: '', type: 'BUY', quantity: '', price: '' });

  const doLogout = async (all: boolean) => {
    try {
      if (all) await logoutAll().unwrap();
      else {
        const refreshToken = await getRefreshToken();
        if (refreshToken) await logout({ refreshToken }).unwrap();
      }
    } finally {
      await clearTokens();
      dispatch(loggedOut());
      router.replace('/login');
    }
  };

  const confirmLogout = (all: boolean) =>
    Alert.alert(all ? 'Logout all?' : 'Logout?', 'This ends your session.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'OK', onPress: () => doLogout(all) },
    ]);

  const onSubmit = async () => {
    await createTx({
      symbol: form.symbol,
      type: form.type,
      quantity: Number(form.quantity),
      price: Number(form.price),
    });
    setForm({ symbol: '', type: 'BUY', quantity: '', price: '' });
  };

  return (
    <ScrollView style={s.container} contentContainerStyle={{ padding: 16 }}>
      <View style={s.nav}>
        <Link href="/portfolio" style={s.navLink}>Portfolio</Link>
        <Link href="/terminal" style={s.navLink}>Terminal</Link>
        <Link href="/ai" style={s.navLink}>AI</Link>
        <TouchableOpacity onPress={() => confirmLogout(false)}><Text style={s.navLink}>Logout</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => confirmLogout(true)}><Text style={s.navLink}>Logout all</Text></TouchableOpacity>
      </View>
      <Text style={s.title}>Portfolio</Text>
      <View style={s.form}>
        <TextInput style={s.input} placeholder="Symbol" placeholderTextColor="#64748b" value={form.symbol} onChangeText={(v) => setForm({ ...form, symbol: v })} />
        <View style={s.row}>
          <TouchableOpacity style={[s.typeBtn, form.type === 'BUY' && s.typeActive]} onPress={() => setForm({ ...form, type: 'BUY' })}><Text style={s.typeText}>Buy</Text></TouchableOpacity>
          <TouchableOpacity style={[s.typeBtn, form.type === 'SELL' && s.typeSell]} onPress={() => setForm({ ...form, type: 'SELL' })}><Text style={s.typeText}>Sell</Text></TouchableOpacity>
        </View>
        <TextInput style={s.input} placeholder="Qty" placeholderTextColor="#64748b" keyboardType="numeric" value={form.quantity} onChangeText={(v) => setForm({ ...form, quantity: v })} />
        <TextInput style={s.input} placeholder="Price" placeholderTextColor="#64748b" keyboardType="numeric" value={form.price} onChangeText={(v) => setForm({ ...form, price: v })} />
        <TouchableOpacity style={s.button} onPress={onSubmit}><Text style={s.buttonText}>Add</Text></TouchableOpacity>
      </View>
      {isLoading && <Text style={{ color: '#94a3b8' }}>Loading…</Text>}
      {(transactions as any[] | undefined)?.map((t: any, i: number) => (
        <Text key={i} style={s.tx}>{t.symbol} {t.type} {t.quantity} @ {t.price}</Text>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  nav: { flexDirection: 'row', gap: 14, marginBottom: 12, flexWrap: 'wrap' },
  navLink: { color: '#93c5fd' },
  title: { fontSize: 22, fontWeight: '700', color: '#e2e8f0', marginBottom: 16 },
  form: { gap: 10, marginBottom: 20 },
  input: { backgroundColor: '#1e293b', color: '#e2e8f0', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#334155' },
  row: { flexDirection: 'row', gap: 10 },
  typeBtn: { flex: 1, padding: 12, borderRadius: 8, backgroundColor: '#1e293b', alignItems: 'center' },
  typeActive: { backgroundColor: '#166534' },
  typeSell: { backgroundColor: '#7f1d1d' },
  typeText: { color: '#e2e8f0' },
  button: { backgroundColor: '#3b82f6', padding: 12, borderRadius: 8, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '600' },
  tx: { color: '#cbd5e1', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#1e293b' },
});
