// Usage: npm run ingest            (reads ./docs)
//        npm run ingest -- ./my-docs
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { chunkMarkdown } from "../lib/chunk";
import { embed, INGEST_DELAY_MS } from "../lib/ai";
import { supabaseAdmin } from "../lib/supabase";

const BATCH_SIZE = 20; // chunks per embedding request

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const dir = path.resolve(process.argv[2] ?? "docs");
  const files = (await readdir(dir)).filter((f) => /\.(md|mdx|txt)$/i.test(f));
  if (files.length === 0) throw new Error(`No .md/.mdx/.txt files in ${dir}`);

  const db = supabaseAdmin();
  let total = 0;

  for (const file of files) {
    const text = await readFile(path.join(dir, file), "utf8");
    const chunks = chunkMarkdown(text);

    // Re-ingesting a file replaces its old chunks
    const { error: delError } = await db.from("documents").delete().eq("source", file);
    if (delError) throw delError;

    for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
      const batch = chunks.slice(i, i + BATCH_SIZE);
      const vectors = await embed(batch, "document");
      const rows = batch.map((content, j) => ({
        source: file,
        chunk_index: i + j,
        content,
        embedding: vectors[j],
      }));
      const { error } = await db.from("documents").insert(rows);
      if (error) throw error;
      if (INGEST_DELAY_MS) await sleep(INGEST_DELAY_MS);
    }

    total += chunks.length;
    console.log(`✓ ${file}: ${chunks.length} chunks`);
  }

  console.log(`Done. ${total} chunks from ${files.length} files.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
