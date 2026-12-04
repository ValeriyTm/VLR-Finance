import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../store/hooks';

const BFF_URL = import.meta.env.VITE_BFF_URL ?? 'http://localhost:80';

export default function AiChatPage() {
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const accessToken = useAppSelector((s) => s.auth.accessToken);

  const send = async () => {
    if (!input.trim() || busy) return;
    const text = input;
    setInput('');
    setMessages((m) => [...m, { role: 'user', content: text }]);
    setBusy(true);
    try {
      const res = await fetch(`${BFF_URL}/api/bff/desktop/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ message: text }),
      });
      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let assistant = '';
      setMessages((m) => [...m, { role: 'assistant', content: '' }]);
      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        for (const line of decoder.decode(value).split('\n')) {
          if (!line.startsWith('data: ')) continue;
          try {
            const evt = JSON.parse(line.slice(6));
            if (evt.type === 'content') {
              assistant += evt.content;
              setMessages((m) => {
                const copy = [...m];
                copy[copy.length - 1] = { role: 'assistant', content: assistant };
                return copy;
              });
            }
          } catch { /* ignore */ }
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page chat">
      <nav>
        <Link to="/portfolio">Portfolio</Link>
        <Link to="/terminal">Terminal</Link>
        <Link to="/ai">AI Copilot</Link>
      </nav>
      <h1>AI Copilot</h1>
      <div className="messages">
        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>{m.content}</div>
        ))}
      </div>
      <div className="composer">
        <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder="Ask…" />
        <button onClick={send} disabled={busy}>Send</button>
      </div>
    </div>
  );
}
