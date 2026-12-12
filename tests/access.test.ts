import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { config } from "../src/config.js";
import { listMarkdownDocs } from "../src/ingest/parse.js";
import { loadAndChunkAll as chunkAll } from "../src/ingest/chunker.js";
import { KnowledgeRetriever } from "../src/retrieval/retriever.js";
import {
  getDocumentSection,
  buildSourceList,
} from "../src/security/access.js";
import { GENERIC_NOT_FOUND } from "../src/security/messages.js";

describe("access control", () => {
  let retriever: KnowledgeRetriever;

  beforeEach(() => {
    const files = listMarkdownDocs(config.docsDir);
    const chunks = chunkAll(files, "subsection");
    retriever = new KnowledgeRetriever(chunks);
  });

  it("finance cannot retrieve HR salary bands via get_document_section", () => {
    const r = getDocumentSection(
      retriever,
      "finance",
      "hr-salary-bands",
      "band-structure",
    );
    expect(r.found).toBe(false);
    if (!r.found) expect(r.message).toBe(GENERIC_NOT_FOUND);
  });

  it("missing doc_id returns same message as restricted doc", () => {
    const restricted = getDocumentSection(
      retriever,
      "finance",
      "hr-salary-bands",
      "band-structure",
    );
    const missing = getDocumentSection(
      retriever,
      "finance",
      "not-a-real-doc",
      "band-structure",
    );
    expect(restricted.found).toBe(false);
    expect(missing.found).toBe(false);
    if (!restricted.found && !missing.found) {
      expect(restricted.message).toBe(missing.message);
    }
  });

  it("list_sources for general returns only 5 all-team documents", () => {
    const sources = buildSourceList(retriever, "general");
    expect(sources).toHaveLength(5);
    expect(sources.every((s) => s.team === "all")).toBe(true);
  });

  it("list_sources for hr includes hr docs and all docs", () => {
    const sources = buildSourceList(retriever, "hr");
    const teams = new Set(sources.map((s) => s.team));
    expect(teams.has("hr")).toBe(true);
    expect(teams.has("all")).toBe(true);
    expect(teams.has("finance")).toBe(false);
    const leavePolicies = sources.filter((s) => s.doc_id === "hr-leave-policy");
    expect(leavePolicies).toHaveLength(1);
    expect(Number(leavePolicies[0]!.version)).toBe(2);
  });
});