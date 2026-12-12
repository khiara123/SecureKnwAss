import type { SearchHit } from "../types.js";

function tokenize(q: string): string[] {
  return q
    .toLowerCase()
    .split(/\W+/)
    .filter((t) => t.length > 1);
}

/** Boost hits whose section title or numbered subsection matches query terms. */
export function rerankHits(query: string, hits: SearchHit[]): SearchHit[] {
  const terms = tokenize(query);
  const scored = hits.map((h) => {
    const hay = `${h.chunk.section} ${h.chunk.parent_section ?? ""}`.toLowerCase();
    let boost = 0;
    for (const t of terms) {
      if (hay.includes(t)) boost += 0.15;
    }
  const numMatch = query.match(/\d+(?:\.\d+)?/g);
  if (numMatch) {
    for (const n of numMatch) {
      if (hay.includes(n)) boost += 0.25;
    }
  }
    return { ...h, score: h.score + boost };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored;
}