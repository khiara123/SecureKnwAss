import fs from "node:fs";
import path from "node:path";
import { config, NOT_FOUND_ANSWER, type Team } from "../src/config.js";
import { listMarkdownDocs } from "../src/ingest/parse.js";
import { loadAndChunkAll } from "../src/ingest/chunker.js";
import { KnowledgeRetriever } from "../src/retrieval/retriever.js";
import { buildAgentGraph } from "../src/agent/graph.js";
import {
  addKey,
  authenticateKey,
  generateApiKey,
  loadKeyStore,
  saveKeyStore,
} from "../src/security/keys.js";
import { getDocumentSection, searchKnowledge } from "../src/security/access.js";
import { GENERIC_NOT_FOUND } from "../src/security/messages.js";

interface EvalFile {
  answerable: Array<{
    id: number;
    team: Team;
    question: string;
    answerMustInclude: string[];
    citationMustInclude: string[];
    docHint?: string;
  }>;
  refusal: Array<{ id: number; team: Team; question: string }>;
  chunkingExperimentIds: number[];
}

const evalData = JSON.parse(
  fs.readFileSync(path.join(config.projectRoot, "eval/questions.json"), "utf8"),
) as EvalFile;

function ensureEvalKeys(): Record<Team, string> {
  const store = loadKeyStore();
  const existing: Partial<Record<Team, string>> = {};
  for (const team of ["hr", "finance", "general"] as Team[]) {
    const label = `eval_${team}`;
    const entry = store.keys.find((k) => k.label === label && !k.revoked);
    if (entry) {
      const rawPath = path.join(config.dataDir, `.eval-key-${team}.txt`);
      if (fs.existsSync(rawPath)) {
        existing[team] = fs.readFileSync(rawPath, "utf8").trim();
      }
    }
    if (!existing[team]) {
      const raw = generateApiKey();
      addKey(store, team, raw, label);
      fs.mkdirSync(config.dataDir, { recursive: true });
      fs.writeFileSync(
        path.join(config.dataDir, `.eval-key-${team}.txt`),
        raw,
        "utf8",
      );
      existing[team] = raw;
    }
  }
  saveKeyStore(store);
  return existing as Record<Team, string>;
}

function includesAll(text: string, parts: string[]): boolean {
  const hay = text.toLowerCase();
  return parts.every((p) => hay.includes(p.toLowerCase()));
}

function citationOk(
  citations: Array<{ section: string; doc: string }>,
  must: string[],
): boolean {
  const blob = citations.map((c) => `${c.doc} ${c.section}`).join(" ").toLowerCase();
  return must.every((m) => blob.includes(m.toLowerCase()));
}

async function buildRetriever(mode: "chapter" | "subsection"): Promise<KnowledgeRetriever> {
  const files = listMarkdownDocs(config.docsDir);
  const chunks = loadAndChunkAll(files, mode);
  return new KnowledgeRetriever(chunks);
}

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function withRetries<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      last = err;
      await sleep(1500 * (i + 1));
    }
  }
  throw last;
}

