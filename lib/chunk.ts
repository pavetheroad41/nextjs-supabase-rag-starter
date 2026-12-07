// Splits Markdown into overlapping chunks on paragraph boundaries.
// ~4 characters per token, so 800 chars is roughly 200 tokens: small enough that each chunk covers one topic.
export function chunkMarkdown(text: string, maxChars = 800, overlapChars = 100): string[] {
  const paragraphs = text
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = "";

  for (const p of paragraphs) {
    if (current && current.length + p.length + 2 > maxChars) {
      chunks.push(current);
      current = current.slice(-overlapChars); // carry context into the next chunk
    }
    current = current ? `${current}\n\n${p}` : p;

    // A single very long paragraph: hard-split it
    while (current.length > maxChars) {
      chunks.push(current.slice(0, maxChars));
      current = current.slice(maxChars - overlapChars);
    }
  }
  if (current.trim()) chunks.push(current);
  return chunks;
}
