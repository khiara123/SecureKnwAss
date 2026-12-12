import type { ChunkRecord } from "../types.js";

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/\W+/)
    .filter((t) => t.length > 1);
}

export interface BM25Index {
  search: (query: string, limit?: number) => Array<[string, number]>;
}

export function buildBm25FromChunks(chunks: ChunkRecord[]): BM25Index {
  const docs = chunks.map((c) => ({
    id: c.id,
    tokens: tokenize(`${c.title} ${c.section} ${c.body}`),
    len: 0,
  }));
  for (const d of docs) d.len = d.tokens.length;
  const avgLen = docs.reduce((s, d) => s + d.len, 0) / Math.max(docs.length, 1);
  const df = new Map<string, number>();
  for (const d of docs) {
    const uniq = new Set(d.tokens);
    for (const t of uniq) {
      df.set(t, (df.get(t) ?? 0) + 1);
    }
  }
  const N = docs.length;
  const k1 = 1.2;
  const b = 0.75;

  return {
    search(query: string, limit = 20) {
      const qTokens = tokenize(query);
      const scores: Array<[string, number]> = [];
      for (const doc of docs) {
        let score = 0;
        const tf = new Map<string, number>();
        for (const t of doc.tokens) {
          tf.set(t, (tf.get(t) ?? 0) + 1);
        }
        for (const term of qTokens) {
          const f = tf.get(term) ?? 0;
          if (f === 0) continue;
          const n = df.get(term) ?? 0;
          const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
          const denom = f + k1 * (1 - b + (b * doc.len) / avgLen);
          score += idf * ((f * (k1 + 1)) / denom);
        }
        if (score > 0) scores.push([doc.id, score]);
      }
      scores.sort((a, b) => b[1] - a[1]);
      return scores.slice(0, limit);
    },
  };
}