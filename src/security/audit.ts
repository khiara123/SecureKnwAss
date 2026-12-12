import fs from "node:fs";
import path from "node:path";
import { config, type Team } from "../config.js";
import type { AuditEntry } from "../types.js";
import { keyIdPrefix } from "./keys.js";

export function logAudit(params: {
  team: Team | "unknown";
  tool: string;
  query: string;
  outcome: string;
  rawKey?: string;
  keyId?: string;
}): void {
  const prefix = params.rawKey
    ? keyIdPrefix(params.rawKey)
    : params.keyId?.slice(0, 12) ?? "none";
  const entry: AuditEntry = {
    timestamp: new Date().toISOString(),
    team: params.team,
    tool: params.tool,
    query: truncateQuery(params.query),
    outcome: params.outcome,
    keyIdPrefix: prefix,
  };
  fs.mkdirSync(path.dirname(config.auditLog), { recursive: true });
  fs.appendFileSync(config.auditLog, `${JSON.stringify(entry)}\n`, "utf8");
}

function truncateQuery(q: string, max = 500): string {
  const t = q.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max)}…` : t;
}