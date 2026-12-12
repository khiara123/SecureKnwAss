import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  addKey,
  authenticateKey,
  ASSESSMENT_API_KEYS,
  ensureDefaultKeys,
  generateApiKey,
  loadKeyStore,
  saveKeyStore,
} from "../src/security/keys.js";
import { config } from "../src/config.js";

describe("api keys", () => {
  let tmpDir: string;
  let prevKeysFile: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ska-keys-"));
    prevKeysFile = config.keysFile;
    config.keysFile = path.join(tmpDir, "keys.json");
  });

  afterEach(() => {
    config.keysFile = prevKeysFile;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("authenticates valid keys and rejects invalid/revoked", () => {
    const store = loadKeyStore();
    const raw = generateApiKey();
    const entry = addKey(store, "hr", raw, "test");
    saveKeyStore(store);
    expect(authenticateKey(raw).ok).toBe(true);

    entry.revoked = true;
    saveKeyStore(store);
    const revoked = authenticateKey(raw);
    expect(revoked.ok).toBe(false);
    if (!revoked.ok) expect(revoked.reason).toBe("revoked");

    expect(authenticateKey("bad-key").ok).toBe(false);
    expect(authenticateKey(undefined).ok).toBe(false);
  });

  it("registers assessment hr_key on ensureDefaultKeys", () => {
    const store = loadKeyStore();
    store.keys = [];
    saveKeyStore(store);
    ensureDefaultKeys();
    const auth = authenticateKey(ASSESSMENT_API_KEYS.hr);
    expect(auth.ok).toBe(true);
    if (auth.ok) expect(auth.team).toBe("hr");
  });
});