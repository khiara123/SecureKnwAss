import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { authenticateKey } from "../security/keys.js";
import { createKnowledgeMcpServer } from "./factory.js";

async function main() {
  const raw = process.env.MCP_STDIO_API_KEY?.trim();
  const auth = authenticateKey(raw);
  if (!auth.ok) {
    console.error(
      "MCP stdio requires a valid MCP_STDIO_API_KEY matching data/keys.json",
    );
    process.exit(1);
  }
  const server = createKnowledgeMcpServer({
    team: auth.team,
    rawKey: raw,
    keyId: auth.keyId,
  });
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});