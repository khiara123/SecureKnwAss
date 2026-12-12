import type { Team } from "../config.js";
import type { KnowledgeRetriever } from "../retrieval/retriever.js";
import type { ChunkRecord, SearchHit, SourceInfo } from "../types.js";
import { GENERIC_NOT_FOUND, notFoundPayload } from "./messages.js";

export function formatSearchResults(hits: SearchHit[]): {
  results: Array<{
    doc_id: string;
    title: string;
    section: string;
    section_id: string;
    version: string;
    excerpt: string;
    score: number;
  }>;
} {
  return {
    results: hits.map((h) => ({
      doc_id: h.chunk.doc_id,
      title: h.chunk.title,
      section: h.chunk.section,
      section_id: h.chunk.section_id,
      version: h.chunk.version,
      excerpt: h.chunk.body.slice(0, 400),
      score: h.score,
    })),
  };
}

export async function searchKnowledge(
  retriever: KnowledgeRetriever,
  team: Team,
  query: string,
  topK = 5,
): Promise<ReturnType<typeof formatSearchResults>> {
  const hits = await retriever.search(team, query, topK);
  return formatSearchResults(hits);
}

export function getDocumentSection(
  retriever: KnowledgeRetriever,
  team: Team,
  docId: string,
  sectionId: string,
): { found: true; chunk: ChunkRecord } | { found: false; message: string } {
  const chunk = retriever.getSection(team, docId, sectionId);
  if (!chunk) {
    return { found: false, message: GENERIC_NOT_FOUND };
  }
  return { found: true, chunk };
}

export function buildSourceList(
  retriever: KnowledgeRetriever,
  team: Team,
): SourceInfo[] {
  return retriever.listSourcesDetails(team);
}

export { notFoundPayload, GENERIC_NOT_FOUND };