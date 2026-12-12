import type { Request, Response, NextFunction } from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { authenticateKey } from "../security/keys.js";
import { logAudit } from "../security/audit.js";
import { createKnowledgeMcpServer } from "./factory.js";

export async function createMcpHttpHandler() {
  return async (req: Request, res: Response, next: NextFunction) => {
    const raw =
      req.header("x-api-key") ??
      req.header("authorization")?.replace(/^Bearer\s+/i, "");
    const auth = authenticateKey(raw);
    if (!auth.ok) {
      logAudit({
        team: "unknown",
        tool: "mcp_auth",
        query: req.path,
        outcome: `401_${auth.reason}`,
      });
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const server = createKnowledgeMcpServer({
      team: auth.team,
      rawKey: raw,
      keyId: auth.keyId,
    });
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err) {
      next(err);
    }
  };
}