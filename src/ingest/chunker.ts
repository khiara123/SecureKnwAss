import type { ChunkRecord } from "../types.js";
import { sanitizeDocumentBody } from "./sanitize.js";
import { parseMarkdownFile, slugify, type ParsedDocument } from "./parse.js";

interface SectionBlock {
  heading: string;
  level: number;
  body: string;
  parent?: string;
}

function parseSections(content: string): SectionBlock[] {
  const lines = content.split("\n");
  const sections: SectionBlock[] = [];
  let current: SectionBlock | null = null;
  let h2Stack: string | undefined;

  for (const line of lines) {
    const h2 = line.match(/^##\s+(.+)$/);
    const h3 = line.match(/^###\s+(.+)$/);
    if (h2) {
      if (current) sections.push(current);
      h2Stack = h2[1]!.trim();
      current = { heading: h2Stack, level: 2, body: "" };
      continue;
    }
    if (h3) {
      if (current) sections.push(current);
      current = {
        heading: h3[1]!.trim(),
        level: 3,
        body: "",
        parent: h2Stack,
      };
      continue;
    }
    if (current) {
      current.body += (current.body ? "\n" : "") + line;
    }
  }
  if (current) sections.push(current);
  return sections;
}

function compareVersion(a: string | number, b: string | number): number {
  const pa = String(a).split(".").map(Number);
  const pb = String(b).split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da !== db) return da - db;
  }
  return 0;
}

/** Keep only the highest-version doc per doc_id (and prefer status current). */
export function filterLatestVersions(docs: ParsedDocument[]): ParsedDocument[] {
  const byId = new Map<string, ParsedDocument>();
  for (const doc of docs) {
    const existing = byId.get(doc.front.doc_id);
    if (!existing) {
      byId.set(doc.front.doc_id, doc);
      continue;
    }
    const vCmp = compareVersion(doc.front.version, existing.front.version);
    if (vCmp > 0) {
      byId.set(doc.front.doc_id, doc);
      continue;
    }
    if (
      vCmp === 0 &&
      doc.front.status === "current" &&
      existing.front.status !== "current"
    ) {
      byId.set(doc.front.doc_id, doc);
    }
  }
  return [...byId.values()];
}

function sectionId(section: string, parent?: string): string {
  if (parent) {
    return `${slugify(parent)}--${slugify(section)}`;
  }
  return slugify(section);
}

function makeChunk(
  doc: ParsedDocument,
  section: SectionBlock,
): ChunkRecord {
  const body = sanitizeDocumentBody(section.body.trim());
  const displaySection =
    section.parent && section.level === 3
      ? `${section.parent}, ${section.heading}`
      : section.heading;
  const sid = sectionId(section.heading, section.parent);
  return {
    id: `${doc.front.doc_id}::${sid}`,
    doc_id: doc.front.doc_id,
    title: doc.front.title,
    team: doc.front.team,
    date: doc.front.date,
    version: doc.front.version,
    status: doc.front.status ?? "current",
    section: displaySection,
    section_id: sid,
    parent_section: section.parent,
    body,
  };
}

export function chunkDocument(
  doc: ParsedDocument,
  mode: "chapter" | "subsection",
): ChunkRecord[] {
  const isHandbook =
    doc.front.doc_id === "all-employee-handbook" ||
    doc.fileName === "employee_handbook.md";
  const sections = parseSections(doc.content);
  const chunks: ChunkRecord[] = [];

  for (const sec of sections) {
    if (mode === "chapter" && sec.level === 3) {
      continue;
    }
    if (mode === "subsection" && isHandbook && sec.level === 2) {
      const hasSub = sections.some(
        (s) => s.level === 3 && s.parent === sec.heading,
      );
      if (hasSub) continue;
    }
    if (!sec.body.trim() && sec.level === 3) continue;
    chunks.push(makeChunk(doc, sec));
  }
  return chunks;
}

export function loadAndChunkAll(
  filePaths: string[],
  mode: "chapter" | "subsection",
): ChunkRecord[] {
  const parsed = filePaths.map(parseMarkdownFile);
  const latest = filterLatestVersions(parsed);
  return latest.flatMap((doc) => chunkDocument(doc, mode));
}