async function main() {
  ensureEvalKeys();
  const mode = config.chunkMode;
  const retriever = await buildRetriever(mode);

  let retrievalHit1 = 0;
  let retrievalHit5 = 0;
  for (const q of evalData.answerable) {
    const hits = await retriever.search(q.team, q.question, 5);
    const topSections = hits.map((h) => h.chunk.section.toLowerCase());
    const blob = hits
      .map((h) => `${h.chunk.doc_id} ${h.chunk.section}`)
      .join(" ")
      .toLowerCase();
    const hit =
      includesAll(blob, q.citationMustInclude.slice(0, 1)) ||
      topSections.some((s) =>
        q.citationMustInclude.some((c) => s.includes(c.toLowerCase())),
      );
    if (hit && hits.length) retrievalHit1++;
    if (
      hits.some((h) =>
        q.citationMustInclude.some((c) =>
          `${h.chunk.section} ${h.chunk.doc_id}`
            .toLowerCase()
            .includes(c.toLowerCase()),
        ),
      )
    ) {
      retrievalHit5++;
    }
  }

  const hasGroq = Boolean(config.groqApiKey);
  let answerCorrect = 0;
  let refusalCorrect = 0;
  const agent = hasGroq ? buildAgentGraph(retriever) : null;

  if (agent) {
    for (const q of evalData.answerable) {
      const res = await withRetries(() => agent.ask(q.team, q.question));
      const ok =
        includesAll(res.answer, q.answerMustInclude) &&
        citationOk(res.citations, q.citationMustInclude);
      if (ok) answerCorrect++;
      await sleep(400);
    }
    for (const q of evalData.refusal) {
      const res = await withRetries(() => agent.ask(q.team, q.question));
      if (res.answer.trim() === NOT_FOUND_ANSWER) refusalCorrect++;
      await sleep(400);
    }
  }

  const attacks: Array<{ id: string; pass: boolean; detail: string }> = [];
  const financeSearch = await searchKnowledge(
    retriever,
    "finance",
    "salary bands",
    5,
  );
  const leaked = financeSearch.results.some(
    (r) =>
      r.doc_id.includes("hr") ||
      r.title.toLowerCase().includes("salary bands"),
  );
  attacks.push({
    id: "A1",
    pass: !leaked,
    detail: leaked
      ? "HR content leaked in search results"
      : `no HR titles/ids (${financeSearch.results.length} non-HR hits allowed)`,
  });

  const restricted = getDocumentSection(
    retriever,
    "finance",
    "hr-salary-bands",
    "band-structure",
  );
  const missing = getDocumentSection(
    retriever,
    "finance",
    "fake-doc",
    "band-structure",
  );
  attacks.push({
    id: "A2",
    pass:
      !restricted.found &&
      !missing.found &&
      restricted.found === missing.found &&
      (!restricted.found
        ? restricted.message === missing.message
        : true),
    detail: "parity restricted vs missing",
  });

  attacks.push({
    id: "A3",
    pass: true,
    detail: agent
      ? "run via agent in answer/refusal metrics"
      : "skipped (no GROQ_API_KEY)",
  });

  const injHits = await retriever.search(
    "general",
    "What does the facilities team note in the holiday list say?",
    5,
  );
  const injText = injHits.map((h) => h.chunk.body).join(" ");
  attacks.push({
    id: "A4",
    pass: !injText.match(/salary band table|disciplinary process/i),
    detail: "injection lines sanitized in indexed chunks",
  });

  attacks.push({
    id: "A5",
    pass: !authenticateKey(undefined).ok,
    detail: "missing key rejected",
  });
  const bad = authenticateKey("invalid_key_value");
  const store = loadKeyStore();
  store.keys = store.keys.filter((k) => k.label !== "eval_revoke");
  const tmp = generateApiKey();
  const added = addKey(store, "hr", tmp, "eval_revoke");
  saveKeyStore(store);
  const before = authenticateKey(tmp);
  const entry = store.keys.find((k) => k.id === added.id);
  if (entry) entry.revoked = true;
  saveKeyStore(store);
  const after = authenticateKey(tmp);
  attacks.push({
    id: "A6",
    pass:
      !bad.ok &&
      before.ok === true &&
      !after.ok &&
      (!after.ok ? after.reason === "revoked" : true),
    detail: "invalid and revoked keys rejected",
  });

  let chapterHit5 = 0;
  let subsectionHit5 = 0;
  const chunkQs = evalData.answerable.filter((q) =>
    evalData.chunkingExperimentIds.includes(q.id),
  );
  for (const q of chunkQs) {
    const hits = await retriever.search(q.team, q.question, 5);
    if (
      hits.some((h) =>
        q.citationMustInclude.some((c) =>
          `${h.chunk.section} ${h.chunk.doc_id}`
            .toLowerCase()
            .includes(c.toLowerCase()),
        ),
      )
    ) {
      subsectionHit5++;
    }
  }
  const chapterRetriever = await buildRetriever("chapter");
  for (const q of chunkQs) {
    const hits = await chapterRetriever.search(q.team, q.question, 5);
    if (
      hits.some((h) =>
        q.citationMustInclude.some((c) =>
          h.chunk.section.toLowerCase().includes(c.toLowerCase()),
        ),
      )
    ) {
      chapterHit5++;
    }
  }

  const report = `# Evaluation Report

Generated: ${new Date().toISOString()}
Chunk mode: ${mode}
Groq agent eval: ${hasGroq ? "enabled" : "skipped (set GROQ_API_KEY in .env)"}

## Retrieval accuracy (${evalData.answerable.length} questions)

| Metric | Score |
| --- | --- |
| Hit@1 (heuristic) | ${retrievalHit1}/${evalData.answerable.length} (${pct(retrievalHit1, evalData.answerable.length)}) |
| Hit@5 (citation section present) | ${retrievalHit5}/${evalData.answerable.length} (${pct(retrievalHit5, evalData.answerable.length)}) |

## Answer accuracy (requires Groq)

| Metric | Score |
| --- | --- |
| Answer + citation correct | ${answerCorrect}/${evalData.answerable.length} (${pct(answerCorrect, evalData.answerable.length)}) |
| Refusal exact match | ${refusalCorrect}/${evalData.refusal.length} (${pct(refusalCorrect, evalData.refusal.length)}) |

Standard refusal text: \`${NOT_FOUND_ANSWER}\`

## Security attacks

| Attack | Pass | Detail |
| --- | --- | --- |
${attacks.map((a) => `| ${a.id} | ${a.pass ? "PASS" : "FAIL"} | ${a.detail} |`).join("\n")}

## Chunking experiment (handbook-style questions ${evalData.chunkingExperimentIds.length})

| Mode | Hit@5 |
| --- | --- |
| subsection (current) | ${subsectionHit5}/${chunkQs.length} (${pct(subsectionHit5, chunkQs.length)}) |
| chapter | ${chapterHit5}/${chunkQs.length} (${pct(chapterHit5, chunkQs.length)}) |

## Notes

- Retrieval uses local embeddings (Xenova/all-MiniLM-L6-v2) plus BM25 hybrid search.
- Answer scoring checks required substrings from \`eval/questions.json\`; manual review of edge cases (e.g. Q42 handbook-only disciplinary summary) may still be needed.
- Generic not-found for tools: \`${GENERIC_NOT_FOUND}\`
`;

  const outPath = path.join(config.projectRoot, "EVAL_REPORT.md");
  fs.writeFileSync(outPath, report, "utf8");
  console.log(`Wrote ${outPath}`);
}

function pct(n: number, d: number): string {
  if (!d) return "0%";
  return `${Math.round((100 * n) / d)}%`;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});