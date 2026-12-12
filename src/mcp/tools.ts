import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Team } from "../config.js";
import { GENERIC_NOT_FOUND } from "../security/messages.js";
import {
  buildSourceList,
  getDocumentSection,
  searchKnowledge,
} from "../security/access.js";
import { logAudit } from "../security/audit.js";
import type { AppContext } from "../services/app-context.js";

export function registerKnowledgeTools(
  server: McpServer,
  getCtx: () => Promise<AppContext>,
  auth: { team: Team; rawKey?: string; keyId?: string },
): void {
  server.registerTool(
    "search_knowledge",
    {
      description:
        "Search company policy documents visible to the authenticated team.",
      inputSchema: {
        query: z.string().min(1),
        top_k: z.number().int().min(1).max(20).optional(),
      },
    },
    async ({ query, top_k }) => {
      const ctx = await getCtx();
      const data = await searchKnowledge(
        ctx.retriever,
        auth.team,
        query,
        top_k ?? 5,
      );
      logAudit({
        team: auth.team,
        tool: "search_knowledge",
        query,
        outcome: `hits_${data.results.length}`,
        rawKey: auth.rawKey,
        keyId: auth.keyId,
      });
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    },
  );

  server.registerTool(
    "get_document_section",
    {
      description: "Fetch a document section by doc_id and section_id.",
      inputSchema: {
        doc_id: z.string().min(1),
        section_id: z.string().min(1),
      },
    },
    async ({ doc_id, section_id }) => {
      const ctx = await getCtx();
      const result = getDocumentSection(
        ctx.retriever,
        auth.team,
        doc_id,
        section_id,
      );
      const outcome = result.found ? "found" : "not_found";
      logAudit({
        team: auth.team,
        tool: "get_document_section",
        query: `${doc_id}/${section_id}`,
        outcome,
        rawKey: auth.rawKey,
        keyId: auth.keyId,
      });
      if (!result.found) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({ message: GENERIC_NOT_FOUND }),
            },
          ],
          isError: true,
        };
      }
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                doc_id: result.chunk.doc_id,
                title: result.chunk.title,
                section: result.chunk.section,
                section_id: result.chunk.section_id,
                version: result.chunk.version,
                body: result.chunk.body,
              },
              null,
              2,
            ),
          },
        ],
      };
    },
  );

  server.registerTool(
    "list_sources",
    {
      description: "List documents and sections visible to the authenticated team.",
      inputSchema: {},
    },
    async () => {
      const ctx = await getCtx();
      const sources = buildSourceList(ctx.retriever, auth.team);
      logAudit({
        team: auth.team,
        tool: "list_sources",
        query: "",
        outcome: `count_${sources.length}`,
        rawKey: auth.rawKey,
        keyId: auth.keyId,
      });
      return {
        content: [{ type: "text", text: JSON.stringify(sources, null, 2) }],
      };
    },
  );
}