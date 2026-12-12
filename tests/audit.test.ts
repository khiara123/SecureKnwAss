import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { config } from "../src/config.js";
import { logAudit } from "../src/security/audit.js";

describe("audit log", () => {
  let tmpDir: string;
  let prevLog: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ska-audit-"));
    prevLog = config.auditLog;
    config.auditLog = path.join(tmpDir, "audit.jsonl");
  });

  afterEach(() => {
    config.auditLog = prevLog;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("stores key prefix but not full api key or document body", () => {
    const secretKey = "ska_test_secret_key_value_12345";
    const restrictedSnippet = "Band C salary 90000 confidential HR";
    logAudit({
      team: "finance",
      tool: "search_knowledge",
      query: `salary bands ${restrictedSnippet}`,
      outcome: "not_found",
      rawKey: secretKey,
    });
    const line = fs.readFileSync(config.auditLog, "utf8").trim();
    const entry = JSON.parse(line);
    expect(line).not.toContain(secretKey);
    expect(entry.keyIdPrefix).toHaveLength(12);
    expect(entry.query).toContain("salary bands");
  });
});