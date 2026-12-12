# LangGraph agent

The agent routes each question, retrieves team-scoped chunks, grades relevance, optionally rewrites the query once, then either generates a cited answer or refuses.

```mermaid
flowchart TD
  start([Start]) --> route[route]
  route -->|answer| retrieve[retrieve]
  route -->|refuse| refuse[refuse]
  retrieve --> grade[grade]
  grade -->|relevant| generate[generate]
  grade -->|not_relevant_no_rewrite| rewrite[rewrite]
  grade -->|not_relevant_after_rewrite| refuse
  rewrite --> retrieve
  generate --> endNode([End])
  refuse --> endNode
```

## Nodes

| Node | Purpose |
| --- | --- |
| `route` | Fast LLM decides if the question is in scope for company documents. |
| `retrieve` | Hybrid BM25 + vector search on chunks visible to the API key's team. |
| `grade` | Checks retrieval relevance; triggers a single rewrite if empty or weak. |
| `rewrite` | Produces a shorter search query (max once per request). |
| `generate` | Main LLM answers from excerpts only; citations validated server-side. |
| `refuse` | Returns the standard "I don't know" string with no citations. |

See also `src/agent/graph.ts` (`AGENT_GRAPH_MERMAID`).