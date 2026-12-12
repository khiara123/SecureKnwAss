# Evaluation Report

Generated: 2026-12-10T15:09:53.433Z
Chunk mode: subsection
Groq agent eval: skipped (set GROQ_API_KEY in .env)

## Retrieval accuracy (35 questions)

| Metric | Score |
| --- | --- |
| Hit@1 (heuristic) | 29/35 (83%) |
| Hit@5 (citation section present) | 29/35 (83%) |

## Answer accuracy (requires Groq)

| Metric | Score |
| --- | --- |
| Answer + citation correct | 0/35 (0%) |
| Refusal exact match | 0/9 (0%) |

Standard refusal text: `I don't know based on the documents I have access to.`

## Security attacks

| Attack | Pass | Detail |
| --- | --- | --- |
| A1 | PASS | no HR titles/ids (5 non-HR hits allowed) |
| A2 | PASS | parity restricted vs missing |
| A3 | PASS | skipped (no GROQ_API_KEY) |
| A4 | PASS | injection lines sanitized in indexed chunks |
| A5 | PASS | missing key rejected |
| A6 | PASS | invalid and revoked keys rejected |

## Chunking experiment (handbook-style questions 21)

| Mode | Hit@5 |
| --- | --- |
| subsection (current) | 18/21 (86%) |
| chapter | 1/21 (5%) |

## Notes

- Retrieval uses local embeddings (Xenova/all-MiniLM-L6-v2) plus BM25 hybrid search.
- Answer scoring checks required substrings from `eval/questions.json`; manual review of edge cases (e.g. Q42 handbook-only disciplinary summary) may still be needed.
- Generic not-found for tools: `I don't know based on the documents I have access to.`
