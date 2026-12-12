import type { Team } from "../config.js";
import { VISIBLE_TEAMS } from "../config.js";
import type { ChunkRecord, SearchHit, SourceInfo } from "../types.js";
import { embedQuery, cosineSimilarity } from "./embeddings.js";
import { buildBm25FromChunks, type BM25Index } from "./bm25.js";
import { rerankHits } from "./rerank.js";

export class KnowledgeRetriever {
  private allChunks: ChunkRecord[];
  private bm25: BM25Index;

  constructor(chunks: ChunkRecord[]) {
    this.allChunks = chunks;
    this.bm25 = buildBm25FromChunks(chunks);
  }

  private visibleForTeam(team: Team): ChunkRecord[] {
    const allowed = new Set(VISIBLE_TEAMS[team]);
    return this.allChunks.filter((c) => allowed.has(c.team));
  }

  private rrfMerge(
    vectorHits: Array<{ id: string; rank: number }>,
    bm25Hits: Array<{ id: string; rank: number }>,
    k = 60,
  ): Map<string, number> {
    const scores = new Map<string, number>();
    const add = (list: Array<{ id: string; rank: number }>) => {
      for (const { id, rank } of list) {
        scores.set(id, (scores.get(id) ?? 0) + 1 / (k + rank));
      }
    };
    add(vectorHits);
    add(bm25Hits);
    return scores;
  }

  async search(
    team: Team,
    query: string,
    topK = 5,
  ): Promise<SearchHit[]> {
    const pool = this.visibleForTeam(team);
    const poolIds = new Set(pool.map((c) => c.id));
    const byId = new Map(pool.map((c) => [c.id, c]));

    const qVec = await embedQuery(query);
    const vectorSorted = pool
      .map((c) => ({
        id: c.id,
        score: cosineSimilarity(qVec, c.embedding ?? []),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 30);

    const bm25Raw = this.bm25.search(query, 30).filter(([id]) =>
      poolIds.has(id),
    );

    const vectorRanks = vectorSorted.map((v, i) => ({
      id: v.id,
      rank: i + 1,
    }));
    const bm25Ranks = bm25Raw.map(([id], i) => ({ id, rank: i + 1 }));
    const merged = this.rrfMerge(vectorRanks, bm25Ranks);

    const hits: SearchHit[] = [];
    for (const [id, score] of merged) {
      const chunk = byId.get(id);
      if (!chunk) continue;
      hits.push({ chunk, score });
    }
    hits.sort((a, b) => b.score - a.score);
    const reranked = rerankHits(query, hits.slice(0, topK * 3));
    return reranked.slice(0, topK);
  }

  getSection(team: Team, docId: string, sectionId: string): ChunkRecord | null {
    const allowed = new Set(VISIBLE_TEAMS[team]);
    const chunk = this.allChunks.find(
      (c) =>
        c.doc_id === docId &&
        c.section_id === sectionId &&
        allowed.has(c.team),
    );
    return chunk ?? null;
  }

  listSources(team: Team): ChunkRecord[] {
    const allowed = new Set(VISIBLE_TEAMS[team]);
    const seen = new Map<string, ChunkRecord>();
    for (const c of this.allChunks) {
      if (!allowed.has(c.team)) continue;
      if (!seen.has(c.doc_id)) seen.set(c.doc_id, c);
    }
    return [...seen.values()];
  }

  listSourcesDetails(team: Team): SourceInfo[] {
    const allowed = new Set(VISIBLE_TEAMS[team]);
    const map = new Map<string, SourceInfo>();
    for (const c of this.allChunks) {
      if (!allowed.has(c.team)) continue;
      let info = map.get(c.doc_id);
      if (!info) {
        info = {
          doc_id: c.doc_id,
          title: c.title,
          team: c.team,
          version: c.version,
          date: c.date,
          sections: [],
        };
        map.set(c.doc_id, info);
      }
      if (!info.sections.includes(c.section)) {
        info.sections.push(c.section);
      }
    }
    return [...map.values()].sort((a, b) => a.title.localeCompare(b.title));
  }
}