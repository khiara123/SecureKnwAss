import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { config, type Team } from "../config.js";

export interface StoredKey {
  id: string;
  team: Team;
  keyHash: string;
  revoked: boolean;
  createdAt: string;
  label?: string;
}

export interface KeyStore {
  keys: StoredKey[];
}

function hashKey(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export function keyIdPrefix(raw: string): string {
  return hashKey(raw).slice(0, 12);
}

export function loadKeyStore(): KeyStore {
  if (!fs.existsSync(config.keysFile)) {
    return { keys: [] };
  }
  return JSON.parse(fs.readFileSync(config.keysFile, "utf8")) as KeyStore;
}

export function saveKeyStore(store: KeyStore): void {
  fs.mkdirSync(path.dirname(config.keysFile), { recursive: true });
  fs.writeFileSync(config.keysFile, JSON.stringify(store, null, 2), "utf8");
}

export function generateApiKey(): string {
  return `ska_${crypto.randomBytes(24).toString("base64url")}`;
}

export function addKey(
  store: KeyStore,
  team: Team,
  rawKey: string,
  label?: string,
): StoredKey {
  const entry: StoredKey = {
    id: crypto.randomUUID(),
    team,
    keyHash: hashKey(rawKey),
    revoked: false,
    createdAt: new Date().toISOString(),
    label,
  };
  store.keys.push(entry);
  return entry;
}

export interface AuthResult {
  ok: true;
  team: Team;
  keyId: string;
}

export interface AuthFailure {
  ok: false;
  reason: "missing" | "invalid" | "revoked";
}

export function authenticateKey(rawKey: string | undefined): AuthResult | AuthFailure {
  if (!rawKey?.trim()) {
    return { ok: false, reason: "missing" };
  }
  const hash = hashKey(rawKey.trim());
  const store = loadKeyStore();
  const match = store.keys.find((k) => k.keyHash === hash);
  if (!match) {
    return { ok: false, reason: "invalid" };
  }
  if (match.revoked) {
    return { ok: false, reason: "revoked" };
  }
  return { ok: true, team: match.team, keyId: match.id };
}

/**
 * Fixed assessment / local-dev API keys (match test_questions_all.md).
 * Only the SHA-256 hash is stored in keys.json; these strings are public demo values.
 */
export const ASSESSMENT_API_KEYS: Readonly<Record<Team, string>> = {
  hr: "hr_key",
  finance: "finance_key",
  general: "general_key",
};

function storeHasActiveKey(store: KeyStore, rawKey: string): boolean {
  const hash = hashKey(rawKey);
  return store.keys.some((k) => k.keyHash === hash && !k.revoked);
}

/** Ensure hr_key / finance_key / general_key exist so curl & Postman need no shell setup. */
export function ensureDefaultKeys(): Record<Team, string> {
  const store = loadKeyStore();
  let changed = false;
  for (const team of ["hr", "finance", "general"] as Team[]) {
    const raw = ASSESSMENT_API_KEYS[team];
    if (!storeHasActiveKey(store, raw)) {
      addKey(store, team, raw, `assessment_${team}_key`);
      changed = true;
    }
  }
  if (changed) {
    saveKeyStore(store);
  }
  const seedPath = path.join(config.dataDir, "seeded-keys.txt");
  fs.mkdirSync(config.dataDir, { recursive: true });
  fs.writeFileSync(
    seedPath,
    `Assessment API keys (fixed for local testing — use as x-api-key header value):

hr: ${ASSESSMENT_API_KEYS.hr}
finance: ${ASSESSMENT_API_KEYS.finance}
general: ${ASSESSMENT_API_KEYS.general}

Create additional random keys with: npm run keys:create -- <team> <label>
`,
    "utf8",
  );
  return { ...ASSESSMENT_API_KEYS };
}