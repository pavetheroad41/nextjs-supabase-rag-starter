// Embeddings + chat behind one interface. AI_PROVIDER picks the backend: "ollama" (default) or "gemini".
// Both embedding models return 768 dims, matching vector(768) in schema.sql.
export const EMBEDDING_DIMS = 768;

export type EmbedKind = "document" | "query";

const provider = (process.env.AI_PROVIDER ?? "ollama").toLowerCase();

export function embed(texts: string[], kind: EmbedKind): Promise<number[][]> {
  return provider === "gemini" ? geminiEmbed(texts, kind) : ollamaEmbed(texts, kind);
}

export function chatStream(system: string, prompt: string): Promise<AsyncIterable<string>> {
  return provider === "gemini" ? geminiChat(system, prompt) : ollamaChat(system, prompt);
}

// Free-tier Gemini needs pacing during ingest; a local Ollama doesn't.
export const INGEST_DELAY_MS = provider === "gemini" ? 1000 : 0;

function normalize(v: number[]): number[] {
  const norm = Math.sqrt(v.reduce((sum, x) => sum + x * x, 0)) || 1;
  return v.map((x) => x / norm);
}

function checkCount(got: number[][], expected: number): number[][] {
  if (got.length !== expected) throw new Error(`Expected ${expected} embeddings, got ${got.length}`);
  for (const v of got) {
    if (v.length !== EMBEDDING_DIMS) {
      throw new Error(`Embedding has ${v.length} dims, schema expects ${EMBEDDING_DIMS}`);
    }
  }
  return got.map(normalize);
}

// ---------- Ollama (local, free) ----------

const OLLAMA_URL = process.env.OLLAMA_URL ?? "http://localhost:11434";
const OLLAMA_EMBED_MODEL = process.env.OLLAMA_EMBED_MODEL ?? "nomic-embed-text";
const OLLAMA_CHAT_MODEL = process.env.OLLAMA_CHAT_MODEL ?? "llama3.2:3b";

async function ollama(path: string, body: unknown): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`${OLLAMA_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(`Can't reach Ollama at ${OLLAMA_URL}. Is it running?`);
  }
  if (!res.ok) throw new Error(`Ollama ${path} failed (${res.status}): ${await res.text()}`);
  return res;
}

async function ollamaEmbed(texts: string[], kind: EmbedKind): Promise<number[][]> {
  // nomic-embed-text expects these task prefixes
  const prefix = kind === "query" ? "search_query: " : "search_document: ";
  const res = await ollama("/api/embed", {
    model: OLLAMA_EMBED_MODEL,
    input: texts.map((t) => prefix + t),
  });
  const { embeddings } = (await res.json()) as { embeddings: number[][] };
  return checkCount(embeddings ?? [], texts.length);
}

async function ollamaChat(system: string, prompt: string): Promise<AsyncIterable<string>> {
  const res = await ollama("/api/chat", {
    model: OLLAMA_CHAT_MODEL,
    stream: true,
    options: { temperature: 0.2 },
    messages: [
      { role: "system", content: system },
      { role: "user", content: prompt },
    ],
  });
  return readNdjson(res.body!);
}

// Ollama streams one JSON object per line
async function* readNdjson(body: ReadableStream<Uint8Array>): AsyncIterable<string> {
  const decoder = new TextDecoder();
  let buffer = "";
  for await (const bytes of body as unknown as AsyncIterable<Uint8Array>) {
    buffer += decoder.decode(bytes, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const msg = JSON.parse(line) as { message?: { content?: string }; error?: string };
      if (msg.error) throw new Error(msg.error);
      if (msg.message?.content) yield msg.message.content;
    }
  }
}

// ---------- Gemini (free API key, not available in every region) ----------

const GEMINI_EMBED_MODEL = "gemini-embedding-001";
const GEMINI_CHAT_MODEL = process.env.GEMINI_CHAT_MODEL ?? "gemini-3.5-flash-lite";

async function geminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  const { GoogleGenAI } = await import("@google/genai");
  return new GoogleGenAI({ apiKey });
}

async function geminiEmbed(texts: string[], kind: EmbedKind): Promise<number[][]> {
  const res = await (await geminiClient()).models.embedContent({
    model: GEMINI_EMBED_MODEL,
    contents: texts,
    config: {
      taskType: kind === "query" ? "RETRIEVAL_QUERY" : "RETRIEVAL_DOCUMENT",
      outputDimensionality: EMBEDDING_DIMS,
    },
  });
  return checkCount((res.embeddings ?? []).map((e) => e.values ?? []), texts.length);
}

async function geminiChat(system: string, prompt: string): Promise<AsyncIterable<string>> {
  const stream = await (await geminiClient()).models.generateContentStream({
    model: GEMINI_CHAT_MODEL,
    contents: prompt,
    config: { systemInstruction: system, temperature: 0.2 },
  });
  return (async function* () {
    for await (const chunk of stream) if (chunk.text) yield chunk.text;
  })();
}
