import { config } from "../config.js";
import { buildAgentGraph } from "../agent/graph.js";
import { loadOrBuildIndex } from "../ingest/indexer.js";
import { KnowledgeRetriever } from "../retrieval/retriever.js";
import { ensureDefaultKeys } from "../security/keys.js";

export interface AppContext {
  retriever: KnowledgeRetriever;
  askAgent: (team: import("../config.js").Team, question: string) => Promise<import("../types.js").AskResponse>;
}

let ctx: AppContext | null = null;

export async function getAppContext(): Promise<AppContext> {
  if (ctx) return ctx;
  ensureDefaultKeys();
  const index = await loadOrBuildIndex();
  const retriever = new KnowledgeRetriever(index.chunks);
  const agent = buildAgentGraph(retriever);
  ctx = {
    retriever,
    askAgent: agent.ask.bind(agent),
  };
  return ctx;
}

export function resetAppContextForTests(): void {
  ctx = null;
  config.chunkMode = (process.env.CHUNK_MODE ?? "subsection") as
    | "chapter"
    | "subsection";
}