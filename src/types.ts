import type { Team } from "./config.js";

export interface DocFrontMatter {
  title: string;
  doc_id: string;
  team: string;
  date: string;
  version: string;
  status?: string;
}

export interface ChunkRecord {
  id: string;
  doc_id: string;
  title: string;
  team: string;
  date: string;
  version: string;
  status: string;
  section: string;
  section_id: string;
  parent_section?: string;
  body: string;
  embedding?: number[];
}

export interface SearchHit {
  chunk: ChunkRecord;
  score: number;
  bm25Rank?: number;
  vectorRank?: number;
}

export interface Citation {
  doc: string;
  section: string;
  doc_id: string;
  version: string;
}

export interface AskResponse {
  answer: string;
  citations: Citation[];
}

export interface AuditEntry {
  timestamp: string;
  team: Team | "unknown";
  tool: string;
  query: string;
  outcome: string;
  keyIdPrefix: string;
}

export interface SourceInfo {
  doc_id: string;
  title: string;
  team: string;
  version: string;
  date: string;
  sections: string[];
}