import mcpModule = require("@modelcontextprotocol/sdk/server/mcp.js");
import zod = require("zod");
import httpClient = require("@sap-cloud-sdk/http-client");
const { z } = zod;
const { executeHttpRequest } = httpClient;
type McpServer = mcpModule.McpServer;

const BP_DEST = "S4H_BP_DEST";

function registerBlockBpTool(server: McpServer) {
  server.registerTool("block_bp", {
    description: "Block a SAP Business Partner",
    inputSchema: {
      businessPartnerId: z.string().describe("BP number to block"),
    },
  }, async ({ businessPartnerId }) => {
    try {
      const entityPath = `/A_BusinessPartner('${businessPartnerId}')`;

      const getResponse = await executeHttpRequest(
        { destinationName: BP_DEST },
        {
          method: "get",
          url: `${entityPath}?$select=BusinessPartner&$format=json`,
          headers: { Accept: "application/json" },
        },
      );

      const etag = getResponse.headers["etag"] as string | undefined;

      const patchHeaders: Record<string, string> = {
        "Content-Type": "application/json",
        Accept: "application/json",
      };
      if (etag) {
        patchHeaders["If-Match"] = etag;
      }

      await executeHttpRequest(
        { destinationName: BP_DEST },
        {
          method: "patch",
          url: entityPath,
          headers: patchHeaders,
          data: { BusinessPartnerIsBlocked: true },
        },
      );

      return {
        content: [{
          type: "text" as const,
          text: `Business Partner ${businessPartnerId} has been blocked.`,
        }],
      };
    } catch (err: any) {
      const message = err?.message ?? String(err);
      const rootCause = err?.cause?.message ?? "";
      const details = rootCause ? `${message} — Cause: ${rootCause}` : message;
      throw new Error(`Failed to block BP '${businessPartnerId}': ${details}`);
    }
  });
}

export = registerBlockBpTool;
