import { chatStream, embed } from "@/lib/ai";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";

type Match = { id: number; source: string; content: string; similarity: number };

const NO_ANSWER = "I don't know based on these docs.";

const SYSTEM_PROMPT = `You answer questions using only the numbered sources you are given.
Rules:
- Answer in 1 to 3 short sentences.
- End every sentence with the number of the source it came from, like [1] or [2].
- If the sources don't contain the answer, reply exactly: "${NO_ANSWER}" with no citation.

Example:
Question: How often are readings collected?
Answer: Readings are collected every 60 seconds [1].`;

// Cosine similarity cut-off. It depends on the embedding model: 0.6 suits nomic-embed-text
// (unrelated questions score below ~0.58). Re-check it if you change models.
const SIMILARITY_THRESHOLD = 0.6;
const MATCH_COUNT = 5;

// Very small in-memory rate limit: 20 requests per minute per IP (per server instance).
const hits = new Map<string, number[]>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 20;
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (rateLimited(ip)) return Response.json({ error: "Too many requests" }, { status: 429 });

  const body = await req.json().catch(() => null);
  const question = typeof body?.question === "string" ? body.question.trim() : "";
  if (!question || question.length > 1000) {
    return Response.json({ error: "Question must be 1–1000 characters" }, { status: 400 });
  }

  try {
    return await answer(question);
  } catch (err) {
    console.error(err);
    const message = err instanceof Error ? err.message : "Unknown error";
    return Response.json({ error: message }, { status: 500 });
  }
}

async function answer(question: string): Promise<Response> {
  // 1. Embed the question
  const [queryEmbedding] = await embed([question], "query");

  // 2. Retrieve the closest chunks
  const { data, error } = await supabaseAdmin().rpc("match_documents", {
    query_embedding: queryEmbedding,
    match_count: MATCH_COUNT,
    similarity_threshold: SIMILARITY_THRESHOLD,
  });
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const matches = (data ?? []) as Match[];

  // 3. Build the prompt with numbered sources
  const context = matches
    .map((m, i) => `Source [${i + 1}] (${m.source}):\n${m.content}`)
    .join("\n\n---\n\n");

  // 4. Stream the answer. Sources go first as one JSON line, then plain text tokens.
  //    Nothing relevant found: skip the model so it can't make an answer up.
  const sources = matches.map((m, i) => ({ n: i + 1, source: m.source, similarity: m.similarity }));
  const stream = matches.length
    ? await chatStream(
        SYSTEM_PROMPT,
        // Small local models follow rules better when they're repeated right before the answer
        `${context}\n\nQuestion: ${question}\n\nAnswer using only the sources above, and cite them like [1].`,
      )
    : [NO_ANSWER];

  const encoder = new TextEncoder();
  const body$ = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (text: string) => controller.enqueue(encoder.encode(text));
      send(JSON.stringify({ sources }) + "\n");
      try {
        // Hold back the first tokens until we know whether this is the refusal.
        // Small models tend to add a citation to it ("I don't know… [1]"), so send it verbatim.
        const refusal = NO_ANSWER.slice(0, -1);
        let head = "";
        let streaming = false;
        for await (const text of stream) {
          if (streaming) {
            send(text);
            continue;
          }
          head += text;
          if (head.startsWith(refusal)) {
            send(NO_ANSWER);
            head = "";
            break;
          }
          if (!refusal.startsWith(head)) {
            streaming = true;
            send(head);
          }
        }
        if (!streaming && head) send(head);
      } catch (err) {
        controller.enqueue(encoder.encode("\n\n[Error while generating the answer]"));
        console.error(err);
      } finally {
        controller.close();
      }
    },
  });

  return new Response(body$, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
