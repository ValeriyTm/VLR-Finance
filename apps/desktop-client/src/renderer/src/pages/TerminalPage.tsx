import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const BFF_URL = import.meta.env.VITE_BFF_URL ?? 'http://localhost:80';

export default function TerminalPage() {
  const [ticks, setTicks] = useState<any[]>([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    let es: EventSource | null = null;
    let retry: number;

    const connect = () => {
      es = new EventSource(`${BFF_URL}/api/bff/desktop/terminal/stream`);
      es.onopen = () => setConnected(true);
      es.onmessage = (e) => {
        try {
          const tick = JSON.parse(e.data);
          setTicks((prev) => [tick, ...prev].slice(0, 100));
        } catch { /* ignore */ }
      };
      es.onerror = () => {
        setConnected(false);
        es?.close();
        retry = window.setTimeout(connect, 3000);
      };
    };
    connect();
    return () => {
      window.clearTimeout(retry);
      es?.close();
    };
  }, []);

  return (
    <div className="page">
      <nav>
        <Link to="/portfolio">Portfolio</Link>
        <Link to="/terminal">Terminal</Link>
        <Link to="/ai">AI Copilot</Link>
      </nav>
      <h1>Terminal {connected ? '●' : '○'}</h1>
      <ul className="ticks">
        {ticks.map((t, i) => (
          <li key={i}>{t.symbol}: {t.price}</li>
        ))}
      </ul>
    </div>
  );
}
