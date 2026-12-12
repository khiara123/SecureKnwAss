import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Team } from "../config.js";
import { getAppContext } from "../services/app-context.js";
import { registerKnowledgeTools } from "./tools.js";

export function createKnowledgeMcpServer(auth: {
  team: Team;
  rawKey?: string;
  keyId?: string;
}): McpServer {
  const server = new McpServer({
    name: "secure-knowledge-assistant",
    version: "1.0.0",
  });
  registerKnowledgeTools(server, getAppContext, auth);
  return server;
}