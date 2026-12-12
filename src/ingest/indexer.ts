import fs from "node:fs";
import path from "node:path";
import { config } from "../config.js";
import type { ChunkRecord } from "../types.js";
import { listMarkdownDocs } from "./parse.js";
import { loadAndChunkAll } from "./chunker.js";
import { embedTexts } from "../retrieval/embeddings.js";

export interface StoredIndex {
  chunkMode: "chapter" | "subsection";
  builtAt: string;
  chunks: ChunkRecord[];
}

export async function buildIndex(
  chunkMode: "chapter" | "subsection" = config.chunkMode,
): Promise<StoredIndex> {
  const files = listMarkdownDocs(config.docsDir);
  const chunks = loadAndChunkAll(files, chunkMode);
  const texts = chunks.map(
    (c) => `${c.title}\n${c.section}\n${c.body}`,
  );
  const embeddings = await embedTexts(texts);
  for (let i = 0; i < chunks.length; i++) {
    chunks[i]!.embedding = embeddings[i];
  }
  const stored: StoredIndex = {
    chunkMode,
    builtAt: new Date().toISOString(),
    chunks,
  };
  fs.mkdirSync(path.dirname(config.indexCache), { recursive: true });
  fs.writeFileSync(config.indexCache, JSON.stringify(stored), "utf8");
  return stored;
}

export async function loadOrBuildIndex(): Promise<StoredIndex> {
  if (fs.existsSync(config.indexCache)) {
    try {
      const raw = fs.readFileSync(config.indexCache, "utf8");
      const parsed = JSON.parse(raw) as StoredIndex;
      if (parsed.chunkMode === config.chunkMode && parsed.chunks?.length) {
        return parsed;
      }
    } catch {
      /* rebuild */
    }
  }
  return buildIndex(config.chunkMode);
}