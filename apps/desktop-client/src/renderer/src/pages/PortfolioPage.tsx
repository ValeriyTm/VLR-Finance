import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useGetTransactionsQuery, useCreateTransactionMutation } from '../api/desktopApi';
import { useAppDispatch } from '../store/hooks';
import { loggedOut } from '../store/authSlice';
import { useLogoutMutation } from '../api/desktopApi';

export default function PortfolioPage() {
  const { data: transactions, isLoading } = useGetTransactionsQuery();
  const [createTx] = useCreateTransactionMutation();
  const [logout] = useLogoutMutation();
  const dispatch = useAppDispatch();
  const [form, setForm] = useState({ symbol: '', type: 'BUY', quantity: '', price: '' });

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await createTx({
      symbol: form.symbol,
      type: form.type,
      quantity: Number(form.quantity),
      price: Number(form.price),
    });
    setForm({ symbol: '', type: 'BUY', quantity: '', price: '' });
  };

  const onLogout = async () => {
    try {
      const refreshToken = await window.desktop?.auth.getRefreshToken();
      if (refreshToken) await logout({ refreshToken }).unwrap();
    } finally {
      await window.desktop?.auth.clearTokens();
      dispatch(loggedOut());
    }
  };

  return (
    <div className="page">
      <nav>
        <Link to="/portfolio">Portfolio</Link>
        <Link to="/terminal">Terminal</Link>
        <Link to="/ai">AI Copilot</Link>
        <button onClick={onLogout}>Logout</button>
      </nav>
      <h1>Portfolio</h1>
      <form onSubmit={onSubmit} className="tx-form">
        <input placeholder="Symbol" value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value })} required />
        <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
          <option value="BUY">Buy</option>
          <option value="SELL">Sell</option>
        </select>
        <input placeholder="Qty" type="number" step="any" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} required />
        <input placeholder="Price" type="number" step="any" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
        <button type="submit">Add</button>
      </form>
      {isLoading && <p>Loading…</p>}
      <ul>
        {(transactions as any[] | undefined)?.map((t: any, i: number) => (
          <li key={i}>{t.symbol} {t.type} {t.quantity} @ {t.price}</li>
        ))}
      </ul>
    </div>
  );
}
