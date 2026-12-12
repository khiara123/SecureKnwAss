import express from "express";
import { z } from "zod";
import { getAppContext } from "../services/app-context.js";
import { logAudit } from "../security/audit.js";
import { apiKeyMiddleware, type AuthedRequest } from "./middleware.js";
import { createMcpHttpHandler } from "../mcp/http.js";

const askSchema = z.object({
  question: z.string().min(1).max(4000),
});

export async function createApiServer() {
  const app = express();
  app.use(express.json({ limit: "32kb" }));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/ask", apiKeyMiddleware, async (req: AuthedRequest, res) => {
    const parsed = askSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request body" });
      return;
    }
    try {
      const { askAgent } = await getAppContext();
      const result = await askAgent(req.team!, parsed.data.question);
      logAudit({
        team: req.team!,
        tool: "ask",
        query: parsed.data.question,
        outcome: result.citations.length ? "answered" : "no_citation",
        rawKey: req.rawApiKey,
        keyId: req.keyId,
      });
      res.json(result);
    } catch (err) {
      logAudit({
        team: req.team!,
        tool: "ask",
        query: parsed.data.question,
        outcome: "error",
        rawKey: req.rawApiKey,
        keyId: req.keyId,
      });
      res.status(500).json({ error: "Internal server error" });
    }
  });

  const mcp = await createMcpHttpHandler();
  app.use("/mcp", mcp);

  return app;
}