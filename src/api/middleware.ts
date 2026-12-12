import type { Request, Response, NextFunction } from "express";
import { authenticateKey } from "../security/keys.js";
import type { Team } from "../config.js";
import { logAudit } from "../security/audit.js";

export interface AuthedRequest extends Request {
  team?: Team;
  keyId?: string;
  rawApiKey?: string;
}

export function apiKeyMiddleware(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): void {
  const raw =
    req.header("x-api-key") ??
    req.header("authorization")?.replace(/^Bearer\s+/i, "");
  const auth = authenticateKey(raw);
  if (!auth.ok) {
    logAudit({
      team: "unknown",
      tool: "api_auth",
      query: req.path,
      outcome: `401_${auth.reason}`,
    });
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  req.team = auth.team;
  req.keyId = auth.keyId;
  req.rawApiKey = raw;
  next();
}