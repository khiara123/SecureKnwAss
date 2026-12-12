import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import type { DocFrontMatter } from "../types.js";

export interface ParsedDocument {
  filePath: string;
  fileName: string;
  front: DocFrontMatter;
  content: string;
}

function slugify(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export { slugify };

export function parseMarkdownFile(filePath: string): ParsedDocument {
  const raw = fs.readFileSync(filePath, "utf8");
  const { data, content } = matter(raw);
  const front = data as DocFrontMatter;
  front.version = String(front.version ?? "1");
  if (!front.title || !front.doc_id || !front.team) {
    throw new Error(`Invalid front matter in ${filePath}`);
  }
  return {
    filePath,
    fileName: path.basename(filePath),
    front,
    content,
  };
}

export function listMarkdownDocs(docsDir: string): string[] {
  if (!fs.existsSync(docsDir)) {
    return [];
  }
  return fs
    .readdirSync(docsDir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => path.join(docsDir, f));
}