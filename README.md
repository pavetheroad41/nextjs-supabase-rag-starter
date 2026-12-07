# Chat with your docs: Next.js + Supabase pgvector + Ollama

A minimal RAG (retrieval-augmented generation) app. It answers questions from your own Markdown files, streams the answer and shows which documents it used. Runs for free: the models run locally with Ollama, and the database is on Supabase's free plan. No AI API key needed.

**Step-by-step tutorial:** [Build a "chat with your docs" assistant with Next.js, Supabase pgvector and Ollama](https://dev.to/rizqihamid41/build-a-chat-with-your-docs-assistant-with-nextjs-supabase-pgvector-and-ollama-i4i)

![Asking questions about the sample docs: cited answers, and "I don't know" when the docs don't cover it](assets/rag-demo.gif)

**Stack:** Next.js (App Router) · Supabase Postgres + pgvector · Ollama (`nomic-embed-text` + `llama3.2:3b`). Gemini is a built-in alternative.

## How it works

1. `npm run ingest` splits each file in `docs/` into ~200-token chunks (800 characters), embeds them with `nomic-embed-text` (768 dimensions) and stores them in Supabase.
2. `POST /api/chat` embeds the question, calls `match_documents` (cosine search over an HNSW index) and sends up to 5 chunks scoring above 0.6 to the chat model as numbered sources. If nothing scores above 0.6, it answers "I don't know" without calling the model.
3. The UI streams the answer and lists the sources with their similarity scores.

## Setup (about 15 minutes)

**Requirements:** Node.js 20+, [Ollama](https://ollama.com), a free [Supabase](https://supabase.com) project, about 8 GB RAM.

1. Pull the two models (about 2.3 GB in total):
   ```bash
   ollama pull nomic-embed-text
   ollama pull llama3.2:3b
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. In Supabase, open **SQL Editor** and run `supabase/schema.sql`.
4. Copy the env file and fill in the two Supabase values:
   ```bash
   cp .env.example .env.local
   ```
   - `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`: Supabase → Project Settings → API
5. Ingest the sample docs (6 files about a fictional solar-monitoring product, 15 chunks):
   ```bash
   npm run ingest
   ```
6. Start the app and open http://localhost:3000:
   ```bash
   npm run dev
   ```

## Try these questions

- "How long is raw data kept?" → answers from `helio-faq.md`
- "What response time do Pro customers get?" → answers from `helio-pricing-and-support.md`
- "What ports does the gateway need?" → answers from `helio-installation.md`
- "Does Helio support Tesla Powerwall?" → on topic but not in the docs: the model says it doesn't know
- "How do I bake sourdough bread?" → off topic: nothing passes the threshold, so the model isn't called

## Use your own docs

Put `.md`, `.mdx` or `.txt` files in a folder and run `npm run ingest -- ./your-folder`. Re-running ingest on a file replaces its old chunks.

## Security notes

- Row Level Security is on and there are no policies, so only the server (service role key) can read the table.
- The service role key is only used in server code (`lib/supabase.ts`). Never expose it to the browser.
- `/api/chat` has a simple in-memory limit of 20 requests per minute per IP. Use a shared store (e.g. Upstash Redis) in production.

## Tuning

| Setting | Where | Default |
| --- | --- | --- |
| Chunk size / overlap | `lib/chunk.ts` | 800 / 100 characters |
| Results per question | `app/api/chat/route.ts` | 5 |
| Similarity threshold | `app/api/chat/route.ts` | 0.6 (model-specific, see below) |
| Chat model | `OLLAMA_CHAT_MODEL` env var | `llama3.2:3b` |

### Choosing the similarity threshold

Scores depend on the embedding model. With `nomic-embed-text` on the sample docs, on-topic questions score 0.66–0.76 for their best match, and unrelated ones (weather, recipes, payments) at most 0.58, so 0.6 sits between them. Questions in the same domain but not covered by the docs (like the Powerwall one) still score about 0.72: no threshold catches those, which is why the prompt also tells the model to say it doesn't know. If you change the embedding model, measure again.

## Use Gemini instead of Ollama

Set `AI_PROVIDER=gemini` and `GEMINI_API_KEY` (free at [Google AI Studio](https://aistudio.google.com/apikey), not available in every country). `gemini-embedding-001` also returns 768 dimensions, so the schema stays the same. Embeddings from different models don't mix: after switching, run `npm run ingest` again and re-check the similarity threshold.

On the free Gemini tier, ingest waits 1 second between batches. If you get `429 RESOURCE_EXHAUSTED`, wait and retry.

## Notes

- `llama3.2:3b` answers in about 5–15 seconds on a CPU. A larger model (e.g. `llama3.1:8b`) writes better answers but is slower.
- Supabase pauses free projects after a week of inactivity; open the dashboard to resume.
- On Windows, if `npm run dev` fails with a file lock in `.next/cache`, run `npx next dev --webpack`.

## License

MIT
