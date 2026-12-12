import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

function loadEnvFile(): void {
  const envPath = path.join(projectRoot, ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvFile();

export type Team = "hr" | "finance" | "general";

export const TEAMS: Team[] = ["hr", "finance", "general"];

/** Visible document team tags per API-key team */
export const VISIBLE_TEAMS: Record<Team, readonly string[]> = {
  hr: ["hr", "all"],
  finance: ["finance", "all"],
  general: ["all"],
};

export const NOT_FOUND_ANSWER =
  "I don't know based on the documents I have access to.";

export const config = {
  port: Number(process.env.PORT ?? 3001),
  groqApiKey: process.env.GROQ_API_KEY ?? "",
  groqModelMain:
    process.env.GROQ_MODEL_MAIN ?? "openai/gpt-oss-120b",
  groqModelFast: process.env.GROQ_MODEL_FAST ?? "openai/gpt-oss-20b",
  chunkMode: (process.env.CHUNK_MODE ?? "subsection") as "chapter" | "subsection",
  docsDir: path.resolve(projectRoot, process.env.DOCS_DIR ?? "sample_docs"),
  dataDir: path.resolve(projectRoot, process.env.DATA_DIR ?? "data"),
  logsDir: path.resolve(projectRoot, process.env.LOGS_DIR ?? "logs"),
  keysFile: path.resolve(
    projectRoot,
    process.env.KEYS_FILE ?? "data/keys.json",
  ),
  indexCache: path.resolve(
    projectRoot,
    process.env.INDEX_CACHE ?? "data/index.json",
  ),
  auditLog: path.resolve(
    projectRoot,
    process.env.AUDIT_LOG ?? "logs/audit.jsonl",
  ),
  projectRoot,
};