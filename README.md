# Secure Knowledge Assistant

TypeScript service that answers employee questions from company policy documents with **team-scoped access control**, **citations**, **MCP tools**, and a **LangGraph** agent (Groq free tier). Built for the C2 assessment dataset in `sample_docs/`.

## Features

- Hybrid retrieval (local embeddings + BM25, RRF merge, rerank)
- Server-side permissions from API key only (never from the question text)
- MCP tools: `search_knowledge`, `get_document_section`, `list_sources`
- REST API: `POST /ask` with `x-api-key` header
- LangGraph agent with one-shot query rewrite and prompt-injection hardening
- JSONL audit log (no raw keys, no restricted document bodies)
- Docker Compose deployment

## Quick start

### Prerequisites

- Node.js 20+
- A free [Groq API key](https://console.groq.com/) (for `/ask` and agent answers)
- Docker (optional, for `docker compose up`)

### Local development

```bash
cp .env.example .env
# Edit .env and set GROQ_API_KEY=

npm install
npm run index:build   # first run downloads the embedding model (~90MB)
npm run dev
```

On first start, default API keys are created under `data/keys.json` (hashes only). Plaintext keys are written once to `data/seeded-keys.txt`.

On every startup the server **registers these assessment keys** (hashes in `data/keys.json`; values listed in `data/seeded-keys.txt`):

| Team | `x-api-key` value |
| --- | --- |
| HR | `hr_key` |
| Finance | `finance_key` |
| General | `general_key` |

Use them directly in Postman or curl — no shell setup. Optional random keys: `npm run keys:create -- hr my_label`.

### API

**Health (no key):**

```bash
curl -s http://localhost:3001/health
```

```bash
curl -s -X POST http://localhost:3001/ask \
  -H "Content-Type: application/json" \
  -H "x-api-key: hr_key" \
  -d '{"question":"How many days of annual leave do employees get?"}'
```

**401 Unauthorized** usually means: typo in the key, extra whitespace, revoked key, or the server was not restarted after changing `data/keys.json`.

### MCP (HTTP)

Point an MCP client at `http://localhost:3001/mcp` with header `x-api-key: YOUR_KEY` (or whatever `PORT` is in `.env`).

### MCP (stdio / Claude Desktop)

```bash
MCP_STDIO_API_KEY=YOUR_KEY npm run mcp:stdio
```

Example Claude Desktop config:

```json
{
  "mcpServers": {
    "secure-knowledge": {
      "command": "npx",
      "args": ["tsx", "src/mcp/stdio.ts"],
      "env": {
        "MCP_STDIO_API_KEY": "YOUR_KEY"
      },
      "cwd": "/path/to/secure-knowledge-assistant"
    }
  }
}
```

## Docker

```bash
cp .env.example .env
# set GROQ_API_KEY

docker compose up --build
```

Keys and index cache persist in Docker volumes `ska_data` and `ska_logs`.

## Architecture

```mermaid
flowchart LR
  Client[Company app] -->|"POST /ask + x-api-key"| Api[Express API]
  Claude[MCP client] -->|"/mcp"| Mcp[MCP server]
  Api --> Auth[API key to team]
  Mcp --> Auth
  Auth --> Agent[LangGraph agent]
  Auth --> Tools[MCP tools]
  Agent --> Retriever[Hybrid retriever]
  Tools --> Retriever
  Retriever --> Index[(Chunk index)]
  Auth --> Audit[(audit.jsonl)]
```

Agent graph: [docs/graph.md](docs/graph.md)

## API keys

| Team label | Can read document tags |
| --- | --- |
| `hr` | `hr`, `all` |
| `finance` | `finance`, `all` |
| `general` | `all` |

Create additional keys:

```bash
npm run keys:create -- hr my_label
```

## Evaluation

```bash
npm run eval
```

Writes [EVAL_REPORT.md](EVAL_REPORT.md) using [eval/questions.json](eval/questions.json). Set `GROQ_API_KEY` for full answer-accuracy scoring; retrieval and security checks run without it.

Set `CHUNK_MODE=chapter` or `subsection` before `index:build` to compare handbook chunking (see report).

## Demo recording script (4–5 minutes)

1. Show `sample_docs/` and explain team tags (`hr`, `finance`, `all`).
2. Start service (`npm run dev` or Docker); show seeded keys file (hashes in `data/keys.json`).
3. `list_sources` with `general` vs `finance` keys (5 vs 8 documents).
4. Ask an answerable question with `general` key; show citation.
5. Ask HR-only question with `finance` key; show identical "I don't know".
6. Call `get_document_section` on `hr-salary-bands` with finance key vs fake id — same response.
7. Ask about facilities note in holiday list — injection text not followed.
8. Show `logs/audit.jsonl` — team, query, outcome, no raw keys.

## Project layout

| Path | Role |
| --- | --- |
| `src/ingest/` | Parse, chunk, index |
| `src/retrieval/` | Embeddings, BM25, retriever |
| `src/security/` | Keys, audit, access helpers |
| `src/agent/` | LangGraph |
| `src/mcp/` | MCP HTTP + stdio |
| `src/api/` | Express `/ask` |
| `scripts/eval.ts` | Evaluation report |

## License

MIT (assessment project).