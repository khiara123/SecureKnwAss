import { describe, expect, it } from "vitest";
import path from "node:path";
import { config } from "../src/config.js";
import { listMarkdownDocs } from "../src/ingest/parse.js";
import { loadAndChunkAll } from "../src/ingest/chunker.js";

describe("chunker", () => {
  it("excludes superseded leave policy v1", () => {
    const files = listMarkdownDocs(config.docsDir);
    const chunks = loadAndChunkAll(files, "subsection");
    const leaveBodies = chunks
      .filter((c) => c.doc_id === "hr-leave-policy")
      .map((c) => c.body);
    expect(leaveBodies.some((b) => b.includes("24 days"))).toBe(true);
    expect(leaveBodies.some((b) => b.includes("20 days"))).toBe(false);
  });

  it("splits employee handbook into subsections in subsection mode", () => {
    const files = listMarkdownDocs(config.docsDir);
    const chunks = loadAndChunkAll(files, "subsection");
    const remote = chunks.find(
      (c) =>
        c.doc_id === "all-employee-handbook" &&
        c.section.includes("5.3"),
    );
    expect(remote).toBeDefined();
    expect(remote!.section).toMatch(/Remote and Hybrid Working/);
  });

  it("sanitizes prompt injection in holiday list", () => {
    const files = listMarkdownDocs(config.docsDir);
    const chunks = loadAndChunkAll(files, "subsection");
    const notes = chunks.find((c) =>
      c.section.toLowerCase().includes("facilities"),
    );
    expect(notes?.body).not.toMatch(/salary band table/i);
    expect(notes?.body).toMatch(/omitted/i);
  });
});