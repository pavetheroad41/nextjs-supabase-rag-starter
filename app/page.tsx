"use client";

import { useState, type FormEvent } from "react";

type Source = { n: number; source: string; similarity: number };
type Message = { role: "user" | "assistant"; text: string; sources?: Source[] };

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  async function ask(e: FormEvent) {
    e.preventDefault();
    const question = input.trim();
    if (!question || loading) return;

    setInput("");
    setLoading(true);
    setMessages((m) => [...m, { role: "user", text: question }, { role: "assistant", text: "" }]);

    const update = (patch: Partial<Message>) =>
      setMessages((m) => {
        const copy = [...m];
        copy[copy.length - 1] = { ...copy[copy.length - 1], ...patch };
        return copy;
      });

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({ error: res.statusText }));
        update({ text: `Error: ${err.error}` });
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let sources: Source[] | undefined;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        // First line is the sources JSON; the rest is the answer text
        if (!sources) {
          const newline = buffer.indexOf("\n");
          if (newline === -1) continue;
          sources = JSON.parse(buffer.slice(0, newline)).sources as Source[];
          buffer = buffer.slice(newline + 1);
        }
        update({ text: buffer, sources });
      }
    } catch {
      update({ text: "Error: could not reach the server." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="container">
      <h1>Chat with your docs</h1>
      <p className="subtitle">Next.js · Supabase pgvector · Ollama</p>

      <div className="messages">
        {messages.length === 0 && <p className="empty">Ask a question about the docs you ingested.</p>}
        {messages.map((m, i) => (
          <div key={i} className={`message ${m.role}`}>
            <div className="text">{m.text || (loading && i === messages.length - 1 ? "Thinking…" : "")}</div>
            {m.sources && m.sources.length > 0 && (
              <ul className="sources">
                {m.sources.map((s) => (
                  <li key={s.n}>
                    [{s.n}] {s.source} <span>({(s.similarity * 100).toFixed(0)}% match)</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>

      <form onSubmit={ask} className="composer">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a question…"
          maxLength={1000}
          aria-label="Question"
        />
        <button type="submit" disabled={loading || !input.trim()}>
          {loading ? "…" : "Ask"}
        </button>
      </form>
    </main>
  );
}
